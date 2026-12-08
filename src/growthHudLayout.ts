export const GROWTH_HUD_SIZE = { width: 66, height: 76, gap: 3 } as const;
export const REMINDER_READING_SIZE = { width: 180, height: 228 } as const;
const SHOW_MS = 4_000;
const REST_MS = 10_000;
const LAYOUT_WAIT_MS = 2_500;

export interface GrowthHudStage { left: number; top: number; right: number; height: number }
export interface GrowthHudBounds { left: number; top: number; right: number; bottom: number }
export interface GrowthHudPlacement { left: number; top: number; side: 'right' | 'left' }

/** Only place outside the pet; insufficient native apron space means no popup. */
export function placeGrowthHud(stage: GrowthHudStage, viewport: { width: number; height: number },
  size: { width: number; height: number } = GROWTH_HUD_SIZE,
  preferredSide?: 'right' | 'left'): GrowthHudPlacement | null {
  const { width, height } = size, { gap } = GROWTH_HUD_SIZE;
  if (![stage.left, stage.top, stage.right, stage.height, viewport.width, viewport.height].every(Number.isFinite)
    || ![width, height].every(Number.isFinite) || width <= 0 || height <= 0
    || stage.height < 32 || viewport.height < height + 8) return null;
  // Native physical-pixel rounding may leave less than 1 CSS px of the desired gap.
  const right = Math.min(stage.right + gap, viewport.width - width);
  const left = Math.max(0, stage.left - gap - width);
  const minGap = Math.max(1, gap - 1);
  const top = Math.max(4, Math.min(viewport.height - height - 4, stage.top + stage.height * .5 - height / 2));
  const rightFits = right - stage.right >= minGap;
  const leftFits = stage.left - left - width >= minGap;
  if (preferredSide === 'left' && leftFits) return { left, top, side: 'left' };
  if (rightFits) return { left: right, top, side: 'right' };
  if (leftFits) return { left, top, side: 'left' };
  return null;
}

/** One shared 1s tick drives the popup; native layout completion starts its visible period. */
export class GrowthHudCycle {
  private phase: 'off' | 'waiting' | 'visible' | 'rest' = 'off';
  private until = 0;
  private heldSince: number | null = null;
  update(enabled: boolean, ready: boolean, now: number, hold = false): { visible: boolean; requestSpace: boolean } {
    if (!enabled) { this.phase = 'off';this.until = 0;this.heldSince = null; }
    else {
      if (this.heldSince !== null && !hold) { this.until += now - this.heldSince;this.heldSince = null; }
      if (hold && this.phase === 'visible') {
        this.heldSince ??= now;
        return { visible: ready, requestSpace: true };
      }
      if (this.phase === 'off' || this.phase === 'rest' && now >= this.until) {
        this.phase = 'waiting';this.until = now + LAYOUT_WAIT_MS;
      }
      if (this.phase === 'waiting' && ready) { this.phase = 'visible';this.until = now + SHOW_MS; }
      else if ((this.phase === 'visible' || this.phase === 'waiting') && now >= this.until) {
        this.phase = 'rest';this.until = now + REST_MS;
      }
    }
    return { visible: this.phase === 'visible' && ready,
      requestSpace: this.phase === 'waiting' || this.phase === 'visible' };
  }
}
