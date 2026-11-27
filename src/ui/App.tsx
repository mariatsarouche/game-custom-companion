import { useEffect } from 'react';
import type { Engine } from '../core/engine';
import type { CharacterPack, ModifierPack } from '../core/themes';
import type { Platform } from '../ports/Platform';
import type { Scheduler } from '../ports/Scheduler';
import { CompanionCard } from './cards/CompanionCard';
import { CostumeCard } from './cards/CostumeCard';
import { DemoCard } from './cards/DemoCard';
import { GoalsCard } from './cards/GoalsCard';
import { LibraryCard } from './cards/LibraryCard';
import { NotificationsCard } from './cards/NotificationsCard';
import { RoomCard } from './cards/RoomCard';
import type { LogStore } from './logStore';
import type { Shell } from './shell';
import { Stage } from './Stage';
import { staleToastIds } from './staleToasts';
import { ToastHost } from './ToastHost';
import type { ToastStore } from './toasts';
import { useTheme } from './theme/useTheme';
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

export function App({ platform, shell, engine, scheduler, toasts, log, characters, modifiers, rawSvg }: AppProps) {
  const snapshot = useSnapshot(engine, shell, scheduler);
  const demo = platform.capabilities.demoControls ? platform.demo : undefined;
  const theme = useTheme(snapshot, { characters, modifiers });
  const accessorySvg = theme.accessoryUrl === null ? undefined : rawSvg.get(theme.accessoryUrl);
  // A toast shown above the presentation tier is stale: remove it (never acknowledge it). The effect
  // depends on the tier and the store, not on the list, so it runs when the tier changes.
  useEffect(() => {
    for (const id of staleToastIds(toasts.list(), theme.tier)) toasts.dismiss(id);
  }, [theme.tier, toasts]);
  return (
    <Stage tier={theme.tier} accent={theme.accent} patternUrl={theme.patternUrl ?? undefined}>
      <main>
        <h1>Costume Companion</h1>
        <div className="page-grid">
          <div className="area-room">
            <RoomCard tier={theme.tier} accessorySvg={accessorySvg} />
          </div>
          <div className="area-companion">
            <CompanionCard snapshot={snapshot} tier={theme.tier} />
          </div>
          <div className="area-costume">
            <CostumeCard snapshot={snapshot} shell={shell} characters={characters} modifiers={modifiers} rawSvg={rawSvg} />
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
            </div>
          )}
        </div>
        <ToastHost shell={shell} store={toasts} lookFor={theme.lookFor} accessorySvg={accessorySvg} />
      </main>
    </Stage>
  );
}
