'use strict';

const path = require('node:path');

const APP_ORIGIN = 'app://companion';

/**
 * Maps an app://companion/<path> URL to a file path inside appDir.
 * Returns null for any other scheme or host, for an undecodable or NUL-containing
 * path, and for any path that resolves outside appDir (the caller answers 404).
 */
function resolveAppPath(appDir, urlString) {
  let url;
  try {
    url = new URL(urlString);
  } catch {
    return null;
  }
  if (url.protocol !== 'app:' || url.host !== 'companion') return null;
  // url.host includes a port, so the host check above already rejects one.
  if (url.username !== '' || url.password !== '') return null;
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return null;
  }
  if (pathname.includes('\0')) return null;
  if (pathname === '' || pathname === '/') pathname = '/index.desktop.html';
  const root = path.resolve(appDir);
  const target = path.resolve(root, '.' + pathname);
  const rel = path.relative(root, target);
  if (rel === '' || rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) return null;
  return target;
}

module.exports = { resolveAppPath, APP_ORIGIN };
