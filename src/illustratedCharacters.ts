import buddyBody from './assets/coding-buddy-body.png';
import buddyHand from './assets/coding-buddy-hand.png';
import tabbyBody from './assets/real-tabby/body.png';
import tabbyLeftPaw from './assets/real-tabby/paw-left.png';
import tabbyRightPaw from './assets/real-tabby/paw-right.png';
import tabbyLeftArm from './assets/real-tabby/forearm-left.png';
import tabbyRightArm from './assets/real-tabby/forearm-right.png';
import cocoaBody from './assets/cocoa-puppy/body.png';
import cocoaPaw from './assets/cocoa-puppy/paw.png';
import { CODING_BUDDY_ID, COCOA_PUPPY_ID, REAL_TABBY_ID } from './characterCapabilities';
import type { CompanionPoint } from './companionPose';

export type CompanionSide = 'left' | 'right';
export type SpriteCrop = readonly [number, number, number, number];
export interface CompanionSprite { url: string; crop?: SpriteCrop }
export interface IllustratedCharacter {
  id: string;
  body: string;
  aspect: number;
  photographic: boolean;
  hands: Record<CompanionSide, CompanionSprite>;
  forearms?: Record<CompanionSide, CompanionSprite>;
  handWidth: number;
  handHeight: number;
  shoulders: Record<CompanionSide, CompanionPoint>;
  eyes: Record<CompanionSide, CompanionPoint>;
  nose: CompanionPoint;
  mouth: CompanionPoint;
  chin: CompanionPoint;
  head: CompanionPoint & { rx: number; ry: number };
  bodyZone: CompanionPoint & { rx: number; ry: number };
  headPivot: CompanionPoint;
  blink?: { w: number; h: number; y: number };
}

const buddy: IllustratedCharacter = {
  id: CODING_BUDDY_ID, body: buddyBody, aspect: 1111 / 1416, photographic: false,
  hands: { left: { url: buddyHand }, right: { url: buddyHand } },
  handWidth: 40, handHeight: 37,
  shoulders: { left: { x: .30, y: .645 }, right: { x: .70, y: .645 } },
  eyes: { left: { x: 475 / 1111, y: 500 / 1416 }, right: { x: 662 / 1111, y: 482 / 1416 } },
  nose: { x: .505, y: .388 }, mouth: { x: .516, y: .414 }, chin: { x: .52, y: .47 },
  head: { x: .51, y: .28, rx: .35, ry: .25 },
  bodyZone: { x: .5, y: .64, rx: .34, ry: .16 }, headPivot: { x: .51, y: .46 },
};

const tabby: IllustratedCharacter = {
  id: REAL_TABBY_ID, body: tabbyBody, aspect: 1086 / 1448, photographic: true,
  // Screen-left is the animal's anatomical right. Independent markings are never mirrored.
  hands: {
    left: { url: tabbyRightPaw, crop: [178, 238, 891, 814] },
    right: { url: tabbyLeftPaw, crop: [206, 229, 838, 768] },
  },
  forearms: {
    left: { url: tabbyRightArm, crop: [88, 85, 575, 1962] },
    right: { url: tabbyLeftArm, crop: [64, 64, 624, 1983] },
  },
  handWidth: 35, handHeight: 32,
  shoulders: { left: { x: .275, y: .49 }, right: { x: .565, y: .51 } },
  eyes: { left: { x: .257, y: .202 }, right: { x: .428, y: .202 } },
  nose: { x: .344, y: .281 }, mouth: { x: .344, y: .312 }, chin: { x: .35, y: .34 },
  head: { x: .35, y: .235, rx: .265, ry: .23 },
  bodyZone: { x: .53, y: .64, rx: .32, ry: .20 }, headPivot: { x: .35, y: .34 },
};

const cocoa: IllustratedCharacter = {
  id: COCOA_PUPPY_ID, body: cocoaBody, aspect: 1374 / 1898, photographic: true,
  // White symmetrical paws, so both sides share one sprite and crop.
  hands: {
    left: { url: cocoaPaw, crop: [0, 1150, 1196, 723] },
    right: { url: cocoaPaw, crop: [0, 1150, 1196, 723] },
  },
  forearms: {
    left: { url: cocoaPaw, crop: [230, 0, 750, 1150] },
    right: { url: cocoaPaw, crop: [230, 0, 750, 1150] },
  },
  handWidth: 36, handHeight: 34,
  shoulders: { left: { x: .205, y: .565 }, right: { x: .535, y: .555 } },
  eyes: { left: { x: .235, y: .195 }, right: { x: .425, y: .185 } },
  nose: { x: .385, y: .305 }, mouth: { x: .39, y: .335 }, chin: { x: .40, y: .355 },
  head: { x: .33, y: .235, rx: .28, ry: .19 },
  bodyZone: { x: .47, y: .68, rx: .36, ry: .21 }, headPivot: { x: .34, y: .35 },
  blink: { w: .052, h: .042, y: .026 },
};

const characters: Readonly<Record<string, IllustratedCharacter>> = {
  [CODING_BUDDY_ID]: buddy,
  [REAL_TABBY_ID]: tabby,
  [COCOA_PUPPY_ID]: cocoa,
};

export function illustratedCharacter(id: string): IllustratedCharacter {
  return characters[id] ?? buddy;
}
