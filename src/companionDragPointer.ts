import { invoke } from '@tauri-apps/api/core';
import type { CompanionBounds } from './companionPose';

/** One request in flight, followed by the latest frame or a clear. */
export function createCompanionDragPointerSync() {
  let pending: CompanionBounds[] | undefined;
  let sentKey = '';
  let running = false;
  let retryAfter = 0;

  async function flush(): Promise<void> {
    if (running) return;
    running = true;
    try {
      while (pending !== undefined) {
        const rects = pending;
        pending = undefined;
        const key = JSON.stringify(rects);
        if (key === sentKey || (rects.length > 0 && performance.now() < retryAfter)) continue;
        try {
          await invoke('set_companion_drag_bounds', { rects });
          sentKey = key;
        } catch (error) {
          retryAfter = performance.now() + 1000;
          console.warn('[companion] Drag hitbox update failed', error);
        }
      }
    } finally {
      running = false;
    }
  }

  return (rects: CompanionBounds[]) => {
    pending = rects;
    void flush();
  };
}
