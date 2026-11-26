// DOM overlay: clock, speed, captions, toasts and the dawn recap.
// Kept outside the canvas so text stays crisp in every art style.

const CSS = `
.sh{position:fixed;inset:0;pointer-events:none;font-family:var(--sh-font);color:var(--sh-ink);-webkit-font-smoothing:antialiased}
.sh *{box-sizing:border-box}
.sh button{pointer-events:auto;font:inherit;color:inherit;cursor:pointer;border:var(--sh-border);background:var(--sh-btn);border-radius:var(--sh-r);padding:7px 11px;font-size:13px;min-height:34px}
.sh button:hover{filter:brightness(1.15)} .sh button[aria-pressed=true]{background:var(--sh-accent);color:var(--sh-accent-ink)}
.sh-top{position:absolute;top:0;left:0;right:0;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;padding:max(12px,env(safe-area-inset-top)) 16px 0;flex-wrap:wrap}
.sh-brand{background:var(--sh-panel);border:var(--sh-border);border-radius:var(--sh-r);padding:8px 12px;backdrop-filter:blur(10px);box-shadow:var(--sh-shadow)}
.sh-brand b{display:block;font-size:17px;letter-spacing:.01em}.sh-brand span{font-size:11.5px;opacity:.75}
.sh-ctrl{display:flex;gap:6px;align-items:center;background:var(--sh-panel);border:var(--sh-border);border-radius:var(--sh-r);padding:5px;backdrop-filter:blur(10px);box-shadow:var(--sh-shadow);pointer-events:auto}
.sh-clock{font-variant-numeric:tabular-nums;font-size:15px;padding:0 8px;min-width:86px;text-align:center}
.sh-hint{position:absolute;left:50%;bottom:calc(28px + env(safe-area-inset-bottom));transform:translateX(-50%);background:var(--sh-panel);border:var(--sh-border);border-radius:999px;padding:9px 16px;font-size:13px;transition:opacity .6s;box-shadow:var(--sh-shadow);white-space:nowrap}
.sh-card{position:absolute;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));transform:translate(-50%,24px);opacity:0;transition:.45s cubic-bezier(.2,.8,.2,1);width:min(440px,calc(100% - 32px));background:var(--sh-panel);border:var(--sh-border);border-radius:calc(var(--sh-r) * 1.6);padding:14px 16px;box-shadow:var(--sh-shadow);backdrop-filter:blur(14px)}
.sh-card.on{opacity:1;transform:translate(-50%,0);pointer-events:auto}
.sh-where{font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.65}
.sh-name{font-size:19px;margin:2px 0 4px}.sh-name small{font-size:13px;opacity:.6;margin-left:6px}
.sh-line{font-size:15px;line-height:1.4;font-style:var(--sh-italic);margin:0 0 4px;min-height:42px}
.sh-blurb{font-size:12.5px;opacity:.65;margin:0 0 10px}
.sh-row{display:flex;gap:8px;justify-content:space-between}
.sh-toast{position:absolute;left:50%;top:84px;transform:translateX(-50%);background:var(--sh-panel);border:var(--sh-border);border-radius:var(--sh-r);padding:8px 14px;font-size:13px;opacity:0;transition:opacity .4s;box-shadow:var(--sh-shadow)}
.sh-recap{position:absolute;inset:0;display:grid;place-items:center;background:rgba(10,10,25,.45);opacity:0;transition:opacity .8s}
.sh-recap.on{opacity:1;pointer-events:auto}
.sh-recap>div{width:min(420px,calc(100% - 32px));max-height:80vh;overflow:auto;background:var(--sh-panel);border:var(--sh-border);border-radius:calc(var(--sh-r)*1.6);padding:20px;box-shadow:var(--sh-shadow)}
.sh-recap h2{margin:0 0 4px;font-size:22px}.sh-recap ul{padding:0;list-style:none;margin:12px 0 16px}
.sh-recap li{padding:8px 0;border-top:1px solid var(--sh-rule);font-size:13.5px;line-height:1.4}
.sh-recap li b{display:block;font-size:12px;opacity:.7}
`;

