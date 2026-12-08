import { notificationClient } from "./notificationClient";
import {
  occurrence,
  noticeDate,
  type CustomNotice,
} from "./notificationSchedule";
import { nc } from "./notificationCopy";
/** Uses the existing interactive HUD footprint, after pregnancy reminders. */
export class NotificationHud {
  readonly element = document.createElement("section");
  private active: CustomNotice | null = null;
  private key = "";
  private since = 0;
  private saving = false;
  private claimed = false;
  private disposed = false;
  private title = document.createElement("strong");
  private body = document.createElement("span");
  private done = document.createElement("button");
  private unsubscribe: () => void;
  constructor(private refresh: () => void) {
    this.element.className = "pregnancy-hud";
    this.element.hidden = true;
    this.done.type = "button";
    const actions = document.createElement("div");
    actions.className = "pregnancy-hud-actions";
    actions.append(this.done);
    this.element.append(this.title, this.body, actions);
    this.done.onclick = () => {
      this.active = null;
      this.refresh();
    };
    this.unsubscribe = notificationClient.subscribe((state, error) => {
      if (error) this.active = null;
      if (this.active && state) {
        const next = state.items.find((i) => i.id === this.active?.id);
        if (
          !next ||
          !next.enabled ||
          next.title !== this.active.title ||
          next.content !== this.active.content ||
          next.date !== this.active.date ||
          next.time !== this.active.time ||
          next.repeat !== this.active.repeat
        )
          this.active = null;
      }
      this.refresh();
    });
  }
  wantsDisplay(allowed: boolean, now = new Date()): boolean {
    if (this.active && this.key.slice(0, 10) !== noticeDate(now))
      this.active = null;
    if (
      this.active &&
      this.since &&
      Date.now() - this.since > 20_000 &&
      !this.element.matches(":hover,:focus-within")
    )
      this.active = null;
    if (!allowed) return false;
    if (!this.active && !this.saving) {
      for (const item of notificationClient.state?.items ?? []) {
        const key = occurrence(item, now);
        if (key) {
          this.active = { ...item };
          this.key = key;
          this.claimed = false;
          this.since = 0;
          break;
        }
      }
    }
    return Boolean(this.active);
  }
  paint(visible: boolean) {
    this.element.hidden = !visible || !this.active || !this.claimed;
    if (!visible) this.since = 0;
    if (!visible || !this.active) return;
    if (!this.claimed && !this.saving) {
      this.saving = true;
      const item = this.active,
        key = this.key;
      void notificationClient
        .change("claim", item, key)
        .then((success) => {
          if (!this.disposed && this.active === item) {
            if (success) {
              this.claimed = true;
            } else this.active = null;
          }
        })
        .catch(() => {
          this.active = null;
        })
        .finally(() => {
          this.saving = false;
          if (!this.disposed) this.refresh();
        });
      return;
    }
    if (!this.claimed) return;
    if (!this.since) this.since = Date.now();
    this.title.textContent = this.active.title;
    this.body.textContent = this.active.content;
    this.done.textContent = nc("done");
    this.element.title = `${this.active.title}\n${this.active.content}`;
    this.element.setAttribute("role", "region");
    this.element.setAttribute("aria-label", this.element.title);
  }
  dispose() {
    this.disposed = true;
    this.unsubscribe();
    this.element.remove();
  }
}
