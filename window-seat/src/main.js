// App controller shared by all four prototypes: loop, input, selection, HUD.
import { DayClock, clamp } from './core.js';
import { createStreet, updateStreet, setWeather, spawnPed } from './sim.js';
import { createHud } from './hud.js';
import { quantize, paperGrain, vignette, tiltShift } from './post.js';

const VIEWS = {
  window: () => import('./views/window.js').then((m) => m.createWindowView()),
  topdown: () => import('./views/topdown.js').then((m) => m.createTopdownView()),
  iso: () => import('./views/iso.js').then((m) => m.createIsoView()),
  sketch: () => import('./views/sketch.js').then((m) => m.createSketchView()),
};

export async function boot({ view: viewId = 'window', title = 'Window Seat', subtitle = '', startHour = 18.5, weather = 'clear', speed = 1, seed = 3 } = {}) {
  const V = await VIEWS[viewId]();
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;touch-action:none;display:block';
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const low = document.createElement('canvas'), lctx = low.getContext('2d', { willReadFrequently: true });
  const PIX = V.pixel || 0;

  const S = createStreet(seed);
  S.snow = 0;
  const clock = new DayClock({ speed });
  clock.hour = startHour;
  setWeather(S, weather);
  let sel = null, t = 0, view = { w: 0, h: 0, dpr: 1 };
  const spotted = new Set();

  const actions = [];
  if (V.follow !== undefined) actions.push({ label: 'Follow', onClick: () => { V.follow = V.follow === sel ? null : sel; actions[0].el.setAttribute('aria-pressed', !!V.follow); } });
  if (viewId === 'sketch') actions.push({ label: 'Sketch them', onClick: () => { if (!sel) return; V.sketch(sel, hud.el.querySelector('.ws-strip')); hud.tally(`Sketchbook · ${V.pages} page${V.pages === 1 ? '' : 's'}`); } });
  const hints = { window: 'Tap someone on the street', topdown: 'Tap a passer-by · find the regulars', iso: 'Drag to look around · tap anyone', sketch: 'Tap someone, then sketch them' };
  const hud = createHud(viewId, {
    title, subtitle, hint: hints[viewId], actions,
    onSpeed: (v) => (clock.speed = v),
    onWeather: (w) => setWeather(S, w),
    onClose: () => select(null),
  });
  hud.weather(weather);
  if (viewId === 'sketch') { const strip = document.createElement('div'); strip.className = 'ws-strip'; strip.style.cssText = 'top:calc(max(10px,env(safe-area-inset-top)) + 140px);bottom:auto'; hud.el.appendChild(strip); }
  if (viewId === 'topdown') hud.tally('Regulars spotted · 0 / 9');

  function select(p) {
    sel = p; V.selected = p;
    if (!p) { hud.card(null); hud.bubble(null); if (V.follow !== undefined) { V.follow = null; actions[0]?.el.setAttribute('aria-pressed', false); } return; }
    hud.hint(null);
    let kicker = p.regular ? '★ A regular' : 'Passer-by';
    if (viewId === 'topdown' && p.regular) { spotted.add(p.regular); hud.tally(`Regulars spotted · ${spotted.size} / 9`); }
    if (viewId === 'sketch') kicker = 'Who might they be?';
    hud.card(p, kicker);
    lastLine = p.line;
  }

  // input
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) drag.moved = true;
    if (drag.moved) { V.pan(e.clientX - drag.lx, e.clientY - drag.ly); drag.lx = e.clientX; drag.ly = e.clientY; }
  });
  canvas.addEventListener('pointerup', (e) => {
    const d = drag; drag = null;
    if (!d || d.moved) return;
    const p = V.pick(S, e.clientX, e.clientY);
    select(p && p !== sel ? p : p ? sel : null);
  });

  function resize() {
    view.dpr = Math.min(devicePixelRatio || 1, 2);
    view.w = innerWidth; view.h = innerHeight;
    canvas.width = innerWidth * view.dpr; canvas.height = innerHeight * view.dpr;
    if (PIX) { low.width = Math.ceil(innerWidth / PIX); low.height = Math.ceil(innerHeight / PIX); }
    V.layout(view.w, view.h);
  }
  addEventListener('resize', resize); resize();

  let last = performance.now(), lastLine = null;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    clock.tick(dt);
    updateStreet(S, clock.hour, dt * (V.simSpeed || 1), t);
    S.snow = clamp(S.snow + dt * clock.speed * (S.weather === 'snow' ? 0.004 : -0.01));
    hud.clock(clock.label());
    if (sel) {
      if (!S.peds.includes(sel)) select(null);
      else {
        if (sel.line !== lastLine) { lastLine = sel.line; hud.card(sel, sel.regular ? '★ A regular' : viewId === 'sketch' ? 'Who might they be?' : 'Passer-by'); }
        hud.bubble(V.anchor(sel), sel.nickname);
      }
    }
    const target = PIX ? lctx : ctx, k = PIX ? 1 / PIX : view.dpr;
    target.setTransform(k, 0, 0, k, 0, 0);
    V.render(target, S, t, clock.hour, view.w, view.h);
    if (PIX) { quantize(lctx, low.width, low.height); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(low, 0, 0, canvas.width, canvas.height); }
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    if (viewId === 'window') vignette(ctx, view.w, view.h, 0.35);
    if (viewId === 'iso') tiltShift(ctx, canvas);
    if (viewId === 'sketch') paperGrain(ctx, view.w, view.h);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // hooks for screenshots & the storyboard
  window.__ws = {
    setHour: (h) => { clock.hour = h; for (let i = 0; i < 120; i++) updateStreet(S, h, 0.25, t + i * 0.25); },
    warm: (sec) => { for (let i = 0; i < sec * 10; i++) updateStreet(S, clock.hour, 0.1, t + i * 0.1); },
    weather: (w) => { setWeather(S, w); hud.weather(w); if (w === 'snow') S.snow = 0.8; },
    speed: (v) => (clock.speed = v),
    spawn: (arch, opts) => spawnPed(S, arch, opts),
    select: (q) => { const p = typeof q === 'function' ? S.peds.find(q) : S.peds.find((x) => (x.arch === q || x.regular === q) && !x.follower && x.x > 200 && x.x < 2200); if (p) V.panTo(p.x); select(p || null); return !!p; },
    pan: (x) => V.panTo(x),
    sketch: () => actions.find((a) => a.label === 'Sketch them')?.onClick(),
    follow: () => actions[0]?.onClick(),
    hint: (s) => hud.hint(s),
    S,
  };
}
