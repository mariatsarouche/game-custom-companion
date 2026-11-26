import type { CSSProperties } from 'react';
import type { Tier } from '../../core/types';
import { Ghost } from '../ghost/Ghost';
import { GlassCard } from '../GlassCard';

export interface RoomCardProps {
  tier: Tier;
  /** URL of the pack's room picture. */
  roomUrl?: string;
  /** The pack's accents, used for a gradient when there is no room picture. */
  accents?: readonly string[];
  accessorySvg?: string;
}

/** The room as the card background (picture, or a gradient of the accents), the ghost standing at the top left. */
export function RoomCard({ tier, roomUrl, accents, accessorySvg }: RoomCardProps) {
  let style: CSSProperties | undefined;
  if (roomUrl !== undefined) style = { backgroundImage: `url(${JSON.stringify(roomUrl)})` };
  else if (accents !== undefined && accents.length >= 2) style = { backgroundImage: `linear-gradient(135deg, ${accents.join(', ')})` };
  return (
    <GlassCard title="Room" defaultOpen>
      <div className="room" style={style}>
        <Ghost tier={tier} accessorySvg={accessorySvg} />
      </div>
    </GlassCard>
  );
}
