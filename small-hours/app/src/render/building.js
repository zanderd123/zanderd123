// Street & building renderer. Works in world units (ground at y=0, up is −y).
// Static facade art is cached to offscreen canvases; windows are live.
import { rng, rgb, mix, hex, clamp } from '../core.js';
import { renderLight, lightColor, isHome } from '../sim.js';
import { linear, radial, cut, darkness, skyAt } from '../style.js';
import { drawRoom } from './room.js';

export const COL_W = 64, FLOOR_H = 76, WIN_W = 36, WIN_H = 48, SIDE = 26, GROUND_H = 100, GAP = 12;
const ROOF_H = { cornice: 34, deco: 70, gable: 90 };

/** Assign world positions to buildings and window rects to apartments. */
export function layoutStreet(world) {
  let x = 0;
  for (const b of world.buildings) {
    const d = b.def;
    b.w = d.cols * COL_W + SIDE * 2;
    b.h = GROUND_H + d.floors * FLOOR_H + 14;
    b.x = x; b.roofH = ROOF_H[d.roof];
    for (const a of b.apts) {
      const cx = x + SIDE + a.col * COL_W + COL_W / 2;
      const fy = -(GROUND_H + (a.floor + 1) * FLOOR_H); // top of floor bay
      a.win = { x: cx - WIN_W / 2, y: fy + (FLOOR_H - WIN_H) / 2 + 4, w: WIN_W, h: WIN_H };
      a.cell = { x: x + SIDE + a.col * COL_W + 3, y: fy + 3, w: COL_W - 6, h: FLOOR_H - 6 };
    }
    x += b.w + GAP;
  }
  world.width = x - GAP;
  world.height = Math.max(...world.buildings.map((b) => b.h + b.roofH));
}

