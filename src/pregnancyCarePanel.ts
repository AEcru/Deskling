import { onLocaleChange, onLocaleLoaded, getActiveLocale } from "./i18n";
import { pc } from "./pregnancyCopy";
import { cc } from "./pregnancyCareCopy";
import { careMessage } from "./pregnancyCareCatalog";
import { pregnancyClient } from "./pregnancyClient";
import {
  careDay,
  careWeek,
  nextCareAppointment,
  updateCareDay,
  CARE_CONTEXTS,
} from "./pregnancyCareState";
import { dateOrdinal, localDate, localTimestamp } from "./pregnancyDates";
import type { PregnancyState, PregnancyMealStatus } from "./pregnancyTypes";
import {
  setCareMeal,
  setCareNuts,
  recordCareWater,
} from "./pregnancyCareState";

export function mountPregnancyCarePanel(root: HTMLElement): void {
  const section = document.createElement("details");
  section.className = "pregnancy-care";
  const label = (key: string, type: string, extra = "") =>
    `<label><span data-cc="${key}"></span><input name="${key}" type="${type}" ${extra}></label>`;
  const toggle = (key: string) =>
    `<label class="pregnancy-check"><input name="${key}" type="checkbox"><span data-cc="${key}"></span></label>`;
  section.innerHTML = `<summary data-cc="title"></summary><label class="pregnancy-check"><input data-care-enable type="checkbox"><span data-cc="enable"></span></label>
 <article class="pregnancy-list-row" data-care-next></article>
 <details open><summary data-cc="today"></summary><p data-care-today-date></p><div data-care-meals></div><p class="pregnancy-hint" data-breakfast-hint></p><div class="pregnancy-actions"><span data-care-water></span><button type="button" data-care-action="waterAdd" data-cc="waterAdd"></button><button type="button" data-care-action="waterUndo" data-cc="waterUndo"></button></div>${toggle("nuts")}
 <form data-care-form="health"><p data-health-date></p>${label("nausea", "number", 'min="0" max="100" step="1"')}<p class="pregnancy-hint" data-cc="nauseaHint"></p><label><span data-health-note></span><textarea name="healthNote" maxlength="160" rows="2"></textarea></label><button type="submit" data-cc="save"></button><button type="button" data-care-action="cancelHealth"></button></form></details>
 <details><summary data-cc="preferences"></summary><form data-care-form="preferences"><div class="pregnancy-grid">${label("breakfastPreference", "text", 'maxlength="160"')}${label("avoidFoods", "text", 'maxlength="160"')}</div>${label("waterTimes", "text", 'maxlength="40" required')}${toggle("water")}${toggle("nuts")}${toggle("weekly")}${toggle("stages")}${toggle("family")}<button type="submit" data-cc="save"></button></form></details>
 <details><summary data-cc="context"></summary><p class="pregnancy-hint" data-cc="contextHint"></p><label><span data-cc="context"></span><select name="context"></select></label><button type="button" data-care-action="context" data-cc="view"></button><article class="pregnancy-list-row" data-care-guidance></article><button type="button" data-care-action="copyContext" data-cc="copy"></button></details>
 <details><summary data-cc="weeklySummary"></summary><p data-care-week></p></details>
 <details><summary data-cc="family"></summary><p data-care-family-hint></p><form data-care-form="family">${label("task", "text", 'maxlength="240" required')}<button type="submit" data-cc="add"></button></form><div data-care-tasks></div></details>
 <details><summary data-cc="questions"></summary><form data-care-form="question">${label("question", "text", 'maxlength="240" required')}<label><span data-cc="appointment"></span><select name="appointment"></select></label><button type="submit" data-cc="add"></button><button type="button" data-care-action="cancelQuestion" data-cc="skip" hidden></button></form><button type="button" data-care-action="copyQuestions" data-cc="copy"></button><div data-care-questions></div></details>
 <p class="pregnancy-hint" data-cc="support"></p><div data-care-confirm hidden></div><p role="status" aria-live="polite" data-care-status></p>`;
  root.querySelector('[data-section="profile"]')?.after(section);
  const clearDayButton = document.createElement("button");
  clearDayButton.type = "button";
  clearDayButton.dataset.careAction = "clearDay";
  section.querySelector("[data-care-meals]")?.after(clearDayButton);
  const find = <T extends HTMLElement>(selector: string) =>
    section.querySelector<T>(selector)!;
  const form = (name: string) =>
    find<HTMLFormElement>(`[data-care-form="${name}"]`);
  const input = (name: string, key: string) =>
    form(name).querySelector<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >(`[name="${key}"]`)!;
  let state: PregnancyState | null = null,
    error = "",
    message = "",
    busy = false,
    editingQuestion = "",
    selectedContext = "D1",
    generation: number | null = null;
  const dirty = new Set<string>();
  let paintedDate = localDate(),
    healthDate = localDate();
  const english = () => !getActiveLocale().startsWith("zh");
  const id = () =>
    crypto.randomUUID?.() ??
    `${Date.now()}-${Array.from(crypto.getRandomValues(new Uint32Array(2))).join("-")}`;
  function row(title: string, body: string): HTMLElement {
    const r = document.createElement("article");
    r.className = "pregnancy-list-row";
    const h = document.createElement("strong");
    h.textContent = title;
    const p = document.createElement("p");
    p.textContent = body;
    r.append(h, p);
    return r;
  }
  function button(text: string, action: () => void): HTMLButtonElement {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.disabled = busy;
    b.addEventListener("click", action);
    return b;
  }
  async function run(
    action: () => Promise<void>,
    clean?: string,
  ): Promise<void> {
    if (busy) return;
    busy = true;
    message = "";
    paint();
    try {
      await action();
      if (clean) dirty.delete(clean);
      message = pc("saved");
    } catch (e) {
      message = pc(
        e instanceof Error &&
          ["conflict", "expired", "invalidData"].includes(e.message)
          ? e.message
          : "error",
      );
    } finally {
      busy = false;
      paint();
    }
  }
  function confirmRemove(text: string, action: () => void): void {
    const box = find("[data-care-confirm]");
    box.hidden = false;
    box.replaceChildren();
    const p = document.createElement("p");
    p.textContent = `${pc("confirmRemove")} ${text}`;
    box.append(
      p,
      button(pc("confirm"), () => {
        box.hidden = true;
        action();
      }),
      button(pc("cancel"), () => {
        box.hidden = true;
      }),
    );
    box.scrollIntoView({ block: "nearest" });
  }
  async function copy(text: string): Promise<void> {
    try {
      if (navigator.clipboard?.writeText)
        await navigator.clipboard.writeText(text);
      else {
        const area = document.createElement("textarea");
        area.value = text;
        section.append(area);
        area.select();
        const copied = document.execCommand("copy");
        area.remove();
        if (!copied) throw new Error("copy");
      }
      message = cc("copied");
    } catch {
      message = pc("error");
    }
    paintStatus();
  }
  function paintStatus(): void {
    find("[data-care-status]").textContent = error
      ? pc(error)
      : busy
        ? pc("saving")
        : message;
  }
  function paintSummary(): void {
    if (!state) return;
    const visit = nextCareAppointment(state);
    const next = find("[data-care-next]");
    const summaryKey = visit
      ? `${getActiveLocale()}|${visit.id}|${visit.date}|${visit.time}|${visit.title}|${visit.preparation}`
      : "none";
    if (visit) {
      const days = dateOrdinal(visit.date) - dateOrdinal(localDate());
      const seconds = Math.max(
        0,
        Math.floor(
          (localTimestamp(visit.date, visit.time) - Date.now()) / 1000,
        ),
      );
      const clock = `${Math.floor(seconds / 86400)} ${pc("dayUnit")} ${String(Math.floor(seconds / 3600) % 24).padStart(2, "0")}:${String(Math.floor(seconds / 60) % 60).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
      if (next.dataset.summaryKey !== summaryKey) {
        next.replaceChildren();
        next.dataset.summaryKey = summaryKey;
        next.append(
          row(
            `${cc("next")} · ${visit.title}`,
            `${visit.date} ${visit.time} · ${cc("daysLeft")} ${days}\n${visit.preparation}`,
          ),
          button(
            `${cc("copy")} · ${careMessage("G2", english()).title}`,
            () =>
              void copy(
                `${visit.date} ${visit.time} · ${visit.title}\n${careMessage("G2", english()).text}`,
              ),
          ),
        );
        const span = document.createElement("p");
        span.dataset.careClock = "";
        next.append(span);
      }
      next.querySelector<HTMLElement>("[data-care-clock]")!.textContent = clock;
      for (const b of next.querySelectorAll("button"))
        b.disabled = busy || Boolean(error);
    } else {
      next.dataset.summaryKey = summaryKey;
      next.textContent = pc("empty");
    }
    const week = careWeek(state);
    find("[data-care-week]").textContent =
      `${week.start} — ${localDate()}\n${cc("loggedDays")} ${week.loggedDays} · ${cc("water")} ${week.water} · ${cc("breakfastDays")} ${week.breakfastDays}\n${careMessage("F2", english()).text}`;
  }
  function paint(): void {
    clearDayButton.textContent = pc("clearTodayCare");
    paintedDate = localDate();
    if (!dirty.has("health")) healthDate = paintedDate;
    for (const el of section.querySelectorAll<HTMLElement>("[data-cc]"))
      el.textContent = cc(el.dataset.cc as Parameters<typeof cc>[0]);
    paintStatus();
    if (!state) {
      for (const el of section.querySelectorAll<
        HTMLInputElement | HTMLButtonElement | HTMLSelectElement
      >("input,button,select,textarea"))
        el.disabled = true;
      return;
    }
    const current = state,
      day = careDay(current),
      care = current.care;
    find("[data-care-today-date]").textContent = localDate();
    find("[data-breakfast-hint]").textContent = pc("breakfastRecordHint");
    find<HTMLInputElement>("[data-care-enable]").checked = care.enabled;
    const meals = find("[data-care-meals]");
    meals.replaceChildren();
    for (const meal of ["breakfast", "lunch", "dinner"] as const) {
      const label = document.createElement("label");
      label.textContent = cc(meal);
      const select = document.createElement("select");
      select.dataset.careMeal = meal;
      select.setAttribute("aria-label", cc(meal));
      for (const status of ["unrecorded", "eaten", "later", "skip"] as const) {
        const option = document.createElement("option");
        option.value = status;
        option.textContent = cc(status);
        select.append(option);
      }
      select.value = day[meal];
      label.append(select);
      meals.append(label);
    }
    find("[data-care-water]").textContent = `${cc("water")} ${day.water}`;
    const nuts = section.querySelector<HTMLInputElement>('[name="nuts"]')!;
    nuts.dataset.careNuts = "";
    nuts.checked = day.nuts;
    find("[data-health-note]").textContent = pc("note");
    find("[data-health-date]").textContent = `${pc("date")} ${healthDate}`;
    find('[data-care-action="cancelHealth"]').textContent = pc("cancel");
    if (!dirty.has("health")) {
      input("health", "nausea").value =
        day.nauseaCount === null ? "" : String(day.nauseaCount);
      input("health", "healthNote").value =
        current.wellbeing.find((log) => log.date === localDate())?.note ?? "";
    }
    if (!dirty.has("preferences")) {
      input("preferences", "breakfastPreference").value =
        care.breakfastPreference;
      input("preferences", "avoidFoods").value = care.avoidFoods;
      input("preferences", "waterTimes").value = care.waterTimes.join(", ");
      for (const [key, enabled] of Object.entries({
        water: care.waterEnabled,
        nuts: care.nutsEnabled,
        weekly: care.weeklyEnabled,
        stages: care.stageEnabled,
        family: care.familyEnabled,
      }))
        (input("preferences", key) as HTMLInputElement).checked = enabled;
    }
    const contexts = find<HTMLSelectElement>('[name="context"]');
    contexts.replaceChildren();
    for (const ref of CARE_CONTEXTS) {
      const option = document.createElement("option");
      option.value = ref;
      option.textContent = careMessage(ref, english()).title;
      contexts.append(option);
    }
    contexts.value = selectedContext;
    const guidance = careMessage(selectedContext, english());
    find("[data-care-guidance]").replaceChildren(
      row(guidance.title, guidance.text),
    );
    find("[data-care-family-hint]").textContent = careMessage(
      "G1",
      english(),
    ).text;
    const taskList = find("[data-care-tasks]");
    taskList.replaceChildren();
    for (const task of care.familyTasks.slice().reverse().slice(0, 14)) {
      const r = row(
        task.text,
        `${task.date} · ${task.done ? pc("completed") : pc("pending")}`,
      );
      r.append(
        button(cc("copy"), () => void copy(task.text)),
        button(
          task.done ? pc("undo") : cc("done"),
          () =>
            void run(() =>
              pregnancyClient.update((s) => {
                const item = s.care.familyTasks.find(
                  (item) => item.id === task.id,
                );
                if (item) item.done = !item.done;
              }),
            ),
        ),
        button(cc("remove"), () =>
          confirmRemove(
            task.text,
            () =>
              void run(() =>
                pregnancyClient.update((s) => {
                  s.care.familyTasks = s.care.familyTasks.filter(
                    (item) => item.id !== task.id,
                  );
                }),
              ),
          ),
        ),
      );
      taskList.append(r);
    }
    const linked = input("question", "appointment") as HTMLSelectElement,
      oldLink = linked.value;
    linked.replaceChildren();
    const blank = document.createElement("option");
    blank.value = "";
    blank.textContent = cc("unlinked");
    linked.append(blank);
    for (const visit of current.appointments) {
      const option = document.createElement("option");
      option.value = visit.id;
      option.textContent = `${visit.date} ${visit.time} ${visit.title}`;
      linked.append(option);
    }
    linked.value = oldLink;
    const questions = find("[data-care-questions]");
    questions.replaceChildren();
    for (const question of care.questions.slice().reverse()) {
      const visit = current.appointments.find(
        (visit) => visit.id === question.appointmentId,
      );
      const r = row(
        question.text,
        `${question.done ? pc("completed") : pc("pending")} · ${visit ? visit.title : cc("unlinked")}`,
      );
      r.append(
        button(
          question.done ? pc("undo") : cc("done"),
          () =>
            void run(() =>
              pregnancyClient.update((s) => {
                const item = s.care.questions.find(
                  (item) => item.id === question.id,
                );
                if (item) item.done = !item.done;
              }),
            ),
        ),
        button(cc("edit"), () => {
          editingQuestion = question.id;
          dirty.add("question");
          input("question", "question").value = question.text;
          linked.value = question.appointmentId;
          paint();
          form("question").scrollIntoView({ block: "nearest" });
        }),
        button(cc("remove"), () =>
          confirmRemove(
            question.text,
            () =>
              void run(async () => {
                await pregnancyClient.update((s) => {
                  s.care.questions = s.care.questions.filter(
                    (item) => item.id !== question.id,
                  );
                });
                if (editingQuestion === question.id) {
                  editingQuestion = "";
                  dirty.delete("question");
                  form("question").reset();
                }
              }),
          ),
        ),
      );
      questions.append(r);
    }
    form("question").querySelector<HTMLButtonElement>(
      '[type="submit"]',
    )!.textContent = cc(editingQuestion ? "save" : "add");
    find<HTMLButtonElement>('[data-care-action="cancelQuestion"]').hidden =
      !editingQuestion;
    paintSummary();
    for (const el of section.querySelectorAll<
      HTMLInputElement | HTMLButtonElement | HTMLSelectElement
    >("input,button,select,textarea"))
      el.disabled = busy || Boolean(error);
  }
  section.addEventListener("input", (event) => {
    const f = (event.target as HTMLElement).closest<HTMLFormElement>(
      "[data-care-form]",
    );
    if (f) dirty.add(f.dataset.careForm!);
  });
  section.addEventListener("change", (event) => {
    const target = event.target as HTMLInputElement;
    if (
      (target.dataset.careMeal || target.hasAttribute("data-care-nuts")) &&
      paintedDate !== localDate()
    ) {
      paint();
      return;
    }
    if (target.matches("[data-care-enable]")) {
      const enabled = target.checked;
      void run(() =>
        pregnancyClient.update((s) => {
          s.care.enabled = enabled;
        }),
      );
    }
    if (target.dataset.careMeal) {
      const meal = target.dataset.careMeal as "breakfast" | "lunch" | "dinner",
        value = target.value as PregnancyMealStatus;
      void run(() =>
        pregnancyClient.update((s) => setCareMeal(s, meal, value)),
      );
    }
    if (target.hasAttribute("data-care-nuts")) {
      const checked = target.checked;
      void run(() => pregnancyClient.update((s) => setCareNuts(s, checked)));
    }
    if (target.name === "context") {
      selectedContext = target.value;
      const guidance = careMessage(selectedContext, english());
      find("[data-care-guidance]").replaceChildren(
        row(guidance.title, guidance.text),
      );
    }
  });
  for (const f of section.querySelectorAll<HTMLFormElement>("form"))
    f.addEventListener("submit", (event) => {
      event.preventDefault();
      if (busy || !f.reportValidity()) return;
      void submit(f.dataset.careForm!);
    });
  async function submit(name: string): Promise<void> {
    if (name === "health") {
      const nausea = input(name, "nausea").value,
        note = input(name, "healthNote").value.trim();
      const date = healthDate;
      await run(
        () =>
          pregnancyClient.update((s) => {
            updateCareDay(
              s,
              (day) => {
                day.nauseaCount = nausea === "" ? null : Number(nausea);
              },
              date,
            );
            const old = s.wellbeing.find((log) => log.date === date);
            if (old) old.note = note;
            else if (note)
              s.wellbeing.push({ date, weight: "", sleep: "", mood: "", note });
            s.wellbeing = s.wellbeing.filter(
              (log) => log.weight || log.sleep || log.mood || log.note,
            );
            if (
              date === localDate() &&
              nausea !== "" &&
              Number(nausea) > 0 &&
              !s.care.events.some(
                (event) =>
                  event.ref === "H2" && localDate(new Date(event.at)) === date,
              )
            )
              s.care.events.push({ id: id(), ref: "H2", at: Date.now() });
          }),
        name,
      );
    } else if (name === "preferences") {
      const settings = {
        breakfastPreference: input(name, "breakfastPreference").value.trim(),
        avoidFoods: input(name, "avoidFoods").value.trim(),
        waterTimes: input(name, "waterTimes")
          .value.split(/[,，]/)
          .map((s) => s.trim())
          .filter(Boolean)
          .sort(),
        waterEnabled: (input(name, "water") as HTMLInputElement).checked,
        nutsEnabled: (input(name, "nuts") as HTMLInputElement).checked,
        weeklyEnabled: (input(name, "weekly") as HTMLInputElement).checked,
        stageEnabled: (input(name, "stages") as HTMLInputElement).checked,
        familyEnabled: (input(name, "family") as HTMLInputElement).checked,
      };
      await run(
        () =>
          pregnancyClient.update((s) => {
            Object.assign(s.care, settings);
          }),
        name,
      );
    } else if (name === "family") {
      const text = input(name, "task").value.trim(),
        task = { id: id(), text, date: localDate(), done: false };
      await run(
        () =>
          pregnancyClient.update((s) => {
            s.care.familyTasks.push(task);
          }),
        name,
      );
      if (message === pc("saved")) form(name).reset();
    } else if (name === "question") {
      const question = {
        id: editingQuestion || id(),
        text: input(name, "question").value.trim(),
        date:
          state?.care.questions.find((item) => item.id === editingQuestion)
            ?.date ?? localDate(),
        appointmentId: input(name, "appointment").value,
        done:
          state?.care.questions.find((item) => item.id === editingQuestion)
            ?.done ?? false,
      };
      await run(
        () =>
          pregnancyClient.update((s) => {
            s.care.questions = s.care.questions.filter(
              (item) => item.id !== question.id,
            );
            s.care.questions.push(question);
          }),
        name,
      );
      if (message === pc("saved")) {
        editingQuestion = "";
        form(name).reset();
        paint();
      }
    }
  }
  section.addEventListener("click", (event) => {
    const target = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "[data-care-action]",
    );
    if (!target || busy) return;
    const action = target.dataset.careAction;
    if (action === "clearDay")
      confirmRemove(
        pc("confirmClearTodayCare"),
        () =>
          void run(() =>
            pregnancyClient.update((s) => {
              for (const meal of ["breakfast", "lunch", "dinner"] as const)
                setCareMeal(s, meal, "unrecorded");
              setCareNuts(s, false);
              updateCareDay(s, (day) => {
                day.waterEntries = [];
                day.waterBase = 0;
                day.water = 0;
              });
            }, true),
          ),
      );
    if (
      (action === "waterAdd" || action === "waterUndo") &&
      paintedDate !== localDate()
    ) {
      paint();
      return;
    }
    if (action === "cancelHealth") {
      dirty.delete("health");
      form("health").reset();
      paint();
    }
    if (action === "waterAdd" || action === "waterUndo")
      void run(() =>
        pregnancyClient.update((s) =>
          recordCareWater(s, action === "waterAdd" ? 1 : -1),
        ),
      );
    if (action === "context") {
      const ref = selectedContext,
        at = Date.now(),
        eventId = id();
      void run(() =>
        pregnancyClient.update((s) => {
          const same = s.care.events.filter(
            (event) =>
              event.ref === ref &&
              localDate(new Date(event.at)) === localDate() &&
              (ref !== "D2" ||
                new Date(event.at).getHours() < 12 ===
                  new Date(at).getHours() < 12),
          );
          if (same.length < (ref === "D1" ? 2 : 1))
            s.care.events.push({ id: eventId, ref, at });
        }),
      );
    }
    if (action === "copyContext")
      void copy(careMessage(selectedContext, english()).text);
    if (action === "copyQuestions" && state)
      void copy(
        state.care.questions
          .filter((item) => !item.done)
          .map((item) => {
            const visit = state?.appointments.find(
              (visit) => visit.id === item.appointmentId,
            );
            return `${item.text}${visit ? ` · ${visit.date} ${visit.time} ${visit.title}` : ""}`;
          })
          .join("\n"),
      );
    if (action === "cancelQuestion") {
      editingQuestion = "";
      dirty.delete("question");
      form("question").reset();
      paint();
    }
  });
  const unsubscribe = pregnancyClient.subscribe((next, issue) => {
    if (generation !== null && generation !== pregnancyClient.generation) {
      dirty.clear();
      editingQuestion = "";
      for (const f of section.querySelectorAll("form")) f.reset();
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
      if (localDate() !== paintedDate) paint();
      else paintSummary();
    }
  }, 1000);
  window.addEventListener(
    "pagehide",
    () => {
      unsubscribe();
      locale1();
      locale2();
      clearInterval(timer);
    },
    { once: true },
  );
  paint();
}
