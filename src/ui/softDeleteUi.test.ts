import { describe, expect, it } from 'vitest';
import type { OutgoingEvent } from '../core/types';
import { stripMotionBlock } from './cssMotion';
import { matchedRemovedId, rejectedMessages, SAVED_NOTE_MS, UNDO_NOTE_MS } from './forms';

/**
 * Soft delete in the Library card (R1.6, R1.7): Undo on the "Removed" note and the "You removed <name>
 * before." prompt on Add. Like D-34 and D-35 these are source-text tests (there are no component tests), plus
 * the pure helpers.
 */
const read = (glob: Record<string, string>): string => Object.values(glob)[0] ?? '';
const library = read(import.meta.glob<string>('./cards/LibraryCard.tsx', { query: '?raw', import: 'default', eager: true }));
const glassCard = read(import.meta.glob<string>('./GlassCard.tsx', { query: '?raw', import: 'default', eager: true }));
const css = read(import.meta.glob<string>('./glass.css', { query: '?raw', import: 'default', eager: true }));

/** The body of `function name(...) {...}` in the Library card: from its header to the first closing brace at two spaces. */
function fn(name: string): string {
  const body = new RegExp(`function ${name}[^]*?\\n {2}\\}`).exec(library)?.[0] ?? '';
  expect(body, `${name} is found`).not.toBe('');
  return body;
}
function cssRule(selector: string): string {
  const escaped = selector.replace(/[.:[\]()]/g, '\\$&');
  return new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
}

const warning = (code: string, gameId?: string): OutgoingEvent => ({
  type: 'Warning',
  code,
  message: `m-${code}`,
  ...(gameId === undefined ? {} : { gameId }),
});

describe('matchedRemovedId and rejectedMessages', () => {
  it('matchedRemovedId reads the gameId of a MATCHES_REMOVED warning only', () => {
    expect(matchedRemovedId([warning('MATCHES_REMOVED', 'g7')])).toBe('g7');
    expect(matchedRemovedId([warning('EXECUTABLE_CONFLICT', 'g7')]), 'another code').toBeNull();
    expect(matchedRemovedId([warning('MATCHES_REMOVED')]), 'no id').toBeNull();
    expect(matchedRemovedId([])).toBeNull();
    expect(matchedRemovedId([{ type: 'TierChanged', from: 0, to: 1, at: 1 }, warning('MATCHES_REMOVED', 'g2')])).toBe('g2');
  });
  it('rejectedMessages lists INVALID_EVENT messages only, so a conflict warning is not a rejection', () => {
    expect(rejectedMessages([warning('INVALID_EVENT'), warning('EXECUTABLE_CONFLICT'), warning('MATCHES_REMOVED', 'g')])).toStrictEqual(['m-INVALID_EVENT']);
    expect(rejectedMessages([])).toStrictEqual([]);
  });
  it('the Undo note stays 5000 ms, longer than the usual 2000 ms', () => {
    expect(UNDO_NOTE_MS).toBe(5000);
    expect(UNDO_NOTE_MS).toBeGreaterThan(SAVED_NOTE_MS);
  });
});

