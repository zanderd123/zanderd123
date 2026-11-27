// Prototype A: Window Seat. First person, inside your apartment, looking down
// through the window at the street. Soft painterly light, perspective depth.
import { rng, rgb, mix, clamp, dayAt } from '../core.js';
import { L, Z, FIX, SHOPS, shopOpen, lampsOn } from '../sim.js';
import { makePen, drawWalker, drawCart, drawBird, drawCarSide } from '../figures.js';

const WALLS = ['#b86a5a', '#d8c8a8', '#7a8a9a', '#c89a6a', '#8a6a7a'];
const sin = Math.sin;

export function createWindowView() {
  const V = { id: 'window', camX: 1200, O: null, P: 1, follow: null };
  const r0 = rng(5);
  const upper = SHOPS.map(() => Array.from({ length: 12 }, () => r0()));

  V.layout = (w, h) => {
    const m = Math.max(14, Math.min(w, h) * 0.045);
    const sill = Math.max(70, h * 0.13);
    V.O = { x: m, y: m + 8, w: w - m * 2, h: h - m - 8 - sill };
    V.sill = sill; V.m = m;
    V.P = Math.max(V.O.w / (L * 0.86), (V.O.h / 760) * 0.72);
    V.camX = clampCam(V.camX);
  };
  const sc = (z) => V.P * (0.62 + 0.55 * z);
  const Y = (z) => V.O.y + V.O.h * (0.42 + 0.5 * z);
  const X = (x, z) => V.O.x + V.O.w / 2 + (x - V.camX) * sc(z);
  const clampCam = (cx) => { const half = V.O.w / 2 / sc(0.5); return half * 2 >= L ? L / 2 : clamp(cx, half, L - half); };
  V.pan = (dx) => { V.follow = null; V.camX = clampCam(V.camX - dx / sc(0.6)); };
  V.panTo = (x) => { V.camX = clampCam(x); };

  V.render = (ctx, S, t, hour, w, h) => {
    if (V.follow) { if (S.peds.includes(V.follow)) V.camX = clampCam(V.camX + (V.follow.x - V.camX) * 0.05); else V.follow = null; }
    const O = V.O, day = dayAt(hour), night = day.dark > 0.4, lamps = lampsOn(hour);
    const pen = makePen(ctx, 'paint', 0);
    ctx.save();
    ctx.beginPath(); ctx.rect(O.x, O.y, O.w, O.h); ctx.clip();

    // sky
    const g = ctx.createLinearGradient(0, O.y, 0, Y(0));
    g.addColorStop(0, rgb(day.top)); g.addColorStop(1, rgb(day.bottom));
    ctx.fillStyle = g; ctx.fillRect(O.x, O.y, O.w, Y(0) - O.y);

    // buildings across the street
    const k0 = sc(0);
    SHOPS.forEach((s, i) => {
      const x0 = X(s.x0, 0), x1 = X(s.x1, 0), bw = x1 - x0, base = Y(0);
      const hgt = (560 + (i % 3) * 70) * k0;
      ctx.fillStyle = WALLS[i]; ctx.fillRect(x0, base - hgt, bw + 1, hgt);
      ctx.fillStyle = rgb(mix(WALLS[i], '#000', 0.25)); ctx.fillRect(x0, base - hgt, bw + 1, 10 * k0 + 6); // cornice
      if (i === 3) { ctx.fillStyle = '#5a4030'; ctx.fillRect(x0 + bw * 0.6, base - hgt - 90 * k0, 60 * k0, 70 * k0); ctx.fillRect(x0 + bw * 0.6 + 6, base - hgt - 20 * k0, 4, 20 * k0); }
      // upper windows
      const cols = Math.max(2, Math.round(bw / (110 * k0)));
      for (let f = 0; f < 2; f++) for (let c = 0; c < cols; c++) {
        const wx = x0 + (c + 0.5) * (bw / cols) - 22 * k0, wy = base - hgt + (60 + f * 160) * k0;
        const seed = upper[i][(f * cols + c) % 12];
        const lit = night && sin(seed * 50 + hour * 0.7) > -0.1;
        ctx.fillStyle = lit ? (seed > 0.8 ? '#9ab8ff' : '#ffcf8a') : rgb(mix(day.top, '#000', 0.35));
        ctx.fillRect(wx, wy, 44 * k0, 70 * k0);
        if (lit && seed > 0.55) { ctx.fillStyle = 'rgba(40,25,30,.6)'; ctx.beginPath(); ctx.arc(wx + 22 * k0 + sin(t * 0.3 + seed * 9) * 10 * k0, wy + 40 * k0, 8 * k0, 0, 7); ctx.fill(); ctx.fillRect(wx + 12 * k0 + sin(t * 0.3 + seed * 9) * 10 * k0, wy + 48 * k0, 20 * k0, 22 * k0); }
        ctx.fillStyle = rgb(mix(WALLS[i], '#fff', 0.3)); ctx.fillRect(wx - 3, wy + 70 * k0, 44 * k0 + 6, 4);
      }
      // storefront
      const open = shopOpen(s, hour), sy = base - 230 * k0;
      ctx.fillStyle = open ? rgb(mix(s.glow, '#3a2a30', night ? 0.15 : 0.55)) : '#1e1c26';
      ctx.fillRect(x0 + bw * 0.08, sy + 60 * k0, bw * 0.62, 170 * k0);
      ctx.fillStyle = '#2a2024'; ctx.fillRect(x0 + bw * 0.76, sy + 70 * k0, bw * 0.14, 160 * k0);
      ctx.fillStyle = '#f4ead8'; ctx.fillRect(x0 + bw * 0.06, sy - 6 * k0, bw * 0.88, 40 * k0);
      ctx.fillStyle = s.awn; ctx.font = `600 ${Math.max(9, 26 * k0)}px Fraunces, Georgia, serif`; ctx.textAlign = 'center';
      ctx.fillText(s.name, x0 + bw / 2, sy + 24 * k0); ctx.textAlign = 'start';
      for (let j = 0; j < 8; j++) { // striped awning
        ctx.fillStyle = j % 2 ? '#f4ead8' : s.awn;
        const ax = x0 + bw * 0.06 + (j * bw * 0.66) / 8;
        ctx.beginPath(); ctx.moveTo(ax, sy + 40 * k0); ctx.lineTo(ax + bw * 0.66 / 8, sy + 40 * k0); ctx.lineTo(ax + bw * 0.66 / 8 + 4 * k0, sy + 80 * k0); ctx.lineTo(ax + 4 * k0, sy + 80 * k0); ctx.fill();
      }
    });

    // ground: far walk, road, near walk
    band(ctx, O, Y(0), Y(0.24), '#8a8480'); band(ctx, O, Y(0.24), Y(0.26), '#bab2a8');
    band(ctx, O, Y(0.26), Y(0.74), '#3a3a42'); band(ctx, O, Y(0.74), Y(0.76), '#bab2a8'); band(ctx, O, Y(0.76), O.y + O.h, '#9a948e');
    ctx.fillStyle = 'rgba(0,0,0,.12)';
    for (let x = Math.floor((V.camX - 1400) / 120) * 120; x < V.camX + 1400; x += 120) { ctx.fillRect(X(x, 0.1), Y(0), 1.5, Y(0.24) - Y(0)); ctx.fillRect(X(x, 0.9), Y(0.76), 2, O.y + O.h - Y(0.76)); }
    ctx.fillStyle = 'rgba(240,220,140,.75)';
    for (let x = Math.floor((V.camX - 1400) / 200) * 200; x < V.camX + 1400; x += 200) quad(ctx, X(x, 0.49), X(x + 100, 0.49), X(x + 100, 0.51), X(x, 0.51), Y(0.49), Y(0.51));
    ctx.fillStyle = 'rgba(235,235,230,.8)';
    for (let i = 0; i < 9; i++) { const z0 = 0.27 + i * 0.052, z1 = z0 + 0.03; quad(ctx, X(FIX.crosswalk - 60, z0), X(FIX.crosswalk + 60, z0), X(FIX.crosswalk + 60, z1), X(FIX.crosswalk - 60, z1), Y(z0), Y(z1)); }
    if (S.weather === 'rain') { // puddles with reflected light
      const pr = rng(9);
      for (let i = 0; i < 14; i++) { const px = pr() * L, pz = 0.28 + pr() * 0.45; ctx.fillStyle = night ? 'rgba(255,200,130,.18)' : 'rgba(200,220,240,.22)'; ctx.beginPath(); ctx.ellipse(X(px, pz), Y(pz), 70 * sc(pz), 9 * sc(pz), 0, 0, 7); ctx.fill(); }
    }
    if (S.snow > 0) { ctx.fillStyle = `rgba(245,248,255,${0.75 * S.snow})`; ctx.fillRect(O.x, Y(0), O.w, Y(0.25) - Y(0)); ctx.fillRect(O.x, Y(0.75), O.w, O.y + O.h - Y(0.75)); ctx.fillStyle = `rgba(245,248,255,${0.35 * S.snow})`; ctx.fillRect(O.x, Y(0.25), O.w, Y(0.75) - Y(0.25)); }

    // everything with depth, back to front
    const items = [];
    for (const p of S.peds) items.push({ z: p.z, f: () => drawPed(p) });
    for (const c of S.cars) items.push({ z: c.z, f: () => drawCarSide(pen, c, X(c.x, c.z), Y(c.z) + 6 * sc(c.z), sc(c.z), night) });
    for (const b of S.birds) items.push({ z: b.z, f: () => drawBird(pen, b, X(b.x, b.z), Y(b.z), sc(b.z) * 0.9, t) });
    FIX.lamps.forEach((lx, i) => { const z = i % 2 ? 0.8 : 0.23; items.push({ z, f: () => lamp(ctx, X(lx, z), Y(z), sc(z), lamps) }); });
    FIX.trees.forEach((tx, i) => { if (i % 2 === 0) items.push({ z: 0.2, f: () => tree(ctx, X(tx, 0.2), Y(0.2), sc(0.2), t, S.snow, hour) }); });
    items.push({ z: FIX.bench.z, f: () => bench(ctx, X(FIX.bench.x, FIX.bench.z), Y(FIX.bench.z), sc(FIX.bench.z)) });
    items.push({ z: FIX.cart.z - 0.001, f: () => { ctx.save(); ctx.translate(X(FIX.cart.x + 60, FIX.cart.z), Y(FIX.cart.z)); ctx.scale(sc(FIX.cart.z), sc(FIX.cart.z)); drawCart(pen, null, t); ctx.restore(); } });
    items.push({ z: FIX.hydrant.z, f: () => { const x = X(FIX.hydrant.x + 30, FIX.hydrant.z), y = Y(FIX.hydrant.z), k = sc(FIX.hydrant.z); ctx.fillStyle = '#c8302a'; ctx.fillRect(x - 6 * k, y - 34 * k, 12 * k, 34 * k); ctx.beginPath(); ctx.arc(x, y - 34 * k, 7 * k, 0, 7); ctx.fill(); } });
    items.push({ z: 0.9, f: () => busStop(ctx, X(FIX.busStop.x, 0.9), Y(0.9), sc(0.9)) });
    items.sort((a, b) => a.z - b.z).forEach((it) => it.f());

    function drawPed(p) {
      const x = X(p.x, p.z), y = Y(p.z), k = sc(p.z);
      if (x < O.x - 80 || x > O.x + O.w + 80) return;
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x, y, 22 * k, 5 * k, 0, 0, 7); ctx.fill();
      if (V.selected === p) { ctx.strokeStyle = 'rgba(255,230,160,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, 30 * k, 8 * k, 0, 0, 7); ctx.stroke(); }
      drawWalker(pen, p, x, y, k, t);
      if (p.hat && p.act === 'chase') { ctx.fillStyle = '#3a2a28'; const hx = X(p.hat.x, p.z), hy = y - p.hat.y * k * 3 - 8 * k; ctx.fillRect(hx - 11 * k, hy, 22 * k, 3 * k); ctx.fillRect(hx - 6 * k, hy - 7 * k, 13 * k, 8 * k); }
      if (p.balloon) { ctx.fillStyle = '#e8403a'; ctx.beginPath(); ctx.ellipse(X(p.balloon.x, p.z), y - (90 + p.balloon.y * 3) * k, 11 * k, 13 * k, 0, 0, 7); ctx.fill(); }
      if (p.oranges) for (const o of p.oranges) { ctx.fillStyle = '#f08a30'; ctx.beginPath(); ctx.arc(X(o.x, o.z), Y(o.z) - 4 * k, 4 * k, 0, 7); ctx.fill(); }
    }

    // lighting: tint + darkness, then light sources glow through
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = rgb(day.tint); ctx.fillRect(O.x, O.y, O.w, O.h);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(6,8,26,${day.dark * 0.55})`; ctx.fillRect(O.x, O.y, O.w, O.h);
    if (day.dark > 0.2) {
      ctx.globalCompositeOperation = 'lighter';
      const a = day.dark;
      SHOPS.forEach((s) => { if (!shopOpen(s, hour)) return; const cx = X((s.x0 + s.x1) / 2 - 60, 0.05); glow(ctx, cx, Y(0.02), 200 * sc(0), s.glow, 0.32 * a); glow(ctx, cx, Y(0.16), 160 * sc(0.15), s.glow, 0.16 * a); });
      if (lamps) FIX.lamps.forEach((lx, i) => { const z = i % 2 ? 0.8 : 0.23; glow(ctx, X(lx + 40, z), Y(z) - 330 * sc(z), 70 * sc(z), '#ffd8a0', 0.5 * a); glow(ctx, X(lx + 40, z), Y(z), 230 * sc(z) * 0.6, '#ffc880', 0.25 * a); });
      for (const c of S.cars) { const z = c.z, hx = X(c.x + c.dir * c.len / 2, z); glow(ctx, hx + c.dir * 60 * sc(z), Y(z), 130 * sc(z), '#fff0c8', 0.35 * a); }
      ctx.globalCompositeOperation = 'source-over';
    }

    // weather
    if (S.weather === 'rain') { ctx.strokeStyle = 'rgba(200,215,240,.35)'; ctx.lineWidth = 1; ctx.beginPath(); const rr = rng(4); for (let i = 0; i < 180; i++) { const x = O.x + ((rr() * O.w - t * 30) % O.w + O.w) % O.w, y = O.y + ((rr() + t * (0.9 + rr() * 0.4)) % 1) * O.h; ctx.moveTo(x, y); ctx.lineTo(x - 2, y + 16); } ctx.stroke(); }
    if (S.weather === 'snow') { ctx.fillStyle = 'rgba(255,255,255,.85)'; const rr = rng(6); for (let i = 0; i < 160; i++) { const sz = 1 + rr() * 2.5, x = O.x + ((rr() * O.w + sin(t * 0.8 + i) * 20) % O.w + O.w) % O.w, y = O.y + ((rr() + t * 0.06 * (0.5 + sz / 3)) % 1) * O.h; ctx.beginPath(); ctx.arc(x, y, sz, 0, 7); ctx.fill(); } }
    // glass reflection
    const gl = ctx.createLinearGradient(O.x, O.y, O.x + O.w, O.y + O.h);
    gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.45, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, `rgba(255,255,255,${night ? 0.05 : 0.08})`); gl.addColorStop(0.6, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(O.x, O.y, O.w, O.h);
    if (S.weather === 'rain') { const rr = rng(12); ctx.fillStyle = 'rgba(220,230,255,.45)'; for (let i = 0; i < 70; i++) { const dx = rr() * O.w, sp = rr(); const dy = sp > 0.85 ? ((rr() + t * 0.12) % 1) * O.h : rr() * O.h; ctx.beginPath(); ctx.arc(O.x + dx, O.y + dy, 1 + rr() * 2.2, 0, 7); ctx.fill(); } }
    if (S.weather === 'snow') { for (const [cx, cy] of [[O.x, O.y], [O.x + O.w, O.y], [O.x, O.y + O.h], [O.x + O.w, O.y + O.h]]) { const fr = ctx.createRadialGradient(cx, cy, 0, cx, cy, O.h * 0.35); fr.addColorStop(0, 'rgba(240,248,255,.55)'); fr.addColorStop(1, 'rgba(240,248,255,0)'); ctx.fillStyle = fr; ctx.fillRect(O.x, O.y, O.w, O.h); } }
    ctx.restore();

    drawInterior(ctx, S, t, hour, w, h, day);
  };

  function drawInterior(ctx, S, t, hour, w, h, day) {
    const O = V.O, night = day.dark > 0.4;
    const wall = night ? '#6a4038' : '#8a6a5a';
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.rect(O.x, O.y, O.w, O.h); ctx.fillStyle = wall; ctx.fill('evenodd');
    // lamp glow inside the room, bottom left
    const lg = ctx.createRadialGradient(0, h, 10, 0, h, Math.max(w, h) * 0.9);
    lg.addColorStop(0, night ? 'rgba(255,190,110,.55)' : 'rgba(255,220,180,.15)'); lg.addColorStop(1, 'rgba(40,20,20,.35)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.rect(O.x, O.y, O.w, O.h); ctx.fill('evenodd');
    // frame & mullions
    const f = Math.max(8, V.m * 0.45), wood = night ? '#e8d6bc' : '#f2e6d2';
    ctx.fillStyle = wood;
    ctx.fillRect(O.x - f, O.y - f, O.w + f * 2, f); ctx.fillRect(O.x - f, O.y, f, O.h); ctx.fillRect(O.x + O.w, O.y, f, O.h);
    ctx.fillRect(O.x, O.y + O.h * 0.09, O.w, f * 0.9);
    ctx.fillRect(O.x + O.w / 2 - f * 0.4, O.y, f * 0.8, O.h * 0.09);
    // sill
    const sy = O.y + O.h;
    ctx.fillStyle = rgb(mix(wood, '#000', 0.12)); ctx.fillRect(O.x - f * 2, sy, O.w + f * 4, V.sill * 0.42);
    ctx.fillStyle = rgb(mix(wood, '#000', 0.3)); ctx.fillRect(O.x - f * 2, sy + V.sill * 0.42, O.w + f * 4, 5);
    const k = V.sill / 120, top = sy + V.sill * 0.1;
    // plant
    const px = O.x + 60 * k;
    ctx.fillStyle = '#b8603a'; ctx.beginPath(); ctx.moveTo(px - 22 * k, top); ctx.lineTo(px + 22 * k, top); ctx.lineTo(px + 17 * k, top + 34 * k); ctx.lineTo(px - 17 * k, top + 34 * k); ctx.fill();
    ctx.fillStyle = night ? '#2a4a30' : '#3a7a4a';
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.ellipse(px + sin(i * 1.9) * 22 * k, top - 20 * k - i * 9 * k, 7 * k, 20 * k, sin(i * 1.3 + t * 0.5) * 0.5 + (i - 3) * 0.2, 0, 7); ctx.fill(); }
    // mug + steam
    const mx = O.x + O.w * 0.62;
    ctx.fillStyle = '#e8e0d0'; ctx.fillRect(mx, top + 6 * k, 22 * k, 26 * k);
    ctx.strokeStyle = '#e8e0d0'; ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.arc(mx + 24 * k, top + 18 * k, 7 * k, -1.2, 1.2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { const q = (t * 0.4 + i / 3) % 1; ctx.globalAlpha = sin(q * Math.PI); ctx.beginPath(); ctx.moveTo(mx + 6 * k + i * 5 * k, top - q * 40 * k); ctx.quadraticCurveTo(mx + 12 * k + sin(t + i) * 8 * k, top - q * 40 * k - 10 * k, mx + 6 * k + i * 5 * k, top - q * 40 * k - 20 * k); ctx.stroke(); }
    ctx.globalAlpha = 1;
    // sleeping cat
    const cx = O.x + O.w - 90 * k, cy = top + 30 * k, br = 1 + sin(t * 1.8) * 0.03;
    ctx.fillStyle = '#2e2830';
    ctx.beginPath(); ctx.ellipse(cx, cy - 12 * k, 40 * k * br, 20 * k * br, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 30 * k, cy - 18 * k, 14 * k, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 20 * k, cy - 28 * k); ctx.lineTo(cx + 24 * k, cy - 44 * k); ctx.lineTo(cx + 31 * k, cy - 30 * k); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 33 * k, cy - 30 * k); ctx.lineTo(cx + 42 * k, cy - 42 * k); ctx.lineTo(cx + 43 * k, cy - 24 * k); ctx.fill();
    ctx.strokeStyle = '#2e2830'; ctx.lineWidth = 7 * k; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 36 * k, cy - 6 * k); ctx.quadraticCurveTo(cx - 60 * k, cy + sin(t * 1.3) * 6 * k, cx - 50 * k, cy - 22 * k + sin(t * 1.3) * 8 * k); ctx.stroke();
    // curtain
    ctx.fillStyle = night ? '#7a3a34' : '#a85a4a';
    const cw = Math.min(70, w * 0.08);
    ctx.beginPath(); ctx.moveTo(w - cw * 1.4, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h); ctx.quadraticCurveTo(w - cw * 0.6 + sin(t * 0.5) * 4, h * 0.6, w - cw - sin(t * 0.4) * 3, 0); ctx.fill();
    // fairy lights at night
    if (day.dark > 0.3) {
      for (let i = 0; i <= 14; i++) {
        const fx = O.x + (O.w * i) / 14, fy = O.y + 10 + sin((i / 14) * Math.PI) * 26;
        const on = 0.6 + 0.4 * sin(t * 2 + i * 1.7);
        const gg = ctx.createRadialGradient(fx, fy, 0, fx, fy, 14); gg.addColorStop(0, `rgba(255,210,130,${0.9 * on})`); gg.addColorStop(1, 'rgba(255,210,130,0)');
        ctx.fillStyle = gg; ctx.fillRect(fx - 14, fy - 14, 28, 28);
      }
    }
    // snow piles on the outside of the frame
    if (S.snow > 0.1) { ctx.fillStyle = 'rgba(250,252,255,.9)'; ctx.beginPath(); ctx.ellipse(O.x + O.w / 2, sy, O.w / 2, 8 * S.snow, 0, Math.PI, 0); ctx.fill(); }
    ctx.restore();
  }

  V.pick = (S, sx, sy) => {
    let best = null;
    for (const p of S.peds) {
      const x = X(p.x, p.z), y = Y(p.z), k = sc(p.z);
      if (Math.abs(sx - x) < 34 * k + 10 && sy < y + 10 && sy > y - 120 * k - 10 && (!best || p.z > best.z)) best = p;
    }
    return best;
  };
  V.anchor = (p) => ({ x: X(p.x, p.z), y: Y(p.z) - (p.umbrella ? 150 : 125) * sc(p.z) * (p.kid ? 0.7 : 1) });
  return V;
}

function band(ctx, O, y0, y1, c) { ctx.fillStyle = c; ctx.fillRect(O.x, y0, O.w, y1 - y0 + 1); }
function quad(ctx, x0, x1, x2, x3, y0, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(x2, y1); ctx.lineTo(x3, y1); ctx.fill(); }
function glow(ctx, x, y, r, c, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgb(mix(c, c, 0), a)); g.addColorStop(1, rgb(mix(c, c, 0), 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
function lamp(ctx, x, y, s, on) {
  const k = s;
  ctx.fillStyle = '#26262e'; ctx.fillRect(x - 3 * k, y - 330 * k, 6 * k, 330 * k); ctx.fillRect(x - 3 * k, y - 332 * k, 46 * k, 5 * k);
  ctx.fillStyle = on ? '#fff0c0' : '#8a8a90'; ctx.fillRect(x + 30 * k, y - 330 * k, 20 * k, 8 * k);
}
function tree(ctx, x, y, s, t, snow, hour) {
  const k = s;
  ctx.fillStyle = '#4a3428'; ctx.fillRect(x - 6 * k, y - 220 * k, 12 * k, 220 * k);
  const leaf = snow > 0.3 ? '#dfe6ee' : hour > 19.5 || hour < 7 ? '#1e3a2a' : '#3f7a44';
  for (let i = 0; i < 7; i++) { ctx.fillStyle = rgb(mix(leaf, i % 2 ? '#000' : '#fff', 0.08)); ctx.beginPath(); ctx.arc(x + sin(i * 2.3) * 60 * k + sin(t * 0.6 + i) * 2, y - 260 * k - Math.cos(i * 1.7) * 40 * k, 52 * k, 0, 7); ctx.fill(); }
}
function bench(ctx, x, y, s) {
  const k = s;
  ctx.fillStyle = '#5a3a2a'; ctx.fillRect(x - 70 * k, y - 34 * k, 140 * k, 7 * k); ctx.fillRect(x - 70 * k, y - 62 * k, 140 * k, 6 * k);
  ctx.fillStyle = '#2a2a2a'; ctx.fillRect(x - 62 * k, y - 34 * k, 5 * k, 34 * k); ctx.fillRect(x + 57 * k, y - 34 * k, 5 * k, 34 * k);
}
function busStop(ctx, x, y, s) {
  const k = s;
  ctx.fillStyle = 'rgba(190,220,240,.25)'; ctx.fillRect(x - 90 * k, y - 210 * k, 180 * k, 200 * k);
  ctx.fillStyle = '#2a3a4a'; ctx.fillRect(x - 96 * k, y - 216 * k, 192 * k, 10 * k); ctx.fillRect(x - 92 * k, y - 216 * k, 5 * k, 216 * k); ctx.fillRect(x + 88 * k, y - 216 * k, 5 * k, 216 * k);
  ctx.fillStyle = '#2a7ac0'; ctx.fillRect(x + 100 * k, y - 260 * k, 34 * k, 34 * k); ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.max(8, 20 * k)}px sans-serif`; ctx.fillText('14', x + 104 * k, y - 236 * k);
  ctx.fillStyle = '#2a2a2a'; ctx.fillRect(x + 115 * k, y - 226 * k, 4 * k, 226 * k);
}
