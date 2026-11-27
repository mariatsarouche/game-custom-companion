import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { createBrowserAudio } from '../adapters/web/browserAudio';
import type { KeyValueStore } from '../adapters/web/keyValueStore';
import type { AudioCtx } from '../adapters/web/webSoundPlayer';
import { createWebScheduler } from '../adapters/web/webScheduler';
import { App } from '../ui/App';
import { buildWebApp } from './buildWebApp';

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
  const { unlockAudio, ...app } = await buildWebApp({
    store,
    realNow: () => Date.now(),
    randomUUID: globalThis.crypto?.randomUUID?.bind(globalThis.crypto),
    scheduler,
    reload: () => location.reload(),
    seedDemoGame: true,
    audio: createBrowserAudio({
      // Cast: the DOM onended receives an Event and the AudioCtx type does not declare it.
      AudioContext: window.AudioContext as unknown as new () => AudioCtx,
      fetch: window.fetch.bind(window),
    }),
  });
  // Browsers allow sound only after a user gesture: unlock on the first click or key press.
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
