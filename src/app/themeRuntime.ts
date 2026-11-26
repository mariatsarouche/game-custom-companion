import { composeReminder, EMPTY_LINE_STATE } from '../core/lines';
import type { LineState } from '../core/lines';
import type { Rng } from '../core/rng';
import { effectiveTier, resolveActive } from '../core/themes';
import type { CharacterPack, ModifierPack } from '../core/themes';
import type { Snapshot, Tier } from '../core/types';
import type { Notifier } from '../ports/Notifier';

export interface ThemeRuntimeDeps {
  characters: readonly CharacterPack[];
  modifiers: readonly ModifierPack[];
  rng: Rng;
  getSnapshot: () => Pick<Snapshot, 'continuousMinutes' | 'activePackIds'>;
  inner: Notifier;
}

export interface ThemeRuntime {
  notifier: Notifier;
  soundUrl: (tier: Tier) => string | null;
}

const FALLBACK_MODIFIER: ModifierPack = { id: 'fallback', name: 'Fallback', ceiling: 2 };

export function createThemeRuntime(deps: ThemeRuntimeDeps): ThemeRuntime {
  let state: LineState = EMPTY_LINE_STATE;

  const notifier: Notifier = {
    notify(n) {
      const snapshot = deps.getSnapshot();
      const resolved = resolveActive(snapshot.activePackIds, deps.characters, deps.modifiers);
      const modifier = resolved.modifier ?? FALLBACK_MODIFIER;
      if (resolved.character === null) {
        deps.inner.notify({ ...n, tier: effectiveTier(n.tier, modifier) });
        return;
      }
      const result = composeReminder({
        character: resolved.character,
        modifier,
        tier: n.tier,
        state,
        rng: deps.rng,
        gameNames: n.gameNames,
        minutes: snapshot.continuousMinutes,
      });
      state = result.state;
      if (result.message === null) {
        deps.inner.notify({ ...n, tier: result.tier });
        return;
      }
      deps.inner.notify({ ...n, tier: result.tier, message: result.message });
    },
  };

  function soundUrl(tier: Tier): string | null {
    const snapshot = deps.getSnapshot();
    const resolved = resolveActive(snapshot.activePackIds, deps.characters, deps.modifiers);
    if (resolved.character === null) return null;
    const shown = effectiveTier(tier, resolved.modifier ?? FALLBACK_MODIFIER);
    return resolved.character.tiers[shown].sound;
  }

  return { notifier, soundUrl };
}
