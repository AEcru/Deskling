import { growthClient } from './growthClient';
import { getActiveLocale, onLocaleChange, onLocaleLoaded, t } from './i18n';
import { growthCountdownLabel } from './growthCopy';
import { remainingTime, type CompanionCue, type GrowthSnapshot } from './growthTypes';
import { settingsIcon, type SettingsIcon } from './settingsIcons';
import { GROWTH_HUD_SIZE, REMINDER_READING_SIZE, GrowthHudCycle, placeGrowthHud, type GrowthHudStage, type GrowthHudBounds } from './growthHudLayout';
import './growth.css';
import { PregnancyHud } from './pregnancyHud';
import { NotificationHud } from './notificationHud';
import './pregnancy.css';

export class GrowthDesktop {
  private pregnancy?: PregnancyHud;
  private customNotices?: NotificationHud;
  private lastKeyboardActivity = -Infinity;
  private snapshot: GrowthSnapshot | null = null;
  private readonly blocked = new Set<string>();
  private readonly hud = document.createElement('aside');
  private readonly values: HTMLElement[] = [];
  private readonly rows: HTMLElement[] = [];
  private readonly cycle = new GrowthHudCycle();
  private placementReady = false;
  private demand = 0;
  private wantsPlacement = false;
  private energy = false;
  private lastSerial = 0;
  private disposed = false;
  private pointerInside = false;
  private focusInside = false;
  private stage: GrowthHudStage | null = null;
  private viewport = { width: 0, height: 0 };
  private leaveTimer: number | null = null;
  private lastBoundsKey = '';
  private readonly cleanups: (() => void)[] = [];
  private readonly timer: number;
  private readonly onVisibility = () => this.paint();

  constructor(private readonly options: {
    onCue: (cue: CompanionCue) => void;
    onEnergy: (low: boolean) => void;
    onFed: () => void;
    onLayoutChange: () => void;
    isSuppressed: () => boolean;
    onInteractiveRect?: (bounds: GrowthHudBounds | null) => void;
  }) {
    this.hud.className = 'growth-hud';this.hud.hidden = true;
    this.options.onInteractiveRect?.(null);
    this.hud.style.setProperty('--growth-hud-width', `${GROWTH_HUD_SIZE.width}px`);
    this.hud.style.setProperty('--growth-hud-height', `${GROWTH_HUD_SIZE.height}px`);
    const icons: SettingsIcon[] = ['alarm', 'keyboard', 'seedling', 'battery'];
    for (const name of icons) {
      const row = document.createElement('div');row.className = 'growth-hud-row';
      const value = document.createElement('span');value.className = 'growth-hud-value';
      row.append(settingsIcon(name), value);this.hud.append(row);
      row.tabIndex = 0;row.setAttribute('role', 'group');
      this.rows.push(row);this.values.push(value);
    }
    document.body.appendChild(this.hud);
    this.hud.addEventListener('pointerenter', () => {
      if (this.leaveTimer !== null) window.clearTimeout(this.leaveTimer);
      this.leaveTimer = null;this.pointerInside = true;this.paint();
    });
    this.hud.addEventListener('pointerleave', () => {
      // Allow crossing the old compact boundary while the native apron is resizing.
      if (this.leaveTimer !== null) window.clearTimeout(this.leaveTimer);
      this.leaveTimer = window.setTimeout(() => {
        this.leaveTimer = null;this.pointerInside = false;this.paint();
      }, 250);
    });
    this.hud.addEventListener('focusin', () => { this.focusInside = true;this.paint(); });
    this.hud.addEventListener('focusout', event => {
      const next = (event as FocusEvent).relatedTarget as Node | null;
      this.focusInside = Boolean(next?.nodeType && this.hud.contains(next));this.paint();
    });
    for (const name of ['pointerdown', 'mousedown', 'contextmenu']) {
      this.hud.addEventListener(name, event => { event.stopPropagation();if (name === 'contextmenu') event.preventDefault(); });
    }
    this.cleanups.push(growthClient.subscribe((state, error) => {
      if (!error && state && this.snapshot && state.feedCount > this.snapshot.feedCount) this.options.onFed();
      this.snapshot = error ? null : state;
      this.paint();
    }));
    this.cleanups.push(growthClient.onEffect(event => {
      if (event.serial <= this.lastSerial) return;
      this.lastSerial = event.serial;
      if (!this.blocked.size && !document.hidden) this.options.onCue(event.cue);
    }));
    this.cleanups.push(onLocaleChange(() => this.paint(true)), onLocaleLoaded(() => this.paint(true)));
    this.timer = window.setInterval(() => this.paint(), 1000);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.pregnancy = new PregnancyHud(() => this.paint(), (celebrate) => this.options.onCue(celebrate ? 'milestone' : 'feed'));
    this.hud.append(this.pregnancy.element);
    this.customNotices = new NotificationHud(() => this.paint());
    this.hud.append(this.customNotices.element);
    window.addEventListener('pagehide', () => this.dispose(), { once: true });
  }

