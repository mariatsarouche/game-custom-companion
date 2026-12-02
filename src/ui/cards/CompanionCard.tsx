import type { Snapshot, Tier } from '../../core/types';
import { GlassCard } from '../GlassCard';
import { companionView } from './companionView';

export interface CompanionCardProps {
  snapshot: Snapshot;
  /** The presentation tier: the engine tier capped by the modifier ceiling. */
  tier: Tier;
}

/** Today as the large number, the week, the current run or "idle", the tier name in a pill. */
export function CompanionCard({ snapshot, tier }: CompanionCardProps) {
  const view = companionView(snapshot, tier);
  return (
    <GlassCard title="Playtime" defaultOpen>
      <p className="stat-today">{view.todayMinutes} min today</p>
      <p className="stat-week">{view.weekMinutes} min this week</p>
      <p className="stat-continuous">
        Continuous: {view.continuousMinutes === null ? 'idle' : `${view.continuousMinutes} min`}
      </p>
      <p>
        Mood: <span className="tier-badge">{view.tierName}</span>
      </p>
    </GlassCard>
  );
}
