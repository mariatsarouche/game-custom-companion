import { describe, expect, it, vi } from 'vitest';
import type { Notifier, ReminderNotification } from '../../ports/Notifier';
import { buildOsNotification, createOsNotifier, OS_NOTIFICATION_ICON, OS_NOTIFICATION_TITLE } from './osNotifier';
import type { OsNotificationCtor, OsNotificationHandle } from './osNotifier';
import ICON_URL_FROM_VITE from './ghost-icon-256.png';
import iconInline from './ghost-icon-256.png?inline';

/** The PNG bytes, from the base64 data URL Vite makes with ?inline. */
const ICON_BYTES = Uint8Array.from(atob(iconInline.slice(iconInline.indexOf(',') + 1)), (c) => c.charCodeAt(0));

const reminder = (over: Partial<ReminderNotification> = {}): ReminderNotification => ({
  reminderId: 'r1',
  tier: 1,
  at: 1_000,
  gameNames: ['Game A', 'Game B'],
  message: 'Take a break, mortal.',
  ...over,
});

/** A fake Notification constructor that records what was created. */
function fakeNotification(permission: string, options: { requestResult?: string; throwOnCreate?: boolean; rejectRequest?: boolean } = {}) {
  const created: { title: string; options: { body?: string; icon?: string } | undefined; handle: OsNotificationHandle }[] = [];
  const state = { permission, requests: 0 };
  class FakeNotification implements OsNotificationHandle {
    static get permission(): string {
      return state.permission;
    }
    static requestPermission(): Promise<string> {
      state.requests++;
      if (options.rejectRequest === true) return Promise.reject(new Error('no'));
      // The answer arrives later, like the real one: the permission changes in a microtask.
      return Promise.resolve().then(() => {
        state.permission = options.requestResult ?? state.permission;
        return state.permission;
      });
    }
    onclick: (() => void) | null = null;
    constructor(title: string, opts?: { body?: string; icon?: string }) {
      if (options.throwOnCreate === true) throw new Error('daemon missing');
      created.push({ title, options: opts, handle: this });
    }
  }
  return { ctor: FakeNotification as unknown as OsNotificationCtor, created, state };
}

function setup(options: { focused?: boolean; permission?: string; notification?: ReturnType<typeof fakeNotification> | null } = {}) {
  const order: string[] = [];
  const inner: Notifier = { notify: vi.fn(() => void order.push('toast')) };
  const fake = options.notification === undefined ? fakeNotification(options.permission ?? 'granted') : options.notification;
  const focusWindow = vi.fn();
  let focused = options.focused ?? false;
  const notifier = createOsNotifier({
    inner,
    notification: fake === null ? undefined : fake.ctor,
    hasFocus: () => focused,
    focusWindow,
  });
  return { notifier, inner, fake, focusWindow, order, setFocused: (v: boolean) => (focused = v) };
}

describe('buildOsNotification (R6.2, D21)', () => {
  it('the title is always "Costume Companion", whatever the tier', () => {
    expect(OS_NOTIFICATION_TITLE).toBe('Costume Companion');
    for (const tier of [0, 1, 2] as const) {
      expect(buildOsNotification(reminder({ tier, message: 'x' })).title).toBe('Costume Companion');
    }
  });

  it('the body is the reminder line, unchanged', () => {
    expect(buildOsNotification(reminder({ tier: 0, message: 'Boo.' }))).toEqual({ title: 'Costume Companion', body: 'Boo.' });
    expect(buildOsNotification(reminder({ tier: 2, message: 'Line two' }))).toEqual({ title: 'Costume Companion', body: 'Line two' });
  });

  it('without a line the body is the running game names', () => {
    const n = reminder({ gameNames: ['One', 'Two'] });
    delete n.message;
    expect(buildOsNotification(n)).toEqual({ title: 'Costume Companion', body: 'One, Two' });
    const none = reminder({ gameNames: [] });
    delete none.message;
    expect(buildOsNotification(none)).toEqual({ title: 'Costume Companion', body: '' });
  });

  it('an empty line is still the line', () => {
    expect(buildOsNotification(reminder({ message: '' })).body).toBe('');
  });
});

