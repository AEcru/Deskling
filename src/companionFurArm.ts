import type { CompanionPoint } from './companionPose';
import type { SpriteCrop } from './illustratedCharacters';

/** Bend a real fur strip along the same quadratic curve used by drag hit testing. */
export function paintFurArm(
  ctx: CanvasRenderingContext2D, image: HTMLImageElement | null, crop: SpriteCrop | undefined,
  shoulder: CompanionPoint, control: CompanionPoint, wrist: CompanionPoint,
  profile?: { shoulderWidth: number; wristWidth: number; roundRoot?: boolean },
  fallbackColor = '#806447',
): void {
  const pointAt = (t: number): CompanionPoint => ({
    x: (1 - t) ** 2 * shoulder.x + 2 * t * (1 - t) * control.x + t ** 2 * wrist.x,
    y: (1 - t) ** 2 * shoulder.y + 2 * t * (1 - t) * control.y + t ** 2 * wrist.y,
  });
  if (!image?.complete || !image.naturalWidth) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = profile?.shoulderWidth ?? 22; ctx.strokeStyle = fallbackColor;
    ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y);
    ctx.quadraticCurveTo(control.x, control.y, wrist.x, wrist.y); ctx.stroke(); ctx.restore();
    return;
  }
  const [sx, sy, sw, sh] = crop ?? [0, 0, image.naturalWidth, image.naturalHeight];
  const shoulderWidth = profile?.shoulderWidth ?? 25;
  const wristWidth = profile?.wristWidth ?? 20;
  if (profile?.roundRoot) {
    ctx.save(); ctx.beginPath(); ctx.arc(shoulder.x, shoulder.y, shoulderWidth * .48, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(image, sx, sy, sw, Math.min(sh, sw), shoulder.x - shoulderWidth / 2,
      shoulder.y - shoulderWidth / 2, shoulderWidth, shoulderWidth); ctx.restore();
  }
  const strips = 16;
  for (let i = 0; i < strips; i++) {
    const a = pointAt(i / strips), b = pointAt((i + 1) / strips);
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const width = shoulderWidth + i / strips * (wristWidth - shoulderWidth);
    ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2);
    ctx.drawImage(image, sx, sy + sh * i / strips, sw, Math.min(sh / strips + 2, sh * (1 - i / strips)),
      -width / 2, -1, width, length + 2); ctx.restore();
  }
}
