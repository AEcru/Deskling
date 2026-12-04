export type CompanionCue = 'enter' | 'erase' | 'space' | 'idle3' | 'idle6' | 'idle10'
  | 'milestone' | 'feed' | 'countdown' | 'overload' | 'rage';

export interface DailyReminder {
  enabled: boolean;
  minute: number;
  label: string;
  deadline: number;
  firedAt: number;
}

export interface GrowthSnapshot {
  revision: number;
  totalKeys: number;
  sessionKeys: number;
  points: number;
  rewardedMilestones: number;
  energyUntil: number;
  feedCount: number;
  countingEnabled: boolean;
  hudVisible: boolean;
  countdownAt: number;
  countdownFiredAt: number;
  countdownLabel: string;
  dailyReminder: DailyReminder | null;
  focusPending: boolean;
  milestoneEvery: number;
  milestoneBonus: number;
  feedCost: number;
  energyDurationMs: number;
}

export interface GrowthEffect { cue: CompanionCue; serial: number }
export type GrowthAction = { action: 'feed' } | { action: 'set-counting'; enabled: boolean }
  | { action: 'set-hud'; visible: boolean }
  | { action: 'set-countdown'; deadline: number; label: string }
  | { action: 'set-daily-reminder'; enabled: boolean; minute: number; label: string; deadline: number; only_if_missing?: boolean }
  | { action: 'sync-daily-reminder'; expected_deadline: number; deadline: number }
  | { action: 'clear-countdown' } | { action: 'preview'; cue: CompanionCue };

export function remainingTime(deadline: number, now = Date.now()): string {
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = seconds % 60;
  return [h, m, s].map(v => String(v).padStart(2, '0')).join(':');
}

export function isGrowthKey(vk: number): boolean {
  return [8, 9, 13, 32, 46].includes(vk) || (vk >= 48 && vk <= 90)
    || (vk >= 96 && vk <= 111) || (vk >= 186 && vk <= 226);
}
