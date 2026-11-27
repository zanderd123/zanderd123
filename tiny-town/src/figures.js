// Character art. Side view (used by window, iso and sketch views) and top-down
// (used by the bird's-eye view). Units: a standing adult is 100 tall, feet at 0.
import { rgb, mix } from './core.js';

const { sin, cos, abs, PI } = Math;

/**
 * Pen abstracts fills so the same figure can be painted or inked.
 * paint: solid fills, tinted by `shade` toward night.
 * ink:   watercolour wash fill + wobbly ink outline.
 */
export function makePen(ctx, mode = 'paint', shade = 0, tint = null, jitter = 0) {
  const tone = (c) => {
    let v = typeof c === 'string' ? mix(c, c, 0) : c;
    if (tint) v = [v[0] * tint[0] / 255, v[1] * tint[1] / 255, v[2] * tint[2] / 255];
    return rgb(mix(v, '#141228', shade));
  };
  const J = (v, i) => v + (jitter ? sin(i * 12.9898 + jitter) * 1.1 : 0);
  return {
    ctx, mode,
    limb(x1, y1, x2, y2, w, c) {
      ctx.lineCap = 'round';
      if (mode === 'ink') {
        ctx.strokeStyle = rgb(mix(c, '#fff', 0.35), 0.45); ctx.lineWidth = w * 0.9;
        ctx.beginPath(); ctx.moveTo(x1 + 1, y1 + 1); ctx.lineTo(x2 + 1, y2 + 1); ctx.stroke();
        ctx.strokeStyle = '#2b2a33'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(J(x1, 1), J(y1, 2)); ctx.lineTo(J(x2, 3), J(y2, 4)); ctx.stroke();
        return;
      }
      ctx.strokeStyle = tone(c); ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    },
    poly(pts, c) {
      ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.closePath(); this._fill(c);
    },
    circle(x, y, r, c) { ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2); this._fill(c); },
    ellipse(x, y, rx, ry, a, c) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, a, 0, PI * 2); this._fill(c); },
    rect(x, y, w, h, c) { ctx.beginPath(); ctx.rect(x, y, w, h); this._fill(c); },
    _fill(c) {
      if (mode === 'ink') {
        ctx.fillStyle = rgb(mix(c, '#fff', 0.3), 0.55); ctx.fill();
        ctx.strokeStyle = '#2b2a33'; ctx.lineWidth = 1.4; ctx.stroke();
      } else { ctx.fillStyle = tone(c); ctx.fill(); }
    },
  };
}

