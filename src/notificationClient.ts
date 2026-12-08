import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { CustomNotice, NoticeState } from "./notificationSchedule";
type Listener = (state: NoticeState | null, error: boolean) => void;
class NotificationClient {
  state: NoticeState | null = null;
  private listeners = new Set<Listener>();
  private started = false;
  private issue = false;
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state, this.issue);
    if (!this.started) {
      this.started = true;
      void this.start();
    }
    return () => this.listeners.delete(listener);
  }
  private publish(state: NoticeState) {
    if (this.state && state.revision < this.state.revision) return;
    this.state = state;
    this.issue = false;
    this.notify();
  }
  private notify() {
    for (const listener of this.listeners) listener(this.state, this.issue);
  }
  private async start() {
    try {
      const off = await listen<NoticeState>("deskling-notices", (event) =>
        this.publish(event.payload),
      );
      window.addEventListener("pagehide", off, { once: true });
      await this.refresh();
    } catch {
      this.issue = true;
      this.notify();
    }
  }
  async refresh() {
    try {
      this.publish(await invoke<NoticeState>("get_notices"));
    } catch {
      this.issue = true;
      this.notify();
      throw new Error("unavailable");
    }
  }
  async change(
    action: "save" | "remove" | "claim",
    item: CustomNotice,
    key = "",
    expectedRevision = this.state?.revision ?? 0,
  ): Promise<boolean> {
    const state = await invoke<NoticeState | null>("change_notice", {
      action,
      item,
      key,
      expectedRevision,
    });
    if (state) {
      this.publish(state);
      return true;
    }
    await this.refresh();
    return false;
  }
}
export const notificationClient = new NotificationClient();
