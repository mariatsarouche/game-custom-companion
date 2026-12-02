import { describe, expect, it } from 'vitest';
import src from './source.cjs';

const { createSource, createLimiter, MAX_CONCURRENT_READS, FAKE_ENV } = src;

/** A fake fs over a plain object: path -> string, or an Error to throw. */
function fakeFs(files, dirs = {}) {
  return {
    async readFile(path) {
      const v = files[path];
      if (v === undefined) throw Object.assign(new Error('ENOENT ' + path), { code: 'ENOENT' });
      if (v instanceof Error) throw v;
      return typeof v === 'function' ? v() : v;
    },
    async readdir(path) {
      const v = dirs[path];
      if (v === undefined) throw Object.assign(new Error('ENOENT ' + path), { code: 'ENOENT' });
      return v;
    },
  };
}

describe('source: fake file', () => {
  const env = { [FAKE_ENV]: '/fake.txt' };

  it('reads names from the file named by COMPANION_FAKE_PROCESSES', async () => {
    const source = createSource({ env, fs: fakeFs({ '/fake.txt': 'a.exe\n# c\n\n b \n' }) });
    expect(await source.read()).toEqual(['a.exe', 'b']);
  });

  it('a missing file means an empty list', async () => {
    const source = createSource({ env, fs: fakeFs({}) });
    expect(await source.read()).toEqual([]);
  });

  it('an unreadable file means an empty list', async () => {
    const source = createSource({ env, fs: fakeFs({ '/fake.txt': new Error('EACCES') }) });
    expect(await source.read()).toEqual([]);
  });

  it('an empty file means an empty list', async () => {
    const source = createSource({ env, fs: fakeFs({ '/fake.txt': '' }) });
    expect(await source.read()).toEqual([]);
  });

  it('re-reads the file on every call (changing contents)', async () => {
    let text = 'one\n';
    const source = createSource({ env, fs: fakeFs({ '/fake.txt': () => text }) });
    expect(await source.read()).toEqual(['one']);
    text = 'one\ntwo\n';
    expect(await source.read()).toEqual(['one', 'two']);
    text = '';
    expect(await source.read()).toEqual([]);
  });

  it('does not touch /proc when the fake variable is set', async () => {
    const source = createSource({ env, fs: fakeFs({ '/fake.txt': 'x\n' }, { '/proc': ['1'] }) });
    expect(await source.read()).toEqual(['x']);
  });

  it('an empty variable falls back to /proc', async () => {
    const fs = fakeFs({ '/proc/1/comm': 'bash\n', '/proc/1/cmdline': '/bin/bash\0' }, { '/proc': ['1'] });
    const source = createSource({ env: { [FAKE_ENV]: '' }, fs });
    expect(await source.read()).toEqual(['bash']);
  });
});