  get energyLow(): boolean { return this.energy; }
  notifyKeyboardActivity(): void { this.lastKeyboardActivity = performance.now(); }
  get horizontalDemand(): number { return this.demand; }

  setBlocked(reason: string, active: boolean): void {
    if (this.blocked.has(reason) === active) return;
    if (active) this.blocked.add(reason);else this.blocked.delete(reason);
    this.paint();
  }

  refreshPlacement(stage: GrowthHudStage | null, viewport: { width: number; height: number }): void {
    this.stage = stage;this.viewport = viewport;
    this.paint();
  }

  private place(reminder: boolean): void {
    const stage = this.stage, viewport = this.viewport;
    const reading = reminder && (this.pointerInside || this.focusInside);
    // Choose a side with room for reading before showing the compact preview.
    const roomy = stage ? placeGrowthHud(stage, viewport, {
      width: REMINDER_READING_SIZE.width,
      height: Math.min(REMINDER_READING_SIZE.height, viewport.height - 8),
    }) : null;
    const side = reminder ? roomy?.side : undefined;
    let size = { width: GROWTH_HUD_SIZE.width as number, height: GROWTH_HUD_SIZE.height as number };
    if (reading && stage) {
      const available = side === 'left' ? stage.left - GROWTH_HUD_SIZE.gap
        : side === 'right' ? viewport.width - stage.right - GROWTH_HUD_SIZE.gap
          : Math.max(stage.left, viewport.width - stage.right) - GROWTH_HUD_SIZE.gap;
      size = { width: Math.max(GROWTH_HUD_SIZE.width, Math.min(REMINDER_READING_SIZE.width, available)),
        height: Math.min(REMINDER_READING_SIZE.height, viewport.height - 8) };
    }
    const placement = stage ? placeGrowthHud(stage, viewport, size, side) : null;
    this.placementReady = Boolean(placement);
    this.hud.classList.toggle('is-reading-reminder', reading && Boolean(placement));
    this.hud.style.setProperty('--growth-hud-width', `${size.width}px`);
    this.hud.style.setProperty('--growth-hud-height', `${size.height}px`);
    if (placement) {
      this.hud.style.left = `${placement.left}px`;this.hud.style.top = `${placement.top}px`;
      this.hud.dataset.side = placement.side;
    }
  }

