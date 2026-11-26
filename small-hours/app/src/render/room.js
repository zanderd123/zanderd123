// Interior renderer. Draws an apartment in a 300×380 "room space" that is
// fitted (cover) into any rectangle: a window at street distance, a dollhouse
// cell, or the full-screen peek view.
import { rng, rgb, mix } from '../core.js';
import { renderLight, lightColor } from '../sim.js';
import { linear, radial, cut } from '../style.js';
import { drawPerson, drawCat, roundRect } from './figure.js';

export const RW = 300, RH = 380, FLOOR = 300;

export function drawRoom(ctx, apt, x, y, w, h, t, style, opts = {}) {
  const s = Math.max(w / RW, h / RH);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(s, s);
  ctx.translate(-RW / 2, -RH / 2 - (opts.lift || 0));

  const act = apt.state.act;
  const lv = renderLight(apt, t);
  const r = rng(apt.seed);

  // walls & floor
  cut(ctx, style, false);
  ctx.fillStyle = linear(ctx, style, 0, 0, 0, FLOOR, [[0, rgb(mix(apt.wall, '#000', 0.12))], [1, apt.wall]]);
  ctx.fillRect(-20, -20, RW + 40, FLOOR + 20);
  if (r.chance(0.5)) { // wallpaper stripes
    ctx.fillStyle = rgb(mix(apt.wall, '#fff', 0.12));
    for (let i = 0; i < RW; i += 24) ctx.fillRect(i, 0, 8, FLOOR);
  }
  ctx.fillStyle = apt.floorColor;
  ctx.fillRect(-20, FLOOR, RW + 40, RH - FLOOR + 40);
  ctx.fillStyle = rgb(mix(apt.floorColor, '#000', 0.2));
  for (let i = FLOOR + 14; i < RH + 20; i += 16 + (i - FLOOR) * 0.2) ctx.fillRect(-20, i, RW + 40, 1.5);
  ctx.fillStyle = rgb(mix(apt.wall, '#000', 0.35));
  ctx.fillRect(-20, FLOOR - 8, RW + 40, 8);

  // decor that persists across activities
  cut(ctx, style, true);
  const frameX = r.range(30, 200), frameW = r.range(40, 70);
  ctx.fillStyle = '#5a4030'; ctx.fillRect(frameX, 70, frameW, frameW * 0.75);
  ctx.fillStyle = r.pick(['#8ab0c8', '#c88a6a', '#a8c08a', '#d8c08a']);
  ctx.fillRect(frameX + 5, 75, frameW - 10, frameW * 0.75 - 10);
  ctx.fillStyle = rgb(mix(apt.floorColor, '#a33', 0.3));
  ctx.beginPath(); ctx.ellipse(150, FLOOR + 34, 110, 12, 0, 0, Math.PI * 2); ctx.fill();

  const env = { t, apt, look: apt.resident.look, style, r };
  (ACTS[act] || ACTS.away)(ctx, env);
  cut(ctx, style, false);

  // lighting pass: darken by inverse light, tint by light color
  const lc = lightColor(apt, t);
  const lamp = LAMP[act] || [150, 60];
  const amb = Math.min(1, lv);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = rgb(mix(lc.some((v) => v > 0) ? lc : [120, 140, 200], [255, 255, 255], 0.35 + amb * 0.25));
  ctx.fillRect(-20, -20, RW + 40, RH + 40);
  ctx.globalCompositeOperation = 'source-over';
  const darkA = 0.82 - amb * 0.72;
  ctx.fillStyle = radial(ctx, style, lamp[0], lamp[1], 10, 340, [
    [0, `rgba(8,10,28,${Math.max(0, darkA - 0.25)})`], [1, `rgba(8,10,28,${Math.min(0.92, darkA + 0.12)})`],
  ]);
  if (style.flat) ctx.fillStyle = `rgba(8,10,28,${darkA})`;
  ctx.fillRect(-20, -20, RW + 40, RH + 40);
  if (amb > 0.05 && !style.flat) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = radial(ctx, style, lamp[0], lamp[1], 0, 120, [[0, rgb(lc, 0.2 * amb)], [1, rgb(lc, 0)]]);
    ctx.fillRect(lamp[0] - 130, lamp[1] - 130, 260, 260);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (act === 'sleep' || amb < 0.1) { // moonlight from the window we're looking through
    ctx.fillStyle = 'rgba(120,150,230,0.10)';
    ctx.beginPath(); ctx.moveTo(60, 0); ctx.lineTo(240, 0); ctx.lineTo(270, RH); ctx.lineTo(30, RH); ctx.fill();
  }
  ctx.restore();
}

