import { t } from "./i18n";
import { settingsIcon } from "./settingsIcons";
import "./updateNotice.css";
import { renderTransferProgress, updateTransferText, type UpdateTransferProgress } from './updateProgress';
export interface UpdateNoticeInfo {
  hasUpdate: boolean;
  latestVersion: string;
  downloadUrl?: string | null;
}
let root: HTMLElement | null = null;
let heading: HTMLElement;
let action: HTMLButtonElement;
/** Persistent menu-level signal; clicking reuses the existing verified updater. */
export function renderUpdateNotice(
  info: UpdateNoticeInfo | null,
  busy: boolean,
  progress: UpdateTransferProgress | null = null,
): void {
  if (!root) {
    const tabs = document.querySelector(".menu-tabs");
    if (!tabs) return;
    root = document.createElement("section");
    root.className = "menu-update-notice";
    root.hidden = true;
    root.setAttribute("role", "status");
    root.setAttribute("aria-live", "polite");
    heading = document.createElement("strong");
    action = document.createElement("button");
    action.type = "button";
    action.dataset.action = "check-update";
    root.append(settingsIcon("refresh"), heading, action);
    tabs.after(root);
  }
  root.hidden = !info?.hasUpdate;
  if (!info?.hasUpdate) return;
  heading.textContent = busy
    ? progress ? updateTransferText(progress) : t("menu.checking_short")
    : t("toast.available", { ver: info.latestVersion });
  action.textContent = busy
    ? t("menu.checking_short")
    : t(info.downloadUrl ? "toast.btn_install" : "toast.btn_open");
  action.disabled = busy;
  action.hidden = busy;
  renderTransferProgress(root, busy ? progress : null);
  root.setAttribute("aria-busy", String(busy));
}
