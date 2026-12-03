import { describe, expect, it } from 'vitest';
import { createOverlayController, keyAction, nextFocusIndex } from './overlayController';
import type { KeyLike, TargetKind } from './overlayController';

function setup(options: { controls?: number; focused?: number; returnTarget?: boolean } = {}) {
  const log: string[] = [];
  const listeners = new Set<(e: KeyLike) => void>();
  const controls = Array.from({ length: options.controls ?? 3 }, (_, i) => ({ focus: () => log.push(`focus:${i}`) }));
  const returnButton = { focus: () => log.push('focus:play') };
  let focused = options.focused ?? -1;
  const controller = createOverlayController({
    keys: {
      onKeyDown(listener) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    },
    panel: {
      focusables: () => controls,
      focusedIndex: () => focused,
      focusPanel: () => log.push('focus:panel'),
    },
    returnTo: () => (options.returnTarget === false ? null : returnButton),
    onJump: () => log.push('jump'),
    onClose: () => log.push('closed'),
  });
  function press(key: string, extra: { shift?: boolean; target?: TargetKind } = {}) {
    let prevented = false;
    const event: KeyLike = {
      key,
      shiftKey: extra.shift === true,
      targetKind: extra.target ?? 'other',
      preventDefault: () => {
        prevented = true;
      },
    };
    for (const l of [...listeners]) l(event);
    return { prevented };
  }
  return { controller, log, press, setFocused: (i: number) => (focused = i), listenerCount: () => listeners.size };
}

describe('nextFocusIndex', () => {
  it('wraps forward and backward for counts 1, 2 and 5 from every index', () => {
    for (const count of [1, 2, 5]) {
      for (let i = 0; i < count; i += 1) {
        expect(nextFocusIndex(count, i, false), `count ${count} forward from ${i}`).toBe((i + 1) % count);
        expect(nextFocusIndex(count, i, true), `count ${count} back from ${i}`).toBe((i - 1 + count) % count);
      }
    }
  });

  it('from no focused control, Tab goes to the first and Shift+Tab to the last', () => {
    expect(nextFocusIndex(4, -1, false)).toBe(0);
    expect(nextFocusIndex(4, -1, true)).toBe(3);
    expect(nextFocusIndex(4, 9, false), 'an index outside the list counts as none').toBe(0);
  });

  it('with no controls it gives -1; with one control it stays on it', () => {
    expect(nextFocusIndex(0, -1, false)).toBe(-1);
    expect(nextFocusIndex(0, 0, true)).toBe(-1);
    expect(nextFocusIndex(1, 0, false)).toBe(0);
    expect(nextFocusIndex(1, 0, true)).toBe(0);
  });
});

describe('keyAction', () => {
  it('Space and ArrowUp jump away from buttons', () => {
    expect(keyAction(' ', 'other')).toBe('jump');
    expect(keyAction('Spacebar', 'other')).toBe('jump');
    expect(keyAction('ArrowUp', 'other')).toBe('jump');
  });

  it('on a button Space activates it and ArrowUp still jumps', () => {
    expect(keyAction(' ', 'button')).toBe('activate');
    expect(keyAction('ArrowUp', 'button')).toBe('jump');
  });

  it('Enter, Tab, Escape, other arrows and letters are not game keys', () => {
    for (const key of ['Enter', 'Tab', 'Escape', 'ArrowDown', 'ArrowLeft', 'a', 'w']) {
      expect(keyAction(key, 'other'), key).toBe('none');
      expect(keyAction(key, 'button'), key).toBe('none');
    }
  });
});

