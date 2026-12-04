import type { CompanionPoint } from './companionPose';
import type { SpriteCrop } from './illustratedCharacters';

/** Bend a real fur strip along the same quadratic curve used by drag hit testing. */
export function paintFurArm(
  ctx: CanvasRenderingContext2D, image: HTMLImageElement | null, crop: SpriteCrop | undefined,
  shoulder: CompanionPoint, control: CompanionPoint, wrist: CompanionPoint,
): void {
  const pointAt = (t: number): CompanionPoint => ({
    x: (1 - t) ** 2 * shoulder.x + 2 * t * (1 - t) * control.x + t ** 2 * wrist.x,
    y: (1 - t) ** 2 * shoulder.y + 2 * t * (1 - t) * control.y + t ** 2 * wrist.y,
  });
  if (!image?.complete || !image.naturalWidth) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 22; ctx.strokeStyle = '#806447';
    ctx.beginPath(); ctx.moveTo(shoulder.x, shoulder.y);
    ctx.quadraticCurveTo(control.x, control.y, wrist.x, wrist.y); ctx.stroke(); ctx.restore();
    return;
  }
  const [sx, sy, sw, sh] = crop ?? [0, 0, image.naturalWidth, image.naturalHeight];
  const strips = 16;
  for (let i = 0; i < strips; i++) {
    const a = pointAt(i / strips), b = pointAt((i + 1) / strips);
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const width = 25 - i / strips * 5;
    ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2);
    ctx.drawImage(image, sx, sy + sh * i / strips, sw, Math.min(sh / strips + 2, sh * (1 - i / strips)),
      -width / 2, -1, width, length + 2); ctx.restore();
  }
}
