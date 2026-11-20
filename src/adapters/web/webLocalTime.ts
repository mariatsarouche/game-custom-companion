import type { LocalTime } from '../../core/types';

export function createWebLocalTime(): LocalTime {
  function dayStart(t: number): number {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  return {
    dayStart,
    weekStart(t) {
      const d = new Date(dayStart(t));
      const back = (d.getDay() + 6) % 7; // days since Monday
      d.setDate(d.getDate() - back);
      return d.getTime();
    },
  };
}
