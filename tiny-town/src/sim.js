// Street simulation. Everything lives in "street space":
//   x: 0 → L along the street       z: 0 (far side, across the road) → 1 (your side)
// Renderers project this however they like (perspective, top-down, iso, flat).
import { rng, clamp, lerp } from './core.js';

export const L = 2400; // ≈ 40 m of street; a person is 100 units tall
export const Z = { farWalk: 0.13, laneFar: 0.42, laneNear: 0.6, nearWalk: 0.87 };
export const FIX = {
  bench: { x: 720, z: 0.06 }, hydrant: { x: 1250, z: 0.79 }, busStop: { x: 960, z: 0.82 },
  busker: { x: 1580, z: 0.07 }, cart: { x: 360, z: 0.07 }, crosswalk: 2020,
  lamps: [170, 790, 1420, 2110], trees: [480, 1130, 1780, 2300],
  cafe: [2010, 2130, 2250], fountain: { x: 1320, z: 1.27 }, parkPath: 1.15, parkBenches: [560, 1880],
};
export const SHOPS = [
  { x0: 0, x1: 500, name: "Rosie's Bakery", color: '#e8a0a0', awn: '#c8504a', glow: '#ffd89a', closes: 19 },
  { x0: 500, x1: 960, name: 'Suds Laundromat', color: '#9ac0d8', awn: '#3a7ab0', glow: '#bfefff', closes: 24 },
  { x0: 960, x1: 1420, name: 'Bodega', color: '#e8d08a', awn: '#2f8a5a', glow: '#fff0b0', closes: 27 },
  { x0: 1420, x1: 1900, name: 'Spin Records', color: '#b0a0d0', awn: '#6a4aa0', glow: '#ff9ad8', closes: 22 },
  { x0: 1900, x1: 2400, name: 'Noodle Bar', color: '#f0b080', awn: '#b8402a', glow: '#ffb070', closes: 25 },
];

const SKIN = ['#f1c7a5', '#e0a985', '#c58a63', '#9c6644', '#6f4630', '#4b2f22'];
const HAIR = ['#2a1b14', '#4a2f1d', '#8a5a2b', '#c89a5a', '#e7d3a8', '#8a8a8a', '#b8432f', '#1b1b2a'];
const TOPS = ['#d9644a', '#4e7fb8', '#e0b04a', '#6aa36f', '#a26ac0', '#e8e0d0', '#2f3a4a', '#c75a7a', '#5fb3b3', '#8a5a3a'];
const PANTS = ['#2e3542', '#4a3b30', '#5b6b7d', '#2b2b2b', '#6b5a7a', '#7a6248', '#3a5a7a'];
const UMBR = ['#e0483a', '#2a5ab0', '#f0c040', '#2a2a32', '#3aa070', '#e070a0'];