const THEMES = {
  dusk: `--sh-font:'Fraunces',Georgia,serif;--sh-ink:#f6ecdc;--sh-panel:rgba(20,18,40,.62);--sh-btn:rgba(255,255,255,.08);--sh-border:1px solid rgba(255,230,190,.16);--sh-r:12px;--sh-shadow:0 10px 30px rgba(0,0,0,.35);--sh-accent:#ffc37a;--sh-accent-ink:#2a1a10;--sh-italic:italic;--sh-rule:rgba(255,255,255,.1)`,
  pixel: `--sh-font:'Silkscreen',monospace;--sh-ink:#fff6d6;--sh-panel:#151832;--sh-btn:#2c3a72;--sh-border:2px solid #6a7fb8;--sh-r:0px;--sh-shadow:4px 4px 0 #0b0a1a;--sh-accent:#f2b45a;--sh-accent-ink:#0b0a1a;--sh-italic:normal;--sh-rule:#2c3a72`,
  paper: `--sh-font:'Nunito',system-ui,sans-serif;--sh-ink:#2f2a3a;--sh-panel:#fbf4e6;--sh-btn:#efe3cc;--sh-border:1px solid #e2d3b8;--sh-r:14px;--sh-shadow:0 3px 0 rgba(60,40,30,.18),0 12px 24px rgba(30,20,40,.25);--sh-accent:#e8806a;--sh-accent-ink:#fff;--sh-italic:normal;--sh-rule:#eadcc2`,
};

export function createHud(styleId, { title, subtitle, onSpeed, onRain, onBack, onNext, onRestart }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div');
  el.className = 'sh'; el.style.cssText = THEMES[styleId];
  el.innerHTML = `
    <div class="sh-top">
      <div class="sh-brand"><b>${title}</b><span>${subtitle}</span></div>
      <div class="sh-ctrl">
        <span class="sh-clock" aria-live="off">7:00 PM</span>
        <button data-speed="1" aria-pressed="true" title="Real-ish time">1×</button>
        <button data-speed="10" title="Faster">10×</button>
        <button data-speed="60" title="Whole night in ~11s">60×</button>
        <button data-rain aria-pressed="false" title="Rain">☂</button>
      </div>
    </div>
    <div class="sh-hint">Tap a glowing window</div>
    <div class="sh-toast"></div>
    <div class="sh-card" role="dialog" aria-label="Apartment">
      <div class="sh-where"></div>
      <div class="sh-name"></div>
      <p class="sh-line"></p>
      <p class="sh-blurb"></p>
      <div class="sh-row"><button data-back>← Street</button><button data-next>Next window →</button></div>
    </div>
    <div class="sh-recap"><div>
      <div class="sh-where">Dawn</div><h2>The building is waking up.</h2>
      <p class="sh-blurb" style="margin:0">Tonight you kept company with:</p>
      <ul></ul>
      <button data-restart>Watch another night</button>
    </div></div>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s);
  const speedBtns = [...el.querySelectorAll('[data-speed]')];
  speedBtns.forEach((b) => b.onclick = () => {
    speedBtns.forEach((x) => x.setAttribute('aria-pressed', x === b)); onSpeed(+b.dataset.speed);
  });
  $('[data-rain]').onclick = (e) => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); onRain(on); };
  $('[data-back]').onclick = onBack; $('[data-next]').onclick = onNext; $('[data-restart]').onclick = onRestart;
  let toastT = 0;

  return {
    el,
    clock(label) { $('.sh-clock').textContent = label; },
    hint(text) { const h = $('.sh-hint'); if (text) { h.textContent = text; h.style.opacity = 1; } else h.style.opacity = 0; },
    toast(text) { const t = $('.sh-toast'); t.textContent = text; t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => t.style.opacity = 0, 2200); },
    card(apt, { mode = 'room' } = {}) {
      const c = $('.sh-card');
      if (!apt) { c.classList.remove('on'); return; }
      if (mode === 'building') {
        $('.sh-where').textContent = 'Dollhouse view';
        $('.sh-name').innerHTML = apt.name;
        $('.sh-line').textContent = 'The front wall is off. Tap any room to look closer.';
        $('.sh-blurb').textContent = '';
        $('[data-next]').style.visibility = 'hidden';
      } else {
        const r = apt.resident;
        $('.sh-where').textContent = `${apt.building.name} · ${apt.label}`;
        $('.sh-name').innerHTML = `${r.name}<small>${r.age}</small>`;
        $('.sh-line').textContent = apt.state.line;
        $('.sh-blurb').textContent = r.blurb;
        $('[data-next]').style.visibility = 'visible';
      }
      c.classList.add('on');
    },
    recap(list) {
      const r = $('.sh-recap');
      if (!list) { r.classList.remove('on'); return; }
      $('.sh-recap ul').innerHTML = list.length
        ? list.map((a) => `<li><b>${a.building.name} · ${a.label}</b>${a.state.line}</li>`).join('')
        : '<li>Nobody, this time. The windows will be here tomorrow.</li>';
      r.classList.add('on');
    },
  };
}
