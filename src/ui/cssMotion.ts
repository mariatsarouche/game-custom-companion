const HEADER = '@media\\s*\\(\\s*prefers-reduced-motion\\s*:\\s*no-preference\\s*\\)\\s*\\{';

/** Index just after the brace that closes the block opened before `from`, or -1 when it never closes. Braces inside comments are ignored. */
function blockEnd(css: string, from: number): number {
  let depth = 1;
  let i = from;
  while (i < css.length) {
    if (css.startsWith('/*', i)) {
      const close = css.indexOf('*/', i + 2);
      if (close < 0) return -1;
      i = close + 2;
      continue;
    }
    const ch = css[i];
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
    i += 1;
  }
  return -1;
}

/**
 * Removes every `@media (prefers-reduced-motion: no-preference) { ... }` block by brace matching.
 * The header may differ in case and spacing. A combined query is not matched. A block that never
 * closes is NOT stripped, so a scan over the result fails loudly.
 */
export function stripMotionBlock(css: string): string {
  const header = new RegExp(HEADER, 'gi');
  let out = '';
  let pos = 0;
  for (;;) {
    header.lastIndex = pos;
    const match = header.exec(css);
    if (match === null) break;
    const end = blockEnd(css, match.index + match[0].length);
    if (end < 0) break;
    out += css.slice(pos, match.index);
    pos = end;
  }
  return out + css.slice(pos);
}
