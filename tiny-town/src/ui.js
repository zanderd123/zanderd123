// DOM interface for Tiny Town. Text stays crisp over the canvas; everything
// player-facing that isn't the town itself lives here.
import { REGULAR_ENTRIES, MOMENTS } from './journal.js';

const ICON = {
  clear: '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="4.5" fill="#ffb02e"/><g stroke="#ffb02e" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></g></svg>',
  rain: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M7 15a4 4 0 0 1 .5-8 5.5 5.5 0 0 1 10.4 1.5A3.3 3.3 0 0 1 17.5 15z" fill="#8aa8c8"/><g stroke="#3a7ac0" stroke-width="2" stroke-linecap="round"><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/></g></svg>',
  snow: '<svg viewBox="0 0 24 24" width="18" height="18"><g stroke="#5a9ad0" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/></g></svg>',
  pause: '<svg viewBox="0 0 24 24" width="14" height="14"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg>',
  book: '<svg viewBox="0 0 24 24" width="17" height="17"><path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 6v13.5" stroke="currentColor" stroke-width="1.8"/></svg>',
  sound: '<svg viewBox="0 0 24 24" width="17" height="17"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  mute: '<svg viewBox="0 0 24 24" width="17" height="17"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  note: '<svg viewBox="0 0 24 24" width="17" height="17"><path d="M9 17.5V6l10-2v11.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="7" cy="17.5" r="2.5" fill="currentColor"/><circle cx="17" cy="15.5" r="2.5" fill="currentColor"/></svg>',
  star: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 2.5l2.6 6.3 6.8.5-5.2 4.4 1.6 6.6L12 16.8l-5.8 3.5 1.6-6.6L2.6 9.3l6.8-.5z" fill="#ffc83a"/></svg>',
};