// Where each activity's main light source sits in room space.
const LAMP = {
  read: [48, 120], tv: [262, 190], desk: [240, 175], cook: [180, 40], guitar: [60, 120],
  rock: [60, 120], paint: [150, 40], plants: [150, 40], dance: [150, 40], call: [150, 40],
  sleep: [255, 245], away: [150, 40],
};

// ── furniture helpers ────────────────────────────────────────────────────────
function floorLamp(ctx, x, on = true) {
  ctx.fillStyle = '#3a3030'; ctx.fillRect(x - 2, 130, 4, FLOOR - 130);
  ctx.fillRect(x - 14, FLOOR - 4, 28, 4);
  ctx.fillStyle = on ? '#f6d9a0' : '#a89070';
  ctx.beginPath(); ctx.moveTo(x - 20, 135); ctx.lineTo(x - 12, 105); ctx.lineTo(x + 12, 105); ctx.lineTo(x + 20, 135); ctx.fill();
}
function pendant(ctx, x) {
  ctx.fillStyle = '#2a2a2a'; ctx.fillRect(x - 1, 0, 2, 30);
  ctx.fillStyle = '#e8c070';
  ctx.beginPath(); ctx.arc(x, 40, 14, Math.PI, 0); ctx.fill();
}
function sofa(ctx, x, y, w, col) {
  ctx.fillStyle = rgb(mix(col, '#000', 0.25)); roundRect(ctx, x, y - 60, w, 40, 10); ctx.fill();
  ctx.fillStyle = col; roundRect(ctx, x - 6, y - 34, w + 12, 30, 8); ctx.fill();
  ctx.fillStyle = rgb(mix(col, '#000', 0.4)); ctx.fillRect(x + 4, y - 6, 6, 6); ctx.fillRect(x + w - 10, y - 6, 6, 6);
}
function notes(ctx, x, y, t, col = '#fff1c8') {
  ctx.fillStyle = col; ctx.font = 'bold 18px serif';
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.4 + i / 3) % 1;
    ctx.globalAlpha = Math.sin(k * Math.PI);
    ctx.fillText(i % 2 ? '♪' : '♫', x + Math.sin(k * 6 + i) * 12, y - k * 70);
  }
  ctx.globalAlpha = 1;
}
function steam(ctx, x, y, t) {
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.5 + i / 3) % 1;
    ctx.globalAlpha = Math.sin(k * Math.PI) * 0.8;
    ctx.beginPath(); ctx.moveTo(x - 8 + i * 8, y - k * 40);
    ctx.quadraticCurveTo(x - 8 + i * 8 + Math.sin(t * 2 + i) * 8, y - k * 40 - 12, x - 8 + i * 8, y - k * 40 - 22);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
const sin = Math.sin;

