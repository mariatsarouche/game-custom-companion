'use strict';

// Pure parsing of process information into a list of names (R4.3, R4.4, R4.5).

/** Last path segment, splitting on / and \ . */
function baseName(path) {
  const parts = String(path).split(/[\\/]/);
  return parts[parts.length - 1].trim();
}

/**
 * Names from /proc entries. Each entry is { comm, cmdline } (the raw file contents).
 * Per process: the trimmed comm, the base name of the first cmdline argument, and the
 * base name of every cmdline argument that ends in .exe (any case).
 * Returns a deduplicated array, in first-seen order, without empty strings.
 */
function parseProcesses(entries) {
  const seen = new Set();
  const names = [];
  const add = (name) => {
    if (name === '' || seen.has(name)) return;
    seen.add(name);
    names.push(name);
  };
  if (!Array.isArray(entries)) return names;
  for (const entry of entries) {
    if (entry === null || typeof entry !== 'object') continue;
    const comm = typeof entry.comm === 'string' ? entry.comm.trim() : '';
    const cmdline = typeof entry.cmdline === 'string' ? entry.cmdline : '';
    add(comm);
    const args = cmdline.split('\0').filter((arg) => arg !== '');
    if (args.length > 0) add(baseName(args[0]));
    for (const arg of args) {
      if (arg.toLowerCase().endsWith('.exe')) add(baseName(arg));
    }
  }
  return names;
}

/** Names from the fake file text: one per line, trimmed, blank and # lines dropped. */
function parseFake(text) {
  const seen = new Set();
  const names = [];
  if (typeof text !== 'string') return names;
  for (const line of text.split(/\r?\n/)) {
    const name = line.trim();
    if (name === '' || name.startsWith('#') || seen.has(name)) continue;
    seen.add(name);
    names.push(name);
  }
  return names;
}

module.exports = { baseName, parseProcesses, parseFake };
