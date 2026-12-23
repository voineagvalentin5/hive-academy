import { SHAPES, MATERIALS, wall, lattice, testBlock, alongTubes, rate, sandwich } from './structures-core.mjs';
import { bindOrbit, pixelRatio, clamp } from '/science/lab-core/runtime.mjs';

const $ = (id) => document.getElementById(id), names = Object.keys(SHAPES), calm = matchMedia('(prefers-reduced-motion: reduce)');
const LOOK = { wax: [0xe0932f, 0, 0.5], pla: [0x1f9fb4, 0, 0.45], aluminium: [0xcfd4da, 0.85, 0.34], steel: [0x7d8288, 0.9, 0.36], titanium: [0xa39488, 0.85, 0.42] };
const state = { load: 'press', material: 'aluminium', rho: 0.1, push: 0 };
const blocks = Object.fromEntries(names.map((k) => [k, lattice(k)])), solved = new Map();
let results = {}, peak = 1, view = null, timer = 0;

// Force on a 10 cm x 10 cm sample, as the mass whose weight gives it.
const mass = (kg) => { const d = kg < 100 ? 1 : kg < 1000 ? 5 : kg < 10000 ? 50 : 500; if (kg < 10) return `${kg.toFixed(1)} kg`; const r = Math.round(kg / d) * d; return r < 1000 ? `${r} kg` : `${(r / 1000).toLocaleString('en', { maximumFractionDigits: r < 1e4 ? 2 : 1 })} tonnes`; };
const load = (mpa) => mass(mpa * 1e4 / 9.80665);
const stiff = (mpa) => (mpa >= 1000 ? `${(mpa / 1000).toPrecision(3)} GPa` : `${mpa.toPrecision(2)} MPa`);
const row = (cells, cls) => { const tr = document.createElement('tr'); if (cls) tr.className = cls; cells.forEach((c, i) => { const d = document.createElement(i ? 'td' : 'th'); if (!i) d.scope = 'row'; d.textContent = c; tr.append(d); }); return tr; };

function solve() {
  results = {};
  for (const k of names) {
    if (state.load === 'tubes') { results[k] = alongTubes(k, state.rho, state.material); continue; }
    const id = `${k}${state.load}${state.rho}`;
    if (!solved.has(id)) solved.set(id, testBlock(blocks[k], wall(k, state.rho).t, state.load));
    results[k] = { ...rate(blocks[k], solved.get(id), state.material), raw: solved.get(id) };
  }
  peak = 1.08 * Math.max(...names.map((k) => results[k].limit));
  view?.build(); show(); tables();
}
// The slider is squared so that the weak shapes get room at the low end.
const stressNow = () => peak * (state.push / 100) ** 2;
function show() {
  const s = stressNow(), broke = names.filter((k) => s >= results[k].limit), left = names.filter((k) => s < results[k].limit);
  $('pushOut').textContent = load(s); $('push').setAttribute('aria-valuetext', load(s)); $('push').value = state.push;
  const order = [...names].sort((a, b) => results[b].limit - results[a].limit), n = (k) => SHAPES[k].name, times = (a, b) => { const q = a / b; return q < 1.05 ? 'about as much as' : `${q < 3 ? q.toFixed(1) : Math.round(q)} times as much as`; };
  const top = results[order[0]].limit, tie = order.filter((k) => top / results[k].limit < 1.02);
  $('say').textContent = !state.push ? 'Nothing is pushing yet.' : !broke.length ? 'All three are holding.'
    : left.length ? `${broke.map(n).join(' and ')} gave way. ${left.map(n).join(' and ')} still holding.`
    : tie.length === 3 ? 'All three gave way together, because here the material itself is the limit.' : tie.length === 2 ? `All gave way. ${tie.map(n).join(' and ')} tied, holding ${times(top, results[order[2]].limit)} the ${n(order[2]).toLowerCase()}.`
    : `All gave way. The ${n(order[0]).toLowerCase()} held ${times(top, results[order[2]].limit)} the ${n(order[2]).toLowerCase()}.`;
  $('rows').replaceChildren(...names.map((k) => row([n(k), stiff(results[k].modulus), load(results[k].limit), results[k].mode], s >= results[k].limit ? 'broke' : '')));
  $('cap').textContent = `${MATERIALS[state.material].name}, ${Math.round(state.rho * 100)}% wall and ${Math.round(100 - state.rho * 100)}% air. The push is spread over a patch 10 cm by 10 cm.`;
  view?.update(s);
}
function tables() {
  $('matRows').replaceChildren(...Object.entries(MATERIALS).map(([k, m]) => { const r = alongTubes('hexagon', state.rho, k), kg = state.rho * m.density / 1000, hold = r.limit * 1e4 / 9.80665; return row([m.name, kg < 1 ? `${Math.round(kg * 1000)} g` : `${kg.toFixed(2)} kg`, mass(hold), r.mode, Math.round(hold / kg / 100) * 100 >= 1000 ? (Math.round(hold / kg / 100) * 100).toLocaleString('en') : Math.round(hold / kg)]); }));
}
function pick(group, attr, value) { for (const b of $(group).children) b.setAttribute('aria-pressed', b.dataset[attr] === value); }
function stop() { cancelAnimationFrame(timer); timer = 0; $('go').textContent = state.push >= 100 ? 'Let go' : 'Press until they give way'; }