describe('the notification icon (D21)', () => {
  it('is the 256 px ghost PNG imported through Vite (the exact module URL, not a hand-written path)', () => {
    expect(typeof OS_NOTIFICATION_ICON).toBe('string');
    // The URL Vite gives for this very file. A hard-coded '/ghost-icon-256.png' is a different string.
    expect(OS_NOTIFICATION_ICON).toBe(ICON_URL_FROM_VITE);
    expect(OS_NOTIFICATION_ICON).not.toBe('/ghost-icon-256.png');
    expect(OS_NOTIFICATION_ICON).toContain('/src/adapters/desktop/ghost-icon-256');
  });

  it('the imported file is a 256 x 256 PNG', () => {
    const bytes = ICON_BYTES;
    expect([...bytes.slice(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    expect(view.getUint32(16)).toBe(256);
    expect(view.getUint32(20)).toBe(256);
  });
});

describe('createOsNotifier: when the window is not focused (R6.2)', () => {
  it('shows the toast first, then one OS notification with the tier name and the line', () => {
    const { notifier, inner, fake, order } = setup();
    const n = reminder();
    notifier.notify(n);
    expect(inner.notify).toHaveBeenCalledTimes(1);
    expect(inner.notify).toHaveBeenCalledWith(n);
    expect(order).toEqual(['toast']);
    expect(fake?.created.length).toBe(1);
    expect(fake?.created[0].title).toBe('Costume Companion');
    expect(fake?.created[0].options).toEqual({ body: 'Take a break, mortal.', icon: OS_NOTIFICATION_ICON });
  });

  it('shows one OS notification per reminder', () => {
    const { notifier, fake } = setup();
    notifier.notify(reminder({ reminderId: 'a', tier: 0, message: 'one' }));
    notifier.notify(reminder({ reminderId: 'b', tier: 2, message: 'two' }));
    expect(fake?.created.map((c) => c.title)).toEqual(['Costume Companion', 'Costume Companion']);
    expect(fake?.created.map((c) => c.options?.body)).toEqual(['one', 'two']);
    expect(fake?.created.map((c) => c.options?.icon)).toEqual([OS_NOTIFICATION_ICON, OS_NOTIFICATION_ICON]);
  });
});

describe('createOsNotifier: when the window is focused (R6.2)', () => {
  it('only the toast shows', () => {
    const { notifier, inner, fake } = setup({ focused: true });
    notifier.notify(reminder());
    expect(inner.notify).toHaveBeenCalledTimes(1);
    expect(fake?.created).toEqual([]);
  });

  it('the focus is read at every notify', () => {
    const { notifier, fake, setFocused } = setup({ focused: true });
    notifier.notify(reminder({ reminderId: 'a' }));
    setFocused(false);
    notifier.notify(reminder({ reminderId: 'b' }));
    setFocused(true);
    notifier.notify(reminder({ reminderId: 'c' }));
    expect(fake?.created.length).toBe(1);
  });
});

describe('createOsNotifier: click (R6.3)', () => {
  it('clicking calls window.focus first, then the bridge showWindow (D22)', () => {
    const order: string[] = [];
    const inner: Notifier = { notify: vi.fn() };
    const fake = fakeNotification('granted');
    const notifier = createOsNotifier({
      inner,
      notification: fake.ctor,
      hasFocus: () => false,
      focusWindow: () => void order.push('focus'),
      showWindow: () => void order.push('show'),
    });
    notifier.notify(reminder());
    expect(order).toEqual([]);
    fake.created[0].handle.onclick?.();
    expect(order).toEqual(['focus', 'show']);
  });

  it('a focus that throws still lets showWindow run, and a showWindow that throws does not escape', () => {
    const shown = vi.fn(() => {
      throw new Error('bridge gone');
    });
    const fake = fakeNotification('granted');
    const notifier = createOsNotifier({
      inner: { notify: vi.fn() },
      notification: fake.ctor,
      hasFocus: () => false,
      focusWindow: () => {
        throw new Error('no window');
      },
      showWindow: shown,
    });
    notifier.notify(reminder());
    expect(() => fake.created[0].handle.onclick?.()).not.toThrow();
    expect(shown).toHaveBeenCalledTimes(1);
  });

  it('without showWindow the click only focuses', () => {
    const { notifier, fake, focusWindow } = setup();
    notifier.notify(reminder());
    expect(() => fake?.created[0].handle.onclick?.()).not.toThrow();
    expect(focusWindow).toHaveBeenCalledTimes(1);
  });

  it('clicking the notification focuses the window', () => {
    const { notifier, fake, focusWindow } = setup();
    notifier.notify(reminder());
    expect(focusWindow).not.toHaveBeenCalled();
    const handle = fake?.created[0].handle;
    expect(typeof handle?.onclick).toBe('function');
    handle?.onclick?.();
    expect(focusWindow).toHaveBeenCalledTimes(1);
  });

  it('a focus that throws does not escape the click handler', () => {
    const { notifier, fake, focusWindow } = setup();
    focusWindow.mockImplementation(() => {
      throw new Error('gone');
    });
    notifier.notify(reminder());
    expect(() => fake?.created[0].handle.onclick?.()).not.toThrow();
  });
});

describe('createOsNotifier: permission and failures (R6.5)', () => {
  it('a denied permission leaves only the toast', () => {
    const { notifier, inner, fake } = setup({ permission: 'denied' });
    notifier.notify(reminder());
    expect(inner.notify).toHaveBeenCalledTimes(1);
    expect(fake?.created).toEqual([]);
    expect(fake?.state.requests).toBe(0);
  });

  it('an undecided permission is requested once at start, not at every reminder', () => {
    const { notifier, fake } = setup({ permission: 'default', notification: fakeNotification('default', { requestResult: 'granted' }) });
    expect(fake?.state.requests).toBe(1);
    notifier.notify(reminder({ reminderId: 'a' }));
    notifier.notify(reminder({ reminderId: 'b' }));
    expect(fake?.state.requests).toBe(1);
  });

  it('a granted or denied permission is not requested again', () => {
    expect(setup({ permission: 'granted' }).fake?.state.requests).toBe(0);
    expect(setup({ permission: 'denied' }).fake?.state.requests).toBe(0);
  });

  it('while the permission is still undecided only the toast shows, and a later grant is used', async () => {
    const pending = fakeNotification('default', { requestResult: 'granted' });
    const { notifier, inner } = setup({ notification: pending });
    // The request resolves in a microtask; before that the permission is still 'default'.
    notifier.notify(reminder({ reminderId: 'a' }));
    expect(pending.created).toEqual([]);
    await Promise.resolve();
    await Promise.resolve();
    notifier.notify(reminder({ reminderId: 'b' }));
    expect(inner.notify).toHaveBeenCalledTimes(2);
    expect(pending.created.length).toBe(1);
  });

  it('a request that is denied leaves only the toast', async () => {
    const pending = fakeNotification('default', { requestResult: 'denied' });
    const { notifier } = setup({ notification: pending });
    await Promise.resolve();
    await Promise.resolve();
    notifier.notify(reminder());
    expect(pending.created).toEqual([]);
  });

  it('a request that rejects is caught, so it raises no unhandled rejection', () => {
    let catchHandler: unknown = null;
    const ctor = {
      permission: 'default',
      requestPermission: () => ({
        catch(handler: unknown) {
          catchHandler = handler;
          return this;
        },
      }),
    } as unknown as OsNotificationCtor;
    const inner: Notifier = { notify: vi.fn() };
    const notifier = createOsNotifier({ inner, notification: ctor, hasFocus: () => false, focusWindow: () => {} });
    expect(typeof catchHandler).toBe('function');
    expect(() => (catchHandler as () => void)()).not.toThrow();
    expect(() => notifier.notify(reminder())).not.toThrow();
    expect(inner.notify).toHaveBeenCalledTimes(1);
  });

  it('a request that rejects leaves only the toast', async () => {
    const pending = fakeNotification('default', { rejectRequest: true });
    const { notifier, inner } = setup({ notification: pending });
    await Promise.resolve();
    await Promise.resolve();
    notifier.notify(reminder());
    expect(inner.notify).toHaveBeenCalledTimes(1);
    expect(pending.created).toEqual([]);
  });

  it('a requestPermission that throws synchronously is ignored', () => {
    const ctor = {
      permission: 'default',
      requestPermission() {
        throw new Error('sync');
      },
    } as unknown as OsNotificationCtor;
    const inner: Notifier = { notify: vi.fn() };
    expect(() => createOsNotifier({ inner, notification: ctor, hasFocus: () => false, focusWindow: () => {} })).not.toThrow();
  });

  it('a notification that fails to open does not block the toast and does not throw', () => {
    const { notifier, inner, order } = setup({ notification: fakeNotification('granted', { throwOnCreate: true }) });
    expect(() => notifier.notify(reminder())).not.toThrow();
    expect(inner.notify).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['toast']);
  });

  it('a hasFocus that throws leaves only the toast', () => {
    const inner: Notifier = { notify: vi.fn() };
    const fake = fakeNotification('granted');
    const notifier = createOsNotifier({
      inner,
      notification: fake.ctor,
      hasFocus: () => {
        throw new Error('no document');
      },
      focusWindow: () => {},
    });
    expect(() => notifier.notify(reminder())).not.toThrow();
    expect(inner.notify).toHaveBeenCalledTimes(1);
    expect(fake.created).toEqual([]);
  });

  it('without a Notification object only the toast shows', () => {
    const { notifier, inner } = setup({ notification: null });
    expect(() => notifier.notify(reminder())).not.toThrow();
    expect(inner.notify).toHaveBeenCalledTimes(1);
  });

  it('the toast comes first even when the OS notification works, and an inner failure propagates', () => {
    const inner: Notifier = {
      notify: vi.fn(() => {
        throw new Error('toast failed');
      }),
    };
    const fake = fakeNotification('granted');
    const notifier = createOsNotifier({ inner, notification: fake.ctor, hasFocus: () => false, focusWindow: () => {} });
    expect(() => notifier.notify(reminder())).toThrow('toast failed');
    expect(fake.created).toEqual([]);
  });
});
