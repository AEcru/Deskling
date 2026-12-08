import { getActiveLocale, onLocaleChange, onLocaleLoaded, t } from './i18n';
import { growthClient } from './growthClient';
import { dailyReminderCopy, growthCountdownLabel } from './growthCopy';
import { initialDailyReminder, nextDailyDeadline } from './dailyReminder';
import { settingsIcon } from './settingsIcons';
import { remainingTime, type CompanionCue, type GrowthAction, type GrowthSnapshot } from './growthTypes';
import './growth.css';

export function mountGrowthPanel(): void {
  const host = document.querySelector<HTMLElement>('[data-tab-panel="interact"]');
  if (!host || document.getElementById('growth-card')) return;
  const card = document.createElement('section');
  card.id = 'growth-card'; card.className = 'menu-card growth-card';
  card.innerHTML = `
    <section class="growth-reminder">
      <div class="growth-reminder-head"><span data-icon="alarm"></span><div><h2 data-ui="reminderTitle"></h2><p data-daily="hint"></p><div class="growth-deadline" data-value="countdown"></div></div></div>
      <label class="growth-toggle"><span class="growth-toggle-copy" data-daily="enabled"></span><input type="checkbox" role="switch" data-setting="daily" checked></label>
      <form class="growth-countdown-form">
        <label><span data-copy="time"></span><input name="time" type="time" value="18:00" required></label>
        <button type="submit" class="growth-primary" data-daily="save"></button>
        <details class="growth-name-edit"><summary data-ui="reminderOptions"></summary><label><span data-copy="label"></span><input name="label" maxlength="24" required autocomplete="off"></label><div class="growth-actions"><button type="button" data-action="focus" data-copy="focus"></button><button type="button" data-action="clear" data-daily="cancelFocus"></button></div></details>
      </form>
    </section>
    <div class="growth-stats">
      <div><span data-icon="keyboard"></span><span data-ui="sessionShort"></span><strong data-value="session">—</strong></div>
      <div><span data-icon="layers"></span><span data-ui="totalShort"></span><strong data-value="total">—</strong></div>
      <div><span data-icon="seedling"></span><span data-ui="pointsShort"></span><strong data-value="points">—</strong></div>
    </div>
    <div class="growth-energy"><span data-icon="battery"></span><div class="growth-energy-copy"><strong data-ui="energyTitle"></strong><span data-value="energy"></span><small data-value="energyHint"></small></div><button type="button" data-action="feed"></button></div>
    <label class="growth-toggle"><span data-icon="chart"></span><span class="growth-toggle-copy"><strong data-copy="counting"></strong><small data-ui="countingHint"></small></span><input type="checkbox" role="switch" data-setting="counting"></label>
    <label class="growth-toggle"><span data-icon="desktop"></span><span class="growth-toggle-copy"><strong data-copy="hud"></strong><small data-ui="hudHint"></small></span><input type="checkbox" role="switch" data-setting="hud"></label>
    <details class="growth-previews"><summary data-copy="preview"></summary><p class="growth-intro" data-copy="previewHint"></p><div class="growth-preview-buttons"></div></details>
    <details class="growth-help"><summary data-copy="rulesTitle"></summary><p data-copy="rules"></p><div class="growth-progress-head"><span data-copy="milestone"></span><span data-value="progress"></span></div><progress class="growth-progress" max="5000" value="0"></progress></details>
    <button type="button" class="growth-retry hidden" data-action="retry" data-copy="retry"></button>
    <p class="growth-status" role="status" aria-live="polite"></p>`;
  for (const slot of card.querySelectorAll<HTMLElement>('[data-icon]')) {
    slot.replaceWith(settingsIcon(slot.dataset.icon as Parameters<typeof settingsIcon>[0]));
  }
  host.prepend(card);
  const reminder = card.querySelector<HTMLElement>('.growth-reminder')!;
  const find = <T extends HTMLElement>(selector: string):T => (card.querySelector<T>(selector) ?? (reminder.matches(selector) ? reminder : reminder.querySelector<T>(selector))) as T;
  const all = <T extends HTMLElement>(selector:string):T[] => [...card.querySelectorAll<T>(selector),...(!card.contains(reminder)?reminder.querySelectorAll<T>(selector):[])];
  const on = (type:'click'|'change',listener:(event:Event)=>void) => {card.addEventListener(type,listener);reminder.addEventListener(type,listener);};
  const reminderStatus = document.createElement('p');reminderStatus.setAttribute('role','status');reminderStatus.className='growth-status';reminder.append(reminderStatus);
  const status = card.querySelector<HTMLParagraphElement>(':scope > .growth-status')!;
  const label = find<HTMLInputElement>('[name="label"]');
  label.setAttribute('aria-label', t('growth.label'));
  // Native required validation runs before submit; reveal its control before focus.
  label.addEventListener('invalid', () => { find<HTMLDetailsElement>('.growth-name-edit').open = true; });
  const time = find<HTMLInputElement>('[name="time"]');
  const previewButtons = find<HTMLDivElement>('.growth-preview-buttons');
  const cues: CompanionCue[] = ['enter', 'erase', 'space', 'overload', 'rage', 'idle3', 'idle6', 'idle10', 'milestone', 'feed'];
  for (const cue of cues) {
    const button = document.createElement('button');
    button.type = 'button'; button.dataset.cue = cue; button.dataset.copy = `cue_${cue}`;
    previewButtons.appendChild(button);
  }
  let state: GrowthSnapshot | null = null, unavailable = false, busy = false, initialized = false;
  let labelEdited = false, timeEdited = false, initialLabel = '';
  time.addEventListener('input', () => { timeEdited = true; });
  label.addEventListener('input', () => { labelEdited = true; });
  let lastMessage: 'saved' | 'error' | '' = '';
  const paint = () => {
    for (const element of all<HTMLElement>('[data-copy]')) {
      element.textContent = t(`growth.${element.dataset.copy}`);
    }
    for (const element of all<HTMLElement>('[data-ui]')) element.textContent = t(`settingsUi.${element.dataset.ui}`);
    const dailyCopy = dailyReminderCopy();
    for (const element of all<HTMLElement>('[data-daily]')) element.textContent = dailyCopy[element.dataset.daily as keyof typeof dailyCopy];
    label.setAttribute('aria-label', t('growth.label'));
    card.setAttribute('aria-busy', String(busy || !state && !unavailable));
    card.classList.toggle('growth-loading', !state && !unavailable);
    for (const element of all<HTMLInputElement | HTMLButtonElement>('button,input')) element.disabled = busy || !state || unavailable;
    const retry = find<HTMLButtonElement>('[data-action="retry"]');
    retry.disabled = busy; retry.classList.toggle('hidden', !unavailable);
    status.textContent = unavailable ? t('growth.unavailable') : busy ? t('growth.saving')
      : lastMessage ? t(`growth.${lastMessage}`) : !state ? t('growth.loading') : '';
    reminderStatus.textContent=status.textContent;
    if (!state) return;
    const s = state;
    find('.growth-reminder').classList.toggle('has-countdown', Boolean(s.countdownAt));
    const daily = s.dailyReminder ?? initialDailyReminder(s);
    find<HTMLInputElement>('[data-setting="daily"]').checked = daily.enabled;
    if (!initialized || !timeEdited) time.value = `${String(Math.floor(daily.minute / 60)).padStart(2, '0')}:${String(daily.minute % 60).padStart(2, '0')}`;
    if (!labelEdited) { initialLabel = daily.label; label.value = growthCountdownLabel(initialLabel); }
    initialized = true;
    for (const [field, value] of Object.entries({ session: s.sessionKeys, total: s.totalKeys, points: s.points })) {
      find(`[data-value="${field}"]`).textContent = value.toLocaleString(getActiveLocale());
    }
    const progress = s.totalKeys % s.milestoneEvery;
    const bar = find<HTMLProgressElement>('progress');bar.max = s.milestoneEvery;bar.value = progress;
    bar.setAttribute('aria-label', t('growth.milestone'));
    find('[data-value="progress"]').textContent = `${progress.toLocaleString(getActiveLocale())} / ${s.milestoneEvery.toLocaleString(getActiveLocale())}`;
    const energized = s.energyUntil > Date.now();
    find('[data-value="energy"]').textContent = energized ? t('growth.energyRemaining', { time: remainingTime(s.energyUntil) }) : t('growth.needsEnergy');
    find('[data-value="energyHint"]').textContent = t('settingsUi.energyHint', { cost: s.feedCost, hours: s.energyDurationMs / 3_600_000 });
    const feed = find<HTMLButtonElement>('[data-action="feed"]');
    feed.textContent = energized ? t('growth.energized') : t('growth.feed', { cost: s.feedCost });
    feed.disabled = busy || unavailable || energized || s.points < s.feedCost;
    feed.title = s.points < s.feedCost ? t('growth.needPoints', { cost: s.feedCost }) : '';
    find<HTMLInputElement>('[data-setting="counting"]').checked = s.countingEnabled;
    find<HTMLInputElement>('[data-setting="hud"]').checked = s.hudVisible;
    find('[data-value="countdown"]').textContent = !s.countdownAt ? t('growth.none')
      : `${growthCountdownLabel(s.countdownLabel)} · ${s.countdownAt <= Date.now() ? t('growth.finished') : remainingTime(s.countdownAt)}`;
    find<HTMLButtonElement>('[data-action="clear"]').disabled = busy || unavailable || !s.focusPending;
  };
  const run = async (action: GrowthAction) => {
    if (busy || !state || unavailable) return;
    busy = true;lastMessage = '';paint();
    try { await growthClient.command(action);lastMessage = 'saved'; }
    catch (error) { console.warn('[growth] Action failed', error);lastMessage = 'error'; }
    finally { busy = false;paint(); }
  };
  on('click', ev => {
    const button = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!button || button.disabled) return;
    if (button.dataset.cue) { void run({ action: 'preview', cue: button.dataset.cue as CompanionCue });return; }
    switch (button.dataset.action) {
      case 'feed': void run({ action: 'feed' });break;
      case 'focus': void run({ action: 'set-countdown', deadline: Date.now() + 25 * 60_000, label: 'growth.focusName' });break;
      case 'clear': void run({ action: 'clear-countdown' });break;
      case 'retry': void growthClient.retry().catch(() => { lastMessage = 'error';paint(); });break;
    }
  });
  on('change', ev => {
    const input = ev.target as HTMLInputElement;
    if (input.dataset.setting === 'counting') void run({ action: 'set-counting', enabled: input.checked });
    if (input.dataset.setting === 'hud') void run({ action: 'set-hud', visible: input.checked });
  });
  const saveDaily = (enabled: boolean) => {
    if (!state) return;
    const previous = state.dailyReminder ?? initialDailyReminder(state);
    if (enabled && (!time.reportValidity() || !label.reportValidity())) return;
    const [hours, minutes] = time.value.split(':').map(Number);
    const minute = enabled ? hours * 60 + minutes : previous.minute;
    if (!Number.isInteger(minute) || minute < 0 || minute >= 1440) return;
    const name = enabled && labelEdited ? label.value.trim() : previous.label;
    void run({ action: 'set-daily-reminder', enabled, minute, label: name || 'growth.workday',
      deadline: enabled ? nextDailyDeadline(minute) : 0 });
  };
  find<HTMLInputElement>('[data-setting="daily"]').addEventListener('change', ev => {
    saveDaily((ev.target as HTMLInputElement).checked);
  });
  find<HTMLFormElement>('form').addEventListener('submit', ev => {
    ev.preventDefault();
    saveDaily(find<HTMLInputElement>('[data-setting="daily"]').checked);
  });
  const unsub = growthClient.subscribe((next, error) => { state = next;unavailable = error;paint(); });
  const locale1 = onLocaleChange(paint), locale2 = onLocaleLoaded(paint);
  const timer = window.setInterval(() => { if (!document.hidden && (card.getClientRects().length || reminder.getClientRects().length)) paint(); }, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void growthClient.refresh().catch(() => {}); });
  window.addEventListener('pagehide', () => { clearInterval(timer);unsub();locale1();locale2(); }, { once: true });
}
