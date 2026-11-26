import { describe, expect, it } from 'vitest';
import { compositeOver, contrastRatio } from './contrast';

describe('contrastRatio', () => {
  it('contrastRatio of white on black is 21 and black on white is 21', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
  });

  it('contrastRatio of equal colours is 1', () => {
    for (const colour of ['#ffffff', '#000000', '#808080', '#9b1d3f']) {
      expect(contrastRatio(colour, colour), colour).toBeCloseTo(1, 10);
    }
  });

  it('contrastRatio matches known WCAG values for single channels', () => {
    // Hand-derived from the WCAG 2.x formula: (0.2126 + .05) / .05, (0.7152 + .05) / .05, (0.0722 + .05) / .05.
    expect(contrastRatio('#ff0000', '#000000'), 'red on black').toBeCloseTo(5.25, 2);
    expect(contrastRatio('#00ff00', '#000000'), 'green on black').toBeCloseTo(15.3, 2);
    expect(contrastRatio('#0000ff', '#000000'), 'blue on black').toBeCloseTo(2.44, 2);
    // #767676 is the lightest grey that reaches 4.5 on white; WCAG references give 4.54.
    expect(contrastRatio('#767676', '#ffffff'), '#767676 on white').toBeCloseTo(4.54, 2);
  });
});

describe('compositeOver', () => {
  it('compositeOver returns bg at alpha 0 and fg at alpha 1, and clamps alpha to 0..1', () => {
    expect(compositeOver('#c86400', 0, '#0064c8'), 'alpha 0').toBe('#0064c8');
    expect(compositeOver('#c86400', 1, '#0064c8'), 'alpha 1').toBe('#c86400');
    expect(compositeOver('#c86400', -0.5, '#0064c8'), 'alpha below 0').toBe('#0064c8');
    expect(compositeOver('#c86400', 1.5, '#0064c8'), 'alpha above 1').toBe('#c86400');
  });

  it('compositeOver blends each channel and weights fg by alpha', () => {
    // fg (200,100,0), bg (0,100,200)
    const quarter = compositeOver('#c86400', 0.25, '#0064c8'); // 50, 100, 150
    const threeQuarters = compositeOver('#c86400', 0.75, '#0064c8'); // 150, 100, 50
    expect(quarter, 'alpha .25').toBe('#326496');
    expect(threeQuarters, 'alpha .75').toBe('#966432');
    expect(quarter).not.toBe(threeQuarters);
  });

  it('compositeOver of card fill white at .06 over bg-base gives the design example', () => {
    // (11 + .06 * 244, 13 + .06 * 242, 20 + .06 * 235) = (25.64, 27.52, 34.1), rounded once to 26, 28, 34.
    expect(compositeOver('#ffffff', 0.06, '#0b0d14')).toBe('#1a1c22');
  });
});