// Archetypes. weight(hour) controls when they appear. `plan` builds the stops
// they'll make along the block. `lines` are the captions, keyed by action.
const ARCH = {
  commuter: {
    weight: (h) => peak(h, 8.4, 1) * 3 + peak(h, 18, 1.3) * 3 + 0.5, speed: [62, 78],
    hold: ['coffee', 'briefcase', 'phone', 'bag'],
    names: ['Very Important Coffee', 'Late For Something', 'Tuesday Energy', 'The Briefcase', 'Headphones Person'],
    lines: { walk: ['Walking like the meeting started five minutes ago.', 'Mouthing the words to whatever is in their headphones.', 'Has somewhere to be. Everyone has somewhere to be.'], buy: ['Buying a pretzel. A reward, probably.'], coin: ['Dropped a dollar in the guitar case without breaking stride.'], wait: ['Waiting for the bus. Checking the time again.'] },
  },
  dog: {
    weight: (h) => peak(h, 7.8, 1) * 2 + peak(h, 19, 1.5) * 2 + 0.4, speed: [34, 44], hold: ['leash'],
    names: ["The Dog's Assistant", 'Corgi Parent', 'Walked By A Greyhound'],
    lines: { walk: ['Being walked by the dog, technically.', 'Narrating the walk to the dog. The dog is listening.'], sniff: ['The dog has found the most important smell in the city.', 'Waiting, patiently, while the dog reads the news.'] },
  },
  jogger: {
    weight: (h) => peak(h, 7.2, 1) * 2 + peak(h, 19.5, 1) + 0.2, speed: [120, 150], hold: ['none'], pose: 'jog',
    names: ['Headband', 'Marathon Training', 'Running From Feelings'],
    lines: { walk: ['Running. Nobody is chasing them. Probably.', 'Day 41 of a new habit.'] },
  },
  couple: {
    weight: (h) => peak(h, 13, 3) + peak(h, 21, 2) * 1.5, speed: [30, 38], hold: ['hand'], pair: true,
    names: ['First Month', 'Married Forty Years', 'Arguing About Dinner'],
    lines: { walk: ['Holding hands like it is still the first month.', 'Deciding where to eat for the fourth time.'], look: ['Stopped to point at the cakes in the bakery window.', 'Stopped. Kissed. Kept walking.'] },
  },
  kid: {
    weight: (h) => peak(h, 15.8, 1.5) * 2 + peak(h, 11, 2) * 0.6, speed: [30, 36], hold: ['balloon'], kid: true,
    names: ['Balloon Kid', 'Tiny Explorer', 'Asked "why" 40 times today'],
    lines: { walk: ['A small person with an enormous balloon.', 'Holding a grown-up\'s hand and a balloon. Priorities.'], release: ['The balloon is going to space now.', 'Watching the balloon go. Being very brave about it.'], fountain: ['Making a wish. It is a secret. It is about a puppy.'] },
  },
  phone: {
    weight: (h) => 0.8, speed: [26, 34], hold: ['phone'],
    names: ['On A Call', 'Big News', 'Breaking Up, Possibly'],
    lines: { walk: ['On the phone. Has passed the bodega three times.', 'Saying "no, YOU hang up".'], turn: ['Turned around mid-sentence. Pacing.'] },
  },
  cyclist: {
    weight: (h) => peak(h, 12.5, 1.5) + peak(h, 19.5, 2) * 1.6 + 0.3, speed: [280, 340], hold: ['bike'], pose: 'bike', road: true,
    names: ['Dumpling Delivery', 'Bike Messenger', 'Fixie Enthusiast'],
    lines: { walk: ['Delivering someone\'s dinner. It smells like dumplings.', 'Riding no-handed, briefly. Showing off for nobody.'] },
  },
  elder: {
    weight: (h) => (peak(h, 10, 2) + peak(h, 15, 2)) * 0.5, speed: [32, 38], hold: ['cane'], seated: true,
    names: ['The Pigeon Whisperer', 'Has Lived Here Since 1974', 'Mr. Crossword'],
    lines: { walk: ['Taking the long way. There is no hurry.'], sit: ['Feeding the pigeons, who all know him by name.', 'Sitting on his bench. It is definitely his bench.'] },
  },
  skater: {
    weight: (h) => peak(h, 16.5, 2) + peak(h, 21, 1.5), speed: [190, 230], hold: ['board'], pose: 'skate',
    names: ['Almost Landed It', 'Skate Kid', 'Board Commuter'],
    lines: { walk: ['Attempting a trick. Attempting it again.', 'Gliding. Making it look easy.'] },
  },
  stroller: {
    weight: (h) => peak(h, 10.5, 2) * 1.5 + peak(h, 16.5, 2), speed: [28, 34], hold: ['stroller'],
    names: ['Do Not Stop Moving', 'Sleep-Deprived Hero', 'Stroller Pusher'],
    lines: { walk: ['Pushing a stroller. Baby is asleep. Do not stop moving.'] },
  },
  groceries: {
    weight: (h) => peak(h, 17.5, 2) + 0.2, speed: [36, 44], hold: ['bag'],
    names: ['Oranges Person', 'Big Shop', 'Forgot The Milk'],
    lines: { walk: ['Carrying more groceries than one person should.'], drop: ['Oranges everywhere. Chasing them into the gutter.', 'The bag gave up. So many oranges.'] },
  },
  hat: {
    weight: (h) => 0.25, speed: [44, 52], hold: ['hat'],
    names: ['Windy Day', 'Nice Hat', 'Formerly Had A Hat'],
    lines: { walk: ['Wearing a very nice hat.'], chase: ['Chasing a hat down the block. The hat is winning.'] },
  },
  party: {
    weight: (h) => (h > 22.5 ? 2.5 : 0), speed: [24, 32], hold: ['none'], group: 3, pose: 'sway',
    names: ['Birthday Crew', 'One More Bar', 'Karaoke Survivors'],
    lines: { walk: ['Singing. Not the same song. Not the same key.', 'Leaving the noodle bar loudly and happily.'] },
  },
  cafe: {
    weight: (h) => peak(h, 8.8, 1) * 1.2 + peak(h, 13, 1.5) * 1.5 + peak(h, 16.5, 1.5), speed: [40, 50], hold: ['coffee'],
    names: ['Second Coffee', 'Laptop Novelist', 'People-Watcher (Like You)', 'Croissant Enjoyer'],
    lines: { walk: ['Looking for a free table.'], cafe: ['Sitting outside with a coffee, watching people. Relatable.', 'Writing a novel. Has written one sentence.', 'Reading the paper, slowly, on purpose.'] },
  },
  mail: {
    weight: (h) => (h > 9.5 && h < 15 ? 0.7 : 0), speed: [30, 34], hold: ['mailbag'],
    names: ['The Mail Carrier', 'Knows Everyone'],
    lines: { walk: ['Delivering mail, and also gossip.'] },
  },
};

