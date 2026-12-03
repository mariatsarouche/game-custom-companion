import { useMemo } from 'react';
import { effectiveTier, resolveActive } from '../../core/themes';
import type { CharacterPack, ModifierPack } from '../../core/themes';
import type { Snapshot, Tier } from '../../core/types';

/** The page accent when no character pack is loaded: the --accent token of tokens.css. */
export const FALLBACK_ACCENT = '#8a63d2';

/** The page rim when no character pack is loaded: the --rim token of tokens.css. */
export const FALLBACK_RIM = '#cfd8ee';

export interface ThemePacks {
  characters: readonly CharacterPack[];
  modifiers: readonly ModifierPack[];
}

export interface Theme {
  /** The presentation tier: the engine tier capped by the modifier ceiling. */
  tier: Tier;
  /** The active character's tier-0 accent. Constant across tiers. */
  accent: string;
  /** The card rim: the pack's rim, else its tier-0 accent, else the token rim. Constant across tiers. */
  rim: string;
  /** URL of the static page backdrop, or null. Constant across tiers. */
  backdropUrl: string | null;
  roomUrl: string | null;
  patternUrl: string | null;
  /** Key into the rawSvg map of AppProps, or null. */
  accessoryUrl: string | null;
  characterName: string | null;
  modifierName: string | null;
  /** The pack accent for a tier, looked up as given and never capped again. */
  lookFor(tier: Tier): string;
}

/** The theme for a snapshot. Pure: no packs gives the token accent, no pictures and the uncapped tier. */
export function resolveTheme(snapshot: Pick<Snapshot, 'tier' | 'activePackIds'>, themes: ThemePacks): Theme {
  const { character, modifier } = resolveActive(snapshot.activePackIds, themes.characters, themes.modifiers);
  return {
    tier: effectiveTier(snapshot.tier, modifier),
    accent: character === null ? FALLBACK_ACCENT : character.tiers[0].accent,
    rim: character === null ? FALLBACK_RIM : (character.rim ?? character.tiers[0].accent),
    backdropUrl: character?.backdrop ?? null,
    roomUrl: character?.room ?? null,
    patternUrl: character?.pattern ?? null,
    accessoryUrl: character?.accessory ?? null,
    characterName: character?.name ?? null,
    modifierName: modifier?.name ?? null,
    lookFor: (tier) => (character === null ? FALLBACK_ACCENT : character.tiers[tier].accent),
  };
}

/** resolveTheme, recomputed only when the tier, the active ids or the pack lists change. */
export function useTheme(snapshot: Pick<Snapshot, 'tier' | 'activePackIds'>, themes: ThemePacks): Theme {
  const { tier, activePackIds } = snapshot;
  const { characters, modifiers } = themes;
  const key = activePackIds.join('\u0000');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- key stands for activePackIds, which is a new array on every snapshot.
  return useMemo(() => resolveTheme({ tier, activePackIds }, { characters, modifiers }), [tier, key, characters, modifiers]);
}
