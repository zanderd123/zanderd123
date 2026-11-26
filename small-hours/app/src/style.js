// Art-direction presets. Every renderer reads from one of these, so the three
// prototypes are the same game with different looks and transitions.
import { mix, rgb, hex, lerp } from './core.js';

export const STYLES = {
  // A — soft gradients, bloom, rain on glass, continuous camera zoom.
  dusk: {
    id: 'dusk', name: 'Dusk Realism', flat: false, pixel: 0, paper: false,
    transition: 'zoom', facadeDetail: 1, bloom: 1, font: "'Fraunces', Georgia, serif",
  },
  // B — the same scene rendered at low resolution, palette-quantized and dithered.
  pixel: {
    id: 'pixel', name: 'Lo-fi Pixel', flat: false, pixel: 4, paper: false,
    transition: 'iris', facadeDetail: 0.6, bloom: 0.6, font: "'Silkscreen', monospace",
  },
  // C — flat cut-paper shapes with drop shadows; buildings open like dollhouses.
  paper: {
    id: 'paper', name: 'Paper Dollhouse', flat: true, pixel: 0, paper: true,
    transition: 'cutaway', facadeDetail: 0.5, bloom: 0.5, font: "'Nunito', system-ui, sans-serif",
  },
};

/** Gradient helpers that collapse to flat fills for flat styles. */
export function linear(ctx, style, x0, y0, x1, y1, stops) {
  if (style.flat) return stops[Math.floor((stops.length - 1) / 2)][1];
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}
export function radial(ctx, style, x, y, r0, r1, stops) {
  if (style.flat) return stops[0][1];
  const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}
/** Paper style: crisp offset shadow under every cut-out shape. */
export function cut(ctx, style, on = true, depth = 1) {
  if (!style.paper) return;
  ctx.shadowColor = on ? 'rgba(20,15,40,0.35)' : 'transparent';
  ctx.shadowOffsetX = on ? 1.2 * depth : 0;
  ctx.shadowOffsetY = on ? 2 * depth : 0;
  ctx.shadowBlur = 0;
}

// Sky keyframes across the night: [hour, top, horizon].
const SKY = [
  [19.0, '#3b3570', '#f39a63'],
  [19.8, '#262a63', '#b25d7e'],
  [21.0, '#141a42', '#3a3b72'],
  [24.0, '#070b20', '#1b2150'],
  [27.5, '#0a1132', '#262c5c'],
  [28.8, '#26336b', '#9a6a8e'],
  [30.0, '#6a8cc8', '#f5b98c'],
];
export function skyAt(hour) {
  let i = 0;
  while (i < SKY.length - 2 && SKY[i + 1][0] <= hour) i++;
  const [h0, t0, b0] = SKY[i];
  const [h1, t1, b1] = SKY[i + 1];
  const k = Math.max(0, Math.min(1, (hour - h0) / (h1 - h0)));
  return { top: mix(t0, t1, k), bottom: mix(b0, b1, k) };
}
/** 0 at dusk/dawn, 1 in deep night — drives stars, window contrast, etc. */
export function darkness(hour) {
  if (hour < 21) return (hour - 19) / 2;
  if (hour > 28) return Math.max(0, (30 - hour) / 2);
  return 1;
}

// Pixel style palette (a warm/cool night palette) used for quantization.
export const PIXEL_PALETTE = [
  '#0b0a1a', '#151832', '#1f2650', '#2c3a72', '#3f5590', '#6a7fb8', '#a8b8dc',
  '#2a1b2e', '#4a2b3a', '#7a3b3e', '#a8553e', '#d4824a', '#f2b45a', '#ffe08a',
  '#fff6d6', '#3a4a3a', '#5a7a4a', '#8ab06a', '#6a4a6a', '#b06aa8', '#ff8ac8',
  '#5ad0e8', '#e8e0d0', '#8a7a6a', '#4a4650', '#6e6a70', '#9a948e', '#c4bcb0',
  '#5a3a2e', '#2e2a3a', '#7a6a8a', '#b88a6a',
].map(hex);

export { mix, rgb, lerp };