// ── activities ───────────────────────────────────────────────────────────────
const ACTS = {
  cook(ctx, { t, look, apt }) {
    pendant(ctx, 180);
    ctx.fillStyle = '#d8d0c0'; ctx.fillRect(150, FLOOR - 92, 160, 92); // counter
    ctx.fillStyle = '#8a7a6a'; ctx.fillRect(146, FLOOR - 98, 168, 8);
    ctx.fillStyle = '#e8e4dc'; ctx.fillRect(255, FLOOR - 190, 50, 190); // fridge
    ctx.fillStyle = '#b0aaa0'; ctx.fillRect(258, FLOOR - 140, 3, 20);
    ctx.fillStyle = '#5a6a7a'; ctx.fillRect(185, 100, 60, 40); // cabinet
    ctx.fillStyle = '#3a3a3a'; roundRect(ctx, 200, FLOOR - 122, 40, 26, 4); ctx.fill(); // pot
    steam(ctx, 220, FLOOR - 126, t);
    const stir = sin(t * 4);
    drawPerson(ctx, look, {
      x: 160, y: FLOOR - 70, dir: 1, lean: 0.05 + sin(t * 0.7) * 0.03, head: 0.15,
      armB: [0.9, 0.6], armF: [1.0 + stir * 0.15, 0.9 + stir * 0.2],
      hold: (c) => { c.fillStyle = '#c8a070'; c.fillRect(-2, -4, 4, 24); },
    });
    if (apt.hasCat) drawCat(ctx, 60, FLOOR + 2, t, '#4a3a40', false);
  },
  read(ctx, { t, look, apt }) {
    floorLamp(ctx, 48);
    ctx.fillStyle = '#6a4a3a'; ctx.fillRect(220, 140, 70, 160); // bookshelf
    for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) {
      ctx.fillStyle = ['#a84a3a', '#3a6a8a', '#d8b05a', '#5a8a5a', '#8a5a8a'][(i * 3 + j) % 5];
      ctx.fillRect(226 + j * 10, 150 + i * 38, 8, 30);
    }
    sofa(ctx, 80, FLOOR, 90, '#7a5a8a');
    const flip = (t % 7) < 0.5;
    drawPerson(ctx, look, {
      x: 105, y: FLOOR - 48, dir: 1, mode: 'sit', lean: -0.12, head: 0.35 + sin(t * 0.5) * 0.05,
      armB: [1.2, 0.9], armF: [1.1, flip ? 1.6 : 1.0],
      hold: (c) => { c.fillStyle = '#f4ead8'; c.fillRect(-2, -16, 18, 22); c.fillStyle = '#a03a3a'; c.fillRect(-4, -16, 3, 22); },
    });
    if (apt.hasCat) drawCat(ctx, 140, FLOOR - 50, t);
  },
  tv(ctx, { t, look, apt }) {
    ctx.fillStyle = '#3a2e28'; ctx.fillRect(225, FLOOR - 60, 75, 60);
    ctx.fillStyle = '#111'; ctx.fillRect(230, FLOOR - 140, 70, 78);
    const hue = (Math.floor(t * 0.7) * 67) % 360;
    ctx.fillStyle = `hsl(${hue},55%,${55 + sin(t * 9) * 8}%)`;
    ctx.fillRect(234, FLOOR - 136, 62, 70);
    ctx.fillStyle = `hsl(${(hue + 120) % 360},50%,40%)`;
    ctx.fillRect(240 + sin(t) * 10, FLOOR - 110, 22, 30);
    sofa(ctx, 30, FLOOR, 140, '#4a6a7a');
    drawPerson(ctx, look, {
      x: 90, y: FLOOR - 48, dir: 1, mode: 'sit', lean: -0.3, head: -0.1,
      armB: [0.4, 0.3], armF: [0.6, 1.0 + sin(t * 0.3) * 0.1],
      hold: (c) => { c.fillStyle = '#222'; c.fillRect(-3, -2, 6, 14); },
    });
    if (/&|sisters/.test(apt.resident.name)) {
      drawPerson(ctx, { ...look, shirt: '#c75a7a', hairStyle: 'long' }, { x: 140, y: FLOOR - 48, dir: 1, mode: 'sit', lean: -0.35, head: -0.2 }, 0.05);
    }
    if (apt.hasCat) drawCat(ctx, 60, FLOOR - 50, t);
  },
  desk(ctx, { t, look }) {
    ctx.fillStyle = '#7a5a40'; ctx.fillRect(170, FLOOR - 82, 130, 10);
    ctx.fillRect(178, FLOOR - 72, 6, 72); ctx.fillRect(288, FLOOR - 72, 6, 72);
    ctx.fillStyle = '#c8ccd4'; ctx.fillRect(205, FLOOR - 86, 50, 4); // laptop base
    ctx.save(); ctx.translate(250, FLOOR - 86); ctx.rotate(-0.25);
    ctx.fillStyle = '#c8ccd4'; ctx.fillRect(0, -42, 5, 42);
    ctx.fillStyle = '#bfe0ff'; ctx.fillRect(-1, -40, 3, 38); ctx.restore();
    ctx.fillStyle = '#e8e8e0'; ctx.fillRect(268, FLOOR - 100, 12, 14); steam(ctx, 274, FLOOR - 104, t * 0.6); // mug
    ctx.strokeStyle = '#333'; ctx.lineWidth = 3; // desk lamp
    ctx.beginPath(); ctx.moveTo(292, FLOOR - 82); ctx.lineTo(282, FLOOR - 130); ctx.lineTo(258, FLOOR - 140); ctx.stroke();
    ctx.fillStyle = '#d8c050'; ctx.beginPath(); ctx.arc(256, FLOOR - 136, 9, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#3a3a48'; ctx.fillRect(120, FLOOR - 50, 50, 8); ctx.fillRect(125, FLOOR - 110, 8, 64); ctx.fillRect(140, FLOOR - 42, 4, 42);
    const typing = sin(t * 18) * 0.06, think = (t % 9) > 7.5;
    drawPerson(ctx, look, {
      x: 145, y: FLOOR - 52, dir: 1, mode: 'sit', lean: 0.08, head: think ? -0.3 : 0.12,
      armB: [1.3, 0.5 + typing], armF: think ? [2.2, 2.4] : [1.35, 0.45 - typing],
    });
  },
  guitar(ctx, { t, look }) {
    floorLamp(ctx, 60);
    ctx.fillStyle = '#5a3a2a'; ctx.fillRect(130, FLOOR - 46, 40, 6); ctx.fillRect(134, FLOOR - 40, 4, 40); ctx.fillRect(162, FLOOR - 40, 4, 40);
    const strum = sin(t * 7);
    drawPerson(ctx, look, {
      x: 145, y: FLOOR - 48, dir: 1, mode: 'sit', lean: 0.1, head: 0.35,
      armB: [1.5, 0.3], armF: [0.6 + strum * 0.12, 1.5],
    });
    ctx.save(); ctx.translate(170, FLOOR - 74); ctx.rotate(-0.45);
    ctx.fillStyle = '#b8743a'; ctx.beginPath(); ctx.ellipse(0, 0, 22, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.arc(2, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6a4020'; ctx.fillRect(18, -3, 60, 6); ctx.fillRect(76, -5, 10, 10);
    ctx.restore();
    notes(ctx, 200, 150, t);
  },
  plants(ctx, { t, look }) {
    ctx.fillStyle = '#7a5a40'; ctx.fillRect(170, 190, 120, 6); ctx.fillRect(170, 240, 120, 6);
    for (let i = 0; i < 4; i++) for (const sy of [190, 240]) {
      const px = 180 + i * 28;
      ctx.fillStyle = '#b8603a'; ctx.fillRect(px, sy - 16, 16, 16);
      ctx.fillStyle = ['#4a8a4a', '#6aaa5a', '#3a7a5a'][i % 3];
      for (let l = 0; l < 4; l++) { ctx.beginPath(); ctx.ellipse(px + 8 + sin(l * 2 + i) * 7, sy - 22 - l * 5, 6, 10, sin(l + i + t * 0.6) * 0.5, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.fillStyle = '#c86a3a'; ctx.fillRect(40, FLOOR - 40, 34, 40); // big plant
    ctx.fillStyle = '#3a7a4a';
    for (let l = 0; l < 7; l++) { ctx.beginPath(); ctx.ellipse(57 + sin(l * 1.7) * 22, FLOOR - 60 - l * 14, 10, 22, sin(l * 1.3 + t * 0.4) * 0.6, 0, Math.PI * 2); ctx.fill(); }
    const tilt = (sin(t * 0.8) + 1) / 2;
    drawPerson(ctx, look, {
      x: 135, y: FLOOR - 70, dir: 1, head: 0.2,
      armB: [0.3, 0.3], armF: [1.2 + tilt * 0.3, 0.6],
      hold: (c) => {
        c.save(); c.rotate(-0.8 - tilt * 0.5);
        c.fillStyle = '#5a9ab8'; roundRect(c, -6, -10, 24, 16, 4); c.fill();
        c.fillRect(16, -6, 18, 3);
        c.restore();
      },
    });
    if (tilt > 0.6) {
      ctx.fillStyle = 'rgba(160,210,255,0.8)';
      for (let i = 0; i < 4; i++) ctx.fillRect(205 + i * 4, 170 + ((t * 80 + i * 9) % 20), 2, 4);
    }
  },
  dance(ctx, { t, look, apt }) {
    pendant(ctx, 150);
    const party = apt.light.kind === 'party';
    if (party) {
      ctx.fillStyle = '#cfd6e0'; ctx.beginPath(); ctx.arc(150, 50, 10, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 9; i++) {
        const a = t * 0.8 + i * 0.7;
        ctx.fillStyle = `hsla(${(i * 40 + t * 50) % 360},90%,70%,0.55)`;
        ctx.beginPath(); ctx.arc(150 + Math.cos(a) * 120, 140 + sin(a * 1.3) * 90, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
    const pair = /&|sisters/.test(apt.resident.name);
    const slow = apt.light.kind !== 'party';
    const sp = slow ? 1.2 : 5;
    const b = Math.abs(sin(t * sp)) * (slow ? 3 : 10);
    if (pair) {
      drawPerson(ctx, look, { x: 125, y: FLOOR - 70 - b, dir: 1, lean: sin(t * sp / 2) * 0.08, head: 0.1, armB: [1.4, 0.6], armF: [1.6, 0.4], step: sin(t * sp) * 0.3 });
      drawPerson(ctx, { ...look, shirt: slow ? '#e8d0a0' : '#5fb3b3', hairStyle: slow ? 'bun' : 'curly' }, { x: 175, y: FLOOR - 70 - b, dir: -1, lean: sin(t * sp / 2) * 0.08, head: 0.1, armB: [1.4, 0.6], armF: [1.6, 0.4], step: -sin(t * sp) * 0.3 });
    } else {
      drawPerson(ctx, look, {
        x: 150 + sin(t * 1.3) * 25, y: FLOOR - 70 - b, dir: sin(t * 0.6) > 0 ? 1 : -1, lean: sin(t * sp / 2) * 0.15,
        armB: [2.6 + sin(t * sp) * 0.4, 0.3], armF: [2.4 - sin(t * sp) * 0.4, 0.5], step: sin(t * sp) * 0.5, head: sin(t * sp) * 0.15,
      });
    }
    notes(ctx, 70, 160, t * (slow ? 1 : 2), party ? '#ffd0f0' : '#fff1c8');
  },
  sleep(ctx, { t, look, apt }) {
    ctx.fillStyle = '#5a4030'; ctx.fillRect(30, FLOOR - 120, 12, 120); // headboard
    ctx.fillStyle = '#e8e0d0'; ctx.fillRect(40, FLOOR - 50, 230, 34);
    ctx.fillStyle = '#5a4030'; ctx.fillRect(40, FLOOR - 16, 230, 16);
    ctx.fillStyle = '#f4f0e8'; roundRect(ctx, 46, FLOOR - 74, 46, 26, 10); ctx.fill(); // pillow
    ctx.fillStyle = look.skin; ctx.beginPath(); ctx.arc(80, FLOOR - 66, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = look.hair; ctx.beginPath(); ctx.arc(76, FLOOR - 70, 13, Math.PI * 0.6, Math.PI * 1.7); ctx.fill();
    const br = sin(t * 1.4) * 2.5;
    ctx.fillStyle = rgb(mix(look.shirt, '#fff', 0.2)); // blanket
    ctx.beginPath(); ctx.moveTo(88, FLOOR - 50); ctx.quadraticCurveTo(150, FLOOR - 92 - br, 262, FLOOR - 60); ctx.lineTo(270, FLOOR - 26); ctx.lineTo(88, FLOOR - 26); ctx.fill();
    ctx.fillStyle = '#4a3a30'; ctx.fillRect(272, FLOOR - 46, 26, 46); // nightstand
    if (apt.light.kind === 'night') { ctx.fillStyle = '#ffb060'; ctx.beginPath(); ctx.arc(285, FLOOR - 52, 5, 0, Math.PI * 2); ctx.fill(); }
    if (apt.hasCat) drawCat(ctx, 230, FLOOR - 66, t);
    ctx.fillStyle = 'rgba(230,236,255,0.85)'; ctx.font = 'bold 16px sans-serif';
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.25 + i / 3) % 1;
      ctx.globalAlpha = sin(k * Math.PI);
      ctx.fillText('z', 100 + k * 40 + i * 4, FLOOR - 90 - k * 60);
    }
    ctx.globalAlpha = 1;
  },
  away(ctx, { t, apt }) {
    sofa(ctx, 60, FLOOR, 120, '#6a6a5a');
    ctx.fillStyle = '#4a3a30'; ctx.fillRect(220, FLOOR - 30, 50, 30);
    if (apt.hasCat) drawCat(ctx, 150, FLOOR + 20, t, '#3a3038', false); // waiting by the window
  },
  call(ctx, { t, look }) {
    pendant(ctx, 150);
    sofa(ctx, 190, FLOOR, 100, '#8a6a4a');
    const pace = sin(t * 0.5);
    drawPerson(ctx, look, {
      x: 140 + pace * 60, y: FLOOR - 70, dir: Math.cos(t * 0.5) > 0 ? 1 : -1, step: sin(t * 3) * 0.4,
      head: -0.05 + sin(t * 2) * 0.05, armB: [0.2 + sin(t * 2.5) * 0.4, 0.8], armF: [2.4, 2.7],
      hold: (c) => { c.fillStyle = '#222'; c.fillRect(-4, -14, 8, 14); },
    });
  },
  rock(ctx, { t, look }) {
    floorLamp(ctx, 60);
    const a = sin(t * 1.1) * 0.08;
    ctx.save(); ctx.translate(150, FLOOR); ctx.rotate(a);
    ctx.strokeStyle = '#6a4a30'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -120, 120, Math.PI * 0.4, Math.PI * 0.6); ctx.stroke(); // rocker
    ctx.fillStyle = '#7a5a3a'; ctx.fillRect(-40, -54, 60, 8); ctx.fillRect(-44, -130, 8, 84);
    ctx.fillRect(-30, -46, 5, 40); ctx.fillRect(10, -46, 5, 40);
    drawPerson(ctx, look, {
      x: -15, y: -60, dir: 1, mode: 'sit', lean: -0.15, head: 0.45,
      armB: [1.3, 1.2], armF: [1.0, 1.5],
      hold: (c) => { c.fillStyle = '#f0e0f0'; c.beginPath(); c.ellipse(-4, -10, 16, 10, 0.5, 0, Math.PI * 2); c.fill(); c.fillStyle = look.skin; c.beginPath(); c.arc(8, -16, 6, 0, Math.PI * 2); c.fill(); },
    });
    ctx.restore();
    notes(ctx, 210, 170, t * 0.6);
  },
  paint(ctx, { t, look }) {
    pendant(ctx, 150);
    ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 5; // easel
    ctx.beginPath(); ctx.moveTo(210, FLOOR); ctx.lineTo(230, 110); ctx.lineTo(250, FLOOR); ctx.stroke();
    ctx.fillStyle = '#f4ecd8'; ctx.fillRect(195, 130, 70, 90);
    ctx.fillStyle = '#1f2650'; ctx.fillRect(199, 134, 62, 82); // the painting: this building!
    ctx.fillStyle = '#7b3d2f'; ctx.fillRect(212, 160, 36, 56);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
      ctx.fillStyle = (i * 7 + j * 3 + Math.floor(t / 3)) % 4 ? '#ffd27a' : '#2a1b2e';
      ctx.fillRect(216 + i * 11, 166 + j * 12, 6, 7);
    }
    const dab = Math.max(0, sin(t * 2.2));
    drawPerson(ctx, look, {
      x: 150, y: FLOOR - 70, dir: 1, head: 0.05, lean: dab * 0.06,
      armB: [0.6, 0.8], armF: [1.6 + dab * 0.25, 0.5 - dab * 0.3],
      hold: (c) => { c.fillStyle = '#c8a070'; c.fillRect(-1.5, -2, 3, 18); c.fillStyle = '#d84a5a'; c.fillRect(-2, 14, 4, 5); },
    });
  },
};
export const ACTIVITY_KEYS = Object.keys(ACTS);
