// Simulation: builds the street from content data and advances everyone's
// evening. Pure data — knows nothing about canvas or DOM.
import { rng, clamp, hex } from './core.js';
import {
  BUILDINGS, FEATURED, NAMES, LINES, ARCHETYPES, ACTIVITY_LIGHT, LIGHTS,
  SKIN, HAIR, SHIRTS, PANTS, WALLS,
} from './residents.js';

const UNIT = 'ABCDEFG';

function makeLook(r) {
  return {
    skin: r.pick(SKIN), hair: r.pick(HAIR), shirt: r.pick(SHIRTS),
    pants: r.pick(PANTS), hairStyle: r.pick(['short', 'long', 'bun', 'bald', 'curly']),
  };
}

function generateSchedule(r, name) {
  const arch = r.pick(['earlyBird', 'nightOwl', 'regular', 'regular', 'student', 'outLate', 'vacant']);
  return ARCHETYPES[arch].map(([at, acts]) => {
    const act = r.pick(acts);
    const line = r.pick(LINES[act]).replace('{n}', name);
    // jitter so the whole street doesn't switch at the same instant
    return [at + r.range(-0.4, 0.5), act, line];
  });
}

export function createWorld(seed = 7, buildingIds = null) {
  const defs = buildingIds ? BUILDINGS.filter((b) => buildingIds.includes(b.id)) : BUILDINGS;
  const buildings = defs.map((def) => {
    const r = rng(def.seed * 1000 + seed);
    const apts = [];
    for (let f = 0; f < def.floors; f++) {
      for (let c = 0; c < def.cols; c++) {
        const label = `${f + 2}${UNIT[c]}`; // floor 1 is the shop
        const key = `${def.id}-${label}`;
        const feat = FEATURED[key];
        const name = feat ? feat.name : r.pick(NAMES);
        const schedule = (feat ? feat.schedule : generateSchedule(r, name))
          .map(([at, act, line, light]) => ({ at, act, line, light: light ?? ACTIVITY_LIGHT[act] }))
          .sort((a, b) => a.at - b.at);
        apts.push({
          id: key, label, floor: f, col: c, building: def,
          featured: !!feat,
          resident: {
            name, age: feat ? feat.age : r.int(19, 78),
            blurb: feat ? feat.blurb : '', look: makeLook(r),
          },
          wall: r.pick(WALLS),
          floorColor: r.pick(['#8a6a4a', '#6b513a', '#a08060', '#5c4a3e', '#b59a7a']),
          hasCat: feat ? !!feat.cat : r.chance(0.18),
          dressing: r.pick(['curtains', 'curtains', 'blinds', 'bare', 'plant']),
          curtain: r.pick(['#b8574a', '#e3d2b3', '#5a7a6a', '#c9a24a', '#6a5a8a', '#d98a6a']),
          seed: r.int(1, 1e6),
          schedule,
          state: schedule[0],
          light: { level: 0, kind: 'off', flicker: 0 },
          visited: false,
        });
      }
    }
    return { def, apts };
  });
  return { buildings, apts: buildings.flatMap((b) => b.apts) };
}

export function entryAt(apt, hour) {
  let cur = apt.schedule[0];
  for (const e of apt.schedule) if (e.at <= hour) cur = e;
  return cur;
}

/** Advance lights toward each apartment's current activity. */
export function updateWorld(world, hour, dt) {
  for (const apt of world.apts) {
    const e = entryAt(apt, hour);
    const L = apt.light;
    if (e !== apt.state) {
      const wasOff = L.kind === 'off' || L.level < 0.05;
      apt.state = e;
      if (e.light !== 'off') {
        L.kind = e.light;
        // Fluorescents and TVs stutter on; lamps just bloom.
        if (wasOff && (e.light === 'cool' || e.light === 'tv')) L.flicker = 0.6;
      }
    }
    const target = e.light === 'off' ? 0 : e.light === 'night' ? 0.28 : 1;
    L.level += (target - L.level) * clamp(dt * 2.2);
    if (L.level < 0.01 && target === 0) L.kind = 'off';
    if (L.flicker > 0) L.flicker -= dt;
  }
}

/** The brightness actually rendered this frame (flicker + TV shimmer). */
export function renderLight(apt, t) {
  const L = apt.light;
  let lv = L.level;
  if (L.flicker > 0) lv *= Math.sin(t * 60 + apt.seed) > 0.2 ? 1 : 0.15;
  if (L.kind === 'tv') lv *= 0.78 + 0.22 * Math.sin(t * 7 + apt.seed) * Math.sin(t * 2.3);
  return lv;
}

/** Light color as [r,g,b]. Party lights cycle through the rainbow. */
export function lightColor(apt, t) {
  if (apt.light.kind === 'party') {
    const h = ((t * 0.35 + apt.seed / 97) % 1) * 6;
    const x = 1 - Math.abs((h % 2) - 1);
    const [r, g, b] = [[1, x, 0], [x, 1, 0], [0, 1, x], [0, x, 1], [x, 0, 1], [1, 0, x]][Math.floor(h) % 6];
    return [140 + r * 115, 110 + g * 120, 140 + b * 115];
  }
  return hex(LIGHTS[apt.light.kind] || '#000000');
}

export function isHome(apt) { return apt.state.act !== 'away'; }
