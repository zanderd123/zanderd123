// The journal: regulars to meet and moments to notice. Pure data + save/load.
import { REGULARS, STATIONARY } from './sim.js';

const fmt = (h) => { const h24 = Math.floor(h) % 24, m = Math.round((h % 1) * 60 / 5) * 5; return `${((h24 + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`; };

export const REGULAR_ENTRIES = [
  ...REGULARS.map((r) => ({ id: r.id, name: r.name, hint: `Usually around ${r.at.map(fmt).join(' and ')}.`, color: r.look.top })),
  ...STATIONARY.map((s) => ({ id: s.id, name: s.name, hint: `Out from ${fmt(s.from)} to ${fmt(s.to)}.`, color: s.look.top })),
];
REGULAR_ENTRIES.find((r) => r.id === 'biscuit').note = 'Biscuit is a corgi who has never once walked in a straight line.';
REGULAR_ENTRIES.find((r) => r.id === 'feld').note = 'Feeds the pigeons twice a day. They wait for him.';
REGULAR_ENTRIES.find((r) => r.id === 'headband').note = 'Runs in every weather. Waves at the bus driver.';
REGULAR_ENTRIES.find((r) => r.id === 'dot').note = 'Knows everyone on the block by name, and their business.';
REGULAR_ENTRIES.find((r) => r.id === 'nico').note = 'Delivers for the noodle bar. Always in a hurry, always smiling.';
REGULAR_ENTRIES.find((r) => r.id === 'mia').note = 'Picks a new balloon colour every day. Usually red.';
REGULAR_ENTRIES.find((r) => r.id === 'lena').note = 'Date night, every night. Still deciding where to eat.';
REGULAR_ENTRIES.find((r) => r.id === 'sal').note = 'Has sold pretzels on this corner for twenty-two years.';
REGULAR_ENTRIES.find((r) => r.id === 'marguerite').note = 'Plays the same song every evening. It is a good song.';

// Moments: tap someone while it's happening to remember it.
export const MOMENTS = [
  { id: 'sniff', title: 'Important smells', hint: 'Dogs have opinions about hydrants.', test: (p) => p.act === 'sniff' },
  { id: 'pretzel', title: "Pretzel o'clock", hint: "Someone stops at Sal's cart.", test: (p) => p.act === 'buy' },
  { id: 'tip', title: 'A dollar for a song', hint: 'Someone tips the busker.', test: (p) => p.act === 'coin' },
  { id: 'balloon', title: 'Balloon to space', hint: 'Kids, afternoons, a loose grip.', test: (p) => p.act === 'release' },
  { id: 'oranges', title: 'Oranges everywhere', hint: 'Heavy shopping bags give up.', test: (p) => p.act === 'drop' },
  { id: 'hat', title: 'The hat is winning', hint: 'Nice hats and a gust of wind.', test: (p) => p.act === 'chase' },
  { id: 'pigeons', title: 'The pigeon whisperer', hint: 'A bench, a regular, breadcrumbs.', test: (p) => p.act === 'sit' },
  { id: 'window', title: 'Window shopping', hint: 'Couples stop at the bakery cakes.', test: (p) => p.act === 'look' },
  { id: 'hangup', title: '"No, you hang up"', hint: 'Phone calls make people pace.', test: (p) => p.act === 'turn' },
  { id: 'bus', title: 'Made the bus', hint: 'Someone waiting at the stop when the 14 pulls in.', test: (p, S) => p.act === 'wait' && S.cars.some((c) => c.bus && c.stopped) },
  { id: 'trick', title: 'Almost landed it', hint: 'Skaters, mid-trick.', test: (p) => p.A?.pose === 'skate' && p.trick },
  { id: 'coffee', title: 'Second coffee', hint: 'The café tables outside the noodle bar.', test: (p) => p.act === 'cafe' },
  { id: 'fountain', title: 'A wish in the fountain', hint: 'Kids in the park, with a coin.', test: (p) => p.act === 'fountain' },
  { id: 'party', title: 'Karaoke survivors', hint: 'Late at night, in a group, singing.', test: (p) => p.arch === 'party' },
  { id: 'umbrella', title: 'Sharing an umbrella', hint: 'Couples on rainy days.', test: (p, S) => p.arch === 'couple' && S.weather === 'rain' },
  { id: 'snowday', title: 'First snow', hint: 'Kids on a snowy day.', test: (p, S) => p.kid && S.weather === 'snow' },
];

export function momentFor(p, S) { return MOMENTS.find((m) => m.test(p.follower || p, S)) || null; }

// ── save ─────────────────────────────────────────────────────────────────────
const KEY = 'tinytown.v1';
export function load() {
  const base = { day: 1, hour: 7.2, regulars: {}, moments: {}, sound: true, music: true };
  try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return base; }
}
export function save(state) { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: progress lasts this session */ } }
export function wipe() { try { localStorage.removeItem(KEY); } catch {} }

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Each day gets its own weather, deterministic from the day number. */
export function forecast(day) {
  const v = Math.abs(Math.sin(day * 12.9898) * 43758.5453) % 1;
  if (day === 1) return 'clear';
  return v < 0.55 ? 'clear' : v < 0.85 ? 'rain' : 'snow';
}
