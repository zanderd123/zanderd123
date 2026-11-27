// Core utilities: seeded randomness, the day clock, easing, colour, sky.

/** Deterministic PRNG so the same building is generated every launch. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  const next = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + next() * (hi - lo);
  next.int = (lo, hi) => Math.floor(next.range(lo, hi + 1));
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.chance = (p) => next() < p;
  return next;
}

export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = {
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t * t,
};

/** Hex → [r,g,b] and back, plus mixing, used everywhere for lighting. */
export function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgb([r, g, b], a = 1) {
  return a >= 1
    ? `rgb(${r | 0},${g | 0},${b | 0})`
    : `rgba(${r | 0},${g | 0},${b | 0},${a})`;
}
export function mix(c1, c2, t) {
  const a = typeof c1 === 'string' ? hex(c1) : c1;
  const b = typeof c2 === 'string' ? hex(c2) : c2;
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/** Day clock: 7 AM (7.0) → 2 AM (26.0). Speed 1 = one game minute per real second. */
export class DayClock {
  constructor({ start = 7, end = 26, speed = 1 } = {}) { Object.assign(this, { start, end, hour: start, speed }); }
  tick(dt) { this.hour += (dt * this.speed) / 60; if (this.hour >= this.end) this.hour = this.start + (this.hour - this.end); }
  label() {
    const h24 = Math.floor(this.hour) % 24, m = Math.floor((this.hour % 1) * 60);
    return `${((h24 + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
  }
}

// Sky + ambient light across the day: [hour, skyTop, skyBottom, ambientTint, darkness]
const DAY = [
  [6.0, '#2a3060', '#d88a7a', '#8a8ab0', 0.65],
  [7.5, '#7aa6d8', '#f4c8a0', '#e8d8d0', 0.15],
  [10, '#6aa8e8', '#cfe4f4', '#ffffff', 0],
  [15, '#78acdf', '#e4ecf0', '#fff6ea', 0],
  [17.8, '#5a7ec0', '#f4b878', '#ffd8b0', 0.08],
  [19.2, '#3b3570', '#f08a63', '#d8a0a0', 0.35],
  [20.4, '#1a1f4c', '#5a4a7a', '#8a88b8', 0.62],
  [22, '#0a0f28', '#1e2450', '#6a72a8', 0.78],
  [26.1, '#070b20', '#1a2048', '#6a72a8', 0.8],
];
export function dayAt(hour) {
  let i = 0;
  while (i < DAY.length - 2 && DAY[i + 1][0] <= hour) i++;
  const a = DAY[i], b = DAY[i + 1];
  const k = clamp((hour - a[0]) / (b[0] - a[0]));
  return { top: mix(a[1], b[1], k), bottom: mix(a[2], b[2], k), tint: mix(a[3], b[3], k), dark: lerp(a[4], b[4], k) };
}

/** Cheap 1-D value noise for wobbly ink lines. */
export function wobble(seed, i) { const s = Math.sin(seed * 127.1 + i * 311.7) * 43758.5453; return s - Math.floor(s) - 0.5; }
