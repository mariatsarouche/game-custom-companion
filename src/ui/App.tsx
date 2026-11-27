import type { Engine } from '../core/engine';
import { effectiveTier, resolveActive } from '../core/themes';
import type { CharacterPack, ModifierPack } from '../core/themes';
import type { Platform } from '../ports/Platform';
import type { Scheduler } from '../ports/Scheduler';
import { CompanionCard } from './cards/CompanionCard';
import { DemoCard } from './cards/DemoCard';
import { GoalsCard } from './cards/GoalsCard';
import { LibraryCard } from './cards/LibraryCard';
import { NotificationsCard } from './cards/NotificationsCard';
import { RoomCard } from './cards/RoomCard';
import { DevPanel } from './DevPanel';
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
  const presentationTier = effectiveTier(snapshot.tier, resolveActive(snapshot.activePackIds, characters, modifiers).modifier);
  return (
    <Stage tier={snapshot.tier}>
      <main>
        <h1>Costume Companion</h1>
        <div className="page-grid">
          <div className="area-room">
            <RoomCard tier={presentationTier} />
          </div>
          <div className="area-companion">
            <CompanionCard snapshot={snapshot} tier={presentationTier} />
          </div>
          <div className="area-library">
            <LibraryCard snapshot={snapshot} shell={shell} demo={demo} />
          </div>
          <div className="area-goals">
            <GoalsCard snapshot={snapshot} shell={shell} />
          </div>
          <div className="area-notifications">
            <NotificationsCard snapshot={snapshot} shell={shell} />
          </div>
          {demo !== undefined && (
            <div className="area-demo">
              <DemoCard snapshot={snapshot} shell={shell} demo={demo} log={log} scheduler={scheduler} />
              <DevPanel
                snapshot={snapshot}
                shell={shell}
                demo={demo}
                log={log}
                characters={characters}
                modifiers={modifiers}
              />
            </div>
          )}
        </div>
        <ToastHost shell={shell} store={toasts} />
      </main>
    </Stage>
  );
}