// Regulars appear at about the same time every day.
export const REGULARS = [
  { id: 'biscuit', arch: 'dog', at: [7.6, 18.4], name: 'Biscuit & her human', dog: '#c8904a', look: { skin: '#e0a985', hair: '#4a2f1d', top: '#e0b04a', pants: '#2e3542', hair2: 'bun' } },
  { id: 'feld', arch: 'elder', at: [9.4, 15.1], name: 'Mr. Feld', look: { skin: '#f1c7a5', hair: '#d8d8d8', top: '#7a5a3a', pants: '#5b6b7d', hair2: 'short' } },
  { id: 'headband', arch: 'jogger', at: [7.1, 19.6], name: 'Headband', look: { skin: '#9c6644', hair: '#1b1b2a', top: '#e0483a', pants: '#2b2b2b', hair2: 'short' } },
  { id: 'dot', arch: 'mail', at: [11.2], name: 'Dot, the mail carrier', look: { skin: '#c58a63', hair: '#2a1b14', top: '#3a5a8a', pants: '#3a5a8a', hair2: 'long' } },
  { id: 'nico', arch: 'cyclist', at: [12.4, 20.1], name: 'Nico (dumplings)', look: { skin: '#e0a985', hair: '#2a1b14', top: '#3aa070', pants: '#2e3542', hair2: 'short' } },
  { id: 'mia', arch: 'kid', at: [15.9], name: 'Mia & the balloon', look: { skin: '#6f4630', hair: '#1b1b2a', top: '#e070a0', pants: '#6b5a7a', hair2: 'curly' } },
  { id: 'lena', arch: 'couple', at: [21.2], name: 'Lena & Ray, date night', look: { skin: '#f1c7a5', hair: '#b8432f', top: '#2f3a4a', pants: '#2b2b2b', hair2: 'long' } },
];
export const STATIONARY = [
  { id: 'sal', kind: 'vendor', x: FIX.cart.x, z: FIX.cart.z, from: 9.5, to: 21, name: 'Sal, the pretzel man', line: 'Has sold two hundred pretzels today. Still smiling.', look: { skin: '#c58a63', hair: '#8a8a8a', top: '#e8e0d0', pants: '#4a3b30', hair2: 'bald' } },
  { id: 'marguerite', kind: 'busker', x: FIX.busker.x, z: FIX.busker.z, from: 16.5, to: 23.5, name: 'Marguerite, with guitar', line: 'Plays the same song every evening. It is a good song.', look: { skin: '#4b2f22', hair: '#1b1b2a', top: '#c8504a', pants: '#2e3542', hair2: 'curly' } },
];

