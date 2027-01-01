// Sand Sphere: the shapes, their speakers and pitches, and the evidence. No DOM and no Three.js.
import { AIR, LAYOUTS, RADIUS_M, frequencyHz, ringingRoot, soundField } from './cavity.mjs';

export const FACTS = Object.freeze({
  radiusM: RADIUS_M,
  gas: 'dry air, 20 °C',
  soundSpeed: AIR.speed,
  grain: 'dense sand in air: grains gather where the air is quiet and moves back and forth fastest'
});

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const modeFrequency = (l, n) => frequencyHz(ringingRoot(l, n));

// Each shape is only a set of speakers and a ringing pitch. The sand finds the rest. "clumps" and "at" (distance from the
// middle) are what the model gives; the tests check them against a fresh run.
export const PRESETS = Object.freeze([
  { id: 'cloud', name: 'Loose cloud', view: [0.5, 0.34, 1], says: 'No sound. The sand just floats.' },
  { id: 'ball', name: 'One ball', layout: 'one', l: 1, n: 1, clumps: 1, at: 0, view: [0.5, 0.34, 1], says: 'The air in the middle moves back and forth fastest, so all the sand gathers there.' },
  { id: 'rings', name: 'Two rings', layout: 'one', l: 2, n: 1, view: [0.35, 0.42, 1], says: 'One speaker always makes round patterns, lined up with the speaker.' },
  { id: 'square', name: 'Square', layout: 'square', l: 2, n: 1, clumps: 4, at: 0.75, view: [0.4, 0.85, 1], says: 'Same pitch as the two rings, but four speakers turn them into four clumps.' },
  { id: 'hexagon', name: 'Hexagon', layout: 'hexagon', l: 3, n: 1, clumps: 6, at: 0.86, view: [0.12, 1.25, 1], says: 'Six speakers around the middle, taking turns, make a bee’s favorite shape.' },
  { id: 'shell', name: 'Hollow ball', layout: 'six', l: 0, n: 1, at: 0.586, view: [0.5, 0.34, 1], says: 'All the air breathes in and out together, so the sand gathers in a thin round shell.' },
  { id: 'cube', name: 'Cube', layout: 'eight', l: 3, n: 1, clumps: 12, at: 0.86, view: [0.5, 0.42, 1], says: 'The speakers sit at a cube’s corners. The sand gathers at the middle of each of its twelve edges.' },
  { id: 'squares', name: 'Six squares', layout: 'six', l: 4, n: 1, clumps: 24, at: 0.9, view: [0.42, 0.36, 1], says: 'A little square of four clumps in front of each of the six speakers.' },
  { id: 'sixty', name: 'Twelve pentagons', layout: 'twelve', l: 6, n: 1, clumps: 60, at: 0.94, view: [0, 0.5257, 0.8507], says: 'Five clumps around each of the twelve speakers: sixty in all. Look along one speaker and the twelve pentagon faces read as a dodecahedron.' }
]);
export const presetById = (id) => PRESETS.find((p) => p.id === id) || PRESETS[0];
export const presetFrequency = (id) => { const p = presetById(id); return p.layout ? modeFrequency(p.l, p.n) : 0; };

// The shape is read from what the speakers are really doing, never remembered from the last button.
export function shapeOf({ on, layout, freqHz }) {
  if (!on || !(freqHz > 0)) return { id: 'cloud', name: 'Loose cloud' };
  const hit = PRESETS.find((p) => p.layout === layout && Math.abs(freqHz / modeFrequency(p.l, p.n) - 1) < 0.006);
  if (hit) return { id: hit.id, name: hit.name };
  return { id: 'mixed', name: layout === 'one' ? 'Rings' : 'Mixed pattern' };
}

export const speakerDirection = (aroundDeg, upDeg) => {
  const a = aroundDeg * Math.PI / 180, u = upDeg * Math.PI / 180;
  return [Math.cos(u) * Math.sin(a), Math.sin(u), Math.cos(u) * Math.cos(a)];
};

// How strongly the sphere rings, 0 to 1, as the share of the full push on the sand.
export const pushShare = (spec) => Math.min(1, soundField(spec).answer ** 2);
// Weak pushes would take too long to watch, so the lab speeds time up more for them. The true share is always shown.
export const shownPull = (share) => 0.3 + 0.7 * clamp(share, 0, 1);

const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const noteHz = (midi) => 440 * 2 ** ((midi - 69) / 12);
export const noteName = (midi) => NOTE_NAMES[((midi % 12) + 12) % 12] + String(Math.floor(midi / 12) - 1);
export function nearestNote(freqHz) {
  if (!(freqHz > 0) || !Number.isFinite(freqHz)) throw RangeError('Frequency must be positive');
  const midi = Math.round(69 + 12 * Math.log2(freqHz / 440)), hz = noteHz(midi);
  return { name: noteName(midi), midi, noteHz: hz, cents: 1200 * Math.log2(freqHz / hz) };
}

export function modeTable() {
  return PRESETS.filter((p) => p.layout).map((p) => {
    const freqHz = modeFrequency(p.l, p.n);
    return { id: p.id, name: p.name, speakers: LAYOUTS[p.layout].note, l: p.l, n: p.n, kR: ringingRoot(p.l, p.n), sharing: 2 * p.l + 1, freqHz, note: nearestNote(freqHz).name };
  });
}

