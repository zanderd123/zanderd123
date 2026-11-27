// Prototype B: Bird's-Eye. Straight down from a high window, rendered as pixel
// art. On a phone the street turns to run top-to-bottom.
import { rng, rgb, mix, clamp, dayAt } from '../core.js';
import { L, FIX, SHOPS, shopOpen, lampsOn } from '../sim.js';
import { drawTopPerson, drawTopCar } from '../figures.js';

const D = 800; // plane depth: far walk 0–200, road 200–600, near walk 600–800
const ROOF = ['#6a6470', '#7a7068', '#5e6a72', '#746a7c', '#6e665e'];
const { sin, cos, PI } = Math;

export function createTopdownView() {
  const V = { id: 'topdown', pixel: 3, camX: 1200, Q: 1, portrait: false, m: null };
  const r0 = rng(21);
  const roofBits = SHOPS.map((s) => Array.from({ length: 5 }, () => ({ x: s.x0 + 40 + r0() * (s.x1 - s.x0 - 120), y: -260 + r0() * 180, w: 40 + r0() * 60, h: 30 + r0() * 40, kind: r0.pick(['ac', 'ac', 'sky', 'vent']) })));
  const ripples = Array.from({ length: 50 }, () => ({ x: r0() * L, y: r0() * D, ph: r0() }));
  const puddles = Array.from({ length: 12 }, () => ({ x: r0() * L, y: 220 + r0() * 360, rx: 60 + r0() * 80 }));

  V.layout = (w, h) => {
    V.portrait = h > w * 1.05;
    V.Q = V.portrait ? w / 1080 : h / 1150;
    V.w = w; V.h = h;
    V.camX = clampCam(V.camX);
  };
  const span = () => (V.portrait ? V.h : V.w) / V.Q;
  const clampCam = (x) => (span() >= L ? L / 2 : clamp(x, span() / 2, L - span() / 2));
  const matrix = () => {
    const { Q, w, h } = V;
    return V.portrait ? new DOMMatrix([0, Q, -Q, 0, w / 2 + 380 * Q, h / 2 - V.camX * Q]) : new DOMMatrix([Q, 0, 0, Q, w / 2 - V.camX * Q, h / 2 - 380 * Q]);
  };
  V.pan = (dx, dy) => { V.camX = clampCam(V.camX - (V.portrait ? dy : dx) / V.Q); };
  V.panTo = (x) => { V.camX = clampCam(x); };

  V.render = (ctx, S, t, hour, w, h) => {
    const day = dayAt(hour), night = day.dark > 0.4;
    ctx.save();
    ctx.fillStyle = '#1a1820'; ctx.fillRect(0, 0, w, h);
    const m = matrix(); ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    const x0 = V.camX - span() / 2 - 100, x1 = V.camX + span() / 2 + 100;

    // rooftops across the street
    SHOPS.forEach((s, i) => {
      ctx.fillStyle = ROOF[i]; ctx.fillRect(s.x0, -420, s.x1 - s.x0, 420);
      ctx.fillStyle = rgb(mix(ROOF[i], '#fff', 0.15)); ctx.fillRect(s.x0, -14, s.x1 - s.x0, 14); ctx.fillRect(s.x0, -420, 10, 420);
      ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let gx = s.x0; gx < s.x1; gx += 40) ctx.fillRect(gx, -400, 2, 380);
      for (const b of roofBits[i]) {
        if (b.kind === 'sky') { ctx.fillStyle = night ? '#ffd890' : '#a8c8e0'; ctx.fillRect(b.x, b.y, b.w, b.h * 0.7); ctx.fillStyle = '#e8e8e8'; ctx.fillRect(b.x, b.y, b.w, 4); }
        else { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(b.x + 8, b.y + 8, b.w, b.h); ctx.fillStyle = '#b8b8bc'; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.fillStyle = '#8a8a90'; ctx.beginPath(); ctx.arc(b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w, b.h) * 0.32, 0, 7); ctx.fill(); if (b.kind === 'ac') { ctx.strokeStyle = '#5a5a60'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.x + b.w / 2, b.y + b.h / 2); ctx.lineTo(b.x + b.w / 2 + cos(t * 9) * 10, b.y + b.h / 2 + sin(t * 9) * 10); ctx.stroke(); } }
      }
      if (i === 2) { ctx.fillStyle = '#5a8a4a'; for (let k = 0; k < 6; k++) { ctx.fillRect(s.x0 + 30 + k * 60, -120, 44, 40); ctx.fillStyle = k % 2 ? '#e86a5a' : '#f0c040'; ctx.fillRect(s.x0 + 40 + k * 60, -110, 10, 10); ctx.fillStyle = '#5a8a4a'; } }
      if (i === 3) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.arc(s.x0 + 300, -250, 70, 0, 7); ctx.fill(); ctx.fillStyle = '#7a5038'; ctx.beginPath(); ctx.arc(s.x0 + 290, -260, 64, 0, 7); ctx.fill(); ctx.fillStyle = '#5a3828'; ctx.beginPath(); ctx.arc(s.x0 + 290, -260, 20, 0, 7); ctx.fill(); }
      // awning, striped, over the far sidewalk
      for (let k = 0; k < 10; k++) { ctx.fillStyle = k % 2 ? '#f4ead8' : s.awn; ctx.fillRect(s.x0 + 40 + (k * (s.x1 - s.x0 - 80)) / 10, 0, (s.x1 - s.x0 - 80) / 10 + 1, 46); }
    });

    // sidewalks & road
    ctx.fillStyle = '#9a948e'; ctx.fillRect(x0, 46, x1 - x0, 154); ctx.fillRect(x0, 600, x1 - x0, 200);
    ctx.fillStyle = 'rgba(0,0,0,.1)';
    for (let gx = Math.floor(x0 / 70) * 70; gx < x1; gx += 70) { ctx.fillRect(gx, 46, 2, 154); ctx.fillRect(gx, 600, 2, 200); }
    for (const gy of [120, 700]) ctx.fillRect(x0, gy, x1 - x0, 2);
    ctx.fillStyle = '#c4bcb0'; ctx.fillRect(x0, 194, x1 - x0, 12); ctx.fillRect(x0, 594, x1 - x0, 12);
    ctx.fillStyle = '#34343c'; ctx.fillRect(x0, 206, x1 - x0, 388);
    ctx.fillStyle = '#e8c860'; for (let gx = Math.floor(x0 / 220) * 220; gx < x1; gx += 220) ctx.fillRect(gx, 396, 110, 8);
    ctx.fillStyle = '#e8e8e0'; for (let k = 0; k < 9; k++) ctx.fillRect(FIX.crosswalk - 70, 216 + k * 42, 140, 24);
    ctx.fillStyle = '#26262c'; ctx.beginPath(); ctx.arc(1500, 300, 26, 0, 7); ctx.fill(); ctx.fillStyle = '#3a3a42'; ctx.fillRect(700, 580, 60, 14);
    if (S.weather === 'rain') for (const p of puddles) { ctx.fillStyle = night ? 'rgba(255,210,140,.14)' : 'rgba(190,210,235,.22)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx * 0.7, p.rx * 0.25, 0, 0, 7); ctx.fill(); }
    if (S.snow > 0) { ctx.fillStyle = `rgba(245,248,255,${0.8 * S.snow})`; ctx.fillRect(x0, -420, x1 - x0, 620); ctx.fillRect(x0, 600, x1 - x0, 300); ctx.fillStyle = `rgba(245,248,255,${0.35 * S.snow})`; ctx.fillRect(x0, 206, x1 - x0, 388); }

    // fixtures
    ctx.fillStyle = '#5a3a2a'; ctx.fillRect(FIX.bench.x - 70, 52, 140, 22); ctx.fillStyle = '#6a4a3a'; ctx.fillRect(FIX.bench.x - 70, 52, 140, 6);
    ctx.fillStyle = '#c8302a'; ctx.beginPath(); ctx.arc(FIX.hydrant.x + 30, 620, 10, 0, 7); ctx.fill();
    // cart with yellow umbrella, seen from above
    if (hour > 9.5 && hour < 21) for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? '#f0c040' : '#f4ead8'; ctx.beginPath(); ctx.moveTo(FIX.cart.x + 60, 110); ctx.arc(FIX.cart.x + 60, 110, 50, (k * PI) / 4, ((k + 1) * PI) / 4); ctx.fill(); }
    // peds & cars & birds
    for (const c of S.cars) drawTopCar(ctx, c, c.x, c.z * D, 1, night);
    for (const b of S.birds) { const s = 1 + b.h / 60; ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(b.x + 4, b.z * D + 6, 10, 6); ctx.fillStyle = '#8a8a98'; if (b.h > 4) { const f = sin(t * 18 + b.ph) * 8 * s; ctx.fillRect(b.x - 12 * s, b.z * D - b.h * 0.3 + f * 0.2, 24 * s, 4 * s); } ctx.beginPath(); ctx.ellipse(b.x, b.z * D - b.h * 0.3, 7 * s, 5 * s, 0, 0, 7); ctx.fill(); }
    for (const p of S.peds) {
      if (p.x < x0 || p.x > x1) continue;
      const y = p.z * D;
      if (V.selected === p) { ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(p.x, y, 50, 0, 7); ctx.stroke(); }
      if (p.act === 'busker') { ctx.fillStyle = '#4a3a2a'; ctx.fillRect(p.x - 20, y - 18, 36, 36); ctx.fillStyle = '#2a2a2a'; ctx.fillRect(p.x + 26, y - 10, 40, 22); ctx.fillStyle = '#e8c050'; ctx.fillRect(p.x + 36, y - 2, 6, 6); }
      if (p.hold === 'bike' || p.A?.pose === 'bike') { ctx.save(); ctx.translate(p.x, y); ctx.scale(p.dir, 1); ctx.fillStyle = '#222'; ctx.fillRect(-34, -3, 68, 6); ctx.fillStyle = '#e8b03a'; ctx.fillRect(-30, -16, 26, 32); ctx.restore(); }
      if (p.A?.pose === 'skate') { ctx.fillStyle = '#c8603a'; ctx.fillRect(p.x - 24, y - 8, 48, 16); }
      if (p.hold === 'stroller') { ctx.fillStyle = '#5a7a9a'; ctx.fillRect(p.x + p.dir * 30 - 16, y - 16, 32, 32); }
      drawTopPerson(ctx, p, p.x, y, p.kid ? 1.8 : 2.5, t);
      if (p.balloon) { const s = 1 + p.balloon.y / 50; ctx.globalAlpha = clamp(1.4 - p.balloon.y / 120); ctx.fillStyle = '#e8403a'; ctx.beginPath(); ctx.arc(p.balloon.x, y - 10, 10 * s, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      if (p.oranges) for (const o of p.oranges) { ctx.fillStyle = '#f08a30'; ctx.beginPath(); ctx.arc(o.x, o.z * D, 6, 0, 7); ctx.fill(); }
      if (p.hat && p.act === 'chase') { ctx.fillStyle = '#3a2a28'; ctx.beginPath(); ctx.arc(p.hat.x, y, 14, 0, 7); ctx.fill(); }
    }
    // canopies & lamps sit above the people
    FIX.trees.forEach((tx, i) => { const ty = i % 2 ? 690 : 130; ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(tx + 20, ty + 24, 100, 0, 7); ctx.fill(); for (let k = 0; k < 6; k++) { ctx.fillStyle = S.snow > 0.3 ? (k % 2 ? '#e8eef4' : '#c8d4e0') : k % 2 ? '#4a8a44' : '#3a7038'; ctx.beginPath(); ctx.arc(tx + cos(k) * 46 + sin(t * 0.7 + k) * 2, ty + sin(k * 1.7) * 40, 58, 0, 7); ctx.fill(); } });
    ctx.fillStyle = 'rgba(150,200,240,.35)'; ctx.fillRect(FIX.busStop.x - 100, 660, 200, 90); ctx.fillStyle = '#2a3a4a'; ctx.fillRect(FIX.busStop.x - 100, 660, 200, 8);
    FIX.lamps.forEach((lx, i) => { ctx.fillStyle = '#2a2a2e'; ctx.fillRect(lx, i % 2 ? 610 : 176, 50, 8); ctx.fillStyle = lampsOn(hour) ? '#fff0c0' : '#7a7a80'; ctx.fillRect(lx + 40, i % 2 ? 604 : 172, 18, 18); });

    // rain ripples & snow
    if (S.weather === 'rain') { ctx.strokeStyle = 'rgba(210,225,255,.55)'; ctx.lineWidth = 2; for (const r of ripples) { const k = (t * 0.9 + r.ph) % 1; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse((r.x + Math.floor(t * 0.9 + r.ph) * 377) % L, r.y, 4 + k * 22, 2 + k * 12, 0, 0, 7); ctx.stroke(); } ctx.globalAlpha = 1; }
    if (S.weather === 'snow') { ctx.fillStyle = '#fff'; for (const r of ripples) { const yy = (r.y + t * 60 * (0.5 + r.ph)) % (D + 400) - 300; ctx.fillRect(r.x + sin(t + r.ph * 9) * 20, yy, 8, 8); ctx.fillRect((r.x + 1200) % L, (yy + 500) % (D + 400) - 300, 6, 6); } }

    // your own window box at the bottom edge
    ctx.fillStyle = '#7a4a34'; ctx.fillRect(V.camX - 260, 860, 520, 90);
    ctx.fillStyle = '#5a3424'; ctx.fillRect(V.camX - 260, 860, 520, 14);
    for (let k = 0; k < 9; k++) { ctx.fillStyle = '#3a7038'; ctx.beginPath(); ctx.arc(V.camX - 230 + k * 58, 862 + sin(k) * 6, 30, 0, 7); ctx.fill(); ctx.fillStyle = ['#e86a5a', '#f0c040', '#f4ead8', '#e070a0'][k % 4]; ctx.beginPath(); ctx.arc(V.camX - 222 + k * 58, 852 + cos(k * 2) * 8, 11, 0, 7); ctx.fill(); }

    // lighting
    ctx.restore();
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = rgb(mix(day.tint, '#ffffff', 0.3)); ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(6,8,30,${day.dark * 0.3})`; ctx.fillRect(0, 0, w, h);
    if (day.dark > 0.2) {
      ctx.save(); ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f); ctx.globalCompositeOperation = 'lighter';
      const a = day.dark;
      if (lampsOn(hour)) FIX.lamps.forEach((lx, i) => pool(ctx, lx + 50, i % 2 ? 610 : 180, 240, '#ffd090', 0.32 * a));
      SHOPS.forEach((s) => shopOpen(s, hour) && pool(ctx, (s.x0 + s.x1) / 2, 60, 220, s.glow, 0.22 * a));
      for (const c of S.cars) { pool(ctx, c.x + c.dir * (c.len / 2 + 120), c.z * D, 120, '#fff0c8', 0.3 * a); }
      roofBits.flat().forEach((b) => b.kind === 'sky' && pool(ctx, b.x + b.w / 2, b.y + b.h / 2, 60, '#ffd890', 0.4 * a));
      ctx.restore();
    }
  };

  V.pick = (S, sx, sy) => {
    const inv = matrix().inverse(), pt = inv.transformPoint(new DOMPoint(sx, sy));
    let best = null, bd = 60;
    for (const p of S.peds) { const d = Math.hypot(p.x - pt.x, p.z * D - pt.y); if (d < bd) { bd = d; best = p; } }
    return best;
  };
  V.anchor = (p) => { const pt = matrix().transformPoint(new DOMPoint(p.x, p.z * D)); return { x: pt.x, y: pt.y - 26 }; };
  return V;
}

function pool(ctx, x, y, r, c, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgb(mix(c, c, 0), a)); g.addColorStop(1, rgb(mix(c, c, 0), 0));
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
