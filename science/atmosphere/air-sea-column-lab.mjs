import * as THREE from '/tour/vendor/build/three.module.js';
import { airSeaColumn } from './air-sea-column.mjs';
import { createAirSeaScene } from './air-sea-scene.mjs';
import { lineChart, SERIES } from '../lab-core/line-chart.mjs';
import { bindOrbit, orbitStep } from '../lab-core/runtime.mjs';

const $ = (id) => document.getElementById(id), DAY = 86400, HOME = { yaw: 0.55, pitch: 0.18 };
const celsius = (kelvin) => `${(kelvin - 273.15).toFixed(1).replace('-', '−')} °C`, signed = (v, digits) => v.toFixed(digits).replace('-', '−');
const controls = { air: (v) => `${v} K · ${celsius(v)}`, ocean: (v) => `${v} K · ${celsius(v)}`, vapor: (v) => `${v} g/kg dry air`, wind: (v) => `${v} m/s`, depth: (v) => `${v} m` };
const charts = { temperature: lineChart($('temperature-plot')), water: lineChart($('water-plot')) };
const labels = { air: $('tag-air'), sea: $('tag-sea'), heat: $('tag-heat'), vapor: $('tag-vapor') };
const starts = [...document.querySelectorAll('[data-start]')], ids = Object.keys(controls);
let view = { ...HOME }, scene = null, model, history = [], stats = {}, timer = null;

try { scene = createAirSeaScene(THREE, $('globe'), $('view'), labels, { small: matchMedia('(max-width:700px)').matches }); }
catch (e) { for (const k in labels) labels[k].hidden = true; }
const turn = (next) => { view = next; scene?.turn(view.yaw, view.pitch); };
bindOrbit($('globe'), { move: (dx, dy) => turn(orbitStep(view, -dx, dy, { minPitch: -0.1, maxPitch: 0.75 })), reset: () => turn({ ...HOME }) });
$('fit').onclick = () => turn({ ...HOME });

const HOURS = { min: 0, max: DAY, step: DAY / 4, format: (v, here) => `${here ? (v / 3600).toFixed(0) : v / 3600} h` };
function drawCharts() {
  const line = (label, color, value) => ({ label, color, points: history.map((d) => [d.time, value(d)]) });
  charts.temperature.draw({ title: 'Temperature', unit: 'K', x: HOURS, series: [line('Air', SERIES.gold, (d) => d.airTemperature), line('Sea', SERIES.cyan, (d) => d.oceanTemperature)] });
  charts.water.draw({ title: 'Water in the air', unit: 'g/kg', x: HOURS, y: { min: 0, max: 1 }, digits: 2, series: [line('Vapor', SERIES.cyan, (d) => 1000 * d.vapor), line('Cloud droplets', SERIES.pale, (d) => 1000 * d.liquid)] });
}
function tag(el, name, value) { const b = document.createElement('b'); b.textContent = value; el.replaceChildren(name, b); }
function paint(q, jump = false) {
  stats = q;
  const metrics = [['Air temperature', `${q.airTemperature.toFixed(2)} K`], ['Ocean temperature', `${q.oceanTemperature.toFixed(2)} K`], ['Vapor mixing ratio', `${(1000 * q.vapor).toFixed(3)} g/kg`], ['Cloud liquid', `${(1000 * q.liquid).toFixed(3)} g/kg`], ['Relative humidity', `${(100 * q.relativeHumidity).toFixed(1)}%`], ['Sensible heat flux', `${signed(q.sensibleFlux, 2)} W/m²`], ['Latent heat flux', `${signed(q.latentFlux, 2)} W/m²`], ['Energy residual', `${signed(q.energyBudget, 4)} J/m²`], ['Water residual', `${q.waterBudget.toExponential(1).replace(/-/g, '−')} kg/m²`]];
  $('metrics').replaceChildren(...metrics.map(([name, value]) => { const d = document.createElement('div'), a = document.createElement('small'), b = document.createElement('strong'); d.className = 'metric'; a.textContent = name; b.textContent = value; d.append(a, b); return d; }));
  $('hud').textContent = q.time ? `After ${(q.time / 3600).toFixed(0)} h` : 'Start';
  tag(labels.air, 'Air', `${q.airTemperature.toFixed(1)} K · ${celsius(q.airTemperature)}`); tag(labels.sea, 'Sea', `${q.oceanTemperature.toFixed(1)} K · ${celsius(q.oceanTemperature)}`);
  tag(labels.heat, 'Heat', `${signed(Math.abs(q.sensibleFlux), 0)} W/m²`); tag(labels.vapor, 'Vapor', `${signed(Math.abs(q.latentFlux), 0)} W/m²`);
  scene?.set({ air: q.airTemperature, sea: q.oceanTemperature, heat: q.sensibleFlux, vapor: q.latentFlux, liquid: 1000 * q.liquid, humidity: q.relativeHumidity, wind: +$('wind').value }, jump);
  drawCharts(); $('step').disabled = $('play').disabled = $('run').disabled = q.time >= DAY;
}
function pause() { clearInterval(timer); timer = null; $('play').textContent = 'Play 24 hours'; }
function reset() {
  pause(); for (const b of starts) b.setAttribute('aria-pressed', String(b.dataset.start === ids.map((id) => +$(id).value).join(',')));
  for (const id in controls) $(`${id}-value`).textContent = controls[id](+$(id).value);
  try { model = airSeaColumn({ airTemperature: +$('air').value, oceanTemperature: +$('ocean').value, vapor: +$('vapor').value / 1000, wind: +$('wind').value, oceanDepth: +$('depth').value }); history = [model.diagnostics()]; $('status').textContent = scene ? 'Ready. Nothing enters or leaves the block, so energy and water must add up.' : '3D view unavailable; the numbers and charts still work.'; paint(history[0], true); }
  catch (e) { $('status').textContent = e.message; }
}
function step() {
  if (stats.time >= DAY) { pause(); return; }
  try { const q = model.advance(Math.min(3600, DAY - stats.time)); history.push(q); paint(q); if (q.time >= DAY) pause(); }
  catch (e) { pause(); $('status').textContent = e.message; $('step').disabled = $('play').disabled = $('run').disabled = true; }
}
for (const id in controls) $(id).oninput = reset;
for (const b of starts) b.onclick = () => { b.dataset.start.split(',').forEach((v, i) => { $(ids[i]).value = v; }); reset(); };
$('step').onclick = step; $('reset').onclick = reset;
$('play').onclick = () => { if (timer) { pause(); return; } $('play').textContent = 'Pause'; timer = setInterval(step, 400); };
$('run').onclick = () => { pause(); for (let i = 0; i < 24 && stats.time < DAY && !$('step').disabled; i++) step(); };
$('export').onclick = () => {
  const fields = ['time', 'airTemperature', 'oceanTemperature', 'vapor', 'liquid', 'relativeHumidity', 'sensibleFlux', 'latentFlux', 'evaporationFlux', 'energyBudget', 'waterBudget'];
  const url = URL.createObjectURL(new Blob([[fields.join(','), ...history.map((d) => fields.map((k) => d[k]).join(','))].join('\n')], { type: 'text/csv' })), a = document.createElement('a'); a.href = url; a.download = 'hive-air-sea-column.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
window.__airSeaStats = () => ({ ...stats, historyLength: history.length, webgl: !!scene });
reset();
