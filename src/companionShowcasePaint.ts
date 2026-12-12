import type { IllustratedCharacter } from './illustratedCharacters';
import type { CompanionFrame } from './illustratedCompanion';
import type { CompanionPoint } from './companionPose';
import { t } from './i18n';
import { SWEAT_DROPS, sweatDrop } from './companionTemper';

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 - Math.PI / 2, radius = i % 2 ? r * 0.42 : r;
    const px = x + Math.cos(a) * radius, py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);else ctx.lineTo(px, py);
  }
  ctx.closePath();ctx.fill();
}

export function paintTypingSteam(ctx: CanvasRenderingContext2D, crown: CompanionPoint, elapsed: number, strength: number, rage: number): void {
  if (strength <= .01) return;
  // Continuous steam motion on the existing frame clock.
  for (let i = 0; i < 10; i++) {
    const phase = (elapsed * (.7 + (i % 3) * .06) + i / 10) % 1;
    const sign = i % 2 ? -1 : 1;
    const x = crown.x + sign * (10 + phase * 15) + Math.sin(phase * 7 + i) * 6;
    const y = crown.y - 4 - phase * (18 + strength * 30);
    const radius = (5 + phase * 9) * (0.55 + strength * 0.6 + rage * .25);
    ctx.save();
    ctx.globalAlpha *= strength * (0.42 + strength * 0.38) * Math.sin(phase * Math.PI);
    ctx.fillStyle = i % 2 ? '#c6ced6' : '#e0e5e8';
    ctx.strokeStyle = '#8b99a7';ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(x - radius * 0.45, y + radius * 0.12, radius * 0.65, 0, Math.PI * 2);
    ctx.arc(x + radius * 0.35, y, radius * 0.75, 0, Math.PI * 2);
    ctx.arc(x, y - radius * 0.42, radius * 0.7, 0, Math.PI * 2);
    ctx.fill();ctx.stroke();ctx.restore();
  }
}

