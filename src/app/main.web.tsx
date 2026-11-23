import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import type { KeyValueStore } from '../adapters/web/keyValueStore';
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
  const app = await buildWebApp({
    store,
    realNow: () => Date.now(),
    randomUUID: globalThis.crypto?.randomUUID?.bind(globalThis.crypto),
    scheduler,
    reload: () => location.reload(),
  });
  createRoot(container).render(
    <StrictMode>
      <App {...app} />
    </StrictMode>,
  );
}

void main();
