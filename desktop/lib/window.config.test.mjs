import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Grep-style checks of the window, the handlers, the CSP and the scripts (R2, R8.1).
// The window itself cannot be opened in the cloud sessions; these tests read the files.
const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const main = read('../main.cjs');
const html = read('../../index.desktop.html');
const pkg = JSON.parse(read('../package.json'));

/** The webPreferences object literal of main.cjs. */
function webPreferences() {
  const match = main.match(/webPreferences:\s*\{([\s\S]*?)\n\s*\},/);
  return match === null ? '' : match[1];
}

describe('main.cjs: window options (R2.2, R2.6)', () => {
  const prefs = webPreferences();

  it('has a webPreferences block with a preload script', () => {
    expect(prefs).not.toBe('');
    expect(prefs).toMatch(/preload:\s*path\.join\(__dirname,\s*'preload\.cjs'\)/);
  });

  it('contextIsolation true, nodeIntegration false, sandbox true, backgroundThrottling false', () => {
    expect(prefs).toMatch(/contextIsolation:\s*true/);
    expect(prefs).toMatch(/nodeIntegration:\s*false/);
    expect(prefs).toMatch(/sandbox:\s*true/);
    expect(prefs).toMatch(/backgroundThrottling:\s*false/);
    expect(prefs).toMatch(/autoplayPolicy:\s*'no-user-gesture-required'/);
  });

  it('no weakening option anywhere in main.cjs', () => {
    expect(main).not.toMatch(/contextIsolation:\s*false/);
    expect(main).not.toMatch(/nodeIntegration:\s*true/);
    expect(main).not.toMatch(/sandbox:\s*false/);
    expect(main).not.toMatch(/nodeIntegrationInWorker|nodeIntegrationInSubFrames|enableRemoteModule/);
    expect(main).not.toMatch(/webSecurity:\s*false|allowRunningInsecureContent|experimentalFeatures/);
    expect(main).not.toMatch(/no-sandbox/);
  });

  it('is one 1280 by 800 window that loads the app scheme page, with no remote URL', () => {
    expect(main).toMatch(/width:\s*1280/);
    expect(main).toMatch(/height:\s*800/);
    expect(main.match(/new BrowserWindow\(/g)?.length).toBe(1);
    expect(main).toMatch(/START_URL\s*=\s*`\$\{APP_ORIGIN\}\/index\.desktop\.html`/);
    expect(main).toMatch(/loadURL\(START_URL\)/);
    expect(main).not.toMatch(/['"`]https?:\/\//);
    expect(main.match(/loadURL\(/g)?.length).toBe(1);
    expect(main).not.toMatch(/loadFile\(/);
  });
});

describe('main.cjs: custom protocol (design, R2.1)', () => {
  it('registers a privileged standard, secure scheme app with fetch support before ready', () => {
    expect(main).toMatch(/registerSchemesAsPrivileged\(\[\s*\{\s*scheme:\s*'app',\s*privileges:\s*\{\s*standard:\s*true,\s*secure:\s*true,\s*supportFetchAPI:\s*true\s*\}/);
    expect(main.indexOf('registerSchemesAsPrivileged')).toBeLessThan(main.indexOf('whenReady'));
  });

  it('handles app: from desktop/app, answers 404 for paths outside, and uses net.fetch', () => {
    expect(main).toMatch(/APP_DIR\s*=\s*path\.join\(__dirname,\s*'app'\)/);
    expect(main).toMatch(/protocol\.handle\('app'/);
    expect(main).toMatch(/resolveAppPath\(APP_DIR,\s*request\.url\)/);
    expect(main).toMatch(/if \(file === null\) return new Response\('Not found',\s*\{\s*status:\s*404\s*\}\)/);
    expect(main).toMatch(/net\.fetch\(pathToFileURL\(file\)/);
    expect(main).toMatch(/fs\.stat\(file\)/);
    expect(main).toMatch(/if \(!info\.isFile\(\)\) return new Response\('Not found',\s*\{\s*status:\s*404\s*\}\)/);
  });
});

describe('main.cjs: navigation, windows, permissions (R2.3, R2.4)', () => {
  it('handles will-navigate (open web links, block the rest), will-redirect and will-frame-navigate (block)', () => {
    expect(main).toMatch(
      /on\('will-navigate',\s*\(event,\s*legacyUrl\)\s*=>\s*\{\s*const target = navigationTarget\(event,\s*legacyUrl\);\s*if \(isAppUrl\(target\)\) return;\s*event\.preventDefault\(\);\s*if \(isWebUrl\(target\)\) shell\.openExternal\(target\)\.catch\(\(\) => \{\}\);/,
    );
    expect(main).toMatch(/blockForeignNavigation\s*=\s*\(event,\s*legacyUrl\)\s*=>\s*\{\s*if \(!isAppUrl\(navigationTarget\(event,\s*legacyUrl\)\)\) event\.preventDefault\(\)/);
    expect(main).toContain("webContents.on('will-redirect', blockForeignNavigation)");
    expect(main).toMatch(/on\('will-frame-navigate',\s*\(event,\s*legacyUrl\)\s*=>\s*\{\s*if \(event\.isMainFrame === true\) return;\s*blockForeignNavigation\(event,\s*legacyUrl\)/);
    expect(main).toMatch(/navigationTarget\s*=\s*\(event,\s*legacyUrl\)\s*=>\s*event\.url \?\? legacyUrl/);
  });

  it('denies every new window and opens only http and https links externally', () => {
    expect(main).toMatch(/setWindowOpenHandler\(/);
    expect(main).toMatch(/return \{ action: 'deny' \}/);
    expect(main).not.toMatch(/action:\s*'allow'/);
    expect(main).toMatch(/isWebUrl\(url\)\)\s*shell\.openExternal\(url\)\.catch\(\(\) => \{\}\)/);
    expect(main).toMatch(/\/\^https\?:\\\/\\\/\/i\.test\(url\)/);
  });

  it('grants only the notifications permission, for both the request and the check handler', () => {
    expect(main).toMatch(/allowPermission\s*=\s*\(permission\)\s*=>\s*permission === 'notifications'/);
    expect(main).toMatch(/setPermissionRequestHandler\([^)]*\)\s*=>\s*\{\s*callback\(allowPermission\(permission\)\)/);
    expect(main).toMatch(/setPermissionCheckHandler\([^)]*\)\s*=>\s*allowPermission\(permission\)/);
    expect(main).not.toMatch(/callback\(true\)/);
  });
});

describe('main.cjs: close, quit, single instance (R2.7)', () => {
  it('close is intercepted and hides the window unless the app is quitting', () => {
    expect(main).toMatch(/on\('close',\s*\(event\)\s*=>\s*\{\s*if \(!quitting\)\s*\{\s*event\.preventDefault\(\);\s*mainWindow\.hide\(\);/);
  });

  it('before-quit sets the quitting flag; the default menu is kept (Quit and Ctrl+Q)', () => {
    expect(main).toMatch(/on\('before-quit',\s*\(\)\s*=>\s*\{\s*quitting = true;/);
    expect(main).not.toMatch(/setApplicationMenu|Menu\.|autoHideMenuBar/);
  });

  it('uses the single instance lock and shows the window on a second launch', () => {
    expect(main).toMatch(/requestSingleInstanceLock\(\)/);
    expect(main).toMatch(/on\('second-instance',\s*showWindow\)/);
    expect(main).toMatch(/mainWindow\.show\(\);\s*mainWindow\.focus\(\)/);
  });
});

describe('main.cjs: polling and the processes channel (R4.1, R3.2)', () => {
  it('polls every 5 seconds with the real source', () => {
    expect(main).toMatch(/POLL_INTERVAL_MS\s*=\s*5000/);
    expect(main).toMatch(/setInterval\(poll,\s*POLL_INTERVAL_MS\)/);
    expect(main).toMatch(/require\('\.\/lib\/source\.cjs'\)/);
    expect(main).toMatch(/source\.read\(\)/);
  });

  it('sends only on the channel processes, and listens only for the subscribe and show messages', () => {
    expect(main).toMatch(/CHANNEL_PROCESSES\s*=\s*'processes'/);
    expect(main).toMatch(/CHANNEL_SUBSCRIBE\s*=\s*'processes:subscribe'/);
    expect(main.match(/\.send\(/g)?.length).toBe(1);
    expect(main).toMatch(/webContents\.send\(CHANNEL_PROCESSES,\s*toMessage\(names\)\)/);
    expect(main.match(/ipcMain\.(on|once|handle)\(/g)).toEqual(['ipcMain.on(', 'ipcMain.on(']);
    expect(main).toMatch(/ipcMain\.on\(CHANNEL_SUBSCRIBE/);
    expect(main).toMatch(/CHANNEL_SHOW\s*=\s*'window:show'/);
    expect(main).toMatch(/ipcMain\.on\(CHANNEL_SHOW,\s*\(event,\s*\.\.\.args\)\s*=>\s*\{[^}]*if \(!isAppUrl\(frameUrl\)\) return;\s*if \(args\.length !== 0\) return;\s*showWindow\(\);/);
  });

  it('answers a subscription only for a frame of the app origin, with the latest list', () => {
    expect(main).toMatch(/if \(!isAppUrl\(frameUrl\)\) return;/);
    // Both handlers (subscribe and show) check the sender frame and fail closed on a missing frame.
    expect(main.match(/const frameUrl = event\.senderFrame \? event\.senderFrame\.url : '';\n\s*if \(!isAppUrl\(frameUrl\)\) return;/g)?.length).toBe(2);
    expect(main).toMatch(/if \(latestNames !== null\) sendProcesses\(event\.sender,\s*latestNames\)/);
  });

  it('keeps the message inside the bridge limits', () => {
    expect(main).toMatch(/names\.filter\(\(n\) => typeof n === 'string' && n\.length <= MAX_NAME_LENGTH\)\.slice\(0,\s*MAX_NAMES\)/);
  });
});

describe('index.desktop.html: content security policy (R2.5)', () => {
  const csp = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]*)"/)?.[1] ?? '';
  const directive = (name) => csp.split(';').map((d) => d.trim()).find((d) => d.startsWith(name + ' '));

  it('has a CSP meta tag', () => {
    expect(csp).not.toBe('');
  });

  it('matches the design, directive by directive', () => {
    expect(directive('default-src')).toBe("default-src 'self'");
    expect(directive('script-src')).toBe("script-src 'self'");
    expect(directive('style-src')).toBe("style-src 'self' 'unsafe-inline'");
    expect(directive('img-src')).toBe("img-src 'self' data:");
    expect(directive('media-src')).toBe("media-src 'self' data: blob:");
    expect(directive('connect-src')).toBe("connect-src 'self' data: blob:");
    expect(directive('base-uri')).toBe("base-uri 'none'");
    expect(directive('form-action')).toBe("form-action 'none'");
    expect(directive('object-src')).toBe("object-src 'none'");
    expect(csp.split(';').length).toBe(9);
  });

  it('allows no unsafe-eval, no remote host and no inline script', () => {
    expect(csp).not.toMatch(/unsafe-eval|https?:|\*/);
    expect(directive('script-src')).not.toMatch(/unsafe-inline/);
  });
});

describe('desktop/package.json: scripts (R8.1)', () => {
  it('has build:page, start, dev and dist, and main is main.cjs', () => {
    expect(pkg.main).toBe('main.cjs');
    expect(pkg.scripts['build:page']).toBe('cd .. && vite build --mode desktop');
    expect(pkg.scripts.start).toBe('electron .');
    expect(pkg.scripts.dev).toBe('electron . --no-sandbox');
    expect(pkg.scripts.dist).toMatch(/^electron-builder /);
  });

  it('only the dev script passes --no-sandbox', () => {
    for (const [name, command] of Object.entries(pkg.scripts)) {
      expect(command.includes('--no-sandbox'), name).toBe(name === 'dev');
    }
  });
});