describe('Library Undo on the Removed note', () => {
  it('Remove keeps who was removed after the GameRemoved dispatch, and the note gets an Undo for it', () => {
    const remove = fn('removeGame');
    expect(remove.indexOf('setUndo({ gameId: game.id, name: game.name })'), 'set after the dispatch').toBeGreaterThan(remove.indexOf("type: 'GameRemoved'"));
    expect(library, 'the note is given the longer wait only while there is something to undo').toContain('ms={undo === null ? undefined : UNDO_NOTE_MS}');
    expect(library, 'and the Undo button').toContain("action={undo === null ? undefined : { label: 'Undo', onClick: undoRemove }}");
  });
  it('Undo dispatches GameRestored for that game, with no edits, and moves focus to its name button', () => {
    const undo = fn('undoRemove');
    expect(undo, 'does nothing without a pending removal').toContain('if (undo === null) return;');
    expect(undo, 'restores the remembered game').toContain('restoreRemoved(undo.gameId, undo.name);');
    const restore = fn('restoreRemoved');
    expect(restore, 'GameRestored is dispatched').toMatch(/type: 'GameRestored', gameId \}/);
    expect(restore.indexOf('setUndo(null)'), 'the pending Undo is used up before the dispatch, restored or refused').toBeGreaterThan(-1);
    expect(restore.indexOf('setUndo(null)')).toBeLessThan(restore.indexOf('shell.dispatch'));
    expect(restore.indexOf('setPrompt(null)'), 'and so is the Add prompt').toBeGreaterThan(-1);
    expect(restore.indexOf('setPrompt(null)')).toBeLessThan(restore.indexOf('shell.dispatch'));
    expect(restore, 'it reports whether the engine accepted').toMatch(/return false;[^]*return true;/);
    expect(restore, 'focus is asked for after a successful restore').toContain('focusAfterRestore.current = gameId;');
    expect(restore.indexOf('focusAfterRestore.current = gameId'), 'only after the rejection check returns').toBeGreaterThan(restore.indexOf('return;'));
    expect(restore, 'the note says "Restored <name>" with no check mark').toContain('setNoteText(`Restored ${name}`);');
    expect(restore.indexOf('setNoteText('), 'text before the count').toBeLessThan(restore.indexOf('setSaves('));
    expect(restore, 'a rejected restore shows its errors, flashes no note and returns false').toMatch(/rejected\.length > 0\) \{\s*setErrors\(rejected\);\s*return false;\s*\}/);
  });
  it('focus goes to the restored game name button as soon as its row exists, then stops asking', () => {
    expect(library).toMatch(/if \(focusAfterRestore\.current !== null\) \{\s*const button = nameButtons\.current\.get\(focusAfterRestore\.current\);\s*if \(button !== undefined\) \{\s*focusAfterRestore\.current = null;\s*button\.focus\(\);/);
  });
  it('any other note takes the Undo away: a successful Add and a Save', () => {
    expect(fn('addGameFromForm'), 'Add').toContain('setUndo(null);');
    expect(fn('saveEdit'), 'Save').toContain('setUndo(null);');
  });
  it('GameRestored is dispatched in one place only, and GameRemoved is never undone by dispatching GameAdded', () => {
    expect((library.match(/GameRestored/g) ?? []).length).toBe(2);
    expect(fn('undoRemove')).not.toContain('GameAdded');
  });
});

