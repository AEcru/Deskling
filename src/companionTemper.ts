const HEAT_LIMIT = 100;
const RATE_WINDOW = 2000;
const MAX_KEYS_PER_SECOND = 12;
const BURST_CAPACITY = 2;
const REST_FADE_MS = 1800;
const TRANSITION_MS = 420;
const SMASH_PERIOD_MS = 820;

// Hysteresis keeps the emotion stable near each boundary while the pose blends continuously.
export const TYPING_MOOD_STAGES = [
  { name: 'uncomfortable', enter: 15, exit: 9, expression: .10 },
  { name: 'tired', enter: 30, exit: 23, expression: .24 },
  { name: 'angry', enter: 50, exit: 42, expression: .47 },
  { name: 'furious', enter: 70, exit: 62, expression: .75 },
  { name: 'rage', enter: 90, exit: 80, expression: .94 },
] as const;

export interface TemperFrame {
  heat: number;
  tier: number;
  expression: number;
  strain: number;
  relief: number;
  easingFrom: number;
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
  const smoke = ease((heat - 50) / 45) * opacity;
  const rage = tier === 5 ? ease((heat - TYPING_MOOD_STAGES[4].exit) / 20) * ease(rageElapsed / 900) * opacity * motion : 0;
  const phase = rageElapsed % SMASH_PERIOD_MS / SMASH_PERIOD_MS;
  const lift = phase < .30 ? ease(phase / .30) : phase < .43 ? 1 - ease((phase - .30) / .13) : 0;
  const impact = phase >= .43 && phase < .57 ? Math.sin((phase - .43) / .14 * Math.PI) : 0;
  return { heat, tier, relief: 0, easingFrom: 0, expression, strain, smoke, rage, lift: lift * 64 * rage, impact: impact * rage,
    lean: expression * .36 + rage * (.24 + impact * .40) };
}

export function previewTemper(cue: 'overload' | 'rage', elapsed: number, opacity: number): TemperFrame {
  return cue === 'rage' ? renderTemper(HEAT_LIMIT, 5, elapsed, opacity) : renderTemper(78, 4, 0, opacity);
}

const PAUSE_BUFFER_SECONDS = 1.2;
const BASE_COOLING = .22;
const PEAK_COOLING = 3.22;
const COOLING_SCALE = HEAT_LIMIT * Math.sqrt(BASE_COOLING / (PEAK_COOLING - BASE_COOLING));

// Integrate dH/dt = -(base + (peak - base) * (H / limit)^2).
// Cooling slows continuously and gives the same result after a skipped frame or nap.
function coolHeat(heat: number, seconds: number): number {
  if (seconds <= 0 || heat <= 0) return heat;
  const angle = Math.atan(heat / COOLING_SCALE) - seconds * BASE_COOLING / COOLING_SCALE;
  return angle > 0 ? COOLING_SCALE * Math.tan(angle) : 0;
}

/** Only bounded input timestamps are retained, never the key or typed text. */
export class CompanionTemper {
  private heat = 0;
  private visualHeat = 0;
  private tier = 0;
  private lastUpdate = 0;
  private lastInput = -Infinity;
  private rageAt = 0;
  private recent: number[] = [];
  private credits = BURST_CAPACITY;
  private fatigue = 0;
  private restSeconds = 0;
  private resting = false;
  private motion = 0;
  private lastPet = -Infinity;
  private easedAt = -Infinity;
  private easingFrom = 0;

  get active(): boolean { return this.visualHeat > 4 || this.heat > 4; }

  isAnimating(now: number): boolean {
    return now - this.easedAt < 2400 || (this.active && (now - this.lastInput < 3200
      || Math.abs(this.visualHeat - this.heat) > 1));
  }

  reset(now: number): void {
    this.heat = this.visualHeat = this.tier = this.fatigue = this.restSeconds = this.motion = 0;
    this.recent.length = 0;
    this.credits = BURST_CAPACITY;
    this.lastUpdate = now;
    this.lastInput = this.easedAt = this.lastPet = -Infinity;
    this.resting = false;
  }

  setResting(now: number, resting: boolean): void {
    if (resting === this.resting) return;
    this.advance(now);
    this.resting = resting;
  }

