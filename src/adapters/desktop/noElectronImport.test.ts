import { describe, expect, it } from 'vitest';

// R1.2: nothing under src/ imports electron. The page talks to the main process only
// through window.desktopBridge. This guard reads every source file under src/.
const sources = import.meta.glob<string>(['../../**/*.ts', '../../**/*.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

// A module specifier "electron" or "electron/<sub>" after from, import or require.
const ELECTRON_IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"`]electron(?:\/[^'"`]*)?['"`]/;

const SELF = 'noElectronImport.test.ts';

function importsElectron(source: string): boolean {
  return ELECTRON_IMPORT.test(source);
}

describe('no electron import under src/', () => {
  it('no source file imports electron', () => {
    const entries = Object.entries(sources).filter(([path]) => !path.endsWith(SELF));
    expect(entries.length, 'files scanned').toBeGreaterThanOrEqual(100);
    expect(entries.some(([path]) => path.endsWith('/core/types.ts')), 'src/core is scanned').toBe(true);
    expect(entries.some(([path]) => path.endsWith('/app/main.desktop.tsx')), 'main.desktop.tsx is scanned').toBe(true);
    for (const [path, source] of entries) {
      expect(importsElectron(source), path).toBe(false);
    }
  });

  it('the detector flags the import forms and ignores other text', () => {
    const bad = [
      "import { app } from 'electron'",
      'import { app } from "electron"',
      "import electron from 'electron/main'",
      "import 'electron'",
      "const e = require('electron')",
      "const e = await import('electron')",
      "export { app } from 'electron'",
    ];
    for (const code of bad) expect(importsElectron(code), code).toBe(true);
    const good = [
      '// Electron is mentioned in a comment',
      "import { x } from './electronHelper'",
      "import { x } from 'electron-store'",
      "const s = 'electron'",
      'window.desktopBridge',
    ];
    for (const code of good) expect(importsElectron(code), code).toBe(false);
  });
});
