// Post-processing: pixel quantize + dither (top-down), paper grain (sketch),
// tilt-shift blur (iso), vignette (window).
import { hex } from './core.js';

const PIXEL_PALETTE = [
  '#0b0a1a', '#151832', '#1f2650', '#2c3a72', '#3f5590', '#6a7fb8', '#a8b8dc',
  '#2a1b2e', '#4a2b3a', '#7a3b3e', '#a8553e', '#d4824a', '#f2b45a', '#ffe08a',
  '#fff6d6', '#3a4a3a', '#5a7a4a', '#8ab06a', '#6a4a6a', '#b06aa8', '#ff8ac8',
  '#5ad0e8', '#e8e0d0', '#8a7a6a', '#4a4650', '#6e6a70', '#9a948e', '#c4bcb0',
  '#5a3a2e', '#2e2a3a', '#7a6a8a', '#b88a6a',
].map(hex);

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v / 16 - 0.5) * 22);
let LUT = null;
function buildLut() {
  LUT = new Uint8Array(32 * 32 * 32 * 3);
  for (let r = 0; r < 32; r++) for (let g = 0; g < 32; g++) for (let b = 0; b < 32; b++) {
    let best = 0, bd = Infinity;
    const R = r * 8 + 4, G = g * 8 + 4, B = b * 8 + 4;
    for (let i = 0; i < PIXEL_PALETTE.length; i++) {
      const [pr, pg, pb] = PIXEL_PALETTE[i];
      const d = (R - pr) ** 2 * 0.3 + (G - pg) ** 2 * 0.59 + (B - pb) ** 2 * 0.11;
      if (d < bd) { bd = d; best = i; }
    }
    const o = (r * 1024 + g * 32 + b) * 3;
    LUT.set(PIXEL_PALETTE[best], o);
  }
}
const c5 = (v) => (v < 0 ? 0 : v > 255 ? 31 : v >> 3);

export function quantize(ctx, w, h) {
  if (!LUT) buildLut();
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, k = BAYER[(y & 3) * 4 + (x & 3)];
    const o = (c5(d[i] + k) * 1024 + c5(d[i + 1] + k) * 32 + c5(d[i + 2] + k)) * 3;
    d[i] = LUT[o]; d[i + 1] = LUT[o + 1]; d[i + 2] = LUT[o + 2];
  }
  ctx.putImageData(img, 0, 0);
}

let grain = null;
export function paperGrain(ctx, w, h) {
  if (!grain) {
    grain = document.createElement('canvas'); grain.width = grain.height = 160;
    const g = grain.getContext('2d'), im = g.createImageData(160, 160);
    for (let i = 0; i < im.data.length; i += 4) {
      const v = 200 + Math.random() * 55; im.data[i] = v; im.data[i + 1] = v * 0.97; im.data[i + 2] = v * 0.9; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.5;
  ctx.fillStyle = ctx.createPattern(grain, 'repeat'); ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function vignette(ctx, w, h, k = 0.55) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(4,4,14,${k})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

/** Tilt-shift: blur the top and bottom of the frame so the street reads as a
 *  miniature. Blurred at quarter resolution, which is both cheaper and softer. */
let tsCanvas = null;
export function tiltShift(ctx, canvas, band = 0.32) {
  tsCanvas ??= document.createElement('canvas');
  const W = Math.ceil(canvas.width / 4), H = Math.ceil(canvas.height / 4);
  if (tsCanvas.width !== W || tsCanvas.height !== H) { tsCanvas.width = W; tsCanvas.height = H; }
  const t = tsCanvas.getContext('2d');
  t.globalCompositeOperation = 'copy'; t.filter = `blur(${Math.max(1, Math.round(H / 260))}px) saturate(1.15)`;
  t.drawImage(canvas, 0, 0, W, H); t.filter = 'none';
  t.globalCompositeOperation = 'destination-in';
  const g = t.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(band, 'rgba(0,0,0,0)'); g.addColorStop(1 - band * 0.8, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
  t.fillStyle = g; t.fillRect(0, 0, W, H);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(tsCanvas, 0, 0, canvas.width, canvas.height); ctx.restore();
}