  soothe(now: number, kind: 'pet' | 'feed'): void {
    if (kind === 'pet' && now - this.lastPet < 500) return;
    this.advance(now);
    const amount = kind === 'feed' ? 32 : now - this.lastPet < 1100 ? 5 : 3;
    if (kind === 'pet') this.lastPet = now;
    this.heat = Math.max(0, this.heat - amount);
    this.fatigue *= kind === 'feed' ? .25 : .85;
    this.updateTier(now);
  }

  advance(now: number): void {
    // A queued animation frame can predate the key event that woke it.
    if (now <= this.lastUpdate) return;
    const elapsed = now - this.lastUpdate;
    const rest = this.restSeconds + elapsed / 1000;
    const cooling = rest - Math.max(PAUSE_BUFFER_SECONDS, this.restSeconds);
    this.heat = coolHeat(this.heat, cooling * (this.resting ? 1.5 : 1));
    this.restSeconds = this.heat === 0 ? 0 : rest;
    this.fatigue *= Math.exp(-elapsed / 14000);
    this.visualHeat += (this.heat - this.visualHeat) * (1 - Math.exp(-elapsed / TRANSITION_MS));
    const activity = clamp((this.recent.length - 4) / 8);
    const target = activity * (1 - ease((now - this.lastInput - 700) / REST_FADE_MS));
    this.motion += (target - this.motion) * (1 - Math.exp(-elapsed / 240));
    if (target === 0 && this.motion < .002) this.motion = 0;
    this.lastUpdate = now;
    this.updateTier(now);
  }

  recordKey(now: number): void {
    if (now < this.lastUpdate) return;
    const available = Math.min(BURST_CAPACITY, this.credits + (now - this.lastInput) * MAX_KEYS_PER_SECOND / 1000);
    if (available < 1) return;
    this.credits = available - 1;
    this.advance(now);
    this.lastInput = now;
    while (this.recent.length && now - this.recent[0] >= RATE_WINDOW) this.recent.shift();
    this.recent.push(now);
    const rate = this.recent.length * 1000 / RATE_WINDOW;
    if (rate < 3) return;
    // Reclaim rest time in proportion to effort. A short reply cannot restart a long cooldown.
    const effort = clamp((rate - 2) / 8);
    this.restSeconds = Math.max(0, this.restSeconds - .3 - effort * 2) * .94;
    this.fatigue = clamp(this.fatigue + effort / 100);
    const gain = (.06 + effort * .38) * (1 + this.fatigue * .24);
    // Only sustained input gets the full acceleration near the top.
    const heatRatio = this.heat / HEAT_LIMIT;
    const acceleration = .4 + (.9 + 1.15 * heatRatio) * heatRatio * (.85 + .15 * effort);
    this.heat = Math.min(HEAT_LIMIT, this.heat + gain * acceleration * Math.min(1, 10 / rate));
    this.updateTier(now);
  }

  private updateTier(now: number): void {
    const previous = this.tier;
    while (this.tier < TYPING_MOOD_STAGES.length && this.heat >= TYPING_MOOD_STAGES[this.tier].enter) this.tier++;
    while (this.tier > 0 && this.heat <= TYPING_MOOD_STAGES[this.tier - 1].exit) this.tier--;
    if (this.tier === 5 && previous !== 5) this.rageAt = now;
    if (previous > this.tier) {
      this.easingFrom = previous;
      this.easedAt = now;
    }
  }

  sample(now: number, visible = true): TemperFrame {
    if (!visible) return renderTemper(0, 0, 0, 0);
    const frame = renderTemper(this.visualHeat, this.tier, Math.max(0, now - this.rageAt),
      .65 + .35 * this.motion, this.motion);
    frame.heat = this.heat;
    const progress = (now - this.easedAt) / 2200;
    if (progress >= 0 && progress < 1 && this.tier < this.easingFrom) {
      frame.easingFrom = this.easingFrom;
      frame.relief = Math.sin(Math.PI * progress) * (1 - this.motion);
      frame.lean += frame.relief * (this.easingFrom === 5 ? .35 : .18);
    }
    return frame;
  }
}
