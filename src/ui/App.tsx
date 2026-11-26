import type { Engine } from '../core/engine';
import type { CharacterPack, ModifierPack } from '../core/themes';
import type { Platform } from '../ports/Platform';
import type { Scheduler } from '../ports/Scheduler';
import { DevPanel } from './DevPanel';
import { floorMinutes, tierName } from './format';
import type { LogStore } from './logStore';
import type { Shell } from './shell';
import { ToastHost } from './ToastHost';
import type { ToastStore } from './toasts';
import { useSnapshot } from './useSnapshot';

export interface AppProps {
  platform: Platform;
  shell: Shell;
  engine: Engine;
  scheduler: Scheduler;
  toasts: ToastStore;
  log: LogStore;
  characters: readonly CharacterPack[];
  modifiers: readonly ModifierPack[];
  rawSvg: ReadonlyMap<string, string>;
}

export function App({ platform, shell, engine, scheduler, toasts, log, characters, modifiers }: AppProps) {
  const snapshot = useSnapshot(engine, shell, scheduler);
  const demo = platform.capabilities.demoControls ? platform.demo : undefined;
  return (
    <main>
      <h1>gameCustomCompanion</h1>
      <p>Today: {floorMinutes(snapshot.totals.todayMinutes)} min</p>
      <p>This week: {floorMinutes(snapshot.totals.weekMinutes)} min</p>
      <p>Mood: {tierName(snapshot.tier)}</p>
      <p>Tier {snapshot.tier}</p>
      <ToastHost shell={shell} store={toasts} />
      {demo !== undefined && (
        <DevPanel
          snapshot={snapshot}
          shell={shell}
          demo={demo}
          log={log}
          characters={characters}
          modifiers={modifiers}
        />
      )}
    </main>
  );
}
