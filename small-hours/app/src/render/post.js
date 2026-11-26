// Post-processing: palette quantization with ordered dithering (pixel style),
// paper grain (paper style), vignette (dusk style).
import { PIXEL_PALETTE } from '../style.js';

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
