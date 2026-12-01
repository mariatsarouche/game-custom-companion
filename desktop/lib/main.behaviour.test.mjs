import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Behaviour tests for desktop/main.cjs, run against a fake `electron` module and a fake
// process source. No window opens; every handler main.cjs registers is captured and called.
const desktopDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mainPath = path.join(desktopDir, 'main.cjs');
const mainSource = readFileSync(mainPath, 'utf8');
const realRequire = createRequire(mainPath);

const APP_PAGE = 'app://companion/index.desktop.html';

const appFile = (...parts) => path.join(desktopDir, 'app', ...parts);
const DEFAULT_FILES = [appFile('index.desktop.html'), appFile('assets', 'desktop-abc.js'), appFile('missing.js')];
const DEFAULT_DIRS = [appFile('assets'), appFile('empty')];

function createWorld({
  lock = true,
  names = ['a'],
  fetchFails = false,
  openFails = false,
  readDelay = false,
  files = DEFAULT_FILES,
  dirs = DEFAULT_DIRS,
  statFails = false,
} = {}) {
  const world = {
    windows: [],
    appHandlers: {},
    ipc: {},
    ipcRegistrations: [],
    scheme: null,
    protocolHandlers: {},
    permissionRequest: null,
    permissionCheck: null,
    fetched: [],
    opened: [],
    quitCalls: 0,
    reads: 0,
    statted: [],
    readResolvers: [],
    order: [],
    names,
  };

  class FakeWebContents {
    constructor(owner) {
      this.owner = owner;
      this.handlers = {};
      this.sent = [];
      this.openHandler = null;
    }
    on(event, fn) {
      this.handlers[event] = fn;
    }
    setWindowOpenHandler(fn) {
      this.openHandler = fn;
    }
    send(...args) {
      this.sent.push(args);
    }
    isDestroyed() {
      return this.owner.destroyed;
    }
  }

  class BrowserWindow {
    constructor(options) {
      world.windows.push(this);
      this.options = options;
      this.handlers = {};
      this.visible = true;
      this.minimized = false;
      this.focused = false;
      this.destroyed = false;
      this.loaded = [];
      this._webContents = new FakeWebContents(this);
    }
    // Like Electron, reading webContents of a destroyed window throws.
    get webContents() {
      if (this.destroyed) throw new Error('Object has been destroyed');
      return this._webContents;
    }
    on(event, fn) {
      this.handlers[event] = fn;
    }
    loadURL(url) {
      this.loaded.push(url);
    }
    hide() {
      this.assertAlive();
      this.visible = false;
    }
    show() {
      this.assertAlive();
      this.visible = true;
    }
    focus() {
      this.assertAlive();
      this.focused = true;
    }
    // Like Electron, every method of a destroyed window throws.
    isMinimized() {
      this.assertAlive();
      return this.minimized;
    }
    restore() {
      this.assertAlive();
      this.minimized = false;
    }
    assertAlive() {
      if (this.destroyed) throw new Error('Object has been destroyed');
    }
    isDestroyed() {
      return this.destroyed;
    }
  }

  const electron = {
    app: {
      requestSingleInstanceLock: () => lock,
      quit: () => {
        world.quitCalls++;
      },
      on: (event, fn) => {
        world.appHandlers[event] = fn;
      },
      whenReady: () => {
        world.order.push('whenReady');
        return Promise.resolve();
      },
    },
    BrowserWindow,
    ipcMain: {
      on: (channel, fn) => {
        world.ipcRegistrations.push(channel);
        world.ipc[channel] = fn;
      },
    },
    net: {
      fetch: async (url) => {
        world.fetched.push(url);
        if (fetchFails) throw new Error('ENOENT');
        return new Response('ok', { status: 200 });
      },
    },
    protocol: {
      registerSchemesAsPrivileged: (list) => {
        world.order.push('registerSchemes');
        world.scheme = list;
      },
      handle: (scheme, fn) => {
        world.protocolHandlers[scheme] = fn;
      },
    },
    session: {
      defaultSession: {
        setPermissionRequestHandler: (fn) => {
          world.permissionRequest = fn;
        },
        setPermissionCheckHandler: (fn) => {
          world.permissionCheck = fn;
        },
      },
    },
    shell: {
      openExternal: (url) => {
        world.opened.push(url);
        return openFails ? Promise.reject(new Error('no handler')) : Promise.resolve();
      },
    },
  };

  const fakeSource = {
    createSource: () => ({
      read: () => {
        world.reads++;
        if (readDelay) return new Promise((resolve) => world.readResolvers.push(() => resolve(world.names)));
        return Promise.resolve(world.names);
      },
    }),
  };

  const fakeFs = {
    stat: async (file) => {
      world.statted.push(file);
      if (statFails) throw new Error('EIO');
      const isFile = files.includes(file);
      if (!isFile && !dirs.includes(file)) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
      return { isFile: () => isFile, isDirectory: () => !isFile };
    },
  };

  const fakeRequire = (id) => {
    if (id === 'electron') return electron;
    if (id === 'node:fs/promises') return fakeFs;
    if (id === './lib/source.cjs') return fakeSource;
    return realRequire(id);
  };

  new Function('require', 'module', 'exports', '__dirname', '__filename', mainSource)(
    fakeRequire,
    { exports: {} },
    {},
    desktopDir,
    mainPath,
  );
  return world;
}

