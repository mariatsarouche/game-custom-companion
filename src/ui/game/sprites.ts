import { toInlineSvg } from '../ghost/inlineSvg';

/** The colours the canvas uses, read from the page tokens when a round starts. */
export interface Palette {
  accent: string;
  text: string;
  sky: string;
  panel: string;
  border: string;
}

/** Used per variable when a token is missing or unusable. These match the defaults in tokens.css. */
export const PALETTE_FALLBACK: Palette = {
  accent: '#8a63d2',
  text: '#e8e8f0',
  sky: '#0b0d14',
  panel: '#161a28',
  border: 'rgba(255, 255, 255, 0.12)',
};

const VARIABLES: Record<keyof Palette, string> = {
  accent: '--accent',
  text: '--text',
  sky: '--bg-base',
  panel: '--card-fill-solid',
  border: '--card-border',
};

// A colour value as written in tokens.css: letters, digits, # ( ) , . % - and spaces. Nothing that could close a style rule.
const SAFE_COLOUR = /^[#a-zA-Z0-9(),.%\s-]{1,64}$/;

/** Reads each token through getVar. A missing, empty or unsafe value falls back for that variable only. */
export function readPalette(getVar: (name: string) => string): Palette {
  const read = (key: keyof Palette): string => {
    try {
      const value = getVar(VARIABLES[key]).trim();
      return SAFE_COLOUR.test(value) ? value : PALETTE_FALLBACK[key];
    } catch {
      return PALETTE_FALLBACK[key];
    }
  };
  return {
    accent: read('accent'),
    text: read('text'),
    sky: read('sky'),
    panel: read('panel'),
    border: read('border'),
  };
}

const ROOT_OPEN = /<svg(?![A-Za-z0-9_:.-])(?:"[^"]*"|'[^']*'|[^>"'])*>/i;
const VIEW_BOX = /\sviewBox\s*=\s*["']\s*(-?[\d.]+)[\s,]+(-?[\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/;

/** Gives an inline-ready SVG what an image needs to decode: a namespace and a pixel size from its viewBox. Null when it cannot. */
function forImage(inline: string, extra: string): string | null {
  const root = ROOT_OPEN.exec(inline);
  if (root === null) return null;
  const box = VIEW_BOX.exec(root[0]);
  const width = Number(box?.[3]);
  const height = Number(box?.[4]);
  if (box === null || !(width > 0) || !(height > 0)) return null;
  const hasNamespace = /\sxmlns\s*=/.test(root[0]);
  const open = root[0].replace(/^<svg/i, `<svg${hasNamespace ? '' : ' xmlns="http://www.w3.org/2000/svg"'} width="${width}" height="${height}"`);
  return inline.replace(root[0], `${open}${extra}`);
}

/**
 * The ghost as SVG text for the canvas: the repository ghost.svg, checked by toInlineSvg, with a style
 * that does what glass.css does to the page ghost (the colours come from the palette, since CSS on the
 * page does not reach into an image). Null when the SVG is not acceptable.
 */
export function ghostSprite(raw: string, palette: Palette): string | null {
  const inline = toInlineSvg(raw);
  if (inline === null) return null;
  // ghost.svg has a third shape that is neither the body nor an eye: a thin light ring (#f4f1ea, no id, no class). On the
  // page it is the pale outline of a dark ghost. Here the body is light, so left alone it showed as a slightly lighter line
  // just inside the edge. `path` recolours every shape to the body colour; the more specific class rules below win for the eyes.
  const style = `<style>path{fill:${palette.text} !important}.ghost-body,.ghost-body path{fill:${palette.text} !important}.eye-left,.eye-right{fill:${palette.sky} !important}</style>`;
  return forImage(inline, style);
}

/** The first file in the glob result that toInlineSvg accepts, as SVG text for the canvas, else null. */
export function pumpkinSprite(files: Readonly<Record<string, string>>): string | null {
  for (const raw of Object.values(files)) {
    const inline = toInlineSvg(raw);
    if (inline === null) continue;
    const ready = forImage(inline, '');
    if (ready !== null) return ready;
  }
  return null;
}

/**
 * The user's own obstacle picture, src/ui/game/pumpkin.svg. The glob is empty when the file is absent,
 * so the build passes either way and the obstacles are drawn as plain circles.
 */
export function bundledPumpkinSprite(): string | null {
  const files = import.meta.glob<string>('./pumpkin.svg', { query: '?raw', import: 'default', eager: true });
  return pumpkinSprite(files);
}

/** The obstacle picture ready to decode: a data URL and its width over height. */
export interface PumpkinPicture {
  url: string;
  aspect: number;
}

const PNG_DATA_URL = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** The pixel size of a PNG data URL, read from its header (no decoding, no network). Null when it is not a PNG data URL. */
export function pngSize(dataUrl: string): { width: number; height: number } | null {
  const match = PNG_DATA_URL.exec(dataUrl);
  if (match === null) return null;
  let bytes: string;
  try {
    bytes = atob((match[1] ?? '').slice(0, 32));
  } catch {
    return null;
  }
  if (bytes.length < 24 || PNG_SIGNATURE.some((byte, i) => bytes.charCodeAt(i) !== byte)) return null;
  const read = (at: number): number => ((bytes.charCodeAt(at) << 24) | (bytes.charCodeAt(at + 1) << 16) | (bytes.charCodeAt(at + 2) << 8) | bytes.charCodeAt(at + 3)) >>> 0;
  const width = read(16);
  const height = read(20);
  return width > 0 && height > 0 ? { width, height } : null;
}

/**
 * The obstacle picture. A PNG (data URLs from the glob) is preferred over an SVG when both exist; the SVG
 * goes through the same checks as before. Null when neither is usable, and the obstacles are plain circles.
 */
export function pumpkinPicture(png: Readonly<Record<string, string>>, svg: Readonly<Record<string, string>>): PumpkinPicture | null {
  for (const url of Object.values(png)) {
    const size = pngSize(url);
    if (size !== null) return { url, aspect: size.width / size.height };
  }
  const text = pumpkinSprite(svg);
  if (text === null) return null;
  const width = Number(/\swidth="([\d.]+)"/.exec(ROOT_OPEN.exec(text)?.[0] ?? '')?.[1]);
  const height = Number(/\sheight="([\d.]+)"/.exec(ROOT_OPEN.exec(text)?.[0] ?? '')?.[1]);
  return { url: svgDataUrl(text), aspect: width > 0 && height > 0 ? width / height : 1 };
}

/**
 * The user's own obstacle picture: src/ui/game/pumpkin.png (preferred) or pumpkin.svg. Each glob is empty when its
 * file is absent, so the build passes either way. The PNG is inlined as a data URL so no request is made.
 */
export function bundledPumpkin(): PumpkinPicture | null {
  const png = import.meta.glob<string>('./pumpkin.png', { query: '?inline', import: 'default', eager: true });
  const svg = import.meta.glob<string>('./pumpkin.svg', { query: '?raw', import: 'default', eager: true });
  return pumpkinPicture(png, svg);
}

/** An SVG text as a data URL for an image. A data URL makes no network request. */
export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
