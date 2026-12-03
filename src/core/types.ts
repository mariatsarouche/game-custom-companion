export type Ms = number; // ms since Unix epoch, UTC

export interface Clock { now(): Ms }

/**
 * Local-time boundaries for day and week totals. Kept here alongside Clock
 * because it is a core-time concept; concrete implementations (which know the
 * user's timezone and that weeks start Monday) belong to an adapter.
 */
export interface LocalTime {
  /** Start of the local day containing instant `t`. */
  dayStart(t: Ms): Ms;
  /** Start of the local week (Monday) containing instant `t`. */
  weekStart(t: Ms): Ms;
}

export type GameSource = 'manual' | 'steam';
export interface Game {
  id: string;
  name: string;
  source: GameSource;
  executable?: string;   // required for manual games
  steamAppId?: number;   // required for steam games
  removedAt?: Ms;        // set when archived by removal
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

/** Mute silences sound only; disabled stops notifications only. Independent switches. */
export interface NotificationSettings {
  enabled: boolean;
  muted: boolean;
}

export type EngineEvent =
  | { type: 'GameStarted'; gameId: string; at: Ms }
  | { type: 'GameStopped'; gameId: string; at: Ms }
  | { type: 'ReminderAcknowledged'; reminderId: string; at: Ms }
  | { type: 'GoalsChanged'; goals: Goals }
  | { type: 'GameAdded'; game: Omit<Game, 'id'> }
  | { type: 'GameRemoved'; gameId: string }
  | { type: 'GameUpdated'; gameId: string; name: string; executable: string } // keeps id, source and sessions
  | { type: 'GameRestored'; gameId: string; edits?: Partial<Pick<Game, 'name' | 'source' | 'executable' | 'steamAppId'>> } // clears removedAt, keeps the id and sessions
  | { type: 'ActivePacksChanged'; activePackIds: string[] }              // full replace
  | { type: 'NotificationSettingsChanged'; settings: Partial<NotificationSettings> }; // merged

export type OutgoingEvent =
  | { type: 'ReminderIssued'; reminderId: string; tier: Tier; at: Ms }
  | { type: 'TierChanged'; from: Tier; to: Tier; at: Ms }
  | { type: 'Warning'; code: string; message: string; gameId?: string }; // gameId: MATCHES_REMOVED names the removed game

export interface Snapshot {
  now: Ms;
  games: Game[];
  openSessions: Session[];
  totals: { todayMinutes: number; weekMinutes: number; perGame: Record<string, number> };
  continuousMinutes: number;
  tier: Tier;
  ignoredReminders: number;
  goals: Goals;
  activePackIds: string[];
  notificationSettings: NotificationSettings;
}

/**
 * Persistence port. Concrete implementations live in adapters (web
 * localStorage, Electron file storage) and an in-memory version for tests.
 * The engine holds only this interface, never a concrete store.
 */
export interface Storage {
  /** Returns the saved document, or null if nothing has been saved yet. */
  load(): Promise<string | null>;
  /** Persists the document. */
  save(data: string): Promise<void>;
  /** Preserves a copy of raw data (used to back up corrupt documents before falling back to defaults). */
  backup(data: string): Promise<void>;
}

/** Codes of the Warning events that loading saved data can produce. */
export type PersistenceWarningCode = 'STORAGE_CORRUPT' | 'MISSING_PACK';
