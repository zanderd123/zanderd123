// Tiny Town renderer: the block as an isometric miniature seen from a high
// balcony, with toy colours. Tilt-shift is applied afterwards in post.js.
import { rng, rgb, mix, clamp, dayAt } from './core.js';
import { L, FIX, SHOPS, shopOpen, lampsOn } from './sim.js';
import { makePen, drawWalker, drawBird } from './figures.js';

const D = 800, C30 = Math.cos(Math.PI / 6);
const TOY = ['#ff9a8a', '#8ad0e8', '#ffd36a', '#b89aff', '#8ee0a8'];
const { sin, cos } = Math;

export function createTown() {
  const V = { id: 'iso', camX: 1250, camY: 470, s: 1, base: 1, zoom: 1, follow: null, sparkle: () => false };
  const r0 = rng(31);
  const heights = SHOPS.map((_, i) => 380 + ((i * 7) % 3) * 140);
  const winSeeds = SHOPS.map(() => Array.from({ length: 30 }, () => r0()));

  V.layout = (w, h) => { V.w = w; V.h = h; V.base = Math.min(w / 2100, h / 1500) * (w < 600 ? 1.7 : 1); V.s = V.base * V.zoom; };
  V.zoomBy = (f) => { V.zoom = clamp(V.zoom * f, 0.7, 2.6); V.s = V.base * V.zoom; };
  const P = (x, y, z = 0) => ({ x: V.w / 2 + ((x - V.camX) - (y - V.camY)) * C30 * V.s, y: V.h * 0.5 + ((x - V.camX) + (y - V.camY)) * 0.5 * V.s - z * V.s });
  V.pan = (dx, dy) => {
    V.follow = null;
    const a = dx / (C30 * V.s), b = (2 * dy) / V.s;
    V.camX = clamp(V.camX - (a + b) / 2, 200, L - 200); V.camY = clamp(V.camY - (b - a) / 2, 0, 1300);
  };
  V.panTo = (x) => { V.camX = clamp(x, 200, L - 200); };

  const poly = (ctx, pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill(); };
  const flat = (ctx, x0, y0, x1, y1, c, z = 0) => poly(ctx, [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)], c);
  function box(ctx, x0, y0, x1, y1, h, c, light) {
    const base = typeof c === 'string' ? c : rgb(c);
    poly(ctx, [P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, h), P(x1, y0, h)], rgb(mix(base, '#203050', 0.28 + 0.1 * (1 - light)))); // side (+x)
    poly(ctx, [P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, h), P(x0, y1, h)], rgb(mix(base, '#203050', 0.12))); // front (+y)
    poly(ctx, [P(x0, y0, h), P(x1, y0, h), P(x1, y1, h), P(x0, y1, h)], rgb(mix(base, '#fff', 0.18 * light))); // top
  }

  V.render = (ctx, S, t, hour, w, h) => {
    if (V.follow) { if (S.peds.includes(V.follow)) { V.camX += (clamp(V.follow.x, 200, L - 200) - V.camX) * 0.05; V.camY += (clamp(V.follow.z * D, 0, 1300) - V.camY) * 0.04; } else V.follow = null; }
    const day = dayAt(hour), night = day.dark > 0.4, pen = makePen(ctx, 'paint', 0);
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, rgb(day.top)); sky.addColorStop(1, rgb(day.bottom));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    const reach = 1500 / Math.min(1, V.zoom), x0 = V.camX - reach, x1 = V.camX + reach;
    // ground slab with a visible edge, like a model base
    box(ctx, Math.max(-200, x0), -520, Math.min(L + 200, x1), D + 760, -40, '#c8b89a', 1);
    flat(ctx, x0, -520, x1, 0, '#b8b0a8');
    flat(ctx, x0, 0, x1, 200, '#e4dccf'); flat(ctx, x0, 196, x1, 206, '#f4efe6');
    flat(ctx, x0, 206, x1, 594, '#5a5a66'); flat(ctx, x0, 594, x1, 604, '#f4efe6'); flat(ctx, x0, 604, x1, D, '#e4dccf');
    // the park on your side: lawn, path, flower beds, fountain, hedge
    const snowy = S.snow > 0.3;
    flat(ctx, x0, D, x1, D + 760, snowy ? '#eef3f8' : '#8ecf7a');
    for (let gx = Math.floor(x0 / 300) * 300; gx < x1; gx += 300) flat(ctx, gx, D + 280, gx + 150, D + 760, snowy ? '#e6edf4' : '#86c672'); // mown stripes
    const pond = P(700, 1330, 0); ctx.fillStyle = snowy ? '#dfe8f2' : '#5fb4dc'; ctx.beginPath(); ctx.ellipse(pond.x, pond.y, 260 * V.s, 120 * V.s, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = snowy ? '#fff' : 'rgba(255,255,255,.5)'; ctx.lineWidth = 2 * V.s; for (let k = 0; k < 3; k++) { const q = (t * 0.15 + k / 3) % 1; ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.ellipse(pond.x + 40 * V.s, pond.y, 40 * V.s * (0.3 + q * 2), 18 * V.s * (0.3 + q * 2), 0, 0, 7); ctx.stroke(); } ctx.globalAlpha = 1;
    if (!snowy) for (const [dx, dy] of [[-60, -10], [-20, 8]]) { ctx.fillStyle = '#f4efe6'; ctx.beginPath(); ctx.ellipse(pond.x + (dx + sin(t * 0.3) * 30) * V.s, pond.y + dy * V.s, 10 * V.s, 6 * V.s, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(pond.x + (dx + 8 + sin(t * 0.3) * 30) * V.s, pond.y + (dy - 7) * V.s, 4 * V.s, 0, 7); ctx.fill(); }
    flat(ctx, x0, FIX.parkPath * D - 34, x1, FIX.parkPath * D + 34, snowy ? '#e2e6ec' : '#e8d6b0');
    for (let bx = 200; bx < L; bx += 520) { if (Math.abs(bx - FIX.fountain.x) < 300) continue; flat(ctx, bx, 990, bx + 220, 1040, snowy ? '#e8eef4' : '#6aa85a'); for (let k = 0; k < 9; k++) { const q = P(bx + 14 + k * 24, 1005 + (k % 2) * 18, 6); ctx.fillStyle = ['#ff7a9a', '#ffd34a', '#fff3e0', '#b48aff'][k % 4]; ctx.beginPath(); ctx.arc(q.x, q.y, 4.5 * V.s * 1.6, 0, 7); ctx.fill(); } }
    box(ctx, x0, D + 740, x1, D + 760, 30, snowy ? '#f2f6fa' : '#4e9a52', 1);
    for (let gx = Math.floor(x0 / 220) * 220; gx < x1; gx += 220) flat(ctx, gx, 394, gx + 110, 406, '#ffe27a');
    for (let k = 0; k < 9; k++) flat(ctx, FIX.crosswalk - 70, 216 + k * 42, FIX.crosswalk + 70, 238 + k * 42, '#ffffff');
    if (S.snow > 0) { ctx.globalAlpha = 0.8 * S.snow; flat(ctx, x0, -520, x1, D + 260, '#f6f9ff'); ctx.globalAlpha = 1; }
    if (S.weather === 'rain') { ctx.globalAlpha = 0.25; flat(ctx, x0, 206, x1, 594, '#2a3a5a'); ctx.globalAlpha = 1; }

    // buildings, left to right
    SHOPS.forEach((s, i) => {
      if (s.x1 < x0 || s.x0 > x1) return;
      const H = heights[i], col = TOY[i];
      box(ctx, s.x0, -480, s.x1, -10, H, col, 1 - day.dark);
      // windows on the front face
      for (let f = 1; f < Math.floor(H / 130); f++) for (let c = 0; c < 4; c++) {
        const wx = s.x0 + 40 + c * ((s.x1 - s.x0 - 80) / 4), wz = 60 + f * 120;
        const lit = night ? winSeeds[i][(f * 4 + c) % 30] > 0.35 : false;
        poly(ctx, [P(wx, -10, wz), P(wx + 60, -10, wz), P(wx + 60, -10, wz + 70), P(wx, -10, wz + 70)], lit ? '#ffd88a' : rgb(mix(day.top, '#203050', 0.4)));
      }
      const open = shopOpen(s, hour);
      poly(ctx, [P(s.x0 + 30, -10, 10), P(s.x1 - 120, -10, 10), P(s.x1 - 120, -10, 100), P(s.x0 + 30, -10, 100)], open ? rgb(mix(s.glow, '#304050', night ? 0 : 0.35)) : '#2a2a38');
      // awning sticking out
      poly(ctx, [P(s.x0 + 20, -10, 120), P(s.x1 - 110, -10, 120), P(s.x1 - 110, 60, 96), P(s.x0 + 20, 60, 96)], s.awn);
      for (let k = 0; k < 8; k += 2) { const a = s.x0 + 20 + (k * (s.x1 - s.x0 - 130)) / 8, b = a + (s.x1 - s.x0 - 130) / 8; poly(ctx, [P(a, -10, 120), P(b, -10, 120), P(b, 60, 96), P(a, 60, 96)], '#fff6e6'); }
      // roof details
      box(ctx, s.x0 + 80, -380, s.x0 + 170, -300, H + 50, '#d8d8e0', 1);
      if (i === 1) { box(ctx, s.x0 + 260, -300, s.x0 + 360, -200, H + 120, '#a87050', 1); }
    });

    // depth-sorted things on the street
    const items = [];
    for (const p of S.peds) items.push({ d: p.x + p.z * D, f: () => drawPed(p) });
    for (const c of S.cars) items.push({ d: c.x + c.z * D, f: () => car(c) });
    for (const b of S.birds) items.push({ d: b.x + b.z * D, f: () => { const q = P(b.x, b.z * D, 0); drawBird(pen, b, q.x, q.y, V.s * 1.2, t); } });
    FIX.trees.forEach((tx, i) => { const ty = i % 2 ? 840 : 120; items.push({ d: tx + ty, f: () => tree(tx, ty) }); });
    for (const tx of [150, 820, 1750, 2250]) items.push({ d: tx + 1030, f: () => tree(tx, 1030) });
    for (const [tx, ty] of [[300, 1450], [1100, 1250], [1500, 1440], [1950, 1300], [2350, 1460], [-100, 1300], [1250, 1500]]) items.push({ d: tx + ty, f: () => tree(tx, ty) });
    items.push({ d: FIX.fountain.x + FIX.fountain.z * D, f: () => fountain(FIX.fountain.x, FIX.fountain.z * D) });
    for (const bx of FIX.parkBenches) items.push({ d: bx + 990, f: () => box(ctx, bx - 70, 975, bx + 70, 1000, 40, '#a8684a', 1) });
    for (const cx of FIX.cafe) items.push({ d: cx + 20, f: () => cafeTable(cx, 22) });
    FIX.lamps.forEach((lx, i) => { const ly = i % 2 ? 620 : 180; items.push({ d: lx + ly, f: () => { const a = P(lx, ly, 0), b = P(lx, ly, 330); ctx.strokeStyle = '#3a3a48'; ctx.lineWidth = 4 * V.s; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.fillStyle = lampsOn(hour) ? '#fff2c0' : '#9aa0b0'; ctx.beginPath(); ctx.arc(b.x, b.y, 10 * V.s, 0, 7); ctx.fill(); } }); });
    items.push({ d: FIX.bench.x + 40, f: () => box(ctx, FIX.bench.x - 70, 30, FIX.bench.x + 70, 60, 40, '#a8684a', 1) });
    items.push({ d: FIX.busStop.x + 700, f: () => { ctx.globalAlpha = 0.5; box(ctx, FIX.busStop.x - 100, 680, FIX.busStop.x + 100, 740, 200, '#a8d8f0', 1); ctx.globalAlpha = 1; } });
    if (hour > 9.5 && hour < 21) items.push({ d: FIX.cart.x + 60 + 40, f: () => { box(ctx, FIX.cart.x + 20, 30, FIX.cart.x + 100, 80, 60, '#f4efe6', 1); const u = P(FIX.cart.x + 60, 55, 130); ctx.fillStyle = '#ffcf3a'; ctx.beginPath(); ctx.ellipse(u.x, u.y, 70 * V.s, 36 * V.s, 0, 0, 7); ctx.fill(); } });
    items.sort((a, b) => a.d - b.d).forEach((it) => it.f());

    function drawPed(p) {
      const q = P(p.x, p.z * D, 0), k = V.s * 0.95;
      if (q.x < -60 || q.x > w + 60 || q.y < -60 || q.y > h + 80) return;
      ctx.fillStyle = 'rgba(30,30,60,.25)'; ctx.beginPath(); ctx.ellipse(q.x + 8 * k, q.y + 2, 22 * k, 9 * k, 0.3, 0, 7); ctx.fill();
      if (V.selected === p) { ctx.strokeStyle = '#ff7a59'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(q.x, q.y, 32 * k, 14 * k, 0, 0, 7); ctx.stroke(); }
      const pp = p.act === 'cross' ? { ...p, dir: p.z0 < 0.5 ? -1 : 1 } : p;
      drawWalker(pen, pp, q.x, q.y, k, t);
      if (V.sparkle(p)) { const sy = q.y - (p.umbrella ? 170 : 140) * k * (p.kid ? 0.75 : 1) + sin(t * 4 + p.id) * 4, r = 7 + sin(t * 6 + p.id) * 1.5; ctx.fillStyle = '#ffd34a'; ctx.strokeStyle = '#a86a10'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, rr = i % 2 ? r * 0.4 : r; ctx.lineTo(q.x + Math.cos(a) * rr, sy + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
      if (p.balloon) { const b = P(p.balloon.x, p.z * D, 100 + p.balloon.y * 3); ctx.fillStyle = '#ff4a3a'; ctx.beginPath(); ctx.ellipse(b.x, b.y, 11 * k, 13 * k, 0, 0, 7); ctx.fill(); }
      if (p.oranges) for (const o of p.oranges) { const b = P(o.x, o.z * D, 4); ctx.fillStyle = '#ff8a20'; ctx.beginPath(); ctx.arc(b.x, b.y, 5 * k, 0, 7); ctx.fill(); }
      if (p.hat && p.act === 'chase') { const b = P(p.hat.x, p.z * D, p.hat.y * 2); ctx.fillStyle = '#3a2a28'; ctx.beginPath(); ctx.ellipse(b.x, b.y, 12 * k, 6 * k, 0, 0, 7); ctx.fill(); }
    }
    function cafeTable(cx, cy) {
      box(ctx, cx - 4, cy - 4, cx + 4, cy + 4, 70, '#6a6a72', 1);
      const top = P(cx, cy, 70); ctx.fillStyle = '#f4efe6'; ctx.beginPath(); ctx.ellipse(top.x, top.y, 34 * V.s, 17 * V.s, 0, 0, 7); ctx.fill();
      const pole = P(cx, cy, 165); ctx.strokeStyle = '#6a6a72'; ctx.lineWidth = 2.5 * V.s; ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(pole.x, pole.y); ctx.stroke();
      for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? '#fff6e6' : '#2f8a5a'; ctx.beginPath(); ctx.moveTo(pole.x, pole.y - 8 * V.s); ctx.ellipse(pole.x, pole.y + 8 * V.s, 62 * V.s, 31 * V.s, 0, (k * Math.PI) / 4, ((k + 1) * Math.PI) / 4); ctx.closePath(); ctx.fill(); }
    }
    function fountain(fx, fy) {
      const c = P(fx, fy, 0), k = V.s;
      ctx.fillStyle = '#c8c0b4'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 120 * k, 60 * k, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#e2dcd2'; ctx.beginPath(); ctx.ellipse(c.x, c.y - 14 * k, 120 * k, 60 * k, 0, 0, 7); ctx.fill();
      ctx.fillStyle = S.snow > 0.5 ? '#e8f0f8' : '#6ec4e8'; ctx.beginPath(); ctx.ellipse(c.x, c.y - 14 * k, 100 * k, 48 * k, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#d2cabe'; ctx.fillRect(c.x - 9 * k, c.y - 80 * k, 18 * k, 66 * k);
      ctx.beginPath(); ctx.ellipse(c.x, c.y - 80 * k, 36 * k, 14 * k, 0, 0, 7); ctx.fill();
      if (S.snow <= 0.5) {
        ctx.strokeStyle = 'rgba(220,245,255,.85)'; ctx.lineWidth = 2.2 * k;
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + t * 0.3, ex = c.x + Math.cos(a) * 70 * k, ey = c.y - 14 * k + Math.sin(a) * 34 * k; ctx.beginPath(); ctx.moveTo(c.x, c.y - 96 * k); ctx.quadraticCurveTo((c.x + ex) / 2, c.y - 150 * k + sin(t * 4 + i) * 4 * k, ex, ey); ctx.stroke(); }
        ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 5; i++) { const q = (t * 0.7 + i / 5) % 1; ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.ellipse(c.x + sin(i * 2) * 50 * k, c.y - 14 * k + cos(i * 2) * 24 * k, 10 * k * (0.4 + q), 5 * k * (0.4 + q), 0, 0, 7); ctx.stroke(); } ctx.globalAlpha = 1;
      }
    }
    function car(c) {
      const y0 = c.z * D - 50, y1 = c.z * D + 50, a = c.x - c.len / 2, b = c.x + c.len / 2;
      if (b < x0 || a > x1) return;
      const sh = P(c.x + 10, c.z * D + 20, 0); ctx.fillStyle = 'rgba(30,30,60,.22)'; ctx.beginPath(); ctx.ellipse(sh.x, sh.y, c.len * 0.5 * V.s, 40 * V.s, 0.46, 0, 7); ctx.fill();
      box(ctx, a, y0, b, y1, c.bus ? 150 : 42, c.color, 1 - day.dark * 0.5);
      if (!c.bus) box(ctx, a + c.len * 0.25, y0 + 8, b - c.len * 0.2, y1 - 8, 76, night ? '#3a4458' : '#bfe2f4', 1);
      else for (let k = 0; k < 5; k++) poly(ctx, [P(a + 30 + k * 95, y1, 80), P(a + 100 + k * 95, y1, 80), P(a + 100 + k * 95, y1, 130), P(a + 30 + k * 95, y1, 130)], night ? '#ffe8a0' : '#bfe2f4');
      if (c.kind === 'taxi') box(ctx, c.x - 14, c.z * D - 10, c.x + 14, c.z * D + 10, 88, '#fff7c0', 1);
    }
    function tree(tx, ty) {
      const a = P(tx, ty, 0), b = P(tx, ty, 150);
      ctx.strokeStyle = '#7a5038'; ctx.lineWidth = 10 * V.s; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      const leaf = S.snow > 0.3 ? '#f2f6fb' : hour > 20 || hour < 7 ? '#2f6a4a' : '#5cc070';
      for (let k = 0; k < 4; k++) { const c = P(tx + cos(k * 1.6) * 40, ty + sin(k * 1.6) * 40, 210 + (k % 2) * 40); ctx.fillStyle = rgb(mix(leaf, k % 2 ? '#fff' : '#204030', 0.12)); ctx.beginPath(); ctx.arc(c.x + sin(t + k) * 1.5, c.y, 62 * V.s, 0, 7); ctx.fill(); }
    }

    // light
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = rgb(mix(day.tint, '#ffffff', 0.4)); ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = `rgba(10,14,50,${day.dark * 0.36})`; ctx.fillRect(0, 0, w, h);
    if (day.dark > 0.2) {
      ctx.globalCompositeOperation = 'lighter';
      const glowAt = (x, y, r, c, a) => { const q = P(x, y, 0); const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * V.s); g.addColorStop(0, rgb(mix(c, c, 0), a)); g.addColorStop(1, rgb(mix(c, c, 0), 0)); ctx.fillStyle = g; ctx.save(); ctx.translate(q.x, q.y); ctx.scale(1, 0.55); ctx.translate(-q.x, -q.y); ctx.fillRect(q.x - r * V.s, q.y - r * V.s, r * 2 * V.s, r * 2 * V.s); ctx.restore(); };
      if (lampsOn(hour)) FIX.lamps.forEach((lx, i) => glowAt(lx, i % 2 ? 620 : 180, 260, '#ffd090', 0.35 * day.dark));
      SHOPS.forEach((s) => shopOpen(s, hour) && glowAt((s.x0 + s.x1) / 2, 80, 260, s.glow, 0.3 * day.dark));
      for (const c of S.cars) glowAt(c.x + c.dir * (c.len / 2 + 120), c.z * D, 150, '#fff0c8', 0.3 * day.dark);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (S.weather === 'rain') { ctx.strokeStyle = 'rgba(220,230,255,.4)'; ctx.lineWidth = 1; ctx.beginPath(); const rr = rng(4); for (let i = 0; i < 160; i++) { const x = ((rr() * w - t * 40) % w + w) % w, y = ((rr() + t * 1.1) % 1) * h; ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14); } ctx.stroke(); }
    if (S.weather === 'snow') { ctx.fillStyle = '#fff'; const rr = rng(6); for (let i = 0; i < 140; i++) { const x = ((rr() * w + sin(t + i) * 16) % w + w) % w, y = ((rr() + t * 0.05 * (0.5 + rr())) % 1) * h; ctx.beginPath(); ctx.arc(x, y, 1.5 + rr() * 2, 0, 7); ctx.fill(); } }
  };

  V.pick = (S, sx, sy) => {
    let best = null, bd = 1e9;
    for (const p of S.peds) { const q = P(p.x, p.z * D, 0), k = V.s * 0.95; if (Math.abs(sx - q.x) < 30 * k + 14 && sy < q.y + 14 && sy > q.y - 120 * k - 14) { const d = Math.abs(sx - q.x); if (d < bd) { bd = d; best = p; } } }
    return best;
  };
  V.anchor = (p) => { const q = P(p.x, p.z * D, 0); return { x: q.x, y: q.y - (p.umbrella ? 150 : 120) * V.s * 0.95 * (p.kid ? 0.7 : 1) }; };
  return V;
}
