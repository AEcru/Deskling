const HEAT_LIMIT = 112;
const KEY_CREDITS_PER_SECOND = 7.5;
const BURST_CREDITS = 2;
const ACTIVE_COOLING = 2.8;
const IDLE_COOLING = 10;
const IDLE_GRACE_MS = 1400;
const MINUTE_MS = 60_000;
const REST_FADE_MS = 1800;
const TRANSITION_MS = 420;
const SMASH_PERIOD_MS = 820;

// Hysteresis keeps the emotion stable near each boundary while the pose blends continuously.
export const TYPING_MOOD_STAGES = [
  { name: 'uncomfortable', minutes: 2, enter: 12, exit: 8, expression: .10 },
  { name: 'tired', minutes: 4, enter: 26, exit: 21, expression: .24 },
  { name: 'angry', minutes: 6, enter: 44, exit: 37, expression: .47 },
  { name: 'furious', minutes: 8, enter: 66, exit: 56, expression: .75 },
  { name: 'rage', minutes: 10, enter: 92, exit: 79, expression: .94 },
] as const;

export interface TemperFrame {
  heat: number;
  tier: number;
  expression: number;
  strain: number;
  smoke: number;
  rage: number;
  lift: number;
  impact: number;
  lean: number;
}

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

function expressionAt(heat: number): number {
  let previousHeat = 4;
  let previousExpression = 0;
  for (const stage of TYPING_MOOD_STAGES) {
    if (heat <= stage.enter) {
      return previousExpression + (stage.expression - previousExpression) * ease((heat - previousHeat) / (stage.enter - previousHeat));
    }
    previousHeat = stage.enter;
    previousExpression = stage.expression;
  }
  return previousExpression + (1 - previousExpression) * ease((heat - previousHeat) / (HEAT_LIMIT - previousHeat));
}

export const SWEAT_DROPS = 4;

export function sweatDrop(strength: number, index: number, seconds: number) {
  const phase = (seconds * .66 + index * .37) % 1;
  const amount = ease(strength * SWEAT_DROPS - index);
  return {
    opacity: amount * Math.sin(Math.PI * phase) ** .6,
    fall: ease(phase),
    scale: (.75 + .35 * amount) * (1 - index * .09),
  };
}

function renderTemper(heat: number, tier: number, rageElapsed: number, opacity: number, motion = 1): TemperFrame {
  const expression = expressionAt(heat) * opacity;
  const strain = ease((heat - 4) / 34) * (1 - ease((heat - 44) / 35)) * opacity;
  const smoke = ease((heat - 44) / 52) * opacity;
  const rage = tier === 5 ? ease((heat - TYPING_MOOD_STAGES[4].exit) / 29) * ease(rageElapsed / 900) * opacity * motion : 0;
  const phase = rageElapsed % SMASH_PERIOD_MS / SMASH_PERIOD_MS;
  const lift = phase < .30 ? ease(phase / .30) : phase < .43 ? 1 - ease((phase - .30) / .13) : 0;
  const impact = phase >= .43 && phase < .57 ? Math.sin((phase - .43) / .14 * Math.PI) : 0;
  return { heat, tier, expression, strain, smoke, rage, lift: lift * 64 * rage, impact: impact * rage,
    lean: expression * .36 + rage * (.24 + impact * .40) };
}

export function previewTemper(cue: 'overload' | 'rage', elapsed: number, opacity: number): TemperFrame {
  return cue === 'rage' ? renderTemper(HEAT_LIMIT, 5, elapsed, opacity) : renderTemper(73, 4, 0, opacity);
}

/** Local animation state. Key bursts are rate-limited before heat is accumulated. */
export class CompanionTemper {
  private heat = 0;
  private visualHeat = 0;
  private holdUntil = -Infinity;
  private motionStart = -Infinity;
  private motionFrom = 0;
  private tier = 0;
  private lastUpdate: number | null = null;
  private lastInput = -Infinity;
  private rageAt = 0;
  private credits = BURST_CREDITS;

  get active(): boolean { return this.visualHeat > 4 || this.heat > 4; }

  isAnimating(now: number): boolean {
    return this.active && (now - this.lastInput < 3200 || now >= this.holdUntil);
  }

  private motion(now: number): number {
    const rise = this.motionFrom + (1 - this.motionFrom) * ease((now - this.motionStart) / 650);
    return rise * (1 - ease((now - this.lastInput - 700) / REST_FADE_MS));
  }

  reset(now: number): void {
    this.heat = 0;
    this.visualHeat = 0;
    this.holdUntil = -Infinity;
    this.motionStart = -Infinity;
    this.motionFrom = 0;
    this.tier = 0;
    this.lastUpdate = now;
    this.lastInput = -Infinity;
    this.rageAt = 0;
    this.credits = BURST_CREDITS;
  }

  advance(now: number): void {
    const previous = this.lastUpdate ?? now;
    // A queued animation frame can predate the key event that woke it.
    if (now < previous) return;
    const graceEnd = this.lastInput + IDLE_GRACE_MS;
    const activeMs = Math.max(0, Math.min(now, graceEnd) - previous);
    const idleMs = Math.max(0, now - Math.max(previous, graceEnd, this.holdUntil));
    this.credits = Math.min(BURST_CREDITS, this.credits + (now - previous) * KEY_CREDITS_PER_SECOND / 1000);
    // Once a stage is reached, apply typing cadence on input only. A pause keeps the exact progress.
    if (!this.tier) this.heat = Math.max(0, this.heat - activeMs * ACTIVE_COOLING / 1000);
    this.heat = Math.max(0, this.heat - idleMs * IDLE_COOLING / 1000);
    this.visualHeat += (this.heat - this.visualHeat) * (1 - Math.exp(-(now - previous) / TRANSITION_MS));
    this.lastUpdate = now;
    this.updateTier(now);
  }

  recordKey(now: number): void {
    this.advance(now);
    const interval = now - this.lastInput;
    if (interval > 700) {
      this.motionFrom = this.motion(now);
      this.motionStart = now;
    }
    this.lastInput = now;
    // Charge all elapsed typing time, including rate-limited events.
    const cost = this.tier ? Math.min(1, interval * ACTIVE_COOLING / 1000) : 0;
    const accepted = this.credits >= 1 ? 1 : 0;
    this.credits -= accepted;
    this.heat = Math.min(HEAT_LIMIT, this.heat + accepted - cost);
    this.updateTier(now);
    if (this.tier) this.holdUntil = now + TYPING_MOOD_STAGES[this.tier - 1].minutes * MINUTE_MS;
  }

  private updateTier(now: number): void {
    const previous = this.tier;
    while (this.tier < TYPING_MOOD_STAGES.length && this.heat >= TYPING_MOOD_STAGES[this.tier].enter) this.tier++;
    while (this.tier > 0 && this.heat < TYPING_MOOD_STAGES[this.tier - 1].exit) this.tier--;
    if (this.tier === 5 && previous !== 5) this.rageAt = now;
  }

  sample(now: number, visible = true): TemperFrame {
    if (!visible) return renderTemper(0, 0, 0, 0);
    const motion = this.motion(now);
    const frame = renderTemper(this.visualHeat, this.tier, Math.max(0, now - this.rageAt), .58 + .42 * motion, motion);
    frame.heat = this.heat;
    return frame;
  }
}
