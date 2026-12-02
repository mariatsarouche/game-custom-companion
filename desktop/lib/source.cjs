'use strict';

const { parseProcesses, parseFake } = require('./parseProcesses.cjs');

const MAX_CONCURRENT_READS = 64;
const FAKE_ENV = 'COMPANION_FAKE_PROCESSES';

/** A limiter: runs at most `max` async functions at the same time. */
function createLimiter(max) {
  let active = 0;
  const waiting = [];
  const next = () => {
    if (active >= max || waiting.length === 0) return;
    active++;
    const { fn, resolve, reject } = waiting.shift();
    Promise.resolve()
      .then(fn)
      .then(resolve, reject)
      .finally(() => {
        active--;
        next();
      });
  };
  return (fn) =>
    new Promise((resolve, reject) => {
      waiting.push({ fn, resolve, reject });
      next();
    });
}

/**
 * The process source (R4.1, R4.2, R4.4). All file access goes through `fs`
 * ({ readFile(path), readdir(path) }, both promise-based) so tests need no real /proc.
 * read() resolves to an array of process names. It never rejects.
 */
function createSource({ env = process.env, fs, procDir = '/proc', maxConcurrent = MAX_CONCURRENT_READS } = {}) {
  const io = fs ?? require('node:fs/promises');
  const limit = createLimiter(maxConcurrent);

  async function readFake(path) {
    try {
      return parseFake(await io.readFile(path, 'utf8'));
    } catch {
      return [];
    }
  }

  // One file read, limited. A process can vanish while we read: any error gives null.
  const readOrNull = (path) =>
    limit(async () => {
      try {
        const text = await io.readFile(path, 'utf8');
        return typeof text === 'string' ? text : null;
      } catch {
        return null;
      }
    });

  async function readProc() {
    let entries;
    try {
      entries = await io.readdir(procDir);
    } catch {
      return [];
    }
    const pids = entries.filter((name) => /^\d+$/.test(name));
    const results = await Promise.all(
      pids.map(async (pid) => {
        const [comm, cmdline] = await Promise.all([
          readOrNull(`${procDir}/${pid}/comm`),
          readOrNull(`${procDir}/${pid}/cmdline`),
        ]);
        if (comm === null && cmdline === null) return null;
        return { comm: comm ?? '', cmdline: cmdline ?? '' };
      }),
    );
    return parseProcesses(results.filter((r) => r !== null));
  }

  return {
    async read() {
      const fake = env[FAKE_ENV];
      if (typeof fake === 'string' && fake !== '') return readFake(fake);
      return readProc();
    },
  };
}

module.exports = { createSource, createLimiter, MAX_CONCURRENT_READS, FAKE_ENV };
