import shirt from './assets/settings-icons/shirt.svg?raw';
import hand from './assets/settings-icons/hand-finger.svg?raw';
import sliders from './assets/settings-icons/adjustments-horizontal.svg?raw';
import world from './assets/settings-icons/world.svg?raw';
import alarm from './assets/settings-icons/alarm.svg?raw';
import keyboard from './assets/settings-icons/keyboard.svg?raw';
import layers from './assets/settings-icons/stack-2.svg?raw';
import seedling from './assets/settings-icons/seedling.svg?raw';
import battery from './assets/settings-icons/battery-charging.svg?raw';
import chart from './assets/settings-icons/chart-bar.svg?raw';
import desktop from './assets/settings-icons/device-desktop.svg?raw';
import play from './assets/settings-icons/player-play.svg?raw';
import mouse from './assets/settings-icons/mouse.svg?raw';
import rocket from './assets/settings-icons/rocket.svg?raw';
import fish from './assets/settings-icons/fish.svg?raw';
import cookie from './assets/settings-icons/cookie.svg?raw';
import smile from './assets/settings-icons/mood-smile.svg?raw';
import devices from './assets/settings-icons/devices.svg?raw';
import shield from './assets/settings-icons/shield-lock.svg?raw';
import video from './assets/settings-icons/video.svg?raw';
import plug from './assets/settings-icons/plug-connected.svg?raw';
import refresh from './assets/settings-icons/refresh.svg?raw';
import logout from './assets/settings-icons/logout.svg?raw';
import cat from './assets/settings-icons/cat.svg?raw';

const icons = { shirt, hand, sliders, world, alarm, keyboard, layers, seedling, battery,
  chart, desktop, play, mouse, rocket, fish, cookie, smile, devices, shield, video,
  plug, refresh, logout, cat };
export type SettingsIcon = keyof typeof icons;

/** Trusted, locally vendored Tabler assets; never accepts user-supplied markup. */
export function settingsIcon(name: SettingsIcon): HTMLElement {
  const icon = document.createElement('span');
  icon.className = 'settings-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = icons[name];
  return icon;
}