function peak(h, at, w) { return Math.exp(-((h - at) ** 2) / (2 * w * w)); }
function lookFrom(r) {
  return { skin: r.pick(SKIN), hair: r.pick(HAIR), top: r.pick(TOPS), pants: r.pick(PANTS), hair2: r.pick(['short', 'long', 'bun', 'bald', 'curly']), umbrella: r.pick(UMBR) };
}

let NEXT_ID = 1;
export function createStreet(seed = 3) {
  return {
    r: rng(seed), peds: [], cars: [], birds: makeBirds(), props: [], hour: 7, weather: 'clear',
    spawnT: 0, carT: 0, busT: 20, firedRegulars: new Set(), sketches: [], spotted: new Set(),
  };
}
function makeBirds() {
  return Array.from({ length: 9 }, (_, i) => ({ x: FIX.bench.x - 120 + i * 30, z: 0.17 + (i % 3) * 0.025, hx: FIX.bench.x - 120 + i * 30, fly: 0, h: 0, ph: i }));
}

export function spawnPed(S, archId, opts = {}) {
  const a = ARCH[archId], r = S.r;
  const dir = opts.dir ?? (r() < 0.5 ? 1 : -1);
  const side = a.road ? (dir > 0 ? Z.laneNear + 0.12 : Z.laneFar - 0.12) : (opts.z ?? (r() < 0.5 ? Z.farWalk : Z.nearWalk) + r.range(-0.04, 0.04));
  const p = {
    id: NEXT_ID++, arch: archId, A: a, x: dir > 0 ? -100 : L + 100, z: side, dir,
    speed: r.range(...a.speed) * (S.weather === 'rain' ? 1.15 : S.weather === 'snow' ? 0.8 : 1),
    look: opts.look ? { umbrella: r.pick(UMBR), ...opts.look } : lookFrom(r),
    hold: opts.hold ?? r.pick(a.hold), act: 'walk', actT: 0, phase: r() * 6, moving: true,
    nickname: opts.name ?? r.pick(a.names), regular: opts.regular ?? null, line: null, seed: r.int(1, 1e6),
    umbrella: S.weather === 'rain' && !a.road && archId !== 'jogger' && r() < 0.8,
    scarf: S.weather === 'snow' || S.hour > 21 && r() < 0.3, plan: [], kid: !!a.kid,
    dogColor: opts.dog ?? r.pick(['#c8904a', '#2a2420', '#e8e0d0', '#8a6a4a', '#d0b080']),
  };
  // build the stops this person will make on the way past
  const along = (x) => ({ at: x });
  if (archId === 'dog') { p.z = Z.nearWalk - 0.02; p.plan.push({ ...along(FIX.hydrant.x), act: 'sniff', dur: r.range(3, 6) }); }
  if (archId === 'couple' && r() < 0.6) p.plan.push({ ...along(r.range(150, 420)), act: 'look', dur: 3.5 });
  if (archId === 'kid' && r() < 0.5) p.plan.push({ ...along(r.range(700, 1700)), act: 'release', dur: 5 });
  if (archId === 'phone') { p.plan.push({ ...along(r.range(800, 1600)), act: 'turn', dur: 0.6 }); p.turns = r.int(1, 3); }
  if (archId === 'elder') { p.z = Z.farWalk; p.plan.push({ ...along(FIX.bench.x), act: 'sit', dur: r.range(30, 60) }); }
  if (archId === 'groceries' && r() < 0.5) p.plan.push({ ...along(r.range(600, 1800)), act: 'drop', dur: 6 });
  if (archId === 'hat' && r() < 0.8) p.plan.push({ ...along((dir > 0 ? r.range(400, 1000) : r.range(1400, 2000))), act: 'chase', dur: 4 });
  if (archId === 'commuter') {
    if (p.z < 0.5 && r() < 0.35) p.plan.push({ ...along(FIX.cart.x + 18 * -dir), act: 'buy', dur: 4 });
    else if (p.z < 0.5 && r() < 0.3) p.plan.push({ ...along(FIX.busker.x + 24 * -dir), act: 'coin', dur: 2.2 });
    else if (p.z > 0.5 && r() < 0.35) { p.plan.push({ ...along(FIX.busStop.x + r.range(-20, 20)), act: 'wait', dur: 999 }); }
  }
  if (archId === 'cafe') { p.z = Z.farWalk; p.plan.push({ ...along(r.pick(FIX.cafe) + r.range(-20, 20)), act: 'cafe', dur: r.range(35, 80), seatZ: 0.035 }); }
  // some people take the path through the park on your side instead
  const parky = ['dog', 'stroller', 'kid', 'couple', 'jogger'].includes(archId);
  if (parky && !opts.z && (opts.park ?? r() < 0.4)) {
    p.z = FIX.parkPath + r.range(-0.02, 0.02); p.plan = [];
    if (archId === 'kid') p.plan.push({ ...along(FIX.fountain.x + 70 * -dir), act: 'fountain', dur: 5 });
    if (archId === 'dog') p.plan.push({ ...along(r.range(500, 1900)), act: 'sniff', dur: r.range(3, 6) });
  }
  // some walkers cross the street at the crosswalk
  if (!a.road && !p.plan.length && p.z < 1 && r() < 0.3) p.plan.push({ ...along(FIX.crosswalk), act: 'cross', dur: 5 });
  p.plan.sort((u, v) => (u.at - v.at) * dir);
  p.line = pickLine(p);
  S.peds.push(p);
  if (a.pair || a.group) {
    const n = a.group || 2;
    for (let i = 1; i < n; i++) {
      const q = { ...p, id: NEXT_ID++, look: lookFrom(r), follower: p, offset: -dir * (16 + i * 4) - i * 6 * dir, plan: [], hold: a.pair ? 'hand' : 'none', phase: p.phase + i * 1.3 };
      S.peds.push(q);
    }
  }
  return p;
}

