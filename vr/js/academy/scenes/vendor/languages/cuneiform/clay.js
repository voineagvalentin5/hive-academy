// The clay of a tablet: a height field that wedges are pressed into, and the normal map that makes the impressions catch the light.
//
// Pure numbers (typed arrays), no renderer, so it can be tested in Node and used by whatever draws the tablet (tablet.js).
//
// The face is FACE.w by FACE.h units, `unit` pixels to the unit. heights[] is the surface in units: 0 is smooth clay, below 0 is pressed
// in, a little above 0 is clay pushed up beside a wedge. normals[] is the same surface as a tangent-space normal map (RGBA bytes), the
// way a renderer wants it: x to the right and y UP the face, and the rows run bottom first, as a texture does.
//
// A wedge is a trough with two flat sides meeting in a crease, deepest at the head and shallowing to nothing at the tip of the tail:
// from the side, under a low light, one side is bright and the other is in shadow, which is how cuneiform is read.
import { FACE, SHAPES } from './engine.js';

/** How deep the head of a standard wedge goes, in units (its length is 1). */
export const DEPTH = 0.2;
const RIM = 0.16; // the clay pushed up beside a wedge, as a share of its depth
const RIM_WIDTH = 0.16; // and how far from the wedge's edge it reaches, in units
const BACK = 0.12; // the rounded back of a head, behind where the stylus went in
const ROUND = 0.03; // rounds the crease at the bottom, so the shading has no hard line
const POINT = 1.15; // the corner wedge is pressed with the point of the stylus, a little deeper

