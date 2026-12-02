import type { CSSProperties } from 'react';
import type { CharacterPack, ModifierPack } from '../../core/themes';
import type { Snapshot } from '../../core/types';
import { nextActiveIds } from '../forms';
import { GlassCard } from '../GlassCard';
import type { Shell } from '../shell';
import { costumeView } from './costumeView';

export interface CostumeCardProps {
  snapshot: Snapshot;
  shell: Shell;
  characters: readonly CharacterPack[];
  modifiers: readonly ModifierPack[];
  /** No longer used: the character buttons show the pack name and accent only. */
  rawSvg?: ReadonlyMap<string, string>;
}

/** A change of character or modifier, applied at once through the one nextActiveIds path. */
function applyChange(
  props: Pick<CostumeCardProps, 'snapshot' | 'shell' | 'characters' | 'modifiers'>,
  kind: 'character' | 'modifier',
  id: string,
): void {
  props.shell.dispatch({
    type: 'ActivePacksChanged',
    activePackIds: nextActiveIds(props.snapshot.activePackIds, props.characters, props.modifiers, { kind, id }),
  });
}
/** The Wardrobe: one button per character (the pack name, a dot in its rim colour, and a ring in that colour when chosen). A click applies at once. */
export function CostumeCard(props: CostumeCardProps) {
  const view = costumeView(props.snapshot.activePackIds, props.characters, props.modifiers);
  return (
    <GlassCard title="Wardrobe" defaultOpen>
      <div className="costume-grid">
        {view.characters.map((choice) => (
          <button
            key={choice.id}
            type="button"
            className="glass-button costume-choice"
            aria-pressed={choice.chosen}
            style={{ '--tile-rim': choice.rim } as CSSProperties}
            onClick={() => applyChange(props, 'character', choice.id)}
          >
            <span>{choice.name}</span>
          </button>
        ))}
      </div>
    </GlassCard>
  );
}
/** Scare level: the two-segment Mild / Intense control, gentle to strong. A click applies at once. */
export function ScareLevelCard(props: CostumeCardProps) {
  const view = costumeView(props.snapshot.activePackIds, props.characters, props.modifiers);
  return (
    <GlassCard title="Scare level" defaultOpen>
      <div className="costume-segments" role="group" aria-label="Modifier">
        {view.modifiers.map((choice) => (
          <button
            key={choice.id}
            type="button"
            className="glass-button costume-segment"
            aria-pressed={choice.chosen}
            onClick={() => applyChange(props, 'modifier', choice.id)}
          >
            {choice.name}
          </button>
        ))}
      </div>
    </GlassCard>
  );
}
