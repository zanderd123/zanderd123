// Spot It: a 30-second mini-game. A Wanted card shows someone with a stand-out
// look; they walk onto the street among the crowd. Tap them before they leave the
// screen. Wrong taps and escapes cost 2 seconds. Every find makes it busier.
import { Z, FIX } from './sim.js';
import { makePen, drawWalker } from './figures.js';

const ROUND = 30, PENALTY = 2;
const HATS = [
  { id: 'beanie', label: 'a red beanie' }, { id: 'tophat', label: 'a top hat' }, { id: 'cowboy', label: 'a cowboy hat' },
  { id: 'cap', label: 'a blue cap' }, { id: 'party', label: 'a pink party hat' },
];
const ITEMS = [
  { id: 'dalmatian', label: 'walking a dalmatian' }, { id: 'surfboard', label: 'carrying a surfboard' },
  { id: 'flowers', label: 'holding flowers' }, { id: 'suitcase', label: 'pulling a pink suitcase' },
  { id: 'yumbrella', label: 'under a yellow umbrella' }, { id: 'guitarcase', label: 'with a guitar case' },
];
const EXTRAS = [{ id: 'headphones', label: 'pink headphones' }, { id: 'stripes', label: 'a striped top' }];
const TOPS = [{ c: '#3aa070', name: 'green' }, { c: '#d9644a', name: 'red' }, { c: '#2f5fb8', name: 'blue' }, { c: '#e8b830', name: 'yellow' }, { c: '#9a5ac8', name: 'purple' }];
const CROWD = ['commuter', 'commuter', 'dog', 'couple', 'jogger', 'stroller', 'phone', 'groceries', 'skater'];
const PARKY = ['dog', 'couple', 'jogger', 'stroller'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** Target recipe for a given level: more features as you go. */
function makeSpec(level) {
  const sp = {};
  const n = level < 2 ? 1 : level < 4 ? 2 : 3;
  if (n === 1) { if (Math.random() < 0.5) sp.hat = pick(HATS); else sp.item = pick(ITEMS); }
  else { sp.hat = pick(HATS); sp.item = pick(ITEMS); }
  if (n === 3) { if (level < 6) sp.extra = pick(EXTRAS); else sp.top = pick(TOPS); }
  return sp;
}
function describe(sp) {
  const parts = [];
  if (sp.top) parts.push(`in a ${sp.top.name} top`);
  if (sp.hat) parts.push(`wearing ${sp.hat.label}`);
  if (sp.extra) parts.push(sp.extra.id === 'headphones' ? 'with pink headphones' : 'in a striped top');
  if (sp.item) parts.push(sp.item.label);
  return 'Someone ' + parts.join(', ').replace(/, ([^,]*)$/, ' and $1');
}
/** A decoy shares all but one feature with the target (or, early on, a different one). */
function decoySpec(target) {
  const keys = Object.keys(target), d = { ...target };
  const k = pick(keys);
  if (k === 'hat') d.hat = keys.length > 1 && Math.random() < 0.4 ? undefined : pick(HATS.filter((h) => h !== target.hat));
  if (k === 'item') d.item = keys.length > 1 && Math.random() < 0.4 ? undefined : pick(ITEMS.filter((h) => h !== target.item));
  if (k === 'extra') d.extra = pick(EXTRAS.filter((h) => h !== target.extra));
  if (k === 'top') d.top = pick(TOPS.filter((h) => h !== target.top));
  if (keys.length === 1) { // early levels: decoys just wear other stand-out things
    return Math.random() < 0.5 ? { hat: pick(HATS.filter((h) => h !== target.hat)) } : { item: pick(ITEMS.filter((h) => h !== target.item)) };
  }
  return d;
}
function dress(p, sp) {
  p.feat = { hat: sp.hat?.id, headphones: sp.extra?.id === 'headphones', stripes: sp.extra?.id === 'stripes' };
  if (sp.top) p.look = { ...p.look, top: sp.top.c };
  const it = sp.item?.id;
  if (it === 'dalmatian') { p.hold = 'leash'; p.spots = true; p.dogColor = '#f6f6f2'; }
  else if (it === 'yumbrella') { p.umbrella = true; p.look = { ...p.look, umbrella: '#ffd21a' }; }
  else if (it) { p.hold = it; p.umbrella = false; }
  if (p.A?.pose === 'skate' || p.A?.pose === 'jog') p.A = { ...p.A, pose: undefined };
}

const CSS = `
.sp-ov{position:fixed;inset:0;display:grid;place-items:center;background:rgba(20,26,50,.32);padding:16px;opacity:0;pointer-events:none;transition:opacity .35s;font-family:'Nunito',system-ui,sans-serif;color:#1f2a3a;z-index:5}
.sp-ov.on{opacity:1;pointer-events:auto}
.sp-box{width:min(440px,100%);max-height:90vh;overflow:auto;background:#fbf8f2;border-radius:22px;padding:22px;box-shadow:0 14px 40px rgba(20,30,60,.3)}
.sp-box h2{margin:0 0 2px;font-size:30px;letter-spacing:-.02em}
.sp-box ol{margin:12px 0 14px;padding-left:22px;font-size:15px;line-height:1.45}.sp-box li{margin-bottom:6px}
.sp-ex{display:flex;gap:12px;align-items:center;background:#fff;border:1px solid #ece6da;border-radius:16px;padding:10px 12px;margin:8px 0 4px}
.sp-ex canvas{flex:0 0 auto;border-radius:10px;background:#eef6fb}
.sp-btns{display:flex;gap:8px;justify-content:space-between;align-items:center;margin-top:14px}
.sp-box button,.sp-hud button{font:inherit;font-weight:800;border:0;border-radius:999px;min-height:46px;padding:0 22px;cursor:pointer;font-size:15.5px}
.sp-go{background:#ff7a59;color:#fff}.sp-no{background:#eef2f6;color:#1f2a3a}
.sp-best{font-size:13.5px;font-weight:800;color:#ff7a59}
.sp-hud{position:fixed;inset:0;pointer-events:none;font-family:'Nunito',system-ui,sans-serif;color:#1f2a3a;z-index:4;opacity:0;transition:opacity .3s}
.sp-hud.on{opacity:1}
.sp-timer{position:absolute;left:50%;top:calc(max(12px,env(safe-area-inset-top)) + 4px);transform:translateX(-50%);background:rgba(255,255,255,.92);border-radius:16px;padding:8px 14px;box-shadow:0 8px 24px rgba(20,30,60,.18);min-width:210px;text-align:center}
.sp-timer b{font-size:22px;font-variant-numeric:tabular-nums}.sp-timer span{font-size:13px;font-weight:800;opacity:.7;margin-left:8px}
.sp-bar{height:7px;background:#eef2f6;border-radius:9px;margin-top:5px;overflow:hidden}.sp-bar i{display:block;height:100%;background:#ff7a59;border-radius:9px;transition:width .2s linear}
.sp-want{position:absolute;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:12px;align-items:center;background:rgba(255,255,255,.94);border-radius:18px;padding:10px 14px 10px 10px;box-shadow:0 8px 24px rgba(20,30,60,.2);width:min(430px,calc(100% - 24px))}
.sp-want canvas{flex:0 0 auto;border-radius:12px;background:#eef6fb}
.sp-want .k{font-size:12px;font-weight:900;letter-spacing:.08em;color:#c8402a}.sp-want .d{font-size:15.5px;font-weight:800;line-height:1.3}
.sp-want.shake{animation:sp-shake .35s}
@keyframes sp-shake{20%,60%{transform:translateX(calc(-50% - 7px))}40%,80%{transform:translateX(calc(-50% + 7px))}}
.sp-float{position:fixed;font-family:'Nunito',sans-serif;font-weight:900;font-size:22px;pointer-events:none;transform:translate(-50%,-50%);animation:sp-up .9s forwards;z-index:6;text-shadow:0 2px 0 #fff}
@keyframes sp-up{to{transform:translate(-50%,-150%);opacity:0}}
.sp-count{position:fixed;inset:0;display:grid;place-items:center;font-family:'Nunito',sans-serif;font-weight:900;font-size:min(30vw,170px);color:#fff;text-shadow:0 6px 0 #ff7a59,0 12px 30px rgba(0,0,0,.25);pointer-events:none;z-index:6}
.sp-found{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 4px}.sp-found canvas{border-radius:10px;background:#eef6fb}
`;

export function createSpotIt({ S, V, audio, state, save, spawnPed, onStart, onEnd }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const ov = document.createElement('div'); ov.className = 'sp-ov'; document.body.appendChild(ov);
  const hud = document.createElement('div'); hud.className = 'sp-hud';
  hud.innerHTML = `<div class="sp-timer"><b data-time>30.0</b><span data-score>Found 0</span><div class="sp-bar"><i data-bar style="width:100%"></i></div></div>
    <div class="sp-want"><canvas width="152" height="192" style="width:76px;height:96px"></canvas><div><div class="k">WANTED</div><div class="d" data-desc></div></div></div>`;
  document.body.appendChild(hud);
  const $ = (s) => hud.querySelector(s);

  const G = { active: false, locked: false, time: ROUND, score: 0, level: 0, target: null, spec: null, seen: false, targetT: 0, spawnT: 0, found: [] };

  function portrait(cv, p) {
    const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
    const sc = cv.width / 66; x.scale(sc, sc * (cv.height / cv.width) / (82 / 66));
    x.fillStyle = '#eef6fb'; x.fillRect(0, 0, 66, 82);
    x.fillStyle = '#d8e8c8'; x.fillRect(0, 70, 66, 12);
    const q = { ...p, moving: false, phase: 0, dir: 1, act: 'walk', kid: false };
    const hasDog = q.hold === 'leash', wide = hasDog || q.hold === 'suitcase';
    drawWalker(makePen(x, 'paint', 0), q, hasDog ? 22 : q.hold === 'suitcase' ? 42 : 33, 77, wide ? 0.44 : 0.52, 0);
  }

  // Visible-area helpers (keep clear of the top bar and the wanted card)
  const margins = () => ({ top: 110, bottom: 120, side: 16 });
  const onScreen = (p) => { const m = margins(), q = V.anchor(p); return q.x > m.side - 30 && q.x < V.w - m.side + 30 && q.y > m.top - 120 && q.y < V.h + 60; };
  function lanes() {
    const m = margins(), out = [];
    for (const z of [Z.farWalk, Z.nearWalk, FIX.parkPath]) { const [lo, hi] = V.visibleX(z, m); if (hi - lo > 280) out.push({ z, lo, hi }); }
    return out;
  }
  function spawnAtEdge(arch, lane, dir) {
    const p = spawnPed(S, arch, { z: lane.z + (Math.random() - 0.5) * 0.03, dir });
    const followers = S.peds.filter((q) => q.follower === p);
    p.plan = []; p.z = lane.z + (Math.random() - 0.5) * 0.03; p.x = dir > 0 ? lane.lo - 50 : lane.hi + 50;
    for (const f of followers) f.x = p.x + f.offset;
    if (p.umbrella && p.look.umbrella === '#f0c040') p.look.umbrella = '#2a5ab0'; // keep yellow umbrellas special
    if (p.hold === 'balloon') p.hold = 'none';
    return p;
  }
  function visibleCount() { return S.peds.filter((p) => !p.stationary && onScreen(p)).length; }

  function nextTarget() {
    const ls = lanes(); if (!ls.length) return;
    const lane = pick(ls), dir = Math.random() < 0.5 ? 1 : -1;
    G.spec = makeSpec(G.level);
    const arch = lane.z > 1 ? pick(PARKY.filter((a) => a !== 'couple')) : pick(['commuter', 'commuter', 'phone', 'dog']);
    const p = spawnAtEdge(arch, lane, dir);
    if (G.spec.item && G.spec.item.id !== 'dalmatian' && p.hold === 'leash') p.hold = 'none';
    if (!G.spec.item && (p.hold === 'leash' || p.hold === 'stroller')) p.hold = 'none';
    dress(p, G.spec);
    // the target walks at an ordinary pace for who they are, so speed never gives them away
    p.spotTarget = true; G.target = p; G.seen = false; G.targetT = 0;
    $('[data-desc]').textContent = describe(G.spec);
    portrait($('canvas'), p);
    // a couple of close decoys so it's a real search
    const nDecoys = Math.min(5, 1 + Math.floor(G.level / 1.5));
    for (let i = 0; i < nDecoys; i++) {
      const l2 = pick(ls), d2 = Math.random() < 0.5 ? 1 : -1;
      const q = spawnAtEdge(l2.z > 1 ? pick(PARKY) : pick(CROWD), l2, d2);
      q.x += (d2 > 0 ? -1 : 1) * (100 + Math.random() * 500);
      dress(q, decoySpec(G.spec));
    }
  }

  // Everyone moves at the street's 10× pace, nudging up a little with each find.
  G.crowdSpeed = () => Math.min(3.6, 3 + G.level * 0.08);

  function float(x, y, text, color) { const f = document.createElement('div'); f.className = 'sp-float'; f.textContent = text; f.style.left = x + 'px'; f.style.top = y + 'px'; f.style.color = color; document.body.appendChild(f); setTimeout(() => f.remove(), 950); }

  G.open = () => {
    if (G.active || G.locked) return;
    G.locked = true; onStart();
    const best = state.spotBest || 0;
    ov.innerHTML = `<div class="sp-box"><div class="sp-best">${best ? `Your best: ${best} found` : 'New game'}</div><h2>Spot It</h2>
      <div class="sp-ex"><canvas width="132" height="164" style="width:66px;height:82px"></canvas><div><div style="font-size:12px;font-weight:900;letter-spacing:.08em;color:#c8402a">WANTED</div><div style="font-weight:800;font-size:15.5px" data-exdesc></div></div></div>
      <ol>
        <li>A <b>Wanted</b> card shows someone with a stand-out look.</li>
        <li>They'll walk onto the street among everyone else. <b>Tap them before they leave the screen.</b></li>
        <li>You have <b>30 seconds</b>. A wrong tap, or letting them get away, costs <b>2 seconds</b>.</li>
        <li>Every find brings a new target, and the street gets busier and faster.</li>
      </ol>
      <div class="sp-btns"><button class="sp-no" data-no>Not now</button><button class="sp-go" data-go>Start</button></div></div>`;
    const ex = makeSpec(2), dummy = { look: { skin: '#e0a985', hair: '#4a2f1d', top: '#4e7fb8', pants: '#2e3542', hair2: 'short', umbrella: '#ffd21a' }, hold: 'none', dir: 1, phase: 0, A: {}, seed: 1, dogColor: '#c8904a' };
    dress(dummy, ex); portrait(ov.querySelector('canvas'), dummy); ov.querySelector('[data-exdesc]').textContent = describe(ex);
    ov.classList.add('on');
    ov.querySelector('[data-no]').onclick = () => { ov.classList.remove('on'); G.locked = false; onEnd(false); };
    ov.querySelector('[data-go]').onclick = () => { ov.classList.remove('on'); countdown(); };
  };

  function countdown() {
    audio.start(); audio.resume();
    const c = document.createElement('div'); c.className = 'sp-count'; document.body.appendChild(c);
    let n = 3;
    const tick = () => {
      c.textContent = n > 0 ? n : 'Go!'; audio.tap();
      if (n-- < 0) { c.remove(); begin(); return; }
      setTimeout(tick, n >= 0 ? 750 : 500);
    };
    tick();
  }
  function begin() {
    Object.assign(G, { active: true, locked: false, time: ROUND, score: 0, level: 0, found: [], spawnT: 0 });
    hud.classList.add('on'); $('[data-score]').textContent = 'Found 0';
    nextTarget();
  }
  function finish() {
    G.active = false; G.locked = true; hud.classList.remove('on');
    if (G.target) G.target.spotTarget = false;
    const prev = state.spotBest || 0, best = Math.max(prev, G.score);
    state.spotBest = best; save(state);
    ov.innerHTML = `<div class="sp-box"><div class="sp-best">${G.score > prev ? 'New best!' : `Best: ${best}`}</div>
      <h2>${G.score ? `You spotted ${G.score}!` : 'Time!'}</h2>
      <p style="margin:6px 0 0;font-size:15px;opacity:.8">${G.score === 0 ? 'They blend in more than you would think. Try again?' : G.score < 4 ? 'Nice eye. The street only gets busier from here.' : G.score < 8 ? 'Sharp! You could work for the neighbourhood watch.' : 'Incredible. Nobody gets past you.'}</p>
      <div class="sp-found"></div>
      <div class="sp-btns"><button class="sp-no" data-no>Back to the street</button><button class="sp-go" data-go>Play again</button></div></div>`;
    const strip = ov.querySelector('.sp-found');
    for (const p of G.found) { const cv = document.createElement('canvas'); cv.width = 88; cv.height = 110; cv.style.width = '44px'; cv.style.height = '55px'; portrait(cv, p); strip.appendChild(cv); }
    ov.classList.add('on'); audio.chime(G.score > prev);
    ov.querySelector('[data-no]').onclick = () => { ov.classList.remove('on'); G.locked = false; onEnd(true); };
    ov.querySelector('[data-go]').onclick = () => { ov.classList.remove('on'); countdown(); };
  }

  /** Canvas tap during a round. */
  G.tap = (p, x, y) => {
    if (!G.active) return;
    if (p && (p === G.target || p.follower === G.target)) {
      G.score++; G.level++; G.found.push({ ...G.target });
      G.target.spotTarget = false; G.target.speed *= 0.4; G.target = null;
      $('[data-score]').textContent = `Found ${G.score}`;
      float(x, y, 'Found!', '#2a9a5a'); audio.chime();
      setTimeout(() => G.active && nextTarget(), 450);
    } else if (p) {
      G.time -= PENALTY; float(x, y, `−${PENALTY}s`, '#d8402a'); audio.tap();
      const w = $('.sp-want'); w.classList.remove('shake'); void w.offsetWidth; w.classList.add('shake');
    }
  };

  G.update = (dt) => {
    if (!G.active) return;
    G.time -= dt;
    const tt = Math.max(0, G.time);
    $('[data-time]').textContent = tt.toFixed(1); $('[data-bar]').style.width = `${(tt / ROUND) * 100}%`;
    if (G.time <= 0) { finish(); return; }
    // keep the visible street busy, busier with each find
    G.spawnT -= dt;
    if (G.spawnT <= 0 && visibleCount() < Math.min(24, 9 + G.level * 2)) {
      G.spawnT = Math.max(0.25, 0.8 - G.level * 0.06);
      const ls = lanes();
      if (ls.length) { const l = pick(ls), q = spawnAtEdge(l.z > 1 ? pick(PARKY) : pick(CROWD), l, Math.random() < 0.5 ? 1 : -1); if (Math.random() < 0.25 + G.level * 0.04 && G.spec) dress(q, decoySpec(G.spec)); }
    }
    const tg = G.target;
    if (tg) {
      G.targetT += dt;
      const vis = S.peds.includes(tg) && onScreen(tg);
      if (vis) G.seen = true;
      if ((G.seen && !vis) || (!G.seen && G.targetT > 5)) {
        if (G.seen) { G.time -= PENALTY; const a = V.anchor(tg); float(Math.min(Math.max(a.x, 60), V.w - 60), Math.min(Math.max(a.y, 140), V.h - 160), 'Got away! −2s', '#d8402a'); }
        tg.spotTarget = false; G.target = null; nextTarget();
      }
    }
  };
  return G;
}
