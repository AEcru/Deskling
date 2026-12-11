import {
  dateOrdinal,
  localDate,
  pregnancyCalculation,
  timeMinutes,
} from "./pregnancyDates";
import type { PregnancyState } from "./pregnancyTypes";
import { defaultPregnancyWorkday } from './pregnancyWorkday';
import {
  defaultPregnancyCare,
  validatePregnancyCare,
  trimPregnancyCare,
} from "./pregnancyCareState";

const times = [
  ["起床", "06:30", "07:00"],
  ["早餐", "07:00", "08:30"],
  ["通勤", "08:30", "09:30"],
  ["上午加餐", "09:30", "10:30"],
  ["上午工作", "10:30", "12:00"],
  ["午餐", "12:00", "13:00"],
  ["午后", "13:00", "14:00"],
  ["下午工作", "14:00", "15:30"],
  ["下午加餐", "15:30", "16:30"],
  ["下班前", "16:30", "18:00"],
  ["晚餐", "18:00", "19:30"],
  ["晚间", "19:30", "21:00"],
  ["睡前", "21:00", "23:00"],
];
export const PREGNANCY_GROUPS = [
  "water",
  "food",
  "nutrition",
  "body",
  "mood",
  "weight",
  "checkup",
  "safety",
  "sleep",
  "skin",
  "work",
  "fetal",
];
export function defaultPregnancyState(): PregnancyState {
  return {
    workday: defaultPregnancyWorkday(),
    care: defaultPregnancyCare(),
    disabledMeta: [],
    celebratedDate: "",
    wrapupEnabled: true,
    wellbeingExtra: true,
    version: 1,
    enabled: false,
    profile: {
      method: "lmp",
      lmp: "",
      cycleDays: 28,
      dueDate: "",
      anchorDate: localDate(),
      weeks: 0,
      days: 0,
    },
    breakfastEnd: "08:00",
    breakfastDate: "",
    breakfastAt: 0,
    folicEnabled: true,
    folicDelay: 30,
    snoozeMinutes: 10,
    dailyCap: 6,
    slotCap: 2,
    cooldownMinutes: 30,
    quietStart: "22:30",
    quietEnd: "06:30",
    pausedDate: "",
    reducedDate: "",
    showWeek: false,
    gentleFeedback: true,
    slots: times.map(([name, start, end], i) => ({
      id: `TS${String(i + 1).padStart(2, "0")}`,
      name,
      start,
      end,
      enabled: true,
    })),
    disabledItems: [],
    disabledGroups: [],
    records: [],
    onceShown: [],
    appointments: [],
    wellbeing: [],
    lastInteractionAt: 0,
  };
}
function requireValue(condition: unknown): asserts condition {
  if (!condition) throw new Error("invalidData");
}
function text(value: unknown, limit: number): value is string {
  return (
    typeof value === "string" &&
    value.length <= limit &&
    !/[\u0000-\u001f\u007f-\u009f]/.test(value)
  );
}
function number(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}
export function validatePregnancyState(value: unknown): PregnancyState {
  requireValue(value && typeof value === "object");
  const s = value as PregnancyState;
  if(s.workday===undefined)s.workday=defaultPregnancyWorkday();
  const work=s.workday;
  requireValue(work&&Object.keys(work).length===5&&typeof work.enabled==='boolean'&&typeof work.configured==='boolean');
  requireValue(timeMinutes(work.start)<timeMinutes(work.end)&&Array.isArray(work.days)&&work.days.length>0&&work.days.length<=7&&new Set(work.days).size===work.days.length&&work.days.every(day=>Number.isInteger(day)&&day>=0&&day<=6));
  if (s.care === undefined)
    s.care = { ...defaultPregnancyCare(), enabled: false };
  validatePregnancyCare(s.care);
  const fields = Object.keys(defaultPregnancyState());
  requireValue(
    Object.keys(s).length === fields.length &&
      fields.every((key) => Object.prototype.hasOwnProperty.call(s, key)),
  );
  requireValue(
    s.version === 1 &&
      new TextEncoder().encode(JSON.stringify(s)).length <= 512_000,
  );
  for (const key of [
    "enabled",
    "folicEnabled",
    "showWeek",
    "gentleFeedback",
    "wrapupEnabled",
    "wellbeingExtra",
  ] as const)
    requireValue(typeof s[key] === "boolean");
  for (const [key, min, max] of [
    ["folicDelay", 0, 180],
    ["snoozeMinutes", 1, 120],
    ["dailyCap", 0, 10],
    ["slotCap", 1, 5],
    ["cooldownMinutes", 5, 180],
  ] as const)
    requireValue(Number.isInteger(s[key]) && number(s[key], min, max));
  for (const key of ["breakfastEnd", "quietStart", "quietEnd"] as const)
    timeMinutes(s[key]);
  for (const key of [
    "breakfastDate",
    "pausedDate",
    "reducedDate",
    "celebratedDate",
  ] as const) {
    requireValue(text(s[key], 10));
    if (s[key]) dateOrdinal(s[key]);
  }
  requireValue(
    Number.isInteger(s.breakfastAt) &&
      Number.isInteger(s.lastInteractionAt) &&
      number(s.breakfastAt, 0, 9e12) &&
      number(s.lastInteractionAt, 0, 9e12),
  );
  requireValue(s.profile && ["lmp", "due", "known"].includes(s.profile.method));
  for (const key of ["lmp", "dueDate", "anchorDate"] as const) {
    requireValue(text(s.profile[key], 10));
    if (s.profile[key]) dateOrdinal(s.profile[key]);
  }
  requireValue(
    Number.isInteger(s.profile.cycleDays) &&
      number(s.profile.cycleDays, 21, 45),
  );
  requireValue(
    Number.isInteger(s.profile.weeks) && number(s.profile.weeks, 0, 42),
  );
  requireValue(
    Number.isInteger(s.profile.days) && number(s.profile.days, 0, 6),
  );
  requireValue(Array.isArray(s.slots) && s.slots.length === 13);
  const ids = new Set<string>();
  for (const slot of s.slots) {
    requireValue(
      /^TS(0[1-9]|1[0-3])$/.test(slot.id) &&
        !ids.has(slot.id) &&
        text(slot.name, 24) &&
        typeof slot.enabled === "boolean",
    );
    ids.add(slot.id);
    requireValue(timeMinutes(slot.start) < timeMinutes(slot.end));
  }
  const enabledSlots = s.slots.filter((slot) => slot.enabled);
  for (let i = 0; i < enabledSlots.length; i++)
    for (let j = i + 1; j < enabledSlots.length; j++) {
      const a = enabledSlots[i],
        b = enabledSlots[j];
      requireValue(
        Math.min(timeMinutes(a.end), timeMinutes(b.end)) -
          Math.max(timeMinutes(a.start), timeMinutes(b.start)) <=
          30,
      );
    }
  for (const key of ["disabledItems", "disabledGroups", "onceShown"] as const) {
    requireValue(
      Array.isArray(s[key]) &&
        s[key].length <= 200 &&
        s[key].every((item) => text(item, 100)),
    );
    requireValue(new Set(s[key]).size === s[key].length);
  }
  requireValue(
    s.disabledGroups.every((group) => PREGNANCY_GROUPS.includes(group)),
  );
  requireValue(Array.isArray(s.disabledMeta) && s.disabledMeta.length <= 200);
  const dismissedIds = new Set<string>();
  for (const item of s.disabledMeta) {
    requireValue(
      text(item.itemId, 100) &&
        s.disabledItems.includes(item.itemId) &&
        !dismissedIds.has(item.itemId) &&
        ["hud", "settings"].includes(item.source),
    );
    dateOrdinal(item.date);
    dismissedIds.add(item.itemId);
  }
  requireValue(Array.isArray(s.records) && s.records.length <= 2000);
  const recordKeys = new Set<string>();
  for (const record of s.records) {
    requireValue(record.title === undefined || text(record.title, 240));
    requireValue(record.text === undefined || text(record.text, 1200));
    for (const key of ["scheduledAt", "expiresAt"] as const)
      requireValue(
        record[key] === undefined ||
          (Number.isInteger(record[key]) && number(record[key], 0, 9e12)),
      );
    requireValue(record.once === undefined || typeof record.once === "boolean");
    if (record.fact !== undefined) {
      requireValue(record.fact&&typeof record.fact==='object');
      requireValue(
        ["water", "breakfast", "nuts"].includes(record.fact.kind) &&
          text(record.fact.token, 200) &&
          (record.fact.kind !== "breakfast" ||
            ["unrecorded", "eaten", "later", "skip"].includes(
              record.fact.previous ?? "",
            )),
      );
    }
    requireValue(
      text(record.key, 160) &&
        !recordKeys.has(record.key) &&
        text(record.itemId, 100) &&
        text(record.group, 24) &&
        text(record.slotId, 24),
    );
    recordKeys.add(record.key);
    dateOrdinal(record.date);
    requireValue(["shown", "done", "skipped"].includes(record.status));
    requireValue(
      [record.shownAt, record.completedAt, record.snoozeUntil].every(
        (value) => Number.isInteger(value) && number(value, 0, 9e12),
      ),
    );
  }
  requireValue(Array.isArray(s.appointments) && s.appointments.length <= 100);
  const appointmentIds = new Set<string>();
  for (const item of s.appointments) {
    requireValue(
      text(item.id, 80) &&
        Boolean(item.id) &&
        !appointmentIds.has(item.id) &&
        text(item.title, 40) &&
        Boolean(item.title.trim()) &&
        text(item.preparation, 160),
    );
    appointmentIds.add(item.id);
    dateOrdinal(item.date);
    timeMinutes(item.time);
  }
  requireValue(Array.isArray(s.wellbeing) && s.wellbeing.length <= 366);
  const dates = new Set<string>();
  for (const item of s.wellbeing) {
    dateOrdinal(item.date);
    requireValue(!dates.has(item.date));
    dates.add(item.date);
    requireValue(
      text(item.weight, 8) &&
        text(item.sleep, 8) &&
        text(item.mood, 24) &&
        typeof item.note === "string" &&
        item.note.length <= 160 &&
        !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/.test(
          item.note,
        ),
    );
    requireValue(["", "good", "calm", "low", "anxious"].includes(item.mood));
    requireValue(!item.weight || number(Number(item.weight), 20, 350));
    requireValue(!item.sleep || number(Number(item.sleep), 0, 24));
  }
  return s;
}
export function trimPregnancyHistory(
  s: PregnancyState,
  today = localDate(),
): void {
  trimPregnancyCare(s, today);
  const cutoff = dateOrdinal(today) - 90;
  s.records = s.records
    .filter((item) => dateOrdinal(item.date) >= cutoff)
    .slice(-2000);
  s.wellbeing = s.wellbeing.slice(-366);
  while (new TextEncoder().encode(JSON.stringify(s)).length > 500_000) {
    const index = s.records.findIndex((record) => record.date < today);
    if (index < 0) break;
    s.records.splice(index, 1);
  }
}
