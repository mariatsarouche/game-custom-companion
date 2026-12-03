import { createEngine } from '../../src/core/engine';
import type { Engine } from '../../src/core/engine';
import { computeTier } from '../../src/core/escalation';
import { acknowledgeReminder, expireReminders, issueReminder, observeRun } from '../../src/core/reminders';
import type { ReminderState } from '../../src/core/reminders';
import type { Rng } from '../../src/core/rng';
import { DEFAULT_CHARACTER_ID } from '../../src/core/themes';
import type { CharacterPack, ModifierPack } from '../../src/core/themes';
import type { Clock, LocalTime, Ms, NotificationSettings, OutgoingEvent, Snapshot, Tier } from '../../src/core/types';
import type { ActivityTracker } from './activity';
import { createGlobalStateStorage } from './globalStateStorage';
import type { MementoLike } from './globalStateStorage';
import { loadBundledPacks } from './packs';
import { closeAtHeartbeat, heartbeat, startCounting, stopCounting, viewRun } from './run';
import type { RunState } from './run';
import { loadRun, saveRun } from './runStore';
import type { Settings } from './settings';

const CODING_EXECUTABLE = 'coding';
const CODING_NAME = 'coding';
const MS_PER_MINUTE = 60_000;

export interface HostDeps {
  clock: Clock;
  rng: Rng;
  ids: () => string;
  localTime: LocalTime;
  memento: MementoLike;
  tracker: ActivityTracker;
}

/** What the status bar and the reminders read. Always consistent with each other. */
export interface HostStatus {
  totals: Snapshot['totals'];
  /** Counted minutes of the current run. Idle gaps are not included. */
  continuousMinutes: number;
  tier: Tier;
  counting: boolean;
  notificationSettings: NotificationSettings;
}

export interface Host {
  engine: Engine;
  gameId: string;
  characters: readonly CharacterPack[];
  modifiers: readonly ModifierPack[];
  /** Events from loading saved data (engine warnings, an invalid saved run). */
  startupEvents: readonly OutgoingEvent[];
  /** Ticks the engine, syncs counting with the tracker, updates the tier and reminders. */
  poll(): OutgoingEvent[];
  /** Sets the idle cut-off, goals and packs. The tier is updated at once; reminders wait for the next poll. */
  applySettings(settings: Settings): OutgoingEvent[];
  /** Got it on a reminder. */
  acknowledge(reminderId: string, at: Ms): void;
  status(): HostStatus;
}

/**
 * The engine keeps sessions, today and week totals, goals and packs. Continuous time, the tier and
 * reminders are computed here from the counted stretches only, with the engine's own pure functions
 * (computeTier, observeRun, expireReminders, issueReminder), because the engine counts short idle gaps
 * as play. The engine's own tier and reminder events are not used.
 */
