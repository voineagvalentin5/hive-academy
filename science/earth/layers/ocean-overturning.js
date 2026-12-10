// NUMERICAL thermohaline overturning (Ocean Dynamics Atlas V11): the conservative four-box model (low/high-latitude
// surface and deep boxes with a linear equation of state, Stommel-type density-driven flow, heat and freshwater forcing)
// runs live; its overturning strength, direction and box temperatures drive the deep-ocean conveyor drawn on the globe.
// The conveyor's path is a schematic placement of the loop; the numbers come from the box model.
import * as THREE from 'three';
import { ribbonGeometry, ribbonMaterial, setRibbonWidth, dotTexture, esc } from '../core/draw.js';
import { nearestOnLines, withBBox } from '../core/geo-index.js';
import { CURRENTS } from './ocean/currents.mjs';
import { thermohalineModel } from './ocean/thermohaline-model.mjs';
import { samplePath, pointAt, flatLatLon } from './ocean/paths.js';
const PRESETS = { today: { label: 'Today-like', freshwater: 0.15, thermal: 5, initial: 'normal' }, melt: { label: 'Meltwater pulse', freshwater: 1.5, thermal: 5, initial: 'normal' }, reversed: { label: 'Reversed start', freshwater: 0, thermal: 0, initial: 'reversed' } };
const BOX = ['Low-latitude surface', 'High-latitude surface', 'High-latitude deep', 'Low-latitude deep'];
let core, group, mats = [], dots, marks, parts = [], lines, labels = [], on = false, model, diag, running = true, rate = 40, preset = 'today', fresh = 0.15, phase = 0, N = 0, pos, col, host = null, uiT = 0, err = null;
const tColor = (T, c) => { const a = Math.max(0, Math.min(1, (T + 2) / 30)); return c.setRGB(0.25 + 0.75 * a, 0.45 + 0.2 * a, 1.0 - 0.75 * a); };
function boxOf(part, lat) { const hi = Math.abs(lat) > 45; return part.deep ? (hi ? 2 : 3) : (hi ? 1 : 0); }
function makeModel(p) { const P = PRESETS[p]; const o = { strength: 12, mixing: 2, thermal: P.thermal, freshwater: fresh, warmTarget: 24, coldTarget: 3 }; if (P.initial === 'reversed') { o.initialT = [15, 10, 4, 6]; o.initialS = [36.5, 33, 34.9, 35.1]; } return thermohalineModel(o); }
function advance(years) { let r = years; while (r > 1e-9) r -= model.step(Math.min(0.1, r)); diag = model.diagnostics(); }
export default {
  id: 'ocean-overturning', title: 'Thermohaline overturning (conveyor belt)', category: 'ocean', dataMode: 'numerical',
  modeNote: 'Computed live by the Ocean Atlas V11 four-box model (heat, salt and density feedback; budgets conserved). It is a teaching model with four boxes, not a global ocean simulation; the loop’s path on the globe is a schematic placement.',
  source: { name: 'Ocean Dynamics Atlas V11 coupled thermohaline box model (Codex Hive Labs), after Stommel (1961) “Thermohaline convection with two stable regimes of flow”, Tellus 13:224; conveyor path after Broecker (1991)', date: 'model (Ocean Atlas @ 7e46bd2)' },
  attribution: 'Overturning: Codex Hive Labs Ocean Dynamics Atlas four-box thermohaline model (after Stommel 1961); conveyor path schematic after Broecker (1991).', license: '© Codex Hive Labs',
  quality: { low: { dots: 120 }, medium: { dots: 220 }, high: { dots: 340 } },
  init(c) {
    core = c; group = new THREE.Group(); group.visible = false;
    const conv = CURRENTS.find((x) => x.id === 'conveyor'); const per = { low: 120, medium: 220, high: 340 }[core.quality] || 220; const pl = [];
    let total = 0; const sp = conv.parts.map((p) => { const s = samplePath(p.pts); total += s.length; return s; });
    conv.parts.forEach((p, i) => { const count = Math.round(per * sp[i].length / total); parts.push({ deep: p.kind === 'deep', pts: p.pts, path: sp[i], count, start: N }); N += count; pl.push({ flat: flatLatLon(p.pts), raw: p.pts.flat(), ref: i, kind: p.kind }); });
    lines = withBBox(pl);
    mats = [ribbonMaterial({ px: 9, opacity: 0.16 }), ribbonMaterial({ px: 2.6, opacity: 0.8 })];
    const geo = ribbonGeometry(pl.map((l) => ({ flat: l.raw, kind: l.kind })), { r: 1.0026, maxDeg: 1, colorOf: (l) => (l.kind === 'deep' ? '#9b7bff' : '#ffb35c') });
    for (const [i, m] of mats.entries()) { const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 4 + i; mesh.frustumCulled = false; group.add(mesh); }
    pos = new Float32Array(N * 3); col = new Float32Array(N * 3); const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    const tex = dotTexture(); dots = new THREE.Points(g, new THREE.PointsMaterial({ size: core.quality === 'low' ? 6 : 7, sizeAttenuation: false, map: tex, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, alphaTest: 0.02 }));
    dots.frustumCulled = false; dots.renderOrder = 8; group.add(dots);
    // sinking (North Atlantic) and rising (North Pacific) markers
    const mg = new THREE.BufferGeometry(); const S = conv.parts[0].pts[0], U = conv.parts[2].pts[0];
    mg.setAttribute('position', new THREE.Float32BufferAttribute([...core.latLonToVector3(S[0], S[1], 1.004).toArray(), ...core.latLonToVector3(U[0], U[1], 1.004).toArray()], 3));
    mg.setAttribute('color', new THREE.Float32BufferAttribute([0.55, 0.75, 1, 1, 0.75, 0.45], 3));
    marks = new THREE.Points(mg, new THREE.PointsMaterial({ size: 22, sizeAttenuation: false, map: tex, vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false })); marks.frustumCulled = false; marks.renderOrder = 9; group.add(marks);
    core.earth.add(group);
    for (const [ll, t] of [[S, 'Sinking: cold, salty, dense water'], [U, 'Rising: deep water returns'], [[-58, 100], 'Deep flow around Antarctica'], [[-22, 60], 'Warm surface return']]) { const l = core.addLabel(ll[0], ll[1], t, { cls: 'ea-label--ocean', r: 1.005, maxD: 6 }); l.visible = false; labels.push(l); }
    this.reset(); this.paint();
  },
  reset() { model = makeModel(preset); err = null; if (preset !== 'reversed') advance(300); else diag = model.diagnostics(); this.refresh(); },
  paint() {
    const c = new THREE.Color(), q = diag.q, dir = q >= 0 ? 1 : -1, s = Math.min(1, Math.abs(q) / 4);
    for (const p of parts) for (let k = 0; k < p.count; k++) {
      const i = p.start + k; let u = (k / p.count + (k * 0.618 % 1) * 0.03 + phase * dir / Math.max(0.3, p.path.length)) % 1; if (u < 0) u += 1;
      const lane = Math.sin(k * 12.9898) * 0.012; pointAt(p.path, u, lane, p.deep ? 1.0028 : 1.0036, pos, i * 3);
      const la = Math.asin(pos[i * 3 + 1] / 1.003) * 180 / Math.PI; tColor(diag.T[boxOf(p, la)], c); const a = (0.25 + 0.75 * s) * Math.min(1, u * 25, (1 - u) * 25) * (p.deep ? 0.85 : 1);
      col[i * 3] = c.r * a; col[i * 3 + 1] = c.g * a; col[i * 3 + 2] = c.b * a;
    }
    dots.geometry.attributes.position.needsUpdate = true; dots.geometry.attributes.color.needsUpdate = true;
  },
  enable() { on = true; group.visible = true; for (const l of labels) l.visible = true; },
  disable() { on = false; group.visible = false; for (const l of labels) l.visible = false; },
  update(ms, dt) {
    if (!on) return false; for (const m of mats) setRibbonWidth(core, m); const step = Math.min(dt, 0.05);
    if (running && !err) { try { advance(step * rate); } catch (e) { err = e.message; running = false; } }
    if (!core.reduceMotion) phase += step * 0.06 * Math.min(2.5, Math.abs(diag.q) / 12);
    marks.material.opacity = 0.35 + 0.3 * Math.sin(performance.now() / 500) ** 2; this.paint();
    uiT += dt; if (uiT > 0.25) { uiT = 0; this.refresh(); }
    return !core.reduceMotion || running;
  },
  onPick(hit) {
    const near = nearestOnLines(hit.lat, hit.lon, lines, 900); if (!near.ref && near.ref !== 0) return null; const p = parts[near.ref], b = boxOf(p, hit.lat), d = diag;
    return { score: near.km / hit.kmPerPx + 2, title: 'Deep-ocean conveyor belt', subtitle: `${p.deep ? 'Deep, cold, salty water' : 'Warm surface return flow'} · four-box model`, color: p.deep ? '#9b7bff' : '#ffb35c',
      rows: [['Model box here', BOX[b]], ['Temperature', d.T[b].toFixed(1) + ' °C'], ['Salinity', d.S[b].toFixed(2) + ' g/kg'], ['Density', d.rho[b].toFixed(2) + ' kg/m³'], ['Overturning', `${d.q.toFixed(1)} Sv (${Math.abs(d.q) < 0.01 ? 'near zero' : d.q > 0 ? 'sinking near the pole' : 'reversed loop'})`], ['Heat carried', d.heatTransport.toFixed(2) + ' PW'], ['Model time', d.time.toFixed(0) + ' years'], ['Why it moves', 'Cold, salty water is dense and sinks near the poles; it spreads through the deep ocean and slowly rises again. Fresh meltwater makes surface water lighter and can slow the loop.']] };
  },
  legend(h) {
    host = h;
    h.innerHTML = `<p class="ea-legend__row"><span class="ea-sw" style="background:#ffb35c"></span>Warm surface return <span class="ea-sw" style="background:#9b7bff"></span>Deep, cold, salty flow · dot colour = box temperature</p>
      <div class="ea-ocean-ctl"><button type="button" class="ea-btn ea-btn--ghost" data-ot-run aria-pressed="true">Pause model</button>
      ${Object.entries(PRESETS).map(([k, p]) => `<button type="button" class="ea-btn ea-btn--ghost" data-ot-preset="${k}" aria-pressed="${k === preset}">${esc(p.label)}</button>`).join('')}</div>
      <p class="ea-legend__row"><label>Freshwater forcing <input type="range" min="0" max="1.8" step="0.05" value="${fresh}" data-ot-fresh aria-label="Freshwater forcing in sverdrups"> <output data-ot-fresh-out>${fresh.toFixed(2)} Sv</output></label></p>
      <div class="ea-ocean-boxes" data-ot-boxes></div><p class="ea-legend__row ea-legend__small" data-ot-read></p>`;
    h.querySelector('[data-ot-run]').addEventListener('click', (e) => { running = !running; e.currentTarget.textContent = running ? 'Pause model' : 'Run model'; e.currentTarget.setAttribute('aria-pressed', String(running)); core.requestRender(); });
    for (const b of h.querySelectorAll('[data-ot-preset]')) b.addEventListener('click', () => this.setPreset(b.dataset.otPreset));
    const f = h.querySelector('[data-ot-fresh]'); f.addEventListener('input', () => this.setFreshwater(Number(f.value)));
    this.refresh();
  },
  // shared by the page controls and the VR ocean lab console
  setPreset(k) { if (!PRESETS[k]) return; preset = k; fresh = PRESETS[k].freshwater; running = true; this.syncControls(); this.reset(); core.requestRender(); },
  setFreshwater(v) { fresh = Math.max(0, Math.min(1.8, Math.round(v * 20) / 20)); const d = model.diagnostics(), P = PRESETS[preset]; model = thermohalineModel({ strength: 12, mixing: 2, thermal: P.thermal, freshwater: fresh, warmTarget: 24, coldTarget: 3, initialT: d.T, initialS: d.S }); err = null; running = true; diag = model.diagnostics(); this.syncControls(); this.refresh(); },
  syncControls() { if (!host) return; const f = host.querySelector('[data-ot-fresh]'); if (f) f.value = fresh; const o = host.querySelector('[data-ot-fresh-out]'); if (o) o.textContent = fresh.toFixed(2) + ' Sv';
    for (const x of host.querySelectorAll('[data-ot-preset]')) x.setAttribute('aria-pressed', String(x.dataset.otPreset === preset)); const r = host.querySelector('[data-ot-run]'); if (r) { r.textContent = running ? 'Pause model' : 'Run model'; r.setAttribute('aria-pressed', String(running)); } },
  presets() { return Object.fromEntries(Object.entries(PRESETS).map(([k, p]) => [k, p.label])); },
  refresh() {
    if (!host || !diag) return; const d = diag, c = new THREE.Color();
    const bx = host.querySelector('[data-ot-boxes]'); if (bx) bx.innerHTML = [1, 0, 2, 3].map((i) => `<span class="ea-ocean-box" style="background:#${tColor(d.T[i], c).getHexString()}"><b>${esc(BOX[i])}</b>${d.T[i].toFixed(1)} °C · ${d.S[i].toFixed(2)} g/kg</span>`).join('');
    const r = host.querySelector('[data-ot-read]'); if (r) r.textContent = err ? `Model stopped: ${err}` : `Overturning ${d.q.toFixed(1)} Sv (${Math.abs(d.q) < 0.01 ? 'near zero' : d.q > 0 ? 'sinking at high latitude' : 'reversed'}) · heat carried ${d.heatTransport.toFixed(2)} PW · year ${d.time.toFixed(0)} · heat budget error ${d.heatResidual.toExponential(1)}`;
  },
  stats() { return { q: diag.q, T: diag.T, S: diag.S, time: diag.time, heatResidual: diag.heatResidual, saltResidual: diag.saltResidual, running, preset, fresh, err }; },
  dispose() { core.earth.remove(group); group.children[0].geometry.dispose(); dots.geometry.dispose(); dots.material.map?.dispose(); dots.material.dispose(); marks.geometry.dispose(); marks.material.dispose(); for (const m of mats) m.dispose(); for (const l of labels) l.remove(); labels = []; parts = []; N = 0; },
};
