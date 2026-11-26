import { useEffect, useState } from 'react';
import { activeGames } from '../core/library';
import { resolveActive } from '../core/themes';
import type { CharacterPack, ModifierPack } from '../core/themes';
import type { OutgoingEvent, Snapshot } from '../core/types';
import type { DemoControls } from '../ports/Platform';
import { floorMinutes, tierName } from './format';
import type { LogStore } from './logStore';
import { FAST_FORWARD_STEPS, nextActiveIds, parseGameForm, parseGoalsForm } from './forms';
import type { Shell } from './shell';

export interface DevPanelProps {
  snapshot: Snapshot;
  shell: Shell;
  demo: DemoControls;
  log: LogStore;
  characters: readonly CharacterPack[];
  modifiers: readonly ModifierPack[];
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

export function DevPanel({ snapshot, shell, demo, log, characters, modifiers }: DevPanelProps) {
  const [entries, setEntries] = useState<OutgoingEvent[]>(() => log.list());
  useEffect(() => {
    const unsubscribe = log.subscribe(() => setEntries(log.list()));
    return unsubscribe;
  }, [log]);
  const [name, setName] = useState('');
  const [executable, setExecutable] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [dailyLimit, setDailyLimit] = useState(() => String(snapshot.goals.dailyLimitMinutes));
  const [maxContinuous, setMaxContinuous] = useState(() =>
    String(snapshot.goals.maxContinuousMinutes),
  );
  const [breakLength, setBreakLength] = useState(() => String(snapshot.goals.breakMinutes));
  const [goalErrors, setGoalErrors] = useState<string[]>([]);

  function addGameFromForm(): void {
    const parsed = parseGameForm({ name, executable });
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors([]);
    shell.dispatch({ type: 'GameAdded', game: parsed.game });
    setName('');
    setExecutable('');
  }

  const active = resolveActive(snapshot.activePackIds, characters, modifiers);

  function changePack(kind: 'character' | 'modifier', id: string): void {
    shell.dispatch({
      type: 'ActivePacksChanged',
      activePackIds: nextActiveIds(snapshot.activePackIds, characters, modifiers, { kind, id }),
    });
  }

  function submitGoals(): void {
    const parsed = parseGoalsForm({
      dailyLimitMinutes: dailyLimit,
      maxContinuousMinutes: maxContinuous,
      breakMinutes: breakLength,
    });
    if (!parsed.ok) {
      setGoalErrors(parsed.errors);
      return;
    }
    setGoalErrors([]);
    shell.dispatch({ type: 'GoalsChanged', goals: parsed.goals });
  }

  return (
    <details open>
      <summary>Dev panel</summary>
      <p>Today: {floorMinutes(snapshot.totals.todayMinutes)} min</p>
      <p>This week: {floorMinutes(snapshot.totals.weekMinutes)} min</p>
      <ul>
        {snapshot.games.map((game) => (
          <li key={game.id}>
            {game.name}: {floorMinutes(snapshot.totals.perGame[game.id] ?? 0)} min
          </li>
        ))}
      </ul>
      <p>Continuous: {floorMinutes(snapshot.continuousMinutes)} min</p>
      <p>
        Tier: {tierName(snapshot.tier)} ({snapshot.tier})
      </p>
      <p>Ignored reminders: {snapshot.ignoredReminders}</p>
      <section>
        <h3>Games</h3>
        <ul>
          {activeGames(snapshot.games).map((game) => (
            <li key={game.id}>
              {game.name} ({game.executable ?? ''}){' '}
              <button type="button" onClick={() => demo.startGame(game.id)}>
                Start
              </button>
              <button type="button" onClick={() => demo.stopGame(game.id)}>
                Stop
              </button>
              <button type="button" onClick={() => shell.dispatch({ type: 'GameRemoved', gameId: game.id })}>
                Remove
              </button>
            </li>
          ))}
        </ul>
        <label>
          Name <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Executable <input value={executable} onChange={(e) => setExecutable(e.target.value)} />
        </label>
        <button type="button" onClick={addGameFromForm}>
          Add game
        </button>
        {errors.length > 0 && (
          <ul role="alert">
            {errors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h3>Goals</h3>
        <p>
          Current goals: daily {snapshot.goals.dailyLimitMinutes} min, continuous{' '}
          {snapshot.goals.maxContinuousMinutes} min, break {snapshot.goals.breakMinutes} min
        </p>
        <label>
          Daily limit (min){' '}
          <input value={dailyLimit} onChange={(e) => setDailyLimit(e.target.value)} />
        </label>
        <label>
          Max continuous (min){' '}
          <input value={maxContinuous} onChange={(e) => setMaxContinuous(e.target.value)} />
        </label>
        <label>
          Break length (min){' '}
          <input value={breakLength} onChange={(e) => setBreakLength(e.target.value)} />
        </label>
        <button type="button" onClick={submitGoals}>
          Submit
        </button>
        {goalErrors.length > 0 && (
          <ul role="alert">
            {goalErrors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h3>Fast-forward</h3>
        {FAST_FORWARD_STEPS.map((step) => (
          <button key={step.label} type="button" onClick={() => shell.advance(step.ms)}>
            {step.label}
          </button>
        ))}
      </section>
      <section>
        <h3>Notifications</h3>
        <label>
          <input
            type="checkbox"
            checked={snapshot.notificationSettings.enabled}
            onChange={(e) =>
              shell.dispatch({
                type: 'NotificationSettingsChanged',
                settings: { enabled: e.target.checked },
              })
            }
          />{' '}
          Notifications enabled
        </label>
        <label>
          <input
            type="checkbox"
            checked={snapshot.notificationSettings.muted}
            onChange={(e) =>
              shell.dispatch({
                type: 'NotificationSettingsChanged',
                settings: { muted: e.target.checked },
              })
            }
          />{' '}
          Muted
        </label>
      </section>
      <section>
        <h3>Theme</h3>
        <label>
          Character{' '}
          <select value={active.character?.id ?? ''} onChange={(e) => changePack('character', e.target.value)}>
            {characters.map((pack) => (
              <option key={pack.id} value={pack.id}>
                {pack.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Modifier{' '}
          <select value={active.modifier?.id ?? ''} onChange={(e) => changePack('modifier', e.target.value)}>
            {modifiers.map((pack) => (
              <option key={pack.id} value={pack.id}>
                {pack.name}
              </option>
            ))}
          </select>
        </label>
      </section>
      <section>
        <h3>Log</h3>
        <ul>
          {entries.map((entry, index) => (
            <li key={index}>{formatLogEntry(entry)}</li>
          ))}
        </ul>
      </section>
      <section>
        <button type="button" onClick={() => demo.reset()}>
          Reset demo
        </button>
        <p>Ticking pauses in background tabs.</p>
      </section>
    </details>
  );
}
