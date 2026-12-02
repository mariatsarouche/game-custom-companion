import path from 'node:path';
import { describe, expect, it } from 'vitest';
import lib from './appPath.cjs';

const { resolveAppPath, APP_ORIGIN } = lib;

const ROOT = '/srv/desktop/app';
const inside = (...parts) => path.join(ROOT, ...parts);

describe('resolveAppPath', () => {
  it('has the app origin from the design', () => {
    expect(APP_ORIGIN).toBe('app://companion');
  });

  it('maps files inside the app folder', () => {
    expect(resolveAppPath(ROOT, 'app://companion/index.desktop.html')).toBe(inside('index.desktop.html'));
    expect(resolveAppPath(ROOT, 'app://companion/assets/desktop-abc.js')).toBe(inside('assets', 'desktop-abc.js'));
    expect(resolveAppPath(ROOT, 'app://companion/favicon.svg?x=1#y')).toBe(inside('favicon.svg'));
  });

  it('maps the root path to the desktop page', () => {
    expect(resolveAppPath(ROOT, 'app://companion/')).toBe(inside('index.desktop.html'));
    expect(resolveAppPath(ROOT, 'app://companion')).toBe(inside('index.desktop.html'));
  });

  it('decodes percent-encoded names', () => {
    expect(resolveAppPath(ROOT, 'app://companion/a%20b.svg')).toBe(inside('a b.svg'));
  });

  it('rejects paths that leave the app folder', () => {
    const bad = [
      'app://companion/../secret',
      'app://companion/../../etc/passwd',
      'app://companion/%2e%2e/secret',
      'app://companion/%2e%2e%2fsecret',
      'app://companion/assets/..%2f..%2fsecret',
      'app://companion/assets/%2e%2e/%2e%2e/secret',
      'app://companion/..%5csecret',
      'app://companion//etc/passwd',
      'app://companion/%2fetc%2fpasswd',
    ];
    for (const url of bad) {
      const result = resolveAppPath(ROOT, url);
      // Either rejected, or confined to the app folder.
      if (result !== null) {
        const rel = path.relative(ROOT, result);
        expect(rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel), url).toBe(false);
      }
    }
    expect(resolveAppPath(ROOT, 'app://companion/%2e%2e%2fsecret')).toBeNull();
    expect(resolveAppPath(ROOT, 'app://companion/assets/..%2f..%2fsecret')).toBeNull();
    // Encoded slashes survive URL parsing and resolve to the parent folder or to the app folder itself.
    expect(resolveAppPath(ROOT, 'app://companion/x%2f..%2f..')).toBeNull();
    expect(resolveAppPath(ROOT, 'app://companion/x%2f..')).toBeNull();
    expect(resolveAppPath(ROOT, 'app://companion/x%2f..%2f..%2f..')).toBeNull();
    expect(resolveAppPath(ROOT, 'app://companion/%2fetc%2fpasswd')).toBe(inside('etc', 'passwd'));
    expect(resolveAppPath(ROOT, 'app://companion/../../etc/passwd')).toBe(inside('etc', 'passwd'));
  });

  it('rejects another scheme or host', () => {
    expect(resolveAppPath(ROOT, 'file:///etc/passwd')).toBeNull();
    expect(resolveAppPath(ROOT, 'https://companion/index.desktop.html')).toBeNull();
    expect(resolveAppPath(ROOT, 'app://other/index.desktop.html')).toBeNull();
    expect(resolveAppPath(ROOT, 'app://companion.evil/index.desktop.html')).toBeNull();
    expect(resolveAppPath(ROOT, 'app://user@companion/index.desktop.html')).toBeNull();
    expect(resolveAppPath(ROOT, 'app://companion:8080/index.desktop.html')).toBeNull();
    expect(resolveAppPath(ROOT, 'app://:secret@companion/index.desktop.html')).toBeNull();
    expect(resolveAppPath(ROOT, 'app://user:secret@companion/index.desktop.html')).toBeNull();
  });

  it('rejects invalid input, bad encoding and NUL', () => {
    expect(resolveAppPath(ROOT, '')).toBeNull();
    expect(resolveAppPath(ROOT, 'not a url')).toBeNull();
    expect(resolveAppPath(ROOT, 'app://companion/%E0%A4%A')).toBeNull();
    expect(resolveAppPath(ROOT, 'app://companion/a%00b')).toBeNull();
  });

  it('does not treat a name that starts with two dots as an escape', () => {
    expect(resolveAppPath(ROOT, 'app://companion/..hidden')).toBe(inside('..hidden'));
  });

  it('does not match a sibling folder with the same prefix', () => {
    expect(resolveAppPath('/srv/desktop/app', 'app://companion/../app-secret/x')).toBe(inside('app-secret', 'x'));
  });
});
