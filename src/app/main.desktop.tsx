// First import: turns off zod's eval probe before any schema exists, so the strict CSP reports nothing (see the module).
import '../adapters/desktop/zodJitless';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { createBrowserAudio } from '../adapters/web/browserAudio';
import type { KeyValueStore } from '../adapters/web/keyValueStore';
import type { AudioCtx } from '../adapters/web/webSoundPlayer';
import { createWebScheduler } from '../adapters/web/webScheduler';
import { App } from '../ui/App';
import { buildDesktopApp } from './buildDesktopApp';

// Desktop entry point. The page is the web page without the demo (see buildDesktopApp). The only
// Electron-specific input is window.desktopBridge, typed in src/adapters/desktop/bridge.d.ts.
async function main(): Promise<void> {
  const container = document.getElementById('root');
  if (container === null) return;
  const store: KeyValueStore = {
    getItem: (k) => localStorage.getItem(k),
    setItem: (k, v) => localStorage.setItem(k, v),
    removeItem: (k) => localStorage.removeItem(k),
  };
  const scheduler = createWebScheduler({
    setInterval: (fn, ms) => window.setInterval(fn, ms),
    clearInterval: (handle) => window.clearInterval(handle),
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
    clearTimeout: (handle) => window.clearTimeout(handle),
  });
  const { unlockAudio, ...app } = await buildDesktopApp({
    store,
    realNow: () => Date.now(),
    randomUUID: globalThis.crypto?.randomUUID?.bind(globalThis.crypto),
    scheduler,
    bridge: window.desktopBridge,
    notification: typeof Notification === 'undefined' ? undefined : Notification,
    hasFocus: () => document.hasFocus(),
    focusWindow: () => window.focus(),
    audio: createBrowserAudio({
      // Cast: the DOM onended receives an Event and the AudioCtx type does not declare it.
      AudioContext: window.AudioContext as unknown as new () => AudioCtx,
      fetch: window.fetch.bind(window),
    }),
  });
  // Sound is allowed only after a user gesture: unlock on the first click or key press (same as the web page).
  const unlock = (): void => {
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
    unlockAudio();
  };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
  createRoot(container).render(
    <StrictMode>
      <App {...app} />
    </StrictMode>,
  );
}

void main();
