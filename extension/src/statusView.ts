import { effectiveTier } from '../../src/core/themes';
import type { ModifierPack } from '../../src/core/themes';
import type { Snapshot, Tier } from '../../src/core/types';
import { floorMinutes, tierName } from '../../src/ui/format';
import { costumeColour } from './costumes';
import type { Settings } from './settings';

/** The ghost is our own font icon (contributes.icons "cc-ghost"). The built-in codicons have no ghost. */
export const GHOST_ICON_TEXT = '$(cc-ghost)';

export const TIER_BACKGROUNDS: Readonly<Record<Tier, string | null>> = {
  0: null,
  1: 'statusBarItem.warningBackground',
  2: 'statusBarItem.errorBackground',
};

export interface StatusView {
  /** Text of the icon item. It has no colour of its own. */
  iconText: string;
  /** Text of the minutes item. */
  text: string;
  /** Hex text colour of the minutes item. */
  color: string;
  /** Theme colour id for the background, or null for none. */
  background: string | null;
  /** Same tooltip for both items. */
  tooltip: string;
}

/**
 * What the status bar shows. The tier is the engine tier capped by the scare level's modifier,
 * so Mild never shows the nightmare background.
 */
export function buildStatusView(
  snapshot: Pick<Snapshot, 'totals' | 'continuousMinutes' | 'tier'>,
  settings: Pick<Settings, 'costume' | 'colour' | 'scareLevel'>,
  modifiers: readonly ModifierPack[],
): StatusView {
  const modifier = modifiers.find((m) => m.id === settings.scareLevel) ?? null;
  const tier = effectiveTier(snapshot.tier, modifier);
  const today = floorMinutes(snapshot.totals.todayMinutes);
  const continuous = floorMinutes(snapshot.continuousMinutes);
  return {
    iconText: GHOST_ICON_TEXT,
    text: `${today} min`,
    color: settings.colour ?? costumeColour(settings.costume),
    background: TIER_BACKGROUNDS[tier],
    tooltip: `Today: ${today} min\nContinuous: ${continuous} min\nMood: ${tierName(tier)}`,
  };
}
