import { invoke } from '@tauri-apps/api/core';
import type { GrowthHudBounds } from './growthHudLayout';

/** Serializes/coalesces updates so late visible bounds cannot resurrect a hidden HUD. */
export function createGrowthHudPointerSync(): (bounds: GrowthHudBounds | null) => void {
  let queued: GrowthHudBounds | null | undefined;
  let lastKey = '';
  let active = false;
  const drain = async () => {
    if (active) return;
    active = true;
    try {
      while (queued !== undefined) {
        const bounds = queued;queued = undefined;
        try { await invoke('set_growth_hud_bounds', { bounds }); }
        catch (error) { console.warn('[growth] HUD pointer bounds unavailable', error); }
      }
    } finally { active = false; }
  };
  return bounds => {
    const key = JSON.stringify(bounds);
    if (key === lastKey) return;
    lastKey = key;queued = bounds;void drain();
  };
}
