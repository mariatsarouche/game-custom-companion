import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The electron-builder config of Task 5 (R9.1) in desktop/package.json. The packaging itself is checked
// by the manual steps E and F; these tests pin what goes into the package and how it is named.
const read = (rel) => readFileSync(new URL(rel, import.meta.url));
const pkg = JSON.parse(read('../package.json').toString('utf8'));
const build = pkg.build;

describe('desktop/package.json: electron-builder config (R9.1)', () => {
  it('the desktop package is version 1.0.0, so the .deb is costume-companion-desktop_1.0.0_amd64.deb', () => {
    expect(pkg.version).toBe('1.0.0');
    expect(pkg.name).toBe('costume-companion-desktop');
    expect(`${pkg.name}_${pkg.version}_amd64.deb`).toBe('costume-companion-desktop_1.0.0_amd64.deb');
  });

  it('the lock file carries the same name and version', () => {
    const lock = JSON.parse(read('../package-lock.json').toString('utf8'));
    expect(lock.version).toBe(pkg.version);
    expect(lock.packages[''].version).toBe(pkg.version);
    expect(lock.packages[''].name).toBe(pkg.name);
  });

  it('names the app and its files', () => {
    expect(build.productName).toBe('Costume Companion');
    expect(build.executableName).toBe('costume-companion');
    expect(build.appId).toBe('dev.costumecompanion.desktop');
    expect(pkg.desktopName).toBe('costume-companion.desktop');
    expect(build.linux.syncDesktopName).toBe(true);
    expect(pkg.license).toBe('MIT');
  });

  it('builds a .deb for Linux into release/, from the resources in build/', () => {
    expect(build.linux.target).toEqual(['deb']);
    expect(build.directories).toEqual({ output: 'release', buildResources: 'build' });
    expect(pkg.scripts.dist).toBe('electron-builder --linux deb');
    expect(build.linux.category).toBe('Utility');
    expect(typeof build.linux.maintainer).toBe('string');
    expect(build.linux.maintainer.length).toBeGreaterThan(0);
  });

  it('packages only the app: main, preload, the lib modules without their tests, the built page, package.json', () => {
    expect(build.files).toEqual(['main.cjs', 'preload.cjs', 'lib/**/*.cjs', 'app/**/*', 'package.json']);
    for (const pattern of build.files) {
      expect(pattern, pattern).not.toMatch(/\.mjs|^\*\*\/\*$|^\*\*$|node_modules|^build\/|release/);
    }
  });

  it('keeps the default asar packaging and adds no runtime dependency', () => {
    expect(build.asar).toBeUndefined();
    expect(pkg.dependencies).toBeUndefined();
    expect(Object.keys(pkg.devDependencies).sort()).toEqual(['electron', 'electron-builder']);
  });

  it('uses the 512 x 512 ghost PNG as the Linux icon', () => {
    expect(build.linux.icon).toBe('build/icon.png');
    const bytes = read('../build/icon.png');
    expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(bytes.readUInt32BE(16)).toBe(512);
    expect(bytes.readUInt32BE(20)).toBe(512);
  });
});
