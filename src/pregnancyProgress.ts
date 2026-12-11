import { localDate } from "./pregnancyDates";
import type { PregnancyState } from "./pregnancyTypes";
import { careDay } from "./pregnancyCareState";
import { isLifestyleReminder } from "./pregnancyCareScheduler";

export function completedPregnancyTasks(
  state: PregnancyState,
  date = localDate(),
): number {
  const facts = careDay(state, date);
  const factCount =
    [facts.breakfast, facts.lunch, facts.dinner].filter(
      (status) => status === "eaten",
    ).length +
    facts.water +
    Number(facts.nuts);
  return (
    factCount +
    state.records.filter(
      (record) =>
        record.date === date &&
        record.status === "done" &&
        record.itemId !== "wrapup" &&
        !record.itemId.startsWith('setup:') && !record.itemId.startsWith('workday:') &&
        record.itemId !== "care:breakfast" &&
        record.itemId !== "care:nuts" &&
        !record.itemId.startsWith("care:water:"),
    ).length
  );
}
export function dismissPregnancyItem(
  state: PregnancyState,
  itemId: string,
  source: "hud" | "settings",
  date = localDate(),
): void {
  if (!state.disabledItems.includes(itemId)) state.disabledItems.push(itemId);
  state.disabledMeta = state.disabledMeta.filter(
    (item) => item.itemId !== itemId,
  );
  state.disabledMeta.push({ itemId, date, source });
}
export function resetPregnancyToday(
  state: PregnancyState,
  date = localDate(),
): void {
  // Never erase medication/appointment confirmations through a lifestyle reset.
  state.records = state.records.filter(
    (record) => record.date !== date || !isLifestyleReminder(record.itemId),
  );
  state.lastInteractionAt = Date.now();
}
