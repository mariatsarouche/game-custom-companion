/**
 * Keyboard and focus rules of the game overlay, with no DOM in sight. The component gives it a
 * key source, a description of the panel and the element that gets focus back on close.
 */
export interface FocusTarget {
  focus(): void;
}

export type TargetKind = 'button' | 'other';

export interface KeyLike {
  key: string;
  shiftKey: boolean;
  /** 'button' when the key was pressed while a button has focus. */
  targetKind: TargetKind;
  preventDefault(): void;
}

export type KeyAction = 'jump' | 'activate' | 'none';

/**
 * What a key means in the game. Space and ArrowUp jump. Space on a focused button is left to the
 * browser to press that button ("activate"). Everything else is not the game's business.
 */
export function keyAction(key: string, targetKind: TargetKind): KeyAction {
  if (key === 'ArrowUp') return 'jump';
  if (key === ' ' || key === 'Spacebar') return targetKind === 'button' ? 'activate' : 'jump';
  return 'none';
}

/**
 * The index to focus after Tab (or Shift+Tab) among `count` controls. `current` is the index of the
 * focused control, or -1 when none of them has focus. Wraps at both ends. -1 when there is nothing to focus.
 */
export function nextFocusIndex(count: number, current: number, shift: boolean): number {
  if (count <= 0) return -1;
  if (current < 0 || current >= count) return shift ? count - 1 : 0;
  return shift ? (current - 1 + count) % count : (current + 1) % count;
}

export interface OverlayControllerOptions {
  keys: { onKeyDown(listener: (event: KeyLike) => void): () => void };
  panel: {
    focusables(): readonly FocusTarget[];
    /** Index in focusables() of the control that has focus, or -1. */
    focusedIndex(): number;
    /** Puts focus on the panel itself (it has tabindex -1). */
    focusPanel(): void;
    /** Where focus goes on open. Without it the panel itself gets it. */
    focusInitial?(): void;
  };
  /** The "Play a game" button, or null when it is gone. */
  returnTo(): FocusTarget | null;
  onJump(): void;
  onClose(): void;
}

export interface OverlayController {
  open(): void;
  close(): void;
  isOpen(): boolean;
}

export function createOverlayController(options: OverlayControllerOptions): OverlayController {
  let opened = false;
  let unsubscribe: (() => void) | null = null;

  function onKey(event: KeyLike): void {
    if (!opened) return;
    if (event.key === 'Escape') {
      close();
      return;
    }
    if (event.key === 'Tab') {
      const targets = options.panel.focusables();
      const index = nextFocusIndex(targets.length, options.panel.focusedIndex(), event.shiftKey);
      event.preventDefault();
      if (index < 0) options.panel.focusPanel();
      else targets[index]?.focus();
      return;
    }
    if (keyAction(event.key, event.targetKind) === 'jump') {
      event.preventDefault();
      options.onJump();
    }
  }

  function open(): void {
    if (opened) return;
    opened = true;
    unsubscribe = options.keys.onKeyDown(onKey);
    (options.panel.focusInitial ?? options.panel.focusPanel)();
  }

  function close(): void {
    if (!opened) return;
    opened = false;
    if (unsubscribe !== null) {
      unsubscribe();
      unsubscribe = null;
    }
    options.returnTo()?.focus();
    options.onClose();
  }

  return { open, close, isOpen: () => opened };
}
