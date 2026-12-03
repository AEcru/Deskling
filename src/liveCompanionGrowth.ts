import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { KuroCatEngine } from './catEngine';
import { growthClient } from './growthClient';
import type { GrowthSnapshot } from './growthTypes';

/** Native capture only. HTTP OBS keeps its existing SSE input transport. */
export async function attachLiveCompanionGrowth(
  engine: Pick<KuroCatEngine, 'setCompanionEnergyLow' | 'playCompanionCue' | 'setCompanionSuspended'>,
  canPlay: () => boolean,
): Promise<void> {
  let disposed = false, paused = true, pauseVersion = 0, lastSerial = 0;
  let snapshot: GrowthSnapshot | null = null;
  const cleanups: UnlistenFn[] = [];
  const register = (cleanup: UnlistenFn) => { if (disposed) cleanup();else cleanups.push(cleanup); };
  const syncEnergy = () => {
    if (!disposed) engine.setCompanionEnergyLow(Boolean(snapshot && snapshot.energyUntil <= Date.now()));
  };
  const setPaused = (next: boolean) => {
    paused = next;engine.setCompanionSuspended('live-paused', next);
  };
  setPaused(true);
  register(growthClient.subscribe((state, unavailable) => { snapshot = unavailable ? null : state;syncEnergy(); }));
  register(growthClient.onEffect(effect => {
    if (effect.serial <= lastSerial) return;
    lastSerial = effect.serial;
    if (!disposed && !paused && !document.hidden && canPlay()) engine.playCompanionCue(effect.cue);
  }));
  const timer = window.setInterval(syncEnergy, 1000);
  window.addEventListener('pagehide', () => {
    disposed = true;window.clearInterval(timer);
    for (const cleanup of cleanups.splice(0)) cleanup();
  }, { once: true });
  try {
    register(await listen<boolean>('kuro-pause-guard', event => { pauseVersion++;setPaused(Boolean(event.payload)); }));
    if (disposed) return;
    const version = pauseVersion;
    const runtime = await invoke<{ pausedGuard: boolean }>('get_pet_runtime_status');
    // Desktop visibility is deliberately ignored: live mode may hide only the desktop pet.
    if (!disposed && pauseVersion === version) setPaused(Boolean(runtime.pausedGuard));
  } catch (error) {
    console.warn('[KuroCat Live] Companion runtime state unavailable', error);
  }
}
