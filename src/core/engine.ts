import { computeContinuousMinutes, computeRunStart } from './continuous';
import { computeTier } from './escalation';
import { validateGoals } from './goals';
import { addGame, removeGame, restoreGame, updateGame } from './library';
import { loadSavedData, saveSavedData } from './persistence';
import { acknowledgeReminder, expireReminders, issueReminder, observeRun } from './reminders';
import type { Rng } from './rng';
import { applyGameSignal, applyTickToSessions, closeOpenSessionsAtHeartbeat, closeSessionsForGame } from './sessions';
import { computeTotals } from './totals';
import type { Clock, EngineConfig, EngineEvent, LocalTime, Ms, OutgoingEvent, Session, Snapshot, Storage, Tier } from './types';

/** maxTickGapSeconds stays in seconds (documented exception to the minutes rule). */
export const DEFAULT_ENGINE_CONFIG: EngineConfig = {
  maxTickGapSeconds: 120,
  ackWindowMinutes: 10,
};

export interface EngineDeps {
  clock: Clock;
  rng: Rng;
  storage: Storage;
  localTime: LocalTime;
  /** One shared id source for games, sessions and reminders. */
  ids: () => string;
  knownPackIds: readonly string[];
  defaultPackId: string;
  config?: Partial<EngineConfig>;
}

export interface Engine {
  /** Applies one event and returns the outgoing events it caused. */
  dispatch(event: EngineEvent): OutgoingEvent[];
  /** Advances the engine to clock.now(): heartbeat, suspend detection. Returns the outgoing events. */
  tick(): OutgoingEvent[];
  /** Registers a listener called with a fresh snapshot copy after every effective dispatch and valid tick. Returns the unsubscribe function. */
  subscribe(listener: (snapshot: Snapshot) => void): () => void;
  getSnapshot(): Snapshot;
  /** Startup warnings, read-only. */
  readonly startupEvents: readonly OutgoingEvent[];
  /** Effective engine config, read-only. */
  readonly config: Readonly<EngineConfig>;
}

/** Not provided (undefined) uses the default silently. Not a positive finite number: default plus one warning. */
function resolveConfigField(
  name: keyof EngineConfig,
  value: number | undefined,
  fallback: number,
  warnings: OutgoingEvent[],
): number {
  if (value === undefined) return fallback;
  if (Number.isFinite(value) && value > 0) return value;
  warnings.push({
    type: 'Warning',
    code: 'INVALID_CONFIG',
    message: `${name} must be a positive finite number, got ${String(value)}. Using ${fallback}.`,
  });
  return fallback;
}