// Lines that join the places where the clumps should sit, for the "outline the shape" switch.
export function outlineOf(id) {
  const ring = (n, r, y, turn = 0) => Array.from({ length: n }, (_, i) => { const a = turn + 2 * Math.PI * i / n; return [r * Math.cos(a), y, r * Math.sin(a)]; });
  if (id === 'rings') return [ring(72, 0.545, 0.478), ring(72, 0.545, -0.478)];
  if (id === 'square') return [ring(4, 0.748, 0, Math.PI / 4)];
  if (id === 'hexagon') return [ring(6, 0.857, 0, Math.PI / 6)];
  if (id === 'cube') { const h = 0.857 / Math.SQRT2, q = [[-h, -h], [h, -h], [h, h], [-h, h]]; return [q.map(([x, y]) => [x, y, h]), q.map(([x, y]) => [x, y, -h]), ...q.map(([x, y]) => [[x, y, h], [x, y, -h]])]; }
  if (id === 'squares') { const a = 0.297, b = 0.796, q = [[-a, -a], [a, -a], [a, a], [-a, a]], out = []; for (const s of [b, -b]) out.push(q.map(([x, y]) => [x, y, s]), q.map(([x, y]) => [x, s, y]), q.map(([x, y]) => [s, x, y])); return out; }
  if (id === 'sixty') {
    const at = LAYOUTS.twelve.at, c = Math.cos(19.3 * Math.PI / 180) * 0.939, s = Math.sin(19.3 * Math.PI / 180) * 0.939, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return at.map((v) => {
      const near = at.filter((u) => { const d = dot(u, v); return d > 0.2 && d < 0.9; }).map((u) => { const d = dot(u, v), t = u.map((x, i) => x - d * v[i]), m = Math.hypot(...t); return t.map((x) => x / m); });
      const e = near[0], f = [v[1] * e[2] - v[2] * e[1], v[2] * e[0] - v[0] * e[2], v[0] * e[1] - v[1] * e[0]];
      return near.sort((a, b) => Math.atan2(dot(a, f), dot(a, e)) - Math.atan2(dot(b, f), dot(b, e))).map((t) => t.map((x, i) => c * v[i] - s * x));
    });
  }
  return [];
}

export const EVIDENCE = Object.freeze({
  schema: 1,
  id: 'sand-sphere',
  title: 'Sand shaped by sound in a glass sphere',
  components: [
    {
      name: 'Ringing pitches',
      kind: 'analytical',
      description: 'The sound inside a hard-walled sphere is built from spherical Bessel functions and spherical harmonics. It rings where the slope of the Bessel function is zero at the wall: f = c · kR / (2πR).',
      limits: ['The sphere is perfectly round and its wall does not move.', 'The air is dry, still and at 20 °C, with c = 343 m/s.', 'The thickness of the glass and any filling hole are ignored.']
    },
    {
      name: 'Speakers and sound',
      kind: 'analytical',
      description: 'Each speaker is a small round patch of wall, 24° across. Moving a speaker, changing the pitch or making speakers take turns changes the sound that is worked out, and the pattern follows from it. Shapes are not drawn in.',
      limits: ['The wall soaks up a little sound so nearby notes still move the sand. A real glass sphere would ring much more sharply.', 'The speakers are ideal and all equally loud.', 'Very loud sound also makes the air itself flow. That is left out.']
    },
    {
      name: 'Push on a grain',
      kind: 'analytical',
      description: 'The push comes from Gor’kov’s formula for a grain much smaller than the sound wave. It has two parts: sand is pushed out of loud places and pulled to where the air moves back and forth fastest. For a grain as heavy as sand, both parts matter.',
      limits: ['It holds for grains much smaller than the wave. Fine sand is about a thousand times smaller.', 'Grains do not disturb the sound for each other.']
    },
    {
      name: 'Motion of the grains',
      kind: 'numerical',
      description: 'Each grain drifts the way it is pushed. The force is worked out on a grid of 60 × 60 × 60 points (fewer on phones, more for high notes), and the patterns are the same on a finer grid. Clumps grow to the size that this much sand would fill.',
      limits: ['This is not a full model of colliding grains.', 'Time is sped up a lot, and more so for weak pushes. In free fall at 130 decibels, a grain 0.2 mm across would need about half an hour to drift 11 cm.', 'Before a new note the lab shakes the sand loose, so a pattern does not depend on the last one.']
    },
    {
      name: 'Picture',
      kind: 'illustrative',
      description: 'The glass, the light and the speakers are drawn to help the eye. The places of the grains come from the model.',
      limits: ['Each dot stands for many real grains.']
    }
  ],
  sources: [
    { label: 'Settnes & Bruus (2012), Forces acting on a small particle in an acoustical field in a viscous fluid', url: 'https://arxiv.org/abs/1110.6037' },
    { label: 'NIST Digital Library of Mathematical Functions, spherical Bessel functions', url: 'https://dlmf.nist.gov/10.47' },
    { label: 'Speed of sound in air', url: 'https://www.engineeringtoolbox.com/air-speed-sound-d_603.html' }
  ]
});
