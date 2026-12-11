import {
  addCalendarDays,
  dateOrdinal,
  localDate,
  localTimestamp,
  pregnancyCalculation,
  timeMinutes,
} from "./pregnancyDates";
import { pregnancyCatalog } from "./pregnancyCatalog";
import { completedPregnancyTasks } from "./pregnancyProgress";
import {
  isLifestyleReminder,
  pregnancyCareReminders,
  restoreCareReminder,
} from "./pregnancyCareScheduler";
import { CARE_SUPERSEDED_IDS } from "./pregnancyCareCatalog";
import type { PregnancyReminder, PregnancyState } from "./pregnancyTypes";
import { inPregnancyWorkday, nextWorkdayCare } from './pregnancyWorkday';
import { isPregnancyComfortTip } from './pregnancyComfortTips';

export function inQuietHours(state: PregnancyState, now: Date): boolean {
  const start = timeMinutes(state.quietStart),
    end = timeMinutes(state.quietEnd);
  const minute = now.getHours() * 60 + now.getMinutes();
  if (start === end) return false;
  return start < end
    ? minute >= start && minute < end
    : minute >= start || minute < end;
}
function pending(
  state: PregnancyState,
  reminder: PregnancyReminder,
  now: number,
  windowMs: number,
): boolean {
  if (reminder.expiresAt !== undefined && now >= reminder.expiresAt)
    return false;
  const record = state.records.find((item) => item.key === reminder.key);
  const due =
    record?.status === "shown" && record.snoozeUntil > 0
      ? record.snoozeUntil
      : reminder.scheduledAt;
  if (now < due || now - due > windowMs) return false;
  if (
    state.disabledItems.includes(reminder.itemId) ||
    state.disabledGroups.includes(reminder.group)
  )
    return false;
  if (!record) return true;
  return (
    record.status === "shown" &&
    record.snoozeUntil > 0 &&
    record.snoozeUntil <= now
  );
}
export function nextPregnancyReminder(
  state: PregnancyState,now=new Date(),english=false,
): PregnancyReminder|null {
  if(!state.enabled||state.pausedDate===localDate(now)||inQuietHours(state,now)||state.workday.enabled&&!inPregnancyWorkday(state,now))return null;
  return scheduledPregnancyReminder(state,now,english)??nextWorkdayCare(state,now,english);
}
function scheduledPregnancyReminder(
  state: PregnancyState,
  now = new Date(),
  english = false,
): PregnancyReminder | null {
  const today = localDate(now),
    timestamp = now.getTime();
  if (!state.enabled || state.pausedDate === today || inQuietHours(state, now))
    return null;
  let weeks: number;
  try {
    const calculation = pregnancyCalculation(state.profile, today);
    if (calculation.gestationDays < 0 || calculation.gestationDays > 300)
      return null;
    weeks = calculation.weeks;
  } catch {
    return null;
  }
  const candidates: PregnancyReminder[] = [];
  if (state.wrapupEnabled && !state.workday.enabled)
    candidates.push({
      key: `${today}:wrapup`,
      itemId: "wrapup",
      group: "sleep",
      slotId: "daily",
      date: today,
      title: english ? "A gentle end to today" : "今天辛苦了",
      text: `${english ? "Completed today" : "今天已完成"} ${completedPregnancyTasks(state, today)}`,
      scheduledAt: localTimestamp(today, "21:30"),
      priority: 20,
    });
  if (state.folicEnabled) {
    for (const mealDate of [addCalendarDays(today, -1), today]) {
      const breakfast =
        state.breakfastDate === mealDate && state.breakfastAt > 0
          ? state.breakfastAt
          : localTimestamp(mealDate, state.breakfastEnd);
      const scheduledAt = breakfast + state.folicDelay * 60_000;
      if (localDate(new Date(scheduledAt)) !== today) continue;
      candidates.push({
        key: `${today}:folic`,
        itemId: "folic",
        group: "nutrition",
        slotId: "daily",
        date: today,
        title: english ? "Folic acid" : "叶酸提醒",
        text: english
          ? "Your scheduled folic acid reminder. Follow your product and clinician instructions."
          : "早餐后的叶酸提醒到了，请按医生和产品说明服用。",
        scheduledAt,
        priority: 100,
      });
    }
  }
  for (const appointment of state.appointments) {
    const visitAt = localTimestamp(appointment.date, appointment.time);
    if (timestamp >= visitAt - 60 * 60_000 && timestamp < visitAt)
      candidates.push({
        key: `${appointment.date}:appointment:${appointment.id}`,
        itemId: `appointment:${appointment.id}`,
        group: "checkup",
        slotId: "appointment",
        date: today,
        title: appointment.title,
        text:
          appointment.preparation ||
          (english
            ? "Check your appointment details."
            : "请核对预约地点、时间和需要携带的资料。"),
        scheduledAt: visitAt - 60 * 60_000,
        priority: 90,
      });
    if (!state.care.enabled && appointment.date === addCalendarDays(today, 1))
      candidates.push({
        key: `${today}:prepare:${appointment.id}`,
        itemId: `prepare:${appointment.id}`,
        group: "checkup",
        slotId: "appointment",
        date: today,
        title: english ? "Tomorrow’s visit" : "明日产检准备",
        text: `${appointment.title} · ${appointment.time} ${appointment.preparation}`.trim(),
        scheduledAt: localTimestamp(today, "18:00"),
        priority: 80,
      });
  }
  const direct = candidates
    .filter((item) => pending(state, item, timestamp, 6 * 60 * 60_000))
    .sort((a, b) => b.priority - a.priority || a.scheduledAt - b.scheduledAt);
  if (direct.length) {
    const reminder = direct[0];
    const record = state.records.find((record) => record.key === reminder.key);
    return record?.snoozeUntil
      ? { ...reminder, scheduledAt: record.snoozeUntil }
      : reminder;
  }
  if (weeks < 0 || weeks > 42) return null;
  // Explicitly snoozed lifestyle reminders do not consume a second quota or wait for the general cooldown.
  for (const record of state.records) {
    if (
      record.date !== today ||
      record.status !== "shown" ||
      !record.snoozeUntil ||
      record.snoozeUntil > timestamp
    )
      continue;
    if (record.itemId.startsWith("care:")) {
      if (
        state.disabledItems.includes(record.itemId) ||
        state.disabledGroups.includes(record.group)
      )
        continue;
      const replay = restoreCareReminder(state, record, now, english);
      if (replay) return replay;
      continue;
    }
    const item = pregnancyCatalog.find(
      (item) => item.id === record.itemId && !item.retired,
    );
    const slot = state.slots.find(
      (slot) => slot.id === record.slotId && slot.enabled,
    );
    if (
      !item ||
      !slot ||
      state.disabledItems.includes(item.id) ||
      state.disabledGroups.includes(item.group)
    )
      continue;
    if (
      weeks < item.weekStart ||
      weeks > item.weekEnd ||
      timestamp < localTimestamp(today, slot.start) ||
      timestamp >= localTimestamp(today, slot.end)
    )
      continue;
    return {
      key: record.key,
      itemId: item.id,
      group: item.group,
      slotId: slot.id,
      date: today,
      title: english ? item.enTitle : item.title,
      text: english ? item.enText : item.text,
      scheduledAt: record.snoozeUntil,
      priority: item.priority,
    };
  }
  const lastInteraction = Math.max(
    state.lastInteractionAt,
    ...state.records.filter((r) => r.date === today).map((r) => r.shownAt),
    0,
  );
  if (timestamp - lastInteraction < state.cooldownMinutes * 60_000) return null;
  const shownToday = state.records.filter(
    (record) => record.date === today && isLifestyleReminder(record.itemId),
  );
  const cap =
    state.reducedDate === today ? Math.min(state.dailyCap, 2) : state.dailyCap;
  if (cap === 0) return null;
  const minute = now.getHours() * 60 + now.getMinutes();
  const slot = state.slots
    .filter(
      (item) =>
        item.enabled &&
        minute >= timeMinutes(item.start) &&
        minute < timeMinutes(item.end),
    )
    .sort((a, b) => timeMinutes(a.start) - timeMinutes(b.start))[0];
  if (!slot) return null;
  const dedicated = (group: string) =>
    state.wellbeingExtra && ["mood", "weight"].includes(group);
  const ordinary = shownToday.filter((record) => !dedicated(record.group));
  const ordinaryFull =
    ordinary.length >= cap ||
    ordinary.filter((record) => record.slotId === slot.id).length >=
      state.slotCap;
  const dedicatedFull =
    shownToday.filter((record) => dedicated(record.group)).length >= 1;
  const duration = timeMinutes(slot.end) - timeMinutes(slot.start);
  if (minute >= timeMinutes(slot.end) - Math.min(30, Math.floor(duration / 3)))
    return null;
  for (const item of pregnancyCatalog) {
    if(isPregnancyComfortTip(item.id)&&shownToday.some(record=>isPregnancyComfortTip(record.itemId)))continue;
    if (
      state.care.enabled &&
      weeks >= 4 &&
      weeks <= 13 &&
      CARE_SUPERSEDED_IDS.includes(item.id)
    )
      continue;
    if (
      item.retired ||
      !item.slots.includes(slot.id) ||
      state.disabledItems.includes(item.id) ||
      state.disabledGroups.includes(item.group)
    )
      continue;
    if (
      item.id === "S074" &&
      !state.appointments.some(
        (appointment) => appointment.date === addCalendarDays(today, 1),
      )
    )
      continue;
    if (weeks < item.weekStart || weeks > item.weekEnd) continue;
    if (dedicated(item.group) ? dedicatedFull : ordinaryFull) continue;
    if (
      item.group === "mood" &&
      shownToday.some((record) => record.group === "mood")
    )
      continue;
    const records = state.records.filter((record) => record.itemId === item.id);
    if (shownToday.filter((record) => record.group === item.group).length >= 2)
      continue;
    if (item.frequency === "once" && state.onceShown.includes(item.id))
      continue;
    if (
      item.frequency === "daily" &&
      records.some((record) => record.date === today)
    )
      continue;
    const recent = records.filter(
      (record) =>
        dateOrdinal(today) - dateOrdinal(record.date) >= 0 &&
        dateOrdinal(today) - dateOrdinal(record.date) < 7,
    );
    if (item.frequency === "weekly1" && recent.length >= 1) continue;
    if (
      item.frequency === "weekly2" &&
      (recent.length >= 2 ||
        recent.some(
          (record) => dateOrdinal(today) - dateOrdinal(record.date) < 3,
        ))
    )
      continue;
    if (item.group === "weight" && now.getDay() !== 1) continue;
    if (
      item.group === "mood" &&
      ![0, 6].includes(now.getDay()) &&
      !state.wellbeing.some(
        (log) =>
          ["low", "anxious"].includes(log.mood) &&
          dateOrdinal(today) - dateOrdinal(log.date) >= 0 &&
          dateOrdinal(today) - dateOrdinal(log.date) <= 2,
      )
    )
      continue;
    const reminder: PregnancyReminder = {
      key: `${today}:${item.id}:${slot.id}`,
      itemId: item.id,
      group: item.group,
      slotId: slot.id,
      date: today,
      title: english ? item.enTitle : item.title,
      text: english ? item.enText : item.text,
      scheduledAt: localTimestamp(today, slot.start),
      priority: dedicated(item.group) ? 30 : item.priority,
    };
    // Ordinary suggestions never queue across expired time slots.
    if (
      pending(
        state,
        reminder,
        timestamp,
        (timeMinutes(slot.end) - timeMinutes(slot.start)) * 60_000,
      )
    )
      candidates.push(reminder);
  }
  for (const item of pregnancyCareReminders(state, now, english)) {
    if (dedicated(item.group) ? dedicatedFull : ordinaryFull) continue;
    if (
      item.group === "mood" &&
      shownToday.some((record) => record.group === "mood")
    )
      continue;
    if (
      state.disabledItems.includes(item.itemId) ||
      state.disabledGroups.includes(item.group)
    )
      continue;
    const groupLimit =
      item.group === "water"
        ? state.care.waterTimes.length
        : item.group === "food"
          ? 4
          : 2;
    if (
      shownToday.filter((record) => record.group === item.group).length >=
      groupLimit
    )
      continue;
    if (item.once && state.onceShown.includes(item.itemId)) continue;
    if (
      pending(
        state,
        item,
        timestamp,
        (item.expiresAt ?? item.scheduledAt + 2 * 60 * 60_000) -
          item.scheduledAt,
      )
    )
      candidates.push({ ...item, slotId: slot.id });
  }
  return (
    candidates
      .filter((item) => isLifestyleReminder(item.itemId))
      .sort((a, b) => {
        const last = (id: string) =>
          Math.max(
            0,
            ...state.records
              .filter((record) => record.itemId === id)
              .map((record) => record.shownAt),
          );
        return (
          b.priority - a.priority ||
          last(a.itemId) - last(b.itemId) ||
          a.itemId.localeCompare(b.itemId)
        );
      })[0] ?? null
  );
}

