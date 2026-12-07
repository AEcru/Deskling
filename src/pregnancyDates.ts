import type { PregnancyProfile } from "./pregnancyTypes";

export const DAY_MS = 86_400_000;
export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
/** UTC is used only as a calendar ordinal, never as the user's wall-clock time. */
export function dateOrdinal(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("invalidDate");
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    year < 1900 ||
    year > 2200 ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  )
    throw new Error("invalidDate");
  return Math.floor(date.getTime() / DAY_MS);
}
export function addCalendarDays(value: string, days: number): string {
  return new Date((dateOrdinal(value) + days) * DAY_MS)
    .toISOString()
    .slice(0, 10);
}
export function timeMinutes(value: string): number {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new Error("invalidTime");
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}
export function localTimestamp(date: string, time: string): number {
  dateOrdinal(date);
  timeMinutes(time);
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}
export function pregnancyCalculation(
  profile: PregnancyProfile,
  today = localDate(),
) {
  const now = dateOrdinal(today);
  let due: string;
  if (profile.method === "lmp") {
    if (
      !Number.isInteger(profile.cycleDays) ||
      profile.cycleDays < 21 ||
      profile.cycleDays > 45 ||
      dateOrdinal(profile.lmp) > now
    )
      throw new Error("invalidProfile");
    due = addCalendarDays(profile.lmp, 280 + profile.cycleDays - 28);
  } else if (profile.method === "known") {
    if (
      !Number.isInteger(profile.weeks) ||
      profile.weeks < 0 ||
      profile.weeks > 42 ||
      !Number.isInteger(profile.days) ||
      profile.days < 0 ||
      profile.days > 6 ||
      dateOrdinal(profile.anchorDate) > now
    )
      throw new Error("invalidProfile");
    due = addCalendarDays(
      profile.anchorDate,
      280 - profile.weeks * 7 - profile.days,
    );
  } else if (profile.method === "due") {
    dateOrdinal(profile.dueDate);
    due = profile.dueDate;
  } else throw new Error("invalidProfile");
  const gestationDays = 280 - (dateOrdinal(due) - now);
  return {
    dueDate: due,
    gestationDays,
    weeks: Math.floor(gestationDays / 7),
    days: gestationDays % 7,
    remainingDays: dateOrdinal(due) - now,
  };
}