describe('SavedNote with an action', () => {
  it('keeps the role="status" span as it was and adds the button as a sibling, only while the note shows', () => {
    expect(glassCard).toMatch(/<span role="status" className="saved-note" data-visible=/);
    expect(glassCard, 'the button is not inside the status').toMatch(/<\/span>\s*\{action !== undefined && state !== 'idle' && \(/);
    expect(glassCard, 'a real button, reachable by keyboard').toMatch(/<button type="button" className="glass-button" onClick=\{action\.onClick\}>/);
    expect(glassCard).not.toMatch(/tabIndex=\{-1\}/);
  });
  it('the wait comes from the ms prop, read when the note flashes, with the default when absent', () => {
    expect(glassCard).toContain('ms?: number;');
    expect(glassCard).toContain('holdMs.current = ms;');
    expect(glassCard, 'the ref is not read in render').toMatch(/useEffect\(\(\) => \{\s*holdMs\.current = ms;\s*\}\);/);
  });
});

describe('Library Add that matches a removed game (R1.6)', () => {
  it('Add checks for MATCHES_REMOVED right after the dispatch and then shows the prompt instead of "Added"', () => {
    const add = fn('addGameFromForm');
    const dispatchAt = add.indexOf("type: 'GameAdded'");
    const matchAt = add.indexOf('matchedRemovedId(out)');
    expect(matchAt, 'checked after the dispatch').toBeGreaterThan(dispatchAt);
    expect(matchAt, 'before the Added note').toBeLessThan(add.indexOf("setNoteText('Added ✓')"));
    expect(matchAt, 'before the scroll to the new row').toBeLessThan(add.indexOf('scrollToNewest.current = true'));
    const matchedBranch = /if \(matched !== null\) \{[^]*?\n {4}\}/.exec(add)?.[0] ?? '';
    expect(matchedBranch, 'the matched branch is found').toContain('return;');
    expect(matchedBranch, 'the prompt is set').toContain('setPrompt({ gameId: matched');
    expect(matchedBranch, 'no note, no count, the form is not cleared').not.toMatch(/setSaves|setNoteText|setName|setExecutable|clearForm/);
    expect((library.match(/type: 'GameAdded'/g) ?? []).length, 'GameAdded is dispatched once').toBe(1);
  });
  it('the prompt reads "You removed <name> before." with Restore and Cancel, inside a status that is always in the page', () => {
    expect(library).toContain('<div className="restore-prompt" role="status">');
    expect(library).toContain('<span>You removed {prompt.removedName} before.</span>');
    expect(library).toMatch(/onClick=\{restoreFromPrompt\}>\s*Restore\s*<\/button>/);
    expect(library).toMatch(/onClick=\{cancelPrompt\}>\s*Cancel\s*<\/button>/);
    expect(library, 'the content is conditional, the status is not').toMatch(/role="status">\s*\{prompt !== null && \(/);
  });
  it('the prompt sits after the form buttons, so Tab reaches Add game, then Restore, then Cancel', () => {
    expect(library.indexOf('Add game')).toBeGreaterThan(-1);
    expect(library.indexOf('className="restore-prompt"')).toBeGreaterThan(library.indexOf('Add game'));
    expect(library.indexOf('className="restore-prompt"')).toBeGreaterThan(library.indexOf('className="form-actions form-buttons"'));
  });
  it('Restore restores that game with the form name as the only edit, and does not add a game', () => {
    const restore = fn('restoreFromPrompt');
    expect(restore).toContain('restoreRemoved(prompt.gameId, prompt.name, { name: prompt.name })');
    expect(restore).not.toContain('GameAdded');
    expect(restore, 'the form is cleared only when the restore was accepted, so a refusal keeps the typed values and the error').toMatch(/if \(restoreRemoved\([^)]*\{ name: prompt\.name \}\)\) clearForm\(\);/);
    expect(restore, 'the prompt is closed by restoreRemoved').not.toContain('setPrompt');
    expect(fn('restoreRemoved')).toMatch(/\{ type: 'GameRestored', gameId, edits \}/);
  });
  it('Cancel closes the prompt, keeps the typed values and returns focus to the Name input', () => {
    const cancel = fn('cancelPrompt');
    expect(cancel).toContain('setPrompt(null);');
    expect(cancel).toContain('nameInput.current?.focus();');
    expect(cancel).not.toMatch(/clearForm|setName|setExecutable|dispatch/);
  });
  it('typing in either field, or starting an edit, makes the prompt go', () => {
    expect(fn('changeName')).toContain('setPrompt(null);');
    expect(fn('changeExecutable')).toContain('setPrompt(null);');
    expect(fn('startEdit')).toContain('setPrompt(null);');
    expect(fn('startEdit'), 'an edit takes the focus itself').toContain('focusAfterRestore.current = null;');
    expect(fn('removeGame'), 'so does Remove').toContain('focusAfterRestore.current = null;');
    expect(library).toContain('onChange={(e) => changeName(e.target.value)}');
    expect(library).toContain('onChange={(e) => changeExecutable(e.target.value)}');
  });
});

describe('restore prompt style', () => {
  const rule = cssRule('.restore-prompt');
  it('uses tokens only: no hex, rgb, hsl or named colour', () => {
    expect(rule, 'the rule is found').toContain('grid-column');
    expect(rule).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
    expect(rule).toContain('color: var(--text);');
    expect(rule).toContain('border: 1px solid var(--card-border);');
    expect(rule).toContain('border-radius: var(--radius);');
    expect(rule).toContain('gap: var(--pad);');
    expect(rule).toContain('padding: var(--pad);');
  });
  it('takes no space while empty', () => {
    expect(cssRule('.restore-prompt:empty')).toContain('display: none;');
  });
  it('has no animation or transition anywhere, so reduced motion has nothing to switch off', () => {
    expect(rule).not.toMatch(/transition|animation/);
    const motionFree = stripMotionBlock(css);
    expect(motionFree).not.toMatch(/\.restore-prompt[^{]*\{[^}]*(transition|animation)/);
  });
});