export async function createHost(deps: HostDeps): Promise<Host> {
  const packs = loadBundledPacks();
  const engine = await createEngine({
    clock: deps.clock,
    rng: deps.rng,
    storage: createGlobalStateStorage(deps.memento),
    localTime: deps.localTime,
    ids: deps.ids,
    knownPackIds: [...packs.characters.map((c) => c.id), ...packs.modifiers.map((m) => m.id)],
    defaultPackId: DEFAULT_CHARACTER_ID,
  });
  const startupEvents: OutgoingEvent[] = [...engine.startupEvents];

  // One synthetic game stands for "coding". Added on the first start, found again afterwards.
  const findGame = () => engine.getSnapshot().games.find((g) => g.executable === CODING_EXECUTABLE && g.removedAt === undefined);
  if (findGame() === undefined) {
    engine.dispatch({ type: 'GameAdded', game: { name: CODING_NAME, source: 'manual', executable: CODING_EXECUTABLE } });
  }
  const game = findGame();
  if (game === undefined) throw new Error('could not register the coding game');
  const gameId = game.id;

  // Restore the run like the engine restores sessions: an open stretch closes at its last heartbeat.
  const stored = loadRun(deps.memento);
  if (stored.invalid) {
    startupEvents.push({ type: 'Warning', code: 'RUN_STATE_INVALID', message: 'Saved run state was invalid; starting a new run.' });
  }
  let run: RunState = closeAtHeartbeat(stored.run);
  let reminders: ReminderState = stored.reminders;
  let lastPollAt: Ms | null = null;
  const breakMs = () => engine.getSnapshot().goals.breakMinutes * MS_PER_MINUTE;
  const save = () => {
    void Promise.resolve(saveRun(deps.memento, { run, reminders })).catch(() => undefined);
  };

  function computeCurrentTier(now: Ms): { tier: Tier; runStart: Ms | null; activeMinutes: number } {
    const snap = engine.getSnapshot();
    const view = viewRun(run, now, breakMs());
    // A new run (or the end of one) resets the reminder flags of the old run.
    reminders = observeRun(reminders, view.runStart);
    const value = computeTier(
      {
        continuousMinutes: view.activeMinutes,
        todayMinutes: snap.totals.todayMinutes,
        ignoredReminders: reminders.ignoredReminders,
      },
      snap.goals,
    );
    return { tier: value, runStart: view.runStart, activeMinutes: view.activeMinutes };
  }

  let tier: Tier = computeCurrentTier(deps.clock.now()).tier;
  save();

  function updateTier(now: Ms, events: OutgoingEvent[]): void {
    const next = computeCurrentTier(now).tier;
    if (next !== tier) events.push({ type: 'TierChanged', from: tier, to: next, at: now });
    tier = next;
  }

  function poll(): OutgoingEvent[] {
    const now = deps.clock.now();
    const events: OutgoingEvent[] = [];
    // The engine tick: heartbeats and suspend detection. Its own tier and reminder events are not used.
    for (const event of engine.tick()) if (event.type === 'Warning') events.push(event);
    // Mirror the engine: a gap between ticks longer than maxTickGapSeconds is a sleep, and the open
    // stretch ends at its last heartbeat.
    const gapMs = engine.config.maxTickGapSeconds * 1000;
    if (lastPollAt !== null && now - lastPollAt > gapMs) run = closeAtHeartbeat(run);
    else run = heartbeat(run, now);
    lastPollAt = now;

    const open = engine.getSnapshot().openSessions.find((s) => s.gameId === gameId);
    const active = deps.tracker.isActive();
    if (active && open === undefined) {
      engine.dispatch({ type: 'GameStarted', gameId, at: now });
      run = startCounting(run, now, breakMs());
    } else if (!active && open !== undefined) {
      // Counting ended when the idle time ran out or focus was lost, not at this tick.
      const until = deps.tracker.activeUntil() ?? now;
      const at = Math.min(now, Math.max(open.startedAt, until));
      engine.dispatch({ type: 'GameStopped', gameId, at });
      run = stopCounting(run, at);
    } else if (open === undefined && run.openSince !== null) {
      run = closeAtHeartbeat(run); // the engine closed the session (sleep): keep both in step
    }

    reminders = expireReminders(reminders, now);
    updateTier(now, events);
    const issued = issueReminder(reminders, { tier, running: run.openSince !== null, now }, engine.config, deps.ids);
    reminders = issued.state;
    events.push(...issued.events);
    save();
    return events;
  }

  function applySettings(settings: Settings): OutgoingEvent[] {
    deps.tracker.setIdleMinutes(settings.idleMinutes);
    const snap = engine.getSnapshot();
    const events: OutgoingEvent[] = [];
    const g = snap.goals;
    const want = settings.goals;
    if (
      g.dailyLimitMinutes !== want.dailyLimitMinutes ||
      g.maxContinuousMinutes !== want.maxContinuousMinutes ||
      g.breakMinutes !== want.breakMinutes
    ) {
      events.push(...engine.dispatch({ type: 'GoalsChanged', goals: want }));
    }
    if (snap.activePackIds.join(',') !== settings.packIds.join(',')) {
      events.push(...engine.dispatch({ type: 'ActivePacksChanged', activePackIds: [...settings.packIds] }));
    }
    updateTier(deps.clock.now(), events);
    save();
    return events;
  }

  function acknowledge(reminderId: string, at: Ms): void {
    reminders = acknowledgeReminder(reminders, reminderId, at);
    save();
  }

  function status(): HostStatus {
    const now = deps.clock.now();
    const snap = engine.getSnapshot();
    const view = viewRun(run, now, breakMs());
    return {
      totals: snap.totals,
      continuousMinutes: view.activeMinutes,
      tier,
      counting: view.counting,
      notificationSettings: snap.notificationSettings,
    };
  }

  return {
    engine,
    gameId,
    characters: packs.characters,
    modifiers: packs.modifiers,
    startupEvents,
    poll,
    applySettings,
    acknowledge,
    status,
  };
}
