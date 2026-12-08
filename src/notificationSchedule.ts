export type Repeat = "once" | "daily" | "weekly" | "monthly" | "yearly";
export interface CustomNotice {
  id: string;
  title: string;
  content: string;
  date: string;
  time: string;
  repeat: Repeat;
  enabled: boolean;
  lastOccurrence: string;
}
export interface NoticeState {
  revision: number;
  items: CustomNotice[];
}
export const noticeDate = (date = new Date()): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export function parseNoticeDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("date");
  const [y, m, d] = value.split("-").map(Number),
    date = new Date(y, m - 1, d);
  if (y < 2000 || y > 2200 || noticeDate(date) !== value)
    throw new Error("date");
  return date;
}
export function validateNotice(item: CustomNotice): void {
  parseNoticeDate(item.date);
  if (
    !/^[\w-]{1,80}$/.test(item.id) ||
    !item.title.trim() ||
    item.title.length > 60 ||
    !item.content.trim() ||
    item.content.length > 500 ||
    /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(item.title + item.content) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time) ||
    !["once", "daily", "weekly", "monthly", "yearly"].includes(item.repeat) ||
    typeof item.enabled !== "boolean"
  )
    throw new Error("invalid");
}
/** Local wall-clock occurrences: invalid month-days are skipped, never rolled forward. */
export function occurrence(
  item: CustomNotice,
  now = new Date(),
): string | null {
  if (!item.enabled) return null;
  const today = noticeDate(now),
    start = parseNoticeDate(item.date),
    current = parseNoticeDate(today);
  if (today < item.date) return null;
  const matches =
    item.repeat === "once"
      ? today === item.date
      : item.repeat === "daily" ||
        (item.repeat === "weekly" && start.getDay() === current.getDay()) ||
        (item.repeat === "monthly" && start.getDate() === current.getDate()) ||
        (item.repeat === "yearly" &&
          start.getMonth() === current.getMonth() &&
          start.getDate() === current.getDate());
  const [h, m] = item.time.split(":").map(Number);
  current.setHours(h, m, 0, 0);
  // A skipped DST wall-clock time is not an occurrence.
  if (
    !matches ||
    current.getHours() !== h ||
    current.getMinutes() !== m ||
    now.getTime() < current.getTime()
  )
    return null;
  const key = `${today}T${item.time}`;
  return item.lastOccurrence === key ? null : key;
}
export function nextOccurrence(
  item: CustomNotice,
  now = new Date(),
): Date | null {
  if (!item.enabled) return null;
  const anchor = parseNoticeDate(item.date);
  const base = anchor > now ? anchor : now;
  for (let i = 0; i < 366 * 9; i++) {
    const day = new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate() + i,
      23,
      59,
      59,
    );
    if (day.getFullYear() > 2200) break;
    const key = occurrence(item, day);
    if (key) {
      const [h, m] = item.time.split(":").map(Number);
      day.setHours(h, m, 0, 0);
      return day;
    }
    if (item.repeat === "once" && noticeDate(day) > item.date) break;
  }
  return null;
}
