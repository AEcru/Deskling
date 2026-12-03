const POLICY = {
  perKey: 1,
  activeCooling: 1.5,
  idleCooling: 8,
  idleGrace: 1_800,
  maxHeat: 100,
  smashPeriod: 640,
  stages: [{ enter: 24, exit: 14 }, { enter: 64, exit: 48 }],
} as const;

export interface TemperFrame {
  heat: number;
  tier: number;
  smoke: number;
  rage: number;
  lift: number;
  impact: number;
  lean: number;
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => { const t = clamp(v);return t * t * (3 - 2 * t); };

/** Ephemeral, aggregate input intensity. No keys/text, storage, timer or render loop. */
export class CompanionTemper {
  private heat = 0;
  private tier = 0;
  private lastUpdate: number | null = null;
  private lastInput = -Infinity;
  private rageAt = 0;

  reset(now: number): void {
    this.heat = 0;this.tier = 0;this.lastUpdate = now;this.lastInput = -Infinity;this.rageAt = 0;
  }

  advance(now: number): void {
    const previous = this.lastUpdate ?? now;
    if (now < previous) { this.reset(now);return; }
    const graceEnd = this.lastInput + POLICY.idleGrace;
    const activeMs = Math.max(0, Math.min(now, graceEnd) - previous);
    const idleMs = Math.max(0, now - Math.max(previous, graceEnd));
    this.heat = Math.max(0, this.heat - activeMs * POLICY.activeCooling / 1000 - idleMs * POLICY.idleCooling / 1000);
    this.lastUpdate = now;this.updateTier(now);
  }

  recordKey(now: number): void {
    this.advance(now);this.lastInput = now;
    this.heat = Math.min(POLICY.maxHeat, this.heat + POLICY.perKey);this.updateTier(now);
  }

  preview(tier: 1 | 2, now: number): void {
    this.lastUpdate = now;this.lastInput = now;
    this.heat = tier === 2 ? 85 : 40;this.tier = 0;this.updateTier(now);
  }

  private updateTier(now: number): void {
    const previous = this.tier;
    while (this.tier < POLICY.stages.length && this.heat >= POLICY.stages[this.tier].enter) this.tier++;
    while (this.tier > 0 && this.heat < POLICY.stages[this.tier - 1].exit) this.tier--;
    if (this.tier === 2 && previous !== 2) this.rageAt = now;
  }

  sample(now: number): TemperFrame {
    const rage = this.tier === 2 ? clamp((this.heat - 48) / 16) : 0;
    const phase = Math.max(0, now - this.rageAt) % POLICY.smashPeriod / POLICY.smashPeriod;
    const lift = phase < .30 ? ease(phase / .30) : phase < .43 ? 1 - ease((phase - .30) / .13) : 0;
    const impact = phase >= .43 && phase < .57 ? Math.sin((phase - .43) / .14 * Math.PI) : 0;
    return { heat: this.heat, tier: this.tier,
      smoke: this.tier > 0 ? Math.max(.45, clamp((this.heat - 14) / 50)) : 0,
      rage, lift: lift * 60 * rage, impact: impact * rage,
      lean: rage * (.35 + impact * .65),
    };
  }
}
