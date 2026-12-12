import { isGrowthKey, type CompanionCue } from './growthTypes';
import { CompanionTemper, previewTemper, type TemperFrame } from './companionTemper';

interface Clip { cue: CompanionCue; at: number; duration: number }
export interface ShowcaseFrame extends TemperFrame {
  cue: CompanionCue | null;
  progress: number;
  opacity: number;
  jump: number;
  streak: number;
  focus: number;
  hungry: boolean;
  suspended: boolean;
}

const DURATIONS: Record<CompanionCue, number> = {
  enter: 850, erase: 700, space: 470, idle3: 4500, idle6: 5500,
  idle10: 3000, milestone: 5200, countdown: 5200, feed: 3200, overload: 3500, rage: 6000,
};
const PRIORITY: Record<CompanionCue, number> = {
  enter: 1, erase: 1, space: 1, idle3: 0, idle6: 0,
  idle10: 0, milestone: 4, countdown: 4, feed: 3, overload: 2, rage: 2,
};
const STAGES = [180_000, 360_000, 600_000] as const;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** Ephemeral choreography only: no input text, persistence, timers, or additional rAF loop. */
export class CompanionShowcase {
  private clip: Clip | null = null;
  private lastActivity = performance.now();
  private lastTyped = -10000;
  private lastSpecial = -10000;
  private streak = 0;
  private idleStage = 0;
  private readonly suspended = new Set<string>();
  private hungry = false;
  private readonly temper = new CompanionTemper();

  setSuspended(reason: string, active: boolean, now = performance.now()): void {
    const changed = active ? !this.suspended.has(reason) : this.suspended.has(reason);
    if (!changed) return;
    if (active) this.suspended.add(reason);else this.suspended.delete(reason);
    if (reason === 'exclusive') {
      this.clip = null;
      this.streak = 0;
      this.lastActivity = now;
      this.idleStage = 0;
      this.temper.advance(now);
    } else {
      this.reset(now);
    }
  }

  reset(now = performance.now()): void {
    this.clip = null;this.lastActivity = now;this.idleStage = 0;
    this.lastTyped = -10000;this.streak = 0;
    this.temper.reset(now);
  }

  setHungry(hungry: boolean): void { this.hungry = hungry; }

  recordInput(vk: number | null, repeat = false, now = performance.now()): void {
    if (this.suspended.size) return;
    this.lastActivity = now;this.idleStage = 0;
    if (this.clip?.cue.startsWith('idle')) this.clip = null;
    if (vk === null || repeat || !isGrowthKey(vk)) return;
    this.temper.recordKey(now);
    this.streak = now - this.lastTyped < 1800 ? Math.min(999, this.streak + 1) : 1;
    this.lastTyped = now;
    if (now - this.lastSpecial > 350) {
      const cue = vk === 13 ? 'enter' : vk === 8 || vk === 46 ? 'erase' : vk === 32 ? 'space' : null;
      if (cue && this.play(cue, now)) this.lastSpecial = now;
    }
  }

  play(cue: CompanionCue, now = performance.now(), preview = false): boolean {
    if (this.suspended.size) return false;
    if (!preview && this.clip && now - this.clip.at < this.clip.duration
      && PRIORITY[this.clip.cue] > PRIORITY[cue]) return false;
    this.clip = { cue, at: now, duration: DURATIONS[cue] };
    if (preview) { this.lastActivity = now;this.idleStage = 0; }
    return true;
  }

  advance(now: number, allowIdle: boolean): CompanionCue | null {
    if (this.suspended.size) return null;
    this.temper.advance(now);
    if (this.clip && now - this.clip.at >= this.clip.duration) this.clip = null;
    if (!allowIdle) { this.lastActivity = now;this.idleStage = 0;return null; }
    const idle = now - this.lastActivity;
    const stage = idle >= STAGES[2] ? 3 : idle >= STAGES[1] ? 2 : idle >= STAGES[0] ? 1 : 0;
    if (stage > this.idleStage) {
      this.idleStage = stage;
      const cue = (['idle3', 'idle6', 'idle10'] as const)[stage - 1];
      this.play(cue, now);
      return cue;
    }
    return null;
  }

  setResting(now: number, resting: boolean): void {
    this.temper.setResting(now, resting);
  }

  soothe(now: number, kind: 'pet' | 'feed'): void {
    if (!this.suspended.has('privacy')) this.temper.soothe(now, kind);
  }

  get hasTypingMood(): boolean { return this.temper.active; }

  hasActiveAction(now: number): boolean {
    return !this.suspended.size && (Boolean(this.clip && now - this.clip.at < this.clip.duration)
      || this.temper.isAnimating(now)
      || this.streak > 8 && now - this.lastTyped < 2200);
  }

  sample(now = performance.now(), awake = true): ShowcaseFrame {
    const clip = this.suspended.size ? null : this.clip;
    const progress = clip ? clamp((now - clip.at) / clip.duration) : 0;
    const active = clip && progress < 1;
    const cue = active ? clip.cue : null;
    const opacity = active ? Math.min(1, progress * 8, (1 - progress) * 7) : 0;
    const focus = this.suspended.size ? 0 : clamp((this.streak - 8) / 28) * clamp(1 - (now - this.lastTyped) / 2200);
    const temper = clip && (cue === 'overload' || cue === 'rage')
      ? previewTemper(cue, now - clip.at, opacity)
      : this.temper.sample(now, awake);
    const suppressed = this.suspended.size > 0 || Boolean(cue && PRIORITY[cue] > PRIORITY.rage);
    const state = suppressed ? this.temper.sample(now, false) : temper;
    return { ...state, cue, progress, opacity,
      jump: cue === 'space' ? Math.sin(progress * Math.PI) * 11 : 0,
      streak: focus > 0 ? this.streak : 0, focus,
      hungry: this.hungry && !this.suspended.size,
      suspended: this.suspended.size > 0,
    };
  }
}
