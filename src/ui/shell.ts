import { advance as advanceEngine } from '../core/engine';
import type { Engine } from '../core/engine';
import type { EngineEvent, Game, OutgoingEvent } from '../core/types';
import type { Platform } from '../ports/Platform';
import type { Scheduler } from '../ports/Scheduler';
import type { LogSink } from './log';

const TICK_INTERVAL_MS = 1000;

export interface ShellDeps {
  engine: Engine;
  platform: Platform;
  scheduler: Scheduler;
  log: LogSink;
}

export interface Shell {
  /** Returns the outgoing events the engine gave back (they are also logged), so a card can react to a warning. */
  dispatch(event: EngineEvent): OutgoingEvent[];
  onTierChanged(listener: () => void): () => void;
  acknowledge(reminderId: string): void;
  advance(ms: number): void;
  stop(): void;
}

export function createShell({ engine, platform, scheduler, log }: ShellDeps): Shell {
  // What the watcher cares about: which games, in which order, and the executable of each. A rename
  // alone does not change what it watches; a new executable (GameUpdated) does.
  let lastWatched: string[] | null = null;

  function syncGames(): void {
    const active: Game[] = engine.getSnapshot().games.filter((g) => g.removedAt === undefined);
    const watched = active.map((g) => `${g.id}\u0000${g.executable ?? ''}`);
    if (
      lastWatched !== null &&
      watched.length === lastWatched.length &&
      watched.every((entry, i) => entry === lastWatched?.[i])
    ) {
      return;
    }
    lastWatched = watched;
    platform.processWatcher.setGames(active);
  }

  syncGames();

  const tierListeners: (() => void)[] = [];

  function route(events: readonly OutgoingEvent[]): void {
    for (const event of events) {
      log.append(event);
      if (event.type === 'TierChanged') {
        for (const listener of [...tierListeners]) listener();
      }
      if (event.type !== 'ReminderIssued') continue;
      const snapshot = engine.getSnapshot();
      const { enabled, muted } = snapshot.notificationSettings;
      if (enabled) {
        const gameNames: string[] = [];
        for (const session of snapshot.openSessions) {
          const game = snapshot.games.find((g) => g.id === session.gameId);
          if (game !== undefined) gameNames.push(game.name);
        }
        try {
          platform.notifier.notify({
            reminderId: event.reminderId,
            tier: event.tier,
            at: event.at,
            gameNames,
          });
        } catch (error) {
          log.append({
            type: 'Warning',
            code: 'NOTIFIER_FAILED',
            message: `notifier failed: ${String(error)}`,
          });
        }
      }
      if (!muted) {
        try {
          platform.sound.playReminder(event.tier);
        } catch (error) {
          log.append({
            type: 'Warning',
            code: 'SOUND_FAILED',
            message: `sound failed: ${String(error)}`,
          });
        }
      }
    }
  }

  const handle = scheduler.setInterval(() => {
    route(engine.tick());
    syncGames();
  }, TICK_INTERVAL_MS);

  function isRedundant(event: EngineEvent): boolean {
    if (event.type === 'GoalsChanged') {
      const current = engine.getSnapshot().goals;
      return (
        event.goals.dailyLimitMinutes === current.dailyLimitMinutes &&
        event.goals.maxContinuousMinutes === current.maxContinuousMinutes &&
        event.goals.breakMinutes === current.breakMinutes
      );
    }
    if (event.type === 'NotificationSettingsChanged') {
      const current = engine.getSnapshot().notificationSettings;
      const { enabled, muted } = event.settings;
      return (
        (enabled === undefined || enabled === current.enabled) &&
        (muted === undefined || muted === current.muted)
      );
    }
    if (event.type === 'ActivePacksChanged') {
      const current = engine.getSnapshot().activePackIds;
      return (
        event.activePackIds.length === current.length &&
        event.activePackIds.every((id, i) => id === current[i])
      );
    }
    return false;
  }

  const unsubscribeWatcher = platform.processWatcher.subscribe((signal) => {
    route(engine.dispatch({ type: signal.type, gameId: signal.gameId, at: signal.at }));
    syncGames();
  });

  return {
    dispatch(event) {
      if (isRedundant(event)) return [];
      const out = engine.dispatch(event);
      route(out);
      syncGames();
      return out;
    },
    acknowledge(reminderId) {
      route(
        engine.dispatch({ type: 'ReminderAcknowledged', reminderId, at: platform.clock.now() }),
      );
      syncGames();
    },
    advance(ms) {
      const demo = platform.demo;
      if (demo === undefined || !Number.isInteger(ms) || ms <= 0) return;
      const release = demo.clock.hold();
      try {
        route(engine.tick());
        route(advanceEngine(engine, demo.clock, ms));
      } finally {
        release();
      }
      syncGames();
    },
    onTierChanged(listener) {
      tierListeners.push(listener);
      return () => {
        const index = tierListeners.indexOf(listener);
        if (index !== -1) tierListeners.splice(index, 1);
      };
    },
    stop() {
      unsubscribeWatcher();
      scheduler.clearInterval(handle);
    },
  };
}
