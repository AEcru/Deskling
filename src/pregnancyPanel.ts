import { onLocaleChange, onLocaleLoaded, getActiveLocale } from "./i18n";
import { pc, pregnancyGroupName, pregnancySlotName } from "./pregnancyCopy";
import { pregnancyClient } from "./pregnancyClient";
import { careMessage, careReference } from "./pregnancyCareCatalog";
import { setCareMeal } from "./pregnancyCareState";
import { mountPregnancyCarePanel } from "./pregnancyCarePanel";
import { mountPregnancyWorkdayPanel } from './pregnancyWorkdayPanel';
import { workdayItemName } from './pregnancyWorkday';
import { focusPendingPregnancySettings, openPregnancySettings } from './pregnancySettingsLink';
import {
  completedPregnancyTasks,
  dismissPregnancyItem,
  resetPregnancyToday,
} from "./pregnancyProgress";
import { pregnancyCatalog } from "./pregnancyCatalog";
import {
  localDate,
  pregnancyCalculation,
  timeMinutes,
  dateOrdinal,
} from "./pregnancyDates";
import {
  defaultPregnancyState,
  PREGNANCY_GROUPS,
  validatePregnancyState,
} from "./pregnancyState";
import type {
  PregnancyState,
  PregnancyProfile,
  PregnancyReminder,
  PregnancyRecord,
} from "./pregnancyTypes";
import "./pregnancy.css";

