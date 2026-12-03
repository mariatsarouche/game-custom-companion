import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { KeyValueStore } from '../adapters/web/keyValueStore';
import type { Scheduler } from '../ports/Scheduler';
import { App } from '../ui/App';
import { BEST_SCORE_KEY } from '../ui/game/bestScore';
import { buildWebApp } from './buildWebApp';

const START = 1_781_503_200_000;

const scheduler: Scheduler = {
  setInterval: () => 1,
  clearInterval: () => {},
  setTimeout: () => 1,
  clearTimeout: () => {},
};

function memoryStore(): KeyValueStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

async function build(options: { seedDemoGame: boolean; store?: KeyValueStore }) {
  return buildWebApp({ store: options.store ?? memoryStore(), realNow: () => START, scheduler, reload: () => {}, seedDemoGame: options.seedDemoGame });
}

describe('Play a game button and overlay wiring', () => {
  it('the web app shows "Play a game" in the Demo controls, enabled when there is a Demo game', async () => {
    const html = renderToStaticMarkup(<App {...await build({ seedDemoGame: true })} />);
    expect(html).toMatch(/<button type="button" class="glass-button"[^>]*>Play a game<\/button>/);
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>Play a game/);
  });

  it('without a Demo game the button is disabled and one hint says what to add', async () => {
    const html = renderToStaticMarkup(<App {...await build({ seedDemoGame: false })} />);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Play a game<\/button>/);
    expect(html).toContain('Add a game named Demo game to run the demo or play.');
  });

  it('without a demo object (desktop) there is no button, no overlay and no game text', async () => {
    const app = await build({ seedDemoGame: true });
    const { demo: _demo, ...platformWithoutDemo } = app.platform;
    void _demo;
    const html = renderToStaticMarkup(
      <App {...app} platform={{ ...platformWithoutDemo, capabilities: { realProcessDetection: true, demoControls: false } }} />,
    );
    expect(html).not.toContain('Play a game');
    expect(html).not.toContain('Ghost jump');
    expect(html).not.toContain('role="dialog"');
    expect(html).not.toContain('Demo controls');
  });

  it('the overlay is closed at first: no dialog and the page grid is not inert', async () => {
    const html = renderToStaticMarkup(<App {...await build({ seedDemoGame: true })} />);
    expect(html).not.toContain('role="dialog"');
    expect(html).not.toContain('Ghost jump');
    expect(html).not.toContain('inert');
  });

  it('the Demo card keeps its other controls: Run demo, 15 min, 1 h, 3 h, Reset demo and the log', async () => {
    const html = renderToStaticMarkup(<App {...await build({ seedDemoGame: true })} />);
    for (const label of ['Run demo', '15 min', '1 h', '3 h', 'Reset demo']) {
      expect(html, label).toContain(`>${label}</button>`);
    }
    expect(html).toContain('aria-label="Demo event log"');
  });
});

describe('Play a game wiring in the source', () => {
  const sources = import.meta.glob<string>(['../ui/App.tsx', '../ui/game/GameOverlay.tsx'], { query: '?raw', import: 'default', eager: true });
  const app = Object.entries(sources).find(([p]) => p.endsWith('/App.tsx'))?.[1] ?? '';
  const overlay = Object.entries(sources).find(([p]) => p.endsWith('/GameOverlay.tsx'))?.[1] ?? '';

  it('only the page grid is inert while playing, and the toast host is outside it', () => {
    const lines = app.split('\n');
    const start = lines.findIndex((l) => l.includes('<div className="page-grid" inert={playing}>'));
    expect(start, 'page grid line with inert={playing}').toBeGreaterThan(0);
    const indent = (lines[start] ?? '').search(/\S/);
    const end = lines.findIndex((l, i) => i > start && l.search(/\S/) === indent && l.trim() === '</div>');
    expect(end).toBeGreaterThan(start);
    const grid = lines.slice(start, end + 1).join('\n');
    expect(grid).not.toContain('<ToastHost');
    expect(grid).not.toContain('<GameOverlay');
    expect(app.match(/inert=/g)).toHaveLength(1);
  });

  it('the overlay is rendered only with a demo object, and lazily', () => {
    expect(app).toMatch(/\{demo !== undefined && playing && \(/);
    expect(app).toContain("lazy(() => import('./game/GameOverlay')");
  });

  it('GameOverlay gives the round its own streak rng, so the wind is not silently dropped (the config is the default one plus the shape of the obstacle picture)', () => {
    expect(overlay).toContain('const config = { ...DEFAULT_CONFIG, obstacleAspect: pumpkin?.aspect ?? 1 };');
    expect(overlay).toContain('step(game.state, dtMs, game.rng, config, game.streakRng)');
  });

  it('GameOverlay never touches the session: a game over cannot start or stop it', () => {
    expect(overlay).not.toMatch(/startGame|stopGame|createGameSession|openGameSession/);
  });
});

describe('best score wiring', () => {
  it('buildWebApp gives the app a best store on its own key, outside the saved data', async () => {
    const store = memoryStore();
    const app = await build({ seedDemoGame: true, store });
    expect(app.gameBest).toBeDefined();
    expect(app.gameBest?.get()).toBe(0);
    expect(app.gameBest?.submit(21)).toBe(21);
    expect(store.map.get(BEST_SCORE_KEY)).toBe('21');
    expect(BEST_SCORE_KEY).toBe('costume-companion.ghost-jump.best');
  });

  it('a best store over a storage that throws never throws', async () => {
    const throwing: KeyValueStore = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    const app = await build({ seedDemoGame: false, store: throwing });
    expect(app.gameBest?.get()).toBe(0);
    expect(() => app.gameBest?.submit(5)).not.toThrow();
  });

  it('buildWebApp gives the game its own rng, not the engine one', async () => {
    const app = await build({ seedDemoGame: false });
    expect(app.gameRng).toBeDefined();
    expect(app.gameRng).not.toBe(app.platform.rng);
  });
});
