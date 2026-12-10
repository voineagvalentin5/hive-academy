// Ocean layers: vendored Ocean Atlas files unchanged, V11 box model budgets and reversal, wave spectrum sanity,
// current paths sampled correctly. Run: node science/earth/tests/ocean.test.mjs
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { thermohalineModel } from '../layers/ocean/thermohaline-model.mjs';
import { waveSpectrum } from '../layers/ocean/wave-spectrum.mjs';
import { ribbonTracer } from '../layers/ocean/flow-model.mjs';
import { CURRENTS, INFO } from '../layers/ocean/currents.mjs';
import { samplePath, pointAt } from '../layers/ocean/paths.js';
import { distanceKm, xyzToLatLon } from '../core/coords.js';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const HASH = { 'thermohaline-model.mjs': 'cf3d61040139781998cf3edeb5a2fb48902691e5f2f424600ec282d541ac2a4b', 'wave-spectrum.mjs': '55fcc2bbb2bafc203085b0a6ebfa355ffe30bb6abe87092d7647c29c3cffcfdd', 'wave-gpu.mjs': 'c2c16d5074c2ec6e4b0b47ce3a0abd3a573053af8514eb9425573c331e9e13ae', 'flow-model.mjs': '0c0d301bbaee7ea41b68b10c9620c29fc16e483ccee74d34d7617a9115650a19' };
for (const [f, h] of Object.entries(HASH)) { const s = readFileSync(new URL('../layers/ocean/' + f, import.meta.url), 'utf8'); const body = s.slice(s.indexOf('\n') + 1); ok(s.startsWith('// Vendored unchanged') && createHash('sha256').update(body).digest('hex') === h, `${f} matches upstream 7e46bd2`); }
// V11 four-box model: steady overturning, closed budgets, freshwater reversal
const base = thermohalineModel({ freshwater: 0.15 }); let y = 0; while (y < 1500) y += base.step(0.25); const d0 = base.diagnostics();
ok(d0.q > 15 && d0.q < 30, `baseline overturning ${d0.q.toFixed(2)} Sv in 15-30`); ok(Math.abs(d0.heatResidual) < 1e-8 && Math.abs(d0.saltResidual) < 1e-8, 'heat and salt budgets close');
ok(d0.T[0] > d0.T[1] && d0.T[0] > d0.T[2], 'low-latitude surface is the warmest box'); ok(d0.heatTransport > 0, 'heat carried poleward');
const melt = thermohalineModel({ freshwater: 1.5, initialT: d0.T, initialS: d0.S }); y = 0; while (y < 2000) y += melt.step(0.25); const d1 = melt.diagnostics();
ok(d1.q < 0, `meltwater pulse reverses the loop (${d1.q.toFixed(2)} Sv)`); ok(Math.abs(d1.saltResidual) < 1e-8, 'salt conserved under forcing');
const closed = thermohalineModel({ thermal: 0, freshwater: 0 }); const c0 = closed.diagnostics(); y = 0; while (y < 200) y += closed.step(0.25); const c1 = closed.diagnostics();
ok(Math.abs(c1.heat - c0.heat) < 1e-8 && Math.abs(c1.salt - c0.salt) < 1e-8, 'closed system keeps heat and salt');
// V6 spectrum: real field, zero mean, stronger wind -> taller waves
const w5 = waveSpectrum(64, 160, 5, 0.6, 7).frame(1), w15 = waveSpectrum(64, 160, 15, 0.6, 7).frame(1);
ok(w5.maxImag < 1e-6 && w15.maxImag < 1e-6, 'wave field is real'); ok(Math.abs(w15.mean) < 1e-6, 'zero-mean surface'); ok(w15.rms > w5.rms * 2, `rms grows with wind (${w5.rms.toFixed(2)} -> ${w15.rms.toFixed(2)} m)`);
// currents
ok(CURRENTS.length === 23 && CURRENTS.every((c) => INFO[c.id]?.name), '23 currents, all named'); ok(CURRENTS.filter((c) => !c.hidden).length === 22, '22 surface currents + conveyor');
for (const cur of CURRENTS) for (const part of cur.parts) {
  const p = samplePath(part.pts, { closed: !!part.closed }); const o = new Float32Array(3);
  pointAt(p, 0, 0, 1, o, 0); const a = xyzToLatLon(...o); ok(distanceKm(a.lat, a.lon, part.pts[0][0], part.pts[0][1]) < 1, `${cur.id} path starts at its first waypoint`);
  if (!part.closed) { pointAt(p, 1, 0, 1, o, 0); const b = xyzToLatLon(...o); const L = part.pts.at(-1); ok(distanceKm(b.lat, b.lon, L[0], L[1]) < 1, `${cur.id} path ends at its last waypoint`); }
}
const t = ribbonTracer(3, 20, 1, 0.1); ok(t.u >= 0 && t.u < 1 && Math.abs(t.lane) <= 1 && t.fade >= 0 && t.fade <= 1, 'tracer in range');
console.log(`${pass}/${pass + fail} ocean checks passed`); process.exit(fail ? 1 : 0);