export function mountPregnancyPanel(): void {
  const host = document.querySelector<HTMLElement>(
    '[data-tab-panel="interact"]',
  );
  if (!host || document.getElementById("pregnancy-card")) return;
  const card = document.createElement("section");
  card.id = "pregnancy-card";
  card.className = "menu-card pregnancy-card";
  const input = (key: string, type: string, extra = "") =>
    `<label><span data-pc="${key}"></span><input name="${key}" type="${type}" ${extra}></label>`;
  const check = (key: string) =>
    `<label class="pregnancy-check"><input name="${key}" type="checkbox"><span data-pc="${key}"></span></label>`;
  card.innerHTML = `
    <header class="pregnancy-head"><h2 data-pc="title"></h2><label class="pregnancy-check"><input data-mode type="checkbox" role="switch"><span data-value="mode"></span></label></header>
    <p class="pregnancy-summary" data-value="summary"></p><p class="pregnancy-hint" data-pc="hudHint"></p>
    <div class="pregnancy-loading" aria-hidden="true"></div>
    <details data-section="profile" open><summary data-pc="profile"></summary>
      <form data-form="profile"><div class="pregnancy-grid">
        <label class="pregnancy-wide"><span data-pc="method"></span><select name="method"><option value="lmp" data-pc="lmp"></option><option value="due" data-pc="due"></option><option value="known" data-pc="known"></option></select></label>
        <div data-method="lmp" class="pregnancy-wide pregnancy-grid">${input("periodDate", "date", "required")}${input("cycle", "number", 'min="21" max="45" step="1" required')}</div>
        <div data-method="due" class="pregnancy-wide">${input("dueDate", "date", "required")}</div>
        <div data-method="known" class="pregnancy-wide pregnancy-grid">${input("anchor", "date", "required")}${input("weeks", "number", 'min="0" max="42" step="1" required')}${input("days", "number", 'min="0" max="6" step="1" required')}</div>
      </div><p class="pregnancy-summary" data-value="calculation"></p><p class="pregnancy-hint" data-pc="estimate"></p><button type="submit" data-pc="save"></button></form>
    </details>
    <details><summary data-pc="folic"></summary><form data-form="folic">${check("folic")}
      <div class="pregnancy-grid">${input("breakfast", "time", "required")}${input("delay", "number", 'min="0" max="180" step="1" required')}</div>
      <p class="pregnancy-hint" data-pc="folicHint"></p><div class="pregnancy-actions"><button type="submit" data-pc="save"></button><button type="button" data-action="breakfast" data-pc="breakfastNow"></button><button type="button" data-action="folicDone" data-pc="takenToday"></button></div></form>
    </details>
    <details><summary data-pc="schedule"></summary><form data-form="schedule"><div class="pregnancy-grid">
      ${input("dailyCap", "number", 'min="0" max="10" step="1" required')}${input("slotCap", "number", 'min="1" max="5" step="1" required')}${input("cooldown", "number", 'min="5" max="180" step="1" required')}${input("snooze", "number", 'min="1" max="120" step="1" required')}${input("quietStart", "time", "required")}${input("quietEnd", "time", "required")}
      </div>${check("weekVisible")}${check("gentle")}${check("wrapupEnabled")}${check("wellbeingExtra")}<button type="submit" data-pc="save"></button></form>
      <div class="pregnancy-actions"><button type="button" data-action="pause"></button><button type="button" data-action="reduce" data-pc="reduce"></button><button type="button" data-action="end" data-pc="endPregnancy"></button></div>
    </details>
    <details><summary data-pc="slots"></summary><form data-form="slots"><div data-list="slots"></div><div class="pregnancy-actions"><button type="submit" data-pc="save"></button><button type="button" data-action="resetSlots" data-pc="resetSlots"></button></div></form></details>
    <details><summary data-pc="groups"></summary><div data-list="groups"></div></details>
    <details open><summary data-pc="today"></summary><button type="button" data-action="resetToday" data-pc="resetToday"></button><div data-list="records"></div></details>
    <details><summary data-pc="hidden"></summary><div data-list="hidden"></div></details>
    <details><summary data-pc="appointments"></summary><form data-form="appointments"><div class="pregnancy-grid">
      ${input("appointmentTitle", "text", 'maxlength="40" required')}${input("date", "date", "required")}${input("time", "time", "required")}${input("preparation", "text", 'maxlength="160"')}
      </div><button type="submit" data-pc="add"></button><button type="button" data-action="cancelAppointment" data-pc="cancel" hidden></button></form><div data-list="appointments"></div></details>
    <details><summary data-pc="wellbeing"></summary><p data-value="wellbeingDate"></p><form data-form="wellbeing"><div class="pregnancy-grid">
      ${input("weight", "number", 'min="20" max="350" step="0.1"')}${input("sleep", "number", 'min="0" max="24" step="0.1"')}
      <label><span data-pc="mood"></span><select name="mood"><option value="">—</option>${["good", "calm", "low", "anxious"].map((m) => `<option value="${m}" data-pc="${m}"></option>`).join("")}</select></label><label><span data-pc="note"></span><textarea name="note" maxlength="160" rows="3"></textarea></label>
      </div><button type="submit" data-pc="save"></button><button type="button" data-action="cancelWellbeing" data-pc="cancel"></button></form><div data-list="wellbeing"></div></details>
    <details><summary data-pc="privacy"></summary><div class="pregnancy-actions"><button type="button" data-action="export" data-pc="export"></button><button type="button" data-action="import" data-pc="import"></button><button type="button" data-action="clear" data-pc="clear"></button></div><input type="file" accept="application/json,.json" data-import hidden></details>
    <div class="pregnancy-confirm" data-confirm hidden></div><p class="pregnancy-status" role="status" aria-live="polite"></p>`;
  host.append(card);
  const find = <T extends HTMLElement>(selector: string) =>
    card.querySelector<T>(selector)!;
  const form = (name: string) => find<HTMLFormElement>(`[data-form="${name}"]`);
  const field = (name: string, key: string) =>
    form(name).querySelector<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >(`[name="${key}"]`)!;
  const number = (name: string, key: string) => Number(field(name, key).value);
  let state: PregnancyState | null = null,
    busy = false,
    error = "",
    message = "",
    editingAppointment = "";
  const dirty = new Set<string>();
  let wellbeingDate = localDate();
  let generation: number | null = null;
  const status = find<HTMLElement>(".pregnancy-status");
  function confirmAction(key: string, action: () => void): void {
    const box = find<HTMLElement>("[data-confirm]");
    box.replaceChildren();
    box.hidden = false;
    const text = document.createElement("p");
    text.textContent = pc(key);
    box.append(text);
    for (const [label, accept] of [
      ["confirm", true],
      ["cancel", false],
    ] as const) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = pc(label);
      button.addEventListener("click", () => {
        box.hidden = true;
        if (accept) action();
      });
      box.append(button);
    }
    box.scrollIntoView({ block: "nearest" });
  }
  async function run(action: () => Promise<void>): Promise<void> {
    if (busy) return;
    busy = true;
    message = "";
    paint();
    try {
      await action();
      message = "saved";
    } catch (e) {
      const key = e instanceof Error ? e.message : "";
      message = [
        "invalidProfile",
        "invalidDate",
        "invalidTime",
        "invalidData",
        "conflict",
        "expired",
      ].includes(key)
        ? key
        : "error";
    } finally {
      busy = false;
      paint();
    }
  }
  function profileFromForm(): PregnancyProfile {
    const method = field("profile", "method")
      .value as PregnancyProfile["method"];
    const previous = state?.profile ?? defaultPregnancyState().profile;
    return {
      ...previous,
      method,
      ...(method === "lmp"
        ? {
            lmp: field("profile", "periodDate").value,
            cycleDays: number("profile", "cycle"),
          }
        : {}),
      ...(method === "due"
        ? { dueDate: field("profile", "dueDate").value }
        : {}),
      ...(method === "known"
        ? {
            anchorDate: field("profile", "anchor").value,
            weeks: number("profile", "weeks"),
            days: number("profile", "days"),
          }
        : {}),
    };
  }
  function updateCalculation(): void {
    const method = field("profile", "method").value;
    for (const group of card.querySelectorAll<HTMLElement>("[data-method]")) {
      group.hidden = group.dataset.method !== method;
      for (const control of group.querySelectorAll<HTMLInputElement>("input"))
        control.disabled = busy || group.hidden;
    }
    try {
      const c = pregnancyCalculation(profileFromForm());
      if (c.gestationDays < 0 || c.gestationDays > 300)
        throw new Error("invalidProfile");
      find('[data-value="calculation"]').textContent =
        `${c.weeks} ${pc("weekUnit")} + ${c.days} ${pc("dayUnit")} · ${pc("dueDate")} ${c.dueDate} · ${pc("remaining")} ${c.remainingDays} ${pc("dayUnit")}`;
    } catch {
      find('[data-value="calculation"]').textContent = pc("calculate");
    }
  }
  function button(label: string, action: () => void): HTMLButtonElement {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = pc(label);
    b.disabled = busy;
    b.addEventListener("click", action);
    return b;
  }
  function row(title: string, detail: string): HTMLElement {
    const box = document.createElement("article");
    box.className = "pregnancy-list-row";
    const strong = document.createElement("strong");
    strong.textContent = title;
    const p = document.createElement("p");
    p.textContent = detail;
    box.append(strong, p);
    return box;
  }
  function itemName(id: string, fallback?: string): string {
    const workdayName=workdayItemName(id,!getActiveLocale().startsWith('zh'));if(workdayName)return workdayName;
    if (id === "folic") return pc("folic");
    if (id === "wrapup") return pc("wrapupEnabled");
    if (id.startsWith("care:appointment:")) {
      const visit = state?.appointments.find(
        (visit) =>
          visit.id ===
          id.slice("care:appointment:".length).replace(/:\d+$/, ""),
      );
      return `${pc("appointments")} · ${visit?.title ?? fallback ?? pc("empty")}`;
    }
    if (id.startsWith("care:"))
      return careMessage(careReference(id), !getActiveLocale().startsWith("zh"))
        .title;
    if (id.startsWith("appointment:") || id.startsWith("prepare:")) {
      const appointment = state?.appointments.find(
        (item) => item.id === id.slice(id.indexOf(":") + 1),
      );
      return `${pc(id.startsWith("prepare:") ? "preparation" : "appointments")} · ${appointment?.title ?? fallback ?? id.split(":").slice(1).join(":")}`;
    }
    const item = pregnancyCatalog.find((item) => item.id === id);
    return item
      ? getActiveLocale().startsWith("zh")
        ? item.title
        : item.enTitle
      : pc("appointments");
  }
  function asReminder(record: PregnancyRecord): PregnancyReminder {
    return {
      key: record.key,
      itemId: record.itemId,
      date: record.date,
      group: record.group,
      slotId: record.slotId,
      title: itemName(record.itemId, record.title),
      text: "",
      scheduledAt: record.shownAt,
      priority: 0,
    };
  }
  function paintLists(): void {
    if (!state) return;
    const current = state;
    const records = find('[data-list="records"]');
    records.replaceChildren();
    for (const record of current.records.slice().reverse().slice(0, 60)) {
      const r = row(
        itemName(record.itemId, record.title),
        `${record.date} · ${pc(record.status === "done" ? "completed" : record.status === "skipped" ? "skipped" : "pending")}`,
      );
      const actions = document.createElement("div");
      actions.className = "pregnancy-actions";
      if (record.date === localDate() && record.status === "shown") {
        if(record.itemId.startsWith('setup:')){
          const go=document.createElement('button');go.type='button';go.textContent=getActiveLocale().startsWith('zh')?'去设置':'Open settings';go.onclick=()=>{void run(async()=>{await openPregnancySettings(record.itemId==='setup:profile'?'profile':'workday');await pregnancyClient.action(asReminder(record),'skip');});};actions.append(go);
        }
        for (const [label, action] of [
          ["done", "done"],
          ["later", "snooze"],
          ["skip", "skip"],
        ] as const)
          if(!(label==='done'&&record.itemId.startsWith('setup:')))
          actions.append(
            button(
              label,
              () =>
                void run(() =>
                  pregnancyClient.action(asReminder(record), action),
                ),
            ),
          );
        actions.append(
          button(
            "showAgain",
            () =>
              void run(() =>
                pregnancyClient.update((s) => {
                  const r = s.records.find((r) => r.key === record.key);
                  if (r) r.snoozeUntil = Date.now();
                }),
              ),
          ),
        );
      } else if (record.date === localDate())
        actions.append(
          button(
            "undo",
            () =>
              void run(() =>
                pregnancyClient.action(asReminder(record), "undo"),
              ),
          ),
        );
      actions.append(
        button("disable", () =>
          confirmAction(
            "confirmDisable",
            () =>
              void run(() =>
                pregnancyClient.update((s) => {
                  dismissPregnancyItem(s, record.itemId, "settings");
                }),
              ),
          ),
        ),
      );
      r.append(actions);
      records.append(r);
    }
    if (!records.childNodes.length) records.textContent = pc("empty");
    const hidden = find('[data-list="hidden"]');
    hidden.replaceChildren();
    for (const id of current.disabledItems) {
      const meta = current.disabledMeta.find((item) => item.itemId === id);
      const r = row(
        itemName(id),
        meta
          ? `${meta.date} · ${pc(meta.source === "hud" ? "hudSource" : "settingsSource")}`
          : pc("unknownDismissal"),
      );
      r.append(
        button(
          "restore",
          () =>
            void run(() =>
              pregnancyClient.update((s) => {
                s.disabledItems = s.disabledItems.filter((x) => x !== id);
                s.disabledMeta = s.disabledMeta.filter(
                  (item) => item.itemId !== id,
                );
              }),
            ),
        ),
      );
      hidden.append(r);
    }
    if (!hidden.childNodes.length) hidden.textContent = pc("empty");
    const appointments = find('[data-list="appointments"]');
    appointments.replaceChildren();
    for (const appointment of current.appointments
      .slice()
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))) {
      const r = row(
        appointment.title,
        `${appointment.date} ${appointment.time}\n${appointment.preparation}`,
      );
      r.append(
        button("edit", () => {
          editingAppointment = appointment.id;
          dirty.add("appointments");
          for (const [key, value] of Object.entries({
            appointmentTitle: appointment.title,
            date: appointment.date,
            time: appointment.time,
            preparation: appointment.preparation,
          }))
            field("appointments", key).value = value;
          form("appointments").scrollIntoView({ block: "nearest" });
          paint();
        }),
        button("remove", () =>
          confirmAction(
            "confirmRemove",
            () =>
              void run(() =>
                pregnancyClient.update((s) => {
                  s.appointments = s.appointments.filter(
                    (x) => x.id !== appointment.id,
                  );
                  for (const question of s.care.questions)
                    if (question.appointmentId === appointment.id)
                      question.appointmentId = "";
                }),
              ),
          ),
        ),
      );
      appointments.append(r);
    }
    const logs = find('[data-list="wellbeing"]');
    logs.replaceChildren();
    for (const log of current.wellbeing
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 14)) {
      const r = row(
        log.date,
        [
          log.weight ? `${log.weight} kg` : "",
          log.sleep ? `${log.sleep} h` : "",
          log.mood ? pc(log.mood) : "",
          log.note,
        ]
          .filter(Boolean)
          .join(" · "),
      );
      r.append(
        button("remove", () =>
          confirmAction(
            "confirmRemove",
            () =>
              void run(() =>
                pregnancyClient.update((s) => {
                  s.wellbeing = s.wellbeing.filter((x) => x.date !== log.date);
                }),
              ),
          ),
        ),
      );
      logs.append(r);
    }
  }
  function paint(): void {
    for (const element of card.querySelectorAll<HTMLElement>("[data-pc]"))
      element.textContent = pc(element.dataset.pc!);
    const loading = !state && !error;
    find<HTMLElement>(".pregnancy-loading").hidden = !loading;
    card.setAttribute("aria-busy", String(busy || loading));
    for (const control of card.querySelectorAll<
      | HTMLInputElement
      | HTMLButtonElement
      | HTMLSelectElement
      | HTMLTextAreaElement
    >("input,button,select,textarea"))
      control.disabled = busy || !state || Boolean(error);
    if (error) {
      for (const selector of [
        "[data-action=clear]",
        "[data-action=import]",
        "[data-import]",
      ])
        find<HTMLInputElement | HTMLButtonElement>(selector).disabled = busy;
    }
    status.textContent = error
      ? pc(error)
      : busy
        ? pc("saving")
        : message
          ? pc(message)
          : "";
    if (!state) return;
    find<HTMLInputElement>("[data-mode]").checked = state.enabled;
    find('[data-value="mode"]').textContent = pc(
      state.enabled ? "enabled" : "disabled",
    );
    let summary = pc(state.enabled ? "enabled" : "disabled");
    if (state.showWeek) {
      try {
        const c = pregnancyCalculation(state.profile);
        summary += ` · ${c.weeks}+${c.days} · ${c.dueDate}`;
      } catch {}
    }
    const done = completedPregnancyTasks(state);
    find('[data-value="summary"]').textContent =
      `${summary} · ${pc("completed")} ${done}`;
    find<HTMLButtonElement>('[data-action="pause"]').textContent = pc(
      state.pausedDate === localDate() ? "resume" : "pause",
    );
    find<HTMLButtonElement>('[data-action="reduce"]').textContent = pc(
      state.reducedDate === localDate() ? "normalReminders" : "reduce",
    );
    const appointmentSave =
      form("appointments").querySelector<HTMLButtonElement>('[type="submit"]')!;
    appointmentSave.textContent = pc(editingAppointment ? "save" : "add");
    find<HTMLButtonElement>('[data-action="cancelAppointment"]').hidden =
      !editingAppointment;
    if (!dirty.has("wellbeing")) {
      wellbeingDate = localDate();
      const log = state.wellbeing.find((item) => item.date === wellbeingDate);
      for (const key of ["weight", "sleep", "mood", "note"] as const)
        field("wellbeing", key).value = log?.[key] ?? "";
    }
    find('[data-value="wellbeingDate"]').textContent =
      `${pc("date")} ${wellbeingDate}`;
    if (!dirty.has("profile")) {
      const profile = state.profile;
      for (const [key, value] of Object.entries({
        method: profile.method,
        periodDate: profile.lmp,
        cycle: profile.cycleDays,
        dueDate: profile.dueDate,
        anchor: profile.anchorDate,
        weeks: profile.weeks,
        days: profile.days,
      }))
        field("profile", key).value = String(value);
    }
    if (!dirty.has("folic")) {
      field("folic", "breakfast").value = state.breakfastEnd;
      field("folic", "delay").value = String(state.folicDelay);
      (field("folic", "folic") as HTMLInputElement).checked =
        state.folicEnabled;
    }
    if (!dirty.has("schedule")) {
      for (const [key, value] of Object.entries({
        dailyCap: state.dailyCap,
        slotCap: state.slotCap,
        cooldown: state.cooldownMinutes,
        snooze: state.snoozeMinutes,
        quietStart: state.quietStart,
        quietEnd: state.quietEnd,
      }))
        field("schedule", key).value = String(value);
      (field("schedule", "weekVisible") as HTMLInputElement).checked =
        state.showWeek;
      (field("schedule", "gentle") as HTMLInputElement).checked =
        state.gentleFeedback;
      (field("schedule", "wrapupEnabled") as HTMLInputElement).checked =
        state.wrapupEnabled;
      (field("schedule", "wellbeingExtra") as HTMLInputElement).checked =
        state.wellbeingExtra;
    }
    if (!dirty.has("slots")) {
      const slots = find('[data-list="slots"]');
      slots.replaceChildren();
      for (const slot of state.slots) {
        const r = document.createElement("div");
        r.className = "pregnancy-slots-row";
        r.dataset.slot = slot.id;
        const name = pregnancySlotName(slot.id, slot.name);
        const label = document.createElement("label");
        label.className = "pregnancy-check";
        const toggle = document.createElement("input");
        toggle.type = "checkbox";
        toggle.checked = slot.enabled;
        toggle.dataset.slotEnabled = "";
        label.append(toggle, document.createTextNode(name));
        r.append(label);
        for (const kind of ["start", "end"] as const) {
          const input = document.createElement("input");
          input.type = "time";
          input.value = slot[kind];
          input.dataset.slotTime = kind;
          input.required = true;
          input.setAttribute(
            "aria-label",
            `${name} ${pc(kind === "start" ? "quietStart" : "quietEnd")}`,
          );
          r.append(input);
        }
        slots.append(r);
      }
    }
    const groups = find('[data-list="groups"]');
    groups.replaceChildren();
    for (const group of PREGNANCY_GROUPS.filter((group) =>
      pregnancyCatalog.some((item) => !item.retired && item.group === group),
    )) {
      const label = document.createElement("label");
      label.className = "pregnancy-check";
      const toggle = document.createElement("input");
      toggle.type = "checkbox";
      toggle.checked = !state.disabledGroups.includes(group);
      toggle.dataset.group = group;
      label.append(toggle, document.createTextNode(pregnancyGroupName(group)));
      groups.append(label);
    }
    updateCalculation();
    paintLists();
    for (const control of card.querySelectorAll<
      | HTMLInputElement
      | HTMLButtonElement
      | HTMLSelectElement
      | HTMLTextAreaElement
    >("input,button,select,textarea"))
      control.disabled = control.disabled || busy || Boolean(error);
    if (error)
      for (const selector of [
        "[data-action=clear]",
        "[data-action=import]",
        "[data-import]",
      ])
        find<HTMLInputElement | HTMLButtonElement>(selector).disabled = busy;
  }
  card.addEventListener("input", (event) => {
    const name = (event.target as HTMLElement).closest("form")?.dataset.form;
    if (name) dirty.add(name);
    updateCalculation();
  });
  card.addEventListener("change", (event) => {
    const target = event.target as HTMLInputElement;
    if (target.matches("[data-mode]")) {
      const enabled = target.checked;
      void run(() =>
        pregnancyClient.update((s) => {
          if (enabled) {
            if(!s.workday.configured)s.workday.enabled=true;
            const date=s.profile.method==='lmp'?s.profile.lmp:s.profile.method==='due'?s.profile.dueDate:s.profile.anchorDate;
            if(date){const result=pregnancyCalculation(s.profile);if(result.gestationDays<0||result.gestationDays>300)throw new Error('invalidProfile');}
          }
          s.enabled = enabled;
        }),
      );
    }
    if (target.dataset.group) {
      const group = target.dataset.group,
        checked = target.checked;
      void run(() =>
        pregnancyClient.update((s) => {
          s.disabledGroups = s.disabledGroups.filter((x) => x !== group);
          if (!checked) s.disabledGroups.push(group);
        }),
      );
    }
    if (target.name === "method") updateCalculation();
  });
  for (const f of card.querySelectorAll("form"))
    f.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!f.reportValidity()) return;
      void submit(f.dataset.form!);
    });
  async function submit(name: string): Promise<void> {
    if (name === "profile") {
      const profile = profileFromForm();
      await run(async () => {
        const result = pregnancyCalculation(profile);
        if (result.gestationDays < 0 || result.gestationDays > 300)
          throw new Error("invalidProfile");
        await pregnancyClient.update((s) => {
          s.profile = profile;
        });
      });
    } else if (name === "folic") {
      const breakfast = field(name, "breakfast").value,
        delay = number(name, "delay"),
        enabled = (field(name, "folic") as HTMLInputElement).checked;
      await run(() =>
        pregnancyClient.update((s) => {
          timeMinutes(breakfast);
          s.breakfastEnd = breakfast;
          s.folicDelay = delay;
          s.folicEnabled = enabled;
        }),
      );
    } else if (name === "schedule") {
      const settings = {
        dailyCap: number(name, "dailyCap"),
        slotCap: number(name, "slotCap"),
        cooldownMinutes: number(name, "cooldown"),
        snoozeMinutes: number(name, "snooze"),
        quietStart: field(name, "quietStart").value,
        quietEnd: field(name, "quietEnd").value,
        showWeek: (field(name, "weekVisible") as HTMLInputElement).checked,
        gentleFeedback: (field(name, "gentle") as HTMLInputElement).checked,
        wrapupEnabled: (field(name, "wrapupEnabled") as HTMLInputElement)
          .checked,
        wellbeingExtra: (field(name, "wellbeingExtra") as HTMLInputElement)
          .checked,
      };
      await run(() =>
        pregnancyClient.update((s) => {
          Object.assign(s, settings);
        }),
      );
    } else if (name === "slots") {
      const slots = state!.slots.map((slot) => {
        const node = card.querySelector<HTMLElement>(
          `[data-slot="${slot.id}"]`,
        )!;
        return {
          ...slot,
          enabled: node.querySelector<HTMLInputElement>("[data-slot-enabled]")!
            .checked,
          start: node.querySelector<HTMLInputElement>(
            '[data-slot-time="start"]',
          )!.value,
          end: node.querySelector<HTMLInputElement>('[data-slot-time="end"]')!
            .value,
        };
      });
      await run(() =>
        pregnancyClient.update((s) => {
          s.slots = slots;
        }),
      );
    } else if (name === "appointments") {
      const id =
        editingAppointment ||
        (crypto.randomUUID?.() ??
          `${Date.now()}-${Array.from(crypto.getRandomValues(new Uint32Array(2))).join("-")}`);
      const appointment = {
        id,
        title: field(name, "appointmentTitle").value.trim(),
        date: field(name, "date").value,
        time: field(name, "time").value,
        preparation: field(name, "preparation").value.trim(),
      };
      await run(async () => {
        if (
          !appointment.title ||
          dateOrdinal(appointment.date) < dateOrdinal(localDate())
        )
          throw new Error("invalidDate");
        await pregnancyClient.update((s) => {
          s.appointments = s.appointments.filter(
            (x) => x.id !== appointment.id,
          );
          s.appointments.push(appointment);
          s.records = s.records.filter(
            (r) =>
              !(
                r.itemId === `appointment:${appointment.id}` ||
                r.itemId === `prepare:${appointment.id}` ||
                r.itemId.startsWith(`care:appointment:${appointment.id}:`) ||
                r.itemId === "care:questions"
              ) || r.status === "done",
          );
        });
      });
      if (message === "saved") {
        form(name).reset();
        editingAppointment = "";
      }
    } else if (name === "wellbeing") {
      const log = {
        date: wellbeingDate,
        weight: field(name, "weight").value,
        sleep: field(name, "sleep").value,
        mood: field(name, "mood").value,
        note: field(name, "note").value.trim(),
      };
      await run(async () => {
        if (!log.weight && !log.sleep && !log.mood && !log.note)
          throw new Error("invalidData");
        await pregnancyClient.update((s) => {
          s.wellbeing = s.wellbeing.filter((x) => x.date !== log.date);
          s.wellbeing.push(log);
        });
      });
    }
    if (message === "saved") {
      dirty.delete(name);
      paint();
    }
  }
  card.addEventListener("click", (event) => {
    const target = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "[data-action]",
    );
    if (!target || busy) return;
    const action = target.dataset.action;
    if (action === "cancelWellbeing") {
      dirty.delete("wellbeing");
      paint();
    }
    if (action === "resetToday")
      confirmAction(
        "confirmResetToday",
        () => void run(() => pregnancyClient.update(resetPregnancyToday, true)),
      );
    if (action === "cancelAppointment") {
      editingAppointment = "";
      dirty.delete("appointments");
      form("appointments").reset();
      paint();
    }
    if (action === "breakfast")
      void run(() =>
        pregnancyClient.update((s) => {
          s.breakfastDate = localDate();
          setCareMeal(s, "breakfast", "eaten");
          s.breakfastAt = Date.now();
          const record = s.records.find(
            (r) => r.key === `${localDate()}:folic`,
          );
          if (record?.status === "shown")
            record.snoozeUntil = s.breakfastAt + s.folicDelay * 60_000;
        }),
      );
    if (action === "folicDone")
      void run(() =>
        pregnancyClient.update((s) => {
          const date = localDate(),
            key = `${date}:folic`;
          let record = s.records.find((r) => r.key === key);
          if (!record) {
            record = {
              key,
              date,
              itemId: "folic",
              group: "nutrition",
              slotId: "daily",
              status: "done",
              shownAt: Date.now(),
              completedAt: Date.now(),
              snoozeUntil: 0,
            };
            s.records.push(record);
          }
          record.status = "done";
          record.completedAt = Date.now();
          record.snoozeUntil = 0;
        }),
      );
    if (action === "pause")
      void run(() =>
        pregnancyClient.update((s) => {
          s.pausedDate = s.pausedDate === localDate() ? "" : localDate();
        }),
      );
    if (action === "reduce")
      void run(() =>
        pregnancyClient.update((s) => {
          s.reducedDate = s.reducedDate === localDate() ? "" : localDate();
        }),
      );
    if (action === "end")
      confirmAction(
        "endPregnancy",
        () =>
          void run(() =>
            pregnancyClient.update((s) => {
              s.enabled = false;
            }),
          ),
      );
    if (action === "resetSlots")
      confirmAction(
        "resetSlots",
        () =>
          void run(() =>
            pregnancyClient.update((s) => {
              s.slots = defaultPregnancyState().slots;
            }),
          ),
      );
    if (action === "clear")
      confirmAction(
        "confirmClear",
        () =>
          void run(async () => {
            await pregnancyClient.reset();
            dirty.clear();
            editingAppointment = "";
          }),
      );
    if (action === "export" && state) {
      const data = new Blob([JSON.stringify(state)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `deskling-pregnancy-${localDate()}.json`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    if (action === "import") find<HTMLInputElement>("[data-import]").click();
  });
  find<HTMLInputElement>("[data-import]").addEventListener(
    "change",
    async (event) => {
      const input = event.target as HTMLInputElement,
        file = input.files?.[0];
      if (!file) return;
      try {
        if (file.size > 512_000) throw new Error("invalidData");
        const backup = validatePregnancyState(JSON.parse(await file.text()));
        if (backup.enabled) {
          const result = pregnancyCalculation(backup.profile);
          if (result.gestationDays < 0 || result.gestationDays > 300)
            throw new Error("invalidProfile");
        }
        confirmAction(
          "confirmImport",
          () =>
            void run(async () => {
              await pregnancyClient.replace(backup);
              dirty.clear();
              editingAppointment = "";
            }),
        );
      } catch {
        message = "invalidData";
        paint();
      } finally {
        input.value = "";
      }
    },
  );
  const unsubscribe = pregnancyClient.subscribe((next, issue) => {
    if (generation !== null && generation !== pregnancyClient.generation) {
      dirty.clear();
      editingAppointment = "";
      for (const f of card.querySelectorAll("form")) f.reset();
    }
    generation = pregnancyClient.generation;
    state = next;
    error = issue;
    paint();
  });
  const locale1 = onLocaleChange(paint),
    locale2 = onLocaleLoaded(paint);
  const timer = window.setInterval(() => {
    if (!document.hidden) {
      paint();
    }
  }, 60_000);
  const visibility = () => {
    if (!document.hidden)
      void pregnancyClient.refresh().catch(() => {
        error = "unavailable";
        paint();
      });
  };
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener(
    "pagehide",
    () => {
      unsubscribe();
      locale1();
      locale2();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visibility);
    },
    { once: true },
  );
  paint();
  mountPregnancyCarePanel(card);
  mountPregnancyWorkdayPanel(card);
  requestAnimationFrame(focusPendingPregnancySettings);
}
