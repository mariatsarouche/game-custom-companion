import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'desktop/app', 'desktop/release']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  // Core-purity: src/core is pure. No real time, no randomness, no DOM/Node/Electron.
  // Time and randomness must be injected via the Clock and Rng interfaces.
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
          message: 'Do not call Date.now() in src/core. Inject time via the Clock interface.',
        },
        {
          selector: "NewExpression[callee.name='Date']",
          message: 'Do not use new Date() in src/core. Inject time via the Clock interface.',
        },
        {
          selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']",
          message: 'Do not call Math.random() in src/core. Inject randomness via the seedable Rng interface.',
        },
      ],
    },
  },
  // Core-purity, imports: src/core may import only other src/core files (relative,
  // same folder) plus vitest, fast-check and zod. Nothing that leaves src/core,
  // no ports/adapters, no UI/Electron, no Node built-ins.
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react', message: 'src/core must stay pure: no React.' },
            { name: 'react-dom', message: 'src/core must stay pure: no React DOM.' },
            { name: 'electron', message: 'src/core must stay pure: no Electron.' },
          ],
          patterns: [
            { group: ['../*', '../**'], message: 'src/core may only import files inside src/core.' },
            { group: ['**/ports', '**/ports/**', '**/adapters', '**/adapters/**'], message: 'src/core must not import ports or adapters.' },
            { group: ['react/*', 'react-dom/*', 'electron/*'], message: 'src/core must stay pure: no UI or Electron.' },
            { group: ['node:*'], message: 'src/core must stay pure: no Node modules.' },
          ],
        },
      ],
    },
  },
  // SystemClock and the Rng implementation are the sanctioned adapters that are
  // allowed to read real time / seed randomness. Exempt them from core-purity.
  {
    files: ['src/core/clock.ts', 'src/core/rng.ts'],
    rules: {
      'no-restricted-syntax': 'off',
    },
  },  
  // Layering: src/ui and src/ports never import adapters. Only src/app/* chooses adapters.
  {
    files: ['src/ui/**/*.{ts,tsx}', 'src/ports/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/adapters', '**/adapters/**'], message: 'src/ui and src/ports must not import adapters. Only src/app/* does.' },
          ],
        },
      ],
    },
  },
])
