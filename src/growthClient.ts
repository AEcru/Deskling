import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { dailyNeedsScheduling, initialDailyReminder, nextDailyDeadline } from './dailyReminder';
import type { GrowthAction, GrowthEffect, GrowthSnapshot } from './growthTypes';

type StateListener = (state: GrowthSnapshot | null, unavailable: boolean) => void;

class GrowthClient {
  private current: GrowthSnapshot | null = null;
  private unavailable = false;
  private started: Promise<void> | null = null;
  private readonly subscribers = new Set<StateListener>();
  private readonly effects = new Set<(effect: GrowthEffect) => void>();
  private unlisten: UnlistenFn[] = [];
  private disposed = false;
  private dailySyncing = false;
  private dailyTimer: ReturnType<typeof setInterval> | null = null;

  private async syncDailyReminder(): Promise<void> {
    const state = this.current;
    // A still-running older native binary does not yet support this contract.
    if (!state || state.dailyReminder === undefined || this.dailySyncing || this.disposed) return;
    const daily = state.dailyReminder ?? initialDailyReminder(state);
    if (state.dailyReminder && !dailyNeedsScheduling(daily)) return;
    this.dailySyncing = true;
    try {
      const deadline = nextDailyDeadline(daily.minute);
      await this.command(state.dailyReminder
        ? { action: 'sync-daily-reminder', expected_deadline: daily.deadline, deadline }
        : { action: 'set-daily-reminder', enabled: daily.enabled, minute: daily.minute, label: daily.label, deadline, only_if_missing: true });
    } catch (error) { console.warn('[growth] Daily reminder scheduling failed; will retry', error); }
    finally { this.dailySyncing = false; }
  }

  private register(unlisten: UnlistenFn): boolean {
    if (this.disposed) { unlisten();return false; }
    this.unlisten.push(unlisten);return true;
  }

  get state(): GrowthSnapshot | null { return this.current; }

  subscribe(listener: StateListener): () => void {
    this.subscribers.add(listener);
    listener(this.current, this.unavailable);
    void this.start();
    return () => this.subscribers.delete(listener);
  }

  onEffect(listener: (effect: GrowthEffect) => void): () => void {
    this.effects.add(listener);
    void this.start();
    return () => this.effects.delete(listener);
  }

  private publish(next: GrowthSnapshot): void {
    if (!next || !Number.isFinite(next.revision) || !Number.isFinite(next.points)) return;
    if (this.current && next.revision < this.current.revision) return;
    this.current = next; this.unavailable = false;
    for (const listener of this.subscribers) listener(next, false);
    void this.syncDailyReminder();
  }

  private start(): Promise<void> {
    if (!this.started && !this.disposed) {
      this.started = (async () => {
        try {
          if (!this.register(await listen<GrowthSnapshot>('kuro-growth-state', ev => this.publish(ev.payload)))) return;
          if (!this.register(await listen<GrowthEffect>('kuro-growth-effect', ev => {
            if (!ev.payload || !Number.isFinite(ev.payload.serial)) return;
            for (const listener of this.effects) listener(ev.payload);
          }))) return;
          await this.refresh();
          if (!this.disposed && !this.dailyTimer) {
            this.dailyTimer = setInterval(() => { void this.syncDailyReminder(); }, 30_000);
          }
        } catch (error) {
          console.warn('[growth] Local progression unavailable', error);
          for (const unlisten of this.unlisten.splice(0)) unlisten();
          this.unavailable = true;
          for (const listener of this.subscribers) listener(this.current, true);
          this.started = null;
        }
      })();
    }
    return this.started ?? Promise.resolve();
  }

  async refresh(): Promise<void> {
    this.publish(await invoke<GrowthSnapshot>('get_growth_state'));
  }

  async retry(): Promise<void> {
    await this.start();
    if (!this.started) throw new Error('Growth events are unavailable');
    await this.refresh();
  }

  async command(action: GrowthAction): Promise<void> {
    const requestId = crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16)).join('-');
    const next = await invoke<GrowthSnapshot>('growth_command', { request: { ...action, requestId } });
    this.publish(next);
  }

  dispose(): void {
    this.disposed = true;
    if (this.dailyTimer) clearInterval(this.dailyTimer);
    for (const unlisten of this.unlisten.splice(0)) unlisten();
    this.subscribers.clear(); this.effects.clear();
  }
}

export const growthClient = new GrowthClient();
window.addEventListener('pagehide', () => growthClient.dispose(), { once: true });
