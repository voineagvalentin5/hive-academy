// Lets sand settle with the Sand Sphere's own solver and saves where the grains end up, for the balls in Surround Studio.
//   node tools/surround-studio/bake_sand.mjs       writes ai/surround-studio/sand.bin
import fs from 'node:fs';
import { forceGrid } from '../../science/sand-sphere/cavity.mjs';
import { makeSand, stepSand } from '../../science/sand-sphere/grains.mjs';
import { presetById, presetFrequency } from '../../science/sand-sphere/sand-core.mjs';
const COUNT = 1500, SHAPES = ['cube', 'ball', 'rings', 'squares', 'hexagon', 'sixty', 'square', 'shell'], out = Buffer.alloc(8 + SHAPES.length * COUNT * 7); out.writeUInt32LE(SHAPES.length, 0); out.writeUInt32LE(COUNT, 4); let at = 8;
for (const id of SHAPES) {
  const sand = makeSand(COUNT, 11), grid = forceGrid({ layout: presetById(id).layout, freqHz: presetFrequency(id) }, 44); for (let i = 0; i < 900; i++) stepSand(sand, grid, 1 / 60, { jitter: i < 780 ? 0.0022 : 0 });
  const byte = (v, k) => { out.writeInt8(Math.max(-127, Math.min(127, Math.round(v * k))), at++); };
  for (let i = 0; i < COUNT; i++) { for (let j = 0; j < 3; j++) byte(sand.pos[3 * i + j], 127); for (let j = 0; j < 3; j++) byte(sand.off[3 * i + j], 127); byte(sand.room[i], 600); }
  console.log(id, 'mean distance from the middle', (Array.from({ length: COUNT }, (_, i) => Math.hypot(sand.pos[3 * i], sand.pos[3 * i + 1], sand.pos[3 * i + 2])).reduce((a, b) => a + b) / COUNT).toFixed(2));
}
fs.writeFileSync(new URL('../../ai/surround-studio/sand.bin', import.meta.url), out); console.log(out.length, 'bytes');
