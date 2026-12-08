import { nc } from './notificationCopy';
import { getActiveLocale } from './i18n';
import { nextOccurrence, noticeDate, type CustomNotice } from './notificationSchedule';

interface NoticeListActions {
  busy: boolean;
  expanded: Set<string>;
  onToggle: (item: CustomNotice, enabled: boolean) => void;
  onEdit: (item: CustomNotice) => void;
  onRemove: (item: CustomNotice) => void;
}

/** Render user text with textContent only; dates always use the local calendar. */
export function renderNotificationRow(item: CustomNotice, options: NoticeListActions): HTMLElement {
  const row = document.createElement('article');
  row.className = 'notification-row';
  row.classList.toggle('is-paused', !item.enabled);
  const head = document.createElement('header');
  head.className = 'notification-row-head';
  const heading = document.createElement('strong');
  heading.textContent = item.title;
  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.setAttribute('role', 'switch');
  toggle.checked = item.enabled;
  toggle.disabled = options.busy;
  toggle.setAttribute('aria-label', `${nc('enabled')}: ${item.title}`);
  toggle.dataset.focus = `${item.id}:toggle`;
  toggle.onchange = () => options.onToggle(item, toggle.checked);
  head.append(heading, toggle);

  const content = document.createElement('p');
  content.className = 'notification-row-content';
  content.textContent = item.content;
  const meta = document.createElement('p');
  meta.className = 'notification-row-meta';
  const next = nextOccurrence(item);
  const nextText = next ? `${noticeDate(next)} ${item.time}` : nc('expired');
  const schedule = document.createElement('span');
  schedule.textContent = `${nc(item.repeat)} · ${item.time}`;
  const nextLabel = document.createElement('span');
  nextLabel.textContent = item.enabled ? `${nc('next')}: ${nextText}` : nc('disabled');
  meta.append(schedule, nextLabel);

  const details = document.createElement('p');
  details.className = 'notification-row-meta';
  const date = document.createElement('span');
  date.textContent = `${nc('date')}: ${item.date}`;
  details.append(date);
  if (item.lastOccurrence) {
    const shown = document.createElement('span');
    shown.textContent = `${nc('shown')}: ${item.lastOccurrence.replace('T', ' ')}`;
    details.append(shown);
  }

  const actions = document.createElement('div');
  actions.className = 'notification-row-actions';
  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'notification-text-button';
  more.dataset.focus = `${item.id}:more`;
  const syncExpanded = () => {
    const open = options.expanded.has(item.id);
    row.classList.toggle('is-expanded', open);
    details.hidden = !open;
    more.textContent = nc(open ? 'less' : 'more');
    more.setAttribute('aria-expanded', String(open));
  };
  more.onclick = () => {
    if (options.expanded.has(item.id)) options.expanded.delete(item.id);
    else options.expanded.add(item.id);
    syncExpanded();
  };
  syncExpanded();
  const edit = document.createElement('button');
  edit.type = 'button';
  edit.textContent = nc('edit');
  edit.disabled = options.busy;
  edit.dataset.focus = `${item.id}:edit`;
  edit.onclick = () => options.onEdit(item);
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'notification-delete';
  remove.textContent = nc('remove');
  remove.disabled = options.busy;
  remove.dataset.focus = `${item.id}:remove`;
  remove.onclick = () => {
    if (options.busy || row.querySelector('.notification-confirm')) return;
    const confirm = document.createElement('div');
    confirm.className = 'notification-confirm';
    confirm.setAttribute('role', 'group');
    confirm.setAttribute('aria-label', nc('confirm'));
    const question = document.createElement('p');
    question.textContent = nc('confirm');
    const yes = document.createElement('button'), no = document.createElement('button');
    yes.type = no.type = 'button';
    yes.textContent = nc('yes');
    yes.className = 'notification-delete';
    no.textContent = nc('cancel');
    yes.onclick = () => options.onRemove(item);
    no.onclick = () => { confirm.remove();remove.disabled = false;remove.focus(); };
    confirm.append(question, yes, no);
    row.append(confirm);
    remove.disabled = true;
    no.focus();
  };
  actions.append(more, edit, remove);
  row.append(head, content, meta, details, actions);
  row.lang = getActiveLocale();
  return row;
}
