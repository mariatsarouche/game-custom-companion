'use strict';

// Main process of the Costume Companion desktop app (spec: desktop-electron).
// Plain CommonJS. Everything pure lives in lib/ and is tested there.

const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, ipcMain, net, protocol, session, shell } = require('electron');
const { createSource } = require('./lib/source.cjs');
const { MAX_NAMES, MAX_NAME_LENGTH } = require('./lib/validate.cjs');
const { resolveAppPath, APP_ORIGIN } = require('./lib/appPath.cjs');

const APP_DIR = path.join(__dirname, 'app');
const START_URL = `${APP_ORIGIN}/index.desktop.html`;
const POLL_INTERVAL_MS = 5000;
const CHANNEL_PROCESSES = 'processes';
const CHANNEL_SUBSCRIBE = 'processes:subscribe';
const CHANNEL_SHOW = 'window:show';

// The custom scheme must be registered before the app is ready.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

let mainWindow = null;
let quitting = false;
let latestNames = null;
const source = createSource();

function showWindow() {
  if (mainWindow === null || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function isAppUrl(url) {
  return typeof url === 'string' && (url === APP_ORIGIN || url.startsWith(`${APP_ORIGIN}/`));
}

function isWebUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    show: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      // Sound without a click or key press: the app plays reminders while it runs in the background (D21).
      autoplayPolicy: 'no-user-gesture-required',
    },
  });

  // Close hides the window; the app keeps running and tracking until it quits (R2.7).
  mainWindow.on('close', (event) => {
    if (!quitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Navigation away from the app (R2.3). The target is event.url; the positional url
  // argument of will-navigate is deprecated and only a fallback. A missing target is
  // not an app URL.
  // - will-navigate (main frame): an app URL is allowed; an http or https URL is
  //   prevented and opened in the default browser; anything else is prevented.
  // - will-redirect: anything that is not an app URL is prevented, nothing is opened.
  // - will-frame-navigate: subframes only (the main frame is handled by will-navigate,
  //   which fires for it too): anything that is not an app URL is prevented.
  const navigationTarget = (event, legacyUrl) => event.url ?? legacyUrl;
  const blockForeignNavigation = (event, legacyUrl) => {
    if (!isAppUrl(navigationTarget(event, legacyUrl))) event.preventDefault();
  };
  mainWindow.webContents.on('will-navigate', (event, legacyUrl) => {
    const target = navigationTarget(event, legacyUrl);
    if (isAppUrl(target)) return;
    event.preventDefault();
    if (isWebUrl(target)) shell.openExternal(target).catch(() => {});
  });
  mainWindow.webContents.on('will-redirect', blockForeignNavigation);
  mainWindow.webContents.on('will-frame-navigate', (event, legacyUrl) => {
    if (event.isMainFrame === true) return;
    blockForeignNavigation(event, legacyUrl);
  });
  // Every new window is denied; http and https links open in the default browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isWebUrl(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });

  mainWindow.loadURL(START_URL);
}

// Names sent to the page: only strings within the bridge limits, so one odd name
// cannot make the preload drop the whole list.
function toMessage(names) {
  return names.filter((n) => typeof n === 'string' && n.length <= MAX_NAME_LENGTH).slice(0, MAX_NAMES);
}

function sendProcesses(webContents, names) {
  if (webContents.isDestroyed()) return;
  webContents.send(CHANNEL_PROCESSES, toMessage(names));
}

let polling = false;
async function poll() {
  if (polling) return;
  polling = true;
  try {
    latestNames = await source.read();
    if (mainWindow !== null && !mainWindow.isDestroyed()) sendProcesses(mainWindow.webContents, latestNames);
  } catch {
    // read() does not reject; anything unexpected is skipped until the next poll.
  } finally {
    polling = false;
  }
}

function startPolling() {
  poll();
  setInterval(poll, POLL_INTERVAL_MS);
}

// The only message the page can send: a subscription. Reply with the latest list.
ipcMain.on(CHANNEL_SUBSCRIBE, (event) => {
  const frameUrl = event.senderFrame ? event.senderFrame.url : '';
  if (!isAppUrl(frameUrl)) return;
  if (latestNames !== null) sendProcesses(event.sender, latestNames);
});

// The second message the page can send (D22): show, restore and focus the window, for a click on an OS
// notification. Same checks as the subscription: only a frame of the app origin, and the message carries no data.
ipcMain.on(CHANNEL_SHOW, (event, ...args) => {
  const frameUrl = event.senderFrame ? event.senderFrame.url : '';
  if (!isAppUrl(frameUrl)) return;
  if (args.length !== 0) return;
  showWindow();
});

// A second launch shows the hidden window (R2.7).
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showWindow);
  app.on('before-quit', () => {
    quitting = true;
  });

  app.whenReady().then(() => {
    protocol.handle('app', async (request) => {
      const file = resolveAppPath(APP_DIR, request.url);
      if (file === null) return new Response('Not found', { status: 404 });
      try {
        // Only regular files are served; a directory answers 404, not a listing.
        const info = await fs.stat(file);
        if (!info.isFile()) return new Response('Not found', { status: 404 });
        return await net.fetch(pathToFileURL(file).toString());
      } catch {
        return new Response('Not found', { status: 404 });
      }
    });

    // Grant only notifications; deny every other permission (R2.4).
    const allowPermission = (permission) => permission === 'notifications';
    session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
      callback(allowPermission(permission));
    });
    session.defaultSession.setPermissionCheckHandler((_webContents, permission) => allowPermission(permission));

    createWindow();
    startPolling();
  });
}
