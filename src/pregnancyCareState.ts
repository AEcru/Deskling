import {
  dateOrdinal,
  localDate,
  timeMinutes,
  addCalendarDays,
  pregnancyCalculation,
  localTimestamp,
} from "./pregnancyDates";
import type {
  PregnancyCare,
  PregnancyCareDay,
  PregnancyState,
  PregnancyCareFact,
  PregnancyMealStatus,
} from "./pregnancyTypes";

export const CARE_CONTEXTS = [
  "D1",
  "D2",
  "D3",
  "D4",
  "D5",
  "E2",
  "G3",
  "H1",
  "H2",
  "H3",
  "I3",
];
export function defaultPregnancyCare(): PregnancyCare {
  return {
    enabled: true,
    waterEnabled: true,
    nutsEnabled: true,
    weeklyEnabled: true,
    familyEnabled: true,
    stageEnabled: true,
    waterTimes: ["09:30", "13:00", "15:30"],
    breakfastPreference: "",
    avoidFoods: "",
    days: [],
    events: [],
    questions: [],
    familyTasks: [],
  };
}
export function careDay(
  state: PregnancyState,
  date = localDate(),
): PregnancyCareDay {
  return (
    state.care.days.find((day) => day.date === date) ?? {
      date,
      breakfast: "unrecorded",
      lunch: "unrecorded",
      dinner: "unrecorded",
      water: 0,
      nuts: false,
      nauseaCount: null,
      waterEntries: [],
      waterBase: 0,
      breakfastToken: "",
      lunchToken: "",
      dinnerToken: "",
      nutsToken: "",
    }
  );
}
export function updateCareDay(
  state: PregnancyState,
  change: (day: PregnancyCareDay) => void,
  date = localDate(),
): void {
  let day = state.care.days.find((day) => day.date === date);
  if (!day) {
    day = careDay(state, date);
    state.care.days.push(day);
  }
  change(day);
}
export function careWeek(state: PregnancyState, today = localDate()) {
  const ordinal = dateOrdinal(today),
    weekday = new Date(ordinal * 86400000).getUTCDay();
  const start = addCalendarDays(today, -((weekday + 6) % 7));
  const days = state.care.days.filter(
    (day) => day.date >= start && day.date <= today,
  );
  const logged = new Set(
    days
      .filter(
        (day) =>
          [day.breakfast, day.lunch, day.dinner].some(
            (status) => status === "eaten",
          ) ||
          day.water ||
          day.nuts ||
          day.nauseaCount !== null,
      )
      .map((day) => day.date),
  );
  for (const log of state.wellbeing)
    if (
      log.date >= start &&
      log.date <= today &&
      (log.weight || log.sleep || log.mood || log.note)
    )
      logged.add(log.date);
  return {
    start,
    loggedDays: logged.size,
    water: days.reduce((n, day) => n + day.water, 0),
    breakfastDays: days.filter((day) => day.breakfast === "eaten").length,
  };
}
export function nextCareAppointment(state: PregnancyState, now = new Date()) {
  return (
    state.appointments
      .filter((visit) => localTimestamp(visit.date, visit.time) > now.getTime())
      .slice()
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0] ??
    null
  );
}
export function completeCareReminder(
  state: PregnancyState,
  itemId: string,
  date: string,
  key = itemId,
): PregnancyCareFact | undefined {
  if (
    itemId !== "care:breakfast" &&
    itemId !== "care:nuts" &&
    !itemId.startsWith("care:water:")
  )
    return undefined;
  let fact: PregnancyCareFact | undefined;
  const token = `r:${key}`;
  updateCareDay(
    state,
    (day) => {
      if (itemId.startsWith("care:water:")) {
        if (!day.waterEntries.includes(token) && day.water < 1000) {
          day.waterEntries.push(token);
          fact = { kind: "water", token };
        }
        day.water = (day.waterBase ?? 0) + day.waterEntries.length;
      }
      if (itemId === "care:breakfast" && day.breakfast !== "eaten") {
        fact = { kind: "breakfast", token, previous: day.breakfast };
        day.breakfast = "eaten";
        day.breakfastToken = token;
      }
      if (itemId === "care:nuts" && !day.nuts) {
        fact = { kind: "nuts", token };
        day.nuts = true;
        day.nutsToken = token;
      }
    },
    date,
  );
  return fact;
}
export function undoCareFact(
  state: PregnancyState,
  fact: PregnancyCareFact | undefined,
  date = localDate(),
): void {
  if (!fact) return;
  updateCareDay(
    state,
    (day) => {
      if (fact.kind === "water") {
        day.waterEntries = day.waterEntries.filter(
          (token) => token !== fact.token,
        );
        day.water = (day.waterBase ?? 0) + day.waterEntries.length;
      }
      if (fact.kind === "breakfast" && day.breakfastToken === fact.token) {
        day.breakfast = fact.previous ?? "unrecorded";
        day.breakfastToken = "";
      }
      if (fact.kind === "nuts" && day.nutsToken === fact.token) {
        day.nuts = false;
        day.nutsToken = "";
      }
    },
    date,
  );
}
export function setCareMeal(
  state: PregnancyState,
  meal: "breakfast" | "lunch" | "dinner",
  status: PregnancyMealStatus,
  date = localDate(),
): void {
  updateCareDay(
    state,
    (day) => {
      day[meal] = status;
      day[`${meal}Token`] =
        `m:${crypto.randomUUID?.() ?? Date.now() + "-" + Math.random()}`;
    },
    date,
  );
  if (meal === "breakfast" && status === "eaten")
    for (const record of state.records)
      if (
        record.date === date &&
        record.itemId === "care:breakfast" &&
        record.status === "shown"
      ) {
        record.status = "done";
        record.completedAt = Date.now();
        record.snoozeUntil = 0;
        delete record.fact;
      }
}
export function setCareNuts(
  state: PregnancyState,
  value: boolean,
  date = localDate(),
): void {
  updateCareDay(
    state,
    (day) => {
      day.nuts = value;
      day.nutsToken = `m:${crypto.randomUUID?.() ?? Date.now() + "-" + Math.random()}`;
    },
    date,
  );
  if (value)
    for (const record of state.records)
      if (
        record.date === date &&
        record.itemId === "care:nuts" &&
        record.status === "shown"
      ) {
        record.status = "done";
        record.completedAt = Date.now();
        record.snoozeUntil = 0;
        delete record.fact;
      }
}
export function recordCareWater(
  state: PregnancyState,
  delta: 1 | -1,
  date = localDate(),
): void {
  const pending =
    delta === 1
      ? state.records
          .filter(
            (record) =>
              record.date === date &&
              record.status === "shown" &&
              record.itemId.startsWith("care:water:"),
          )
          .sort((a, b) => b.shownAt - a.shownAt)[0]
      : undefined;
  if (pending) {
    pending.fact = completeCareReminder(
      state,
      pending.itemId,
      date,
      pending.key,
    );
    pending.status = "done";
    pending.completedAt = Date.now();
    pending.snoozeUntil = 0;
    return;
  }
  updateCareDay(
    state,
    (day) => {
      if (delta === 1 && day.water < 1000)
        day.waterEntries.push(
          `m:${crypto.randomUUID?.() ?? Date.now() + "-" + Math.random()}`,
        );
      if (delta === -1) {
        if (day.waterEntries.length) day.waterEntries.pop();
        else day.waterBase = Math.max(0, (day.waterBase ?? 0) - 1);
      }
      day.water = (day.waterBase ?? 0) + day.waterEntries.length;
    },
    date,
  );
}
export function validatePregnancyCare(care: PregnancyCare): void {
  const require = (condition: unknown) => {
    if (!condition) throw new Error("invalidData");
  };
  const text = (value: unknown, max: number) =>
    typeof value === "string" &&
    value.length <= max &&
    !/[\u0000-\u001f\u007f-\u009f]/.test(value);
  require(care && typeof care === "object" && Object.keys(care).length === 13);
  for (const key of [
    "enabled",
    "waterEnabled",
    "nutsEnabled",
    "weeklyEnabled",
    "familyEnabled",
    "stageEnabled",
  ] as const)
    require(typeof care[key] === "boolean");
  require(
    Array.isArray(care.waterTimes) &&
      care.waterTimes.length >= 3 &&
      care.waterTimes.length <= 5 &&
      new Set(care.waterTimes).size === care.waterTimes.length,
  );
  care.waterTimes.forEach(timeMinutes);
  require(text(care.breakfastPreference, 160) && text(care.avoidFoods, 160));
  require(Array.isArray(care.days) && care.days.length <= 90);
  const dates = new Set<string>();
  for (const day of care.days) {
    if (
      day.waterEntries === undefined &&
      Number.isInteger(day.water) &&
      day.water >= 0 &&
      day.water <= 1000
    ) {
      require(day.waterBase === undefined);
      day.waterBase = day.water;
      day.waterEntries = [];
    }
    if (day.waterBase === undefined) day.waterBase = 0;
    for (const key of [
      "breakfastToken",
      "lunchToken",
      "dinnerToken",
      "nutsToken",
    ] as const)
      if (day[key] === undefined) day[key] = "";
    require(
      Array.isArray(day.waterEntries) &&
        Number.isInteger(day.waterBase) &&
        day.waterBase >= 0 &&
        day.waterBase <= 1000 &&
        day.waterEntries.length + day.waterBase === day.water &&
        new Set(day.waterEntries).size === day.waterEntries.length &&
        day.waterEntries.every((token) => text(token, 200)) &&
        ["breakfastToken", "lunchToken", "dinnerToken", "nutsToken"].every(
          (key) => text(day[key as "breakfastToken"], 200),
        ),
    );
    dateOrdinal(day.date);
    require(!dates.has(day.date));
    dates.add(day.date);
    require(
      ["breakfast", "lunch", "dinner"].every((key) =>
        ["unrecorded", "eaten", "later", "skip"].includes(
          day[key as "breakfast"],
        ),
      ) &&
        Number.isInteger(day.water) &&
        day.water >= 0 &&
        day.water <= 1000 &&
        typeof day.nuts === "boolean" &&
        (day.nauseaCount === null ||
          (Number.isInteger(day.nauseaCount) &&
            day.nauseaCount >= 0 &&
            day.nauseaCount <= 100)),
    );
  }
  require(Array.isArray(care.events) && care.events.length <= 200);
  const ids = new Set<string>();
  for (const event of care.events) {
    require(
      text(event.id, 80) &&
        event.id &&
        !ids.has(event.id) &&
        CARE_CONTEXTS.includes(event.ref) &&
        Number.isInteger(event.at) &&
        event.at >= 0 &&
        event.at <= 9e12,
    );
    ids.add(event.id);
  }
  for (const [list, limit] of [
    [care.questions, 100],
    [care.familyTasks, 90],
  ] as const) {
    require(Array.isArray(list) && list.length <= limit);
    ids.clear();
    for (const item of list) {
      require(
        text(item.id, 80) &&
          item.id &&
          !ids.has(item.id) &&
          text(item.text, 240) &&
          item.text.trim() &&
          typeof item.done === "boolean",
      );
      dateOrdinal(item.date);
      ids.add(item.id);
      if (list === care.questions)
        require(text((item as { appointmentId?: string }).appointmentId, 80));
    }
  }
}
export function trimPregnancyCare(
  state: PregnancyState,
  today = localDate(),
): void {
  const cutoff = addCalendarDays(today, -89);
  state.care.days = state.care.days
    .filter((day) => day.date >= cutoff)
    .slice(-90);
  state.care.events = state.care.events
    .filter((event) => localDate(new Date(event.at)) >= cutoff)
    .slice(-200);
  state.care.familyTasks = state.care.familyTasks
    .filter((task) => task.date >= cutoff)
    .slice(-90);
}
