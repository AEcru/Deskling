import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';

export interface LibraryItem {
  digest: string;
  generation: number;
  needsRepair: boolean;
  manifest: { code: string; name: string; names: Record<string,string>; version: string; engine: string; author: string; license: string; builtinId?: string | null };
}
export interface LibrarySnapshot { revision: number; legacyDefaults: boolean; baselineIds: string[]; items: LibraryItem[] }
export interface LibraryProgress { code: string; stage: string; completed: number; total: number }
type Listener = () => void;
class CharacterLibraryClient {
  state: LibrarySnapshot | null = null;
  error = false;
  progress: LibraryProgress | null = null;
  private started: Promise<void> | null = null;
  private listeners = new Set<Listener>();
  private stops: UnlistenFn[] = [];
  private disposed = false;
  private publish(state: LibrarySnapshot) {
    if (!Number.isSafeInteger(state?.revision) || !Array.isArray(state?.items) || state.items.length > 64
      || this.state && state.revision < this.state.revision) return;
    this.state = state;this.error = false;this.notify();
  }
  private notify() { for (const fn of this.listeners) fn(); }
  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);fn();void this.start();return () => this.listeners.delete(fn);
  }
  private register(off: UnlistenFn) { if (this.disposed) off();else this.stops.push(off); }
  private start(): Promise<void> {
    if (!this.started && !this.disposed) this.started = (async () => {
      try {
        this.register(await listen<LibrarySnapshot | null>('deskling-character-library',e => { if (e.payload) this.publish(e.payload); }));
        this.register(await listen<LibraryProgress>('deskling-character-progress',e => { this.progress=e.payload;this.notify(); }));
        if (!this.disposed) await this.refresh();
      } catch {
        this.error=true;this.notify();
        for (const stop of this.stops.splice(0)) stop();
        this.started=null;
      }
    })();
    return this.started ?? Promise.resolve();
  }
  async refresh() { this.publish(await invoke<LibrarySnapshot>('get_character_library')); }
  async retry() { await this.start();if (this.error) throw Error('catalog-unavailable'); }
  async change(action:'import'|'remove',code:string): Promise<LibrarySnapshot> {
    if (!this.state) throw Error('library-unavailable');
    this.progress=null;
    const next=await invoke<LibrarySnapshot>(action==='import'?'import_character_package':'remove_character_package',{
      code,expectedRevision:this.state.revision,
    });
    this.publish(next);return next;
  }
  dispose() { this.disposed=true;for (const stop of this.stops.splice(0)) stop();this.listeners.clear(); }
}
export const characterLibraryClient = new CharacterLibraryClient();
window.addEventListener('pagehide',()=>characterLibraryClient.dispose(),{once:true});
