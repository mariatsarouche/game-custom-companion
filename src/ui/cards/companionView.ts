import type { Snapshot, Tier } from '../../core/types';
import { floorMinutes, tierName } from '../format';

export interface CompanionView {
  todayMinutes: number;
  weekMinutes: number;
  /** Whole minutes of the current run, or null (shown as "idle") when no session is open. */
  continuousMinutes: number | null;
  tierName: string;
  badge: string;
}

/** What the Companion card shows. The tier is the presentation tier, passed in, never read from the snapshot. */
export function companionView(snapshot: Snapshot, tier: Tier): CompanionView {
  return {
    todayMinutes: floorMinutes(snapshot.totals.todayMinutes),
    weekMinutes: floorMinutes(snapshot.totals.weekMinutes),
    continuousMinutes: snapshot.openSessions.length === 0 ? null : floorMinutes(snapshot.continuousMinutes),
    tierName: tierName(tier),
    badge: `Tier ${tier}`,
  };
}
