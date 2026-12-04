import { isIllustratedCompanion } from './characterCapabilities';
import { localizeBreedName, t } from './i18n';
import type { CatSkinConfig } from './catSkins';
import { characterPortrait } from './characterPortraits';
import catImage from '../docs/kurocat-icon.png';
import { settingsIcon, type SettingsIcon } from './settingsIcons';
import './settingsDesign.css';

const sections: Record<string, { icon: SettingsIcon; hint: string }> = {
  'breed-card': { icon: 'cat', hint: 'roleHint' },
  'style-card': { icon: 'shirt', hint: 'styleHint' },
  'sliders-card': { icon: 'sliders', hint: 'sizeHint' },
  'fishing-card': { icon: 'fish', hint: 'fishingHint' },
  'treat-card': { icon: 'cookie', hint: 'treatHint' },
  'emotions-card': { icon: 'smile', hint: 'emotionsHint' },
  'keyboard-card': { icon: 'keyboard', hint: 'keyboardHint' },
  'peripherals-card': { icon: 'devices', hint: 'peripheralsHint' },
  'audio-card': { icon: 'devices', hint: 'audioHint' },
  'companion-card': { icon: 'shield', hint: 'privacyHint' },
  'sys-display-card': { icon: 'desktop', hint: 'displayHint' },
  'sys-startup-card': { icon: 'rocket', hint: 'startupHint' },
  'mcp-card': { icon: 'plug', hint: 'mcpHint' },
  'obs-card': { icon: 'video', hint: 'obsHint' },
  'live-card': { icon: 'desktop', hint: 'liveHint' },
};

function copy(tag: string, key: string, className: string): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.dataset.i18n = `settingsUi.${key}`;
  element.textContent = t(element.dataset.i18n);
  return element;
}

