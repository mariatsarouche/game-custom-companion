import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
// `--mode web` builds only the web demo. `--mode desktop` builds only the desktop page
// into desktop/app with relative paths. Any other mode builds both entries.
export default defineConfig(({ mode }) => {
  if (mode === 'desktop') {
    return {
      base: './',
      plugins: [react()],
      build: {
        outDir: 'desktop/app',
        emptyOutDir: true,
        rollupOptions: { input: { desktop: 'index.desktop.html' } },
      },
      test: { css: { include: [/\.css(?:\?|$)/] } },
    }
  }
  const input: Record<string, string> =
    mode === 'web'
      ? { web: 'index.web.html' }
      : { web: 'index.web.html', desktop: 'index.desktop.html' }
  return {
    plugins: [react()],
    build: { rollupOptions: { input } },
    test: { css: { include: [/\.css(?:\?|$)/] } },
  }
})