describe('source: /proc', () => {
  it('reads comm and cmdline of every numeric folder and ignores other entries', async () => {
    const fs = fakeFs(
      {
        '/proc/1/comm': 'init\n',
        '/proc/1/cmdline': '/sbin/init\0splash\0',
        '/proc/42/comm': 'wine64-preload\n',
        '/proc/42/cmdline': 'wine\0C:\\Games\\Foo.exe\0',
        '/proc/self/comm': 'NOPE\n',
        '/proc/cpuinfo': 'NOPE',
      },
      { '/proc': ['1', '42', 'self', 'cpuinfo', 'sys', '7x'] },
    );
    const names = await createSource({ env: {}, fs }).read();
    expect(names).toEqual(['init', 'wine64-preload', 'wine', 'Foo.exe']);
  });

  it('reads only folders whose whole name is digits, even when other names have comm and cmdline files', async () => {
    const fs = fakeFs(
      {
        '/proc/42/comm': 'real\n',
        '/proc/7x/comm': 'tail-letter\n',
        '/proc/7x/cmdline': '/bin/tail-letter\0',
        '/proc/x7/comm': 'head-letter\n',
        '/proc/x7/cmdline': '/bin/head-letter\0',
        '/proc/a1b/comm': 'middle-digit\n',
        '/proc/1.5/comm': 'dot\n',
        '/proc/-1/comm': 'minus\n',
        '/proc/ 3/comm': 'space\n',
        '/proc/self/comm': 'self\n',
        '/proc//comm': 'empty-name\n',
      },
      { '/proc': ['7x', 'x7', 'a1b', '1.5', '-1', ' 3', 'self', '', '42'] },
    );
    expect(await createSource({ env: {}, fs }).read()).toEqual(['real']);
  });

  it('skips a process that vanished (both files fail)', async () => {
    const fs = fakeFs({ '/proc/1/comm': 'a\n', '/proc/1/cmdline': '' }, { '/proc': ['1', '2'] });
    expect(await createSource({ env: {}, fs }).read()).toEqual(['a']);
  });

  it('keeps a process when only one of its files vanished', async () => {
    const fs = fakeFs(
      { '/proc/1/comm': 'onlycomm\n', '/proc/2/cmdline': '/bin/onlycmd\0' },
      { '/proc': ['1', '2'] },
    );
    expect(await createSource({ env: {}, fs }).read()).toEqual(['onlycomm', 'onlycmd']);
  });

  it('a process whose read throws any error is skipped, not fatal', async () => {
    const fs = fakeFs(
      { '/proc/1/comm': 'a\n', '/proc/2/comm': new Error('ESRCH'), '/proc/2/cmdline': new Error('EIO') },
      { '/proc': ['1', '2'] },
    );
    expect(await createSource({ env: {}, fs }).read()).toEqual(['a']);
  });

  it('an unreadable /proc gives an empty list', async () => {
    expect(await createSource({ env: {}, fs: fakeFs({}, {}) }).read()).toEqual([]);
  });

  it('reflects changes between calls (a process vanishes, another appears)', async () => {
    const files = { '/proc/1/comm': 'a\n', '/proc/2/comm': 'b\n' };
    let dir = ['1', '2'];
    const fs = fakeFs(files, {});
    fs.readdir = async () => dir;
    const source = createSource({ env: {}, fs });
    expect(await source.read()).toEqual(['a', 'b']);
    delete files['/proc/1/comm'];
    files['/proc/3/comm'] = 'c\n';
    dir = ['1', '2', '3'];
    expect(await source.read()).toEqual(['b', 'c']);
  });

  it('uses the procDir option', async () => {
    const fs = fakeFs({ '/x/9/comm': 'z\n' }, { '/x': ['9'] });
    expect(await createSource({ env: {}, fs, procDir: '/x' }).read()).toEqual(['z']);
  });

  it('never has more than 64 reads in flight, and does use many in parallel', async () => {
    expect(MAX_CONCURRENT_READS).toBe(64);
    const pids = Array.from({ length: 300 }, (_, i) => String(i + 1));
    let inFlight = 0;
    let peak = 0;
    const fs = {
      async readdir() {
        return pids;
      },
      async readFile(path) {
        inFlight++;
        peak = Math.max(peak, inFlight);
        await new Promise((r) => setTimeout(r, 1));
        inFlight--;
        return path.endsWith('/comm') ? 'p' + path.split('/')[2] + '\n' : '';
      },
    };
    const names = await createSource({ env: {}, fs }).read();
    expect(names.length).toBe(300);
    expect(peak).toBeLessThanOrEqual(64);
    expect(peak).toBeGreaterThan(32);
  });

  it('honours a smaller maxConcurrent option', async () => {
    let inFlight = 0;
    let peak = 0;
    const fs = {
      async readdir() {
        return ['1', '2', '3', '4', '5', '6'];
      },
      async readFile() {
        inFlight++;
        peak = Math.max(peak, inFlight);
        await new Promise((r) => setTimeout(r, 1));
        inFlight--;
        return 'x';
      },
    };
    await createSource({ env: {}, fs, maxConcurrent: 3 }).read();
    expect(peak).toBe(3);
  });
});

describe('createLimiter', () => {
  it('runs everything, in order of arrival, and passes results and errors through', async () => {
    const limit = createLimiter(2);
    const order = [];
    const results = await Promise.all([1, 2, 3, 4].map((n) => limit(async () => (order.push(n), n * 2))));
    expect(results).toEqual([2, 4, 6, 8]);
    expect(order).toEqual([1, 2, 3, 4]);
    await expect(limit(async () => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    expect(await limit(async () => 'still works')).toBe('still works');
  });
});
