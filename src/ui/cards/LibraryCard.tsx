import { useEffect, useRef, useState } from 'react';
import { activeGames } from '../../core/library';
import type { Game, Snapshot } from '../../core/types';
import type { DemoControls } from '../../ports/Platform';
import { floorMinutes } from '../format';
import { isGameRunning, parseGameForm } from '../forms';
import { GlassCard, SavedNote } from '../GlassCard';
import type { Scheduler } from '../../ports/Scheduler';
import type { Shell } from '../shell';

export interface LibraryCardProps {
  snapshot: Snapshot;
  shell: Shell;
  /** Start and Stop show only when the platform has demo controls. */
  demo: DemoControls | undefined;
  scheduler: Scheduler;
}

/** The active games with today's minutes, and the form that adds a game or, in edit mode, changes one. */
export function LibraryCard({ snapshot, shell, demo, scheduler }: LibraryCardProps) {
  const [saves, setSaves] = useState(0);
  const [noteText, setNoteText] = useState('Saved ✓');
  const [name, setName] = useState('');
  const [executable, setExecutable] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const nameButtons = useRef(new Map<string, HTMLButtonElement>());
  const listRef = useRef<HTMLUListElement>(null);
  const scrollToNewest = useRef(false);
  const games = activeGames(snapshot.games);
  // A game that was removed while it was being edited ends the edit.
  const editing = editingId !== null && games.some((game) => game.id === editingId) ? editingId : null;
  // After an Add, bring the new (last) row into view inside the list. The scroll is instant, so reduced motion is respected.
  useEffect(() => {
    if (!scrollToNewest.current) return;
    scrollToNewest.current = false;
    listRef.current?.lastElementChild?.scrollIntoView({ block: 'nearest' });
  });
  function clearForm(): void {
    setName('');
    setExecutable('');
    setErrors([]);
  }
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
    scrollToNewest.current = true;
    setNoteText('Added ✓');
    setSaves((count) => count + 1);
  }
  function removeGame(game: Game): void {
    const index = games.findIndex((candidate) => candidate.id === game.id);
    // Focus goes to the next row, else the previous row, else (empty list) the Name input.
    const neighbour = games[index + 1] ?? games[index - 1];
    if (editing === game.id) {
      setEditingId(null);
      clearForm();
    }
    shell.dispatch({ type: 'GameRemoved', gameId: game.id });
    setNoteText(`Removed ${game.name}`);
    setSaves((count) => count + 1);
    if (neighbour === undefined) nameInput.current?.focus();
    else nameButtons.current.get(neighbour.id)?.focus();
  }
  function startEdit(game: Game): void {
    setEditingId(game.id);
    setName(game.name);
    setExecutable(game.executable ?? '');
    setErrors([]);
    nameInput.current?.focus();
  }
  function endEdit(gameId: string): void {
    setEditingId(null);
    clearForm();
    nameButtons.current.get(gameId)?.focus();
  }
  function saveEdit(gameId: string): void {
    const parsed = parseGameForm({ name, executable });
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    shell.dispatch({ type: 'GameUpdated', gameId, name: parsed.game.name, executable: parsed.game.executable });
    endEdit(gameId);
    setNoteText('Saved ✓');
    setSaves((count) => count + 1);
  }
  return (
    <GlassCard title="Library" defaultOpen>
      <ul ref={listRef} className="card-list list-box" role="list" aria-label="Games" tabIndex={0}>
        {games.map((game) => {
          const running = isGameRunning(snapshot.openSessions, game.id);
          return (
            <li key={game.id} className="game-row">
              <span className="game-info">
                <button
                  type="button"
                  className="game-name-button"
                  aria-label={`Edit ${game.name}`}
                  title={game.name}
                  ref={(element) => {
                    if (element === null) nameButtons.current.delete(game.id);
                    else nameButtons.current.set(game.id, element);
                  }}
                  onClick={() => startEdit(game)}
                >
                  {game.name}
                </button>
                <span className="game-minutes">: {floorMinutes(snapshot.totals.perGame[game.id] ?? 0)} min today</span>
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
                  onClick={() => removeGame(game)}
                >
                  Remove
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      <div className="form-grid">
        {editing !== null && <h3 className="form-heading">Edit game</h3>}
        <label>
          <span>Name</span>{' '}
          <input ref={nameInput} placeholder="Game name" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          <span>Process name</span>{' '}
          <input placeholder="game.exe" value={executable} onChange={(e) => setExecutable(e.target.value)} />
        </label>
        <div className="form-actions form-buttons">
          <SavedNote scheduler={scheduler} saves={saves} text={noteText} />
          {editing === null ? (
            <button type="button" className="glass-button" onClick={addGameFromForm}>
              Add game
            </button>
          ) : (
            <>
              <button type="button" className="glass-button" onClick={() => endEdit(editing)}>
                Cancel
              </button>
              <button type="button" className="glass-button" onClick={() => saveEdit(editing)}>
                Save
              </button>
            </>
          )}
        </div>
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
