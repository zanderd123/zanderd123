// Tiny Town: game loop, input, progression, save.
import { clamp } from './core.js';
import { createStreet, updateStreet, setWeather, newDay, spawnPed } from './sim.js';
import { createTown } from './render.js';
import { tiltShift } from './post.js';
import { createUI } from './ui.js';
import { createAudio } from './audio.js';
import { createSpotIt } from './spotit.js';
import { load, save, wipe, forecast, momentFor, DAYS, MOMENTS, REGULAR_ENTRIES } from './journal.js';

const START = 7, END = 26;
// How much faster the street itself moves at each clock speed. Real 60× would turn
// people into streaks, so motion speeds up less than the clock but clearly does.
const STREET_SPEED = { 0: 0, 1: 1, 10: 3, 60: 7 };
const fmtTime = (h) => { const h24 = Math.floor(h) % 24, m = Math.floor((h % 1) * 60); return `${((h24 + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`; };

export function boot() {
  const state = load();
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;touch-action:none;display:block';
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const V = createTown();
  const S = createStreet(state.day * 7 + 3);
  const audio = createAudio(); audio.sound = state.sound; audio.music = state.music;
  let hour = clamp(state.hour, START, END - 0.1), speed = 1, t = 0, sel = null, began = false, ended = false;
  let today = { moments: [], regulars: [] };
  S.snow = 0;
  setWeather(S, forecast(state.day));
  if (S.weather === 'snow') S.snow = 0.6;
  const view = { w: 0, h: 0, dpr: 1 };

  const total = MOMENTS.length + REGULAR_ENTRIES.length;
  const found = () => Object.keys(state.moments).length + Object.keys(state.regulars).length;
  const dayLabel = () => `Day ${state.day} · ${DAYS[(state.day - 1) % 7]}`;

  const ui = createUI({
    onSpeed: (v) => { speed = v; },
    onWeather: () => { const W = ['clear', 'rain', 'snow']; setWeather(S, W[(W.indexOf(S.weather) + 1) % 3]); ui.day(dayLabel(), S.weather); },
    onClose: () => select(null),
    onFollow: () => { V.follow = V.follow === sel ? null : sel; ui.following(V.follow); },
    onSound: () => { audio.start(); audio.resume(); state.sound = audio.sound = !audio.sound; ui.sound(audio.sound, audio.music); save(state); },
    onMusic: () => { audio.start(); state.music = audio.music = !audio.music; if (!audio.sound) { state.sound = audio.sound = true; } ui.sound(audio.sound, audio.music); save(state); },
    onNextDay: () => nextDay(),
    onBegin: () => { began = true; audio.start(); audio.resume(); ui.hint('Tap anyone. A gold star means something worth noticing.'); setTimeout(() => ui.hint(null), 7000); },
    onReset: () => { wipe(); location.reload(); },
    onSpot: () => spot.open(),
  });
  ui.day(dayLabel(), S.weather); ui.sound(audio.sound, audio.music); ui.count(found(), total);
  ui.journal(undefined, state);
  if (state.day > 1 || found() > 0) { ui.setBeginLabel(`Continue · day ${state.day}`); ui.showReset(true); }

  // what's worth a sparkle: unmet regulars and moments not yet in the journal
  const spot = createSpotIt({
    S, V, audio, state, save, spawnPed,
    onStart: () => { select(null); ui.journal(false); ui.hint(null); ui.el.style.visibility = 'hidden'; V.follow = null; V.zoom = 1; V.zoomBy(V.w < 600 ? 1.75 : 1.3); V.camY = 560; V.treeAlpha = 0.45; },
    onEnd: () => { ui.el.style.visibility = 'visible'; V.treeAlpha = 1; },
  });

  V.sparkle = (p) => {
    if (spot.active || spot.locked) return false;
    if (!began) return false;
    if (p.regular && !state.regulars[p.regular]) return true;
    const m = momentFor(p, S);
    return !!(m && !state.moments[m.id]);
  };

  function select(p) {
    sel = p; V.selected = p;
    if (!p) { ui.card(null); ui.bubble(null); V.follow = null; ui.following(false); return; }
    audio.tap();
    ui.card(p, p.regular ? 'A regular' : 'Passer-by');
    lastLine = p.line;
    // journal: regulars & moments
    const leader = p.follower || p;
    if (leader.regular && !state.regulars[leader.regular]) {
      state.regulars[leader.regular] = { day: state.day };
      today.regulars.push(leader.nickname);
      ui.toast('New regular', leader.nickname); audio.chime(true);
    }
    const m = momentFor(p, S);
    if (m && !state.moments[m.id]) {
      state.moments[m.id] = { day: state.day, time: fmtTime(hour), line: leader.line };
      today.moments.push(m.title);
      ui.toast('Moment noticed', m.title); audio.chime();
    }
    ui.count(found(), total); ui.journal(undefined, state); save(state);
  }

  function endDay() {
    ended = true; select(null);
    const items = [...today.regulars.map((n) => `Met ${n}`), ...today.moments];
    ui.summary({ dayName: DAYS[(state.day - 1) % 7], items, tomorrow: `${DAYS[state.day % 7]} (${forecast(state.day + 1)})` });
  }
  function nextDay() {
    state.day++; state.hour = START; hour = START; today = { moments: [], regulars: [] }; ended = false;
    newDay(S); setWeather(S, forecast(state.day)); S.snow = S.weather === 'snow' ? 0.4 : 0;
    ui.summary(null); ui.day(dayLabel(), S.weather); save(state);
  }

  // ── input: drag to pan, wheel/pinch to zoom, tap to select ───────────────
  const pts = new Map(); let drag = null, pinch = null;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); drag = null; }
    else drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (spot.active || spot.locked) return;
    if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); V.zoomBy(d / pinch); pinch = d; return; }
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
    if (drag.moved) { V.pan(e.clientX - drag.lx, e.clientY - drag.ly); drag.lx = e.clientX; drag.ly = e.clientY; }
  });
  const up = (e) => {
    pts.delete(e.pointerId); if (pts.size < 2) pinch = null;
    const d = drag; drag = null;
    if (!d || d.moved || e.type === 'pointercancel') return;
    if (spot.active) { spot.tap(V.pick(S, e.clientX, e.clientY), e.clientX, e.clientY); return; }
    if (spot.locked || !began) return;
    const p = V.pick(S, e.clientX, e.clientY);
    select(p && p !== sel ? p : p ? sel : null);
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (spot.active || spot.locked) return; V.zoomBy(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { ui.journal(false); select(null); }
    if (e.key === 'j' || e.key === 'J') ui.journal(!ui.el.querySelector('.tt-drawer').classList.contains('on'));
    if (e.key === ' ' && began) { e.preventDefault(); speed = speed ? 0 : 1; ui.speed(speed); }
  });

  function resize() {
    view.dpr = Math.min(devicePixelRatio || 1, 1.5);
    view.w = innerWidth; view.h = innerHeight;
    canvas.width = innerWidth * view.dpr; canvas.height = innerHeight * view.dpr;
    V.layout(view.w, view.h);
  }
  addEventListener('resize', resize); resize();
  for (let i = 0; i < 120; i++) updateStreet(S, hour, 0.25, i * 0.25); // the street is already busy when you arrive

  let last = performance.now(), lastLine = null, saveT = 0;
  function frame(now) {
    const rdt = Math.min(0.05, (now - last) / 1000); last = now;
    const mul = spot.active ? spot.crowdSpeed() : ended ? 0.3 : STREET_SPEED[speed] ?? 1;
    const dt = rdt * mul;
    t += dt;
    if (!ended && began && !spot.active) hour += (rdt * speed) / 60;
    if (hour >= END && !ended) { hour = END - 0.001; endDay(); }
    // substep so fast-forwarded people still stop at hydrants, benches and crosswalks
    const steps = Math.max(1, Math.ceil(dt / 0.06));
    for (let i = 0; i < steps; i++) updateStreet(S, hour, dt / steps, t - dt + (dt * (i + 1)) / steps);
    spot.update(rdt);
    S.snow = clamp(S.snow + rdt * Math.max(speed, 1) * (S.weather === 'snow' ? 0.004 : -0.01));
    ui.clock(fmtTime(hour));
    if (sel) {
      if (!S.peds.includes(sel)) select(null);
      else {
        if (sel.line !== lastLine) { lastLine = sel.line; ui.card(sel, sel.regular ? 'A regular' : 'Passer-by'); const m = momentFor(sel, S); if (m && !state.moments[m.id]) select(sel); }
        ui.bubble(V.anchor(sel), sel.nickname);
      }
    }
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    V.render(ctx, S, t, hour, view.w, view.h);
    if (!spot.active && !spot.locked) tiltShift(ctx, canvas); // keep the whole street sharp while hunting
    audio.update({ hour, weather: S.weather, traffic: Math.min(1, S.cars.length / 6), dark: hour > 20 || hour < 6.5 ? 1 : 0, speed });
    saveT += rdt; if (saveT > 10 && began) { saveT = 0; state.hour = hour; save(state); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // hooks for automated screenshots
  window.__tt = {
    begin: () => ui.el.querySelector('[data-begin]')?.click(),
    setHour: (h) => { hour = h; for (let i = 0; i < 120; i++) updateStreet(S, h, 0.25, t + i * 0.25); },
    weather: (w) => { setWeather(S, w); S.snow = w === 'snow' ? 0.8 : 0; ui.day(dayLabel(), w); },
    select: (q) => { const p = S.peds.find((x) => (typeof q === 'function' ? q(x) : x.arch === q || x.regular === q || x.act === q) && !x.follower); if (p) { V.camX = clamp(p.x, 200, 2200); V.camY = clamp(p.z * 800, 0, 1300); } select(p || null); return !!p; },
    spawn: (a, o) => spawnPed(S, a, o),
    journal: (open, tab) => { ui.journal(open); if (tab) ui.el.querySelector(`[data-tab="${tab}"]`).click(); },
    endDay: () => { hour = END - 0.01; },
    zoom: (z) => { V.zoom = 1; V.zoomBy(z); },
    cam: (x, y) => { V.camX = x; V.camY = y; },
    speed: (v) => { speed = v; ui.speed(v); },
    anchor: (p) => V.anchor(p), scale: () => V.s,
    spot, S, state,
  };
}