const CSS = `
.tt{position:fixed;inset:0;pointer-events:none;font-family:'Nunito',system-ui,sans-serif;color:#1f2a3a;-webkit-font-smoothing:antialiased}
.tt *{box-sizing:border-box}
.tt [hidden]{display:none!important}
.tt button{pointer-events:auto;font:inherit;color:inherit;cursor:pointer;border:0;background:#eef2f6;border-radius:12px;padding:0 11px;min-height:36px;min-width:36px;font-weight:700;font-size:13.5px;display:inline-flex;align-items:center;justify-content:center;gap:6px}
.tt button:hover{background:#e2e8ef}.tt button:focus-visible{outline:2px solid #ff7a59;outline-offset:2px}
.tt button[aria-pressed=true]{background:#ff7a59;color:#fff}
.tt-panel{background:rgba(255,255,255,.88);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-radius:18px;box-shadow:0 8px 24px rgba(20,30,60,.16)}
.tt-top{position:absolute;left:0;right:0;top:0;display:flex;gap:8px;justify-content:space-between;align-items:flex-start;padding:max(12px,env(safe-area-inset-top)) 12px 0;flex-wrap:wrap}
.tt-day{padding:8px 14px;pointer-events:auto}.tt-day b{font-size:17px;display:block;letter-spacing:-.01em}.tt-day span{font-size:12.5px;opacity:.7;display:flex;align-items:center;gap:6px}
.tt-ctl{display:flex;gap:5px;padding:5px;align-items:center;pointer-events:auto;flex-wrap:wrap}
.tt-clock{font-variant-numeric:tabular-nums;font-weight:800;padding:0 6px;font-size:14.5px;min-width:74px;text-align:center}
.tt .tt-spot{background:#ff7a59;color:#fff;padding:0 13px}.tt .tt-spot:hover{background:#ff6a45}
.tt-badge{background:#ff7a59;color:#fff;border-radius:999px;padding:1px 7px;font-size:11.5px}
.tt-hint{position:absolute;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);padding:9px 16px;font-size:13.5px;font-weight:700;white-space:nowrap;transition:opacity .6s}
.tt-card{position:absolute;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translate(-50%,20px);opacity:0;transition:.35s cubic-bezier(.2,.8,.2,1);width:min(430px,calc(100% - 24px));padding:14px 16px}
.tt-card.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}
.tt-k{font-size:12px;font-weight:800;color:#ff7a59;display:flex;align-items:center;gap:5px}
.tt-n{font-size:19px;font-weight:800;margin:2px 0 3px;letter-spacing:-.01em}.tt-l{font-size:15px;line-height:1.4;margin:0 0 12px}
.tt-row{display:flex;gap:8px;justify-content:space-between}
.tt-bub{position:absolute;transform:translate(-50%,-100%);padding:4px 10px;font-size:12.5px;font-weight:800;white-space:nowrap;border-radius:10px;transition:opacity .25s}
.tt-bub::after{content:'';position:absolute;left:50%;bottom:-6px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:rgba(255,255,255,.88)}
.tt-toasts{position:absolute;left:50%;top:calc(max(12px,env(safe-area-inset-top)) + 110px);transform:translateX(-50%);display:flex;flex-direction:column;gap:6px;align-items:center}
.tt-toast{padding:8px 14px 8px 10px;font-size:13.5px;font-weight:700;display:flex;gap:8px;align-items:center;animation:tt-in .4s cubic-bezier(.2,.8,.2,1)}
.tt-toast i{font-style:normal;background:#fff3d6;border-radius:9px;padding:3px 6px;display:flex}
@keyframes tt-in{from{opacity:0;transform:translateY(-8px) scale(.96)}}
.tt-drawer{position:absolute;top:0;right:0;bottom:0;width:min(400px,100%);padding:max(14px,env(safe-area-inset-top)) 16px 16px;transform:translateX(105%);transition:transform .4s cubic-bezier(.2,.8,.2,1);pointer-events:auto;overflow:auto;border-radius:22px 0 0 22px;background:#fbf8f2}
.tt-drawer.on{transform:none}
.tt-drawer h2{margin:4px 0 2px;font-size:24px;letter-spacing:-.02em}.tt-drawer p.s{margin:0 0 12px;font-size:13.5px;opacity:.7}
.tt-tabs{display:flex;gap:6px;margin-bottom:12px}
.tt-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.tt-e{background:#fff;border-radius:14px;padding:10px 11px;border:1px solid #ece6da;min-height:92px}
.tt-e b{display:block;font-size:14px;line-height:1.25;margin-bottom:3px}.tt-e small{font-size:12.5px;opacity:.72;line-height:1.35;display:block}
.tt-e .dot{width:12px;height:12px;border-radius:50%;display:inline-block;margin-right:5px;vertical-align:-1px}
.tt-e.locked{background:#f2eee6;border-style:dashed}.tt-e.locked b{opacity:.45}
.tt-e .when{font-size:11.5px;color:#ff7a59;font-weight:800;margin-top:4px;display:block}
.tt-modal{position:absolute;inset:0;display:grid;place-items:center;background:rgba(20,24,50,.35);opacity:0;transition:opacity .6s;pointer-events:none;padding:16px}
.tt-modal.on{opacity:1;pointer-events:auto}
.tt-modal>div{width:min(420px,100%);max-height:86vh;overflow:auto;padding:22px;background:#fbf8f2}
.tt-modal h2{margin:0 0 4px;font-size:26px;letter-spacing:-.02em}.tt-modal ul{list-style:none;margin:12px 0 16px;padding:0}
.tt-modal li{padding:8px 0;border-top:1px solid #ece6da;font-size:14px;display:flex;gap:8px;align-items:center}
.tt-title{position:absolute;inset:0;display:grid;place-items:center;pointer-events:auto;background:linear-gradient(rgba(255,240,225,.2),rgba(255,230,210,.55));transition:opacity .9s}
.tt-title>div{text-align:center;padding:26px 30px;max-width:min(440px,calc(100% - 32px))}
.tt-title h1{font-size:clamp(44px,9vw,72px);margin:0;letter-spacing:-.03em;line-height:1;color:#1f2a3a}
.tt-title p{font-size:16.5px;margin:10px 0 20px;opacity:.8}
.tt-title button{min-height:48px;padding:0 26px;font-size:16px;background:#ff7a59;color:#fff;border-radius:999px}
.tt-title button.ghost{background:transparent;color:#1f2a3a;font-size:13px;min-height:36px;margin-top:6px}
@media(max-width:520px){.tt-grid{grid-template-columns:minmax(0,1fr)}.tt-drawer{border-radius:0}.tt-ctl .sp10{display:none}}
`;

