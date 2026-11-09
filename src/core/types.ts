export type Ms = number; // ms since Unix epoch, UTC

export interface Clock { now(): Ms }

export type GameSource = 'manual' | 'steam';
export interface Game {
  id: string;
  name: string;
  source: GameSource;
  executable?: string;   // required for manual games
  steamAppId?: number;   // required for steam games
}

export interface Session {
  id: string;
  gameId: string;
  startedAt: Ms;
  endedAt: Ms | null;    // null while open
  lastSeenAt: Ms;        // heartbeat, used for crash/suspend recovery
}

export interface Goals {
  dailyLimitMinutes: number;
  maxContinuousMinutes: number;
  breakMinutes: number;
}

export interface EngineConfig {
  // engine tuning knobs, NOT user-facing Goals
  maxTickGapSeconds: number;   // default 120
  ackWindowMinutes: number;    // default 10
  // escalation thresholds live in ESCALATION_CONFIG below
}

export type Tier = 0 | 1 | 2; // 0 spooky, 1 scary, 2 nightmare

export type EngineEvent =
  | { type: 'GameStarted'; gameId: string; at: Ms }
  | { type: 'GameStopped'; gameId: string; at: Ms }
  | { type: 'ReminderAcknowledged'; reminderId: string; at: Ms }
  | { type: 'GoalsChanged'; goals: Goals }
  | { type: 'GameAdded'; game: Omit<Game, 'id'> }
  | { type: 'GameRemoved'; gameId: string };

export type OutgoingEvent =
  | { type: 'ReminderIssued'; reminderId: string; tier: Tier; at: Ms }
  | { type: 'TierChanged'; from: Tier; to: Tier; at: Ms }
  | { type: 'Warning'; code: string; message: string };

export interface Snapshot {
  now: Ms;
  games: Game[];
  openSessions: Session[];
  totals: { todayMinutes: number; weekMinutes: number; perGame: Record<string, number> };
  continuousMinutes: number;
  tier: Tier;
  ignoredReminders: number;
  goals: Goals;
}