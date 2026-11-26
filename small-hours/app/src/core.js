// Core utilities: seeded randomness, the night clock, easing.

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

/**
 * The night runs from 7:00 PM (19.0) to 6:00 AM (30.0) in "night hours".
 * At speed 1, one real second = one game minute, so a full night ≈ 11 minutes.
 */
export class NightClock {
  constructor({ start = 19.0, end = 30.0, speed = 1 } = {}) {
    this.start = start; this.end = end; this.hour = start; this.speed = speed;
    this.paused = false;
  }
  tick(dt) {
    if (this.paused) return;
    this.hour = Math.min(this.end, this.hour + (dt * this.speed) / 60);
  }
  get done() { return this.hour >= this.end; }
  /** 0 at dusk → 1 at dawn. */
  get progress() { return (this.hour - this.start) / (this.end - this.start); }
  label() {
    const h24 = Math.floor(this.hour) % 24;
    const m = Math.floor((this.hour % 1) * 60);
    const h12 = ((h24 + 11) % 12) + 1;
    return `${h12}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
  }
}
