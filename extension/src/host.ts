import { createEngine } from '../../src/core/engine';
import type { Engine } from '../../src/core/engine';
import type { Rng } from '../../src/core/rng';
import { DEFAULT_CHARACTER_ID } from '../../src/core/themes';
import type { CharacterPack, ModifierPack } from '../../src/core/themes';
import type { Clock, LocalTime, OutgoingEvent } from '../../src/core/types';
import type { ActivityTracker } from './activity';
import { createGlobalStateStorage } from './globalStateStorage';
import type { MementoLike } from './globalStateStorage';
import { loadBundledPacks } from './packs';
import type { Settings } from './settings';

const CODING_EXECUTABLE = 'coding';
const CODING_NAME = 'coding';

export interface HostDeps {
  clock: Clock;
  rng: Rng;
  ids: () => string;
  localTime: LocalTime;
  memento: MementoLike;
  tracker: ActivityTracker;
}

export interface Host {
  engine: Engine;
  gameId: string;
  characters: readonly CharacterPack[];
  modifiers: readonly ModifierPack[];
  /** Syncs the session with the tracker, then ticks the engine. Returns the outgoing events. */
  poll(): OutgoingEvent[];
  /** Sets the idle cut-off, and sends the goals and the pack choice to the engine. Only changed goals and packs are dispatched. */
  applySettings(settings: Settings): OutgoingEvent[];
}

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

  // One synthetic game stands for "coding". Added on the first start, found again afterwards.
  const findGame = () => engine.getSnapshot().games.find((g) => g.executable === CODING_EXECUTABLE && g.removedAt === undefined);
  if (findGame() === undefined) {
    engine.dispatch({ type: 'GameAdded', game: { name: CODING_NAME, source: 'manual', executable: CODING_EXECUTABLE } });
  }
  const game = findGame();
  if (game === undefined) throw new Error('could not register the coding game');
  const gameId = game.id;

  function poll(): OutgoingEvent[] {
    const active = deps.tracker.isActive();
    const open = engine.getSnapshot().openSessions.some((s) => s.gameId === gameId);
    const at = deps.clock.now();
    if (active && !open) engine.dispatch({ type: 'GameStarted', gameId, at });
    else if (!active && open) engine.dispatch({ type: 'GameStopped', gameId, at });
    return engine.tick();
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
    return events;
  }

  return { engine, gameId, characters: packs.characters, modifiers: packs.modifiers, poll, applySettings };
}
