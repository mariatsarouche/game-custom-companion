'use strict';

// Preload bridge. It runs sandboxed, so the only module it can require is 'electron'
// (decision D9): the validation below is a copy of desktop/lib/validate.cjs, and
// desktop/lib/preload.test.mjs fails if the two function texts differ.

const { contextBridge, ipcRenderer } = require('electron');

const MAX_NAMES = 2000;
const MAX_NAME_LENGTH = 256;

function validateProcessNames(value) {
  if (!Array.isArray(value)) return null;
  if (value.length > MAX_NAMES) return null;
  for (const item of value) {
    if (typeof item !== 'string') return null;
    if (item.length > MAX_NAME_LENGTH) return null;
  }
  return value.slice();
}

// The first function of the bridge. The callback receives only arrays of strings.
function subscribeProcesses(callback) {
  if (typeof callback !== 'function') return () => {};
  const listener = (_event, payload) => {
    const names = validateProcessNames(payload);
    if (names !== null) callback(names);
  };
  ipcRenderer.on('processes', listener);
  ipcRenderer.send('processes:subscribe');
  return () => {
    ipcRenderer.removeListener('processes', listener);
  };
}

// The second function (the design's pre-approved fallback, D22): ask the main process to show and focus the
// window, for a click on an OS notification. It sends an empty message; anything the page passes is ignored.
function showWindow() {
  ipcRenderer.send('window:show');
}

contextBridge.exposeInMainWorld('desktopBridge', { subscribeProcesses, showWindow });
