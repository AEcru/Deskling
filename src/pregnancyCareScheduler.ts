import {
  addCalendarDays,
  dateOrdinal,
  localDate,
  localTimestamp,
  pregnancyCalculation,
  timeMinutes,
} from "./pregnancyDates";
import { careDay, careWeek, nextCareAppointment } from "./pregnancyCareState";
import { careMessage, careReference } from "./pregnancyCareCatalog";
import type {
  PregnancyState,
  PregnancyReminder,
  PregnancyRecord,
} from "./pregnancyTypes";

export function renderCareReminder(
  state: PregnancyState,
  reminder: PregnancyReminder,
  english = false,
): PregnancyReminder {
  const ref = careReference(reminder.itemId),
    message = careMessage(ref, english),
    today = reminder.date,
    day = careDay(state, today),
    calc = pregnancyCalculation(state.profile, today);
  const age = state.showWeek ? `${calc.weeks} + ${calc.days} · ` : "";
  if (ref === "E1")
    message.text =
      age +
      careMessage("A1", english).text +
      " " +
      (state.care.breakfastPreference
        ? state.care.breakfastPreference + " · "
        : "") +
      message.text +
      (english
        ? " Records that you have eaten; use “I just finished breakfast” to change the folic-acid time."
        : " 这里只记录吃过；如需校准叶酸时间，请使用“刚吃完早餐”。");
  if (ref === "A2") {
    const status = (value: string) =>
      english
        ? ({
            eaten: "eaten",
            later: "later",
            skip: "not logging",
            unrecorded: "not recorded",
          }[value] ?? value)
        : ({
            eaten: "已吃",
            later: "稍后再记",
            skip: "不记录",
            unrecorded: "未记录",
          }[value] ?? value);
    message.text = `${english ? "Breakfast" : "早餐"} ${status(day.breakfast)} · ${english ? "Lunch" : "午餐"} ${status(day.lunch)}`;
    if (reminder.itemId !== "care:meals:13:00")
      message.text += ` · ${english ? "Dinner" : "晚餐"} ${status(day.dinner)}`;
  }
  if (/^B[123]$/.test(ref) || ref === "C2") message.text = age + message.text;
  if (ref === "F1") {
    const week = careWeek(state, today);
    message.text = `${english ? "Days with records" : "记录天数"} ${week.loggedDays} · ${english ? "Water check-ins" : "饮水打卡"} ${week.water} · ${english ? "Breakfast records" : "早餐记录"} ${week.breakfastDays} · ${state.showWeek ? `${calc.weeks + 1} · ` : ""}${careMessage("F2", english).text}`;
  }
  if (ref === "D4" && state.care.avoidFoods)
    message.text += " · " + state.care.avoidFoods;
  if (ref === "I1") {
    const visit = nextCareAppointment(state, new Date(reminder.scheduledAt));
    if (visit) message.text = `${visit.date} ${visit.time} · ${message.text}`;
  }
  if (ref === "C1") {
    const id = reminder.itemId
      .slice("care:appointment:".length)
      .replace(/:\d+$/, "");
    const visit = state.appointments.find((visit) => visit.id === id);
    if (visit) {
      const days = dateOrdinal(visit.date) - dateOrdinal(today);
      message.title = visit.title;
      message.text = `${english ? "In" : "距预约"} ${days} ${english ? "days" : "天"} · ${visit.date} ${visit.time} · ${visit.preparation}${days === 3 ? " · " + careMessage("G2", english).text : ""}`;
    }
  }
  return { ...reminder, ...message };
}
export function restoreCareReminder(
  state: PregnancyState,
  record: PregnancyRecord,
  now: Date,
  english = false,
): PregnancyReminder | null {
  if (
    !state.care.enabled ||
    record.date !== localDate(now) ||
    record.status !== "shown" ||
    !record.snoozeUntil ||
    record.snoozeUntil > now.getTime()
  )
    return null;
  const ref = careReference(record.itemId),
    day = careDay(state, record.date),
    week = pregnancyCalculation(state.profile, record.date).weeks;
  if (!["C1", "I1"].includes(ref) && (week < 4 || week > 13)) return null;
  if (
    (ref === "B1" && (week < 5 || week > 7)) ||
    (ref === "B2" && (week < 8 || week > 12)) ||
    (ref === "B3" && week !== 13)
  )
    return null;
  if (
    (ref === "A4" && !state.care.waterEnabled) ||
    (ref === "A5" && (!state.care.nutsEnabled || day.nuts)) ||
    (ref === "E1" && ["eaten", "skip"].includes(day.breakfast)) ||
    (ref === "F1" && !state.care.weeklyEnabled) ||
    (ref === "G1" && !state.care.familyEnabled) ||
    ((/^B[123]$/.test(ref) || ref === "C2") && !state.care.stageEnabled)
  )
    return null;
  if (ref === "C1") {
    const id = record.itemId
      .slice("care:appointment:".length)
      .replace(/:\d+$/, "");
    const visit = state.appointments.find((visit) => visit.id === id);
    const node = Number(record.itemId.match(/:(\d+)$/)?.[1]);
    if (
      !visit ||
      localTimestamp(visit.date, visit.time) <= now.getTime() ||
      dateOrdinal(visit.date) - dateOrdinal(record.date) !== node
    )
      return null;
  }
  if (ref === "I1") {
    const visit = nextCareAppointment(state, now);
    const remaining = visit
      ? dateOrdinal(visit.date) - dateOrdinal(record.date)
      : 0;
    if (
      !visit ||
      remaining < 1 ||
      remaining > 7 ||
      state.care.questions.some(
        (question) =>
          !question.done &&
          (!question.appointmentId || question.appointmentId === visit.id),
      )
    )
      return null;
  }
  const minute = now.getHours() * 60 + now.getMinutes();
  if (
    !state.slots.some(
      (slot) =>
        slot.enabled &&
        minute >= timeMinutes(slot.start) &&
        minute < timeMinutes(slot.end),
    )
  )
    return null;
  const reminder: PregnancyReminder = {
    key: record.key,
    itemId: record.itemId,
    group: record.group,
    slotId: record.slotId,
    date: record.date,
    title: record.title ?? "",
    text: record.text ?? "",
    scheduledAt: record.snoozeUntil,
    expiresAt: Math.min(
      record.snoozeUntil + 2 * 60 * 60_000,
      localTimestamp(record.date, "23:59") + 60_000,
    ),
    priority: 100,
    once: record.once,
  };
  if (now.getTime() >= reminder.expiresAt!) return null;
  return renderCareReminder(state, reminder, english);
}