// ── facade cache ─────────────────────────────────────────────────────────────
const RES = 3;
function facadeCanvas(b, style) {
  const key = style.id;
  b.cache ??= {};
  if (b.cache[key]) return b.cache[key];
  const d = b.def, W = b.w, H = b.h + b.roofH;
  const mk = () => { const c = document.createElement('canvas'); c.width = W * RES; c.height = H * RES; const x = c.getContext('2d'); x.scale(RES, RES); x.translate(0, H); return [c, x]; };
  const [back, ctx] = mk();
  const [front, fctx] = mk();
  const r = rng(d.seed);
  const wall = hex(d.wall);

  // roof shapes behind the wall
  cut(ctx, style, true, 2);
  ctx.fillStyle = rgb(mix(wall, '#000', 0.25));
  if (d.roof === 'gable') {
    ctx.beginPath(); ctx.moveTo(-6, -b.h); ctx.lineTo(W / 2, -b.h - b.roofH); ctx.lineTo(W + 6, -b.h); ctx.fill();
    ctx.fillRect(W * 0.72, -b.h - b.roofH * 0.8, 16, b.roofH * 0.5); // chimney
  } else if (d.roof === 'deco') {
    for (let i = 0; i < 3; i++) ctx.fillRect(W * (0.15 + i * 0.12), -b.h - b.roofH * (0.35 + i * 0.3), W * (0.7 - i * 0.24), b.roofH);
    ctx.fillRect(W / 2 - 1.5, -b.h - b.roofH - 30, 3, 34); // antenna
  } else {
    // water tower
    const tx = W * 0.65;
    ctx.fillStyle = '#3a2a24';
    ctx.fillRect(tx - 18, -b.h - 50, 3, 50); ctx.fillRect(tx + 15, -b.h - 50, 3, 50);
    ctx.fillStyle = '#6a4a38'; ctx.fillRect(tx - 20, -b.h - 92, 40, 46);
    ctx.beginPath(); ctx.moveTo(tx - 23, -b.h - 92); ctx.lineTo(tx, -b.h - 112); ctx.lineTo(tx + 23, -b.h - 92); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 4; i++) ctx.fillRect(tx - 20, -b.h - 85 + i * 11, 40, 2);
  }

  // wall
  ctx.fillStyle = linear(ctx, style, 0, -b.h, W, 0, [[0, rgb(mix(wall, '#fff', 0.06))], [1, rgb(mix(wall, '#000', 0.18))]]);
  ctx.fillRect(0, -b.h, W, b.h);
  cut(ctx, style, false);
  const detail = style.facadeDetail;
  if (d.facade === 'brick' && detail > 0.4) {
    for (let y = -b.h; y < 0; y += 6) for (let x = ((y / 6) & 1) * -6; x < W; x += 12) {
      ctx.fillStyle = rgb(mix(wall, r.chance(0.5) ? '#000' : '#e0a080', r() * 0.18));
      ctx.fillRect(x + 0.5, y + 0.5, 11, 5);
    }
  } else if (d.facade === 'stone' && detail > 0.4) {
    ctx.fillStyle = rgb(mix(wall, '#000', 0.12));
    for (let y = -b.h; y < 0; y += 16) ctx.fillRect(0, y, W, 1.2);
    for (let i = 0; i < W; i += W / 6) ctx.fillRect(i, -b.h, 3, b.h - GROUND_H); // pilasters
  } else if (d.facade === 'stucco') {
    for (let i = 0; i < 260 * detail; i++) { ctx.fillStyle = rgb(mix(wall, '#fff', r() * 0.1), 0.6); ctx.fillRect(r() * W, -r() * b.h, 2, 2); }
  }

  // cornice / floor bands
  cut(ctx, style, true);
  ctx.fillStyle = d.trim;
  ctx.fillRect(-5, -b.h - 6, W + 10, 12);
  if (d.roof === 'cornice') for (let x = 0; x < W; x += 8) ctx.fillRect(x, -b.h + 6, 4, 5);
  ctx.fillRect(-3, -GROUND_H - 6, W + 6, 8);

  // window recesses, lintels & sills
  for (const a of b.apts) {
    const w = { ...a.win, x: a.win.x - b.x };
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(w.x - 3, w.y - 3, w.w + 6, w.h + 6);
    ctx.fillStyle = d.trim;
    if (d.facade === 'brick') { ctx.beginPath(); ctx.moveTo(w.x - 5, w.y - 3); ctx.quadraticCurveTo(w.x + w.w / 2, w.y - 14, w.x + w.w + 5, w.y - 3); ctx.lineTo(w.x + w.w + 5, w.y - 1); ctx.lineTo(w.x - 5, w.y - 1); ctx.fill(); }
    else ctx.fillRect(w.x - 4, w.y - 7, w.w + 8, 5);
  }

  // ground floor: storefront + door
  const sw = W * 0.55, sx = SIDE - 6;
  ctx.fillStyle = '#1c1a22'; ctx.fillRect(sx - 4, -GROUND_H + 18, sw + 8, GROUND_H - 18);
  ctx.fillStyle = d.trim; ctx.fillRect(sx - 6, -GROUND_H + 12, sw + 12, 8);
  const dx = W - SIDE - 34;
  ctx.fillStyle = '#2a1e18'; ctx.fillRect(dx, -64, 30, 64);
  ctx.fillStyle = d.trim; ctx.fillRect(dx - 4, -70, 38, 6); ctx.fillRect(dx - 8, -4, 46, 4);
  ctx.fillStyle = 'rgba(255,210,140,0.5)'; ctx.fillRect(dx + 4, -58, 22, 10);
  ctx.fillStyle = '#d8b060'; ctx.font = 'bold 7px sans-serif'; ctx.fillText(String(9 + d.seed), dx + 9, -51);
  b.store = { x: sx, y: -GROUND_H + 20, w: sw, h: GROUND_H - 26 };
  b.lampAt = { x: dx + 15, y: -76 };

  // front layer: fire escape
  if (d.fireEscape) {
    fctx.strokeStyle = '#1a1614'; fctx.fillStyle = '#1a1614'; fctx.lineWidth = 1.6;
    const c0 = SIDE + COL_W * (d.cols - 2) - 8, c1 = SIDE + COL_W * d.cols + 4;
    for (let f = 0; f < d.floors; f++) {
      const y = -(GROUND_H + f * FLOOR_H) - 6;
      fctx.fillRect(c0, y, c1 - c0, 2.5);
      fctx.beginPath(); fctx.moveTo(c0, y - 14); fctx.lineTo(c1, y - 14); fctx.stroke();
      for (let x = c0; x <= c1; x += 4) { fctx.beginPath(); fctx.moveTo(x, y); fctx.lineTo(x, y - 14); fctx.stroke(); }
      if (f < d.floors - 1) { const flip = f % 2; fctx.beginPath(); fctx.moveTo(flip ? c0 + 6 : c1 - 6, y); fctx.lineTo(flip ? c1 - 16 : c0 + 16, y - FLOOR_H + 2); fctx.stroke(); }
    }
  }
  b.cache[key] = { back, front, W, H };
  return b.cache[key];
}

