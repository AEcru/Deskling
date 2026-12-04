import type { DailyReminder, GrowthSnapshot } from './growthTypes';

/** Local calendar arithmetic preserves the chosen wall-clock time across DST. */
export function nextDailyDeadline(minute: number, now = new Date()): number {
  const target = new Date(now);
  target.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
    // setHours can normalize a missing DST hour; restore the chosen time on tomorrow.
    target.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
  }
  return target.getTime();
}

export function initialDailyReminder(state: GrowthSnapshot): DailyReminder {
  const legacy = state.countdownAt > 0 && state.countdownLabel !== 'growth.focusName';
  const date = new Date(state.countdownAt);
  return { enabled: true, minute: legacy ? date.getHours() * 60 + date.getMinutes() : 18 * 60,
    label: legacy ? state.countdownLabel || 'growth.workday' : 'growth.workday', deadline: 0, firedAt: 0 };
}

export function dailyNeedsScheduling(daily: DailyReminder, now = new Date()): boolean {
  if (!daily.enabled) return false;
  if (!daily.deadline) return true;
  if (daily.deadline <= now.getTime()) return daily.firedAt === daily.deadline;
  return daily.deadline !== nextDailyDeadline(daily.minute, now);
}