$('materials').append(...Object.entries(MATERIALS).map(([k, m]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.material = k; b.textContent = m.name; return b; }));
$('matData').append(...Object.values(MATERIALS).map((m) => row([m.name, m.E.toLocaleString('en'), m.yield, m.density.toLocaleString('en')])));
for (const [group, attr] of [['loads', 'load'], ['materials', 'material']]) $(group).addEventListener('click', (e) => { const v = e.target.closest('button')?.dataset[attr]; if (!v) return; state[attr] = v; state.push = 0; pick(group, attr, v); stop(); solve(); });
$('rho').addEventListener('input', (e) => { state.rho = e.target.value / 100; $('rhoOut').textContent = `${e.target.value}%`; stop(); solve(); });
$('push').addEventListener('input', (e) => { state.push = +e.target.value; stop(); show(); });
$('go').addEventListener('click', () => {
  if (timer) return stop();
  if (state.push >= 100) { state.push = 0; show(); return stop(); }
  if (calm.matches) { state.push = 100; show(); return stop(); }
  const from = state.push, t0 = performance.now(); $('go').textContent = 'Pause';
  const tick = (now) => { state.push = Math.min(100, from + Math.max(0, now - t0) / 60); show(); if (state.push >= 100) stop(); else timer = requestAnimationFrame(tick); };
  timer = requestAnimationFrame(tick);
});

// Sandwich panel against a solid sheet of the same mass.
function panel() {
  const core = +$('core').value, r = sandwich({ material: 'aluminium', skin: 1, core, rho: 0.04, load: 98.0665 }), px = 0.5; // drawing is 1 px = 2 mm in both directions
  const beam = (y, h, d, cls) => { const p = []; for (let i = 0; i <= 40; i++) { const x = i / 40, q = Math.min(x, 1 - x); p.push([50 + 500 * x, y + d * px * (3 * q - 4 * q ** 3)]); } const w = Math.max(1.5, h * px); return `<path d="M${p.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="${cls}" stroke-width="${w}"/>`; };
  $('coreOut').textContent = `${core} mm`;
  $('bend').innerHTML = `<text x="50" y="22">Honeycomb panel sags ${r.deflection.toFixed(1)} mm</text>${beam(44, r.total, r.deflection, '#e0b56a')}<text x="50" y="92">Solid sheet, same weight, sags ${r.solidDeflection.toFixed(0)} mm</text>${beam(104, r.solid, r.solidDeflection, '#9fb4c4')}`;
  $('bendSay').textContent = `The panel weighs ${(r.mass * 1000).toFixed(0)} g and is ${r.stiffer < 10 ? r.stiffer.toFixed(1) : Math.round(r.stiffer)} times stiffer than a solid sheet of the same weight.`;
}
$('core').addEventListener('input', panel); panel();
$('rhoOut').textContent = '10%'; pick('materials', 'material', state.material); solve();
import('./view.js').then((m) => { view = m.createView({ canvas: $('scene'), tags: $('tags'), note: $('note'), blocks, state, LOOK, names, get: () => results, bindOrbit, pixelRatio, clamp }); view.build(); show(); })
  .catch((e) => { console.warn('3D view unavailable', e); $('scene').hidden = true; $('fallback').hidden = false; $('note').textContent = '3D is not available on this device. The controls and results still work.'; });
