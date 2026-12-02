import { useEffect, useRef, useState } from 'react';
import type { Engine } from '../core/engine';
import { resolveActive } from '../core/themes';
import type { CharacterPack, ModifierPack } from '../core/themes';
import type { Tier } from '../core/types';
import type { Platform } from '../ports/Platform';
import type { Scheduler } from '../ports/Scheduler';
import { CompanionCard } from './cards/CompanionCard';
import { CostumeCard, ScareLevelCard } from './cards/CostumeCard';
import { DemoCard } from './cards/DemoCard';
import { GoalsCard } from './cards/GoalsCard';
import { LibraryCard } from './cards/LibraryCard';
import { NotificationsCard } from './cards/NotificationsCard';
import { RoomCard } from './cards/RoomCard';
import type { LogStore } from './logStore';
import type { Shell } from './shell';
import { Stage } from './Stage';
import { toastIdsToClear } from './staleToasts';
import { ToastHost } from './ToastHost';
import type { ToastStore } from './toasts';
import { shouldShake } from './theme/moment';
import { useCostumeSwap } from './theme/useCostumeSwap';
import { useTheme } from './theme/useTheme';
import { SwirlContext } from './ghost/SwirlContext';
import { useSnapshot } from './useSnapshot';
import { useWelcome } from './useWelcome';
import type { WelcomeStore } from './welcome';
import { WelcomeNote } from './WelcomeNote';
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
  /** The browser store for the welcome notes. Without it no welcome note is shown (desktop). */
  welcomeStore?: WelcomeStore;
}

export function App({ platform, shell, engine, scheduler, toasts, log, characters, modifiers, rawSvg, welcomeStore }: AppProps) {
  const snapshot = useSnapshot(engine, shell, scheduler);
  const demo = platform.capabilities.demoControls ? platform.demo : undefined;
  const theme = useTheme(snapshot, { characters, modifiers });
  const activeCharacter = resolveActive(snapshot.activePackIds, characters, modifiers).character;
  const welcome = useWelcome(welcomeStore, platform, snapshot, activeCharacter);
  const accessorySvg = theme.accessoryUrl === null ? undefined : rawSvg.get(theme.accessoryUrl);
  // The room ghost keeps the old hat until it is invisible in the costume change. Toasts use accessorySvg at once.
  const roomGhost = useCostumeSwap(scheduler, activeCharacter?.id ?? null, accessorySvg);
  // The Wardrobe sits in column 2 after Goals when the Demo card is shown (web), and in column 3 between
  // Notifications and Scare level when it is not (desktop). The two places are never both shown.
  const wardrobe = (
    <div className="area-costume">
      <CostumeCard snapshot={snapshot} shell={shell} characters={characters} modifiers={modifiers} rawSvg={rawSvg} />
    </div>
  );
  // A toast shown above the presentation tier is stale: remove it (never acknowledge it). A change of the
  // active character removes every toast. UI only, no engine event. The effect depends on the tier, the
  // character and the store, not on the list.
  const characterId = activeCharacter?.id ?? null;
  const previousCharacterId = useRef<string | null>(null);
  useEffect(() => {
    for (const id of toastIdsToClear(toasts.list(), theme.tier, previousCharacterId.current, characterId)) toasts.dismiss(id);
    previousCharacterId.current = characterId;
  }, [theme.tier, characterId, toasts]);
  // The tier 2 moment: a 450 ms flag when the tier rises to 2 while the page is open, never on load.
  const previousTier = useRef<Tier | null>(null);
  const [moment, setMoment] = useState(false);
  useEffect(() => {
    const shake = shouldShake(previousTier.current, theme.tier);
    previousTier.current = theme.tier;
    if (!shake) return undefined;
    setMoment(true);
    const handle = scheduler.setTimeout(() => setMoment(false), 450);
    return () => {
      scheduler.clearTimeout(handle);
      setMoment(false);
    };
  }, [theme.tier, scheduler]);
  return (
    <Stage tier={theme.tier} accent={theme.accent} rim={theme.rim} backdropUrl={theme.backdropUrl ?? undefined} moment={moment} inpageToasts patternUrl={theme.patternUrl ?? undefined}>
      <main>
        <h1>Costume Companion</h1>
        {welcome.text !== null && <WelcomeNote text={welcome.text} onDismiss={welcome.dismiss} />}
        <div className="page-grid">
          <div className="page-col">
            <div className="area-room">
              <SwirlContext.Provider value={roomGhost.phase}>
                <RoomCard tier={theme.tier} accessorySvg={roomGhost.accessory} />
              </SwirlContext.Provider>
            </div>
            <div className="area-companion">
              <CompanionCard snapshot={snapshot} tier={theme.tier} />
            </div>
          </div>
          <div className="page-col">
            <div className="area-library">
              <LibraryCard snapshot={snapshot} shell={shell} demo={demo} scheduler={scheduler} />
            </div>
            <div className="area-goals">
              <GoalsCard snapshot={snapshot} shell={shell} scheduler={scheduler} />
            </div>
            {demo !== undefined && wardrobe}
          </div>
          <div className="page-col">
            <div className="area-notifications">
              <NotificationsCard snapshot={snapshot} shell={shell} />
            </div>
            {demo === undefined && wardrobe}
            <div className="area-scare">
              <ScareLevelCard snapshot={snapshot} shell={shell} characters={characters} modifiers={modifiers} />
            </div>
            {demo !== undefined && (
              <div className="area-demo">
                <DemoCard snapshot={snapshot} shell={shell} demo={demo} log={log} scheduler={scheduler} />
              </div>
            )}
          </div>
        </div>
        <ToastHost shell={shell} store={toasts} lookFor={theme.lookFor} accessorySvg={accessorySvg} />
      </main>
      {platform.capabilities.demoControls && (
        <footer className="page-footer">
          Made with Kiro for Kiroween 2026 ·{' '}
          <a href="https://github.com/mariatsarouche/game-custom-companion" target="_blank" rel="noopener noreferrer">
            Source on GitHub
          </a>{' '}
          · MIT licence
        </footer>
      )}
    </Stage>
  );
}