function pickLine(p) {
  const pool = p.A.lines[p.act] || p.A.lines.walk;
  return pool[(p.seed + p.act.length) % pool.length];
}

export function setWeather(S, w) {
  S.weather = w;
  for (const p of S.peds) p.umbrella = w === 'rain' && !p.A?.road && p.arch !== 'jogger' && (p.seed % 5) > 0;
}

export function updateStreet(S, hour, dt, t) {
  S.hour = hour;
  const r = S.r;
  // ambient spawns, density follows the hour
  const total = Object.values(ARCH).reduce((s, a) => s + a.weight(hour), 0);
  const rate = (0.25 + total * 0.12) * (S.weather === 'rain' ? 0.7 : 1) * (hour > 24 ? 0.5 : 1);
  S.spawnT -= dt * rate;
  if (S.spawnT <= 0 && S.peds.length < 40) {
    S.spawnT = r.range(0.6, 1.6);
    let pick = r() * total;
    for (const [id, a] of Object.entries(ARCH)) { pick -= a.weight(hour); if (pick <= 0) { spawnPed(S, id); break; } }
  }
  // regulars
  for (const reg of REGULARS) for (const at of reg.at) {
    const key = `${reg.id}@${at}`;
    if (hour >= at && hour < at + 0.4 && !S.firedRegulars.has(key)) {
      S.firedRegulars.add(key);
      spawnPed(S, reg.arch, { name: reg.name, look: reg.look, regular: reg.id, dog: reg.dog });
    }
    if (hour < at) S.firedRegulars.delete(key); // new day
  }
  // stationary characters
  for (const st of STATIONARY) {
    const on = hour >= st.from && hour < st.to;
    let p = S.peds.find((q) => q.stationary === st.id);
    if (on && !p) S.peds.push({ id: NEXT_ID++, stationary: st.id, arch: st.kind, A: { lines: { walk: [st.line] } }, x: st.x, z: st.z, dir: 1, speed: 0, look: { umbrella: '#2a2a32', ...st.look }, hold: st.kind === 'busker' ? 'guitar' : 'none', act: st.kind, moving: false, phase: 0, nickname: st.name, regular: st.id, line: st.line, seed: 7, plan: [] });
    if (!on && p) S.peds.splice(S.peds.indexOf(p), 1);
  }

  for (const p of S.peds) {
    p.phase += dt * (p.speed / 7.5 + (p.moving ? 0 : 0));
    if (p.stationary) { p.actT += dt; continue; }
    if (p.follower) { // pairs & groups follow their leader
      const f = p.follower;
      p.x = f.x + p.offset; p.z = f.z + (p.offset > 0 ? 0.015 : -0.015) * 0; p.moving = f.moving; p.dir = f.dir; p.act = f.act === 'look' ? 'look' : 'walk';
      p.speed = f.speed; p.umbrella = f.umbrella && p.seed % 2 === 0; p.dead = f.dead; p.line = f.line;
      continue;
    }
    if (p.act !== 'walk') {
      p.actT += dt;
      const st = p.cur;
      p.moving = false;
      if (p.act === 'cross') {
        p.moving = true;
        const to = p.z0 < 0.5 ? Z.nearWalk : Z.farWalk;
        p.z = lerp(p.z0, to, clamp(p.actT / st.dur));
      } else if (p.act === 'chase') {
        p.moving = true; p.x += p.dir * p.speed * 2.4 * dt; p.hat.x += p.dir * (p.speed * 2.2 - p.actT * 8) * dt;
        p.hat.y = Math.abs(Math.sin(p.actT * 5)) * 14 * (1 - p.actT / st.dur) + 4;
        if (p.actT > st.dur) { p.hold = 'hat'; p.hat = null; }
      } else if (p.act === 'release' && p.balloon) {
        p.balloon.y += dt * 30; p.balloon.x += Math.sin(t + p.seed) * dt * 10;
      } else if (p.act === 'drop') {
        for (const o of p.oranges) { o.x += o.vx * dt; o.vx *= 0.97; o.z = Math.min(o.z + o.vz * dt, 0.98); }
      } else if (p.act === 'wait') {
        const bus = S.cars.find((c) => c.bus && c.stopped);
        if (bus) { p.boarding = (p.boarding || 0) + dt; if (p.boarding > 1.5) p.dead = true; }
      } else if (p.act === 'sit') {
        p.z = lerp(p.z, FIX.bench.z, clamp(dt * 3));
      } else if (st.seatZ !== undefined) {
        p.z = lerp(p.z, st.seatZ, clamp(dt * 3));
      }
      if (p.act !== 'wait' && p.actT >= st.dur) {
        if (p.act === 'turn' && p.turns-- > 0) { p.dir *= -1; p.plan.unshift({ at: p.x + p.dir * r.range(300, 600), act: 'turn', dur: 0.6 }); }
        if (p.act === 'sit' || st.seatZ !== undefined) p.z = Z.farWalk;
        p.act = 'walk'; p.line = pickLine(p); p.oranges = null;
      }
      continue;
    }
    // walking
    p.moving = true;
    p.x += p.dir * p.speed * dt;
    if (p.A.pose === 'skate') p.trick = (p.phase % 14) < 1.2;
    const nx = p.plan[0];
    if (nx && (p.dir > 0 ? p.x >= nx.at : p.x <= nx.at)) {
      p.plan.shift(); p.cur = nx; p.act = nx.act; p.actT = 0; p.line = pickLine(p); p.z0 = p.z;
      if (nx.act === 'chase') { p.hold = 'none'; p.hat = { x: p.x + p.dir * 10, y: 0 }; }
      if (nx.act === 'release') { p.balloon = { x: p.x + p.dir * 6, y: 0 }; p.hold = 'none'; }
      if (nx.act === 'drop') { p.oranges = Array.from({ length: 6 }, (_, i) => ({ x: p.x, vx: (r() - 0.5) * 160, z: p.z, vz: r() * 0.08 })); }
      if (nx.act === 'turn') { /* handled at end */ }
    }
    if (p.x < -120 || p.x > L + 120) p.dead = true;
  }
  S.peds = S.peds.filter((p) => !p.dead);

  updateCars(S, hour, dt);
  updateBirds(S, dt, t);
}

