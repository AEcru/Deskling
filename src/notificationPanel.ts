import { onLocaleChange, onLocaleLoaded } from "./i18n";
import { nc } from "./notificationCopy";
import { notificationClient } from "./notificationClient";
import {
  nextOccurrence,
  noticeDate,
  validateNotice,
  type CustomNotice,
  type Repeat,
} from "./notificationSchedule";
import { settingsIcon } from "./settingsIcons";
import "./notifications.css";

export function mountNotificationTab(): void {
  const tabs = document.querySelector(".menu-tabs"),
    body = document.getElementById("menu-tab-body");
  if (!tabs || !body || document.getElementById("settings-panel-notifications"))
    return;
  tabs.classList.remove('menu-tabs-3');
  tabs.classList.add('menu-tabs-4');
  const button = document.createElement("button");
  button.type = "button";
  button.className = "menu-tab-btn";
  button.dataset.tab = "notifications";
  button.id = "settings-tab-notifications";
  button.setAttribute("role", "tab");
  button.setAttribute("aria-selected", "false");
  button.setAttribute("aria-controls", "settings-panel-notifications");
  const label = document.createElement("span");
  button.append(settingsIcon("alarm"), label);
  tabs.querySelector('[data-tab="system"]')?.before(button);
  const panel = document.createElement("div");
  panel.className = "tab-panel hidden notification-panel";
  panel.dataset.tabPanel = "notifications";
  panel.id = "settings-panel-notifications";
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", button.id);
  body.append(panel);
  const title = document.createElement("h1"),
    hint = document.createElement("p");
  hint.className = "pregnancy-hint";
  panel.append(title, hint);
  const categories: Array<{
    key: "work" | "pregnancy" | "custom";
    section: HTMLDetailsElement;
    label: HTMLElement;
  }> = [];
  const category = (key: "work" | "pregnancy" | "custom") => {
    const section = document.createElement("details");
    section.className = "notification-category";
    const summary = document.createElement("summary");
    summary.append(settingsIcon("alarm"));
    const text = document.createElement("span");
    summary.append(text);
    section.append(summary);
    panel.append(section);
    categories.push({ key, section, label: text });
    return section;
  };
  const work = category("work"),
    pregnancy = category("pregnancy"),
    custom = category("custom");
  const reminder = document.querySelector<HTMLElement>(
    "#growth-card .growth-reminder",
  );
  if (reminder) work.append(reminder);
  const maternity = document.getElementById("pregnancy-card");
  if (maternity) {
    pregnancy.append(maternity);
    for (const details of maternity.querySelectorAll("details"))
      details.open = false;
  }
  const info = document.createElement("p");
  info.className = "pregnancy-hint";
  custom.append(info);
  const form = document.createElement("form");
  form.className = "notification-form";
  form.innerHTML =
    '<label><span data-n="title"></span><input name="title" maxlength="60" required></label><label><span data-n="content"></span><textarea name="content" rows="3" maxlength="500" required></textarea></label><div class="notification-grid"><label><span data-n="date"></span><input name="date" type="date" min="2000-01-01" max="2200-12-31" required></label><label><span data-n="time"></span><input name="time" type="time" required></label></div><label><span data-n="repeat"></span><select name="repeat"></select></label><div class="pregnancy-actions"><button type="submit" data-n="save"></button><button type="button" data-cancel data-n="cancel"></button></div>';
  const select = form.querySelector("select")!;
  for (const value of ["once", "daily", "weekly", "monthly", "yearly"]) {
    const option = document.createElement("option");
    option.value = value;
    option.dataset.n = value;
    select.append(option);
  }
  const field = (name: string) =>
    form.elements.namedItem(name) as HTMLInputElement;
  field("date").value = noticeDate();
  field("time").value = "09:00";
  const list = document.createElement("div"),
    status = document.createElement("p");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const retry = document.createElement("button");
  retry.type = "button";
  retry.onclick = () => {
    void notificationClient.refresh().catch(() => {});
  };
  custom.append(form, list, retry, status);
  let editing = "",
    editingRevision = 0,
    busy = false,
    message = "",
    issue = false;
  const reset = () => {
    editing = "";
    form.reset();
    field("date").value = noticeDate();
    field("time").value = "09:00";
  };
  const run = async (action: () => Promise<unknown>) => {
    if (busy) return;
    busy = true;
    message = "";
    paint();
    try {
      const result = await action();
      if (result === false) throw new Error("conflict");
      message = "saved";
      return true;
    } catch {
      message = "error";
      return false;
    } finally {
      busy = false;
      paint();
    }
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    const old = notificationClient.state?.items.find((i) => i.id === editing);
    const item: CustomNotice = {
      id: editing || crypto.randomUUID(),
      title: field("title").value.trim(),
      content: field("content").value.trim(),
      date: field("date").value,
      time: field("time").value,
      repeat: field("repeat").value as Repeat,
      enabled: old?.enabled ?? true,
      lastOccurrence: old?.lastOccurrence ?? "",
    };
    void run(async () => {
      validateNotice(item);
      if (editing && !old) throw new Error("deleted");
      const result = await notificationClient.change(
        "save",
        item,
        "",
        editing ? editingRevision : (notificationClient.state?.revision ?? 0),
      );
      if (result) reset();
      return result;
    });
  };
  form.querySelector<HTMLButtonElement>("[data-cancel]")!.onclick = () => {
    reset();
    message = "";
    paint();
  };
  function paint() {
    label.textContent = nc("tab");
    title.textContent = nc("tab");
    hint.textContent = nc("hint");
    info.textContent = nc("help");
    for (const c of categories) c.label.textContent = nc(c.key);
    for (const node of form.querySelectorAll<HTMLElement>("[data-n]"))
      node.textContent = nc(node.dataset.n as Parameters<typeof nc>[0]);
    for (const control of form.querySelectorAll<
      | HTMLInputElement
      | HTMLButtonElement
      | HTMLSelectElement
      | HTMLTextAreaElement
    >("input,button,select,textarea"))
      control.disabled = busy || !notificationClient.state || issue;
    form.setAttribute("aria-busy", String(busy || !notificationClient.state));
    retry.hidden = !issue;
    retry.textContent = nc("retry");
    status.textContent = issue
      ? nc("error")
      : message
        ? nc(message as "saved" | "error")
        : !notificationClient.state
          ? nc("loading")
          : "";
    list.replaceChildren();
    if (!notificationClient.state) return;
    if (!notificationClient.state.items.length) {
      const empty = document.createElement("p");
      empty.textContent = nc("empty");
      list.append(empty);
    }
    for (const item of notificationClient.state.items) {
      const row = document.createElement("article");
      row.className = "notification-row";
      const heading = document.createElement("strong");
      heading.textContent = item.title;
      const content = document.createElement("p");
      content.textContent = item.content;
      const meta = document.createElement("p");
      const next = nextOccurrence(item);
      meta.textContent = `${nc(item.repeat)} · ${item.date} ${item.time}\n${nc("next")}: ${next ? `${noticeDate(next)} ${item.time}` : nc("expired")}${item.lastOccurrence ? `\n${nc("shown")}: ${item.lastOccurrence.replace("T", " ")}` : ""}`;
      const toggle = document.createElement("input");
      toggle.type = "checkbox";
      toggle.checked = item.enabled;
      toggle.disabled = busy;
      toggle.setAttribute("aria-label", `${nc("enabled")}: ${item.title}`);
      toggle.onchange = () => {
        void run(() =>
          notificationClient.change("save", {
            ...item,
            enabled: toggle.checked,
          }),
        );
      };
      const actions = document.createElement("div");
      actions.className = "pregnancy-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = nc("edit");
      edit.disabled = busy;
      edit.onclick = () => {
        editing = item.id;
        editingRevision = notificationClient.state!.revision;
        for (const key of [
          "title",
          "content",
          "date",
          "time",
          "repeat",
        ] as const)
          field(key).value = item[key];
        form.scrollIntoView({ block: "nearest" });
        field("title").focus();
      };
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = nc("remove");
      remove.disabled = busy;
      remove.onclick = () => {
        const confirm = document.createElement("div");
        confirm.className = "notification-row";
        const question = document.createElement("p");
        question.textContent = nc("confirm");
        const yes = document.createElement("button"),
          no = document.createElement("button");
        yes.type = no.type = "button";
        yes.textContent = nc("yes");
        no.textContent = nc("cancel");
        yes.onclick = () => {
          void run(async () => {
            const result = await notificationClient.change("remove", item);
            if (result && editing === item.id) reset();
            return result;
          });
        };
        no.onclick = () => {
          confirm.remove();
          remove.disabled = busy;
        };
        confirm.append(question, yes, no);
        row.append(confirm);
        remove.disabled = true;
      };
      actions.append(edit, remove);
      row.append(toggle, heading, content, meta, actions);
      list.append(row);
    }
  }
  const unsubscribe = notificationClient.subscribe((_state, error) => {
    issue = error;
    paint();
  });
  const off1 = onLocaleChange(paint),
    off2 = onLocaleLoaded(paint);
  window.addEventListener(
    "pagehide",
    () => {
      unsubscribe();
      off1();
      off2();
    },
    { once: true },
  );
  paint();
}
