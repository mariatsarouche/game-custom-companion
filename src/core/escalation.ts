import type { Goals, Tier } from './types';

export const ESCALATION_CONFIG = {
  tier1Ratio: 0.75, // r >= 0.75 -> at least scary
  tier2Ratio: 1.0, // r >= 1.0  -> nightmare
  ignoreBumpAt: 2, // ignoredReminders >= 2 bumps the tier by one
  maxTier: 2 as Tier,
};

export function computeTier(
  input: { continuousMinutes: number; todayMinutes: number; ignoredReminders: number },
  goals: Goals,
): Tier {
  const r = Math.max(
    input.continuousMinutes / goals.maxContinuousMinutes,
    input.todayMinutes / goals.dailyLimitMinutes,
  );
  let tier: Tier = r < ESCALATION_CONFIG.tier1Ratio ? 0 : r < ESCALATION_CONFIG.tier2Ratio ? 1 : 2;
  if (tier >= 1 && input.ignoredReminders >= ESCALATION_CONFIG.ignoreBumpAt) {
    tier = Math.min(ESCALATION_CONFIG.maxTier, (tier + 1) as Tier) as Tier;
  }
  return tier;
}