/** Runs the whenReady callback and the first poll. */
async function boot(options) {
  const world = createWorld(options);
  await vi.advanceTimersByTimeAsync(0);
  return world;
}

const win = (world) => world.windows[0];
const appFrame = { url: APP_PAGE };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('main.cjs behaviour: start (R2.1, R2.2)', () => {
  it('registers the privileged scheme before ready, then creates one window with the required options', async () => {
    const world = await boot();
    expect(world.order).toEqual(['registerSchemes', 'whenReady']);
    expect(world.scheme).toEqual([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
    expect(world.windows.length).toBe(1);
    const { options } = win(world);
    expect(options.width).toBe(1280);
    expect(options.height).toBe(800);
    expect(options.webPreferences).toEqual({
      preload: path.join(desktopDir, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required',
    });
    expect(win(world).loaded).toEqual([APP_PAGE]);
  });
});

const NAVIGATION_EVENTS = ['will-navigate', 'will-redirect', 'will-frame-navigate'];
const WEB_TARGETS = ['https://example.com/', 'http://example.com/a?b=1#c', 'HTTPS://Example.com/x', 'http://companion/'];

/** Calls one navigation handler and tells whether it prevented the navigation. */
function navigateWith(world, eventName, url, legacy, extra = {}) {
  const event = { url, preventDefault: vi.fn(), ...extra };
  win(world).webContents.handlers[eventName](event, legacy);
  return event.preventDefault.mock.calls.length === 1;
}

describe.each(NAVIGATION_EVENTS)('main.cjs behaviour: %s (R2.3)', (eventName) => {
  // will-frame-navigate only acts on subframes, so its events say isMainFrame: false.
  const extra = eventName === 'will-frame-navigate' ? { isMainFrame: false } : {};
  const navigate = (world, url, legacy) => navigateWith(world, eventName, url, legacy, extra);

  it('allows the app origin, the bare origin and app paths, and opens nothing', async () => {
    const world = await boot();
    expect(navigate(world, APP_PAGE)).toBe(false);
    expect(navigate(world, 'app://companion/')).toBe(false);
    expect(navigate(world, 'app://companion/assets/x.js?a=1#b')).toBe(false);
    expect(navigate(world, 'app://companion')).toBe(false);
    expect(world.opened).toEqual([]);
  });

  it('blocks every other scheme and look-alike host, and opens nothing', async () => {
    const world = await boot();
    for (const url of [
      'app://companion.evil/',
      'app://companion.evil',
      'app://companionx/',
      'app://companion@evil.example/',
      'app://other/index.desktop.html',
      'APP://companion/',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'data:text/html,x',
      'ftp://example.com/',
      'mailto:a@b.c',
      'ws://example.com/',
      'httpx://example.com/',
      ' https://example.com/',
      // No slashes after the scheme: not a web URL for this check, so it is blocked and never opened.
      'http:example.com',
      'https:example.com',
      'HTTP:example.com',
      'http:/example.com',
      'http:\\\\example.com',
      'http:',
      '',
    ]) {
      expect(navigate(world, url), url).toBe(true);
    }
    expect(world.opened).toEqual([]);
  });

  it('blocks http and https targets too', async () => {
    const world = await boot();
    for (const url of WEB_TARGETS) expect(navigate(world, url), url).toBe(true);
  });

  it('blocks when the target is missing or not a string, and opens nothing', async () => {
    const world = await boot();
    expect(navigate(world, undefined, undefined)).toBe(true);
    expect(navigate(world, 5, null)).toBe(true);
    expect(world.opened).toEqual([]);
  });

  it('uses the positional url only when the event has no url (deprecated form)', async () => {
    const world = await boot();
    expect(navigate(world, undefined, APP_PAGE)).toBe(false);
    expect(navigate(world, undefined, 'https://example.com/')).toBe(true);
    expect(navigate(world, 'https://example.com/', APP_PAGE)).toBe(true);
    expect(navigate(world, '', APP_PAGE)).toBe(true);
  });
});

describe('main.cjs behaviour: will-navigate opens web links in the browser (R2.3)', () => {
  const navigate = (world, url, legacy) => navigateWith(world, 'will-navigate', url, legacy);

  it('prevents an http or https target and opens exactly that URL with shell.openExternal, once each', async () => {
    const world = await boot();
    for (const url of WEB_TARGETS) expect(navigate(world, url), url).toBe(true);
    expect(world.opened).toEqual(WEB_TARGETS);
  });

  it('opens nothing for an app URL, and nothing for any non-web target', async () => {
    const world = await boot();
    navigate(world, APP_PAGE);
    navigate(world, 'file:///etc/passwd');
    navigate(world, 'javascript:alert(1)');
    navigate(world, 'app://companion.evil/');
    navigate(world, 'httpx://example.com/');
    navigate(world, ' https://example.com/');
    navigate(world, 'http:example.com');
    navigate(world, 'https:example.com');
    navigate(world, 'http:/example.com');
    navigate(world, undefined, undefined);
    navigate(world, '');
    // A non-string target is never opened, even when its string form looks like a web URL.
    expect(navigate(world, ['https://example.com/'])).toBe(true);
    expect(navigate(world, { toString: () => 'https://example.com/' })).toBe(true);
    expect(world.opened).toEqual([]);
  });

  it('opens the positional (deprecated) url when the event has none, and prefers event.url when both exist', async () => {
    const world = await boot();
    navigate(world, undefined, 'https://legacy.example/');
    navigate(world, 'https://event.example/', 'https://legacy.example/other');
    expect(world.opened).toEqual(['https://legacy.example/', 'https://event.example/']);
  });

  it('a failing openExternal still prevents the navigation and raises no unhandled rejection', async () => {
    const world = await boot({ openFails: true });
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    let prevented;
    try {
      prevented = navigate(world, 'https://example.com/');
      await vi.advanceTimersByTimeAsync(0);
      await new Promise((resolve) => setImmediate(resolve));
    } finally {
      process.off('unhandledRejection', unhandled);
    }
    expect(prevented).toBe(true);
    expect(world.opened).toEqual(['https://example.com/']);
    expect(unhandled).not.toHaveBeenCalled();
  });
});

describe('main.cjs behaviour: will-redirect and will-frame-navigate never open the browser (R2.3)', () => {
  it('will-redirect prevents a web target and does not open it', async () => {
    const world = await boot();
    for (const url of WEB_TARGETS) expect(navigateWith(world, 'will-redirect', url), url).toBe(true);
    expect(world.opened).toEqual([]);
  });

  it('will-frame-navigate prevents a web target in a subframe and does not open it', async () => {
    const world = await boot();
    for (const url of WEB_TARGETS) {
      expect(navigateWith(world, 'will-frame-navigate', url, undefined, { isMainFrame: false }), url).toBe(true);
    }
    expect(world.opened).toEqual([]);
  });

  it('will-frame-navigate treats a missing isMainFrame as a subframe (fail closed)', async () => {
    const world = await boot();
    expect(navigateWith(world, 'will-frame-navigate', 'file:///etc/passwd')).toBe(true);
    expect(navigateWith(world, 'will-frame-navigate', 'https://example.com/', undefined, { isMainFrame: 'yes' })).toBe(true);
  });

  it('will-frame-navigate leaves the main frame to will-navigate (which fires for it too)', async () => {
    const world = await boot();
    expect(navigateWith(world, 'will-frame-navigate', 'https://example.com/', undefined, { isMainFrame: true })).toBe(false);
    expect(navigateWith(world, 'will-frame-navigate', 'file:///etc/passwd', undefined, { isMainFrame: true })).toBe(false);
    expect(world.opened).toEqual([]);
  });
});

describe('main.cjs behaviour: navigation handlers exist (R2.3)', () => {
  it('registers will-navigate, will-redirect and will-frame-navigate, each with its own rule', async () => {
    const world = await boot();
    const { handlers } = win(world).webContents;
    expect(Object.keys(handlers).sort()).toEqual(['will-frame-navigate', 'will-navigate', 'will-redirect']);
    expect(handlers['will-navigate']).not.toBe(handlers['will-redirect']);
    expect(handlers['will-navigate']).not.toBe(handlers['will-frame-navigate']);
  });
});

describe('main.cjs behaviour: new windows (R2.3)', () => {
  it('denies every window and opens only http and https links in the browser', async () => {
    const world = await boot();
    const open = win(world).webContents.openHandler;
    for (const url of ['https://example.com/a', 'http://example.com/', 'HTTPS://Example.com/']) {
      expect(open({ url })).toEqual({ action: 'deny' });
    }
    expect(world.opened).toEqual(['https://example.com/a', 'http://example.com/', 'HTTPS://Example.com/']);
    for (const url of ['file:///etc/passwd', 'javascript:alert(1)', 'app://companion/', 'ftp://example.com/', '', 'mailto:a@b.c', 'http:example.com', 'https:example.com']) {
      expect(open({ url }), url).toEqual({ action: 'deny' });
    }
    expect(world.opened.length).toBe(3);
  });

  it('a failing openExternal does not raise an unhandled rejection', async () => {
    const world = await boot({ openFails: true });
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      win(world).webContents.openHandler({ url: 'https://example.com/' });
      await vi.advanceTimersByTimeAsync(0);
      await new Promise((resolve) => setImmediate(resolve));
    } finally {
      process.off('unhandledRejection', unhandled);
    }
    expect(world.opened.length).toBe(1);
    expect(unhandled).not.toHaveBeenCalled();
  });
});

describe('main.cjs behaviour: permissions (R2.4)', () => {
  it('grants notifications and denies every other permission, for the request and the check', async () => {
    const world = await boot();
    const granted = (permission) => {
      const callback = vi.fn();
      world.permissionRequest({}, permission, callback);
      expect(callback).toHaveBeenCalledTimes(1);
      const viaRequest = callback.mock.calls[0][0];
      const viaCheck = world.permissionCheck({}, permission);
      expect(viaCheck).toBe(viaRequest);
      return viaRequest;
    };
    expect(granted('notifications')).toBe(true);
    for (const permission of ['media', 'geolocation', 'clipboard-read', 'midi', 'openExternal', 'fullscreen', '', 'Notifications']) {
      expect(granted(permission), permission).toBe(false);
    }
  });
});

describe('main.cjs behaviour: close, quit, second launch (R2.7)', () => {
  it('close hides the window and keeps it alive while the app is not quitting', async () => {
    const world = await boot();
    const event = { preventDefault: vi.fn() };
    win(world).handlers.close(event);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    expect(win(world).visible).toBe(false);
  });

  it('close goes through after before-quit', async () => {
    const world = await boot();
    world.appHandlers['before-quit']();
    const event = { preventDefault: vi.fn() };
    win(world).handlers.close(event);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(win(world).visible).toBe(true);
  });

  it('a second launch shows, restores and focuses the hidden, minimised window', async () => {
    const world = await boot();
    win(world).visible = false;
    win(world).minimized = true;
    world.appHandlers['second-instance']();
    expect(win(world).minimized).toBe(false);
    expect(win(world).visible).toBe(true);
    expect(win(world).focused).toBe(true);
  });

  it('a second launch does not restore a window that is not minimised', async () => {
    const world = await boot();
    const restore = vi.spyOn(win(world), 'restore');
    win(world).visible = false;
    world.appHandlers['second-instance']();
    expect(restore).not.toHaveBeenCalled();
    expect(win(world).visible).toBe(true);
  });

  it('after the window is closed for good, a second launch and a poll do nothing and do not throw', async () => {
    const world = await boot();
    const old = win(world);
    old.handlers.closed();
    expect(() => world.appHandlers['second-instance']()).not.toThrow();
    old.webContents.sent.length = 0;
    await vi.advanceTimersByTimeAsync(5000);
    expect(old.webContents.sent).toEqual([]);
  });

  it('a second launch does not touch a destroyed window that is still referenced', async () => {
    const world = await boot();
    win(world).destroyed = true;
    expect(() => world.appHandlers['second-instance']()).not.toThrow();
  });

  it('a failed single instance lock quits and creates nothing', async () => {
    const world = await boot({ lock: false });
    expect(world.quitCalls).toBe(1);
    expect(world.windows.length).toBe(0);
    expect(world.appHandlers['second-instance']).toBeUndefined();
    expect(world.appHandlers['before-quit']).toBeUndefined();
    expect(world.reads).toBe(0);
  });

  it('with the lock, the app does not quit at start', async () => {
    const world = await boot();
    expect(world.quitCalls).toBe(0);
  });
});

describe('main.cjs behaviour: polling and the processes channel (R4.1, R3.2)', () => {
  it('polls once at start and then every 5 seconds, sending only on the channel processes', async () => {
    const world = await boot({ names: ['one.exe'] });
    expect(world.reads).toBe(1);
    expect(win(world).webContents.sent).toEqual([['processes', ['one.exe']]]);
    await vi.advanceTimersByTimeAsync(4999);
    expect(world.reads).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(world.reads).toBe(2);
    await vi.advanceTimersByTimeAsync(10000);
    expect(world.reads).toBe(4);
    expect(win(world).webContents.sent.every(([channel]) => channel === 'processes')).toBe(true);
    expect(win(world).webContents.sent.length).toBe(4);
  });

  it('follows the source: a changed list is sent at the next poll', async () => {
    const world = await boot({ names: ['a'] });
    world.names = ['a', 'b'];
    await vi.advanceTimersByTimeAsync(5000);
    expect(win(world).webContents.sent.at(-1)).toEqual(['processes', ['a', 'b']]);
  });

  it('does not start a second read while one is still pending', async () => {
    const world = await boot({ readDelay: true });
    expect(world.reads).toBe(1);
    await vi.advanceTimersByTimeAsync(15000);
    expect(world.reads).toBe(1);
    world.readResolvers.shift()();
    await vi.advanceTimersByTimeAsync(0);
    expect(win(world).webContents.sent.length).toBe(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(world.reads).toBe(2);
  });

  it('keeps the message inside the bridge limits', async () => {
    const long = 'x'.repeat(257);
    const ok = 'y'.repeat(256);
    const many = Array.from({ length: 2100 }, (_, i) => 'n' + i);
    const world = await boot({ names: [long, ok, ...many, 7, null] });
    const [, message] = win(world).webContents.sent[0];
    expect(message.length).toBe(2000);
    expect(message[0]).toBe(ok);
    expect(message.every((n) => typeof n === 'string' && n.length <= 256)).toBe(true);
  });

  it('answers a subscription from an app frame with the latest list, to the sender only', async () => {
    const world = await boot({ names: ['g'] });
    const sender = { sent: [], isDestroyed: () => false, send: (...a) => sender.sent.push(a) };
    world.ipc['processes:subscribe']({ senderFrame: appFrame, sender });
    expect(sender.sent).toEqual([['processes', ['g']]]);
  });

  it('ignores a subscription from another origin, a look-alike origin and a missing frame (fail closed)', async () => {
    const world = await boot({ names: ['g'] });
    const sender = { sent: [], isDestroyed: () => false, send: (...a) => sender.sent.push(a) };
    for (const senderFrame of [
      { url: 'https://example.com/' },
      { url: 'app://companion.evil/' },
      { url: 'app://other/' },
      { url: '' },
      { url: undefined },
      null,
      undefined,
    ]) {
      world.ipc['processes:subscribe']({ senderFrame, sender });
    }
    expect(sender.sent).toEqual([]);
  });

  it('does not answer before the first list exists, and does not send to a destroyed sender', async () => {
    const world = await boot({ readDelay: true });
    const early = { sent: [], isDestroyed: () => false, send: (...a) => early.sent.push(a) };
    world.ipc['processes:subscribe']({ senderFrame: appFrame, sender: early });
    expect(early.sent).toEqual([]);
    world.readResolvers.shift()();
    await vi.advanceTimersByTimeAsync(0);
    const dead = { sent: [], isDestroyed: () => true, send: (...a) => dead.sent.push(a) };
    expect(() => world.ipc['processes:subscribe']({ senderFrame: appFrame, sender: dead })).not.toThrow();
    expect(dead.sent).toEqual([]);
  });

  it('registers exactly two ipc channels: the subscription and the show request', async () => {
    const world = await boot();
    expect(world.ipcRegistrations).toEqual(['processes:subscribe', 'window:show']);
  });
});

describe('main.cjs behaviour: the show request from a notification click (D22)', () => {
  const show = (world, event, ...args) => world.ipc['window:show'](event, ...args);

  it('from the app page: a hidden, minimised window is restored, shown and focused', async () => {
    const world = await boot();
    win(world).visible = false;
    win(world).minimized = true;
    show(world, { senderFrame: appFrame });
    expect(win(world).minimized).toBe(false);
    expect(win(world).visible).toBe(true);
    expect(win(world).focused).toBe(true);
  });

  it('a window that is only hidden is shown and focused, and not restored', async () => {
    const world = await boot();
    const restore = vi.spyOn(win(world), 'restore');
    win(world).visible = false;
    show(world, { senderFrame: appFrame });
    expect(restore).not.toHaveBeenCalled();
    expect(win(world).visible).toBe(true);
    expect(win(world).focused).toBe(true);
  });

  it('is ignored from another origin, a look-alike origin or a missing frame (fail closed)', async () => {
    const world = await boot();
    win(world).visible = false;
    for (const senderFrame of [
      { url: 'https://example.com/' },
      { url: 'app://companion.evil/' },
      { url: 'app://other/' },
      { url: '' },
      { url: undefined },
      null,
      undefined,
    ]) {
      show(world, { senderFrame });
    }
    expect(win(world).visible).toBe(false);
    expect(win(world).focused).toBe(false);
  });

  it('is ignored when the message carries any data', async () => {
    const world = await boot();
    win(world).visible = false;
    show(world, { senderFrame: appFrame }, 'x');
    show(world, { senderFrame: appFrame }, undefined);
    show(world, { senderFrame: appFrame }, { a: 1 }, 2);
    expect(win(world).visible).toBe(false);
    expect(win(world).focused).toBe(false);
  });

  it('does not throw after the window is gone or destroyed', async () => {
    const world = await boot();
    win(world).destroyed = true;
    expect(() => show(world, { senderFrame: appFrame })).not.toThrow();
    win(world).handlers.closed();
    expect(() => show(world, { senderFrame: appFrame })).not.toThrow();
  });

  it('does not send to a destroyed window', async () => {
    const world = await boot();
    const wc = win(world).webContents;
    win(world).destroyed = true;
    wc.sent.length = 0;
    await expect(vi.advanceTimersByTimeAsync(5000)).resolves.not.toThrow();
    expect(wc.sent).toEqual([]);
  });
});

describe('main.cjs behaviour: the app protocol (design)', () => {
  const handle = async (world, url) => world.protocolHandlers.app({ url });
  const fileUrl = (...parts) => pathToFileURL(appFile(...parts)).toString();

  it('serves files inside desktop/app through net.fetch', async () => {
    const world = await boot();
    const response = await handle(world, 'app://companion/assets/desktop-abc.js');
    expect(response.status).toBe(200);
    expect(world.fetched).toEqual([fileUrl('assets', 'desktop-abc.js')]);
  });

  it('serves the page for the app root', async () => {
    const world = await boot();
    await handle(world, 'app://companion/');
    expect(world.fetched).toEqual([fileUrl('index.desktop.html')]);
  });

  it('answers 404 and never fetches for paths outside, other hosts and the app folder itself', async () => {
    const world = await boot();
    for (const url of [
      'app://companion/assets/..%2f..%2fsecret',
      'app://companion/%2e%2e%2fsecret',
      'app://companion/x%2f..',
      'app://other/index.desktop.html',
      'file:///etc/passwd',
      'app://companion/a%00b',
      'not a url',
    ]) {
      const response = await handle(world, url);
      expect(response.status, url).toBe(404);
    }
    expect(world.fetched).toEqual([]);
    expect(world.statted).toEqual([]);
  });

  it('answers 404 for a directory, with and without a trailing slash, and never fetches it', async () => {
    const world = await boot();
    for (const url of ['app://companion/assets', 'app://companion/assets/', 'app://companion/empty', 'app://companion/empty/']) {
      const response = await handle(world, url);
      expect(response.status, url).toBe(404);
    }
    expect(world.statted.length).toBe(4);
    expect(world.fetched).toEqual([]);
  });

  it('answers 404 for a file that does not exist, and never fetches it', async () => {
    const world = await boot();
    const response = await handle(world, 'app://companion/nope.js');
    expect(response.status).toBe(404);
    expect(world.statted).toEqual([appFile('nope.js')]);
    expect(world.fetched).toEqual([]);
  });

  it('answers 404 when the file cannot be inspected', async () => {
    const world = await boot({ statFails: true });
    const response = await handle(world, 'app://companion/assets/desktop-abc.js');
    expect(response.status).toBe(404);
    expect(world.fetched).toEqual([]);
  });

  it('answers 404 when the file cannot be read', async () => {
    const world = await boot({ fetchFails: true });
    const response = await handle(world, 'app://companion/missing.js');
    expect(response.status).toBe(404);
    expect(world.fetched.length).toBe(1);
  });
});
