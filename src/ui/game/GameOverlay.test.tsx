import { renderToStaticMarkup } from 'react-dom/server';
import { isValidElement } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { SeededRng } from '../../core/rng';
import { FAST_FORWARD_STEPS } from '../forms';
import { FastForwardButtons, GameOverlay } from './GameOverlay';
import type { GameOverlayProps } from './GameOverlay';

const best = { get: () => 7, submit: (n: number) => n };

function render(overrides: Partial<GameOverlayProps> = {}): string {
  return renderToStaticMarkup(
    <GameOverlay shell={{ advance: () => undefined }} rng={new SeededRng(1)} returnTo={() => null} onClose={() => undefined} {...overrides} />,
  );
}

describe('GameOverlay markup', () => {
  it('is a dialog labelled by its visible heading "Ghost jump"', () => {
    const html = render();
    const label = /aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(html).toContain('role="dialog"');
    expect(label, 'aria-labelledby is present').toBeTypeOf('string');
    expect(html).toContain(`<h2 id="${label}" class="jump-title" tabindex="-1">Ghost jump</h2>`);
  });

  it('is not a top-layer dialog: no <dialog> element and no popover', () => {
    const html = render();
    expect(html).not.toContain('<dialog');
    expect(html).not.toContain('popover');
    expect(html).not.toContain('aria-modal');
  });

  it('can take focus itself (tabindex -1) so Space jumps at once', () => {
    expect(render()).toContain('tabindex="-1"');
  });

  it('shows the visible hint "Esc to close" and a Close button', () => {
    const html = render();
    expect(html).toContain('<span class="jump-hint">Esc to close</span>');
    expect(html).toContain('>Close</button>');
  });

  it('has the three fast-forward buttons, labelled like the Demo card, in order, after Close', () => {
    const html = render();
    let at = html.indexOf('>Close</button>');
    expect(at).toBeGreaterThan(0);
    for (const item of FAST_FORWARD_STEPS) {
      const next = html.indexOf(`>${item.label}</button>`);
      expect(next, item.label).toBeGreaterThan(at);
      at = next;
    }
  });

  it('has a canvas that is an image with a label', () => {
    const html = render();
    expect(html).toMatch(/<canvas[^>]*role="img"/);
    expect(html).toContain('aria-label="Ghost jump game"');
  });

  it('shows the score as text, and the best score only when a best store is given', () => {
    expect(render()).toContain('Score: 0');
    expect(render()).not.toContain('Best:');
    expect(render({ best })).toContain('Best: 7');
  });

  it('has a polite live region, empty while playing', () => {
    expect(render()).toContain('<p class="jump-live" aria-live="polite"></p>');
  });

  it('in the ready state tells how to start, and has no game over text', () => {
    const html = render();
    expect(html).toContain('Press Space, tap or click to start');
    expect(html).not.toContain('Game over');
    expect(html).not.toContain('Play again');
  });

  it('in the running state shows neither the start text nor game over', () => {
    const html = render({ initialView: { phase: 'running', score: 3 } });
    expect(html).not.toContain('Press Space');
    expect(html).not.toContain('Game over');
  });

  it('in the over state shows Game over, the score, Play again and announces it', () => {
    const html = render({ initialView: { phase: 'over', score: 12 } });
    expect(html).toContain('Game over</p>');
    expect(html).toContain('Score: 12');
    expect(html).toContain('>Play again</button>');
    expect(html).toContain('aria-live="polite">Game over, score 12</p>');
    expect(html).toContain('data-over="true"');
    expect(html).not.toContain('Press Space');
  });

  it('marks the canvas data-over false before the round ends (the shake hook)', () => {
    expect(render()).toContain('data-over="false"');
  });
});

describe('FastForwardButtons', () => {
  function buttons(shell: { advance: (ms: number) => void }): ReactElement<{ onClick: () => void; children: ReactNode }>[] {
    const tree = FastForwardButtons({ shell });
    const children = (tree.props as { children: unknown }).children;
    const list = Array.isArray(children) ? children : [children];
    return list.filter(isValidElement) as ReactElement<{ onClick: () => void; children: ReactNode }>[];
  }

  it('pressing each button calls shell.advance with the Demo card value', () => {
    const calls: number[] = [];
    const found = buttons({ advance: (ms) => calls.push(ms) });
    expect(found).toHaveLength(FAST_FORWARD_STEPS.length);
    found.forEach((button, i) => {
      expect(button.props.children).toBe(FAST_FORWARD_STEPS[i]?.label);
      button.props.onClick();
    });
    expect(calls).toEqual(FAST_FORWARD_STEPS.map((s) => s.ms));
    expect(calls).toEqual([900_000, 3_600_000, 10_800_000]);
  });
});