export function isLifestyleReminder(id: string): boolean {
  return /^S\d{3}$/.test(id) || id.startsWith("care:");
}
export function pregnancyCareReminders(
  state: PregnancyState,
  now: Date,
  english = false,
): PregnancyReminder[] {
  const care = state.care;
  if (!care.enabled) return [];
  const date = localDate(now),
    at = now.getTime(),
    day = careDay(state, date),
    calc = pregnancyCalculation(state.profile, date),
    early = calc.weeks >= 4 && calc.weeks <= 13;
  const candidates: PregnancyReminder[] = [];
  const add = (
    id: string,
    ref: string,
    time: string,
    group: string,
    priority: number,
    extra: Partial<PregnancyReminder> = {},
  ) => {
    const message = careMessage(ref, english);
    const scheduledAt = localTimestamp(date, time);
    candidates.push({
      key: `${date}:care:${id}`,
      itemId: `care:${id}`,
      group,
      slotId: "daily",
      date,
      ...message,
      scheduledAt,
      expiresAt: scheduledAt + 2 * 60 * 60_000,
      priority,
      ...extra,
    });
  };
  const appointment = nextCareAppointment(state, now);
  if (appointment) {
    const remaining = dateOrdinal(appointment.date) - dateOrdinal(date);
    if ([7, 3, 1].includes(remaining))
      add(
        `appointment:${appointment.id}:${remaining}`,
        "C1",
        remaining === 1 ? "18:00" : "09:00",
        "checkup",
        70,
        {
          title: appointment.title,
          text: `${english ? "In" : "距预约"} ${remaining} ${english ? "days" : "天"} · ${appointment.date} ${appointment.time} · ${appointment.preparation}${remaining === 3 ? " · " + careMessage("G2", english).text : ""}`,
        },
      );
    if (
      remaining >= 1 &&
      remaining <= 7 &&
      !care.questions.some(
        (question) =>
          !question.done &&
          (!question.appointmentId ||
            question.appointmentId === appointment.id),
      )
    )
      add("questions", "I1", "16:30", "checkup", 25, {
        text: `${appointment.date} ${appointment.time} · ${careMessage("I1", english).text}`,
      });
  }
  if (!early) return candidates;
  if (day.breakfast !== "eaten" && day.breakfast !== "skip")
    add("breakfast", "E1", "07:00", "food", 60, {
      expiresAt: localTimestamp(date, "10:00"),
      text:
        (state.showWeek ? `${calc.weeks} + ${calc.days} · ` : "") +
        careMessage("A1", english).text +
        " " +
        (care.breakfastPreference ? `${care.breakfastPreference} · ` : "") +
        careMessage("E1", english).text,
    });
  for (const time of ["13:00", "20:00"])
    if (
      (time === "13:00"
        ? [day.breakfast, day.lunch]
        : [day.breakfast, day.lunch, day.dinner]
      ).some((status) => status === "unrecorded" || status === "later")
    )
      add(`meals:${time}`, "A2", time, "food", 35);
  if (!state.wellbeing.some((log) => log.date === date && log.note))
    add("note", "A3", "21:00", "sleep", 15);
  if (care.waterEnabled)
    for (const time of care.waterTimes)
      add(`water:${time}`, "A4", time, "water", 50);
  if (care.nutsEnabled && !day.nuts) add("nuts", "A5", "10:30", "food", 30);
  if (care.stageEnabled) {
    const stage =
      calc.weeks >= 13
        ? "B3"
        : calc.weeks >= 8
          ? "B2"
          : calc.weeks >= 5 && calc.weeks <= 7
            ? "B1"
            : null;
    if (stage && !state.onceShown.includes(`care:${stage}`))
      add(stage, stage, "08:00", "checkup", 65, {
        once: true,
        expiresAt: localTimestamp(date, "21:00"),
        text:
          (state.showWeek ? `${calc.weeks} + ${calc.days} · ` : "") +
          careMessage(stage, english).text,
      });
    if (!state.onceShown.includes(`care:week:${calc.weeks}`))
      add(`week:${calc.weeks}`, "C2", "08:30", "body", 45, {
        once: true,
        expiresAt: localTimestamp(date, "21:00"),
        text:
          (state.showWeek ? `${calc.weeks} + ${calc.days} · ` : "") +
          careMessage("C2", english).text,
      });
  }
  if (!state.onceShown.includes("care:I2"))
    add("I2", "I2", "09:00", "checkup", 40, {
      once: true,
      expiresAt: localTimestamp(date, "21:00"),
    });
  if (
    now.getDay() === 0 &&
    care.weeklyEnabled &&
    careWeek(state, date).loggedDays > 0
  ) {
    const week = careWeek(state, date);
    add(`week-report:${week.start}`, "F1", "20:00", "body", 55, {
      text: `${english ? "Logged days" : "记录天数"} ${week.loggedDays} · ${english ? "Water" : "饮水"} ${week.water} · ${english ? "Breakfast" : "早餐记录"} ${week.breakfastDays} · ${state.showWeek ? `${calc.weeks + 1} · ` : ""}${careMessage("F2", english).text}`,
    });
  }
  if (
    care.familyEnabled &&
    !care.familyTasks.some((task) => task.date === date)
  )
    add("family", "G1", "19:30", "work", 15);
  for (const event of care.events.filter(
    (event) => localDate(new Date(event.at)) === date,
  )) {
    const message = careMessage(event.ref, english);
    if (event.ref === "D4") {
      if (
        at < localTimestamp(date, "18:30") ||
        !["unrecorded", "later"].includes(day.dinner)
      )
        continue;
      if (care.avoidFoods) message.text += " · " + care.avoidFoods;
    }
    const recent = state.records.filter(
      (record) =>
        record.itemId === `care:${event.ref}` &&
        at - record.shownAt < 7 * 86400000 &&
        at >= record.shownAt,
    );
    if (
      (event.ref === "H1" &&
        recent.some((record) => at - record.shownAt < 86400000)) ||
      (event.ref === "H3" && recent.length >= 2)
    )
      continue;
    const todayCount = recent.filter(
      (record) =>
        record.date === date &&
        (event.ref !== "D2" ||
          new Date(record.shownAt).getHours() < 12 ===
            new Date(event.at).getHours() < 12),
    ).length;
    if (todayCount >= (event.ref === "D1" ? 2 : 1)) continue;
    candidates.push({
      key: `${date}:care:event:${event.id}`,
      itemId: `care:${event.ref}`,
      group:
        event.ref === "H1" ? "mood" : event.ref === "I3" ? "safety" : "body",
      slotId: "daily",
      date,
      ...message,
      scheduledAt: event.at,
      expiresAt: event.at + 2 * 60 * 60_000,
      priority: event.ref === "I3" ? 80 : 60,
    });
  }
  return candidates
    .filter(
      (item) => at >= item.scheduledAt && at <= (item.expiresAt ?? Infinity),
    )
    .map((item) => renderCareReminder(state, item, english));
}