export function mountSettingsDesign(): void {
  const root = document.getElementById('context-menu');
  if (!root || root.classList.contains('graphite-settings')) return;
  root.classList.add('graphite-settings');
  const header = root.querySelector<HTMLElement>('.menu-header-row');
  const title = document.getElementById('menu-header');
  const close = document.getElementById('btn-close-menu');
  const language = document.getElementById('lang-select')?.closest<HTMLElement>('.setting-row');
  const actions = root.querySelector<HTMLElement>('.menu-header-actions');
  if (header && title && close && language && actions) {
    const brand = document.createElement('div');brand.className = 'settings-brand';
    const avatar = document.createElement('img');
    avatar.id = 'settings-avatar';avatar.src = catImage;avatar.alt = '';avatar.width = 36;avatar.height = 36;
    const portrait = document.createElement('span');portrait.className = 'settings-portrait';portrait.append(avatar);
    const text = document.createElement('div');text.className = 'settings-brand-text';
    const name = document.createElement('strong');name.textContent = 'Deskling';
    text.append(name, title);brand.append(portrait, text);
    language.className = 'settings-language';
    language.querySelector('label')?.classList.add('settings-sr-only');
    language.prepend(settingsIcon('world'));
    header.replaceChildren(brand, language, close);
    actions.classList.add('settings-quick-tools');
    const captureGames = document.getElementById('btn-footer-admin');
    if (captureGames) actions.prepend(captureGames);
  }
  const tabs: Record<string, SettingsIcon> = { appearance: 'shirt', interact: 'hand', system: 'sliders' };
  for (const button of root.querySelectorAll<HTMLElement>('[data-tab]')) {
    const icon = tabs[button.dataset.tab!];
    if (icon) button.querySelector('svg')?.replaceWith(settingsIcon(icon));
    button.id ||= `settings-tab-${button.dataset.tab}`;
    button.setAttribute('aria-controls', `settings-panel-${button.dataset.tab}`);
  }
  for (const panel of root.querySelectorAll<HTMLElement>('[data-tab-panel]')) {
    const tab = panel.dataset.tabPanel!;
    panel.id = `settings-panel-${tab}`;panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', root.querySelector<HTMLElement>(`[data-tab="${tab}"]`)!.id);
    if (tab !== 'interact') {
      const intro = document.createElement('header');intro.className = 'settings-page-intro';
      intro.append(copy('h1', `${tab}Title`, 'settings-page-title'), copy('p', `${tab}Hint`, 'settings-page-hint'));
      panel.prepend(intro);
      if (tab === 'system' && actions) intro.after(actions);
    }
  }
  for (const [id, section] of Object.entries(sections)) {
    const card = document.getElementById(id);
    if (!card) continue;
    const title = card.querySelector<HTMLElement>('.card-title, .card-toggle-head .toggle-label');
    const head = card.querySelector<HTMLElement>('.card-head, .card-toggle-head');
    const oldIcon = head?.querySelector('.section-icon');
    if (oldIcon) oldIcon.replaceWith(settingsIcon(section.icon));
    else title?.before(settingsIcon(section.icon));
    head?.after(copy('p', section.hint, 'settings-section-hint'));
  }
  const appearance = root.querySelector('[data-tab-panel="appearance"]');
  const sliders = document.getElementById('sliders-card');
  const style = document.getElementById('style-card');
  if (appearance && sliders && style) appearance.insertBefore(sliders, style);
  if (sliders) {
    const heads = [...sliders.querySelectorAll<HTMLElement>('.card-head')];
    const controls = [...sliders.querySelectorAll<HTMLElement>('.scale-slider-wrap')];
    for (let i = 0; i < heads.length; i++) {
      const row = document.createElement('div');row.className = 'settings-range-row';
      heads[i].before(row);row.append(heads[i]);
      if (controls[i]) row.append(controls[i]);
      const value = heads[i].querySelector('.scale-value-btn');
      if (value) row.append(value);
    }
  }
  const system = root.querySelector('[data-tab-panel="system"]');
  if (system) {
    const advanced = document.createElement('details');advanced.className = 'settings-advanced';
    const summary = document.createElement('summary');summary.className = 'settings-advanced-title';
    summary.append(settingsIcon('layers'), copy('span', 'advancedTitle', ''));
    advanced.append(summary);
    for (const id of ['mcp-card', 'obs-card', 'live-card']) {
      const card = document.getElementById(id);if (card) advanced.append(card);
    }
    system.append(advanced, copy('p', 'sourceNote', 'settings-source'));
  }
  const update = document.getElementById('btn-check-update');
  update?.prepend(settingsIcon('refresh'));
  // Keep the translated quit text in its own node so icons survive localization.
  const quit = root.querySelector<HTMLElement>('.tab-footer [data-action="quit"]');
  if (quit) {
    const text = document.createElement('span');text.dataset.i18n = 'menu.quit';
    text.textContent = t('menu.quit');quit.removeAttribute('data-i18n');
    quit.replaceChildren(settingsIcon('logout'), text);
  }
}

export function syncSettingsDesign(cat: CatSkinConfig | undefined): void {
  if (!cat) return;
  for (const control of document.querySelectorAll<HTMLElement>('.graphite-settings [data-i18n-title][aria-label]')) {
    if (control.title) control.setAttribute('aria-label', control.title);
  }
  document.querySelector('#growth-card [data-cue="rage"]')?.classList.toggle('hidden', !isIllustratedCompanion(cat.id));
  const avatar = document.getElementById('settings-avatar') as HTMLImageElement | null;
  const title = document.getElementById('menu-header');
  if (avatar) {
    avatar.parentElement?.classList.toggle('is-buddy', cat.id === 'coding-buddy');
    const src = characterPortrait(cat) ?? catImage;
    if (avatar.getAttribute('src') !== src) avatar.src = src;
  }
  if (title) title.textContent = localizeBreedName(cat.id, cat.name, cat.builtin).replace(/^\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}]*/u, '').trim();
  const switchLabel = document.querySelector('#sw-switch-animation > span:first-child');
  if (switchLabel) switchLabel.textContent = t('settingsUi.switchAnimation');
}
