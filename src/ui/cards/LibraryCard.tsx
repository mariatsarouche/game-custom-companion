import { useEffect, useRef, useState } from 'react';
import { activeGames } from '../../core/library';
import type { Game, Snapshot } from '../../core/types';
import type { DemoControls } from '../../ports/Platform';
import { floorMinutes } from '../format';
import { isGameRunning, matchedRemovedId, parseGameForm, rejectedMessages, UNDO_NOTE_MS } from '../forms';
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
  // The game the "Removed <name>" note can bring back (Undo), while that note is showing.
  const [undo, setUndo] = useState<{ gameId: string; name: string } | null>(null);
  // An Add that matched a removed game (R1.6): the removed game, and the name typed in the form.
  const [prompt, setPrompt] = useState<{ gameId: string; removedName: string; name: string } | null>(null);
  // The restored game whose name button gets focus as soon as its row is in the list.
  const focusAfterRestore = useRef<string | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const nameButtons = useRef(new Map<string, HTMLButtonElement>());
  const listRef = useRef<HTMLUListElement>(null);
  const scrollToNewest = useRef(false);
  const games = activeGames(snapshot.games);
  // A game that was removed while it was being edited ends the edit.
  const editing = editingId !== null && games.some((game) => game.id === editingId) ? editingId : null;
  // Focus goes back to a restored game's name button once its row is in the list.
  useEffect(() => {
    if (focusAfterRestore.current !== null) {
      const button = nameButtons.current.get(focusAfterRestore.current);
      if (button !== undefined) {
        focusAfterRestore.current = null;
        button.focus();
      }
    }
  });
  // After an Add, bring the new (last) row into view inside the list. The snapshot that holds the new game arrives
  // after the Add (it is throttled), so this is keyed on the number of games, not on the render of the click.
  // The scroll is instant, so reduced motion is respected.
  const gameCount = games.length;
  const previousGameCount = useRef(gameCount);
  useEffect(() => {
    const grew = gameCount > previousGameCount.current;
    previousGameCount.current = gameCount;
    if (!grew || !scrollToNewest.current) return;
    scrollToNewest.current = false;
    listRef.current?.lastElementChild?.scrollIntoView({ block: 'nearest' });
  }, [gameCount]);
  function clearForm(): void {
    setName('');
    setExecutable('');
    setErrors([]);
  }
  // Typing makes the "You removed ... before" prompt stale, so it goes.
  function changeName(value: string): void {
    setName(value);
    setPrompt(null);
  }
  function changeExecutable(value: string): void {
    setExecutable(value);
    setPrompt(null);
  }
  function addGameFromForm(): void {
    const parsed = parseGameForm({ name, executable });
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors([]);
    const out = shell.dispatch({ type: 'GameAdded', game: parsed.game });
    const matched = matchedRemovedId(out);
    if (matched !== null) {
      // Nothing was added. Ask whether to bring the removed game back instead.
      const removed = snapshot.games.find((game) => game.id === matched);
      setPrompt({ gameId: matched, removedName: removed?.name ?? parsed.game.name, name: parsed.game.name });
      return;
    }
    setUndo(null);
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
    focusAfterRestore.current = null; // this Remove sets the focus itself
    setErrors([]);
    if (editing === game.id) {
      setEditingId(null);
      clearForm();
    }
    shell.dispatch({ type: 'GameRemoved', gameId: game.id });
    setUndo({ gameId: game.id, name: game.name });
    setNoteText(`Removed ${game.name}`);
    setSaves((count) => count + 1);
    if (neighbour === undefined) nameInput.current?.focus();
    else nameButtons.current.get(neighbour.id)?.focus();
  }
  /** Brings a removed game back: the "Removed" note's Undo, or Restore in the Add prompt. Returns false when the engine refused. */
  function restoreRemoved(gameId: string, name: string, edits?: { name: string }): boolean {
    // Whatever the outcome, the pending Undo and the Add prompt are used up: both would name a game that is no longer removed.
    setUndo(null);
    setPrompt(null);
    setErrors([]);
    const out = shell.dispatch(edits === undefined ? { type: 'GameRestored', gameId } : { type: 'GameRestored', gameId, edits });
    const rejected = rejectedMessages(out);
    if (rejected.length > 0) {
      setErrors(rejected);
      return false;
    }
    focusAfterRestore.current = gameId;
    setNoteText(`Restored ${name}`);
    setSaves((count) => count + 1);
    return true;
  }
  function undoRemove(): void {
    if (undo === null) return;
    restoreRemoved(undo.gameId, undo.name);
  }
  function restoreFromPrompt(): void {
    if (prompt === null) return;
    // A refused restore keeps the typed form and its error.
    if (restoreRemoved(prompt.gameId, prompt.name, { name: prompt.name })) clearForm();
  }
  function cancelPrompt(): void {
    setPrompt(null);
    nameInput.current?.focus();
  }
  function startEdit(game: Game): void {
    focusAfterRestore.current = null;
    setPrompt(null);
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
    setUndo(null);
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
          <input ref={nameInput} placeholder="Game name" value={name} onChange={(e) => changeName(e.target.value)} />
        </label>
        <label>
          <span>Process name</span>{' '}
          <input placeholder="game.exe" value={executable} onChange={(e) => changeExecutable(e.target.value)} />
        </label>
        <div className="form-actions">
          <div className="form-note">
            <SavedNote
              scheduler={scheduler}
              saves={saves}
              text={noteText}
              ms={undo === null ? undefined : UNDO_NOTE_MS}
              action={undo === null ? undefined : { label: 'Undo', onClick: undoRemove }}
            />
          </div>
          <div className="form-buttons">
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
        <div className="restore-prompt" role="status">
          {prompt !== null && (
            <>
              <span>You removed {prompt.removedName} before.</span>
              <button type="button" className="glass-button" onClick={restoreFromPrompt}>
                Restore
              </button>
              <button type="button" className="glass-button" onClick={cancelPrompt}>
                Cancel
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
