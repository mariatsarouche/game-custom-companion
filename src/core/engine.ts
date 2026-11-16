import { computeContinuousMinutes } from './continuous';
import { parseSavedData } from './persistence';
import type { Rng } from './rng';
import { computeTotals } from './totals';
import type { Clock, EngineConfig, LocalTime, Snapshot, Storage } from './types';
import type { OutgoingEvent } from './types';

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
  const state = parseSavedData(null, {
    knownPackIds: deps.knownPackIds,
    defaultPackId: deps.defaultPackId,
  }).state;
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

  return {
    getSnapshot(): Snapshot {
      const now = deps.clock.now();
      return {
        now,
        games: state.games.map((g) => ({ ...g })),
        openSessions: state.sessions.filter((s) => s.endedAt === null).map((s) => ({ ...s })),
        totals: computeTotals(state.sessions, state.games, now, deps.localTime),
        continuousMinutes: computeContinuousMinutes(state.sessions, now, state.goals.breakMinutes),
        tier: 0,
        ignoredReminders: state.reminderState.ignoredReminders,
        goals: { ...state.goals },
        activePackIds: [...state.activePackIds],
        notificationSettings: { ...state.notificationSettings },
      };
    },
    startupEvents,
    config,
  };
}