function updateCars(S, hour, dt) {
  const r = S.r;
  const traffic = 0.3 + peak(hour, 8.5, 1.2) + peak(hour, 18, 1.6) + (hour > 23 ? -0.15 : 0);
  S.carT -= dt * traffic;
  if (S.carT <= 0) {
    S.carT = r.range(2, 5);
    const dir = r() < 0.5 ? 1 : -1;
    const kind = r.pick(['car', 'car', 'car', 'taxi', 'van', 'hatch']);
    S.cars.push({ x: dir > 0 ? -300 : L + 300, z: dir > 0 ? Z.laneNear : Z.laneFar, dir, v: r.range(300, 380), kind, len: kind === 'van' ? 270 : 240, color: kind === 'taxi' ? '#f2c230' : r.pick(['#c84a3a', '#3a5a8a', '#e8e8e0', '#2a2a30', '#6a8a6a', '#8a6aa0', '#b0b0b8']) });
  }
  S.busT -= dt;
  if (S.busT <= 0 && hour > 6.5 && hour < 25) {
    S.busT = 45;
    S.cars.push({ x: -500, z: Z.laneNear, dir: 1, v: 260, kind: 'bus', bus: true, len: 520, color: '#2a7ac0', stopT: 0 });
  }
  for (const c of S.cars) {
    let target = c.kind === 'bus' ? 260 : 340;
    // brake for people in the crosswalk
    const ahead = c.x + c.dir * (c.len / 2 + 80);
    if (S.peds.some((p) => p.act === 'cross' && Math.abs(p.x - FIX.crosswalk) < 60 && Math.abs(ahead - FIX.crosswalk) < 90)) target = 0;
    // and for the car in front
    for (const o of S.cars) if (o !== c && o.z === c.z && (o.x - c.x) * c.dir > 0 && Math.abs(o.x - c.x) < (o.len + c.len) / 2 + 60) target = 0;
    if (c.bus) {
      if (!c.served && Math.abs(c.x - FIX.busStop.x) < 14) { c.stopped = true; c.stopT += dt; target = 0; if (c.stopT > 6) { c.stopped = false; c.served = true; } }
    }
    c.v += (target - c.v) * clamp(dt * (target < c.v ? 3 : 0.8));
    c.x += c.dir * c.v * dt;
  }
  S.cars = S.cars.filter((c) => c.x > -700 && c.x < L + 700);
}

