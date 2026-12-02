import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { readStamp, stepWelcome, WELCOME_KEYS, welcomeLine, welcomeOnOpen, welcomeOnSessionStart } from './welcome';
import { WelcomeNote } from './WelcomeNote';

const DAY = 86_400_000;

describe('welcomeOnOpen', () => {
  it('shows firstOpen when nothing is saved or the saved day is before today', () => {
    expect(welcomeOnOpen(null, 5 * DAY)).toBe('firstOpen');
    expect(welcomeOnOpen(4 * DAY, 5 * DAY)).toBe('firstOpen');
  });
  it('shows nothing when today was already seen', () => {
    expect(welcomeOnOpen(5 * DAY, 5 * DAY)).toBeNull();
    expect(welcomeOnOpen(6 * DAY, 5 * DAY)).toBeNull();
  });
});

describe('welcomeOnSessionStart', () => {
  const now = 10 * 3_600_000;
  it('shows afterBreak when the last activity is at least the break length ago, boundary included', () => {
    expect(welcomeOnSessionStart(now - 5 * 60_000, now, 5)).toBe('afterBreak');
    expect(welcomeOnSessionStart(now - 30 * 60_000, now, 5)).toBe('afterBreak');
  });
  it('shows nothing for a shorter pause, or when no earlier session is known', () => {
    expect(welcomeOnSessionStart(now - 5 * 60_000 + 1, now, 5)).toBeNull();
    expect(welcomeOnSessionStart(null, now, 5)).toBeNull();
  });
});

describe('readStamp and welcomeLine', () => {
  const store = (value: string | null) => ({ getItem: () => value, setItem: () => undefined });
  it('reads a finite number and treats anything else as nothing saved', () => {
    expect(readStamp(store('123'), 'k')).toBe(123);
    for (const bad of [null, '', ' ', 'abc', 'NaN', 'Infinity']) expect(readStamp(store(bad), 'k'), String(bad)).toBeNull();
  });
  it('welcomeLine returns the pack text, or null without a pack or a welcome', () => {
    const pack = { welcome: { firstOpen: 'hello', afterBreak: 'again' } };
    expect(welcomeLine(pack, 'firstOpen')).toBe('hello');
    expect(welcomeLine(pack, 'afterBreak')).toBe('again');
    expect(welcomeLine({}, 'firstOpen')).toBeNull();
    expect(welcomeLine(null, 'afterBreak')).toBeNull();
  });
});

describe('WelcomeNote', () => {
  it('is a status region with the text and a Dismiss button', () => {
    const html = renderToStaticMarkup(createElement(WelcomeNote, { text: 'Hi there', onDismiss: () => undefined }));
    expect(html).toContain('role="status"');
    expect(html).toContain('Hi there');
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Dismiss<\/button>/);
  });
});

describe('stepWelcome', () => {
  function memory() {
    const data = new Map<string, string>();
    return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  }
  const MIN = 60_000;
  const day = 5 * DAY;
  it('walks a day: firstOpen on the first open, nothing on a reopen, afterBreak after a full break only', () => {
    const store = memory();
    // First open of the day.
    expect(stepWelcome({ store, before: null, running: false, now: day + 9 * 3_600_000, dayStart: day, breakMinutes: 5 })).toBe('firstOpen');
    expect(store.data.get(WELCOME_KEYS.day)).toBe(String(day));
    expect(store.data.has(WELCOME_KEYS.active), 'idle open saves no activity').toBe(false);
    // A reopen the same day.
    expect(stepWelcome({ store, before: null, running: false, now: day + 10 * 3_600_000, dayStart: day, breakMinutes: 5 })).toBeNull();
    // The first session ever: no earlier activity, so no afterBreak.
    const t0 = day + 11 * 3_600_000;
    expect(stepWelcome({ store, before: false, running: true, now: t0, dayStart: day, breakMinutes: 5 })).toBeNull();
    expect(store.data.get(WELCOME_KEYS.active)).toBe(String(t0));
    // Still running, then stopped: the stop saves the time.
    expect(stepWelcome({ store, before: true, running: true, now: t0 + 20 * MIN, dayStart: day, breakMinutes: 5 })).toBeNull();
    expect(stepWelcome({ store, before: true, running: false, now: t0 + 30 * MIN, dayStart: day, breakMinutes: 5 })).toBeNull();
    expect(store.data.get(WELCOME_KEYS.active)).toBe(String(t0 + 30 * MIN));
    // A new session 2 minutes later: no full break yet.
    expect(stepWelcome({ store, before: false, running: true, now: t0 + 32 * MIN, dayStart: day, breakMinutes: 5 })).toBeNull();
    expect(stepWelcome({ store, before: true, running: false, now: t0 + 40 * MIN, dayStart: day, breakMinutes: 5 })).toBeNull();
    // A new session 10 minutes later: a full break.
    expect(stepWelcome({ store, before: false, running: true, now: t0 + 50 * MIN, dayStart: day, breakMinutes: 5 })).toBe('afterBreak');
    // Idle steps save nothing more.
    const saved = store.data.get(WELCOME_KEYS.active);
    expect(stepWelcome({ store, before: false, running: false, now: t0 + 99 * MIN, dayStart: day, breakMinutes: 5 })).toBeNull();
    expect(store.data.get(WELCOME_KEYS.active)).toBe(saved);
  });
  it('the next day gets firstOpen again', () => {
    const store = memory();
    store.setItem(WELCOME_KEYS.day, String(day));
    expect(stepWelcome({ store, before: null, running: false, now: day + DAY + 1, dayStart: day + DAY, breakMinutes: 5 })).toBe('firstOpen');
  });
});
