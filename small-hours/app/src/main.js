// App controller: owns the loop, camera, input and mode transitions.
//   street  → tap a window (A,B) → room
//   street  → tap a building (C) → building (dollhouse) → tap a room → room
import { NightClock, ease, lerp, clamp } from './core.js';
import { createWorld, updateWorld, renderLight } from './sim.js';
import { STYLES } from './style.js';
import { drawSky, drawRain } from './render/sky.js';
import { layoutStreet, drawStreet, pick, pickBuilding } from './render/building.js';
import { quantize, paperGrain, vignette } from './render/post.js';
import { createHud } from './hud.js';

export function boot({ style: styleId = 'dusk', title = 'Small Hours', subtitle = '', startHour = 19.6, seed = 7 } = {}) {
  const style = STYLES[styleId];
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;touch-action:none;display:block';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const low = document.createElement('canvas');
  const lctx = low.getContext('2d', { willReadFrequently: true });

  let world, clock;
  const visited = new Set();
  const S = {
    mode: 'street', apt: null, building: null, openAmount: 0, rain: false, hover: null,
    cam: { x: 0, y: 0, s: 1 }, tween: null, view: { w: 0, h: 0 }, recapShown: false, t: 0,
  };

  function reset(h = startHour) {
    world = createWorld(seed);
    layoutStreet(world);
    clock = new NightClock({ speed: clock?.speed ?? 1 });
    setHour(h);
    S.mode = 'street'; S.apt = null; S.building = null; S.openAmount = 0; S.recapShown = false;
    Object.assign(S.cam, homeCam());
  }
  function setHour(h) {
    clock.hour = h;
    for (let i = 0; i < 40; i++) updateWorld(world, h, 0.25);
    world.apts.forEach((a) => (a.light.flicker = 0));
  }

  // ── cameras ────────────────────────────────────────────────────────────────
  function homeCam() {
    const { w, h } = S.view;
    const s = Math.min(h * 0.72 / world.height, (w * 1.6) / world.width, 1.25);
    const fitsWide = world.width * s < w * 0.95;
    return { s, x: fitsWide ? world.width / 2 : clampPanX(world.width / 2, s), y: -(h * 0.37) / s };
  }
  function clampPanX(x, s) {
    const half = S.view.w / 2 / s;
    if (world.width < half * 2) return world.width / 2;
    return clamp(x, half - 20, world.width - half + 20);
  }
  function rectCam(r, fillH = 0.56, fillW = 0.86) {
    const { w, h } = S.view;
    const s = Math.min((fillH * h) / r.h, (fillW * w) / r.w);
    return { s, x: r.x + r.w / 2, y: r.y + r.h / 2 + (h * 0.1) / s };
  }
  function buildingCam(b) {
    const { w, h } = S.view;
    const s = Math.min((0.7 * h) / (b.h + b.roofH), (0.92 * w) / b.w);
    return { s, x: b.x + b.w / 2, y: -(b.h + b.roofH) / 2 + (h * 0.06) / s };
  }
  function flyTo(cam, dur = 1.1, type = 'zoom', after) {
    S.tween = { from: { ...S.cam }, to: cam, t: 0, dur, type, after };
  }

  // ── navigation ─────────────────────────────────────────────────────────────
  function openRoom(a) {
    S.apt = a; S.mode = 'room'; a.visited = true; visited.add(a);
    hud.hint(null); hud.card(null);
    const r = style.transition === 'cutaway' ? a.cell : a.win;
    const cam = style.transition === 'cutaway' ? rectCam(r, 0.6, 0.94) : rectCam(r);
    flyTo(cam, style.transition === 'iris' ? 1.2 : 1.3, style.transition === 'iris' ? 'iris' : 'zoom', () => hud.card(a));
  }
  function openBuilding(b) {
    S.building = b; S.mode = 'building'; S.apt = null;
    hud.hint(null); hud.card(null);
    flyTo(buildingCam(b), 1.0, 'zoom', () => hud.card({ name: b.def.name }, { mode: 'building' }));
  }
  function back() {
    hud.card(null);
    if (S.mode === 'room' && S.building) {
      S.mode = 'building'; S.apt = null;
      flyTo(buildingCam(S.building), 1.0, 'zoom', () => hud.card({ name: S.building.def.name }, { mode: 'building' }));
      return;
    }
    S.mode = 'street'; S.apt = null; S.building = null;
    flyTo(homeCam(), 1.2, style.transition === 'iris' ? 'iris' : 'zoom');
  }
  function next() {
    const pool = (S.building ? S.building.apts : world.apts).filter((a) => renderLight(a, 0) > 0.3 || a.state.act === 'sleep');
    const lit = pool.filter((a) => a.light.level > 0.3);
    const list = lit.length ? lit : pool;
    if (!list.length) return;
    const i = list.indexOf(S.apt);
    hud.card(null);
    openRoom(list[(i + 1) % list.length]);
  }

  const hud = createHud(styleId, {
    title, subtitle,
    onSpeed: (v) => (clock.speed = v),
    onRain: (on) => (S.rain = on),
    onBack: back, onNext: next,
    onRestart: () => { hud.recap(null); reset(19.0); },
  });
  if (style.transition === 'cutaway') hud.hint('Tap a building to open it up');

  // ── input ──────────────────────────────────────────────────────────────────
  const toWorld = (sx, sy) => ({ x: (sx - S.view.w / 2) / S.cam.s + S.cam.x, y: (sy - S.view.h / 2) / S.cam.s + S.cam.y });
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, cx: S.cam.x, moved: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (drag) {
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 6) drag.moved = true;
      if (drag.moved && S.mode === 'street' && !S.tween) S.cam.x = clampPanX(drag.cx - dx / S.cam.s, S.cam.s);
    }
    if (e.pointerType === 'mouse') {
      const p = toWorld(e.clientX, e.clientY);
      S.hover = S.mode === 'street' && style.transition !== 'cutaway' ? pick(world, p.x, p.y)
        : S.mode === 'building' ? pick(world, p.x, p.y, 'cell') : null;
      canvas.style.cursor = S.hover || (S.mode === 'street' && style.transition === 'cutaway' && pickBuilding(world, p.x, p.y)) ? 'pointer' : 'default';
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    const d = drag; drag = null;
    if (!d || d.moved || S.tween) return;
    const p = toWorld(e.clientX, e.clientY);
    if (S.mode === 'street') {
      if (style.transition === 'cutaway') { const b = pickBuilding(world, p.x, p.y); if (b) openBuilding(b); return; }
      const a = pick(world, p.x, p.y);
      if (!a) return;
      if (a.state.act === 'away' && !a.hasCat) hud.toast(`${a.label} is dark. Nobody's home.`);
      else openRoom(a);
    } else if (S.mode === 'building') {
      const a = pick(world, p.x, p.y, 'cell');
      if (a && a.building === S.building.def) openRoom(a); else if (!a) back();
    }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.mode !== 'street') back(); if (e.key === 'ArrowRight' && S.mode === 'room') next(); });

  // ── loop ───────────────────────────────────────────────────────────────────
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    S.view.w = innerWidth; S.view.h = innerHeight; S.dpr = dpr;
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    if (style.pixel) { low.width = Math.ceil(innerWidth / style.pixel); low.height = Math.ceil(innerHeight / style.pixel); }
    if (world) {
      if (S.mode === 'street') Object.assign(S.cam, homeCam());
      else if (S.mode === 'building') Object.assign(S.cam, buildingCam(S.building));
      else if (S.apt) Object.assign(S.cam, style.transition === 'cutaway' ? rectCam(S.apt.cell, 0.6, 0.94) : rectCam(S.apt.win));
    }
  }
  addEventListener('resize', resize);
  resize(); reset();

  let last = performance.now(), lastLine = null;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    S.t += dt;
    clock.tick(dt);
    updateWorld(world, clock.hour, dt);
    hud.clock(clock.label());
    if (S.apt && S.apt.state !== lastLine && S.mode === 'room' && !S.tween) { lastLine = S.apt.state; hud.card(S.apt); }
    if (clock.done && !S.recapShown) { S.recapShown = true; hud.card(null); hud.recap([...visited]); }

    let iris = null;
    if (S.tween) {
      const tw = S.tween; tw.t += dt / tw.dur;
      const k = ease.inOut(clamp(tw.t));
      if (tw.type === 'iris') {
        const src = tw.t < 0.5 ? tw.from : tw.to;
        Object.assign(S.cam, src);
        iris = tw.t < 0.5 ? 1 - ease.in(tw.t * 2) : ease.out((tw.t - 0.5) * 2);
      } else {
        // zoom in log-space so scale changes feel even
        const ls = Math.exp(lerp(Math.log(tw.from.s), Math.log(tw.to.s), k));
        const kp = (ls - tw.from.s) / ((tw.to.s - tw.from.s) || 1);
        const kk = Math.abs(tw.to.s - tw.from.s) < 0.01 ? k : clamp(kp);
        S.cam.s = ls; S.cam.x = lerp(tw.from.x, tw.to.x, kk); S.cam.y = lerp(tw.from.y, tw.to.y, kk);
      }
      if (tw.t >= 1) { Object.assign(S.cam, tw.to); S.tween = null; tw.after?.(); }
    }
    // dollhouse front wall slides open/closed
    const wantOpen = S.building && (S.mode === 'building' || S.mode === 'room') ? 1 : 0;
    S.openAmount += (wantOpen - S.openAmount) * clamp(dt * 3.5);

    render(iris);
    requestAnimationFrame(frame);
  }

  function render(iris) {
    const { w, h } = S.view;
    const target = style.pixel ? lctx : ctx;
    const k = style.pixel ? 1 / style.pixel : S.dpr;
    target.setTransform(k, 0, 0, k, 0, 0);
    target.imageSmoothingEnabled = true;
    drawSky(target, w, h, clock.hour, S.t, style, S.cam);
    target.setTransform(k * S.cam.s, 0, 0, k * S.cam.s, k * (w / 2 - S.cam.x * S.cam.s), k * (h / 2 - S.cam.y * S.cam.s));
    drawStreet(target, world, S.cam, S.view, S.t, clock.hour, style, {
      hover: S.hover, rain: S.rain, openBuilding: S.building, openAmount: S.openAmount,
    });
    target.setTransform(k, 0, 0, k, 0, 0);
    if (S.rain && S.cam.s < 4) drawRain(target, w, h, S.t);
    if (style.id === 'dusk') vignette(target, w, h, S.mode === 'room' ? 0.7 : 0.5);
    if (iris !== null) {
      const fx = w / 2, fy = h / 2 - (S.mode === 'room' ? h * 0.1 : 0);
      const R = Math.hypot(w, h) * 0.6 * iris;
      target.fillStyle = '#0b0a1a';
      target.beginPath(); target.rect(0, 0, w, h); target.arc(fx, fy, Math.max(0.1, R), 0, Math.PI * 2, true); target.fill();
    }
    if (style.pixel) {
      quantize(lctx, low.width, low.height);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(low, 0, 0, canvas.width, canvas.height);
    }
    if (style.paper) { ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); paperGrain(ctx, w, h); }
  }
  requestAnimationFrame(frame);

  // Hooks for automated screenshots / the storyboard.
  window.__sh = {
    setHour: (hr) => setHour(hr),
    speed: (v) => (clock.speed = v),
    rain: (on) => (S.rain = on),
    open: (id) => { const a = world.apts.find((x) => x.id === id); if (style.transition === 'cutaway') { S.building = world.buildings.find((b) => b.def === a.building); S.openAmount = 1; } openRoom(a); },
    openBuilding: (id) => openBuilding(world.buildings.find((b) => b.def.id === id)),
    back, next, hover: (id) => (S.hover = world.apts.find((x) => x.id === id)),
    pan: (x) => (S.cam.x = clampPanX(x, S.cam.s)),
    hint: (t) => hud.hint(t),
    get state() { return { mode: S.mode, hour: clock.hour, tweening: !!S.tween }; },
  };
}