  private paint(refreshTooltip = false): void {
    if (this.disposed) return;
    const s = this.snapshot, now = Date.now();
    if (s) {
      const low = s.energyUntil <= now;
      if (low !== this.energy) { this.energy = low;this.options.onEnergy(low); }
    }
    const enabled = Boolean(s?.hudVisible && !this.blocked.size && !document.hidden && !this.options.isSuppressed());
    if (!enabled) { this.placementReady = false;this.pointerInside = false;this.focusInside = false; }
    const held = this.pointerInside || this.focusInside;
    const pregnancyWanted = this.pregnancy?.wantsDisplay(new Date(now), enabled && performance.now() - this.lastKeyboardActivity >= 5000, held) ?? false;
    const customWanted = this.customNotices?.wantsDisplay(enabled && !pregnancyWanted && performance.now() - this.lastKeyboardActivity >= 5000,new Date(now), held) ?? false;
    const reminderWanted = pregnancyWanted || customWanted;
    this.place(reminderWanted);
    const normalPhase = this.cycle.update(enabled, this.placementReady, now, this.pointerInside || this.focusInside);
    const phase = reminderWanted && enabled ? { requestSpace: true, visible: this.placementReady } : normalPhase;
    if (!phase.requestSpace) this.placementReady = false;
    // Keep the narrow apron stable between appearances, avoiding repeated window movement.
    const demand = enabled ? 2 * ((reminderWanted ? REMINDER_READING_SIZE.width : GROWTH_HUD_SIZE.width) + GROWTH_HUD_SIZE.gap) : 0;
    if (demand !== this.demand || phase.requestSpace !== this.wantsPlacement) {
      this.demand = demand;this.wantsPlacement = phase.requestSpace;this.options.onLayoutChange();
    }
    this.hud.hidden = !phase.visible || !s;
    const reminderVisible = reminderWanted && !this.hud.hidden;
    this.hud.classList.toggle('has-pregnancy-reminder', reminderVisible);
    for (const row of this.rows) row.hidden = reminderVisible;
    this.pregnancy?.paint(reminderVisible && pregnancyWanted);
    this.customNotices?.paint(reminderVisible && customWanted && !pregnancyWanted);
    // Measure after changing reminder classes and size, so the expanded text never clicks through.
    this.syncInteractiveBounds();
    if (reminderVisible || !s || this.hud.hidden) return;
    const count = (value: number) => value.toLocaleString(getActiveLocale());
    const compact = (value: number) => value < 1_000_000 ? count(value)
      : new Intl.NumberFormat(getActiveLocale(), { notation: 'compact', maximumFractionDigits: 1 }).format(value);
    const countdown = !s.countdownAt ? '—' : remainingTime(s.countdownAt, now);
    const energy = remainingTime(s.energyUntil, now).slice(0, 5);
    const items = [
      { label: t('growth.hudCountdown', { label: growthCountdownLabel(s.countdownLabel) }), value: countdown, tip: t('growth.hudCountdownTip'),
        description: !s.countdownAt ? t('growth.hudNotSet') : s.countdownAt <= now ? t('growth.finished') : countdown },
      { label: t('growth.total'), value: compact(s.totalKeys), description: count(s.totalKeys), tip: t('growth.hudKeysTip') },
      { label: t('growth.points'), value: compact(s.points), description: count(s.points), tip: t('growth.hudPointsTip') },
      { label: t('growth.hudEnergy'), value: energy, description: this.energy ? t('growth.hudLowEnergy') : remainingTime(s.energyUntil, now), tip: t('growth.hudEnergyTip') },
    ];
    for (const [index, item] of items.entries()) {
      this.values[index].textContent = item.value;
      const title = `${item.label}: ${item.description}\n${item.tip}`;
      if (refreshTooltip || !this.pointerInside && !this.focusInside || !this.rows[index].title) {
        if (this.rows[index].title !== title) this.rows[index].title = title;
      }
      this.rows[index].setAttribute('aria-label', `${item.label}: ${item.description}. ${item.tip}`);
    }
    this.hud.setAttribute('aria-label', items.map(item => `${item.label}: ${item.description}`).join('; '));
  }

  private syncInteractiveBounds(): void {
    if (!this.options.onInteractiveRect) return;
    const r = !this.hud.hidden ? this.hud.getBoundingClientRect() : null;
    const bounds = r && r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null;
    const key = JSON.stringify(bounds);
    if (key !== this.lastBoundsKey) { this.lastBoundsKey = key;this.options.onInteractiveRect(bounds); }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;clearInterval(this.timer);
    if (this.leaveTimer !== null) window.clearTimeout(this.leaveTimer);
    this.options.onInteractiveRect?.(null);
    document.removeEventListener('visibilitychange', this.onVisibility);
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    if (this.demand) { this.demand = 0;this.options.onLayoutChange(); }
    this.pregnancy?.dispose();
    this.customNotices?.dispose();
    this.hud.remove();
  }
}
