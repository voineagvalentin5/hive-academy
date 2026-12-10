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
// ---- V12 stations vendored unchanged (upstream c260a28) + reference physics
{ const H12 = { 'depth-model.mjs': '004c8c6ae16b271197b3263417fcc29099228184351f00a655583d70c6afa79f', 'immersion-model.mjs': 'f30180766dd43013928c28d69c59725c490bb1888e2baa8c98f7109c7f4387ef' };
  for (const [f, h] of Object.entries(H12)) { const s = readFileSync(new URL('../layers/ocean/' + f, import.meta.url), 'utf8'); const body = s.slice(s.indexOf('\n') + 1); ok(s.startsWith('// Vendored unchanged') && s.includes('c260a28') && createHash('sha256').update(body).digest('hex') === h, `${f} matches upstream c260a28`); }
  const { stations, stationPhysics } = await import('../layers/ocean/immersion-model.mjs'); const { pressure, zoneAt } = await import('../layers/ocean/depth-model.mjs');
  ok(stations.length === 6 && stations.map((x) => x.depth).join() === '0,40,500,2000,4500,8000', 'six V12 stations at 0-8000 m');
  const t = stationPhysics(5, 'tropical'); ok(Math.abs(t.pressure - (101325 + 1025 * 9.80665 * 8000) / 1e6) < 1e-9 && t.pressure > 80 && t.pressure < 81, `trench pressure ${t.pressure.toFixed(2)} MPa`);
  ok(stationPhysics(0).irradiance === 1 && stationPhysics(2).irradiance < 1e-9, 'light: full at surface, ~0 at 500 m'); ok(zoneAt(4500).name.startsWith('Abyssal') && pressure(0) > 0.1 && pressure(0) < 0.102, 'zones and surface pressure'); }
// ---- baked observed grids: ETOPO 2022 seafloor + OSCAR 2008-2017 mean currents
{ const { sampleGrid } = await import('../layers/ocean/grids.js');
  const load = (n) => { const meta = JSON.parse(readFileSync(new URL(`../data/ocean/${n}.json`, import.meta.url))); const b = readFileSync(new URL(`../data/ocean/${meta.file}`, import.meta.url)); return { meta, data: new Int16Array(b.buffer, b.byteOffset, b.byteLength / 2), bytes: b }; };
  const E = load('etopo2022_30m'), O = load('oscar_2008_2017_mean_1deg');
  for (const g of [E, O]) ok(createHash('sha256').update(g.bytes).digest('hex') === g.meta.sha256, `${g.meta.file} matches its recorded SHA-256`);
  ok(E.meta.width === 720 && E.meta.height === 360 && E.data.length === 720 * 360, 'ETOPO grid 720x360');
  const z = (la, lo) => sampleGrid(E.meta, E.data, la, lo);
  ok(z(11.5, 143) < -7000, `Mariana Trench area deeper than 7 km (${z(11.5, 143)?.toFixed(0)} m)`); ok(z(-30, -14) > -3500 && z(-30, -14) < -1500, `Mid-Atlantic Ridge crest shallower than the basins (${z(-30, -14)?.toFixed(0)} m)`);
  ok(z(-42, -48) < -4500, `Argentine Basin abyssal plain deeper than 4.5 km (${z(-42, -48)?.toFixed(0)} m)`); ok(z(28, 86.9) > 3000, `Himalaya above 3 km (${z(28, 86.9)?.toFixed(0)} m)`); ok(z(52, -1) > -200 && z(55, 3) > -200, 'North Sea is shelf (< 200 m)');
  ok(Math.abs(z(0, 179.9) - z(0, -179.9)) < 1500, 'longitude wraps across the date line'); ok(E.meta.min < -10000 && E.meta.max > 6000, 'grid keeps the extremes');
  const v = (la, lo) => { const u = sampleGrid(O.meta, O.data, la, lo, 0), w = sampleGrid(O.meta, O.data, la, lo, 1); return u == null || w == null ? null : [u / 100, w / 100]; };
  ok(O.meta.fields >= 120 && O.meta.first.startsWith('2008') && O.data.length === 2 * O.meta.width * O.meta.height, `OSCAR mean of ${O.meta.fields} fields from ${O.meta.first}`);
  const gs = v(38, -70); ok(gs && gs[0] > 0.4, `Gulf Stream flows east > 40 cm/s (${gs && (gs[0] * 100).toFixed(0)})`); const ku = v(35, 142); ok(ku && ku[0] > 0.25, `Kuroshio flows east (${ku && (ku[0] * 100).toFixed(0)} cm/s)`);
  const dr = v(-58, -65); ok(dr && dr[0] > 0.1, `Antarctic Circumpolar Current flows east through Drake Passage (${dr && (dr[0] * 100).toFixed(0)} cm/s)`); const sec = v(0, -120); ok(sec && sec[0] < -0.1, `South Equatorial Current flows west (${sec && (sec[0] * 100).toFixed(0)} cm/s)`);
  ok(v(48, 10) === null && v(-20, 135) === null, 'no currents on land (Europe, Australia)'); ok(O.meta.maxSpeed < 2.5 && O.meta.meanSpeed > 0.03 && O.meta.meanSpeed < 0.2, 'speeds physically plausible'); }
// ---- VR ocean lab module: no network, no trackers, only local imports
{ const s = readFileSync(new URL('../layers/ocean/xr-ocean-lab.js', import.meta.url), 'utf8'); ok(!/https?:\/\//.test(s.replace(/\/\/.*$/gm, '')) && !/fetch\(|XMLHttpRequest|sendBeacon/.test(s), 'VR lab makes no network requests');
  ok([...s.matchAll(/from '([^']+)'/g)].every((m) => m[1] === 'three' || m[1].startsWith('./')), 'VR lab imports only three + local modules'); }
console.log(`${pass}/${pass + fail} ocean checks passed`); process.exit(fail ? 1 : 0);