function updateBirds(S, dt, t) {
  const feeder = S.peds.find((p) => p.act === 'sit');
  for (const b of S.birds) {
    const near = S.peds.some((p) => p.moving && Math.abs(p.x - b.x) < 70 && Math.abs(p.z - b.z) < 0.12 && p.act !== 'sit');
    if (near && b.fly <= 0) b.fly = 5 + (b.ph % 3);
    if (b.fly > 0) { b.fly -= dt; b.h = Math.min(160, b.h + dt * 200); b.x += Math.sin(t * 2 + b.ph) * dt * 90; }
    else { b.h = Math.max(0, b.h - dt * 120); const gx = feeder ? FIX.bench.x + 40 + (b.ph - 4) * 18 : b.hx; b.x += (gx - b.x) * clamp(dt * 0.8); }
    b.peck = b.h === 0 && Math.sin(t * 3 + b.ph * 2) > 0.6;
  }
}

/** Start a fresh day: clear the street, keep the RNG flowing. */
export function newDay(S) { S.peds = []; S.cars = []; S.firedRegulars.clear(); S.busT = 10; }

/** Light levels for shops & street lamps at a given hour. */
export function shopOpen(s, hour) { return hour >= 7.5 && hour < s.closes; }
export function lampsOn(hour) { return hour > 18.6 || hour < 7; }
