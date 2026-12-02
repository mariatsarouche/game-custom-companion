import type { Tier } from '../../core/types';
import { Ghost } from '../ghost/Ghost';
import { GlassCard } from '../GlassCard';

export interface RoomCardProps {
  tier: Tier;
  accessorySvg?: string;
}

/** A transparent glass card with the ghost standing at the top left. */
export function RoomCard({ tier, accessorySvg }: RoomCardProps) {
  return (
    <GlassCard title="Companion" defaultOpen>
      <div className="room">
        <Ghost tier={tier} accessorySvg={accessorySvg} />
      </div>
    </GlassCard>
  );
}