export function createClay({ unit = 64, strength = 1 } = {}) {
  const cols = Math.round(FACE.w * unit);
  const rows = Math.round(FACE.h * unit);
  const heights = new Float32Array(cols * rows);
  const normals = new Uint8Array(cols * rows * 4);
  let version = 0;

  const flat = () => {
    for (let i = 0; i < cols * rows; i++) { normals[i * 4] = 128; normals[i * 4 + 1] = 128; normals[i * 4 + 2] = 255; normals[i * 4 + 3] = 255; }
  };
  flat();

  /** The pixels a wedge can touch: { i0, j0, i1, j1 }, clamped to the face. */
  function bounds(w) {
    const s = SHAPES[w.kind];
    const reach = s.width / 2 + RIM_WIDTH + 0.1;
    const [dx, dy] = s.dir;
    const x0 = Math.min(w.x - dx * (BACK + 0.1), w.x + dx * (s.len + 0.1)) - reach;
    const x1 = Math.max(w.x - dx * (BACK + 0.1), w.x + dx * (s.len + 0.1)) + reach;
    const y0 = Math.min(w.y - dy * (BACK + 0.1), w.y + dy * (s.len + 0.1)) - reach;
    const y1 = Math.max(w.y - dy * (BACK + 0.1), w.y + dy * (s.len + 0.1)) + reach;
    return {
      i0: Math.max(0, Math.floor(x0 * unit)), j0: Math.max(0, Math.floor(y0 * unit)),
      i1: Math.min(cols - 1, Math.ceil(x1 * unit)), j1: Math.min(rows - 1, Math.ceil(y1 * unit)),
    };
  }

  /** The surface a wedge makes at a point, relative to its head: negative inside the trough, positive on the rim, 0 elsewhere. */
  function profile(w, px, py, depth) {
    const s = SHAPES[w.kind];
    const [dx, dy] = s.dir;
    const rx = px - w.x;
    const ry = py - w.y;
    const along = rx * dx + ry * dy;
    const across = -rx * dy + ry * dx;
    if (along < -BACK || along > s.len) return 0;
    const half = s.width / 2;
    let hw;
    let g;
    if (along >= 0) {
      const f = 1 - along / s.len;
      hw = half * f;
      g = Math.pow(f, w.kind === 'corner' ? 0.8 : 0.6);
    } else {
      g = Math.sqrt(Math.max(0, 1 - (along / BACK) ** 2));
      hw = half * g;
    }
    const d = DEPTH * depth * g * (w.kind === 'corner' ? POINT : 1);
    const a = Math.abs(across);
    if (a < hw) {
      const soft = Math.sqrt(a * a + ROUND * ROUND) - ROUND;
      return -d * Math.max(0, 1 - soft / hw);
    }
    const out = (a - hw) / RIM_WIDTH;
    if (out < 1 && hw > 0.02) return RIM * d * (1 - out) * (1 - out);
    return 0;
  }

  function relight(i0, j0, i1, j1) {
    const k = unit / 2; // 1 / (two pixels in units)
    for (let j = Math.max(0, j0); j <= Math.min(rows - 1, j1); j++) {
      for (let i = Math.max(0, i0); i <= Math.min(cols - 1, i1); i++) {
        const l = heights[j * cols + Math.max(0, i - 1)];
        const r = heights[j * cols + Math.min(cols - 1, i + 1)];
        const u = heights[Math.max(0, j - 1) * cols + i];
        const d = heights[Math.min(rows - 1, j + 1) * cols + i];
        const nx = -(r - l) * k * strength;
        const ny = (d - u) * k * strength; // d - u runs down the face; the normal map's y runs up it
        const len = Math.hypot(nx, ny, 1);
        const o = ((rows - 1 - j) * cols + i) * 4;
        normals[o] = Math.round((nx / len * 0.5 + 0.5) * 255);
        normals[o + 1] = Math.round((ny / len * 0.5 + 0.5) * 255);
        normals[o + 2] = Math.round((1 / len * 0.5 + 0.5) * 255);
      }
    }
  }

  /** Press a wedge in. `depth` scales how deep (1 is a normal press; a hidden number is pressed shallow). */
  function stamp(w, depth = 1) {
    const b = bounds(w);
    for (let j = b.j0; j <= b.j1; j++) {
      for (let i = b.i0; i <= b.i1; i++) {
        // four samples to the pixel, so the edge of a trough is smooth rather than stepped
        const h = (profile(w, (i + 0.25) / unit, (j + 0.25) / unit, depth) + profile(w, (i + 0.75) / unit, (j + 0.25) / unit, depth)
          + profile(w, (i + 0.25) / unit, (j + 0.75) / unit, depth) + profile(w, (i + 0.75) / unit, (j + 0.75) / unit, depth)) / 4;
        const at = j * cols + i;
        if (h < 0) { if (h < heights[at]) heights[at] = h; } else if (h > 0 && heights[at] >= 0 && h > heights[at]) heights[at] = h;
      }
    }
    relight(b.i0 - 1, b.j0 - 1, b.i1 + 1, b.j1 + 1);
    version++;
    return b;
  }

  function clear() {
    heights.fill(0);
    flat();
    version++;
  }

  /** Smooth the clay and press these wedges, in order: [{ kind, x, y, depth? }]. */
  function rebuild(list) {
    heights.fill(0);
    flat();
    for (const w of list) stamp(w, w.depth ?? 1);
    version++;
  }

  /** The surface at a point of the face, in units (nearest pixel). */
  const heightAt = (x, y) => {
    const i = Math.min(cols - 1, Math.max(0, Math.floor(x * unit)));
    const j = Math.min(rows - 1, Math.max(0, Math.floor(y * unit)));
    return heights[j * cols + i];
  };
  /** The normal map's x and y at a point of the face, each from -1 to 1 (x to the right, y up the face). */
  const normalAt = (x, y) => {
    const i = Math.min(cols - 1, Math.max(0, Math.floor(x * unit)));
    const j = Math.min(rows - 1, Math.max(0, Math.floor(y * unit)));
    const o = ((rows - 1 - j) * cols + i) * 4;
    return { x: normals[o] / 255 * 2 - 1, y: normals[o + 1] / 255 * 2 - 1 };
  };

  return { cols, rows, unit, heights, normals, stamp, clear, rebuild, bounds, heightAt, normalAt, get version() { return version; } };
}
