import { describe, expect, it } from 'vitest';
import type { Session, Snapshot, Tier } from '../../core/types';
import { companionView } from './companionView';

const OPEN: Session = { id: 's1', gameId: 'g1', startedAt: 0, endedAt: null, lastSeenAt: 0 };

function snapshot(over: { today?: number; week?: number; continuous?: number; open?: boolean; tier?: Tier }): Snapshot {
  return {
    now: 0,
    games: [],
    openSessions: over.open === true ? [OPEN] : [],
    totals: { todayMinutes: over.today ?? 0, weekMinutes: over.week ?? 0, perGame: {} },
    continuousMinutes: over.continuous ?? 0,
    tier: over.tier ?? 0,
    ignoredReminders: 0,
    goals: { dailyLimitMinutes: 120, maxContinuousMinutes: 60, breakMinutes: 5 },
    activePackIds: [],
    notificationSettings: { enabled: true, muted: false },
  };
}

describe('companionView', () => {
  it('companionView floors today, week and continuous through floorMinutes', () => {
    const a = companionView(snapshot({ today: 59.9, week: 119.99, continuous: 90.5, open: true }), 0);
    expect([a.todayMinutes, a.weekMinutes, a.continuousMinutes]).toStrictEqual([59, 119, 90]);
    const b = companionView(snapshot({ today: 0.99, week: 90.5, continuous: 119.99, open: true }), 0);
    expect([b.todayMinutes, b.weekMinutes, b.continuousMinutes]).toStrictEqual([0, 90, 119]);
  });

  it('companionView is idle exactly when there is no open session', () => {
    expect(companionView(snapshot({ continuous: 30, open: false }), 0).continuousMinutes).toBeNull();
    expect(companionView(snapshot({ continuous: 0, open: true }), 0).continuousMinutes).toBe(0);
    expect(companionView(snapshot({ continuous: 30, open: true }), 0).continuousMinutes).toBe(30);
  });

  it('companionView names the tier and badge from the argument, not from the snapshot', () => {
    const view = companionView(snapshot({ tier: 2 }), 1);
    expect(view.tierName).toBe('scary');
    expect(view.badge).toBe('Tier 1');
    expect(companionView(snapshot({ tier: 0 }), 0)).toMatchObject({ tierName: 'spooky', badge: 'Tier 0' });
    expect(companionView(snapshot({ tier: 0 }), 2)).toMatchObject({ tierName: 'nightmare', badge: 'Tier 2' });
  });
});
