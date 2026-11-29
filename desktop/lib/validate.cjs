'use strict';

// Validation of the one message the main process sends to the page (R3.3).

const MAX_NAMES = 2000;
const MAX_NAME_LENGTH = 256;

/**
 * Returns a copy of `value` when it is an array of at most 2000 strings, each at most
 * 256 characters. Returns null for anything else (the caller drops the message).
 */
function validateProcessNames(value) {
  if (!Array.isArray(value)) return null;
  if (value.length > MAX_NAMES) return null;
  for (const item of value) {
    if (typeof item !== 'string') return null;
    if (item.length > MAX_NAME_LENGTH) return null;
  }
  return value.slice();
}

module.exports = { validateProcessNames, MAX_NAMES, MAX_NAME_LENGTH };
