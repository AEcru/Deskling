import { onLocaleChange, onLocaleLoaded } from "./i18n";
import { nc } from "./notificationCopy";
import { notificationClient } from "./notificationClient";
import {
  noticeDate,
  validateNotice,
  type CustomNotice,
  type Repeat,
} from "./notificationSchedule";
import { settingsIcon } from "./settingsIcons";
import { renderNotificationRow } from "./notificationList";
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
  const title = document.createElement("h1");
  title.className = "notification-page-title";
  panel.append(title);
  const categories: Array<{
    key: "work" | "pregnancy" | "custom";
    section: HTMLDetailsElement;
    label: HTMLElement;
  }> = [];
  const category = (key: "work" | "pregnancy" | "custom") => {
    const section = document.createElement("details");
    section.className = "notification-category";
    const summary = document.createElement("summary");
    summary.append(settingsIcon(key === 'pregnancy' ? 'seedling' : key === 'custom' ? 'layers' : 'alarm'));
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
  const info = document.createElement("p"), help = document.createElement('details'),
    helpTitle = document.createElement('summary');
  help.className = 'notification-help';
  info.className = "pregnancy-hint";
  help.append(helpTitle, info);
  const toolbar = document.createElement('div'), add = document.createElement('button'),
    count = document.createElement('span');
  toolbar.className = 'notification-toolbar';
  add.type = 'button';
  add.className = 'notification-add';
  add.setAttribute('aria-controls', 'notification-editor');
  toolbar.append(count, add);
  const editor = document.createElement('section'), editorTitle = document.createElement('h2');
  editor.id = 'notification-editor';
  editor.className = 'notification-editor';
  editor.hidden = true;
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
  editor.append(editorTitle, form);
  const list = document.createElement("div"),
    status = document.createElement("p");
  list.className = 'notification-list';
  status.className = 'notification-status';
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const retry = document.createElement("button");
  retry.type = "button";
  retry.onclick = () => {
    void notificationClient.refresh().catch(() => {});
  };
  custom.append(toolbar, editor, list, retry, status, help);
  let editing = "",
    editingRevision = 0,
    busy = false,
    message = "",
    issue = false;
  const expanded = new Set<string>();
  const badge = document.createElement('span');
  badge.className = 'notification-category-count';
  custom.querySelector('summary')!.append(badge);
  const reset = () => {
    editing = "";
    form.reset();
    field("date").value = noticeDate();
    field("time").value = "09:00";
    editor.hidden = true;
  };
  add.onclick = () => {
    if (!editor.hidden) { field('title').focus();return; }
    reset();
    editor.hidden = false;
    message = '';
    paint();
    field('title').focus();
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
    try { validateNotice(item); }
    catch {
      message = 'invalid';
      paint();
      return;
    }
    void run(async () => {
      if (editing && !old) throw new Error("deleted");
      const result = await notificationClient.change(
        "save",
        item,
        "",
        editing ? editingRevision : (notificationClient.state?.revision ?? 0),
      );
      if (result) reset();
      return result;
    }).then(saved => { if (saved) add.focus(); });
  };
  form.querySelector<HTMLButtonElement>("[data-cancel]")!.onclick = () => {
    reset();
    message = "";
    paint();
    add.focus();
  };
  function paint() {
    label.textContent = nc("tab");
    title.textContent = nc("tab");
    info.textContent = nc("help");
    helpTitle.textContent = nc('rules');
    add.textContent = `+ ${nc('add')}`;
    add.disabled = busy || !notificationClient.state || issue;
    add.setAttribute('aria-expanded', String(!editor.hidden));
    editorTitle.textContent = nc(editing ? 'editTitle' : 'add');
    field('title').placeholder = nc('titlePlaceholder');
    field('content').placeholder = nc('contentPlaceholder');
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
        ? nc(message as "saved" | "error" | "invalid")
        : !notificationClient.state
          ? nc("loading")
          : "";
    status.hidden = !status.textContent;
    status.classList.toggle('is-error', issue || message === 'error' || message === 'invalid');
    const state = notificationClient.state;
    const total = state?.items.length ?? 0;
    const enabled = state?.items.filter(item => item.enabled).length ?? 0;
    badge.textContent = String(total);
    badge.hidden = !state;
    count.textContent = state ? `${nc('enabled')} ${enabled} / ${total}` : '';
    const focused = list.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.focus : '';
    list.replaceChildren();
    list.classList.toggle('is-loading', !state && !issue);
    if (!state) {
      if (!issue) for (let i = 0; i < 2; i++) {
        const skeleton = document.createElement('div');
        skeleton.className = 'notification-skeleton';
        skeleton.setAttribute('aria-hidden', 'true');
        list.append(skeleton);
      }
      return;
    }
    if (!state.items.length) {
      const empty = document.createElement("p");
      empty.textContent = nc("empty");
      empty.className = 'notification-empty';
      list.append(empty);
    }
    for (const item of state.items) {
      list.append(renderNotificationRow(item, {
        busy: busy || issue,
        expanded,
        onToggle: (notice, enabled) => {
          void run(() => notificationClient.change('save', { ...notice, enabled }));
        },
        onEdit: item => {
        editing = item.id;
        editingRevision = state.revision;
        for (const key of [
          "title",
          "content",
          "date",
          "time",
          "repeat",
        ] as const)
          field(key).value = item[key];
        editor.hidden = false;
        message = '';
        paint();
        form.scrollIntoView({ block: "nearest" });
        field("title").focus();
        },
        onRemove: item => {
          void run(async () => {
            const result = await notificationClient.change("remove", item);
            if (result && editing === item.id) reset();
            return result;
          });
        },
      }));
    }
    if (focused && !busy) Array.from(list.querySelectorAll<HTMLElement>('[data-focus]'))
      .find(node => node.dataset.focus === focused)?.focus({ preventScroll: true });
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
