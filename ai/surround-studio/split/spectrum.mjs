// Sound to spectrum and back, 4096 samples at a time, for the splitter. Left and right travel together as one complex signal.
import { FRAMES, BANDS } from './unet.mjs';
export const SIZE = 4096, HOP = 1024, SHARED = 32, STRIDE = FRAMES - SHARED, STEMS = ['vocals', 'drums', 'bass', 'other'];
const HALF = SIZE / 2, PAD = SIZE - HOP, hann = Float64Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / SIZE)), cos = Float64Array.from({ length: HALF }, (_, i) => Math.cos(2 * Math.PI * i / SIZE)), sin = Float64Array.from({ length: HALF }, (_, i) => Math.sin(2 * Math.PI * i / SIZE));
const flip = Uint16Array.from({ length: SIZE }, (_, i) => { let r = 0; for (let b = 0; b < 12; b++) r |= ((i >> b) & 1) << (11 - b); return r; });
export function fft(re, im, back) {
  for (let i = 0; i < SIZE; i++) { const j = flip[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= SIZE; len <<= 1) { const h = len >> 1, step = SIZE / len; for (let i = 0; i < SIZE; i += len) for (let k = 0, w = 0; k < h; k++, w += step) { const c = cos[w], s = back ? sin[w] : -sin[w], a = i + k, b = a + h, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
export function createSplitter(left, right) {
  const length = left.length, frames = Math.ceil((PAD + length) / HOP), parts = Math.max(1, Math.ceil((frames - SHARED) / STRIDE)), re = new Float64Array(SIZE), im = new Float64Array(SIZE);
  const out = STEMS.map(() => [new Float32Array(length), new Float32Array(length)]), carry = STEMS.map(() => null), or = new Float64Array(SIZE), oi = new Float64Array(SIZE), total = new Float64Array(2 * BANDS);
  const read = (f) => { const at = f * HOP - PAD; for (let i = 0; i < SIZE; i++) { const j = at + i, w = hann[i]; re[i] = j >= 0 && j < length ? left[j] * w : 0; im[i] = j >= 0 && j < length ? right[j] * w : 0; } fft(re, im, false); };
  // loudness of both ears in one part of the song: FRAMES x BANDS x 2
  const look = (part) => { const m = new Float32Array(FRAMES * BANDS * 2); for (let f = 0; f < FRAMES; f++) { if (part * STRIDE + f >= frames) break; read(part * STRIDE + f); for (let k = 0, o = f * BANDS * 2; k < BANDS; k++, o += 2) { const q = k ? SIZE - k : 0, a = re[k], b = im[k], c = re[q], d = im[q]; m[o] = 0.5 * Math.hypot(a + c, b - d); m[o + 1] = 0.5 * Math.hypot(b + d, a - c); } } return m; };
  // Shares every frequency out between the stems by how strongly each network claims it. The shares add up to one, so the
  // stems add up to the song. Neighboring parts fade into each other over SHARED frames.
  const share = (part, guess) => {
    const last = part === parts - 1, from = part * STRIDE, stop = Math.min(frames - from, last ? FRAMES : STRIDE), row = BANDS * 2, m = new Float32Array(row), avg = [0, 0];
    if (part) for (let f = 0; f < SHARED; f++) { const k = (f + 0.5) / SHARED; guess.forEach((g, s) => { const c = carry[s]; for (let i = f * row, e = i + row; i < e; i++) g[i] = g[i] * k + c[i] * (1 - k); }); }
    guess.forEach((g, s) => { carry[s] = g.slice(STRIDE * row); });
    for (let f = 0; f < stop; f++) {
      const at = f * row; total.fill(1e-10); for (const g of guess) for (let i = 0; i < row; i++) total[i] += g[at + i] * g[at + i]; read(from + f); const base = (from + f) * HOP - PAD;
      guess.forEach((g, s) => {
        avg[0] = avg[1] = 0; for (let i = 0; i < row; i++) { const v = (g[at + i] * g[at + i] + 1e-10 / 4) / total[i]; m[i] = v; avg[i & 1] += v / BANDS; }
        for (let k = 0; k <= HALF; k++) { const q = k ? (SIZE - k) % SIZE : 0, ml = k < BANDS ? m[2 * k] : avg[0], mr = k < BANDS ? m[2 * k + 1] : avg[1], a = re[k], b = im[k], c = re[q], d = im[q], lr = 0.5 * (a + c) * ml, li = 0.5 * (b - d) * ml, rr = 0.5 * (b + d) * mr, ri = 0.5 * (c - a) * mr; or[k] = lr - ri; oi[k] = li + rr; or[q] = lr + ri; oi[q] = rr - li; }
        fft(or, oi, true); const [L, R] = out[s]; for (let i = 0; i < SIZE; i++) { const j = base + i; if (j < 0 || j >= length) continue; const w = hann[i] / (SIZE * 1.5); L[j] += or[i] * w; R[j] += oi[i] * w; }
      });
    }
  };
  return { parts, look, share, out };
}
