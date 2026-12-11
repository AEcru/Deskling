export type ProfileMethod = "lmp" | "due" | "known";
export interface PregnancyProfile {
  method: ProfileMethod;
  lmp: string;
  cycleDays: number;
  dueDate: string;
  anchorDate: string;
  weeks: number;
  days: number;
}
export interface PregnancySlot {
  id: string;
  name: string;
  start: string;
  end: string;
  enabled: boolean;
}
export interface PregnancyRecord {
  fact?: PregnancyCareFact;
  text?: string;
  scheduledAt?: number;
  expiresAt?: number;
  once?: boolean;
  title?: string;
  key: string;
  date: string;
  itemId: string;
  group: string;
  slotId: string;
  status: "shown" | "done" | "skipped";
  shownAt: number;
  completedAt: number;
  snoozeUntil: number;
}
export interface PregnancyAppointment {
  id: string;
  date: string;
  time: string;
  title: string;
  preparation: string;
}
export interface PregnancyWellbeing {
  date: string;
  weight: string;
  sleep: string;
  mood: string;
  note: string;
}
export interface PregnancyState {
  workday: { enabled: boolean; configured: boolean; start: string; end: string; days: number[] };
  care: PregnancyCare;
  disabledMeta: { itemId: string; date: string; source: "hud" | "settings" }[];
  celebratedDate: string;
  wrapupEnabled: boolean;
  wellbeingExtra: boolean;
  version: 1;
  enabled: boolean;
  profile: PregnancyProfile;
  breakfastEnd: string;
  breakfastDate: string;
  breakfastAt: number;
  folicEnabled: boolean;
  folicDelay: number;
  snoozeMinutes: number;
  dailyCap: number;
  slotCap: number;
  cooldownMinutes: number;
  quietStart: string;
  quietEnd: string;
  pausedDate: string;
  reducedDate: string;
  showWeek: boolean;
  gentleFeedback: boolean;
  slots: PregnancySlot[];
  disabledItems: string[];
  disabledGroups: string[];
  records: PregnancyRecord[];
  onceShown: string[];
  appointments: PregnancyAppointment[];
  wellbeing: PregnancyWellbeing[];
  lastInteractionAt: number;
}
export interface PregnancyItem {
  id: string;
  group: string;
  title: string;
  text: string;
  enTitle: string;
  enText: string;
  weekStart: number;
  weekEnd: number;
  frequency: "slot" | "daily" | "weekly1" | "weekly2" | "once";
  slots: string[];
  priority: number;
  retired?: boolean;
}
export interface PregnancyReminder {
  expiresAt?: number;
  once?: boolean;
  key: string;
  itemId: string;
  group: string;
  slotId: string;
  title: string;
  text: string;
  scheduledAt: number;
  priority: number;
  date: string;
}
export type PregnancyMealStatus = "unrecorded" | "eaten" | "later" | "skip";
export interface PregnancyCareFact {
  kind: "water" | "breakfast" | "nuts";
  token: string;
  previous?: PregnancyMealStatus;
}
export interface PregnancyCareDay {
  waterBase?: number;
  waterEntries: string[];
  breakfastToken: string;
  lunchToken: string;
  dinnerToken: string;
  nutsToken: string;
  date: string;
  breakfast: PregnancyMealStatus;
  lunch: PregnancyMealStatus;
  dinner: PregnancyMealStatus;
  water: number;
  nuts: boolean;
  nauseaCount: number | null;
}
export interface PregnancyCare {
  enabled: boolean;
  waterEnabled: boolean;
  nutsEnabled: boolean;
  weeklyEnabled: boolean;
  familyEnabled: boolean;
  stageEnabled: boolean;
  waterTimes: string[];
  breakfastPreference: string;
  avoidFoods: string;
  days: PregnancyCareDay[];
  events: { id: string; ref: string; at: number }[];
  questions: {
    id: string;
    text: string;
    date: string;
    appointmentId: string;
    done: boolean;
  }[];
  familyTasks: { id: string; text: string; date: string; done: boolean }[];
}
export interface PregnancySnapshot {
  revision: number;
  generation: number;
  data: PregnancyState | null;
}
