import { paintFurArm } from './companionFurArm';
import type { SpriteCrop } from './illustratedCharacters';

export interface CompanionPoint { x: number; y: number }

export interface CompanionBounds { left: number; top: number; right: number; bottom: number }

function paddedBounds(points: readonly CompanionPoint[], pad: number): CompanionBounds {
  return {
    left: Math.min(...points.map(point => point.x)) - pad,
    top: Math.min(...points.map(point => point.y)) - pad,
    right: Math.max(...points.map(point => point.x)) + pad,
    bottom: Math.max(...points.map(point => point.y)) + pad,
  };
}

export interface CompanionHand {
  readonly pos: Readonly<CompanionPoint>;
  readonly mode: string;
  readonly impactSquash: number;
}

/** Values come from the shared desktop animation state machine, never a second input loop. */
export interface CompanionPose {
  blink: number;
  lookX: number;
  lookY: number;
  faceTurn: number;
  typing: number;
  squash: number;
  bob: number;
  scruff: number;
  swing: number;
  dragging: boolean;
  dizzy: number;
  dizzyPhase: number;
  boop: number;
  boopShake: number;
  crossEye: number;
  chin: number;
  squint: number;
  angry: number;
  curious: number;
  doze: number;
  nod: number;
  yawn: number;
  stretch: number;
  groom: number;
  knead: number;
  tap: number;
  snack: boolean;
  snackPhase: number;
  bliss: number;
  impatient: number;
  peek: number;
}

export interface CompanionArmAppearance {
  fur: HTMLImageElement | null;
  furCrop?: SpriteCrop;
  fallbackColor?: string;
  armProfile?: { shoulderWidth: number; wristWidth: number; roundRoot?: boolean };
  handCrop?: SpriteCrop;
  width: number;
  height: number;
}

/** An articulated sleeve connects the upper-arm cuff to the independently moving hand. */
export function drawCompanionArm(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  side: 'left' | 'right',
  shoulder: CompanionPoint,
  target: CompanionPoint,
  mode: string,
  squash = 0,
  hitBounds?: CompanionBounds[],
  appearance?: CompanionArmAppearance,
): void {
  const sign = side === 'left' ? -1 : 1;
  const raised = ['privacy', 'stretch', 'groom'].includes(mode);
  const rotation = raised ? Math.PI + sign * 0.14 : sign * (mode === 'keyboard-rage' ? 0.16 : 0.06);
  const handH = appearance?.height ?? 37;
  const handW = appearance?.width ?? 40;
  const wrist = {
    x: target.x + Math.sin(rotation) * handH * 0.62,
    y: target.y - Math.cos(rotation) * handH * 0.62,
  };
  const dx = wrist.x - shoulder.x;
  const dy = wrist.y - shoulder.y;
  const distance = Math.max(1, Math.hypot(dx, dy));
  const bend = Math.min(25, distance * 0.23) * sign;
  const elbow = {
    x: (shoulder.x + wrist.x) / 2 - dy / distance * bend,
    y: (shoulder.y + wrist.y) / 2 + dx / distance * bend,
  };
  const control = { x: elbow.x + sign * 5, y: elbow.y };
  const squashScale = 1 - Math.min(0.18, Math.max(0, squash) * 0.15);
  if (hitBounds) {
    const pointAt = (t: number) => ({
      x: (1 - t) ** 2 * shoulder.x + 2 * t * (1 - t) * control.x + t ** 2 * wrist.x,
      y: (1 - t) ** 2 * shoulder.y + 2 * t * (1 - t) * control.y + t ** 2 * wrist.y,
    });
    // Short segments leave the rest of the transparent desktop clickable.
    for (let i = 0; i < 4; i++) {
      hitBounds.push(paddedBounds([pointAt(i / 4), pointAt((i + 0.5) / 4), pointAt((i + 1) / 4)], appearance?.armProfile ? Math.max(appearance.armProfile.shoulderWidth, appearance.armProfile.wristWidth) / 2 + 3 : 15));
    }
    const corners = [-handW / 2, handW / 2].flatMap(x => [-handH * 0.9, handH * 0.1].map(y => ({
      x: target.x + x * Math.cos(rotation) - y * squashScale * Math.sin(rotation),
      y: target.y + x * Math.sin(rotation) + y * squashScale * Math.cos(rotation),
    })));
    // A centered rectangle has the same bounds after the left-hand mirror.
    hitBounds.push(paddedBounds(corners, 3));
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (appearance) {
    paintFurArm(ctx, appearance.fur, appearance.furCrop, shoulder, control, wrist, appearance.armProfile, appearance.fallbackColor);
  } else {
  const sleeve = ctx.createLinearGradient(shoulder.x - 9, shoulder.y, wrist.x + 9, wrist.y);
  sleeve.addColorStop(0, '#172238');
  sleeve.addColorStop(0.38, '#2c3a54');
  sleeve.addColorStop(0.78, '#1e2b42');
  sleeve.addColorStop(1, '#121d30');
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(shoulder.x, shoulder.y);
    ctx.quadraticCurveTo(control.x, control.y, wrist.x, wrist.y);
  };
  ctx.strokeStyle = '#111a2c';
  ctx.lineWidth = 25;
  path(); ctx.stroke();
  ctx.strokeStyle = sleeve;
  ctx.lineWidth = 22;
  path(); ctx.stroke();
  ctx.strokeStyle = 'rgba(114,132,162,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(elbow.x - 5, elbow.y - 2);
  ctx.quadraticCurveTo(elbow.x, elbow.y + 2, elbow.x + 5, elbow.y);
  ctx.stroke();
  }
  ctx.translate(target.x, target.y);
  ctx.rotate(rotation);
  ctx.scale(!appearance && side === 'left' ? -1 : 1, squashScale);
  if (image?.complete && image.naturalWidth > 0) {
    if (appearance?.handCrop) {
      ctx.drawImage(image, ...appearance.handCrop, -handW / 2, -handH * .9, handW, handH);
    } else ctx.drawImage(image, -handW / 2, -handH * 0.9, handW, handH);
  } else if (appearance) {
    ctx.fillStyle = appearance.fallbackColor ?? '#92714f'; ctx.beginPath();
    ctx.ellipse(0, -handH * .4, handW * .45, handH * .48, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    const skin = ctx.createLinearGradient(-12, -22, 12, 0);
    skin.addColorStop(0, '#f1b991');
    skin.addColorStop(1, '#ffdbb8');
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(0, -13, 12, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = skin;
    for (let i = 0; i < 4; i++) {
      const x = -8 + i * 5;
      ctx.beginPath();ctx.moveTo(x, -10);ctx.lineTo(x, 1 - Math.abs(i - 1.5));ctx.stroke();
    }
  }
  ctx.restore();
}
