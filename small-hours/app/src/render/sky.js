// Backdrop: sky, stars, moon, distant skyline, rain. Drawn in screen space
// with light parallax off the camera.
import { rng, rgb, mix } from '../core.js';
import { skyAt, darkness, linear } from '../style.js';

const STARS = (() => { const r = rng(99); return Array.from({ length: 140 }, () => [r(), r() * 0.7, r() * 1.4 + 0.3, r() * 6]); })();

function makeSkyline(seed, n, minH, maxH) {
  const r = rng(seed);
  let x = 0; const out = [];
  while (x < n) {
    const w = r.range(40, 110), h = r.range(minH, maxH);
    const wins = [];
    for (let i = 0; i < (w * h) / 260; i++) wins.push([r() * (w - 6) + 3, r() * (h - 10) + 6, r(), r()]);
    out.push({ x, w, h, wins, antenna: r.chance(0.2), top: r.pick(['flat', 'flat', 'step', 'spire']) });
    x += w + r.range(-6, 8);
  }
  return out;
}
const FAR = makeSkyline(5, 4000, 120, 300);
const MID = makeSkyline(8, 4000, 80, 200);

export function drawSky(ctx, w, h, hour, t, style, cam) {
  const sky = skyAt(hour);
  const dk = darkness(hour);
  ctx.fillStyle = linear(ctx, style, 0, 0, 0, h, [[0, rgb(sky.top)], [0.75, rgb(mix(sky.top, sky.bottom, 0.6))], [1, rgb(sky.bottom)]]);
  ctx.fillRect(0, 0, w, h);
  if (style.paper) {
    // stepped bands read as layered paper
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = rgb(mix(sky.top, sky.bottom, i / 5));
      ctx.fillRect(0, h * (0.35 + i * 0.12), w, h);
    }
  }

  // stars
  for (const [sx, sy, sz, ph] of STARS) {
    const a = dk * (0.45 + 0.55 * Math.sin(t * 1.3 + ph)) * (1 - sy);
    if (a <= 0.02) continue;
    ctx.fillStyle = `rgba(255,246,220,${a})`;
    const px = ((sx * w * 1.3 - cam.x * 0.02) % w + w) % w;
    ctx.fillRect(px, sy * h, sz, sz);
  }

  // moon arcs across the night
  const p = (hour - 19) / 11;
  const mx = w * (0.15 + p * 0.7) - cam.x * 0.03, my = h * (0.32 - Math.sin(p * Math.PI) * 0.2);
  const mr = Math.min(w, h) * 0.045;
  if (!style.flat) {
    const g = ctx.createRadialGradient(mx, my, mr, mx, my, mr * 6);
    g.addColorStop(0, `rgba(255,240,210,${0.25 * dk})`); g.addColorStop(1, 'rgba(255,240,210,0)');
    ctx.fillStyle = g; ctx.fillRect(mx - mr * 6, my - mr * 6, mr * 12, mr * 12);
  }
  ctx.fillStyle = '#fbf1d8';
  ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = rgb(sky.top, 0.92);
  ctx.beginPath(); ctx.arc(mx + mr * 0.45, my - mr * 0.2, mr * 0.9, 0, Math.PI * 2); ctx.fill();

  // distant skyline layers (parallax)
  const ground = h * 0.5 + (0 - cam.y) * cam.s;
  layer(ctx, FAR, 0.12, ground, 0.55, mix(sky.top, sky.bottom, 0.35), dk, t, cam, w, style, 0.5);
  layer(ctx, MID, 0.3, ground, 0.85, mix(sky.top, [10, 10, 20], 0.55), dk, t, cam, w, style, 0.8);
}

function layer(ctx, bldgs, par, ground, scale, col, dk, t, cam, w, style, winScale) {
  const s = cam.s * scale;
  const off = -cam.x * cam.s * par;
  const total = 4000 * s;
  for (const b of bldgs) {
    let x = (b.x * s + off) % total; if (x < -b.w * s) x += total;
    if (x > w) continue;
    const bw = b.w * s, bh = b.h * s, y = ground - bh;
    ctx.fillStyle = rgb(col);
    ctx.fillRect(x, y, bw, bh + 4);
    if (b.top === 'step') ctx.fillRect(x + bw * 0.2, y - bh * 0.08, bw * 0.6, bh * 0.08 + 1);
    if (b.top === 'spire') { ctx.beginPath(); ctx.moveTo(x + bw * 0.4, y); ctx.lineTo(x + bw * 0.5, y - bh * 0.25); ctx.lineTo(x + bw * 0.6, y); ctx.fill(); }
    if (b.antenna) { ctx.fillRect(x + bw * 0.7, y - 14 * s, 1.5, 14 * s); if (Math.sin(t * 3 + b.x) > 0) { ctx.fillStyle = '#ff5a4a'; ctx.fillRect(x + bw * 0.7 - 1, y - 15 * s, 3, 3); } }
    for (const [wx, wy, on, ph] of b.wins) {
      if (on > 0.25 + 0.5 * (1 - dk) + 0.1 * Math.sin(t * 0.05 + ph * 20)) continue;
      ctx.fillStyle = ph > 0.8 ? `rgba(170,200,255,${0.5 * winScale})` : `rgba(255,200,120,${0.6 * winScale})`;
      ctx.fillRect(x + wx * s, y + wy * s, Math.max(1, 3 * s), Math.max(1, 4 * s));
    }
  }
}

const DROPS = (() => { const r = rng(3); return Array.from({ length: 220 }, () => [r(), r(), r() * 0.5 + 0.5]); })();
export function drawRain(ctx, w, h, t, amount = 1) {
  ctx.strokeStyle = 'rgba(190,210,255,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < DROPS.length * amount; i++) {
    const [x0, y0, sp] = DROPS[i];
    const y = ((y0 + t * 1.6 * sp) % 1) * (h + 40) - 20;
    const x = ((x0 * w - t * 40 * sp) % w + w) % w;
    ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 14 * sp);
  }
  ctx.stroke();
}