/** Side-view person. p is a sim pedestrian; (x,y) feet position; k scale. */
export function drawWalker(pen, p, x, y, k, t) {
  const ctx = pen.ctx, L = p.look;
  const dir = p.dir || 1;
  const kidK = p.kid ? 0.62 : 1;
  ctx.save();
  ctx.translate(x, y); ctx.scale(k * kidK * dir, k * kidK);

  const pose = p.A?.pose;
  const ph = p.phase;
  const walking = p.moving;
  let swing = walking ? sin(ph) * (pose === 'jog' ? 0.75 : 0.45) : 0;
  let bob = walking ? -abs(sin(ph)) * (pose === 'jog' ? 5 : 2.2) : 0;
  if (pose === 'sway') { bob = -abs(sin(ph * 0.7)) * 3; ctx.rotate(sin(ph * 0.35) * 0.08); }

  if (p.hold === 'bike' || pose === 'bike') { drawBiker(pen, p, ph); ctx.restore(); return; }
  if (p.act === 'busker') { drawBusker(pen, p, t); ctx.restore(); return; }
  if (pose === 'skate') {
    swing = 0; bob = 0;
    const ollie = (ph % 14) < 1.2 ? -sin(((ph % 14) / 1.2) * PI) * 16 : 0;
    ctx.translate(0, ollie);
    pen.rect(-22, -6, 44, 4, '#c8603a'); pen.circle(-14, -1, 3, '#222'); pen.circle(14, -1, 3, '#222');
    ctx.translate(0, -6);
  }
  if (p.hold === 'stroller') drawStroller(pen, 36, ph, walking);
  const seated = p.act === 'sit' || p.act === 'cafe';
  const hipY = (seated ? -34 : -48) + bob;

  const F = p.feat || {};
  if (p.hold === 'suitcase') { // rolling behind, pulled by the back hand
    pen.limb(-38, -34, -12, hipY - 4, 2, '#3a3a44');
    pen.rect(-50, -36, 24, 32, '#ff6fa8'); pen.rect(-50, -24, 24, 3, '#d84a88');
    pen.circle(-46, -2, 2.6, '#222'); pen.circle(-30, -2, 2.6, '#222');
  }
  // legs
  const leg = (a, c) => {
    if (seated) { pen.limb(0, hipY, 22, hipY, 10, c); pen.limb(22, hipY, 24, -2, 9, c); pen.rect(20, -4, 12, 4, '#2a2420'); return; }
    const kx = sin(a) * 18, ky = hipY + cos(a) * 24;
    const knee = pose === 'jog' ? Math.max(0, -a) * 10 : Math.max(0, -a) * 5;
    pen.limb(0, hipY, kx, ky, 10, c);
    pen.limb(kx, ky, sin(a) * 26 - knee, -2, 9, c);
    pen.rect(sin(a) * 26 - knee - 4, -4, 12, 4, '#2a2420');
  };
  leg(-swing, mix(L.pants, '#000', 0.2));
  // back arm
  const arm = (a, c, front) => {
    const sh = hipY - 30;
    let a1 = a, a2 = pose === 'jog' ? 1.3 : 0.25;
    const h = front ? p.hold : 'none';
    if (h === 'phone') { a1 = 0.4; a2 = 2.5; }
    if (h === 'coffee') { a1 = 0.5; a2 = 1.2; }
    if (h === 'leash' || h === 'stroller' || h === 'hand') { a1 = 0.8 + a * 0.15; a2 = 0.3; }
    if (h === 'balloon') { a1 = 1.0; a2 = 0.6; }
    if (p.umbrella && front) { a1 = 1.1; a2 = 1.6; }
    if (p.act === 'look' && front) { a1 = 2.0; a2 = 0.1; }
    if (p.act === 'fountain' && front) { a1 = 1.7 + Math.max(0, sin(p.actT * 3)) * 0.6; a2 = 0.2; }
    if (p.act === 'cafe' && front) { a1 = 1.0 + Math.max(0, sin(t * 0.7 + p.seed)) * 0.6; a2 = 1.6; }
    if (p.act === 'buy' || p.act === 'coin') { if (front) { a1 = 1.3; a2 = 0.2; } }
    if (p.act === 'sniff' && front) { a1 = 0.9; a2 = 0.1; }
    if (p.act === 'chase') { a1 = front ? 1.6 + sin(ph) * 0.3 : -0.8; a2 = 0.4; }
    if (p.act === 'release' && front) { a1 = 2.6; a2 = 0.2; }
    if (p.act === 'drop') { a1 = 1.4; a2 = 0.5; }
    if (pose === 'sway' && front) { a1 = 2.4 + sin(ph * 0.6) * 0.4; a2 = 0.3; }
    const ex = sin(a1) * 15, ey = sh + cos(a1) * 15;
    const hx = ex + sin(a1 + a2) * 15, hy = ey + cos(a1 + a2) * 15;
    pen.limb(0, sh, ex, ey, 8, c);
    pen.limb(ex, ey, hx, hy, 6.5, L.skin);
    return [hx, hy];
  };
  arm(swing * 0.8, mix(L.top, '#000', 0.25), false);
  if (!seated && !p.moving && p.act === 'drop') ctx.rotate(0.35);
  leg(swing, L.pants);

  // torso (+ scarf / coat)
  const top = hipY - 34;
  pen.poly([-9, hipY + 2, -10, top + 6, -6, top, 7, top, 10, top + 6, 9, hipY + 2], L.top);
  if (F.stripes) for (let i = 0; i < 4; i++) pen.rect(-9.5, top + 5 + i * 8, 19.5, 3, '#ffffff');
  if (p.scarf) pen.rect(-7, top - 2, 14, 6, '#c8403a');
  if (p.hold === 'mailbag') { pen.rect(-14, hipY - 20, 12, 16, '#6a4a2a'); pen.limb(-8, hipY - 20, 6, top, 2, '#4a3020'); }
  if (p.hold === 'briefcase') pen.rect(-2, hipY - 6, 16, 12, '#3a2a20');
  // head
  const hy = top - 10;
  pen.rect(-3, top - 4, 6, 5, L.skin);
  pen.circle(1, hy, 9, L.skin);
  const H = L.hair2;
  if (H !== 'bald') pen.ellipse(-1, hy - 3, 9.4, 6.5, -0.2, L.hair);
  if (H === 'long') pen.rect(-9, hy - 3, 6, 14, L.hair);
  if (H === 'bun') pen.circle(-7, hy - 9, 4.5, L.hair);
  if (H === 'curly') for (let i = 0; i < 4; i++) pen.circle(-7 + i * 4, hy - 7 + sin(i) * 2, 4, L.hair);
  if (p.hold === 'hat') { pen.rect(-11, hy - 9, 22, 3, '#3a2a28'); pen.rect(-6, hy - 16, 13, 8, '#3a2a28'); }
  if (pose === 'jog' && p.regular === 'headband') pen.rect(-9, hy - 6, 19, 3, '#fff');
  if (F.hat === 'beanie') { pen.ellipse(0, hy - 7, 10.5, 8, 0, '#e0302a'); pen.rect(-10.5, hy - 5, 21, 4, '#b81e1a'); pen.circle(0, hy - 16, 3.5, '#f4f4ec'); }
  if (F.hat === 'tophat') { pen.rect(-13, hy - 8, 26, 3, '#15151a'); pen.rect(-8, hy - 28, 16, 21, '#15151a'); pen.rect(-8, hy - 12, 16, 3, '#c8403a'); }
  if (F.hat === 'cowboy') { pen.ellipse(0, hy - 7, 18, 3.5, 0, '#8a5a2a'); pen.poly([-8, hy - 7, -7, hy - 19, 0, hy - 16, 7, hy - 19, 8, hy - 7], '#a06a34'); }
  if (F.hat === 'cap') { pen.ellipse(0, hy - 8, 10, 6.5, 0, '#2a62d0'); pen.rect(4, hy - 7, 12, 3, '#1e4aa8'); }
  if (F.hat === 'party') { pen.poly([-7, hy - 8, 7, hy - 8, 0, hy - 30], '#ff5fb0'); pen.circle(0, hy - 31, 3.5, '#ffd34a'); pen.rect(-5, hy - 16, 10, 2, '#ffd34a'); }
  if (F.headphones) { ctx.strokeStyle = '#ff5fb0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(1, hy - 1, 11, PI * 1.05, PI * 1.95); ctx.stroke(); pen.ellipse(-1, hy + 1, 4, 5.5, 0, '#ff5fb0'); }
  if (pen.mode === 'paint') { ctx.fillStyle = '#1a1420'; ctx.fillRect(6, hy - 2, 2, 2); }

  if (p.hold === 'surfboard') { pen.ellipse(6, hipY - 18, 9, 50, 0.22, '#38b6e8'); pen.ellipse(6, hipY - 18, 2, 46, 0.22, '#ffffff'); }
  // front arm + held things
  const [hx, hyy] = arm(-swing * 0.8, L.top, true);
  if (p.hold === 'flowers') {
    for (const [dx, dy] of [[-4, -22], [3, -26], [8, -19]]) pen.limb(hx, hyy, hx + dx, hyy + dy, 1.6, '#3a8a3a');
    for (const [dx, dy, c] of [[-4, -22, '#ff5f7a'], [3, -26, '#ffd34a'], [8, -19, '#b48aff'], [0, -18, '#ff9a3a']]) pen.circle(hx + dx, hyy + dy, 4.5, c);
    pen.poly([hx - 6, hyy - 10, hx + 8, hyy - 10, hx + 3, hyy + 6, hx - 1, hyy + 6], '#f4efe6');
  }
  if (p.hold === 'coffee') { pen.rect(hx - 3, hyy - 9, 7, 10, '#e8e0d0'); pen.rect(hx - 3, hyy - 6, 7, 3, '#8a5a3a'); }
  if (p.hold === 'phone') pen.rect(hx - 2, hyy - 6, 4, 8, '#222');
  if (p.hold === 'bag' && p.act !== 'drop') pen.poly([hx - 8, hyy, hx + 8, hyy, hx + 10, hyy + 20, hx - 10, hyy + 20], '#c8a878');
  if (p.hold === 'bag' && p.act !== 'drop') { pen.circle(hx - 3, hyy - 1, 4, '#f08a30'); pen.ellipse(hx + 4, hyy - 4, 2, 6, 0.3, '#5a9a3a'); }
  if (p.hold === 'cane') pen.limb(hx, hyy, hx + 4, -1, 2.5, '#5a3a2a');
  if (p.hold === 'guitarcase') pen.rect(-16, hipY - 34, 10, 40, '#2a2a2a');
  if (p.hold === 'balloon') {
    const bx = hx + 6 + sin(t * 1.3 + p.seed) * 4, by = hyy - 70;
    ctx.strokeStyle = 'rgba(40,40,40,.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, hyy); ctx.quadraticCurveTo(hx + 10, hyy - 35, bx, by + 12); ctx.stroke();
    pen.ellipse(bx, by, 11, 13, 0, '#e8403a');
  }
  if (p.umbrella) {
    const ux = hx, uy = hyy - 34;
    pen.limb(hx, hyy, ux, uy, 2, '#2a2a2a');
    ctx.beginPath(); ctx.moveTo(ux - 34, uy + 10);
    ctx.quadraticCurveTo(ux, uy - 26, ux + 34, uy + 10);
    for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(ux + 34 - i * 17 - 8.5, uy + 4, ux + 34 - (i + 1) * 17, uy + 10);
    pen._fill(L.umbrella);
  }
  ctx.restore();

  // things outside the body transform (in world-scaled coordinates)
  if (p.hold === 'leash') drawDog(pen, p, x + dir * 40 * k, y, k, t, hx, hyy);
}

function drawDog(pen, p, x, y, k, t, hx, hy) {
  const ctx = pen.ctx, dir = p.dir;
  const sniff = p.act === 'sniff';
  ctx.save(); ctx.translate(x, y); ctx.scale(k * dir, k);
  const ph = p.phase * 1.6;
  const legs = p.moving ? sin(ph) * 6 : 0;
  const c = p.dogColor;
  pen.limb(-12, -14, -12 - legs, 0, 4, c); pen.limb(10, -14, 10 + legs, 0, 4, c);
  pen.ellipse(0, -18, 17, 8, 0, c);
  if (p.spots) for (const [sx, sy, r] of [[-8, -20, 2.6], [-1, -15, 2.2], [6, -21, 2.8], [11, -16, 2], [-12, -16, 1.8]]) pen.circle(sx, sy, r, '#15151a');
  pen.limb(-15, -20, -24, -28 + sin(t * 12) * 4, 3.5, c); // wagging tail
  const hx2 = sniff ? 20 : 18, hy2 = sniff ? -8 : -28;
  pen.ellipse(hx2, hy2, 8, 6.5, 0.3, c);
  pen.ellipse(hx2 - 4, hy2 - 5, 3, 5, -0.4, mix(c, '#000', 0.3));
  ctx.restore();
  // leash: from hand to collar (hand coords are in body space; approximate)
  ctx.strokeStyle = 'rgba(30,30,30,.7)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x - dir * 22 * k, y - 50 * k); ctx.quadraticCurveTo(x - dir * 4 * k, y - 22 * k, x + dir * 14 * k, y + (sniff ? -12 : -24) * k); ctx.stroke();
}

function drawStroller(pen, x, ph, moving) {
  pen.circle(x - 8, -5, 5, '#2a2a2a'); pen.circle(x + 16, -5, 5, '#2a2a2a');
  pen.poly([x - 12, -12, x + 20, -12, x + 22, -34, x + 4, -46, x - 12, -34], '#5a7a9a');
  pen.limb(x - 12, -34, x - 22, -52, 3, '#2a2a2a');
}

function drawBiker(pen, p, ph) {
  const c = '#2a2a30';
  pen.ctx.lineWidth = 2;
  for (const wx of [-20, 22]) { pen.ctx.strokeStyle = c; pen.ctx.lineWidth = 3; pen.ctx.beginPath(); pen.ctx.arc(wx, -13, 13, 0, PI * 2); pen.ctx.stroke(); }
  pen.limb(-20, -13, 0, -30, 3, '#c8403a'); pen.limb(0, -30, 22, -13, 3, '#c8403a'); pen.limb(0, -30, 18, -36, 3, '#c8403a');
  const L = p.look, a = ph * 1.2;
  pen.limb(-4, -40, 4 + cos(a) * 8, -18 + sin(a) * 8, 9, L.pants);
  pen.limb(-4, -40, -4 - 14, -74 + 6, 0, L.top);
  pen.poly([-8, -40, -2, -72, 10, -70, 4, -40], L.top);
  if (p.arch === 'cyclist') pen.rect(-24, -78, 20, 20, '#e8b03a'); // delivery box
  pen.limb(4, -68, 18, -38, 6.5, L.skin);
  pen.circle(8, -80, 8.5, L.skin);
  pen.ellipse(7, -85, 9.5, 5, 0, '#2a5ab0'); // helmet
}

function drawBusker(pen, p, t) {
  const L = p.look, strum = sin(t * 8);
  pen.rect(-22, -24, 30, 24, '#4a3a2a'); // crate
  pen.poly([20, 0, 50, 0, 46, -10, 24, -10], '#2a2a2a'); // open case
  pen.circle(34, -6, 2, '#e8c050'); pen.circle(40, -5, 2, '#e8c050');
  pen.limb(-4, -28, 18, -28, 10, L.pants); pen.limb(18, -28, 20, -2, 9, L.pants);
  pen.poly([-10, -24, -10, -58, 6, -58, 8, -24], L.top);
  pen.circle(-1, -68, 9, L.skin);
  pen.circle(-4, -72, 9, L.hair); pen.circle(3, -74, 7, L.hair);
  pen.ellipse(12, -36, 13, 10, -0.5, '#b8743a'); pen.limb(18, -42, 44, -62, 4, '#6a4020');
  pen.limb(0, -52, 12 + strum * 3, -34, 6, L.skin);
  const ctx = pen.ctx; ctx.fillStyle = 'rgba(60,40,30,.8)'; ctx.font = 'bold 14px serif';
  for (let i = 0; i < 2; i++) { const k = (t * 0.4 + i / 2) % 1; ctx.globalAlpha = sin(k * PI); ctx.fillText('♪', 20 + sin(k * 6) * 8, -70 - k * 40); }
  ctx.globalAlpha = 1;
}

/** Pretzel cart with vendor. */
export function drawCart(pen, p, t) {
  pen.circle(-18, -6, 6, '#2a2a2a'); pen.circle(22, -6, 6, '#2a2a2a');
  pen.rect(-30, -44, 64, 36, '#d8d0c0'); pen.rect(-30, -44, 64, 8, '#c8403a');
  pen.limb(-26, -44, -26, -80, 2, '#555'); pen.limb(30, -44, 30, -80, 2, '#555');
  pen.poly([-40, -80, 40, -80, 34, -94, -34, -94], '#f0c040');
  pen.ellipse(0, -50, 7, 5, 0, '#b8743a'); pen.ellipse(14, -50, 7, 5, 0, '#b8743a');
}

export function drawBird(pen, b, x, y, k, t) {
  const ctx = pen.ctx;
  ctx.save(); ctx.translate(x, y - b.h * k); ctx.scale(k, k);
  if (b.h > 2) { const f = sin(t * 20 + b.ph) * 5; pen.poly([-8, -f, 0, 0, 8, -f, 0, 2], '#7a7a88'); }
  else { pen.ellipse(0, -5, 6, 4, 0, '#7a7a88'); pen.circle(b.peck ? 6 : 5, b.peck ? -3 : -8, 2.6, '#6a6a78'); }
  ctx.restore();
}

/** Side-view car / bus. */
export function drawCarSide(pen, c, x, y, k, night) {
  const ctx = pen.ctx;
  ctx.save(); ctx.translate(x, y); ctx.scale(k * c.dir, k);
  const L = c.len;
  if (c.bus) {
    pen.rect(-L / 2, -60, L, 54, c.color);
    for (let i = 0; i < 6; i++) pen.rect(-L / 2 + 10 + i * 22, -52, 16, 18, night ? '#ffe8a0' : '#a8c8e0');
    pen.rect(L / 2 - 10, -52, 8, 40, '#a8c8e0');
    ctx.fillStyle = '#fff'; ctx.font = 'bold 10px sans-serif'; ctx.fillText('14', -L / 2 + 6, -12);
  } else {
    const H = c.kind === 'van' ? 40 : 22;
    pen.poly([-L / 2, -8, -L / 2, -22, -L / 2 + 14, -22 - (c.kind === 'van' ? 18 : 0), -L * 0.15, -22 - H * 0.6, L * 0.22, -22 - H * 0.6, L / 2 - 8, -22, L / 2, -14, L / 2, -8], c.color);
    pen.poly([-L * 0.12, -24, -L * 0.1, -22 - H * 0.5, L * 0.2, -22 - H * 0.5, L * 0.32, -24], night ? '#2a3040' : '#a8c4d8');
    if (c.kind === 'taxi') pen.rect(-6, -22 - H * 0.6 - 5, 14, 5, '#fff7c0');
  }
  pen.circle(-L / 2 + 14, -6, 7, '#1a1a1e'); pen.circle(L / 2 - 14, -6, 7, '#1a1a1e');
  ctx.fillStyle = night ? '#fff2c0' : '#e8e0c0'; ctx.fillRect(L / 2 - 3, -18, 3, 5);
  ctx.fillStyle = '#e02a2a'; ctx.fillRect(-L / 2, -18, 3, 5);
  ctx.restore();
}

// ── top-down sprites ─────────────────────────────────────────────────────────
/** Person seen from directly above, walking along angle `ang`. */
export function drawTopPerson(ctx, p, x, y, k, t) {
  const L = p.look;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.rotate(p.act === 'cross' ? (p.z0 < 0.5 ? PI / 2 : -PI / 2) : p.dir > 0 ? 0 : PI);
  const ph = p.phase, step = p.moving ? sin(ph) * 6 : 0;
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(3, 4, 9, 12, 0, 0, PI * 2); ctx.fill();
  ctx.fillStyle = '#2a2420';
  ctx.fillRect(step - 3, -6, 6, 4); ctx.fillRect(-step - 3, 2, 6, 4);
  if (p.umbrella) {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? L.umbrella : rgb(mix(L.umbrella, '#fff', 0.3));
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 17, (i * PI) / 4, ((i + 1) * PI) / 4); ctx.fill();
    }
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(0, 0, 1.5, 0, PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = L.skin;
    ctx.beginPath(); ctx.arc(-step * 0.6, -9, 2.8, 0, PI * 2); ctx.arc(step * 0.6, 9, 2.8, 0, PI * 2); ctx.fill();
    ctx.fillStyle = L.top; ctx.beginPath(); ctx.ellipse(0, 0, 4.5, 9, 0, 0, PI * 2); ctx.fill();
    ctx.fillStyle = L.hair2 === 'bald' ? L.skin : L.hair; ctx.beginPath(); ctx.arc(0.8, 0, 4.6, 0, PI * 2); ctx.fill();
    if (p.hold === 'balloon') { ctx.fillStyle = '#e8403a'; ctx.beginPath(); ctx.arc(6, -10, 6, 0, PI * 2); ctx.fill(); }
  }
  ctx.restore();
  if (p.hold === 'leash') {
    const dx = x + p.dir * 18 * k;
    ctx.strokeStyle = 'rgba(30,30,30,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(dx, y + 2 * k); ctx.stroke();
    ctx.fillStyle = p.dogColor; ctx.beginPath(); ctx.ellipse(dx + p.dir * 4 * k, y + 2 * k, 7 * k, 3.6 * k, 0, 0, PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(dx + p.dir * 11 * k, y + 2 * k + (p.act === 'sniff' ? sin(t * 9) * k : 0), 3 * k, 0, PI * 2); ctx.fill();
  }
}

export function drawTopCar(ctx, c, x, y, k, night) {
  ctx.save(); ctx.translate(x, y); ctx.scale(k * c.dir, k);
  const L = c.len, W = c.bus ? 0.2 * L : 0.42 * L;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-L / 2 + 4, -W / 2 + 5, L, W);
  ctx.fillStyle = c.color; roundRect(ctx, -L / 2, -W / 2, L, W, 7); ctx.fill();
  ctx.fillStyle = c.bus ? '#e8eef4' : rgb(mix(c.color, '#000', 0.25)); roundRect(ctx, -L * 0.25, -W / 2 + 3, L * (c.bus ? 0.7 : 0.45), W - 6, 5); ctx.fill();
  ctx.fillStyle = night ? '#3a4050' : '#a8c4d8'; ctx.fillRect(L * 0.2, -W / 2 + 4, 6, W - 8);
  if (c.kind === 'taxi') { ctx.fillStyle = '#fff7c0'; ctx.fillRect(-4, -4, 8, 8); }
  ctx.fillStyle = '#fff2c0'; ctx.fillRect(L / 2 - 2, -W / 2 + 3, 2, 5); ctx.fillRect(L / 2 - 2, W / 2 - 8, 2, 5);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
