// DOM overlay shared by all four prototypes; each passes a theme.
const CSS = `
.ws{position:fixed;inset:0;pointer-events:none;font-family:var(--f);color:var(--ink);-webkit-font-smoothing:antialiased}
.ws *{box-sizing:border-box}
.ws button{pointer-events:auto;font:inherit;color:inherit;cursor:pointer;border:var(--bd);background:var(--btn);border-radius:var(--r);padding:6px 10px;font-size:13px;min-height:34px;min-width:34px}
.ws button[aria-pressed=true]{background:var(--acc);color:var(--acc-ink)}
.ws-top{position:absolute;top:0;left:0;right:0;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;padding:max(10px,env(safe-area-inset-top)) 12px 0;flex-wrap:wrap}
.ws-panel{background:var(--panel);border:var(--bd);border-radius:var(--r);box-shadow:var(--sh);backdrop-filter:blur(10px)}
.ws-brand{padding:7px 12px}.ws-brand b{display:block;font-size:16px}.ws-brand span{font-size:11.5px;opacity:.75}
.ws-ctrl{display:flex;gap:5px;align-items:center;padding:4px;pointer-events:auto}
.ws-clock{font-variant-numeric:tabular-nums;font-size:14px;padding:0 6px;min-width:78px;text-align:center}
.ws-hint{position:absolute;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);padding:8px 14px;font-size:13px;border-radius:999px;transition:opacity .6s;white-space:nowrap}
.ws-card{position:absolute;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translate(-50%,20px);opacity:0;transition:.4s cubic-bezier(.2,.8,.2,1);width:min(420px,calc(100% - 24px));padding:12px 14px}
.ws-card.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}
.ws-k{font-size:11px;letter-spacing:.06em;text-transform:uppercase;opacity:.65}
.ws-n{font-size:18px;margin:1px 0 3px}.ws-l{font-size:15px;line-height:1.4;margin:0 0 10px;font-style:var(--it)}
.ws-row{display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap}
.ws-bub{position:absolute;transform:translate(-50%,-100%);padding:4px 9px;font-size:12px;white-space:nowrap;border-radius:var(--r);transition:opacity .3s}
.ws-bub::after{content:'';position:absolute;left:50%;bottom:-6px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:var(--panel-solid)}
.ws-tally{position:absolute;right:12px;top:calc(max(10px,env(safe-area-inset-top)) + 100px);padding:6px 10px;font-size:12.5px}
.ws-strip{position:absolute;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom));display:flex;gap:8px;overflow-x:auto;pointer-events:auto;padding:4px}
.ws-strip canvas{flex:0 0 auto;background:#fbf6ea;border-radius:4px;box-shadow:0 2px 6px rgba(40,30,20,.3);transform:rotate(var(--rot))}
`;
export const THEMES = {
  window: `--f:'Fraunces',Georgia,serif;--ink:#f6ecdc;--panel:rgba(30,20,22,.62);--panel-solid:rgba(30,20,22,.85);--btn:rgba(255,255,255,.08);--bd:1px solid rgba(255,230,190,.18);--r:12px;--sh:0 8px 24px rgba(0,0,0,.3);--acc:#ffc37a;--acc-ink:#2a1a10;--it:italic`,
  topdown: `--f:'Silkscreen',monospace;--ink:#fff6d6;--panel:#151832;--panel-solid:#151832;--btn:#2c3a72;--bd:2px solid #6a7fb8;--r:0px;--sh:3px 3px 0 #0b0a1a;--acc:#f2b45a;--acc-ink:#0b0a1a;--it:normal`,
  iso: `--f:'Nunito',system-ui,sans-serif;--ink:#1f2a3a;--panel:rgba(255,255,255,.82);--panel-solid:rgba(255,255,255,.95);--btn:#eef2f6;--bd:1px solid rgba(30,40,60,.12);--r:16px;--sh:0 8px 22px rgba(20,30,60,.18);--acc:#ff7a59;--acc-ink:#fff;--it:normal`,
  sketch: `--f:'Caveat',cursive;--ink:#2b2a33;--panel:rgba(251,246,234,.94);--panel-solid:#fbf6ea;--btn:#f1e8d4;--bd:1.5px solid #2b2a33;--r:6px;--sh:2px 3px 0 rgba(43,42,51,.25);--acc:#c8603a;--acc-ink:#fff;--it:normal`,
};

export function createHud(theme, { title, subtitle, hint, actions = [], onSpeed, onWeather, onClose }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div');
  el.className = 'ws'; el.style.cssText = THEMES[theme];
  if (theme === 'sketch') el.style.fontSize = '18px';
  el.innerHTML = `
    <div class="ws-top">
      <div class="ws-panel ws-brand"><b>${title}</b><span>${subtitle}</span></div>
      <div class="ws-panel ws-ctrl">
        <span class="ws-clock">7:00 AM</span>
        <button data-speed="1" aria-pressed="true">1×</button><button data-speed="10">10×</button><button data-speed="60">60×</button>
        <button data-weather title="Weather">☀</button>
      </div>
    </div>
    <div class="ws-tally ws-panel" hidden></div>
    <div class="ws-bub ws-panel" style="opacity:0"></div>
    <div class="ws-hint ws-panel">${hint}</div>
    <div class="ws-card ws-panel" role="dialog" aria-label="Passer-by">
      <div class="ws-k"></div><div class="ws-n"></div><p class="ws-l"></p>
      <div class="ws-row"><button data-close>Let them go</button><span class="ws-acts"></span></div>
    </div>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const sp = [...el.querySelectorAll('[data-speed]')];
  sp.forEach((b) => (b.onclick = () => { sp.forEach((x) => x.setAttribute('aria-pressed', x === b)); onSpeed(+b.dataset.speed); }));
  const W = ['clear', 'rain', 'snow'], icon = { clear: '☀', rain: '☂', snow: '❄' };
  let wi = 0;
  $('[data-weather]').onclick = () => { wi = (wi + 1) % 3; $('[data-weather]').textContent = icon[W[wi]]; onWeather(W[wi]); };
  $('[data-close]').onclick = onClose;
  const acts = $('.ws-acts');
  for (const a of actions) { const b = document.createElement('button'); b.textContent = a.label; b.onclick = a.onClick; b.style.marginLeft = '6px'; acts.appendChild(b); a.el = b; }

  return {
    el,
    clock: (s) => ($('.ws-clock').textContent = s),
    weather: (w) => { wi = W.indexOf(w); $('[data-weather]').textContent = icon[w]; },
    hint: (s) => { const h = $('.ws-hint'); h.style.opacity = s ? 1 : 0; if (s) h.textContent = s; },
    tally: (s) => { const t = $('.ws-tally'); t.hidden = !s; if (s) t.textContent = s; },
    card(p, kicker) {
      const c = $('.ws-card');
      if (!p) { c.classList.remove('on'); return; }
      $('.ws-k').textContent = kicker;
      $('.ws-n').textContent = p.nickname;
      $('.ws-l').textContent = p.line;
      c.classList.add('on');
    },
    bubble(pos, text) {
      const b = $('.ws-bub');
      if (!pos) { b.style.opacity = 0; return; }
      b.style.opacity = 1; b.textContent = text; b.style.left = pos.x + 'px'; b.style.top = pos.y + 'px';
    },
    cardVisible: () => $('.ws-card').classList.contains('on'),
  };
}
