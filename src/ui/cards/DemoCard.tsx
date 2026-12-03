import { useEffect, useRef, useState } from 'react';
import type { Ref } from 'react';
import type { OutgoingEvent, Snapshot } from '../../core/types';
import type { DemoControls } from '../../ports/Platform';
import type { Scheduler } from '../../ports/Scheduler';
import { tierName } from '../format';
import { FAST_FORWARD_STEPS } from '../forms';
import { GlassCard } from '../GlassCard';
import type { LogStore } from '../logStore';
import { demoGameId, demoSteps, runDemo } from '../runDemo';
import type { Shell } from '../shell';

export interface DemoCardProps {
  snapshot: Snapshot;
  shell: Shell;
  demo: DemoControls;
  log: LogStore;
  scheduler: Scheduler;
  /** Opens the Ghost jump game. */
  onPlay: () => void;
  /** Gives the app the "Play a game" button, so focus can return to it when the game closes. */
  playRef: Ref<HTMLButtonElement>;
}

function formatLogEntry(event: OutgoingEvent): string {
  switch (event.type) {
    case 'TierChanged':
      return `TierChanged ${event.from} to ${event.to}`;
    case 'ReminderIssued':
      return `ReminderIssued tier ${event.tier}`;
    case 'Warning':
      return `Warning ${event.code}: ${event.message}`;
    default: {
      const unreachable: never = event;
      return unreachable;
    }
  }
}

/** The demo controls, open by default (the web page only). This card shows the raw engine tier; every other card shows the presentation tier. */
export function DemoCard({ snapshot, shell, demo, log, scheduler, onPlay, playRef }: DemoCardProps) {
  const [entries, setEntries] = useState<OutgoingEvent[]>(() => log.list());
  useEffect(() => {
    const unsubscribe = log.subscribe(() => setEntries(log.list()));
    return unsubscribe;
  }, [log]);
  const [progress, setProgress] = useState<{ n: number; total: number } | null>(null);
  const [ran, setRan] = useState(false);
  const cancelRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    return () => {
      cancelRef.current?.();
      cancelRef.current = null;
    };
  }, []);
  const gameId = demoGameId(snapshot.games);
  const running = progress !== null;

  function toggleRun(): void {
    if (running) {
      cancelRef.current?.();
      cancelRef.current = null;
      setProgress(null);
      return;
    }
    if (gameId === null) return;
    setRan(true);
    cancelRef.current = runDemo(
      demoSteps(),
      scheduler,
      {
        stopStart: () => {
          demo.stopGame(gameId);
          demo.startGame(gameId);
        },
        advance: (ms) => shell.advance(ms),
      },
      {
        onStep: (n, total) => setProgress({ n, total }),
        onDone: () => {
          cancelRef.current = null;
          setProgress(null);
        },
      },
    );
  }

  return (
    <GlassCard title="Demo controls" defaultOpen>
      <div className="field-row">
        <button type="button" className="glass-button" disabled={!running && gameId === null} onClick={toggleRun}>
          {running ? 'Cancel demo' : 'Run demo'}
        </button>
        {progress !== null && (
          <span className="stat-continuous">
            Step {progress.n} of {progress.total}
          </span>
        )}
        <button type="button" className="glass-button" ref={playRef} disabled={gameId === null} onClick={onPlay}>
          Play a game
        </button>
      </div>
      {gameId === null && <p className="hint">Add a game named Demo game to run the demo or play.</p>}
      {ran && !running && <p className="hint">Press Reset demo before running again.</p>}
      <div className="field-row">
        {FAST_FORWARD_STEPS.map((step) => (
          <button key={step.label} type="button" className="glass-button" onClick={() => shell.advance(step.ms)}>
            {step.label}
          </button>
        ))}
        <button type="button" className="glass-button" onClick={() => demo.reset()}>
          Reset demo
        </button>
      </div>
      <div className="log-box" role="region" aria-label="Demo event log" tabIndex={0}>
        <ul className="log-list">
          {[...entries].reverse().map((entry, index) => (
            <li key={entries.length - index}>{formatLogEntry(entry)}</li>
          ))}
        </ul>
      </div>
      <div className="demo-status">
        <p>
          Engine tier: {tierName(snapshot.tier)} ({snapshot.tier})
        </p>
        <p>Ignored reminders: {snapshot.ignoredReminders}</p>
        <p>Ticking pauses in background tabs.</p>
      </div>
    </GlassCard>
  );
}