export function recordReminderShown(
  state: PregnancyState,
  reminder: PregnancyReminder,
  now = Date.now(),
): void {
  const existing = state.records.find((item) => item.key === reminder.key);
  const payload = reminder.itemId.startsWith("care:")
    ? {
        title: reminder.title,
        text: reminder.text,
        scheduledAt: reminder.scheduledAt,
        expiresAt: reminder.expiresAt,
        once: reminder.once,
      }
    : {};
  if (existing) {
    existing.snoozeUntil = 0;
    existing.shownAt = now;
    existing.date = reminder.date;
    Object.assign(existing, payload);
    if (reminder.once && !state.onceShown.includes(reminder.itemId))
      state.onceShown.push(reminder.itemId);
    return;
  }
  state.records.push({
    key: reminder.key,
    itemId: reminder.itemId,
    date: reminder.date,
    group: reminder.group,
    slotId: reminder.slotId,
    status: "shown",
    title: reminder.title,
    ...payload,
    shownAt: now,
    completedAt: 0,
    snoozeUntil: 0,
  });
  if (
    (reminder.once ||
      pregnancyCatalog.some(
        (item) => item.id === reminder.itemId && item.frequency === "once",
      )) &&
    !state.onceShown.includes(reminder.itemId)
  )
    state.onceShown.push(reminder.itemId);
  if (/^care:B[123]$/.test(reminder.itemId)) {
    const week = `care:week:${pregnancyCalculation(state.profile, reminder.date).weeks}`;
    if (!state.onceShown.includes(week)) state.onceShown.push(week);
  }
}
