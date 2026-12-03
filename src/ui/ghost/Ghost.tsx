import { useContext } from 'react';
import type { CSSProperties } from 'react';
import type { Tier } from '../../core/types';
import { tierAtmosphere } from '../theme/atmosphere';
import ghostRaw from './ghost.svg?raw';
import { eyeState, flameId, HEAD_BOX } from './ghostStates';
import { toInlineSvg } from './inlineSvg';
import { SwirlContext } from './SwirlContext';

export interface GhostProps {
  tier: Tier;
  /** SVG text of the pack's accessory (hat, lantern). Anything toInlineSvg rejects means no accessory. */
  accessorySvg?: string;
  /** 'full' shows the whole ghost, 'head' crops to HEAD_BOX. Default 'full'. */
  crop?: 'full' | 'head';
}

type GhostStyle = CSSProperties & Record<'--eye-sx' | '--eye-sy' | '--ghost-scale', string>;

/**
 * The ghost and its accessory: two inline svgs stacked in one grid cell with the same viewBox.
 * Only SVG text from the repository is inlined. The component sets no pixel width; glass.css does.
 * A base that toInlineSvg rejects renders nothing. A rejected accessory leaves the plain ghost.
 */
export function Ghost({ tier, accessorySvg, crop = 'full' }: GhostProps) {
  const swirl = useContext(SwirlContext);
  const options = crop === 'head' ? { viewBox: HEAD_BOX } : {};
  const base = toInlineSvg(ghostRaw, options);
  if (base === null) return null;
  const accessory = accessorySvg === undefined ? null : toInlineSvg(accessorySvg, options);
  const eyes = eyeState(tier);
  const style: GhostStyle = {
    '--eye-sx': String(eyes.scaleX),
    '--eye-sy': String(eyes.scaleY),
    '--ghost-scale': String(tierAtmosphere(tier).ghostScale),
  };
  const body = (
    <div className="ghost" data-tier={tier} data-flame={flameId(tier)} data-crop={crop} style={style}>
      <span className="ghost-layer ghost-base" dangerouslySetInnerHTML={{ __html: base }} />
      {accessory !== null && <span className="ghost-layer ghost-accessory" dangerouslySetInnerHTML={{ __html: accessory }} />}
    </div>
  );
  // Only the room ghost animates on a costume change: it gets a wrapper of its own, so the float and shake on the
  // shell and the scale on the inner element stay as they are. Heads (toast avatars) change at once.
  return (
    <div className="ghost-shell" data-tier={tier} data-crop={crop}>
      {crop === 'full' ? (
        <div className="ghost-swirl" data-phase={swirl ?? undefined}>
          {body}
        </div>
      ) : (
        body
      )}
    </div>
  );
}