export function paintTypingStrain(ctx: CanvasRenderingContext2D, temple: CompanionPoint, elapsed: number, strength: number): void {
  if (strength <= .02) return;
  for (let i = 0; i < SWEAT_DROPS; i++) {
    const drop = sweatDrop(strength, i, elapsed);
    if (drop.opacity < .01) continue;
    ctx.save();
    ctx.globalAlpha *= drop.opacity * .92;
    ctx.translate(temple.x + i * 10, temple.y - 8 - (i % 2) * 9 + drop.fall * 23);
    ctx.scale(drop.scale, drop.scale);
    ctx.fillStyle = '#8ad8ef';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.bezierCurveTo(8, 4, 4, 10, 0, 9);
    ctx.bezierCurveTo(-6, 9, -6, 3, 0, -7);
    ctx.fill();
    ctx.fillStyle = '#ebfbff';
    ctx.beginPath();
    ctx.ellipse(-1.5, 3, 1, 2, .3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Small original props, using the same canvas and timeline as the character. */
export function paintCompanionShowcase(
  ctx: CanvasRenderingContext2D, frame: CompanionFrame,
  project: (x: number, y: number) => CompanionPoint,
  character?: IllustratedCharacter,
): void {
  if (frame.privacy || frame.showcase.suspended) return;
  const q = frame.showcase, p = frame.pose;
  const photographic = character?.photographic;
  const head = photographic ? project(character.head.x, character.head.y - .09) : project(.5, .14);
  const face = photographic ? project(character.mouth.x, character.mouth.y) : project(.5, .39);
  const desk = project(.5, .79);
  ctx.save();ctx.lineCap = 'round';ctx.lineJoin = 'round';
  if (q.focus > 0.05 && q.expression < 0.25) {
    ctx.strokeStyle = `rgba(114,218,231,${q.focus * 0.5})`;ctx.lineWidth = 1.5;
    ctx.beginPath();ctx.ellipse(face.x, face.y + 50, 68 + q.focus * 5, 79, 0, Math.PI * 0.13, Math.PI * 0.88);ctx.stroke();
    ctx.fillStyle = '#80dce7';ctx.font = 'bold 10px system-ui';
    ctx.fillText(`${t('growth.focusShort')} ×${q.streak}`, head.x + 37, head.y - 4);
  }
  const temple = photographic ? project(character.head.x + character.head.rx * .85, character.eyes.right.y)
    : project(.735, .29);
  paintTypingStrain(ctx, temple, frame.elapsed, q.strain);
  const anger = Math.max(p.angry, q.expression);
  const smoke = Math.max(q.smoke, p.angry * .7);
  if (smoke > .01) paintTypingSteam(ctx, project(photographic ? character.head.x : .5, .035), frame.elapsed, smoke, q.rage);
  if (anger > .36) {
    const mark = photographic ? project(character.head.x + .23, .16) : project(.77, .20);
    const s = Math.min(1, (anger - .36) / .64);
    ctx.save();ctx.translate(mark.x, mark.y);ctx.rotate(Math.sin(frame.elapsed * 13) * 0.08 * s);
    ctx.scale(.65 + s * .35, .65 + s * .35);
    ctx.strokeStyle = `rgba(244,125,123,${s})`;ctx.lineWidth = 2.6;
    for (const sign of [-1, 1]) {
      ctx.beginPath();ctx.moveTo(sign * 9, -8);ctx.lineTo(sign * 3, -8);ctx.lineTo(sign * 3, -2);ctx.stroke();
      ctx.beginPath();ctx.moveTo(sign * 9, 8);ctx.lineTo(sign * 3, 8);ctx.lineTo(sign * 3, 2);ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = `rgba(244,130,126,${Math.min(0.38, anger * 0.3)})`;
    for (const side of [-1, 1]) {
      const cheek = photographic ? project(character.mouth.x + side * .13, character.mouth.y - .035) : project(side < 0 ? .36 : .66, .405);
      ctx.beginPath();ctx.ellipse(cheek.x, cheek.y, 10, 5, -0.08, 0, Math.PI * 2);ctx.fill();
    }
  }
  if (q.rage > .05 && q.impact > .03 && frame.strikeAnchors) {
    ctx.save();ctx.globalAlpha *= q.impact;
    ctx.strokeStyle = '#f4bd7f';ctx.fillStyle = '#ffe1a8';ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      const strike = side < 0 ? frame.strikeAnchors.left : frame.strikeAnchors.right;
      const x = strike.x, y = strike.y + 8;
      for (let i = 0; i < 5; i++) {
        const angle = Math.PI + i * Math.PI / 4;
        ctx.beginPath();ctx.moveTo(x + Math.cos(angle) * 9, y + Math.sin(angle) * 8);
        ctx.lineTo(x + Math.cos(angle) * (20 + q.impact * 7), y + Math.sin(angle) * 20);ctx.stroke();
      }
      star(ctx, x + side * 15, y - 13, 5 + q.impact * 2);
    }
    ctx.restore();
  }
  if (!q.cue) {
    ctx.restore();return;
  }
  ctx.globalAlpha *= q.opacity;
  const u = q.progress;
  if (q.cue === 'enter') {
    ctx.save();ctx.translate(desk.x + 52, desk.y - 6);ctx.rotate(-0.12);
    ctx.fillStyle = '#80dce7';ctx.strokeStyle = '#b6f4ec';ctx.lineWidth = 2;
    ctx.beginPath();ctx.rect(-19,-19,38,25);ctx.fill();ctx.stroke();
    ctx.strokeStyle = '#163943';ctx.lineWidth = 3;ctx.beginPath();ctx.moveTo(-7,-8);ctx.lineTo(-1,-2);ctx.lineTo(10,-14);ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#80dce7';
    for (let i = 0; i < 5; i++) star(ctx,desk.x + 52 + Math.cos(i * 1.3) * u * 43,desk.y - 25 - u * 34 + Math.sin(i * 1.3) * 13,2.5);
  } else if (q.cue === 'erase') {
    const x = desk.x + Math.sin(u * Math.PI * 4) * 22;
    ctx.save();ctx.translate(x, desk.y - 15);ctx.rotate(-0.3);
    ctx.fillStyle = '#ee9cad';ctx.fillRect(-14,-8,19,15);ctx.fillStyle = '#bdeaf0';ctx.fillRect(5,-8,12,15);
    ctx.strokeStyle = '#65889a';ctx.lineWidth = 1;ctx.strokeRect(-14,-8,31,15);ctx.restore();
    ctx.fillStyle = '#b2d4dd';for (let i = 0; i < 6; i++) ctx.fillRect(desk.x - 24 + i * 9, desk.y + u * 12 + (i % 2) * 3, 3, 2);
  } else if (q.cue === 'idle3') {
    const hand = project(0.73, 0.56);
    ctx.save();ctx.translate(hand.x,hand.y);ctx.rotate(0.14);
    ctx.fillStyle = '#1d2e47';ctx.strokeStyle = '#85c8d8';ctx.lineWidth = 1.5;
    ctx.fillRect(-13,-22,26,43);ctx.strokeRect(-13,-22,26,43);
    ctx.fillStyle = '#b0e7e8';ctx.fillRect(-9,-16,18,27);
    ctx.fillStyle = '#3f7187';ctx.fillRect(-6,-10,12,2);ctx.fillRect(-6,-4,8,2);ctx.fillRect(-6,3,10,2);
    ctx.restore();
  } else if (q.cue === 'idle6') {
    const note = project(0.25, 0.37);
    ctx.fillStyle = '#e9dfbd';ctx.fillRect(note.x-16,note.y-13,32,27);
    ctx.strokeStyle = '#6c7e86';ctx.lineWidth = 1;ctx.beginPath();ctx.moveTo(note.x-9,note.y-4);ctx.lineTo(note.x+9,note.y-4);ctx.moveTo(note.x-9,note.y+3);ctx.lineTo(note.x+5,note.y+3);ctx.stroke();
  } else if (q.cue === 'milestone' || q.cue === 'countdown') {
    const flyX = head.x - 125 + u * 250, flyY = head.y - 10 - Math.sin(u * Math.PI) * 22;
    ctx.fillStyle = '#84dbe8';ctx.strokeStyle = '#27596d';ctx.lineWidth = 1.5;
    ctx.beginPath();ctx.ellipse(flyX,flyY,27,7,-0.12,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle = '#d4f4ed';ctx.beginPath();ctx.ellipse(flyX,flyY-7,14,11,-0.12,Math.PI,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle = '#f5d674';for(let i=0;i<3;i++)star(ctx,flyX-32-i*13,flyY+Math.sin(frame.elapsed*6+i)*6,3.3-i*.5);
    ctx.fillStyle = '#80dce7';ctx.font = 'bold 12px system-ui';ctx.textAlign = 'center';
    ctx.fillText(t(q.cue === 'milestone' ? 'growth.milestoneToast' : 'growth.countdownToast'),head.x,head.y+17);
    for(let i=0;i<10;i++){ctx.fillStyle=i%2?'#80dce7':'#f5d674';star(ctx,head.x+Math.cos(i*2.4)*u*100,head.y+25+u*40+Math.sin(i*2.4)*20,2.5);}
  } else if (q.cue === 'feed') {
    const mouth = character ? project(character.mouth.x, character.mouth.y) : project(.516,.414);
    ctx.fillStyle = '#d9b178';ctx.strokeStyle='#855d39';ctx.lineWidth=1;
    ctx.beginPath();ctx.arc(mouth.x+18,mouth.y+15,8,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#745047';for(const [x,y] of [[15,12],[20,17],[17,18]]){ctx.beginPath();ctx.arc(mouth.x+x,mouth.y+y,1.3,0,Math.PI*2);ctx.fill();}
  }
  ctx.restore();
}