// ── live drawing ─────────────────────────────────────────────────────────────
export function drawStreet(ctx, world, cam, view, t, hour, style, opts) {
  const sky = skyAt(hour), dk = darkness(hour);
  // street
  const L = cam.x - view.w / 2 / cam.s - 50, R = cam.x + view.w / 2 / cam.s + 50;
  ctx.fillStyle = '#2b2a33'; ctx.fillRect(L, 0, R - L, 18); // sidewalk
  ctx.fillStyle = '#4a4852'; ctx.fillRect(L, 16, R - L, 3); // curb
  ctx.fillStyle = '#16161d'; ctx.fillRect(L, 19, R - L, 400); // road
  ctx.fillStyle = 'rgba(230,210,140,0.35)';
  for (let x = Math.floor(L / 60) * 60; x < R; x += 60) ctx.fillRect(x, 60, 30, 3);

  for (const b of world.buildings) drawBuilding(ctx, b, cam, t, hour, style, opts, dk);

  // street lamps
  for (let x = -40; x < world.width + 80; x += 180) {
    cut(ctx, style, true);
    ctx.fillStyle = '#1a1a20'; ctx.fillRect(x - 2, -120, 4, 136); ctx.fillRect(x - 2, -122, 18, 3);
    ctx.fillStyle = '#ffe2a0'; ctx.fillRect(x + 10, -120, 8, 4);
    cut(ctx, style, false);
    if (!style.flat) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = radial(ctx, style, x + 14, -116, 2, 90, [[0, `rgba(255,200,120,${0.35 * dk})`], [1, 'rgba(255,200,120,0)']]);
      ctx.fillRect(x - 80, -210, 190, 230);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  // passing car
  const carX = ((t * 70) % (world.width + 800)) - 400;
  ctx.fillStyle = '#2a3040'; ctx.fillRect(carX, 34, 64, 16); ctx.fillRect(carX + 12, 24, 36, 12);
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(carX + 14, 50, 6, 0, 7); ctx.arc(carX + 50, 50, 6, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe9b0'; ctx.fillRect(carX + 62, 38, 3, 4);
  if (!style.flat) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = radial(ctx, style, carX + 70, 40, 0, 90, [[0, 'rgba(255,240,200,0.35)'], [1, 'rgba(255,240,200,0)']]);
    ctx.fillRect(carX + 60, -40, 120, 120);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.fillStyle = 'rgba(255,60,40,0.8)'; ctx.fillRect(carX - 1, 38, 2, 4);
}

function drawBuilding(ctx, b, cam, t, hour, style, opts, dk) {
  const fc = facadeCanvas(b, style);
  const open = opts.openBuilding === b ? opts.openAmount : 0; // dollhouse cutaway 0..1
  ctx.drawImage(fc.back, b.x, -fc.H, fc.W, fc.H);

  // shop glow + neon sign
  const st = b.store, glow = hex(b.def.shop.glow);
  ctx.fillStyle = rgb(mix(glow, '#1a1a2a', 0.65)); ctx.fillRect(b.x + st.x, st.y, st.w, st.h);
  const neon = 0.75 + 0.25 * Math.sin(t * 13 + b.def.seed) * (Math.sin(t * 0.7) > 0.95 ? 1 : 0.1);
  ctx.font = `bold 11px ${style.font}`; ctx.textAlign = 'center';
  ctx.fillStyle = rgb(glow, neon); ctx.fillText(b.def.shop.label, b.x + st.x + st.w / 2, st.y + 18);
  ctx.textAlign = 'start';
  if (!style.flat) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = radial(ctx, style, b.x + st.x + st.w / 2, st.y + 30, 4, 90, [[0, rgb(glow, 0.3 * neon)], [1, rgb(glow, 0)]]);
    ctx.fillRect(b.x + st.x - 60, st.y - 60, st.w + 120, 180);
    ctx.globalCompositeOperation = 'source-over';
  }

  for (const a of b.apts) {
    if (open > 0) drawCell(ctx, a, t, style, open, opts.hover);
    if (open < 1) drawWindow(ctx, a, cam, t, hour, style, opts, dk, 1 - open);
  }
  const frontA = (1 - open) * clamp((5 - cam.s) / 2.5); // fire escape fades away in close-ups
  if (frontA > 0) { ctx.globalAlpha = frontA; ctx.drawImage(fc.front, b.x, -fc.H, fc.W, fc.H); ctx.globalAlpha = 1; }
}

function drawCell(ctx, a, t, style, open, hover) {
  const c = a.cell;
  ctx.globalAlpha = open;
  ctx.fillStyle = '#e9dcc4'; ctx.fillRect(c.x - 3, c.y - 3, c.w + 6, c.h + 6); // floor slab / walls
  drawRoom(ctx, a, c.x, c.y, c.w, c.h, t, style);
  if (a === hover) { ctx.strokeStyle = '#fff4d0'; ctx.lineWidth = 2; ctx.strokeRect(c.x, c.y, c.w, c.h); }
  ctx.globalAlpha = 1;
}

function drawWindow(ctx, a, cam, t, hour, style, opts, dk, alpha) {
  const w = a.win, lv = renderLight(a, t), lc = lightColor(a, t);
  const screenH = w.h * cam.s;
  const roomMix = clamp((screenH - 110) / 140); // LOD: room appears as you zoom in
  ctx.globalAlpha = alpha;

  // glass
  if (lv > 0.02) {
    const inner = mix(mix(a.wall, '#2a2030', 0.3), lc, 0.55);
    ctx.fillStyle = linear(ctx, style, w.x, w.y, w.x, w.y + w.h, [[0, rgb(mix(inner, '#fff', 0.25 * lv), lv)], [1, rgb(mix(inner, '#000', 0.2), lv)]]);
    ctx.fillRect(w.x, w.y, w.w, w.h);
    // a silhouette of whoever's home, drifting with their activity
    if (isHome(a) && a.state.act !== 'sleep' && roomMix < 1) {
      const sp = { cook: 0.6, dance: 2.2, call: 0.5, plants: 0.3 }[a.state.act] ?? 0.08;
      const px = w.x + w.w / 2 + Math.sin(t * sp + a.seed) * w.w * 0.28;
      const seated = ['read', 'tv', 'desk', 'guitar', 'rock'].includes(a.state.act);
      const top = w.y + w.h * (seated ? 0.45 : 0.25) + (a.state.act === 'dance' ? Math.abs(Math.sin(t * 5)) * -2 : 0);
      ctx.fillStyle = rgb(mix(lc, '#120c18', 0.82), lv * (1 - roomMix));
      ctx.beginPath(); ctx.arc(px, top, 4.2, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(px - 7, w.y + w.h); ctx.quadraticCurveTo(px - 7, top + 6, px, top + 5); ctx.quadraticCurveTo(px + 7, top + 6, px + 7, w.y + w.h); ctx.fill();
    }
  } else {
    const sky = skyAt(hour);
    ctx.fillStyle = linear(ctx, style, w.x, w.y, w.x + w.w, w.y + w.h, [[0, rgb(mix(sky.top, '#000', 0.35))], [1, rgb(mix(sky.top, '#000', 0.65))]]);
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.fillStyle = `rgba(200,220,255,${0.08 + 0.06 * (1 - dk)})`;
    ctx.beginPath(); ctx.moveTo(w.x + 4, w.y + w.h); ctx.lineTo(w.x + 16, w.y); ctx.lineTo(w.x + 22, w.y); ctx.lineTo(w.x + 10, w.y + w.h); ctx.fill();
  }

  // close up: the full interior fades in
  if (roomMix > 0) {
    ctx.globalAlpha = alpha * roomMix;
    drawRoom(ctx, a, w.x, w.y, w.w, w.h, t, style);
    ctx.globalAlpha = alpha;
  }

  // window dressing
  const cur = hex(a.curtain), back = mix(cur, lc, lv * 0.5);
  if (a.dressing === 'curtains') {
    ctx.fillStyle = rgb(mix(back, '#000', 0.25 + 0.5 * (1 - lv)));
    const sw = (6 + Math.sin(t * 0.4 + a.seed) * 1.2) * (1 - 0.55 * roomMix);
    ctx.beginPath(); ctx.moveTo(w.x, w.y); ctx.lineTo(w.x + sw + 3, w.y); ctx.quadraticCurveTo(w.x + sw - 2, w.y + w.h * 0.6, w.x + sw + 1, w.y + w.h); ctx.lineTo(w.x, w.y + w.h); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w.x + w.w, w.y); ctx.lineTo(w.x + w.w - sw - 3, w.y); ctx.quadraticCurveTo(w.x + w.w - sw + 2, w.y + w.h * 0.6, w.x + w.w - sw - 1, w.y + w.h); ctx.lineTo(w.x + w.w, w.y + w.h); ctx.fill();
    ctx.fillRect(w.x, w.y, w.w, 2.5);
  } else if (a.dressing === 'blinds') {
    ctx.fillStyle = `rgba(230,220,200,${0.25 + 0.2 * lv})`;
    for (let y = 0; y < w.h * 0.3; y += 2.2) ctx.fillRect(w.x, w.y + y, w.w, 1.2);
  } else if (a.dressing === 'plant') {
    ctx.fillStyle = '#b8603a'; ctx.fillRect(w.x + 4, w.y + w.h - 7, 8, 7);
    ctx.fillStyle = rgb(mix('#3a6a3a', lc, lv * 0.2));
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(w.x + 8 + Math.sin(i * 2) * 4, w.y + w.h - 10 - i * 3, 2.5, 5, i - 1.5, 0, 7); ctx.fill(); }
  }

  // frame, mullions, sill
  cut(ctx, style, true, 0.5);
  ctx.fillStyle = a.building.trim;
  ctx.fillRect(w.x - 2, w.y - 2, w.w + 4, 2.5); ctx.fillRect(w.x - 2, w.y + w.h - 0.5, w.w + 4, 2.5);
  ctx.fillRect(w.x - 2, w.y, 2.5, w.h); ctx.fillRect(w.x + w.w - 0.5, w.y, 2.5, w.h);
  ctx.fillRect(w.x, w.y + w.h * 0.48, w.w, 1.6); ctx.fillRect(w.x + w.w / 2 - 0.8, w.y, 1.6, w.h);
  ctx.fillStyle = rgb(mix(a.building.trim, '#000', 0.2));
  ctx.fillRect(w.x - 5, w.y + w.h + 2, w.w + 10, 4);
  cut(ctx, style, false);

  // rain beading on the glass when close
  if (opts.rain && screenH > 160) {
    ctx.fillStyle = 'rgba(220,230,255,0.35)';
    const r = rng(a.seed);
    for (let i = 0; i < 40; i++) {
      const dx = r() * w.w, dy = ((r() + t * 0.02 * (r() + 0.2)) % 1) * w.h;
      ctx.beginPath(); ctx.arc(w.x + dx, w.y + dy, 0.3 + r() * 0.5, 0, 7); ctx.fill();
    }
  }

  // light spill onto the facade
  if (lv > 0.05 && !style.flat) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = radial(ctx, style, w.x + w.w / 2, w.y + w.h / 2, w.w * 0.4, w.w * 1.4 * style.bloom, [[0, rgb(lc, 0.22 * lv * dk * (1 - roomMix))], [1, rgb(lc, 0)]]);
    ctx.fillRect(w.x - w.w * 1.6, w.y - w.w * 1.4, w.w * 4.2, w.h + w.w * 2.8);
    ctx.globalCompositeOperation = 'source-over';
  }

  if (opts.hover === a) {
    ctx.strokeStyle = 'rgba(255,240,200,0.95)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(w.x - 4, w.y - 4, w.w + 8, w.h + 8);
  }
  ctx.globalAlpha = 1;
}

/** Screen → world hit test. */
export function pick(world, wx, wy, mode = 'window') {
  for (const a of world.apts) {
    const r = mode === 'cell' ? a.cell : { x: a.win.x - 6, y: a.win.y - 6, w: a.win.w + 12, h: a.win.h + 12 };
    if (wx >= r.x && wx <= r.x + r.w && wy >= r.y && wy <= r.y + r.h) return a;
  }
  return null;
}
export function pickBuilding(world, wx, wy) {
  return world.buildings.find((b) => wx >= b.x && wx <= b.x + b.w && wy <= 0 && wy >= -b.h - b.roofH) || null;
}
