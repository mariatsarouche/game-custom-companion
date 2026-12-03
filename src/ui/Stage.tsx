import type { CSSProperties, ReactNode } from 'react';
import type { Tier } from '../core/types';
import { tierAtmosphere } from './theme/atmosphere';

export interface StageProps {
  tier: Tier;
  /** The pack's tier-0 accent. Without it the --accent token from tokens.css stays in effect. */
  accent?: string;
  /** The pack's card rim. Without it the --rim token from tokens.css stays in effect. */
  rim?: string;
  /** The pack's accent for the current tier. The card rims blend it in at tiers 1 and 2. Without it the rims stay the pack rim. */
  tierAccent?: string;
  /** URL of the pack's static backdrop picture. Without it there is no backdrop layer. */
  backdropUrl?: string;
  /** URL of the pack's pattern image. Without it the pattern layer is empty. */
  patternUrl?: string;
  /** True during the tier 2 moment. Written as data-moment="shake" on the root. */
  moment?: boolean;
  /** True when the toasts show in the page (every target), so the page leaves room for them. Written as data-inpage-toasts on the root. */
  inpageToasts?: boolean;
  children: ReactNode;
}

type StageStyle = CSSProperties & Partial<Record<'--accent' | '--glow' | '--ghost-scale' | '--rim' | '--tier-accent', string>>;

/**
 * The page root: the lit room behind the content. Layers, bottom to top: base colour (the root),
 * the backdrop picture (only when the pack has one), three blobs, pattern, scrim, vignette, content. It writes only --accent, --glow, --ghost-scale, --rim and --tier-accent.
 * The pattern image goes inline on its own layer; the vignette, pattern and scrim strengths are fixed tokens.
 */
export function Stage({ tier, accent, rim, tierAccent, backdropUrl, patternUrl, moment, inpageToasts, children }: StageProps) {
  const atmosphere = tierAtmosphere(tier);
  const style: StageStyle = {
    '--glow': String(atmosphere.glow),
    '--ghost-scale': String(atmosphere.ghostScale),
  };
  if (accent !== undefined) style['--accent'] = accent;
  if (rim !== undefined) style['--rim'] = rim;
  if (tierAccent !== undefined) style['--tier-accent'] = tierAccent;
  return (
    <div className="stage" data-tier={tier} data-moment={moment === true ? 'shake' : undefined} data-inpage-toasts={inpageToasts === true ? '' : undefined} data-backdrop={backdropUrl === undefined ? undefined : ''} style={style}>
      {backdropUrl !== undefined && (
        <div className="stage-backdrop" aria-hidden="true" style={{ backgroundImage: `url(${JSON.stringify(backdropUrl)})` }} />
      )}
      <div className="stage-blob stage-blob-1" aria-hidden="true" />
      <div className="stage-blob stage-blob-2" aria-hidden="true" />
      <div className="stage-blob stage-blob-3" aria-hidden="true" />
      <div
        className="stage-pattern"
        aria-hidden="true"
        style={patternUrl === undefined ? undefined : { backgroundImage: `url(${JSON.stringify(patternUrl)})` }}
      />
      <div className="stage-scrim" aria-hidden="true" />
      <div className="stage-vignette" aria-hidden="true" />
      <div className="stage-content">{children}</div>
    </div>
  );
}
