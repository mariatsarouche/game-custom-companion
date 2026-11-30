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

/** One button per character (the pack name, with its accent as the border) and a two-segment control for the modifier. A click applies at once. */
export function CostumeCard({ snapshot, shell, characters, modifiers }: CostumeCardProps) {
  const view = costumeView(snapshot.activePackIds, characters, modifiers);

  function change(kind: 'character' | 'modifier', id: string): void {
    shell.dispatch({
      type: 'ActivePacksChanged',
      activePackIds: nextActiveIds(snapshot.activePackIds, characters, modifiers, { kind, id }),
    });
  }

  return (
    <GlassCard title="Wardrobe" defaultOpen>
      <div className="costume-layout">
        <div className="costume-grid">
          {view.characters.map((choice) => (
            <button
              key={choice.id}
              type="button"
              className="glass-button costume-choice"
              aria-pressed={choice.chosen}
              style={{ borderColor: choice.accent }}
              onClick={() => change('character', choice.id)}
            >
              <span>{choice.name}</span>
            </button>
          ))}
        </div>
        <div className="costume-segments" role="group" aria-label="Modifier">
          {view.modifiers.map((choice) => (
            <button
              key={choice.id}
              type="button"
              className="glass-button costume-segment"
              aria-pressed={choice.chosen}
              onClick={() => change('modifier', choice.id)}
            >
              {choice.name}
            </button>
          ))}
        </div>
      </div>
    </GlassCard>
  );
}