describe('createOverlayController', () => {
  it('open puts focus where focusInitial says (the canvas), not on the panel, when it is given', () => {
    const log: string[] = [];
    const controller = createOverlayController({
      keys: { onKeyDown: () => () => undefined },
      panel: {
        focusables: () => [],
        focusedIndex: () => -1,
        focusPanel: () => log.push('focus:panel'),
        focusInitial: () => log.push('focus:initial'),
      },
      returnTo: () => null,
      onJump: () => undefined,
      onClose: () => undefined,
    });
    controller.open();
    expect(log).toEqual(['focus:initial']);
  });

  it('open focuses the panel once and subscribes once', () => {
    const { controller, log, listenerCount } = setup();
    controller.open();
    controller.open();
    expect(log).toEqual(['focus:panel']);
    expect(listenerCount()).toBe(1);
    expect(controller.isOpen()).toBe(true);
  });

  it('close focuses the play button, calls onClose once and unsubscribes', () => {
    const { controller, log, listenerCount } = setup();
    controller.open();
    controller.close();
    controller.close();
    expect(log).toEqual(['focus:panel', 'focus:play', 'closed']);
    expect(listenerCount()).toBe(0);
    expect(controller.isOpen()).toBe(false);
  });

  it('Escape closes: focus returns to the play button and onClose runs once', () => {
    const { controller, log, press } = setup();
    controller.open();
    press('Escape');
    press('Escape');
    expect(log).toEqual(['focus:panel', 'focus:play', 'closed']);
    expect(controller.isOpen()).toBe(false);
  });

  it('Escape while closed does nothing, and Escape plus close calls onClose once', () => {
    const { controller, log, press } = setup();
    press('Escape');
    expect(log).toEqual([]);
    controller.open();
    press('Escape');
    controller.close();
    expect(log.filter((l) => l === 'closed')).toHaveLength(1);
  });

  it('close with no play button to return to does not throw and still calls onClose', () => {
    const { controller, log } = setup({ returnTarget: false });
    controller.open();
    expect(() => controller.close()).not.toThrow();
    expect(log).toEqual(['focus:panel', 'closed']);
  });

  it('Tab moves focus to the next control and prevents the browser default', () => {
    const { controller, log, press, setFocused } = setup({ controls: 3 });
    controller.open();
    setFocused(0);
    expect(press('Tab').prevented).toBe(true);
    setFocused(2);
    press('Tab');
    expect(log.slice(1)).toEqual(['focus:1', 'focus:0']);
  });

  it('Shift+Tab goes back and wraps from the first control to the last', () => {
    const { controller, log, press, setFocused } = setup({ controls: 3 });
    controller.open();
    setFocused(0);
    press('Tab', { shift: true });
    setFocused(2);
    press('Tab', { shift: true });
    expect(log.slice(1)).toEqual(['focus:2', 'focus:1']);
  });

  it('Tab from the panel itself (no control focused) goes to the first control', () => {
    const { controller, log, press } = setup({ controls: 3, focused: -1 });
    controller.open();
    press('Tab');
    expect(log).toEqual(['focus:panel', 'focus:0']);
  });

  it('Tab with no controls keeps focus on the panel', () => {
    const { controller, log, press } = setup({ controls: 0 });
    controller.open();
    expect(press('Tab').prevented).toBe(true);
    expect(log).toEqual(['focus:panel', 'focus:panel']);
  });

  it('Space and ArrowUp jump and are prevented, so the page does not scroll', () => {
    const { controller, log, press } = setup();
    controller.open();
    expect(press(' ').prevented).toBe(true);
    expect(press('ArrowUp').prevented).toBe(true);
    expect(log.filter((l) => l === 'jump')).toHaveLength(2);
  });

  it('Space on a focused button does not jump and is not prevented, so the button is pressed', () => {
    const { controller, log, press } = setup();
    controller.open();
    const result = press(' ', { target: 'button' });
    expect(result.prevented).toBe(false);
    expect(log).not.toContain('jump');
  });

  it('other keys do nothing and are not prevented', () => {
    const { controller, log, press } = setup();
    controller.open();
    for (const key of ['Enter', 'a', 'ArrowDown']) expect(press(key).prevented, key).toBe(false);
    expect(log).toEqual(['focus:panel']);
  });

  it('after close, keys do nothing', () => {
    const { controller, log, press } = setup();
    controller.open();
    controller.close();
    const before = log.length;
    press(' ');
    press('Tab');
    expect(log).toHaveLength(before);
  });
});
