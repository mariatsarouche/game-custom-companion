import { resolveActive } from '../../core/themes';
import type { CharacterPack, ModifierPack } from '../../core/themes';

export interface CharacterChoice {
  id: string;
  name: string;
  chosen: boolean;
  /** The pack's tier-0 accent, for the button border. */
  accent: string;
  /** The pack's rim colour: its rim, else its tier-0 accent. For the dot and the ring. */
  rim: string;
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
}

/** What the Costume card shows. A saved id that names no loaded pack falls back to the default pack. */
export function costumeView(
  activePackIds: readonly string[],
  characters: readonly CharacterPack[],
  modifiers: readonly ModifierPack[],
): CostumeView {
  const active = resolveActive(activePackIds, characters, modifiers);
  return {
    characters: characters.map((pack) => ({
      id: pack.id,
      name: pack.name,
      chosen: pack.id === active.character?.id,
      accent: pack.tiers[0].accent,
      rim: pack.rim ?? pack.tiers[0].accent,
      accessoryUrl: pack.accessory,
    })),
    // Gentle to strong: by ceiling, lowest first. The sort is stable, so equal ceilings keep the pack order.
    modifiers: [...modifiers]
      .sort((a, b) => a.ceiling - b.ceiling)
      .map((pack) => ({ id: pack.id, name: pack.name, chosen: pack.id === active.modifier?.id })),
  };
}
