import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
// `--mode web` builds only the web demo. Any other mode builds both entries.
export default defineConfig(({ mode }) => {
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
