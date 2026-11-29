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

  // Block navigation away from the app, in any frame and through redirects, and deny
  // every new window (R2.3). The target is event.url; the positional url argument of
  // will-navigate is deprecated and only a fallback. A missing target is not an app URL,
  // so the navigation is blocked.
  const blockForeignNavigation = (event, legacyUrl) => {
    const target = event.url ?? legacyUrl;
    if (!isAppUrl(target)) event.preventDefault();
  };
  mainWindow.webContents.on('will-navigate', blockForeignNavigation);
  mainWindow.webContents.on('will-redirect', blockForeignNavigation);
  mainWindow.webContents.on('will-frame-navigate', blockForeignNavigation);
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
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
