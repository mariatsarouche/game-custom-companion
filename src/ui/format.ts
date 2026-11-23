import type { Tier } from '../core/types';

export function tierName(tier: Tier): string {
  switch (tier) {
    case 0:
      return 'spooky';
    case 1:
      return 'scary';
    case 2:
      return 'nightmare';
    default: {
      const unreachable: never = tier;
      return unreachable;
    }
  }
}

export function floorMinutes(minutes: number): number {
  return Math.floor(minutes);
}
