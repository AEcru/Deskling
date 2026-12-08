import luckyBody from './assets/lucky-tabby/body.png';
import { importedCharacter } from './importedCharacterRegistry';
import luckyLeftLeg from './assets/lucky-tabby/leg-left.png';
import luckyRightLeg from './assets/lucky-tabby/leg-right.png';
import baibaiBody from './assets/baibai-white/body.png';
import baibaiLeftLeg from './assets/baibai-white/leg-left.png';
import baibaiRightLeg from './assets/baibai-white/leg-right.png';
import fantuanBody from './assets/fantuan-golden/body.png';
import fantuanLeftLeg from './assets/fantuan-golden/leg-left.png';
import fantuanRightLeg from './assets/fantuan-golden/leg-right.png';
import buddyBody from './assets/coding-buddy-body.png';
import buddyHand from './assets/coding-buddy-hand.png';
import tabbyBody from './assets/real-tabby/body.png';
import tabbyLeftPaw from './assets/real-tabby/paw-left.png';
import tabbyRightPaw from './assets/real-tabby/paw-right.png';
import tabbyLeftArm from './assets/real-tabby/forearm-left.png';
import tabbyRightArm from './assets/real-tabby/forearm-right.png';
import cocoaBody from './assets/cocoa-puppy/body.png';
import cocoaPaw from './assets/cocoa-puppy/paw.png';
import { LUCKY_TABBY_ID, BAIBAI_WHITE_ID, CODING_BUDDY_ID, COCOA_PUPPY_ID, FANTUAN_GOLDEN_ID, REAL_TABBY_ID } from './characterCapabilities';
import type { CompanionPoint } from './companionPose';

export type CompanionSide = 'left' | 'right';
export type SpriteCrop = readonly [number, number, number, number];
export interface CompanionSprite { url: string; crop?: SpriteCrop }
export interface IllustratedCharacter {
  id: string;
  body: string;
  aspect: number;
  photographic: boolean;
  limbFallbackColor?: string;
  hands: Record<CompanionSide, CompanionSprite>;
  forearms?: Record<CompanionSide, CompanionSprite>;
  armProfile?: { shoulderWidth: number; wristWidth: number; roundRoot?: boolean };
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

const fantuan: IllustratedCharacter = {
  id: FANTUAN_GOLDEN_ID, body: fantuanBody, aspect: 1087 / 1447, photographic: true,
  // Forearm and paw sample different portions of the same continuous real fur sprite.
  hands: {
    left: { url: fantuanRightLeg, crop: [157, 1470, 465, 453] },
    right: { url: fantuanLeftLeg, crop: [143, 1460, 480, 492] },
  },
  forearms: {
    left: { url: fantuanRightLeg, crop: [153, 58, 513, 1432] },
    right: { url: fantuanLeftLeg, crop: [84, 47, 591, 1445] },
  },
  armProfile: { shoulderWidth: 48, wristWidth: 34, roundRoot: true },
  handWidth: 46, handHeight: 40,
  shoulders: { left: { x: .265, y: .53 }, right: { x: .735, y: .53 } },
  eyes: { left: { x: .398, y: .238 }, right: { x: .591, y: .238 } },
  nose: { x: .493, y: .309 }, mouth: { x: .493, y: .345 }, chin: { x: .50, y: .375 },
  head: { x: .50, y: .245, rx: .29, ry: .22 },
  bodyZone: { x: .50, y: .65, rx: .40, ry: .26 }, headPivot: { x: .50, y: .35 },
  blink: { w: .05, h: .026, y: .045 },
};

const baibai: IllustratedCharacter = {
  id: BAIBAI_WHITE_ID, body: baibaiBody, aspect: 1199 / 1312, photographic: true,
  // Screen-left samples the anatomical right limb. Never mirror the heterochromatic face.
  hands: {
    left: { url: baibaiRightLeg, crop: [135, 1490, 493, 452] },
    right: { url: baibaiLeftLeg, crop: [134, 1470, 468, 458] },
  },
  forearms: {
    left: { url: baibaiRightLeg, crop: [95, 75, 556, 1439] },
    right: { url: baibaiLeftLeg, crop: [98, 85, 577, 1409] },
  },
  armProfile: { shoulderWidth: 46, wristWidth: 33, roundRoot: true },
  limbFallbackColor: '#ededeb',
  handWidth: 44, handHeight: 39,
  shoulders: { left: { x: .30, y: .53 }, right: { x: .68, y: .53 } },
  eyes: { left: { x: .416, y: .230 }, right: { x: .569, y: .230 } },
  nose: { x: .495, y: .314 }, mouth: { x: .495, y: .348 }, chin: { x: .495, y: .378 },
  head: { x: .493, y: .25, rx: .23, ry: .235 },
  bodyZone: { x: .48, y: .66, rx: .34, ry: .25 }, headPivot: { x: .493, y: .36 },
  blink: { w: .045, h: .03, y: .045 },
};

const lucky: IllustratedCharacter = {
  id: LUCKY_TABBY_ID, body: luckyBody, aspect: 1129 / 1393, photographic: true,
  // Independent striped forelimbs preserve the original white toe tips.
  hands: {
    left: { url: luckyRightLeg, crop: [98, 1490, 560, 488] },
    right: { url: luckyLeftLeg, crop: [133, 1490, 498, 482] },
  },
  forearms: {
    left: { url: luckyRightLeg, crop: [92, 15, 611, 1499] },
    right: { url: luckyLeftLeg, crop: [100, 15, 575, 1499] },
  },
  armProfile: { shoulderWidth: 48, wristWidth: 34, roundRoot: true },
  limbFallbackColor: '#a7a5a1', handWidth: 46, handHeight: 40,
  shoulders: { left: { x: .27, y: .53 }, right: { x: .70, y: .53 } },
  eyes: { left: { x: .371, y: .219 }, right: { x: .551, y: .219 } },
  nose: { x: .465, y: .299 }, mouth: { x: .465, y: .333 }, chin: { x: .465, y: .366 },
  head: { x: .465, y: .24, rx: .27, ry: .23 },
  bodyZone: { x: .48, y: .65, rx: .38, ry: .26 }, headPivot: { x: .465, y: .35 },
  blink: { w: .047, h: .028, y: .045 },
};

const characters: Readonly<Record<string, IllustratedCharacter>> = {
  [CODING_BUDDY_ID]: buddy,
  [REAL_TABBY_ID]: tabby,
  [COCOA_PUPPY_ID]: cocoa,
  [FANTUAN_GOLDEN_ID]: fantuan,
  [BAIBAI_WHITE_ID]: baibai,
  [LUCKY_TABBY_ID]: lucky,
};

export function illustratedCharacter(id: string): IllustratedCharacter {
  return importedCharacter(id) ?? characters[id] ?? buddy;
}
