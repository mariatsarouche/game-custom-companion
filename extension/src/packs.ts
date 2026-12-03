import coven from '../../src/packs/character/coven/pack.json';
import prism from '../../src/packs/character/prism/pack.json';
import xmas from '../../src/packs/character/xmas/pack.json';
import intense from '../../src/packs/modifier/intense.json';
import mild from '../../src/packs/modifier/mild.json';
import { loadPacks } from '../../src/core/themes';
import type { RawPack } from '../../src/core/themes';

/** Every pack bundled into the extension. Add a pack here and in package.json (a test checks both). */
export const RAW_PACKS: readonly RawPack[] = [
  { dir: 'character/coven', data: coven },
  { dir: 'character/prism', data: prism },
  { dir: 'character/xmas', data: xmas },
  { dir: 'modifier/intense', data: intense },
  { dir: 'modifier/mild', data: mild },
];

/** The extension has no sound and no art, so any asset path resolves to an empty URL. */
class AnyAsset extends Map<string, string> {
  override get(): string {
    return '';
  }
}

export function loadBundledPacks(raw: readonly RawPack[] = RAW_PACKS) {
  return loadPacks(raw, new AnyAsset());
}
