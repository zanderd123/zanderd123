// Stylized person built from thick rounded strokes. Works at any size, reads
// as a silhouette at street distance and as a character up close.
import { rgb, mix } from '../core.js';

/**
 * pose: {x, y (hip), dir (1 right / -1 left), mode: 'stand'|'sit'|'lie',
 *        lean, head, armB:[shoulder, elbow], armF:[shoulder, elbow],
 *        step (leg swing), eyes: 'open'|'closed', hold: fn(ctx) drawn at front hand}
 * Angles are radians from straight down; positive swings toward `dir`.
 */
export function drawPerson(ctx, look, p, shade = 0) {
  const dark = (c, k = 0) => rgb(mix(c, '#14122a', Math.min(0.85, shade + k)));
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.dir || 1, 1);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (p.mode === 'lie') ctx.rotate(-Math.PI / 2);
  ctx.rotate(p.lean || 0);

  // legs
  ctx.strokeStyle = dark(look.pants);
  ctx.lineWidth = 13;
  const st = p.step || 0;
  if (p.mode === 'sit') {
    for (const k of [0.12, 0]) {
      ctx.strokeStyle = dark(look.pants, k);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(30, 2); ctx.lineTo(31 + st * 4, 44); ctx.stroke();
    }
    ctx.fillStyle = dark('#2a2420');
    ctx.fillRect(28 + st * 4, 42, 14, 6);
  } else {
    for (const [k, sw] of [[0.12, -st], [0, st]]) {
      ctx.strokeStyle = dark(look.pants, k);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sw * 10, 34); ctx.lineTo(sw * 12, 66); ctx.stroke();
      ctx.fillStyle = dark('#2a2420', k);
      ctx.fillRect(sw * 12 - 5, 64, 15, 6);
    }
  }

  // back arm
  arm(ctx, p.armB || [0.1, 0.2], dark(look.shirt, 0.15), dark(look.skin, 0.15));
  // torso
  ctx.fillStyle = dark(look.shirt);
  roundRect(ctx, -13, -58, 26, 64, 10); ctx.fill();
  // head
  ctx.save();
  ctx.translate(0, -60);
  ctx.rotate(p.head || 0);
  ctx.fillStyle = dark(look.skin);
  ctx.fillRect(-4, -8, 8, 10);
  ctx.beginPath(); ctx.arc(1, -20, 13, 0, Math.PI * 2); ctx.fill();
  hair(ctx, look, dark(look.hair));
  if (shade < 0.6) {
    ctx.fillStyle = '#1a1420';
    if (p.eyes === 'closed') ctx.fillRect(6, -20, 5, 1.5);
    else ctx.fillRect(8, -22, 2.5, 3);
  }
  ctx.restore();
  // front arm (+ held prop)
  arm(ctx, p.armF || [-0.1, -0.2], dark(look.shirt), dark(look.skin), p.hold);
  ctx.restore();
}

function arm(ctx, [a1, a2], sleeve, skin, hold) {
  ctx.save();
  ctx.translate(0, -52);
  ctx.rotate(-a1);
  ctx.strokeStyle = sleeve; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 26); ctx.stroke();
  ctx.translate(0, 26);
  ctx.rotate(-a2);
  ctx.strokeStyle = skin; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 24); ctx.stroke();
  if (hold) { ctx.translate(0, 26); hold(ctx); }
  ctx.restore();
}

function hair(ctx, look, col) {
  ctx.fillStyle = col;
  const s = look.hairStyle;
  if (s === 'bald') return;
  ctx.beginPath(); ctx.arc(0, -23, 13.5, Math.PI * 0.95, Math.PI * 2.1); ctx.fill();
  if (s === 'long') ctx.fillRect(-13, -24, 9, 26);
  if (s === 'bun') { ctx.beginPath(); ctx.arc(-9, -33, 6.5, 0, Math.PI * 2); ctx.fill(); }
  if (s === 'curly') for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-12 + i * 4.5, -32 + Math.sin(i) * 3, 5.5, 0, Math.PI * 2); ctx.fill(); }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Small curled cat with a flicking tail. */
export function drawCat(ctx, x, y, t, color = '#3a3038', sleeping = true) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = color;
  const br = sleeping ? 1 + Math.sin(t * 2) * 0.04 : 1;
  ctx.beginPath(); ctx.ellipse(0, -9, 17 * br, 10 * br, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sleeping ? 12 : 14, sleeping ? -10 : -20, 7, 0, Math.PI * 2); ctx.fill();
  const hx = sleeping ? 12 : 14, hy = sleeping ? -10 : -20;
  ctx.beginPath(); ctx.moveTo(hx - 5, hy - 4); ctx.lineTo(hx - 3, hy - 12); ctx.lineTo(hx + 1, hy - 5); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx + 1, hy - 5); ctx.lineTo(hx + 6, hy - 11); ctx.lineTo(hx + 6, hy - 3); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const flick = Math.sin(t * 1.7) * 0.6;
  ctx.beginPath(); ctx.moveTo(-15, -6); ctx.quadraticCurveTo(-26, -6 + flick * 8, -22, -18 + flick * 6); ctx.stroke();
  if (!sleeping) { ctx.fillStyle = '#d8e070'; ctx.fillRect(hx + 1, hy - 2, 2, 2); }
  ctx.restore();
}