export function createUI(h) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.className = 'tt';
  el.innerHTML = `
  <div class="tt-top">
    <div class="tt-panel tt-day"><b>Tiny Town</b><span><i data-wicon></i><em data-day style="font-style:normal"></em></span></div>
    <div class="tt-panel tt-ctl">
      <span class="tt-clock"></span>
      <button data-spot class="tt-spot">Spot it</button>
      <button data-sp="0" aria-label="Pause">${ICON.pause}</button>
      <button data-sp="1" aria-pressed="true">1×</button>
      <button data-sp="10" class="sp10">10×</button>
      <button data-sp="60">60×</button>
      <button data-weather aria-label="Change weather"></button>
      <button data-journal aria-label="Journal">${ICON.book}<span class="tt-badge" data-count></span></button>
      <button data-music aria-label="Music">${ICON.note}</button>
      <button data-sound aria-label="Sound"></button>
    </div>
  </div>
  <div class="tt-toasts"></div>
  <div class="tt-bub tt-panel" style="opacity:0"></div>
  <div class="tt-hint tt-panel" style="opacity:0"></div>
  <div class="tt-card tt-panel" role="dialog" aria-label="Passer-by">
    <div class="tt-k"></div><div class="tt-n"></div><p class="tt-l"></p>
    <div class="tt-row"><button data-close>Let them go</button><button data-follow>Follow</button></div>
  </div>
  <aside class="tt-drawer tt-panel" aria-label="Journal">
    <div class="tt-row" style="align-items:center"><h2>Journal</h2><button data-closej aria-label="Close journal">Close</button></div>
    <p class="s" data-jsum></p>
    <div class="tt-tabs"><button data-tab="regulars" aria-pressed="true">Regulars</button><button data-tab="moments">Moments</button></div>
    <div class="tt-grid" data-grid></div>
  </aside>
  <div class="tt-modal" data-summary><div class="tt-panel">
    <div class="tt-k">The street is asleep</div><h2 data-stitle></h2>
    <p style="margin:0;font-size:14.5px;opacity:.75" data-ssub></p>
    <ul data-slist></ul>
    <button data-next style="background:#ff7a59;color:#fff;min-height:44px;padding:0 20px">Wake up to <span data-tomorrow></span></button>
  </div></div>
  <div class="tt-title" data-title><div class="tt-panel">
    <h1>Tiny Town</h1>
    <p>A little street to watch from your balcony. Meet the regulars, notice the small moments, let the day go by.</p>
    <button data-begin>Begin</button><br><button class="ghost" data-reset hidden>Start over</button>
  </div></div>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s), $$ = (s) => [...el.querySelectorAll(s)];

  const sp = $$('[data-sp]');
  sp.forEach((b) => (b.onclick = () => { sp.forEach((x) => x.setAttribute('aria-pressed', x === b)); h.onSpeed(+b.dataset.sp); }));
  $('[data-weather]').onclick = h.onWeather;
  $('[data-spot]').onclick = h.onSpot;
  $('[data-journal]').onclick = () => ui.journal(true);
  $('[data-closej]').onclick = () => ui.journal(false);
  $('[data-close]').onclick = h.onClose;
  $('[data-follow]').onclick = h.onFollow;
  $('[data-sound]').onclick = h.onSound;
  $('[data-music]').onclick = h.onMusic;
  $('[data-next]').onclick = h.onNextDay;
  $('[data-begin]').onclick = () => { $('[data-title]').style.opacity = 0; setTimeout(() => $('[data-title]').remove(), 900); h.onBegin(); };
  $('[data-reset]').onclick = h.onReset;
  let tab = 'regulars', jdata = null;
  $$('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; $$('[data-tab]').forEach((x) => x.setAttribute('aria-pressed', x === b)); renderJournal(); }));

  function renderJournal() {
    if (!jdata) return;
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const nR = Object.keys(jdata.regulars).length, nM = Object.keys(jdata.moments).length;
    $('[data-jsum]').textContent = `${nR} of ${REGULAR_ENTRIES.length} regulars met · ${nM} of ${MOMENTS.length} moments noticed`;
    $('[data-grid]').innerHTML = tab === 'regulars'
      ? REGULAR_ENTRIES.map((r) => { const got = jdata.regulars[r.id]; return got
        ? `<div class="tt-e"><b><span class="dot" style="background:${r.color}"></span>${esc(r.name)}</b><small>${esc(r.note)}</small><span class="when">Met on day ${got.day}</span></div>`
        : `<div class="tt-e locked"><b>Someone familiar</b><small>${esc(r.hint)}</small></div>`; }).join('')
      : MOMENTS.map((m) => { const got = jdata.moments[m.id]; return got
        ? `<div class="tt-e"><b>${esc(m.title)}</b><small>${esc(got.line)}</small><span class="when">Day ${got.day} · ${esc(got.time)}</span></div>`
        : `<div class="tt-e locked"><b>${esc(m.title)}</b><small>${esc(m.hint)}</small></div>`; }).join('');
  }

  const ui = {
    el,
    showReset: (on) => ($('[data-reset]').hidden = !on),
    setBeginLabel: (s) => ($('[data-begin]').textContent = s),
    clock: (s) => ($('.tt-clock').textContent = s),
    day: (label, weather) => { $('[data-day]').textContent = label; $('[data-wicon]').innerHTML = ICON[weather]; $('[data-weather]').innerHTML = ICON[weather]; },
    speed: (v) => sp.forEach((x) => x.setAttribute('aria-pressed', +x.dataset.sp === v)),
    sound: (on, music) => { $('[data-sound]').innerHTML = on ? ICON.sound : ICON.mute; $('[data-sound]').setAttribute('aria-pressed', false); $('[data-music]').setAttribute('aria-pressed', !!music && on); },
    count: (n, total) => ($('[data-count]').textContent = `${n}/${total}`),
    hint: (s) => { const x = $('.tt-hint'); x.style.opacity = s ? 1 : 0; if (s) x.textContent = s; },
    card(p, kicker) {
      const c = $('.tt-card');
      if (!p) { c.classList.remove('on'); return; }
      $('.tt-k').innerHTML = (p.regular ? ICON.star : '') + kicker;
      $('.tt-n').textContent = p.nickname; $('.tt-l').textContent = p.line;
      c.classList.add('on');
    },
    following: (on) => $('[data-follow]').setAttribute('aria-pressed', !!on),
    bubble(pos, text) { const b = $('.tt-bub'); if (!pos) { b.style.opacity = 0; return; } b.style.opacity = 1; b.textContent = text; b.style.left = pos.x + 'px'; b.style.top = pos.y + 'px'; },
    toast(title, sub) {
      const t = document.createElement('div'); t.className = 'tt-toast tt-panel';
      t.innerHTML = `<i>${ICON.star}</i><span><b></b><br><small style="opacity:.7;font-weight:600"></small></span>`;
      t.querySelector('b').textContent = title; t.querySelector('small').textContent = sub;
      $('.tt-toasts').appendChild(t);
      setTimeout(() => { t.style.transition = 'opacity .5s'; t.style.opacity = 0; setTimeout(() => t.remove(), 600); }, 3200);
    },
    journal(open, data) { if (data) jdata = data; renderJournal(); if (open !== undefined) $('.tt-drawer').classList.toggle('on', open); },
    summary(info) {
      const m = $('[data-summary]');
      if (!info) { m.classList.remove('on'); return; }
      $('[data-stitle]').textContent = `That was ${info.dayName}.`;
      $('[data-ssub]').textContent = info.items.length ? 'Today you noticed:' : 'A quiet day. You mostly watched the light change.';
      $('[data-slist]').innerHTML = '';
      for (const it of info.items) { const li = document.createElement('li'); li.innerHTML = ICON.star; const s = document.createElement('span'); s.textContent = it; li.appendChild(s); $('[data-slist]').appendChild(li); }
      $('[data-tomorrow]').textContent = info.tomorrow;
      m.classList.add('on');
    },
  };
  return ui;
}