export async function createEngine(deps: EngineDeps): Promise<Engine> {
  const startupEvents: OutgoingEvent[] = [];
  const config: EngineConfig = {
    maxTickGapSeconds: resolveConfigField(
      'maxTickGapSeconds',
      deps.config?.maxTickGapSeconds,
      DEFAULT_ENGINE_CONFIG.maxTickGapSeconds,
      startupEvents,
    ),
    ackWindowMinutes: resolveConfigField(
      'ackWindowMinutes',
      deps.config?.ackWindowMinutes,
      DEFAULT_ENGINE_CONFIG.ackWindowMinutes,
      startupEvents,
    ),
  };

  // Load after the config is resolved: config warnings first, then load warnings.
  const loaded = await loadSavedData(deps.storage, {
    knownPackIds: deps.knownPackIds,
    defaultPackId: deps.defaultPackId,
  });
  const state = loaded.state;
  startupEvents.push(...loaded.warnings);
  // Startup recovery (R5.3): close sessions left open at their persisted heartbeat, before any signal.
  // readonly dropped; see the Task 12 note (identity) in tasks.md
  state.sessions = closeOpenSessionsAtHeartbeat(state.sessions) as typeof state.sessions;

  let lastTickAt: Ms | null = null;
  // Evaluated only on tick (initial 0).
  let tier: Tier = 0;

  // Serialized write queue: one write at a time, in order. saveSavedData never throws, so a failed
  // save leaves the chain intact and the next change writes the latest full state.
  let writeQueue: Promise<unknown> = Promise.resolve();
  function scheduleSave(): void {
    writeQueue = writeQueue.then(() => saveSavedData(deps.storage, state));
  }

  /** Applies one event to the state and returns the outgoing events it caused. */
  function applyEvent(event: EngineEvent): OutgoingEvent[] {
    switch (event.type) {
      case 'GoalsChanged': {
        const result = validateGoals(event.goals);
        if (!result.ok) {
          return [
            {
              type: 'Warning',
              code: 'INVALID_GOALS',
              message: `Goals not changed: ${result.errors.join('; ')}`,
            },
          ];
        }
        state.goals = result.goals;
        return [];
      }
      case 'GameAdded': {
        const result = addGame(state.games, event.game, deps.ids);
        if (!result.ok) {
          // R1.6: the game matches a removed one. Nothing is added and no id is used; the UI offers a restore.
          if (result.matchesRemoved !== undefined) {
            return [
              {
                type: 'Warning',
                code: 'MATCHES_REMOVED',
                message: `Game not added: it matches the removed game '${result.matchesRemoved.name}'.`,
                gameId: result.matchesRemoved.id,
              },
            ];
          }
          return [
            {
              type: 'Warning',
              code: 'INVALID_EVENT',
              message: `Game not added: ${result.errors.join('; ')}`,
            },
          ];
        }
        state.games = result.library;
        if (result.conflicts.length > 0) {
          return [
            {
              type: 'Warning',
              code: 'EXECUTABLE_CONFLICT',
              message: `Game '${result.game.name}' shares its executable with another game.`,
            },
          ];
        }
        return [];
      }
      case 'GameUpdated': {
        const result = updateGame(state.games, event.gameId, { name: event.name, executable: event.executable });
        if (!result.ok) {
          return [
            {
              type: 'Warning',
              code: 'INVALID_EVENT',
              message: `Game not updated: ${result.errors.join('; ')}`,
            },
          ];
        }
        state.games = result.library;
        if (result.conflicts.length > 0) {
          return [
            {
              type: 'Warning',
              code: 'EXECUTABLE_CONFLICT',
              message: `Game '${result.game.name}' shares its executable with another game.`,
            },
          ];
        }
        return [];
      }
      case 'GameRestored': {
        const result = restoreGame(state.games, event.gameId, event.edits);
        if (!result.ok) {
          return [
            {
              type: 'Warning',
              code: 'INVALID_EVENT',
              message: `Game not restored: ${result.errors.join('; ')}`,
            },
          ];
        }
        state.games = result.library;
        if (result.conflicts.length > 0) {
          return [
            {
              type: 'Warning',
              code: 'EXECUTABLE_CONFLICT',
              message: `Game '${result.game.name}' shares its executable with another game.`,
            },
          ];
        }
        return [];
      }
      case 'GameStarted':
      case 'GameStopped': {
        const result = applyGameSignal(state.sessions, state.games, event, deps.ids);
        // readonly dropped; see the Task 12 note (identity) in tasks.md
        state.sessions = result.sessions as Session[];
        return [...result.warnings];
      }
      case 'GameRemoved': {
        const at = deps.clock.now();
        const removed = removeGame(state.games, event.gameId, at);
        if (!removed.ok) {
          return [
            {
              type: 'Warning',
              code: 'INVALID_EVENT',
              message: `Game not removed: ${removed.errors.join('; ')}`,
            },
          ];
        }
        const closed = closeSessionsForGame(state.sessions, event.gameId, at);
        // readonly dropped; see the Task 12 note (identity) in tasks.md
        state.games = removed.library;
        state.sessions = closed.sessions as Session[];
        return [...closed.warnings];
      }
      case 'ActivePacksChanged': {
        const ids = event.activePackIds;
        // Checks in order, the first that fails ignores the whole event.
        if (ids.length === 0) {
          return [{ type: 'Warning', code: 'INVALID_EVENT', message: 'Active packs not changed: the list is empty.' }];
        }
        const unknown = ids.find((id) => !deps.knownPackIds.includes(id));
        if (unknown !== undefined) {
          return [{ type: 'Warning', code: 'MISSING_PACK', message: `Active packs not changed: unknown pack '${unknown}'.` }];
        }
        if (new Set(ids).size !== ids.length) {
          return [{ type: 'Warning', code: 'INVALID_EVENT', message: 'Active packs not changed: duplicate pack id.' }];
        }
        state.activePackIds = [...ids];
        return [];
      }
      case 'NotificationSettingsChanged': {
        // Untrusted at runtime: every provided field must be a boolean, else the whole event is ignored.
        const provided: unknown = event.settings;
        if (typeof provided !== 'object' || provided === null || Array.isArray(provided)) {
          return [{ type: 'Warning', code: 'INVALID_EVENT', message: 'Notification settings not changed: settings must be an object.' }];
        }
        const candidate = provided as Record<string, unknown>;
        const next = { ...state.notificationSettings };
        for (const key of ['enabled', 'muted'] as const) {
          const value = candidate[key];
          if (value === undefined) continue; // an explicit undefined means "not provided"
          if (typeof value !== 'boolean') {
            return [{ type: 'Warning', code: 'INVALID_EVENT', message: `Notification settings not changed: ${key} must be a boolean.` }];
          }
          next[key] = value;
        }
        // Nothing provided, or every provided value equals the stored one: keep the same object,
        // so the change check sees no change and nothing is saved.
        const current = state.notificationSettings;
        if (next.enabled === current.enabled && next.muted === current.muted) return [];
        state.notificationSettings = next;
        return [];
      }
      case 'ReminderAcknowledged':
        // An unknown, already-acknowledged or late id leaves the state as it is, with no warning.
        // readonly dropped; see the Task 12 note (identity) in tasks.md
        state.reminderState = acknowledgeReminder(
          state.reminderState,
          event.reminderId,
          event.at,
        ) as typeof state.reminderState;
        return [];
      default: {
        const unreachable: never = event;
        return unreachable;
      }
    }
  }

  const listeners = new Set<(snapshot: Snapshot) => void>();
  /**
   * Each listener gets its own snapshot copy. Delivery iterates a copy of the listener set, so a
   * listener may unsubscribe during delivery. A throwing listener is caught: it must not stop the
   * other listeners, the dispatch or the tick.
   */
  function notify(): void {
    for (const listener of [...listeners]) {
      try {
        listener(engine.getSnapshot());
      } catch {
        // Soft failure: a broken listener never breaks the engine.
      }
    }
  }

  const engine: Engine = {
    dispatch(event: EngineEvent): OutgoingEvent[] {
      // "Changed" is decided by reference inequality (Task 12 note, identity): the core functions
      // return the same object or array for an ignored event. Accepted pack and settings events
      // always store a new object, so they count as changes.
      const before = [
        state.games,
        state.sessions,
        state.goals,
        state.reminderState,
        state.activePackIds,
        state.notificationSettings,
      ];
      const out = applyEvent(event);
      const after = [
        state.games,
        state.sessions,
        state.goals,
        state.reminderState,
        state.activePackIds,
        state.notificationSettings,
      ];
      if (after.some((value, i) => value !== before[i])) {
        scheduleSave();
        notify();
      }
      return out;
    },
    tick(): OutgoingEvent[] {
      const now = deps.clock.now();
      const result = applyTickToSessions(state.sessions, lastTickAt, now, config.maxTickGapSeconds);
      // An invalid now (INVALID_EVENT) changes nothing and lastTickAt is not stored.
      if (result.warnings.length > 0) return [...result.warnings];
      const sessionsBefore = state.sessions;
      const reminderStateBefore = state.reminderState;
      // readonly dropped; see the Task 12 note (identity) in tasks.md
      state.sessions = result.sessions as Session[];
      lastTickAt = now;
      // Tier input: continuous play counts only while a session is open (R8.5).
      const running = state.sessions.some((x) => x.endedAt === null);
      // Tick order: sessions, observeRun (break detection), expireReminders, tier, issue.
      // readonly dropped; see the Task 12 note (identity) in tasks.md
      const runStart = computeRunStart(state.sessions, now, state.goals.breakMinutes);
      state.reminderState = observeRun(state.reminderState, runStart) as typeof state.reminderState;
      state.reminderState = expireReminders(state.reminderState, now) as typeof state.reminderState;
      const previousTier = tier;
      tier = computeTier(
        {
          continuousMinutes: running
            ? computeContinuousMinutes(state.sessions, now, state.goals.breakMinutes)
            : 0,
          todayMinutes: computeTotals(state.sessions, state.games, now, deps.localTime).todayMinutes,
          ignoredReminders: state.reminderState.ignoredReminders,
        },
        state.goals,
      );
      const events: OutgoingEvent[] = [];
      if (tier !== previousTier) {
        events.push({ type: 'TierChanged', from: previousTier, to: tier, at: now });
      }
      // The engine always emits ReminderIssued; adapters honour notificationSettings.
      const issued = issueReminder(state.reminderState, { tier, running, now }, config, deps.ids);
      // readonly dropped; see the Task 12 note (identity) in tasks.md
      state.reminderState = issued.state as typeof state.reminderState;
      events.push(...issued.events);
      // Save only when the tick changed sessions or reminderState (reference inequality).
      if (state.sessions !== sessionsBefore || state.reminderState !== reminderStateBefore) {
        scheduleSave();
      }
      notify();
      return events;
    },
    subscribe(listener: (snapshot: Snapshot) => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot(): Snapshot {
      const now = deps.clock.now();
      return {
        now,
        games: state.games.map((g) => ({ ...g })),
        openSessions: state.sessions.filter((s) => s.endedAt === null).map((s) => ({ ...s })),
        totals: computeTotals(state.sessions, state.games, now, deps.localTime),
        continuousMinutes: computeContinuousMinutes(state.sessions, now, state.goals.breakMinutes),
        tier,
        ignoredReminders: state.reminderState.ignoredReminders,
        goals: { ...state.goals },
        activePackIds: [...state.activePackIds],
        notificationSettings: { ...state.notificationSettings },
      };
    },
    startupEvents,
    config,
  };
  return engine;
}

/** A clock the engine can read and a driver can move forward (SimulatedClock fits). */
export type AdvanceableClock = Clock & { advance(ms: number): void };

/**
 * Moves `clock` forward by `ms` and ticks `engine` in steps of at most
 * max(1, floor(maxTickGapSeconds * 1000)) ms, so a fast-forward never looks like a suspend.
 * The last step is the remainder. Returns every event, in order.
 * `clock` MUST be the same object that was given to createEngine.
 * Does nothing and returns [] when `ms` is not a positive integer.
 */
export function advance(engine: Engine, clock: AdvanceableClock, ms: number): OutgoingEvent[] {
  if (!Number.isInteger(ms) || ms <= 0) return [];
  const step = Math.max(1, Math.floor(engine.config.maxTickGapSeconds * 1000));
  const events: OutgoingEvent[] = [];
  for (let done = 0; done < ms; done += step) {
    clock.advance(Math.min(step, ms - done));
    events.push(...engine.tick());
  }
  return events;
}
