// Detailed isometric vehicles: wheels with hubcaps, shaped cabins with glass,
// pillars, door seams, mirrors, bumpers, head/tail lights, and per-kind details
// (taxi sign, delivery van livery, bus with passengers and destination board).
import { rgb, mix } from './core.js';

const C30 = Math.cos(Math.PI / 6);
const ANG = Math.atan2(0.5, C30); // on-screen angle of the street's x axis

// Shape of each kind, in street units. Body sits above the wheels.
const SPEC = {
  car:   { w: 96, body: [14, 46], cab: [0.24, 0.74], roof: 84, rake: [30, 22], wheel: 17 },
  hatch: { w: 94, body: [14, 48], cab: [0.22, 0.9], roof: 88, rake: [32, 8], wheel: 16 },
  taxi:  { w: 98, body: [14, 46], cab: [0.25, 0.75], roof: 84, rake: [30, 22], wheel: 17 },
  van:   { w: 104, body: [16, 118], cab: null, wheel: 18 },
  bus:   { w: 112, body: [18, 170], cab: null, wheel: 22 },
};

export function drawCarIso(ctx, P, c, s, night, t) {
  const sp = SPEC[c.kind] || SPEC.car;
  const L = c.len, a = c.x - L / 2, b = c.x + L / 2, y0 = c.z * 800 - sp.w / 2, y1 = c.z * 800 + sp.w / 2;
  const fwd = c.dir > 0; // front of the car is at x=b when driving +x (the end we can see)
  const X = (u) => a + u * L; // 0..1 along the car, from the x=a end
  const base = c.color, [z0, z1] = sp.body;
  const shade = (k) => rgb(mix(base, '#1c2440', k)), lit = (k) => rgb(mix(base, '#ffffff', k));
  const poly = (pts, fill) => { ctx.fillStyle = fill; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill(); };
  const line = (p, q, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w * s; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); };
  // faces we can see: side (y = y1), end (x = b), top
  const side = (u0, u1, za, zb, fill) => poly([P(X(u0), y1, za), P(X(u1), y1, za), P(X(u1), y1, zb), P(X(u0), y1, zb)], fill);
  const end = (ya, yb, za, zb, fill) => poly([P(b, ya, za), P(b, yb, za), P(b, yb, zb), P(b, ya, zb)], fill);

  // soft shadow
  const sh = P(c.x + 14, c.z * 800 + 18, 0);
  ctx.fillStyle = 'rgba(30,30,60,.24)'; ctx.beginPath(); ctx.ellipse(sh.x, sh.y, (L * 0.5 + 20) * s, (sp.w * 0.5 + 6) * s, ANG, 0, 7); ctx.fill();

  // far-side wheels peek out under the body
  for (const u of [0.17, 0.83]) wheel(P(X(u), y0 + 6, sp.wheel), sp.wheel * 0.92, true);

  // body: top, end, side (side last so it overlaps cleanly)
  poly([P(a, y0, z1), P(b, y0, z1), P(b, y1, z1), P(a, y1, z1)], lit(0.2));
  end(y0, y1, z0, z1, shade(0.3));
  side(0, 1, z0, z1, shade(0.1));
  // rocker panel + bumpers
  side(0, 1, z0, z0 + 6, shade(0.45));
  end(y0, y1, z0, z0 + 10, '#3a3a44');
  side(0, 0.035, z0, z0 + 22, '#3a3a44'); side(0.965, 1, z0, z0 + 22, '#3a3a44');
  // character line along the side
  line(P(a + 6, y1, z1 - 12), P(b - 6, y1, z1 - 12), lit(0.25), 1.2);

  if (c.kind === 'bus') busDetails(); else if (c.kind === 'van') vanDetails(); else carDetails();

  // lights on the visible end: headlights if it's coming toward us, tail lights if going away
  const lz = z1 - (c.kind === 'bus' ? 120 : c.kind === 'van' ? 70 : 16);
  for (const yy of [y0 + 10, y1 - 26]) {
    const q = [P(b, yy, lz), P(b, yy + 16, lz), P(b, yy + 16, lz + 8), P(b, yy, lz + 8)];
    poly(q, fwd ? (night ? '#fffbe0' : '#f4f0dc') : '#e0302a');
    if (fwd && night) { const g = P(b, yy + 8, lz + 4); const gr = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, 26 * s); gr.addColorStop(0, 'rgba(255,245,200,.9)'); gr.addColorStop(1, 'rgba(255,245,200,0)'); ctx.fillStyle = gr; ctx.fillRect(g.x - 26 * s, g.y - 26 * s, 52 * s, 52 * s); }
  }
  // side marker lights at the corners
  poly([P(X(fwd ? 0.97 : 0.01), y1, z1 - 10), P(X(fwd ? 0.99 : 0.03), y1, z1 - 10), P(X(fwd ? 0.99 : 0.03), y1, z1 - 4), P(X(fwd ? 0.97 : 0.01), y1, z1 - 4)], '#ffa020');
  if (!fwd) poly([P(X(0.97), y1, z1 - 10), P(X(0.995), y1, z1 - 10), P(X(0.995), y1, z1 - 4), P(X(0.97), y1, z1 - 4)], '#e0302a');
  // number plate on the visible end
  const pm = (y0 + y1) / 2;
  poly([P(b, pm - 14, z0 + 12), P(b, pm + 14, z0 + 12), P(b, pm + 14, z0 + 22), P(b, pm - 14, z0 + 22)], fwd ? '#f4f4ec' : '#ffe07a');

  // near-side wheels on top of everything below the body line
  for (const u of [0.17, 0.83]) wheel(P(X(u), y1 - 2, sp.wheel), sp.wheel, false);

  function wheel(cp, r, far) {
    ctx.save(); ctx.translate(cp.x, cp.y); ctx.rotate(ANG);
    ctx.fillStyle = far ? '#15151a' : '#1e1e24'; ctx.beginPath(); ctx.ellipse(0, 0, r * s, r * s * 0.95, 0, 0, 7); ctx.fill();
    if (!far) {
      ctx.fillStyle = '#b8bcc8'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.55 * s, r * 0.52 * s, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#7a7e8a'; ctx.lineWidth = 1.1 * s; const spin = (c.x / (r * 2)) * (c.dir || 1);
      for (let i = 0; i < 5; i++) { const an = spin + (i * Math.PI * 2) / 5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(an) * r * 0.5 * s, Math.sin(an) * r * 0.48 * s); ctx.stroke(); }
      ctx.fillStyle = '#5a5e6a'; ctx.beginPath(); ctx.arc(0, 0, r * 0.14 * s, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  function carDetails() {
    const [c0, c1] = sp.cab, [rb, rf] = sp.rake;
    // cabin as a prism with raked windscreens. Back/front depend on travel direction.
    const back = fwd ? c0 : 1 - c1, frontU = fwd ? c1 : 1 - c0; // in 0..1 along x
    const rakeA = fwd ? rb : rf, rakeB = fwd ? rf : rb; // rake at x=a side, x=b side
    const ua = Math.min(back, frontU), ub = Math.max(back, frontU);
    const ra = rakeA / L, rbU = rakeB / L, zr = sp.roof, inset = 8;
    const glass = night ? '#2a3448' : '#9cc6e0', glassHi = night ? '#3a4a66' : '#d4ecf8';
    // roof
    poly([P(X(ua + ra), y0 + inset, zr), P(X(ub - rbU), y0 + inset, zr), P(X(ub - rbU), y1 - inset, zr), P(X(ua + ra), y1 - inset, zr)], lit(0.28));
    // end-facing windscreen (x=b side)
    poly([P(X(ub), y0 + 4, z1), P(X(ub), y1 - 4, z1), P(X(ub - rbU), y1 - inset, zr), P(X(ub - rbU), y0 + inset, zr)], glass);
    poly([P(X(ub), y0 + 10, z1 + 2), P(X(ub), y0 + 30, z1 + 2), P(X(ub - rbU), y0 + inset + 16, zr - 2), P(X(ub - rbU), y0 + inset + 4, zr - 2)], glassHi);
    // side glass: body-colour pillars with two windows
    poly([P(X(ua), y1 - 4, z1), P(X(ub), y1 - 4, z1), P(X(ub - rbU), y1 - inset, zr), P(X(ua + ra), y1 - inset, zr)], shade(0.05));
    const mid = (ua + ra + ub - rbU) / 2;
    const win = (u0, u1, k0, k1) => poly([P(X(u0), y1 - 5, z1 + 4), P(X(u1), y1 - 5, z1 + 4), P(X(u1 - k1), y1 - inset + 1, zr - 5), P(X(u0 + k0), y1 - inset + 1, zr - 5)], glass);
    win(ua + 0.03, mid - 0.012, ra * 0.85, 0);
    win(mid + 0.012, ub - 0.03, 0, rbU * 0.85);
    // reflection streak across the side glass
    poly([P(X(mid - 0.1), y1 - 5, z1 + 4), P(X(mid - 0.06), y1 - 5, z1 + 4), P(X(mid - 0.02), y1 - inset, zr - 5), P(X(mid - 0.06), y1 - inset, zr - 5)], 'rgba(255,255,255,.35)');
    // door seams + handles
    for (const u of [mid, ua + 0.02]) line(P(X(u), y1, z0 + 6), P(X(u), y1, z1), shade(0.4), 1);
    for (const u of [mid - 0.1, ub - 0.1]) poly([P(X(u), y1, z1 - 8), P(X(u + 0.05), y1, z1 - 8), P(X(u + 0.05), y1, z1 - 5), P(X(u), y1, z1 - 5)], shade(0.45));
    // wing mirror near the front pillar
    const mu = fwd ? ub - 0.02 : ua + 0.02;
    poly([P(X(mu), y1 + 2, z1 + 4), P(X(mu + 0.04), y1 + 2, z1 + 4), P(X(mu + 0.04), y1 + 10, z1 + 12), P(X(mu), y1 + 10, z1 + 12)], shade(0.15));
    // grille on the visible end when it's the front
    if (fwd) for (let k = 0; k < 4; k++) line(P(b, y0 + 32, z0 + 14 + k * 4), P(b, y1 - 32, z0 + 14 + k * 4), '#2a2a34', 1);
    if (c.kind === 'taxi') {
      const mx = X((ua + ub) / 2), my = (y0 + y1) / 2;
      poly([P(mx - 22, my - 14, zr), P(mx + 22, my - 14, zr), P(mx + 22, my + 14, zr), P(mx - 22, my + 14, zr)], '#fff7c0');
      poly([P(mx - 22, my + 14, zr), P(mx + 22, my + 14, zr), P(mx + 22, my + 14, zr + 12), P(mx - 22, my + 14, zr + 12)], night ? '#ffe680' : '#fff3a0');
      poly([P(mx - 22, my - 14, zr + 12), P(mx + 22, my - 14, zr + 12), P(mx + 22, my + 14, zr + 12), P(mx - 22, my + 14, zr + 12)], '#fffbe0');
      for (let k = 0; k < 10; k++) if (k % 2 === 0) side(0.05 + k * 0.09, 0.05 + (k + 1) * 0.09, z1 - 20, z1 - 14, '#1e1e24');
    }
  }

  function vanDetails() {
    const glass = night ? '#2a3448' : '#9cc6e0';
    // cab window at the front end, sliding door seam, livery
    const fu0 = fwd ? 0.78 : 0.04, fu1 = fwd ? 0.96 : 0.22;
    side(fu0, fu1, z1 - 46, z1 - 10, glass);
    end(y0 + 8, y1 - 8, z1 - 50, z1 - 10, fwd ? glass : shade(0.35));
    if (!fwd) line(P(b, (y0 + y1) / 2, z0 + 12), P(b, (y0 + y1) / 2, z1 - 4), shade(0.5), 1.2);
    const du = fwd ? 0.5 : 0.3;
    line(P(X(du), y1, z0 + 8), P(X(du), y1, z1 - 6), shade(0.45), 1.2);
    line(P(X(du + 0.24), y1, z0 + 8), P(X(du + 0.24), y1, z1 - 6), shade(0.45), 1.2);
    line(P(X(0.06), y1, z1 - 4), P(X(0.7), y1, z1 - 4), shade(0.4), 2.5); // roof rail
    // a little delivery livery
    side(0.12, 0.62, z0 + 34, z0 + 58, '#f4efe6');
    const tx = P(X(0.16), y1, z0 + 40);
    ctx.save(); ctx.translate(tx.x, tx.y); ctx.transform(C30, 0.5, 0, 1, 0, 0);
    ctx.fillStyle = '#b8402a'; ctx.font = `800 ${16 * s}px Nunito, sans-serif`; ctx.fillText('NOODLE BAR', 0, 0); ctx.restore();
  }

  function busDetails() {
    const glass = night ? '#ffe8a0' : '#a8cfe6';
    side(0, 1, z1 - 4, z1, '#f4efe6');                         // roof edge stripe
    side(0, 1, z0 + 24, z0 + 34, '#ffcf3a');                   // waist stripe
    poly([P(a + 60, y0 + 20, z1), P(a + 200, y0 + 20, z1), P(a + 200, y1 - 20, z1), P(a + 60, y1 - 20, z1)], '#dde2ea'); // AC pod
    poly([P(a + 60, y1 - 20, z1), P(a + 200, y1 - 20, z1), P(a + 200, y1 - 20, z1 + 14), P(a + 60, y1 - 20, z1 + 14)], '#b8bec8');
    // windows with passengers
    const n = 7;
    for (let i = 0; i < n; i++) {
      const u0 = 0.06 + i * 0.125, u1 = u0 + 0.1;
      if (Math.abs(u0 - (fwd ? 0.82 : 0.1)) < 0.07) continue; // the door
      side(u0, u1, z0 + 50, z1 - 22, glass);
      if ((i * 7 + Math.floor(c.x / 400)) % 3 !== 0) { // a head in the window
        const hp = P(X((u0 + u1) / 2), y1, z0 + 82); ctx.fillStyle = night ? 'rgba(60,40,30,.75)' : 'rgba(40,40,60,.55)';
        ctx.beginPath(); ctx.arc(hp.x, hp.y, 9 * s, 0, 7); ctx.fill(); ctx.fillRect(hp.x - 11 * s, hp.y + 6 * s, 22 * s, 14 * s);
      }
    }
    const du = fwd ? 0.8 : 0.08;
    side(du, du + 0.09, z0 + 4, z1 - 22, c.stopped ? '#2a3040' : glass);
    line(P(X(du + 0.045), y1, z0 + 4), P(X(du + 0.045), y1, z1 - 22), '#2a3a4a', 1.4);
    // front: big windscreen + destination board
    end(y0 + 8, y1 - 8, z1 - 70, z1 - 26, fwd ? glass : shade(0.35));
    end(y0 + 14, y1 - 14, z1 - 22, z1 - 6, '#1a1a22');
    const d = P(b, y1 - 16, z1 - 10);
    ctx.save(); ctx.translate(d.x, d.y); ctx.transform(C30 * 0.95, -0.5 * 0.95, 0, 1, 0, 0);
    ctx.fillStyle = '#ffb02e'; ctx.font = `800 ${11 * s}px Nunito, sans-serif`; ctx.fillText(fwd ? '14  ELM ST' : '14', 0, 0); ctx.restore();
    // route number on the side
    const rn = P(X(0.04), y1, z1 - 40);
    ctx.save(); ctx.translate(rn.x, rn.y); ctx.transform(C30, 0.5, 0, 1, 0, 0);
    ctx.fillStyle = '#fff'; ctx.font = `800 ${22 * s}px Nunito, sans-serif`; ctx.fillText('14', 0, 0); ctx.restore();
  }
}
