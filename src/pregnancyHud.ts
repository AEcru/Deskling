import { getActiveLocale } from "./i18n";
import { pregnancyClient } from "./pregnancyClient";
import { pc } from "./pregnancyCopy";
import {
  completedPregnancyTasks,
  dismissPregnancyItem,
} from "./pregnancyProgress";
import { pregnancyCatalog } from "./pregnancyCatalog";
import { renderCareReminder } from "./pregnancyCareScheduler";
import { careDay } from "./pregnancyCareState";
import { careReference } from "./pregnancyCareCatalog";
import {
  nextPregnancyReminder,
  recordReminderShown,
  inQuietHours,
} from "./pregnancyScheduler";
import {
  localDate,
  localTimestamp,
  pregnancyCalculation,
} from "./pregnancyDates";
import type { PregnancyReminder, PregnancyState } from "./pregnancyTypes";
import { inPregnancyWorkday } from './pregnancyWorkday';
import { openPregnancySettings } from './pregnancySettingsLink';

/** A controller for the existing HUD, without a second window or a second pointer rectangle. */
export class PregnancyHud {
  private state: PregnancyState | null = null;
  private active: PregnancyReminder | null = null;
  private visibleSince = 0;
  private saving = false;
  private error = false;
  private disposed = false;
  private confirmDisable = false;
  private feedbackUntil = 0;
  private feedbackDate = "";
  private generation: number | null = null;
  private readonly dismissButton = document.createElement("button");
  private readonly stopSetup=document.createElement('button');
  private readonly unsubscribe: () => void;
  private readonly title = document.createElement("strong");
  private readonly body = document.createElement("span");
  private readonly copy = document.createElement('div');
  private readonly actions = document.createElement("div");
  readonly element = document.createElement("section");
  private english(): boolean {
    return !getActiveLocale().startsWith("zh");
  }
  private configuration(state: PregnancyState | null): string {
    if (!state) return "";
    const {
      records: _records,
      lastInteractionAt: _interaction,
      wellbeing: _wellbeing,
      onceShown: _onceShown,
      celebratedDate: _celebratedDate,
      ...settings
    } = state;
    const {
      days: _days,
      events: _events,
      questions: _questions,
      familyTasks: _tasks,
      ...careSettings
    } = settings.care;
    return JSON.stringify({ ...settings, care: careSettings });
  }
  constructor(
    private readonly refresh: () => void,
    private readonly onDone: (celebrate: boolean) => void,
  ) {
    this.element.className = "pregnancy-hud";
    this.element.hidden = true;
    this.copy.tabIndex = 0;
    this.copy.className = 'reminder-hud-copy';
    this.actions.className = "pregnancy-hud-actions";
    for (const [action, label] of [
      ["done", "完成"],
      ["snooze", "稍后"],
    ] as const) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.dataset.action = action;
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        void this.finish(action);
      });
      this.actions.append(button);
    }
    this.dismissButton.type = "button";
    this.dismissButton.className = "pregnancy-hud-menu";
    this.dismissButton.textContent = "⋯";
    this.dismissButton.addEventListener("click", (event) => {
      event.stopPropagation();
      if (!this.saving) {
        this.confirmDisable = !this.confirmDisable;
        this.refresh();
      }
    });
    this.copy.append(this.title, this.body);
    this.stopSetup.type='button';this.stopSetup.onclick=event=>{event.stopPropagation();if(!this.active||this.saving)return;const id=this.active.itemId;this.saving=true;void pregnancyClient.update(state=>dismissPregnancyItem(state,id,'hud')).then(()=>{this.active=null;}).catch(()=>{this.error=true;}).finally(()=>{this.saving=false;this.refresh();});};
    this.actions.append(this.stopSetup);
    this.element.append(
      this.copy,
      this.dismissButton,
      this.actions,
    );
    this.unsubscribe = pregnancyClient.subscribe((state, error) => {
      const completed =
        state &&
        this.state &&
        this.generation === pregnancyClient.generation &&
        (completedPregnancyTasks(state) > completedPregnancyTasks(this.state) ||
          state.records.some(
            (record) =>
              record.date === localDate() &&
              record.status === "done" &&
              record.itemId !== "wrapup" &&
              !record.itemId.startsWith('setup:') && !record.itemId.startsWith('workday:') &&
              this.state?.records.find(
                (previous) => previous.key === record.key,
              )?.status !== "done",
          ));
      if (this.generation !== pregnancyClient.generation) {
        this.active = null;
        this.feedbackUntil = 0;
      }
      if (
        this.active &&
        this.state?.records.some((record) => record.key === this.active?.key) &&
        !state?.records.some((record) => record.key === this.active?.key)
      )
        this.active = null;
      this.generation = pregnancyClient.generation;
      if (this.configuration(this.state) !== this.configuration(state))
        this.active = null;
      this.state = error ? null : state;
      if (completed && this.state?.enabled) void this.showCompletionFeedback();
      if (
        this.active &&
        (!state?.enabled ||
          state.pausedDate === localDate() ||
          state.disabledItems.includes(this.active.itemId) ||
          state.disabledGroups.includes(this.active.group) ||
          state.records.some(
            (record) =>
              record.key === this.active?.key &&
              (record.status !== "shown" || record.snoozeUntil > Date.now()),
          ))
      )
        this.active = null;
      this.refresh();
    });
  }
  wantsDisplay(now = new Date(), canStart = true, held = false): boolean {
    if (
      !this.state?.enabled ||
      this.state.pausedDate === localDate(now) ||
      inQuietHours(this.state, now)
      || this.state.workday.enabled&&!inPregnancyWorkday(this.state,now)
    ) {
      this.active = null;
      this.feedbackUntil = 0;
      return false;
    }
    if (
      this.feedbackUntil > now.getTime() &&
      this.feedbackDate === localDate(now)
    )
      return true;
    if (this.active && this.active.date !== localDate(now)) this.active = null;
    if(this.active?.itemId.startsWith('setup:')&&this.state){const s=this.state;const configured=this.active.itemId==='setup:workday'?s.workday.configured:Boolean(s.profile.method==='lmp'?s.profile.lmp:s.profile.method==='due'?s.profile.dueDate:s.profile.anchorDate);if(configured)this.active=null;}
    if (this.active?.itemId.startsWith("care:")) {
      const ref = careReference(this.active.itemId),
        day = careDay(this.state, localDate(now));
      if (
        !this.state.care.enabled ||
        (ref === "E1" && ["eaten", "skip"].includes(day.breakfast)) ||
        (ref === "A5" && day.nuts) ||
        (ref === "A3" &&
          this.state.wellbeing.some(
            (log) => log.date === localDate(now) && log.note,
          )) ||
        (ref === "G1" &&
          this.state.care.familyTasks.some(
            (task) => task.date === localDate(now),
          ))
      )
        this.active = null;
    }
    if (
      this.active?.expiresAt !== undefined &&
      now.getTime() >= this.active.expiresAt
    )
      this.active = null;
    if (this.active && /^S\d{3}$/.test(this.active.itemId)) {
      const slot = this.state.slots.find(
        (slot) => slot.id === this.active?.slotId && slot.enabled,
      );
      if (
        !slot ||
        now.getTime() < localTimestamp(localDate(now), slot.start) ||
        now.getTime() >= localTimestamp(localDate(now), slot.end)
      )
        this.active = null;
    }
    if (this.active?.itemId.startsWith("appointment:")) {
      const appointment = this.state.appointments.find(
        (item) => `appointment:${item.id}` === this.active?.itemId,
      );
      if (
        !appointment ||
        now.getTime() >= localTimestamp(appointment.date, appointment.time)
      )
        this.active = null;
    }
    if (
      this.active &&
      this.active.expiresAt === undefined &&
      now.getTime() - this.active.scheduledAt > 6 * 60 * 60_000
    )
      this.active = null;
    if (
      this.active &&
      this.visibleSince &&
      now.getTime() - this.visibleSince > 20_000 &&
      !this.confirmDisable &&
      !held &&
      !this.element.matches(":hover,:focus-within")
    )
      this.active = null;
    if (!this.active && !this.saving) {
      if (!canStart) return false;
      this.active = nextPregnancyReminder(this.state, now, this.english());
      this.visibleSince = 0;
      this.confirmDisable = false;
    }
    if (this.active && !this.visibleSince && !canStart) return false;
    return Boolean(this.active);
  }
  paint(visible: boolean): void {
    if (
      visible &&
      this.state &&
      this.feedbackUntil > Date.now() &&
      this.feedbackDate === localDate()
    ) {
      this.element.hidden = false;
      this.title.textContent = `${pc("completed")} ${completedPregnancyTasks(this.state)}`;
      let detail = localDate();
      if (this.state.showWeek) {
        try {
          const c = pregnancyCalculation(this.state.profile);
          detail = `${c.weeks} ${pc("weekUnit")} + ${c.days} ${pc("dayUnit")}`;
        } catch {}
      }
      this.body.textContent = detail;
      this.element.setAttribute("aria-label", `${this.title.textContent} · ${detail}`);
      this.actions.hidden = true;
      this.dismissButton.hidden = true;
      return;
    }
    this.element.hidden = !visible || !this.active;
    if (this.element.hidden || !this.active) return;
    this.actions.hidden = false;
    this.dismissButton.hidden = false;
    this.dismissButton.disabled = this.saving;
    this.dismissButton.title = pc("disable");
    this.dismissButton.setAttribute("aria-label", pc("disable"));
    const reminder =
      this.active.itemId.startsWith("care:") && this.state
        ? renderCareReminder(this.state, this.active, this.english())
        : this.active;
    const item = pregnancyCatalog.find((item) => item.id === reminder.itemId);
    const title =
      reminder.itemId === "wrapup"
        ? pc("wrapupEnabled")
        : reminder.itemId.startsWith("prepare:")
          ? pc("preparation")
          : reminder.itemId === "folic"
            ? pc("folic")
            : item
              ? this.english()
                ? item.enTitle
                : item.title
              : reminder.title;
    const text =
      reminder.itemId === "wrapup"
        ? `${pc("completed")} ${this.state ? completedPregnancyTasks(this.state) : 0}`
        : reminder.itemId === "folic"
          ? pc("folicHint")
          : item
            ? this.english()
              ? item.enText
              : item.text
            : reminder.text;
    if (this.title.textContent !== title) this.title.textContent = title;
    const body = this.error
      ? pc("error")
      : reminder.itemId === "folic"
        ? pc("hudFolic").replace(
            "{minutes}",
            String(this.state?.folicDelay ?? 30),
          )
        : text;
    const content = this.confirmDisable ? pc("disable") : body;
    if (this.body.textContent !== content) {
      this.body.textContent = content;
      this.copy.scrollTop = 0;
    }
    if (this.confirmDisable) {
      this.element.setAttribute("aria-label", `${title} · ${pc("confirmDisable")}`);
    } else {
      this.element.setAttribute("aria-label", `${title}. ${text}`);
    }
    for (const button of this.actions.querySelectorAll("button")) {
      if(button===this.stopSetup){button.hidden=!reminder.itemId.startsWith('setup:');button.textContent=this.english()?'Do not remind again':'不再提示';button.disabled=this.saving;continue;}
      button.textContent =
        button.dataset.action === "done"
          ? pc(
              this.confirmDisable
                ? "confirm"
                : this.active?.itemId === "care:breakfast" ||
                    this.active?.itemId === "care:nuts"
                  ? "ate"
                  : this.active?.itemId.startsWith("care:water:")
                    ? "drank"
                    : "done",
            )
          : pc(this.confirmDisable ? "cancel" : "later");
      if(!this.confirmDisable&&button.dataset.action==='done'&&reminder.itemId.startsWith('setup:'))button.textContent=this.english()?'Open settings':'去设置';
      if(!this.confirmDisable&&button.dataset.action==='done'&&reminder.itemId==='workday:goodbye')button.textContent=this.english()?'Got it':'知道了';
      button.title = button.textContent;
      button.disabled = this.saving;
    }
    if (!this.visibleSince && !this.saving) {
      this.visibleSince = Date.now();
      this.saving = true;
      const configuration = this.configuration(this.state);
      void pregnancyClient
        .update((state) => {
          // A settings edit can cancel the reminder while the native save is in flight.
          if (
            !state.enabled ||
            state.pausedDate === localDate() ||
            this.configuration(state) !== configuration ||
            reminder.date !== localDate()
          )
            return;
          recordReminderShown(state, reminder);
        })
        .catch(() => {
          this.error = true;
          this.active = null;
        })
        .finally(() => {
          this.saving = false;
          if (!this.disposed) this.refresh();
        });
    }
  }
  private async finish(action: "done" | "snooze"): Promise<void> {
    if (!this.active || this.saving) return;
    const reminder = this.active;
    this.saving = true;
    this.error = false;
    try {
      if (this.confirmDisable) {
        if (action === "done") {
          await pregnancyClient.update((state) =>
            dismissPregnancyItem(state, reminder.itemId, "hud"),
          );
          this.active = null;
        }
        this.confirmDisable = false;
      } else {
        if(action==='done'&&reminder.itemId.startsWith('setup:'))await openPregnancySettings(reminder.itemId==='setup:profile'?'profile':'workday');
        await pregnancyClient.action(reminder,action==='done'&&(reminder.itemId.startsWith('setup:')||reminder.itemId.startsWith('workday:'))?'skip':action);
        this.active = null;
      }
    } catch {
      this.error = true;
    } finally {
      this.saving = false;
      if (!this.disposed) this.refresh();
    }
  }
  private async showCompletionFeedback(): Promise<void> {
    if (!this.state) return;
    this.feedbackDate = localDate();
    this.feedbackUntil = Date.now() + 3000;
    let celebrate = false;
    const today = this.feedbackDate;
    try {
      if (
        completedPregnancyTasks(this.state) >= 3 &&
        this.state.celebratedDate !== today
      )
        await pregnancyClient.update((state) => {
          celebrate = false;
          if (
            state.enabled &&
            state.celebratedDate !== today &&
            completedPregnancyTasks(state) >= 3
          ) {
            state.celebratedDate = today;
            celebrate = true;
          }
        });
      if (!this.disposed && this.state?.enabled && this.state.gentleFeedback)
        this.onDone(celebrate);
    } catch {
      /* The completion is already saved; a failed optional animation must not undo it. */
    }
    if (!this.disposed) this.refresh();
  }
  dispose(): void {
    this.disposed = true;
    this.unsubscribe();
    this.element.remove();
  }
}
