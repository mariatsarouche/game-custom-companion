import { resolveActive } from '../../core/themes';
import type { CharacterPack, ModifierPack } from '../../core/themes';

export interface CharacterChoice {
  id: string;
  name: string;
  chosen: boolean;
  /** The pack's tier-0 accent, for the button border. */
  accent: string;
  /** Key into the rawSvg map, or null. */
  accessoryUrl: string | null;
}

export interface ModifierChoice {
  id: string;
  name: string;
  chosen: boolean;
}

export interface CostumeView {
  characters: CharacterChoice[];
  modifiers: ModifierChoice[];
  /** For example "Coven · Intense". With no packs loaded: "No costume". */
  title: string;
}

/** What the Costume card shows. A saved id that names no loaded pack falls back to the default pack. */
export function costumeView(
  activePackIds: readonly string[],
  characters: readonly CharacterPack[],
  modifiers: readonly ModifierPack[],
): CostumeView {
  const active = resolveActive(activePackIds, characters, modifiers);
  const names = [active.character?.name, active.modifier?.name].filter((name): name is string => name !== undefined);
  return {
    characters: characters.map((pack) => ({
      id: pack.id,
      name: pack.name,
      chosen: pack.id === active.character?.id,
      accent: pack.tiers[0].accent,
      accessoryUrl: pack.accessory,
    })),
    modifiers: modifiers.map((pack) => ({ id: pack.id, name: pack.name, chosen: pack.id === active.modifier?.id })),
    title: names.length === 0 ? 'No costume' : names.join(' · '),
  };
}
