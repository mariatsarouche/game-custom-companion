/** Colours are '#rrggbb' text. Channels are 0 to 255. Ratios are unitless, from 1 to 21. */
type Rgb = readonly [number, number, number];

const HEX6 = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/;

function parseHex(colour: string): Rgb {
  const m = HEX6.exec(colour);
  if (m === null) throw new RangeError(`not a #rrggbb colour: ${colour}`);
  return [parseInt(m[1] ?? '', 16), parseInt(m[2] ?? '', 16), parseInt(m[3] ?? '', 16)];
}

function linear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function luminance(colour: string): number {
  const [r, g, b] = parseHex(colour);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** WCAG 2.x contrast ratio of two '#rrggbb' colours. Order does not matter. */
export function contrastRatio(fg: string, bg: string): number {
  const a = luminance(fg);
  const b = luminance(bg);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

function toHex(channel: number): string {
  return Math.round(channel).toString(16).padStart(2, '0');
}

/**
 * Draws fg at the given alpha over bg. alpha is a 0 to 1 fraction and is clamped to that range.
 * Channels are blended as floats and rounded once, at the end. Returns '#rrggbb'.
 */
export function compositeOver(fg: string, alpha: number, bg: string): string {
  const a = Math.min(1, Math.max(0, alpha));
  const f = parseHex(fg);
  const b = parseHex(bg);
  const mix = (i: 0 | 1 | 2): number => a * f[i] + (1 - a) * b[i];
  return `#${toHex(mix(0))}${toHex(mix(1))}${toHex(mix(2))}`;
}
