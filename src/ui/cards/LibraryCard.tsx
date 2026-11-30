import { useState } from 'react';
import { activeGames } from '../../core/library';
import type { Snapshot } from '../../core/types';
import type { DemoControls } from '../../ports/Platform';
import { floorMinutes } from '../format';
import { isGameRunning, parseGameForm } from '../forms';
import { GlassCard } from '../GlassCard';
import type { Shell } from '../shell';

export interface LibraryCardProps {
  snapshot: Snapshot;
  shell: Shell;
  /** Start and Stop show only when the platform has demo controls. */
  demo: DemoControls | undefined;
}

/** The active games with today's minutes, and the form that adds a game. */
export function LibraryCard({ snapshot, shell, demo }: LibraryCardProps) {
  const [name, setName] = useState('');
  const [executable, setExecutable] = useState('');
  const [errors, setErrors] = useState<string[]>([]);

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

  return (
    <GlassCard title="Library" defaultOpen>
      <ul className="card-list list-box" role="list" aria-label="Games" tabIndex={0}>
        {activeGames(snapshot.games).map((game) => {
          const running = isGameRunning(snapshot.openSessions, game.id);
          return (
            <li key={game.id} className="game-row">
              <span className="game-info" title={game.name}>
                {game.name}: {floorMinutes(snapshot.totals.perGame[game.id] ?? 0)} min today
              </span>
              <span className="game-actions">
                {demo !== undefined && (
                  <button
                    type="button"
                    className="glass-button"
                    onClick={() => (running ? demo.stopGame(game.id) : demo.startGame(game.id))}
                  >
                    {running ? 'Stop' : 'Start'}
                  </button>
                )}
                <button
                  type="button"
                  className="glass-button"
                  onClick={() => shell.dispatch({ type: 'GameRemoved', gameId: game.id })}
                >
                  Remove
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      <div className="form-grid">
        <label>
          <span>Name</span> <input placeholder="Game name" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          <span>Process name</span>{' '}
          <input placeholder="game.exe" value={executable} onChange={(e) => setExecutable(e.target.value)} />
        </label>
        <button type="button" className="glass-button form-actions" onClick={addGameFromForm}>
          Add game
        </button>
      </div>
      {errors.length > 0 && (
        <ul className="form-errors" role="alert">
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
    </GlassCard>
  );
}
