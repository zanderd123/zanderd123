// Prototype D: Sketchbook. The street drawn in ink and watercolour on a page
// that "boils" like hand animation. Tap someone, then sketch them into your book.
import { rng, rgb, mix, clamp, dayAt, wobble } from '../core.js';
import { L, Z, FIX, SHOPS, shopOpen, lampsOn } from '../sim.js';
import { makePen, drawWalker, drawBird } from '../figures.js';

const INK = '#2b2a33';
const WASH = ['#e8a07a', '#8ab4d8', '#e8cc78', '#b8a0d0', '#e89a8a'];
const { sin, cos, PI } = Math;

export function createSketchView() {
  const V = { id: 'sketch', camX: 1200, u: 1, pages: 0, pg: null };
  let boil = 0;

  V.layout = (w, h) => {
    const m = Math.max(10, Math.min(w, h) * 0.03);
    V.pg = { x: m + 26, y: m, w: w - m * 2 - 26, h: h - m * 2 };
    V.u = Math.max(V.pg.w / (L * 0.9), V.pg.h / 980);
    V.camX = clampCam(V.camX);
  };
  const Y = (z) => V.pg.y + V.pg.h * (0.5 + 0.4 * z);
  const S_ = (z) => V.u * (0.82 + 0.22 * z);
  const X = (x, z) => V.pg.x + V.pg.w / 2 + (x - V.camX) * S_(z);
  const clampCam = (c) => { const half = V.pg.w / 2 / V.u; return half * 2 >= L ? L / 2 : clamp(c, half, L - half); };
  V.pan = (dx) => { V.camX = clampCam(V.camX - dx / V.u); };
  V.panTo = (x) => { V.camX = clampCam(x); };

  // sketchy primitives
  const J = (i) => wobble(boil, i) * 2.2;
  function line(ctx, x1, y1, x2, y2, i = 0, wd = 1.4) {
    ctx.strokeStyle = INK; ctx.lineWidth = wd; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1 + J(i), y1 + J(i + 1));
    ctx.quadraticCurveTo((x1 + x2) / 2 + J(i + 2) * 1.5, (y1 + y2) / 2 + J(i + 3) * 1.5, x2 + J(i + 4), y2 + J(i + 5));
    ctx.stroke();
  }
  function srect(ctx, x, y, w, h, i = 0, wd) { line(ctx, x - 3, y, x + w + 3, y, i, wd); line(ctx, x + w, y - 3, x + w, y + h + 3, i + 7, wd); line(ctx, x + w + 2, y + h, x - 2, y + h, i + 13, wd); line(ctx, x, y + h + 2, x, y - 2, i + 19, wd); }
  function wash(ctx, x, y, w, h, c, a = 0.45, i = 0) {
    ctx.fillStyle = rgb(mix(c, c, 0), a);
    ctx.beginPath();
    const n = 10;
    for (let k = 0; k <= n; k++) ctx.lineTo(x + (w * k) / n + wobble(i, k) * 6, y + wobble(i + 3, k) * 5);
    for (let k = n; k >= 0; k--) ctx.lineTo(x + (w * k) / n + wobble(i + 5, k) * 6, y + h + wobble(i + 9, k) * 5);
    ctx.fill();
  }

  V.render = (ctx, S, t, hour, w, h) => {
    boil = Math.floor(t * 7);
    const day = dayAt(hour), pg = V.pg, pen = makePen(ctx, 'ink', 0, null, boil);
    // desk & page
    ctx.fillStyle = '#6a4a38'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(pg.x + 6, pg.y + 8, pg.w, pg.h);
    ctx.fillStyle = '#fbf6ea'; ctx.fillRect(pg.x, pg.y, pg.w, pg.h);
    ctx.strokeStyle = 'rgba(120,150,200,.18)'; ctx.lineWidth = 1;
    for (let y = pg.y + 40; y < pg.y + pg.h; y += 28) { ctx.beginPath(); ctx.moveTo(pg.x, y); ctx.lineTo(pg.x + pg.w, y); ctx.stroke(); }
    for (let i = 0; i < Math.floor(pg.h / 34); i++) { const cy = pg.y + 18 + i * 34; ctx.fillStyle = '#3a3a44'; ctx.beginPath(); ctx.arc(pg.x - 6, cy, 5, 0, 7); ctx.fill(); ctx.strokeStyle = '#9a9aa8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(pg.x - 14, cy, 12, -0.9, 0.9); ctx.stroke(); }
    ctx.save(); ctx.beginPath(); ctx.rect(pg.x, pg.y, pg.w, pg.h); ctx.clip();

    // sky wash
    wash(ctx, pg.x - 10, pg.y + 30, pg.w + 20, Y(0) - pg.y - 120, rgb(day.top), 0.22 + day.dark * 0.35, 3);

    // facades across the street
    const k0 = S_(0);
    SHOPS.forEach((s, i) => {
      const x0 = X(s.x0, 0), x1 = X(s.x1, 0), bw = x1 - x0, base = Y(0), hg = (520 + (i % 3) * 80) * k0;
      if (x1 < pg.x - 50 || x0 > pg.x + pg.w + 50) return;
      wash(ctx, x0 + 4, base - hg, bw - 8, hg, WASH[i], 0.32, i * 7);
      srect(ctx, x0 + 4, base - hg, bw - 8, hg, i * 31);
      for (let f = 0; f < 2; f++) for (let c = 0; c < 3; c++) {
        const wx = x0 + 22 + c * (bw - 40) / 3, wy = base - hg + (50 + f * 150) * k0;
        const lit = day.dark > 0.4 && wobble(i * 9 + f, c) > -0.15;
        if (lit) wash(ctx, wx, wy, 40 * k0, 64 * k0, '#f4c04a', 0.6, i + f + c);
        srect(ctx, wx, wy, 40 * k0, 64 * k0, i * 50 + f * 9 + c * 3, 1.1);
      }
      const sy = base - 210 * k0;
      if (shopOpen(s, hour)) wash(ctx, x0 + 18, sy + 50 * k0, bw * 0.6, 150 * k0, s.glow, 0.55, i + 40);
      srect(ctx, x0 + 18, sy + 50 * k0, bw * 0.6, 150 * k0, i * 70, 1.2);
      srect(ctx, x0 + bw * 0.75, sy + 60 * k0, bw * 0.14, 150 * k0, i * 80, 1.2);
      // awning: hatched
      ctx.save(); ctx.beginPath(); ctx.rect(x0 + 10, sy + 10 * k0, bw * 0.68, 34 * k0); ctx.clip();
      for (let q = -40; q < bw; q += 9) line(ctx, x0 + q, sy + 44 * k0, x0 + q + 30, sy + 10 * k0, q, 0.9);
      ctx.restore();
      wash(ctx, x0 + 10, sy + 10 * k0, bw * 0.68, 34 * k0, s.awn, 0.35, i + 60);
      ctx.fillStyle = INK; ctx.font = `700 ${Math.max(12, 30 * k0)}px Caveat, cursive`; ctx.fillText(s.name, x0 + 16, sy + 2);
    });

    // street lines
    const left = pg.x - 20, right = pg.x + pg.w + 20;
    line(ctx, left, Y(0), right, Y(0), 900); line(ctx, left, Y(0.25), right, Y(0.25), 910, 1.8);
    wash(ctx, left, Y(0.26), right - left, Y(0.74) - Y(0.26), '#9aa0b0', 0.22 + (S.weather === 'rain' ? 0.15 : 0), 77);
    line(ctx, left, Y(0.75), right, Y(0.75), 920, 1.8);
    for (let x = Math.floor((V.camX - 1500) / 220) * 220; x < V.camX + 1500; x += 220) line(ctx, X(x, 0.5), Y(0.5), X(x + 100, 0.5), Y(0.5), x, 1.2);
    for (let k = 0; k < 7; k++) { const z = 0.28 + k * 0.065; line(ctx, X(FIX.crosswalk - 60, z), Y(z), X(FIX.crosswalk + 60, z), Y(z), 500 + k * 11, 2.4); }
    if (S.snow > 0) wash(ctx, left, Y(0), right - left, Y(1) - Y(0), '#ffffff', 0.5 * S.snow, 88);

    // depth-sorted contents
    const items = [];
    for (const p of S.peds) items.push({ z: p.z, f: () => ped(p) });
    for (const c of S.cars) items.push({ z: c.z, f: () => car(c) });
    for (const b of S.birds) items.push({ z: b.z, f: () => drawBird(pen, b, X(b.x, b.z), Y(b.z), S_(b.z) * 0.9, t) });
    FIX.lamps.forEach((lx, i) => { const z = i % 2 ? 0.82 : 0.22; items.push({ z, f: () => { const x = X(lx, z), y = Y(z), k = S_(z); line(ctx, x, y, x, y - 330 * k, lx, 1.8); line(ctx, x, y - 330 * k, x + 40 * k, y - 330 * k, lx + 5); if (lampsOn(hour)) wash(ctx, x + 10 * k, y - 340 * k, 50 * k, 20 * k, '#f4c04a', 0.7, lx); } }); });
    FIX.trees.forEach((tx, i) => { if (i % 2) return; items.push({ z: 0.2, f: () => { const x = X(tx, 0.2), y = Y(0.2), k = S_(0.2); line(ctx, x, y, x + 3, y - 200 * k, tx, 2.2); wash(ctx, x - 80 * k, y - 330 * k, 160 * k, 150 * k, S.snow > 0.3 ? '#ffffff' : '#8ac07a', 0.5, tx); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); for (let a = 0; a < PI * 2 * 3; a += 0.35) { const rr = 70 * k + wobble(boil + tx, a * 3) * 14 * k; ctx.lineTo(x + cos(a) * rr, y - 255 * k + sin(a) * rr * 0.8); } ctx.stroke(); } }); });
    items.push({ z: FIX.bench.z, f: () => { const x = X(FIX.bench.x, FIX.bench.z), y = Y(FIX.bench.z), k = S_(FIX.bench.z); srect(ctx, x - 70 * k, y - 36 * k, 140 * k, 6 * k, 300); srect(ctx, x - 70 * k, y - 64 * k, 140 * k, 6 * k, 310); line(ctx, x - 60 * k, y - 30 * k, x - 60 * k, y, 320); line(ctx, x + 60 * k, y - 30 * k, x + 60 * k, y, 330); } });
    items.push({ z: 0.9, f: () => { const x = X(FIX.busStop.x, 0.9), y = Y(0.9), k = S_(0.9); wash(ctx, x - 90 * k, y - 210 * k, 180 * k, 200 * k, '#8ab4d8', 0.25, 5); srect(ctx, x - 90 * k, y - 210 * k, 180 * k, 210 * k, 600); ctx.fillStyle = INK; ctx.font = `700 ${Math.max(12, 26 * k)}px Caveat`; ctx.fillText('bus 14', x - 30 * k, y - 220 * k); } });
    items.sort((a, b) => a.z - b.z).forEach((it) => it.f());

    function ped(p) {
      const x = X(p.x, p.z), y = Y(p.z), k = S_(p.z);
      if (x < pg.x - 80 || x > pg.x + pg.w + 80) return;
      if (V.selected === p) { ctx.strokeStyle = '#c8402a'; ctx.lineWidth = 2; ctx.beginPath(); for (let a = 0; a < PI * 2.2; a += 0.2) ctx.lineTo(x + cos(a) * (48 + wobble(boil, a) * 6) * k, y - 55 * k + sin(a) * (72 + wobble(boil + 1, a) * 6) * k); ctx.stroke(); }
      if (p.stationary === 'sal') { ctx.save(); ctx.translate(x + 60 * k, y); ctx.scale(k, k); srect(ctx, -30, -44, 64, 36, 700); line(ctx, -40, -80, 40, -80, 710); wash(ctx, -40, -94, 80, 14, '#f4c04a', 0.6, 9); ctx.restore(); }
      drawWalker(pen, p, x, y, k, t);
      if (p.balloon) { wash(ctx, X(p.balloon.x, p.z) - 10 * k, y - (100 + p.balloon.y * 3) * k, 22 * k, 26 * k, '#e8403a', 0.7, 3); }
      if (p.oranges) for (const o of p.oranges) wash(ctx, X(o.x, o.z) - 4 * k, Y(o.z) - 8 * k, 8 * k, 8 * k, '#f08a30', 0.9, o.x);
      if (p.hat && p.act === 'chase') srect(ctx, X(p.hat.x, p.z) - 10 * k, y - p.hat.y * 3 * k - 12 * k, 20 * k, 8 * k, 44);
    }
    function car(c) {
      const x = X(c.x, c.z), y = Y(c.z), k = S_(c.z), l = c.len * k, hh = (c.bus ? 110 : 60) * k;
      if (x + l < pg.x || x - l > pg.x + pg.w) return;
      wash(ctx, x - l / 2, y - hh, l, hh, c.color, 0.4, c.len + Math.round(c.x / 300));
      srect(ctx, x - l / 2, y - hh, l, hh * (c.bus ? 1 : 0.55), Math.round(c.x / 50));
      if (!c.bus) { line(ctx, x - l * 0.3, y - hh * 0.55, x - l * 0.18, y - hh, 1); line(ctx, x - l * 0.18, y - hh, x + l * 0.25, y - hh, 2); line(ctx, x + l * 0.25, y - hh, x + l * 0.36, y - hh * 0.55, 3); }
      for (const wx of [-l / 2 + 26 * k, l / 2 - 26 * k]) { ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x + wx + J(wx), y, 13 * k, 0, 7); ctx.stroke(); }
    }

    // weather in pencil
    if (S.weather === 'rain') for (let i = 0; i < 90; i++) { const rx = pg.x + ((wobble(i, 1) + 0.5) * pg.w - t * 30 + 4000) % pg.w, ry = pg.y + ((wobble(i, 2) + 0.5 + t * 0.6) % 1) * pg.h; line(ctx, rx, ry, rx - 4, ry + 14, i, 0.8); }
    if (S.weather === 'snow') { ctx.strokeStyle = INK; ctx.lineWidth = 1; for (let i = 0; i < 90; i++) { const sx = pg.x + ((wobble(i, 3) + 0.5) * pg.w + sin(t + i) * 12), sy = pg.y + ((wobble(i, 4) + 0.5 + t * 0.05) % 1) * pg.h; ctx.beginPath(); ctx.arc(sx, sy, 3, 0, 7); ctx.stroke(); } }
    // night: an indigo wash over the page, lamps left bright
    if (day.dark > 0.15) {
      ctx.fillStyle = `rgba(40,50,100,${day.dark * 0.38})`; ctx.fillRect(pg.x, pg.y, pg.w, pg.h);
      if (lampsOn(hour)) FIX.lamps.forEach((lx, i) => { const z = i % 2 ? 0.82 : 0.22; const x = X(lx + 35, z), y = Y(z) - 140 * S_(z); const g = ctx.createRadialGradient(x, y, 0, x, y, 190 * S_(z)); g.addColorStop(0, `rgba(255,220,140,${0.35 * day.dark})`); g.addColorStop(1, 'rgba(255,220,140,0)'); ctx.fillStyle = g; ctx.fillRect(x - 200, y - 200, 400, 400); });
    }
    // handwritten page header
    ctx.fillStyle = INK; ctx.font = `700 ${Math.max(18, pg.h * 0.035)}px Caveat, cursive`;
    ctx.fillText('people from my window', pg.x + 18, pg.y + pg.h - 18);
    ctx.restore();
  };

  /** Draw a small portrait card of a passer-by and add it to the sketchbook strip. */
  V.sketch = (p, strip) => {
    const c = document.createElement('canvas'), W = 96, H = 120, dpr = 2;
    c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px'; c.style.height = H + 'px';
    c.style.setProperty('--rot', `${(Math.random() - 0.5) * 8}deg`);
    const x = c.getContext('2d'); x.scale(dpr, dpr);
    x.fillStyle = '#fbf6ea'; x.fillRect(0, 0, W, H);
    const pen = makePen(x, 'ink', 0, null, 3);
    const q = { ...p, moving: false, phase: 0, dir: 1 };
    drawWalker(pen, q, W / 2 - (p.hold === 'leash' ? 14 : 0), H - 26, p.kid ? 0.9 : 0.72, 0);
    x.fillStyle = INK; x.font = '700 14px Caveat, cursive'; x.textAlign = 'center';
    x.fillText(p.nickname.length > 18 ? p.nickname.slice(0, 17) + '…' : p.nickname, W / 2, H - 8);
    strip.prepend(c); V.pages++;
  };

  V.pick = (S, sx, sy) => {
    let best = null;
    for (const p of S.peds) { const x = X(p.x, p.z), y = Y(p.z), k = S_(p.z); if (Math.abs(sx - x) < 34 * k + 8 && sy < y + 10 && sy > y - 120 * k && (!best || p.z > best.z)) best = p; }
    return best;
  };
  V.anchor = (p) => ({ x: X(p.x, p.z), y: Y(p.z) - (p.umbrella ? 150 : 130) * S_(p.z) * (p.kid ? 0.7 : 1) });
  return V;
}
