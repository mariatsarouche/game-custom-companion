import { describe, expect, it } from 'vitest';
import { stripMotionBlock } from './cssMotion';

const HEADER = '@media (prefers-reduced-motion: no-preference)';

describe('stripMotionBlock', () => {
  it('stripMotionBlock removes the no-preference block by brace matching and keeps the css around it', () => {
    const css = `.before { color: red; }\n${HEADER} {\n  @keyframes x { from { a: 1 } to { a: 2 } }\n  .m { animation: x 1s; }\n}\n.after { color: blue; }\n`;
    expect(stripMotionBlock(css)).toBe('.before { color: red; }\n\n.after { color: blue; }\n');
  });

  it('stripMotionBlock leaves other media blocks and css without the block unchanged', () => {
    const cases: Record<string, string> = {
      'min-width block': '@media (min-width: 900px) { .a { b: c } }\n',
      'reduce block': '@media (prefers-reduced-motion: reduce) { .a { animation: none } }\n',
      'no block': '.a { b: c }\n',
      'combined query': `${HEADER} and (min-width: 900px) { .a { animation: x } }\n`,
      'unterminated block': `.a { b: c }\n${HEADER} { .m { animation: x 1s; }\n`,
      'unterminated comment in block': `${HEADER} { /* never closed } \n`,
      empty: '',
    };
    for (const [label, css] of Object.entries(cases)) {
      expect(stripMotionBlock(css), label).toBe(css);
    }
  });

  it('stripMotionBlock handles several blocks, header spacing and case, and braces in comments', () => {
    const css =
      `.a { x: 1 }\n${HEADER} { .m { animation: one } }\n.b { x: 2 }\n` +
      `@MEDIA  (  Prefers-Reduced-Motion :no-preference )  { /* } */ .n { transition: all } /* { */ }\n.c { x: 3 }\n`;
    expect(stripMotionBlock(css)).toBe('.a { x: 1 }\n\n.b { x: 2 }\n\n.c { x: 3 }\n');
  });
});
