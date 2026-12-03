import { useEffect, useRef, useState } from 'react';
import type { CharacterPack } from '../core/themes';
import type { Snapshot } from '../core/types';
import type { Platform } from '../ports/Platform';
import { stepWelcome, welcomeLine } from './welcome';
import type { WelcomeStore } from './welcome';

/**
 * The welcome note to show, or null. Decided once on the first render (first open of the local day) and
 * again each time a session starts after none was running (first session after a full break). Without a
 * store, or without a welcome in the active pack, nothing shows. The note stays until dismissed.
 */
export function useWelcome(
  store: WelcomeStore | undefined,
  platform: Pick<Platform, 'clock' | 'localTime'>,
  snapshot: Pick<Snapshot, 'openSessions' | 'goals' | 'now'>,
  character: Pick<CharacterPack, 'welcome'> | null,
): { text: string | null; dismiss: () => void } {
  const [text, setText] = useState<string | null>(null);
  const wasRunning = useRef<boolean | null>(null);
  const running = snapshot.openSessions.length > 0;
  const { breakMinutes } = snapshot.goals;
  useEffect(() => {
    if (store === undefined) return;
    const now = platform.clock.now();
    const kind = stepWelcome({ store, before: wasRunning.current, running, now, dayStart: platform.localTime.dayStart(now), breakMinutes });
    wasRunning.current = running;
    const line = kind === null ? null : welcomeLine(character, kind);
    if (line !== null) setText(line);
  }, [store, platform, running, breakMinutes, character, snapshot.now]);
  return { text, dismiss: () => setText(null) };
}
