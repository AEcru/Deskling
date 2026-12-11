import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import {
  defaultPregnancyState,
  trimPregnancyHistory,
  validatePregnancyState,
} from "./pregnancyState";
import { localDate } from "./pregnancyDates";
import { completeCareReminder, undoCareFact } from "./pregnancyCareState";
import type {
  PregnancyReminder,
  PregnancySnapshot,
  PregnancyState,
} from "./pregnancyTypes";

type Listener = (state: PregnancyState | null, error: string) => void;
export class PregnancyClient {
  get generation(): number | null {
    return this.snapshot?.generation ?? null;
  }
  private snapshot: PregnancySnapshot | null = null;
  private readonly listeners = new Set<Listener>();
  private pending: Promise<unknown> = Promise.resolve();
  private started: Promise<void> | null = null;
  private unlisten: UnlistenFn | null = null;
  private error = "";
  private disposed = false;
  get state(): PregnancyState | null {
    return this.snapshot
      ? (this.snapshot.data ?? defaultPregnancyState())
      : null;
  }
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state, this.error);
    void this.start();
    return () => this.listeners.delete(listener);
  }
  private publish(snapshot: PregnancySnapshot): void {
    if (
      this.disposed ||
      (this.snapshot && snapshot.revision < this.snapshot.revision)
    )
      return;
    if (snapshot.data) validatePregnancyState(snapshot.data);
    this.snapshot = snapshot;
    this.error = "";
    for (const listener of this.listeners) listener(this.state, "");
  }
  private start(): Promise<void> {
    if (!this.started)
      this.started = (async () => {
        try {
          const unlisten = await listen<PregnancySnapshot>(
            "deskling-pregnancy-state",
            (event) => {
              try {
                this.publish(event.payload);
              } catch {
                this.reportError("invalidData");
              }
            },
          );
          if (this.disposed) {
            unlisten();
            return;
          }
          this.unlisten = unlisten;
          this.publish(await invoke<PregnancySnapshot>("get_pregnancy_state"));
        } catch {
          this.reportError("unavailable");
          this.started = null;
          this.unlisten?.();
          this.unlisten = null;
        }
      })();
    return this.started;
  }
  private reportError(error: string): void {
    this.error = error;
    for (const listener of this.listeners) listener(this.state, error);
  }
  async refresh(): Promise<void> {
    await this.start();
    this.publish(await invoke<PregnancySnapshot>("get_pregnancy_state"));
  }
  update(
    change: (state: PregnancyState) => void,
    invalidate = false,
  ): Promise<void> {
    const requestedGeneration = this.snapshot?.generation;
    const job = this.pending
      .catch(() => {})
      .then(async () => {
        await this.start();
        const generation = requestedGeneration ?? this.snapshot?.generation;
        for (let attempt = 0; attempt < 4; attempt++) {
          if (!this.snapshot) throw new Error("unavailable");
          if (this.snapshot.generation !== generation)
            throw new Error("conflict");
          const next: PregnancyState = JSON.parse(JSON.stringify(this.state!));
          change(next);
          trimPregnancyHistory(next);
          validatePregnancyState(next);
          try {
            this.publish(
              await invoke<PregnancySnapshot>("save_pregnancy_state", {
                expectedRevision: this.snapshot.revision,
                data: next,
                replace: invalidate,
              }),
            );
            return;
          } catch (error) {
            if (!String(error).includes("PREGNANCY_CONFLICT")) throw error;
            await this.refresh();
          }
        }
        throw new Error("conflict");
      });
    this.pending = job;
    return job;
  }
  async reset(): Promise<void> {
    return this.replace(null);
  }
  async replace(data: PregnancyState | null): Promise<void> {
    if (data) validatePregnancyState(data);
    const job = this.pending
      .catch(() => {})
      .then(async () => {
        for (let attempt = 0; attempt < 4; attempt++) {
          let snapshot: PregnancySnapshot;
          try {
            snapshot = await invoke<PregnancySnapshot>("get_pregnancy_state");
          } catch {
            this.publish(
              await invoke<PregnancySnapshot>("recover_pregnancy_state", {
                data,
              }),
            );
            return;
          }
          try {
            this.publish(
              await invoke<PregnancySnapshot>("save_pregnancy_state", {
                expectedRevision: snapshot.revision,
                data,
                replace: true,
              }),
            );
            return;
          } catch (error) {
            if (!String(error).includes("PREGNANCY_CONFLICT")) throw error;
          }
        }
        throw new Error("conflict");
      });
    this.pending = job;
    return job;
  }
  action(
    reminder: PregnancyReminder,
    action: "done" | "snooze" | "skip" | "undo",
  ): Promise<void> {
    if(action==='done'&&(reminder.itemId.startsWith('setup:')||reminder.itemId.startsWith('workday:')))action='skip';
    return this.update((state) => {
      const existing = state.records.find((item) => item.key === reminder.key);
      if (!existing || existing.date !== localDate())
        throw new Error("expired");
      if (action === "undo") {
        if (existing.status === "shown") return;
        if (existing.status === "done")
          undoCareFact(state, existing.fact, existing.date);
        delete existing.fact;
        existing.status = "shown";
        existing.completedAt = 0;
        existing.snoozeUntil = 0;
      } else if (action === "snooze") {
        if (existing.status !== "shown") throw new Error("expired");
        existing.snoozeUntil = Date.now() + state.snoozeMinutes * 60_000;
      } else {
        if (
          (action === "done" && existing.status === "done") ||
          (action === "skip" && existing.status === "skipped")
        )
          return;
        if (existing.status !== "shown") throw new Error("expired");
        if (action === "done")
          existing.fact = completeCareReminder(
            state,
            existing.itemId,
            existing.date,
            existing.key,
          );
        existing.status = action === "done" ? "done" : "skipped";
        existing.completedAt = Date.now();
        existing.snoozeUntil = 0;
      }
      state.lastInteractionAt = Date.now();
    });
  }
  dispose(): void {
    this.disposed = true;
    this.unlisten?.();
    this.listeners.clear();
  }
}
export const pregnancyClient = new PregnancyClient();
window.addEventListener("pagehide", () => pregnancyClient.dispose(), {
  once: true,
});
