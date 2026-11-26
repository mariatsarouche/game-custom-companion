import type { Engine } from '../core/engine';
import type { CharacterPack, ModifierPack } from '../core/themes';
import type { Platform } from '../ports/Platform';
import type { Scheduler } from '../ports/Scheduler';
import { RoomCard } from './cards/RoomCard';
import { DevPanel } from './DevPanel';
import { floorMinutes, tierName } from './format';
import { GlassCard } from './GlassCard';
import type { LogStore } from './logStore';
import type { Shell } from './shell';
import { Stage } from './Stage';
import { ToastHost } from './ToastHost';
import type { ToastStore } from './toasts';
import { useSnapshot } from './useSnapshot';
import './tokens.css';
import './glass.css';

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
    <Stage tier={snapshot.tier}>
      <main>
        <h1>Costume Companion</h1>
        <div className="page-grid">
          <div className="area-room">
            <RoomCard tier={snapshot.tier} />
          </div>
          <div className="area-companion">
            <GlassCard title="Companion" defaultOpen>
              <p>Today: {floorMinutes(snapshot.totals.todayMinutes)} min</p>
              <p>This week: {floorMinutes(snapshot.totals.weekMinutes)} min</p>
              <p>Mood: {tierName(snapshot.tier)}</p>
              <p>Tier {snapshot.tier}</p>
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
            </GlassCard>
          </div>
        </div>
        <ToastHost shell={shell} store={toasts} />
      </main>
    </Stage>
  );
}
