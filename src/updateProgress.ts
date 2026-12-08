import { t } from './i18n';
import './updateProgress.css';

export interface UpdateTransferProgress {
  stage: string;
  info?: { latestVersion: string } | null;
  downloadedBytes?: number | null;
  totalBytes?: number | null;
}

export function isUpdateTransfer(stage: string): boolean {
  return ['selecting', 'downloading', 'verifying', 'installing'].includes(stage);
}

export function updatePercent(event: UpdateTransferProgress): number | null {
  const { downloadedBytes: done, totalBytes: total } = event;
  if (typeof done !== 'number' || typeof total !== 'number' || !Number.isFinite(done)
    || !Number.isFinite(total) || total <= 0 || done < 0) return null;
  return Math.min(100, Math.floor(done / total * 100));
}

/** UI text is localized and intentionally independent of transport host names. */
export function updateTransferText(event: UpdateTransferProgress): string {
  if (event.stage === 'selecting') return t('toast.selecting_route');
  if (event.stage === 'verifying') return t('toast.verifying_package');
  if (event.stage === 'installing') return t('toast.installing_restart');
  const percent = updatePercent(event);
  return t('toast.downloading_version', { ver: event.info?.latestVersion ?? '' })
    + (percent === null ? '' : ` · ${percent}%`);
}

export function renderTransferProgress(host: HTMLElement, event: UpdateTransferProgress | null): void {
  let bar = host.querySelector<HTMLProgressElement>(':scope > .update-transfer-progress');
  const visible = Boolean(event && isUpdateTransfer(event.stage));
  host.classList.toggle('has-transfer-progress', visible);
  if (!bar && visible) {
    bar = document.createElement('progress');
    bar.className = 'update-transfer-progress';
    bar.max = 100;
    host.append(bar);
  }
  if (!bar) return;
  bar.hidden = !visible;
  if (!event || !visible) return;
  const percent = updatePercent(event);
  if (event.stage === 'selecting' || percent === null && event.stage === 'downloading') bar.removeAttribute('value');
  else bar.value = event.stage === 'downloading' ? percent! : 100;
  bar.setAttribute('aria-label', updateTransferText(event));
}
