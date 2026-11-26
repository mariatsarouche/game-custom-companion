import type { RawPack } from '../core/themes';

export interface CollectedPacks {
  raw: RawPack[];
  assets: Map<string, string>;
  rawSvg: Map<string, string>;
}

const PREFIX = '../packs/';
const CHARACTER_FILE = /^\.\.\/packs\/character\/([^/]+)\/pack\.json$/;
const MODIFIER_FILE = /^\.\.\/packs\/modifier\/([^/]+)\.json$/;

/**
 * Turns glob results (keys are paths like ../packs/character/coven/pack.json) into the inputs of
 * loadPacks. Only character/<id>/pack.json and modifier/<id>.json are packs; other JSON is ignored.
 * rawSvg holds the text of the svg assets, keyed by the asset URL (a value of assets).
 */
export function collectFromGlobs(
  packFiles: Readonly<Record<string, unknown>>,
  urlFiles: Readonly<Record<string, string>>,
  svgFiles: Readonly<Record<string, string>>,
): CollectedPacks {
  const raw: RawPack[] = [];
  for (const [key, data] of Object.entries(packFiles)) {
    const character = CHARACTER_FILE.exec(key);
    if (character !== null) {
      raw.push({ dir: `character/${character[1] ?? ''}`, data });
      continue;
    }
    const modifier = MODIFIER_FILE.exec(key);
    if (modifier !== null) raw.push({ dir: `modifier/${modifier[1] ?? ''}`, data });
  }
  const assets = new Map<string, string>();
  for (const [key, url] of Object.entries(urlFiles)) {
    if (key.startsWith(PREFIX)) assets.set(key.slice(PREFIX.length), url);
  }
  const rawSvg = new Map<string, string>();
  for (const [key, text] of Object.entries(svgFiles)) {
    const url = urlFiles[key];
    if (url !== undefined) rawSvg.set(url, text);
  }
  return { raw, assets, rawSvg };
}

/** Reads the real pack folder at build time (eager globs). */
export function collectPacks(): CollectedPacks {
  const packFiles = import.meta.glob<unknown>(['../packs/character/*/pack.json', '../packs/modifier/*.json'], {
    eager: true,
    import: 'default',
  });
  const urlFiles = import.meta.glob<string>('../packs/**/*.{mp3,ogg,svg,webp,png}', {
    eager: true,
    query: '?url',
    import: 'default',
  });
  const svgFiles = import.meta.glob<string>('../packs/**/*.svg', {
    eager: true,
    query: '?raw',
    import: 'default',
  });
  return collectFromGlobs(packFiles, urlFiles, svgFiles);
}
