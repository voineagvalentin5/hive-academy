// Hive Academy · Protein Architecture · the page controller.
// Chapters, selection, callouts, plots, tour, quiz and the peptide builder. All science lives in the modules it imports
// (analysis, calc, scenes, parts) and is tested in Node; this file only connects it to the page. No network requests, no storage
// except what /learning/depth.js already keeps (the chosen learning depth).
import { AMINO, ORDER } from './data/aminoacids.mjs';
import { enzyme } from './data/enzyme-1pwc.mjs';
import { derived } from './data/derived.mjs';
import * as P from './parts.mjs';
import * as C from './calc.mjs';
import * as A from './analysis.mjs';
import * as S from './scenes.mjs';
import { softwareView, webglView, DEFAULT_CAM } from './mol-view.mjs';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const NS = 'http://www.w3.org/2000/svg';
const DEPTH_KEY = 'hive-academy-learning-depth-v1';
const E = derived.enzyme, L = derived.ligand, M = derived.dimer;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const pressed = (e, v) => e?.setAttribute('aria-pressed', String(!!v));
const el = (tag, props = {}, text) => { const e = document.createElement(tag); Object.assign(e, props); if (text !== undefined) e.textContent = text; return e; };
const svg = (parent, tag, attrs = {}, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; parent.append(e); return e; };
const hexOf = (c) => `#${c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
const name3 = (a) => AMINO[a].three[0] + AMINO[a].three.slice(1).toLowerCase();
const by = new Map(enzyme.residues.map((r) => [r.n, r]));
const CHAPTERS = ['amino', 'layers', 'fold', 'enzyme', 'binding'];
const LAYERS = ['primary', 'secondary', 'tertiary', 'quaternary'];

// ---------------------------------------------------------------------------------------------------------------------------------
const params = new URLSearchParams(location.search);
function readDepth() {
  const u = params.get('depth');
  if (/^[0-5]$/.test(u || '')) return Number(u);
  try { const v = localStorage.getItem(DEPTH_KEY); if (v !== null && /^[0-5]$/.test(v)) return Number(v); } catch (e) { /* private mode */ }
  return 1;
}
const st = {
  chapter: CHAPTERS.includes(params.get('chapter')) ? params.get('chapter') : 'layers',
  layer: LAYERS.includes(params.get('layer')) ? params.get('layer') : 'tertiary',
  aa: ORDER.includes(params.get('aa')) ? params.get('aa') : 'W', join: false, planes: true, family: null,
  mode: 'burial', cut: 0.2, showCore: false, showCharged: false, slice: 0,
  enzymeView: 'site', t: { pocket: true, link: true, oxy: true, hbond: true, ionic: true, hyd: true },
  bind: 'drug', qInterface: false, qAsp: true, bInterface: true, bAsp: true,
  sel: null, focus: new Set(), motif: null, pair: null, depth: readDepth(), role: null,
};
let view = null, scene = null, sceneName = '', playing = false, labels = true, raf = 0, last = 0, drag = null, shown = true;
const cam = { ...DEFAULT_CAM, goal: { target: [0, 0, 0], radius: 30 } };
const cache = new Map();

// ---------------------------------------------------------------------------------------------------------------------------------
// Which scene a chapter shows, and what the camera frames.
function wantedScene() {
  if (st.chapter === 'amino') return st.join ? 'peptide' : `amino:${st.aa}`;
  if (st.chapter === 'layers') return st.layer === 'primary' ? 'trace' : st.layer === 'quaternary' ? 'dimer' : 'enzyme';
  if (st.chapter === 'binding') return st.bind === 'dimer' ? 'dimer' : 'enzyme';
  return 'enzyme';
}
const kindOf = (name) => (name.startsWith('amino') ? 'amino' : name);
function build(name, quality) {
  if (name.startsWith('amino:')) return S.aminoScene(name.slice(6));
  if (name === 'peptide') return S.peptideScene(62, 4);
  if (name === 'trace') return S.traceScene();
  return S.proteinScene(name, quality);
}
function getScene(name) {
  const q = view?.quality || 'high';
  const k = `${name}:${q}`;
  if (!cache.has(k)) cache.set(k, build(name, q));
  return cache.get(k);
}
function wantsSite() { return (st.chapter === 'enzyme' && st.enzymeView === 'site') || (st.chapter === 'binding' && st.bind === 'drug'); }
function goalFocus() {
  if (!scene) return { center: [0, 0, 0], radius: 30 };
  return wantsSite() && scene.focus.site ? scene.focus.site : scene.focus.whole;
}
function animateCamera() {
  const g = goalFocus();
  cam.goal = { target: g.center, radius: g.radius };
  if (reduced.matches || !view) { cam.target = [...g.center]; cam.radius = g.radius; draw(); return; }
  const from = { target: [...cam.target], radius: cam.radius }, t0 = performance.now(), dur = 650;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur), e = k * k * (3 - 2 * k);
    cam.target = from.target.map((v, i) => v + (g.center[i] - v) * e);
    cam.radius = from.radius + (g.radius - from.radius) * e;
    draw();
    if (k < 1 && cam.goal.radius === g.radius) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Style: everything the chapter and the selection ask for, applied to the scene.
const PICKS = { drug: () => new Set(L.pocket.map((x) => `A:${x.n}`)) };
function nonpolarBuried() { return new Set(enzyme.residues.filter((r, i) => ['aliphatic', 'aromatic'].includes(AMINO[r.aa].cls) && E.rsa[i] < st.cut).map((r) => `A:${r.n}`)); }
function chargedExposed() { return new Set(enzyme.residues.filter((r, i) => ['positive', 'negative'].includes(AMINO[r.aa].cls) && E.rsa[i] >= 0.4).map((r) => `A:${r.n}`)); }
const ifaceKeys = () => new Set([...M.interface.A.map((n) => `A:${n}`), ...M.interface.B.map((n) => `B:${n}`)]);
const rangeKeys = (a, b, chain = 'A') => new Set(Array.from({ length: b - a + 1 }, (_, i) => `${chain}:${a + i}`));

function selectionFocus(sel) {
  if (!sel) return new Set();
  switch (sel.kind) {
    case 'helix': return rangeKeys(E.featured.helix.from, E.featured.helix.to);
    case 'sheet': return scene?.meta?.sheetRun ? rangeKeys(scene.meta.sheetRun.from, scene.meta.sheetRun.to) : new Set();
    case 'loop': return rangeKeys(E.featured.loop.from, E.featured.loop.to);
    case 'residue': return new Set([sel.key]);
    case 'acyl_link': return new Set(['A:62']);
    case 'oxyanion': return new Set(['A:62', 'A:301']);
    case 'ionic': return new Set(['A:285']);
    case 'hydrophobic_contact': return new Set(L.hydrophobic.residues.map((r) => `A:${r.n}`));
    case 'hbond': case 'active_site': return PICKS.drug();
    case 'interface': return ifaceKeys();
    case 'catalytic_pair': return new Set(['A:25', 'B:125']);
    default: return new Set();
  }
}

function styleFor() {
  const focus = new Set(selectionFocus(st.sel)), sticks = new Set();
  for (const k of st.focus) focus.add(k);
  const show = {};
  let mode = 'ss', opacity = 1, ribbon = true, dim = false;
  const ch = st.chapter;
  if (scene.kind === 'enzyme') {
    if (ch === 'layers') { show.ligand = st.layer === 'tertiary'; mode = st.layer === 'secondary' ? 'ss' : 'ss'; }
    if (ch === 'fold') {
      mode = st.mode; show.ligand = false;
      if (st.showCore) for (const k of nonpolarBuried()) sticks.add(k);
      if (st.showCharged) for (const k of chargedExposed()) sticks.add(k);
    }
    if (ch === 'enzyme') {
      show.ligand = true; show.link = st.t.link; show.oxyanion = st.t.oxy; opacity = st.enzymeView === 'site' ? 0.3 : 0.5;
      if (st.t.pocket) for (const k of PICKS.drug()) sticks.add(k);
    }
    if (ch === 'binding') {
      show.ligand = true; show.link = true; show.hbond = st.t.hbond; show.ionic = st.t.ionic; show.hydrophobic = st.t.hyd; opacity = 0.3;
      for (const k of PICKS.drug()) sticks.add(k);
    }
  } else if (scene.kind === 'dimer') {
    mode = 'chain';
    if (ch === 'layers') { show.asp = st.qAsp; if (st.qInterface) for (const k of ifaceKeys()) sticks.add(k); }
    if (ch === 'binding') { show.asp = st.bAsp; if (st.bInterface) for (const k of ifaceKeys()) sticks.add(k); }
    for (const k of ['A:25', 'B:125']) if (show.asp) sticks.add(k);
  }
  if (focus.size && ['helix', 'sheet', 'loop', 'residue'].includes(st.sel?.kind)) dim = true;
  if (st.motif) for (const n of st.motif) focus.add(`A:${n}`);
  if (st.motif && scene.kind === 'enzyme') dim = true;
  return { mode, cut: st.cut, opacity, focus, dim, sticks, show, ribbon };
}

function paint() {
  if (!view || !scene) return;
  if (scene.kind === 'amino') S.paintAmino(scene, { role: st.role });
  else if (scene.kind === 'peptide') { S.paintPeptide(scene, { role: { amino: 'backbone', alpha: 'backbone', carboxyl: 'backbone' }[st.role] ?? st.role }); for (const p of scene.polys) if (!st.planes) p.on = 0; }
  else if (scene.kind === 'trace') S.paintTrace(scene, { focus: new Set([...selectionFocus(st.sel), ...st.focus]) });
  else S.paintProtein(scene, styleFor());
  view.refresh();
  draw();
}

// ---------------------------------------------------------------------------------------------------------------------------------
function loadScene(force = false) {
  const name = wantedScene();
  if (!force && name === sceneName && scene) { paint(); return; }
  sceneName = name;
  scene = getScene(name);
  if (view) view.load(scene);
  if (!scene.focus) return;
  const small = name.startsWith('amino:') || name === 'peptide';
  if (small || cam.small !== small || !cam.fresh) { cam.yaw = scene.defaultCam.yaw; cam.pitch = scene.defaultCam.pitch; cam.zoom = 1; }
  cam.small = small; cam.fresh = true;
  cam.slice = st.chapter === 'fold' ? st.slice : 0;
  animateCamera();
  buildCallouts();
  buildLegend();
  tag();
  paint();
}
function tag() {
  const t = {
    amino: `${AMINO[st.aa]?.three || ''} · FREE AMINO ACID · HEAVY ATOMS`.toUpperCase(),
    peptide: `1PWC · RESIDUES 62–65 · X-RAY · ${enzyme.resolution.toFixed(2)} Å`,
    trace: '1PWC · 345 AMINO ACIDS · ONE BEAD EACH',
    enzyme: `1PWC · R61 DD-PEPTIDASE + PENICILLIN G · X-RAY · ${enzyme.resolution.toFixed(2)} Å`,
    dimer: '1QBS · HIV-1 PROTEASE DIMER · X-RAY',
  }[kindOf(sceneName)];
  $('pdb-tag').textContent = t;
  const alt = {
    amino: `${AMINO[st.aa]?.name} as ball-and-stick atoms.`, peptide: 'Four amino acids from the enzyme joined by peptide bonds, with the flat peptide planes drawn.',
    trace: 'The enzyme as a string of 345 beads, one per amino acid.', enzyme: st.chapter === 'layers' || st.chapter === 'fold' ? 'The folded enzyme as a ribbon with helices, sheets and loops, and penicillin G bound in its pocket.' : 'The active site of the enzyme with the bound, ring-opened penicillin G.',
    dimer: 'Two identical HIV-1 protease chains forming a dimer.',
  }[kindOf(sceneName)];
  $('scene-alt').textContent = alt;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Callouts and the legend.
function calloutDefs() {
  const sc = scene.anchors || {};
  const c = (id, label, anchor, sel, slot, extra = {}) => ({ id, label, anchor, sel, slot, ...extra });
  const n = sceneName;
  if (n.startsWith('amino:')) return [c('amino_group', 'AMINO<br>GROUP', 'amino', { kind: 'amino_group', aa: st.aa }, 'l1'), c('alpha_carbon', 'ALPHA<br>CARBON', 'alpha', { kind: 'alpha_carbon', aa: st.aa }, 'l2'), c('carboxyl', 'CARBOXYL<br>GROUP', 'carboxyl', { kind: 'carboxyl', aa: st.aa }, 'r1'), c('side_chain', 'SIDE CHAIN<br>(R)', 'side', { kind: 'side_chain', aa: st.aa }, 'r2')];
  if (n === 'peptide') return [c('nterm', 'N-TERMINUS<br>(START)', 'nterm', { kind: 'amino_group', aa: 'S' }, 'l1'), c('side', 'SIDE<br>CHAINS', 'side', { kind: 'side_chain', aa: 'K' }, 'l2'), c('pbond', 'PEPTIDE<br>BOND', 'pbond', { kind: 'peptide_bond', role: 'pbond' }, 'r1'), c('plane', 'PEPTIDE<br>PLANE', 'plane', { kind: 'peptide_bond', role: 'plane' }, 'r2'), c('cterm', 'C-TERMINUS<br>(END)', 'cterm', { kind: 'carboxyl', aa: 'K' }, 'r3')];
  if (n === 'trace') return [c('nterm', 'N-TERMINUS<br>(START)', 'nterm', { kind: 'primary' }, 'l1'), c('mid', 'ONE BEAD =<br>ONE AMINO ACID', 'mid', { kind: 'primary' }, 'l2'), c('cterm', 'C-TERMINUS<br>(END)', 'cterm', { kind: 'primary' }, 'r1')];
  if (n === 'dimer') return [c('chainA', 'CHAIN A', 'chainA', { kind: 'quaternary' }, 'l1'), c('chainB', 'CHAIN B', 'chainB', { kind: 'quaternary' }, 'l2'), c('catalytic', 'SHARED<br>ACTIVE SITE', 'catalytic', { kind: 'catalytic_pair' }, 'r1'), c('interface', 'INTERFACE', 'interface', { kind: 'interface' }, 'r2')];
  if (st.chapter === 'enzyme') return [c('ser62', 'SERINE 62<br>COVALENT BOND', 'ser62', { kind: 'acyl_link' }, 'l1'), c('oxyanion', 'OXYANION<br>HOLE', 'oxyanion', { kind: 'oxyanion' }, 'l2'), c('ligand', 'BOUND<br>PENICILLIN G', 'ligand', { kind: 'ligand' }, 'r1'), c('arg285', 'ARGININE 285<br>CHARGE PAIR', 'arg285', { kind: 'ionic' }, 'r2'), c('f120', 'PHENYLALANINE 120<br>OILY CONTACT', 'pocketF120', { kind: 'hydrophobic_contact' }, 'r3')];
  if (st.chapter === 'binding') return [c('oxyanion', 'HYDROGEN<br>BONDS', 'oxyanion', { kind: 'hbond' }, 'l1'), c('arg285', 'CHARGE<br>PAIR', 'arg285', { kind: 'ionic' }, 'l2'), c('f120', 'OILY<br>CONTACTS', 'pocketF120', { kind: 'hydrophobic_contact' }, 'l3'), c('ligand', 'BOUND<br>PENICILLIN G', 'ligand', { kind: 'ligand' }, 'r1')];
  if (st.chapter === 'fold') return [c('core', 'OILY CORE', 'coreAnchor', { kind: 'core' }, 'l1'), c('nterm', 'N-TERMINUS', 'nterm', { kind: 'folding' }, 'r1'), c('cterm', 'C-TERMINUS', 'cterm', { kind: 'folding' }, 'r2')];
  return [c('helix', 'ALPHA<br>HELIX', 'helix', { kind: 'helix' }, 'l1'), c('sheet', 'BETA<br>SHEET', 'sheet', { kind: 'sheet' }, 'l2'), c('loop', 'LOOP / TURN', 'loop', { kind: 'loop' }, 'l3'), c('ligand', 'BOUND<br>PENICILLIN G', 'ligand', { kind: 'ligand' }, 'r1', { hideIf: () => st.layer !== 'tertiary' }), c('active', 'ACTIVE<br>SITE', 'ser62', { kind: 'active_site' }, 'r2', { hideIf: () => st.layer !== 'tertiary' })].filter((x) => !x.hideIf?.());
}
let callouts = [];
function coreAnchor() {
  const pts = enzyme.residues.filter((r, i) => ['aliphatic', 'aromatic'].includes(AMINO[r.aa].cls) && E.rsa[i] < 0.05).map((r) => r.ca);
  const c = pts.reduce((s, p) => s.map((v, i) => v + p[i] / pts.length), [0, 0, 0]);
  return pts.reduce((b, p) => (Math.hypot(...p.map((v, i) => v - c[i])) < Math.hypot(...b.map((v, i) => v - c[i])) ? p : b), pts[0]);
}
function buildCallouts() {
  const host = $('callouts');
  host.replaceChildren();
  if (scene && !scene.anchors.coreAnchor && scene.kind === 'enzyme') scene.anchors.coreAnchor = coreAnchor();
  callouts = calloutDefs().filter((c) => scene.anchors[c.anchor]);
  for (const c of callouts) {
    const b = el('button', { className: 'callout', type: 'button' });
    b.innerHTML = c.label; b.dataset.slot = c.slot; b.dataset.part = c.id;
    b.setAttribute('aria-label', c.label.replace(/<br>/g, ' ').toLowerCase());
    b.onclick = () => select(c.sel);
    host.append(b); c.node = b;
  }
}
function labelLines() {
  const host = $('leaders');
  host.replaceChildren();
  if (!labels || !view || !scene) return;
  const rect = stage.getBoundingClientRect();
  host.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);
  for (const c of callouts) {
    const p = view.project(scene.anchors[c.anchor]);
    if (!p || !c.node || c.node.hidden) continue;
    const q = c.node.getBoundingClientRect(), x = q.left - rect.left + q.width / 2, y = q.top - rect.top + q.height / 2;
    const edge = x < p[0] ? q.right - rect.left : q.left - rect.left;
    svg(host, 'path', { d: `M${edge} ${y} H${(edge + p[0]) / 2} L${p[0]} ${p[1]}`, stroke: '#b7d5e2', 'stroke-width': 1, fill: 'none', opacity: 0.8 });
    svg(host, 'circle', { cx: p[0], cy: p[1], r: 2.8, fill: '#e4f4ff' });
  }
}
function buildLegend() {
  const sw = (c, t) => `<span><i style="background:${hexOf(c)}"></i>${t}</span>`;
  let html = '';
  if (scene.kind === 'amino' || scene.kind === 'peptide') html = sw(S.COLORS.N, 'Nitrogen') + sw(S.COLORS.O, 'Oxygen') + sw(S.COLORS.C, 'Carbon (backbone)') + sw(S.COLORS[AMINO[st.aa].cls], 'Carbon (side chain)');
  else if (scene.kind === 'trace') html = Object.keys(S.CLASS_LABEL).map((k) => sw(S.COLORS[k], S.CLASS_LABEL[k])).join('');
  else if (scene.kind === 'dimer') html = sw(S.COLORS.A, 'Chain A') + sw(S.COLORS.B, 'Chain B') + sw(S.COLORS.hbond, 'Aspartate pair');
  else if (st.chapter === 'fold' && st.mode === 'hydropathy') html = '<span class="ramp"><i></i>water-liking → water-avoiding</span>';
  else if (st.chapter === 'fold' && st.mode === 'burial') html = sw(S.burialColor(0, st.cut), `Buried (under ${Math.round(100 * st.cut)}% exposed)`) + sw(S.burialColor(1, st.cut), 'Exposed');
  else if (st.chapter === 'fold' && st.mode === 'class') html = Object.keys(S.CLASS_LABEL).map((k) => sw(S.COLORS[k], S.CLASS_LABEL[k])).join('');
  else html = sw(S.COLORS.helix, 'Helix') + sw(S.COLORS.sheet, 'Strand') + sw(S.COLORS.loop, 'Loop') + ((st.chapter === 'layers' && st.layer === 'tertiary') || st.chapter === 'enzyme' ? sw(S.COLORS.gold, 'Penicillin G') : '');
  $('legend').innerHTML = html;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Drawing and the camera.
function draw() {
  if (!view || !scene) return;
  cam.slice = st.chapter === 'fold' ? st.slice : 0;
  view.draw(cam);
  labelLines();
}
function schedule() {
  if (raf || !playing || document.hidden || !shown) return;
  raf = requestAnimationFrame((t) => {
    raf = 0;
    if (!playing) return;
    if (!last || t - last >= 33) { if (last) cam.yaw += Math.min(t - last, 100) * 2 * Math.PI / 24000; last = t; draw(); }
    schedule();
  });
}
function play(v) {
  playing = v && !reduced.matches; last = 0;
  pressed($('play'), playing); $('play').textContent = playing ? 'Ⅱ Pause' : '▶ Rotate';
  if (playing) schedule(); else if (raf) { cancelAnimationFrame(raf); raf = 0; }
}
function control(id) {
  play(false);
  if (id === 'left') cam.yaw -= 0.24; if (id === 'right') cam.yaw += 0.24;
  if (id === 'up') cam.pitch = Math.min(1.45, cam.pitch + 0.18); if (id === 'down') cam.pitch = Math.max(-1.45, cam.pitch - 0.18);
  if (id === 'plus') cam.zoom = Math.min(3, cam.zoom * 1.15); if (id === 'minus') cam.zoom = Math.max(0.5, cam.zoom / 1.15);
  if (id === 'reset') { cam.yaw = scene.defaultCam.yaw; cam.pitch = scene.defaultCam.pitch; cam.zoom = 1; }
  draw();
}
for (const id of ['left', 'right', 'up', 'down', 'plus', 'minus', 'reset']) $(id).onclick = () => control(id);
$('play').onclick = () => play(!playing);
$('labels').onclick = () => { labels = !labels; pressed($('labels'), labels); $('labels').textContent = labels ? 'Labels on' : 'Labels off'; stage.classList.toggle('no-labels', !labels); draw(); };
$('fullscreen').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else if (stage.requestFullscreen) await stage.requestFullscreen(); else $('render-status').textContent = 'Fullscreen is not supported on this device.'; } catch { $('render-status').textContent = 'Fullscreen is unavailable.'; } };

function pick(cx, cy) {
  if (!view || !scene) return;
  const rect = stage.getBoundingClientRect();
  let best = null;
  for (const pk of scene.picks) {
    if (scene.kind === 'enzyme' || scene.kind === 'dimer') { const info = scene.res.get(pk.key); if (!info) continue; }
    const p = view.project(pk.p);
    if (!p) continue;
    const d = Math.hypot(cx - rect.left - p[0], cy - rect.top - p[1]) - p[2] * 0.15;
    if (d < 26 && (!best || d < best.d)) best = { pk, d };
  }
  if (!best) return;
  const key = best.pk.key;
  if (scene.kind === 'amino') { const role = key.split(':')[1]; select({ kind: { amino: 'amino_group', alpha: 'alpha_carbon', carboxyl: 'carboxyl', side: 'side_chain' }[role], aa: st.aa }); return; }
  if (scene.kind === 'peptide') { const a = scene.atoms[best.pk.i]; select(key === 'atom:side' ? { kind: 'side_chain', aa: a.aa } : { kind: 'peptide_bond', role: 'pbond' }); return; }
  selectResidue(key);
}
for (const c of [$('model'), $('software')]) {
  c.addEventListener('pointerdown', (e) => { play(false); drag = { x: e.clientX, y: e.clientY, moved: false }; c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true; cam.yaw += dx * 0.009; cam.pitch = Math.max(-1.45, Math.min(1.45, cam.pitch + dy * 0.009)); drag.x = e.clientX; drag.y = e.clientY; draw(); });
  c.addEventListener('pointerup', (e) => { if (drag && !drag.moved) pick(e.clientX, e.clientY); drag = null; });
  for (const evt of ['pointercancel', 'lostpointercapture']) c.addEventListener(evt, () => { drag = null; });
  c.addEventListener('keydown', (e) => { const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '+': 'plus', '=': 'plus', '-': 'minus', Home: 'reset' }[e.key]; if (k) { e.preventDefault(); control(k); } });
}
new ResizeObserver(() => draw()).observe(stage);
new IntersectionObserver((entries) => { shown = entries[0].isIntersecting; last = 0; if (shown) schedule(); }).observe(stage);
document.addEventListener('visibilitychange', () => { last = 0; schedule(); });
reduced.addEventListener('change', (e) => { if (e.matches) play(false); });

// ---------------------------------------------------------------------------------------------------------------------------------
// Selection and the inspector.
const PART_BUTTONS = {
  amino: [['amino', 'Amino acid'], ['amino_group', 'Amino group'], ['alpha_carbon', 'Alpha carbon'], ['carboxyl', 'Carboxyl group'], ['side_chain', 'Side chain'], ['peptide_bond', 'Peptide bond']],
  layers: [['primary', 'Sequence'], ['helix', 'Helix'], ['sheet', 'Sheet'], ['loop', 'Loop'], ['ramachandran', 'Ramachandran'], ['tertiary', 'Tertiary'], ['quaternary', 'Quaternary']],
  fold: [['core', 'Oily core'], ['folding', 'How a chain folds'], ['tertiary', 'Tertiary']],
  enzyme: [['active_site', 'Active site'], ['acyl_link', 'Covalent bond'], ['oxyanion', 'Oxyanion hole'], ['ligand', 'Penicillin G']],
  binding: [['hbond', 'Hydrogen bonds'], ['ionic', 'Charge pair'], ['hydrophobic_contact', 'Oily contacts'], ['interface', 'Interface'], ['catalytic_pair', 'Aspartates'], ['kd', 'Kd']],
};
const CHAPTER_OF = { amino: 'amino', amino_group: 'amino', alpha_carbon: 'amino', carboxyl: 'amino', side_chain: 'amino', peptide_bond: 'amino', primary: 'layers', helix: 'layers', sheet: 'layers', loop: 'layers', ramachandran: 'layers', tertiary: 'layers', quaternary: 'layers', core: 'fold', folding: 'fold', active_site: 'enzyme', acyl_link: 'enzyme', oxyanion: 'enzyme', ligand: 'enzyme', hbond: 'binding', ionic: 'binding', hydrophobic_contact: 'binding', interface: 'binding', catalytic_pair: 'binding', kd: 'binding' };
const LAYER_OF = { primary: 'primary', helix: 'secondary', sheet: 'secondary', loop: 'secondary', ramachandran: 'secondary', tertiary: 'tertiary', quaternary: 'quaternary' };
const ROLE_OF = { amino_group: 'amino', alpha_carbon: 'alpha', carboxyl: 'carboxyl', side_chain: 'side', amino: null };

function buildPartButtons() {
  const host = $('part-buttons');
  host.replaceChildren();
  for (const [kind, label] of PART_BUTTONS[st.chapter]) {
    const b = el('button', { type: 'button' }, label);
    b.dataset.kind = kind; pressed(b, st.sel?.kind === kind);
    b.onclick = () => select({ kind, aa: st.aa });
    host.append(b);
  }
}
function renderPartText() {
  const sel = st.sel;
  const text = sel ? P.explain(sel, st.depth) : '';
  $('part-title').textContent = sel ? P.title(sel) : 'Choose a part';
  $('part-detail').textContent = sel ? text : 'Tap a label on the model, a bead or a button above to read about it at your learning depth.';
  $('part-depth').textContent = `Learning depth: ${P.LEVEL_NAMES[st.depth]}`;
  const card = $('scene-card');
  if (sel) { $('scene-title').textContent = P.title(sel); $('scene-detail').textContent = text; card.hidden = false; } else card.hidden = true;
  for (const b of $('part-buttons').children) pressed(b, sel?.kind === b.dataset.kind);
  for (const b of document.querySelectorAll('.callout')) pressed(b, false);
}
function select(sel, { fromTour = false } = {}) {
  if (!sel) return;
  if (!fromTour && tourAt >= 0) { tourAt = -1; syncTour(); }
  const chapter = CHAPTER_OF[sel.kind];
  if (chapter && chapter !== st.chapter && sel.kind !== 'residue') setChapter(chapter, { layer: LAYER_OF[sel.kind], keepSel: true });
  else if (LAYER_OF[sel.kind] && st.chapter === 'layers' && st.layer !== LAYER_OF[sel.kind]) setLayer(LAYER_OF[sel.kind], { keepSel: true });
  if (sel.kind === 'interface' || sel.kind === 'catalytic_pair') { if (st.chapter === 'binding' && st.bind !== 'dimer') setBind('dimer'); }
  if (['hbond', 'ionic', 'hydrophobic_contact'].includes(sel.kind) && st.chapter === 'binding' && st.bind !== 'drug') setBind('drug');
  if (sel.kind === 'quaternary' && st.layer !== 'quaternary') setLayer('quaternary', { keepSel: true });
  if (sel.aa && st.chapter === 'amino' && sel.aa !== st.aa && !st.join) setAmino(sel.aa, { keepSel: true });
  st.sel = { ...sel };
  st.role = ROLE_OF[sel.kind] ?? (sel.kind === 'peptide_bond' ? (sel.role || 'pbond') : sel.kind === 'side_chain' ? 'side' : null);
  if (sel.kind === 'amino') st.role = null;
  st.motif = null;
  loadScene();
  renderPartText();
}
function selectResidue(key) {
  const kind = kindOf(sceneName) === 'dimer' ? 'dimer' : 'enzyme';
  const f = S.residueFacts(kind, key);
  if (!f) return;
  select({ kind: 'residue', ...f });
  if (sceneName === 'trace' || kind === 'enzyme') { const seq = $('seq-detail'); if (seq && f) seq.textContent = `${f.name} ${f.n}: ${P.explain({ kind: 'residue', ...f }, st.depth)}`; markSequence(f.n); }
  if (key.startsWith('A:')) drawRama();
}
function clearSelection() {
  st.sel = null; st.role = null; st.focus = new Set(); st.motif = null; st.pair = null;
  if (st.chapter === 'amino') { st.join = st.join; }
  loadScene(); renderPartText(); markSequence(null); drawRama();
}
$('close-card').onclick = () => { $('scene-card').hidden = true; };
$('clear').onclick = () => { st.motif = null; st.slice = 0; $('slice').value = 0; $('slice-value').textContent = 'off'; clearSelection(); };

// ---------------------------------------------------------------------------------------------------------------------------------
// Chapters and their sub-views.
function setChapter(ch, { layer, keepSel = false } = {}) {
  if (!CHAPTERS.includes(ch)) return;
  st.chapter = ch;
  if (ch === 'layers' && layer) st.layer = layer;
  if (!keepSel) { st.sel = null; st.role = null; st.focus = new Set(); st.motif = null; }
  for (const b of document.querySelectorAll('.chapter-tab')) { const on = b.dataset.chapter === ch; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
  for (const c of CHAPTERS) $(`panel-${c}`).hidden = c !== ch;
  for (const b of $('layer-tabs').children) pressed(b, b.dataset.layer === st.layer);
  for (const k of LAYERS) $(`layer-${k}`).hidden = k !== st.layer;
  $('layer-tabs').parentElement.querySelectorAll('.layer-metrics').forEach((x) => { x.hidden = false; });
  buildPartButtons();
  loadScene(true);
  renderPartText();
  if (ch === 'layers') { drawRama(); drawContacts(); }
  if (ch === 'fold') renderBurial();
  if (ch === 'binding') renderBinding();
}
function setLayer(layer, { keepSel = false } = {}) {
  st.layer = layer;
  if (!keepSel) { st.sel = null; st.role = null; st.focus = new Set(); }
  for (const b of $('layer-tabs').children) pressed(b, b.dataset.layer === layer);
  for (const k of LAYERS) $(`layer-${k}`).hidden = k !== layer;
  loadScene(true); renderPartText();
  if (layer === 'secondary') drawRama();
  if (layer === 'tertiary') drawContacts();
}
function setAmino(code, { keepSel = false } = {}) {
  st.aa = code; st.join = false;
  if (!keepSel) { st.sel = { kind: 'amino', aa: code }; st.role = null; }
  pressed($('aa-join'), false);
  renderAmino();
  loadScene(true); renderPartText();
}
function setBind(mode) {
  st.bind = mode;
  for (const b of $('bind-mode').children) pressed(b, b.dataset.bind === mode);
  $('bind-drug').hidden = mode !== 'drug'; $('bind-dimer').hidden = mode !== 'dimer';
  loadScene(true); renderPartText();
}
for (const b of document.querySelectorAll('.chapter-tab')) {
  b.onclick = () => { if (tourAt >= 0) { tourAt = -1; syncTour(); } st.sel = null; setChapter(b.dataset.chapter); };
  b.addEventListener('keydown', (e) => {
    const i = CHAPTERS.indexOf(b.dataset.chapter), k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (k) { e.preventDefault(); const n = (i + k + CHAPTERS.length) % CHAPTERS.length; const t = $(`tab-${CHAPTERS[n]}`); t.focus(); st.sel = null; setChapter(CHAPTERS[n]); }
  });
}
for (const b of $('layer-tabs').children) b.onclick = () => { st.sel = null; setLayer(b.dataset.layer); };
for (const b of $('bind-mode').children) b.onclick = () => { st.sel = null; setBind(b.dataset.bind); };

// ----- amino acids
function buildAminoGrid() {
  const grid = $('aa-grid');
  for (const a of ORDER) {
    const b = el('button', { type: 'button', className: 'aa' });
    b.innerHTML = `<b>${a}</b><small>${AMINO[a].three[0] + AMINO[a].three.slice(1).toLowerCase()}</small>`;
    b.style.setProperty('--c', hexOf(S.COLORS[AMINO[a].cls]));
    b.dataset.aa = a; b.dataset.cls = AMINO[a].cls; b.setAttribute('aria-label', `${AMINO[a].name}, ${S.CLASS_LABEL[AMINO[a].cls].toLowerCase()}`);
    b.onclick = () => { st.join = false; setAmino(a); };
    grid.append(b);
  }
  const f = $('aa-filter');
  const all = el('button', { type: 'button' }, 'All 20'); all.dataset.family = ''; pressed(all, true); f.append(all);
  for (const k of Object.keys(S.CLASS_LABEL)) { const b = el('button', { type: 'button' }, S.CLASS_LABEL[k]); b.dataset.family = k; b.style.setProperty('--c', hexOf(S.COLORS[k])); pressed(b, false); f.append(b); }
  for (const b of f.children) b.onclick = () => { st.family = b.dataset.family || null; for (const x of f.children) pressed(x, x === b); renderAmino(); };
}
function renderAmino() {
  const t = AMINO[st.aa];
  for (const b of $('aa-grid').children) { pressed(b, b.dataset.aa === st.aa); b.classList.toggle('faded', !!st.family && b.dataset.cls !== st.family); }
  const side = t.atoms.filter((a) => !['N', 'CA', 'C', 'O', 'OXT'].includes(a[0])).length;
  $('aa-atoms').textContent = `${t.atoms.length} (${side} in the side chain)`;
  $('aa-hyd').textContent = `${t.hydropathy > 0 ? '+' : ''}${t.hydropathy}`;
  const n = E.sequence.split(st.aa).length - 1;
  $('aa-count').textContent = `${n} of ${E.residues}`;
  $('aa-facts').innerHTML = `<h3>${t.name} <span class="muted">${t.three} · ${t.code}</span></h3><p>${S.CLASS_LABEL[t.cls]}. Formula of the free amino acid ${t.formula}; mass ${t.mass} g/mol in a chain; ${t.pKa == null ? 'no ionizable side chain' : `side-chain pKa ${t.pKa}`}; most water can reach at most ${t.maxASA} Å² of it.</p>`;
}
$('aa-join').onclick = () => {
  st.join = !st.join; pressed($('aa-join'), st.join);
  $('aa-join').textContent = st.join ? 'Back to one amino acid' : 'Show a real peptide chain';
  st.sel = st.join ? { kind: 'peptide_bond' } : { kind: 'amino', aa: st.aa }; st.role = st.join ? 'pbond' : null;
  loadScene(true); renderPartText(); renderPeptideFact();
};
$('planes-toggle').onchange = (e) => { st.planes = e.target.checked; paint(); };
function renderPeptideFact() {
  $('peptide-fact').textContent = st.join ? `In this enzyme, ${E.peptide.n} peptide bonds average ${E.peptide.meanCN.toFixed(2)} Å (C–N) and ${E.peptide.nTrans} of them are trans. The pale sheets are the peptide planes: five heavy atoms each, flat to ${E.peptide.planeOffMean.toFixed(2)} Å on average.` : 'Amino acids join end to end. Each join is a peptide bond, and a water molecule is released.';
}

// ----- sequence strip
function buildSequence() {
  const host = $('sequence');
  const frag = document.createDocumentFragment();
  enzyme.residues.forEach((r, i) => {
    if (i % 10 === 0) { const n = el('span', { className: 'seq-num', ariaHidden: 'true' }, String(r.n)); frag.append(n); }
    const b = el('button', { type: 'button', className: 'res' }, r.aa);
    b.dataset.n = r.n; b.dataset.cls = AMINO[r.aa].cls; b.style.setProperty('--c', hexOf(S.COLORS[AMINO[r.aa].cls]));
    b.setAttribute('aria-label', `${AMINO[r.aa].name} ${r.n}`);
    b.onclick = () => { st.chapter === 'layers' && st.layer !== 'primary' && setLayer('primary'); selectResidue(`A:${r.n}`); };
    frag.append(b);
  });
  host.append(frag);
}
function markSequence(n) { for (const b of $('sequence').querySelectorAll('.res[aria-pressed=true]')) b.setAttribute('aria-pressed', 'false'); if (n != null) $('sequence').querySelector(`.res[data-n="${n}"]`)?.setAttribute('aria-pressed', 'true'); }

// ----- Ramachandran plot
const RC = { w: 520, h: 520, l: 52, r: 14, t: 14, b: 42 };
function drawRama() {
  const c = $('rama');
  if (!c || $('layer-secondary').hidden) return;
  const x = c.getContext('2d');
  const W = RC.w - RC.l - RC.r, H = RC.h - RC.t - RC.b;
  const X = (phi) => RC.l + ((phi + 180) / 360) * W, Y = (psi) => RC.t + ((180 - psi) / 360) * H;
  x.fillStyle = '#081522'; x.fillRect(0, 0, RC.w, RC.h);
  x.fillStyle = 'rgba(79,194,243,.13)'; x.fillRect(X(-110), Y(0), X(-25) - X(-110), Y(-90) - Y(0));
  x.fillStyle = 'rgba(229,180,90,.12)'; x.fillRect(X(-180), Y(180), X(-45) - X(-180), Y(90) - Y(180)); x.fillRect(X(-180), Y(-170), X(-45) - X(-180), Y(-180) - Y(-170));
  x.strokeStyle = '#274454'; x.lineWidth = 1;
  for (let v = -180; v <= 180; v += 60) { x.beginPath(); x.moveTo(X(v), RC.t); x.lineTo(X(v), RC.t + H); x.moveTo(RC.l, Y(v)); x.lineTo(RC.l + W, Y(v)); x.stroke(); }
  x.strokeStyle = '#4b6c80'; x.beginPath(); x.moveTo(X(0), RC.t); x.lineTo(X(0), RC.t + H); x.moveTo(RC.l, Y(0)); x.lineTo(RC.l + W, Y(0)); x.stroke();
  x.fillStyle = '#b4c7d4'; x.font = '12px system-ui'; x.textAlign = 'center';
  for (let v = -180; v <= 180; v += 60) { x.fillText(v, X(v), RC.t + H + 16); x.textAlign = 'right'; x.fillText(v, RC.l - 6, Y(v) + 4); x.textAlign = 'center'; }
  x.fillText('φ (phi, degrees)', RC.l + W / 2, RC.h - 6);
  x.save(); x.translate(13, RC.t + H / 2); x.rotate(-Math.PI / 2); x.fillText('ψ (psi, degrees)', 0, 0); x.restore();
  x.font = 'bold 15px system-ui'; x.fillStyle = 'rgba(143,208,240,.85)'; x.fillText('α', X(-67), Y(-45) + 5); x.fillStyle = 'rgba(241,202,120,.85)'; x.fillText('β', X(-120), Y(130) + 5);
  const sel = st.sel?.kind === 'residue' ? st.sel.n : null;
  for (const [n, phi, psi] of E.rama) {
    const r = by.get(n), col = hexOf(S.COLORS[r.ss]);
    x.fillStyle = col; x.strokeStyle = '#04111e'; x.lineWidth = 0.8;
    const px = X(phi), py = Y(psi), s = n === sel ? 7 : 3.6;
    x.beginPath();
    if (r.aa === 'G') { x.moveTo(px, py - s * 1.2); x.lineTo(px + s * 1.1, py + s * 0.8); x.lineTo(px - s * 1.1, py + s * 0.8); x.closePath(); }
    else if (r.aa === 'P') x.rect(px - s * 0.9, py - s * 0.9, s * 1.8, s * 1.8);
    else x.arc(px, py, s, 0, 7);
    x.fill(); x.stroke();
    if (n === sel) { x.strokeStyle = '#ffe38a'; x.lineWidth = 2; x.stroke(); }
  }
  c.dataset.ready = '1';
}
function ramaPick(e) {
  const c = $('rama'), rect = c.getBoundingClientRect(), sx = RC.w / rect.width;
  const px = (e.clientX - rect.left) * sx, py = (e.clientY - rect.top) * sx;
  const W = RC.w - RC.l - RC.r, H = RC.h - RC.t - RC.b;
  let best = null;
  for (const [n, phi, psi] of E.rama) { const d = Math.hypot(px - (RC.l + ((phi + 180) / 360) * W), py - (RC.t + ((180 - psi) / 360) * H)); if (d < 11 && (!best || d < best.d)) best = { n, d }; }
  if (best) selectResidue(`A:${best.n}`);
}
$('rama').addEventListener('click', ramaPick);
function renderRamaSummary() {
  $('ss-helix').textContent = `${E.ss.helix} (${P.V.helixPct}%)`; $('ss-sheet').textContent = `${E.ss.sheet} (${P.V.sheetPct}%)`; $('ss-loop').textContent = `${E.ss.loop} (${P.V.loopPct}%)`;
  $('rama-summary').textContent = `${P.V.ramaN} amino acids have both angles. ${P.V.hPct}% of ${P.V.hN} helix residues fall in the helix window and ${P.V.sPct}% of ${P.V.sN} strand residues in the β window (glycine and proline excluded). Rectangles are approximate windows, not validation contours.`;
}

// ----- contact map
const CA = enzyme.residues.map((r) => r.ca);
const CM = { off: 40, size: 470 };
function drawContacts() {
  const c = $('contacts');
  if (!c || $('layer-tertiary').hidden) return;
  const n = CA.length, cell = CM.size / n, k = +$('cutoff').value;
  $('cutoff-value').textContent = `${k.toFixed(1)} Å`;
  const x = c.getContext('2d');
  x.fillStyle = '#081522'; x.fillRect(0, 0, 520, 520);
  x.fillStyle = '#12303f'; for (let i = 0; i < n; i++) x.fillRect(CM.off + i * cell, CM.off + i * cell, Math.max(1, cell), Math.max(1, cell));
  const pairs = A.caContacts(CA, k, 4);
  const count = pairs.length, longRange = pairs.filter(([i, j]) => j - i >= 12).length;
  x.fillStyle = '#69d1df';
  for (const [i, j] of pairs) { x.fillRect(CM.off + i * cell, CM.off + j * cell, Math.max(1, cell), Math.max(1, cell)); x.fillRect(CM.off + j * cell, CM.off + i * cell, Math.max(1, cell), Math.max(1, cell)); }
  enzyme.residues.forEach((r, i) => { x.fillStyle = hexOf(S.COLORS[r.ss]); x.fillRect(CM.off + i * cell, 26, Math.max(1, cell), 8); x.fillRect(26, CM.off + i * cell, 8, Math.max(1, cell)); });
  x.strokeStyle = '#274454'; x.strokeRect(CM.off, CM.off, CM.size, CM.size);
  x.fillStyle = '#b4c7d4'; x.font = '11px system-ui'; x.textAlign = 'center';
  for (const t of [3, 50, 100, 150, 200, 250, 300, 347]) { const i = t - 3; x.fillText(t, CM.off + (i + 0.5) * cell, 18); x.save(); x.translate(14, CM.off + (i + 0.5) * cell); x.rotate(-Math.PI / 2); x.fillText(t, 0, 0); x.restore(); }
  if (st.pair) { x.strokeStyle = '#ffe38a'; x.lineWidth = 1.5; const [a, b] = st.pair; for (const [p, q] of [[a, b], [b, a]]) x.strokeRect(CM.off + (p - 3) * cell - 3, CM.off + (q - 3) * cell - 3, cell + 6, cell + 6); }
  $('contact-summary').textContent = st.pair ? `Residues ${st.pair[0]} (${name3(by.get(st.pair[0]).aa)}) and ${st.pair[1]} (${name3(by.get(st.pair[1]).aa)}): Cα atoms ${A.dist(CA[st.pair[0] - 3], CA[st.pair[1] - 3]).toFixed(1)} Å apart, ${Math.abs(st.pair[1] - st.pair[0])} places apart in the sequence.` : `${count} pairs of amino acids are within ${k.toFixed(1)} Å (Cα to Cα, at least 4 places apart in the sequence); ${longRange} of them are 12 or more places apart, which is what folding brings together. Bands along the diagonal are helices; lines parallel to it are strands side by side. A contact is a distance test, not a bond.`;
  c.dataset.ready = '1';
}
$('cutoff').oninput = () => { st.pair = null; drawContacts(); };
$('contacts').addEventListener('click', (e) => {
  const c = $('contacts'), rect = c.getBoundingClientRect(), s = 520 / rect.width, n = CA.length, cell = CM.size / n;
  const i = Math.floor(((e.clientX - rect.left) * s - CM.off) / cell), j = Math.floor(((e.clientY - rect.top) * s - CM.off) / cell);
  if (i < 0 || j < 0 || i >= n || j >= n) return;
  st.pair = [Math.min(i, j) + 3, Math.max(i, j) + 3];
  st.focus = new Set(st.pair.map((v) => `A:${v}`));
  st.sel = { kind: 'residue', ...S.residueFacts('enzyme', `A:${st.pair[0]}`) };
  loadScene(); renderPartText(); drawContacts();
});

// ----- quaternary and general metrics
function renderLayers() {
  $('q-buried').textContent = `${P.V.ifaceTotal} Å²`; $('q-chain').textContent = `${P.V.perChain} Å² (${P.V.fracPct}%)`; $('q-rmsd').textContent = `${P.V.rmsd} Å`;
  $('m-res').textContent = String(E.residues); $('m-atoms').textContent = E.heavyAtoms.toLocaleString('en-US'); $('m-res-a').textContent = `${enzyme.resolution.toFixed(2)} Å`;
}
$('q-interface').onchange = (e) => { st.qInterface = e.target.checked; paint(); };
$('q-asp').onchange = (e) => { st.qAsp = e.target.checked; paint(); };

// ----- folding
function renderBurial() {
  const cut = st.cut;
  const groups = [['Nonpolar', ['aliphatic', 'aromatic'], '#f0a31e'], ['Polar', ['polar'], '#6fd6a6'], ['Charged', ['positive', 'negative'], '#5f8dff']];
  const g = $('burial-chart');
  g.replaceChildren();
  const rows = groups.map(([label, cls, color]) => { const idx = enzyme.residues.map((r, i) => (cls.includes(AMINO[r.aa].cls) ? i : -1)).filter((i) => i >= 0); const b = idx.filter((i) => E.rsa[i] < cut).length; return { label, color, n: idx.length, b, pct: (100 * b) / idx.length }; });
  for (let i = 0; i <= 4; i++) { const y = 200 - i * 40; svg(g, 'path', { d: `M60 ${y}H500`, stroke: '#294455' }); svg(g, 'text', { x: 52, y: y + 4, 'text-anchor': 'end', fill: '#b4c7d4', 'font-size': 11 }, `${i * 25}%`); }
  rows.forEach((r, i) => {
    const x = 90 + i * 140, h = (r.pct / 100) * 160;
    svg(g, 'rect', { x, y: 200 - h, width: 90, height: h, rx: 6, fill: r.color, opacity: 0.9 });
    svg(g, 'text', { x: x + 45, y: 193 - h + (h > 22 ? 20 : -2), 'text-anchor': 'middle', fill: h > 22 ? '#06121f' : '#e8f4fb', 'font-size': 15, 'font-weight': 700 }, `${Math.round(r.pct)}%`);
    svg(g, 'text', { x: x + 45, y: 220, 'text-anchor': 'middle', fill: '#e1eef6', 'font-size': 13 }, r.label);
    svg(g, 'text', { x: x + 45, y: 237, 'text-anchor': 'middle', fill: '#a9c3d2', 'font-size': 11 }, `${r.b} of ${r.n} buried`);
  });
  $('burial-summary').textContent = `Buried means under ${Math.round(cut * 100)}% of the amino acid's surface is reachable by water (Shrake–Rupley, 1.4 Å probe). ${rows.map((r) => `${r.label.toLowerCase()} ${r.b} of ${r.n}`).join('; ')}.`;
  $('f-contour').textContent = `${P.V.contour} nm`; $('f-span').textContent = `${P.V.span} nm`; $('f-rg').textContent = `${P.V.rg} Å`;
  renderLevinthal();
}
function renderLevinthal() {
  const n = +$('lev-n').value, s = +$('lev-s').value, e = +$('lev-r').value;
  $('lev-n-v').textContent = n; $('lev-s-v').textContent = s; $('lev-r-v').textContent = `10${C.sup(e)}`;
  const r = C.levinthal(n, s, 10 ** e);
  $('lev-conf').textContent = C.sci(r.log10Conformations);
  $('lev-years').textContent = r.log10Years < 0 ? `${C.sci(r.log10Seconds)} s` : `${C.sci(r.log10Years)} years`;
  $('lev-univ').textContent = r.log10Universes < 0 ? 'less than one' : C.sci(r.log10Universes);
  $('lev-note').textContent = r.log10Seconds < 0 ? 'A search this size would finish in under a second, so very short chains could in principle fold by trying shapes.' : `Real proteins fold in microseconds to minutes, so they cannot be searching at random. They fold along guided paths that lower the energy step by step (Anfinsen, Levinthal, Dill and Chan). This is a deliberately crude count, not a folding model.`;
}
for (const b of $('color-modes').children) b.onclick = () => { st.mode = b.dataset.mode; for (const x of $('color-modes').children) pressed(x, x === b); buildLegend(); paint(); renderPartText(); };
$('burial-cut').oninput = (e) => { st.cut = e.target.value / 100; $('burial-cut-value').textContent = `${e.target.value}%`; renderBurial(); buildLegend(); paint(); };
$('show-core').onchange = (e) => { st.showCore = e.target.checked; paint(); };
$('show-charged').onchange = (e) => { st.showCharged = e.target.checked; paint(); };
$('slice').oninput = (e) => { st.slice = e.target.value / 100; $('slice-value').textContent = st.slice ? `${e.target.value}% in` : 'off'; draw(); };
for (const id of ['lev-n', 'lev-s', 'lev-r']) $(id).oninput = renderLevinthal;

// ----- enzymes
function renderEnzyme() {
  const tb = $('pocket-table').tBodies[0];
  for (const p of L.pocket) { const tr = el('tr'); tr.append(el('th', { scope: 'row' }, `${name3(p.aa)} ${p.n}`), el('td', {}, `${p.atom} ··· ${p.ligAtom}`), el('td', {}, `${p.d.toFixed(2)} Å`)); tb.append(tr); }
  $('e-pocket').textContent = String(L.pocket.length); $('e-buried').textContent = `${P.V.ligBuried}%`; $('e-link').textContent = `${P.V.link} Å`;
  const mh = $('motifs');
  for (const [label, residues] of [['Ser62 · S-x-x-K', [62, 65]], ['Tyr159 · Y-x-N', [159, 161]], ['His298 · H-T-G', [298, 300]]]) {
    const b = el('button', { type: 'button' }, label); pressed(b, false);
    b.onclick = () => { const on = st.motif && st.motif[0] === residues[0]; st.motif = on ? null : Array.from({ length: residues[1] - residues[0] + 1 }, (_, i) => residues[0] + i); for (const x of mh.children) pressed(x, x === b && !on); paint(); };
    mh.append(b);
  }
}
$('view-site').onclick = () => { st.enzymeView = 'site'; pressed($('view-site'), true); pressed($('view-whole'), false); loadScene(true); };
$('view-whole').onclick = () => { st.enzymeView = 'whole'; pressed($('view-site'), false); pressed($('view-whole'), true); loadScene(true); };
for (const [id, key] of [['t-pocket', 'pocket'], ['t-link', 'link'], ['t-oxy', 'oxy'], ['t-hbond', 'hbond'], ['t-ionic', 'ionic'], ['t-hyd', 'hyd']]) $(id).onchange = (e) => { st.t[key] = e.target.checked; paint(); };
$('b-interface').onchange = (e) => { st.bInterface = e.target.checked; paint(); };
$('b-asp').onchange = (e) => { st.bAsp = e.target.checked; paint(); };

// ----- binding
function renderBinding() {
  const l = +$('ligand').value, k = +$('kd').value, f = C.occupancy(l, k), g = $('binding-chart');
  $('ligand-value').textContent = `${l.toFixed(1)} µM`; $('kd-value').textContent = `${k.toFixed(1)} µM`;
  $('bound').textContent = `${(100 * f).toFixed(1)}%`;
  const dg = C.bindingEnergy(k * 1e-6);
  $('dg').textContent = `${dg.kcal.toFixed(1)} kcal/mol`; $('l90').textContent = `${C.ligandFor(0.9, k).toFixed(1)} µM`;
  const X = (v) => 52 + (v / 20) * 430, Y = (v) => 224 - v * 198;
  g.replaceChildren();
  for (let i = 0; i <= 4; i++) { const y = Y(i / 4); svg(g, 'path', { d: `M52 ${y}H482`, stroke: '#294455' }); svg(g, 'text', { x: 44, y: y + 4, 'text-anchor': 'end', fill: '#b4c7d4', 'font-size': 11 }, `${i * 25}%`); svg(g, 'text', { x: X(i * 5), y: 242, 'text-anchor': 'middle', fill: '#b4c7d4', 'font-size': 11 }, i * 5); }
  svg(g, 'path', { d: Array.from({ length: 101 }, (_, i) => `${i ? 'L' : 'M'}${X(i * 0.2)} ${Y(C.occupancy(i * 0.2, k))}`).join(' '), fill: 'none', stroke: '#75d8c7', 'stroke-width': 3 });
  svg(g, 'path', { d: `M${X(k)} 224V${Y(0.5)}H52`, stroke: '#8fb3c6', 'stroke-dasharray': '3 4', fill: 'none' });
  svg(g, 'path', { d: `M${X(l)} 224V${Y(f)}`, stroke: '#f1ca78', 'stroke-dasharray': '5 4' });
  svg(g, 'circle', { cx: X(l), cy: Y(f), r: 5, fill: '#f1ca78' });
  svg(g, 'text', { x: 267, y: 263, 'text-anchor': 'middle', fill: '#b4c7d4', 'font-size': 12 }, 'Free ligand concentration (µM)');
  $('b-hb').textContent = String(L.hbonds.length); $('b-ionic').textContent = String(L.ionic.filter((x) => x.d < 3.5).length); $('b-hyd').textContent = String(L.hydrophobic.pairs);
  $('d-buried').textContent = `${P.V.ifaceTotal} Å²`; $('d-pairs').textContent = String(M.contactPairs); $('d-asp').textContent = `${P.V.asp} Å`;
}
$('ligand').oninput = $('kd').oninput = renderBinding;
function renderContactTable() {
  const tb = $('contact-table').tBodies[0];
  for (const h of L.hbonds) { const tr = el('tr'); tr.append(el('th', { scope: 'row' }, `${name3(h.aa)} ${h.n} ${h.atom}`), el('td', {}, h.ligAtom), el('td', {}, `${h.d.toFixed(2)} Å`)); tb.append(tr); }
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Guided tour.
let tourAt = -1;
const COUNT_WORD = { 8: 'Eight', 9: 'Nine', 10: 'Ten', 11: 'Eleven', 12: 'Twelve' };
function buildTourList() {
  const ol = $('tour-list');
  P.TOUR.forEach((stop, i) => { const li = el('li'); const b = el('button', { type: 'button' }, `${i + 1} · ${stop.heading}`); b.onclick = () => goTour(i); li.append(b); ol.append(li); });
}
function syncTour() {
  [...$('tour-list').querySelectorAll('button')].forEach((b, i) => { if (i === tourAt) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  $('tour-prev').disabled = tourAt <= 0;
  if (tourAt < 0) { $('tour-next').textContent = 'Start the tour'; $('tour-step').textContent = `${P.TOUR.length} stops`; $('tour-heading').textContent = `${COUNT_WORD[P.TOUR.length] || P.TOUR.length} stops, from one atom to two chains`; $('tour-text').textContent = 'Each stop moves the model to the right place and explains it at your learning depth.'; return; }
  const stop = P.TOUR[tourAt];
  $('tour-next').textContent = tourAt === P.TOUR.length - 1 ? 'Finish' : 'Next stop';
  $('tour-step').textContent = `Stop ${tourAt + 1} of ${P.TOUR.length}`; $('tour-heading').textContent = stop.heading; $('tour-text').textContent = P.explain(stop.sel, st.depth);
}
function goTour(i) {
  if (i >= P.TOUR.length) { tourAt = -1; syncTour(); return; }
  tourAt = Math.max(0, i);
  const stop = P.TOUR[tourAt], v = stop.view || {};
  if (v.aa) { st.aa = v.aa; renderAmino(); }
  st.join = !!v.join; pressed($('aa-join'), st.join); $('aa-join').textContent = st.join ? 'Back to one amino acid' : 'Show a real peptide chain';
  if (v.mode) { st.mode = v.mode; for (const x of $('color-modes').children) pressed(x, x.dataset.mode === v.mode); }
  if (v.site) { st.enzymeView = 'site'; pressed($('view-site'), true); pressed($('view-whole'), false); }
  setChapter(stop.chapter, { layer: v.layer });
  if (stop.chapter === 'layers' && v.layer) setLayer(v.layer);
  if (v.bind) setBind(v.bind);
  select(stop.sel, { fromTour: true });
  syncTour();
  $('tour').scrollIntoView({ block: 'nearest', behavior: reduced.matches ? 'auto' : 'smooth' });
}
$('tour-next').onclick = () => goTour(tourAt + 1);
$('tour-prev').onclick = () => goTour(tourAt - 1);
$('tour-start').onclick = () => goTour(0);

// ---------------------------------------------------------------------------------------------------------------------------------
// Knowledge check.
let qi = 0, answered = false, score = 0;
function question() {
  answered = false; $('feedback').textContent = ''; $('next').hidden = true; $('answers').replaceChildren();
  const q = P.QUIZ[qi];
  $('question').textContent = `${qi + 1} / ${P.QUIZ.length} · ${q.q}`;
  q.options.forEach((o, i) => {
    const b = el('button', { type: 'button' }, o);
    b.onclick = () => {
      if (answered) return;
      if (i === q.answer) { answered = true; score++; b.classList.add('correct'); $('feedback').textContent = `Correct. ${q.why}`; $('next').hidden = false; $('next').textContent = qi < P.QUIZ.length - 1 ? 'Next question →' : 'See result'; }
      else { b.classList.add('incorrect'); $('feedback').textContent = 'Not quite. Look at the model and try again.'; }
    };
    $('answers').append(b);
  });
  $('quiz-count').textContent = '';
}
$('next').onclick = () => {
  if (!answered) return;
  if (qi < P.QUIZ.length - 1) { qi++; question(); }
  else { $('question').textContent = 'Knowledge check complete'; $('answers').replaceChildren(); $('feedback').textContent = `You answered all ${P.QUIZ.length} questions. Open a different chapter and look again at the parts you were unsure about.`; $('next').hidden = true; $('quiz-count').textContent = ''; qi = 0; }
};

// ---------------------------------------------------------------------------------------------------------------------------------
// Peptide builder.
let pep = '';
function renderPep() {
  const seq = $('pep-seq');
  seq.replaceChildren();
  [...pep].forEach((a, i) => { const s = el('span', { className: 'pep-res' }, a); s.style.setProperty('--c', hexOf(S.COLORS[AMINO[a].cls])); s.title = `${AMINO[a].name} (${i + 1})`; seq.append(s); });
  if (!pep) seq.append(el('span', { className: 'muted' }, 'Choose amino acids above.'));
  const pH = +$('pep-ph').value;
  $('pep-ph-v').textContent = pH.toFixed(1);
  $('pep-len').textContent = String(pep.length);
  $('pep-mass').textContent = pep ? `${C.mass(pep).toFixed(1)} g/mol` : '—';
  $('pep-charge').textContent = pep ? `${C.netCharge(pep, pH) >= 0 ? '+' : '−'}${Math.abs(C.netCharge(pep, pH)).toFixed(1)}` : '—';
  $('pep-gravy').textContent = pep ? `Average hydropathy (Kyte–Doolittle) ${C.gravy(pep) >= 0 ? '+' : ''}${C.gravy(pep).toFixed(2)}: ${C.gravy(pep) > 0 ? 'leans water-avoiding' : 'leans water-liking'}. ${pep.includes('C') ? `${C.peptideProps(pep).cysteines} cysteine${C.peptideProps(pep).cysteines > 1 ? 's' : ''}${C.peptideProps(pep).cysteines > 1 ? ' could form a disulfide bridge' : ''}.` : ''}` : '';
  const ul = $('pep-challenges');
  ul.replaceChildren();
  for (const c of C.CHALLENGES) { const ok = c.test(pep); const li = el('li', { className: ok ? 'done' : '' }); li.append(el('span', { ariaHidden: 'true' }, ok ? '✔' : '○'), el('span', {}, ` ${c.text}${ok ? ' Done.' : ` Hint: ${c.hint}`}`)); ul.append(li); }
}
function buildPepGrid() {
  const grid = $('pep-grid');
  for (const a of ORDER) { const b = el('button', { type: 'button', className: 'aa' }); b.innerHTML = `<b>${a}</b><small>${AMINO[a].three[0] + AMINO[a].three.slice(1).toLowerCase()}</small>`; b.style.setProperty('--c', hexOf(S.COLORS[AMINO[a].cls])); b.setAttribute('aria-label', `Add ${AMINO[a].name}`); b.onclick = () => { if (pep.length < C.MAX_PEPTIDE) pep += a; renderPep(); }; grid.append(b); }
}
$('pep-back').onclick = () => { pep = pep.slice(0, -1); renderPep(); };
$('pep-clear').onclick = () => { pep = ''; renderPep(); };
$('pep-ph').oninput = renderPep;

// ---------------------------------------------------------------------------------------------------------------------------------
// Learning depth (kept by /learning/depth.js).
function recheckDepth() { const d = readDepth(); if (d !== st.depth) { st.depth = d; renderPartText(); syncTour(); if (st.sel?.kind === 'residue') markSequence(st.sel.n); } }
$('hive-depth')?.addEventListener('click', () => setTimeout(recheckDepth, 0));
window.addEventListener('popstate', recheckDepth);
window.addEventListener('storage', (e) => { if (e.key === DEPTH_KEY) recheckDepth(); });

// ---------------------------------------------------------------------------------------------------------------------------------
// Start.
$('source-list').innerHTML = `Sources: ${P.SOURCES.map((s) => `<a href="${s.url}">${s.label}</a>`).join(' · ')}. ${P.SOURCE_NOTES}`;
buildTourList(); buildAminoGrid(); buildSequence(); buildPepGrid(); renderAmino(); renderLayers(); renderRamaSummary(); renderEnzyme(); renderContactTable(); renderBinding(); renderPep(); question(); syncTour();
$('burial-cut').value = Math.round(st.cut * 100);

async function fallback() {
  try {
    view?.dispose(); $('model').hidden = true; $('software').hidden = false;
    view = softwareView($('software'));
    $('render-status').textContent = view.mode;
    if (scene) loadScene(true);
  } catch { $('render-status').textContent = '3D view unavailable; use the sequence, plots and text.'; view = null; play(false); }
}
async function start() {
  setChapter(st.chapter, { layer: st.layer });
  try { view = await webglView($('model'), fallback); $('render-status').textContent = view.mode; if (scene) loadScene(true); } catch { await fallback(); }
  if (!params.has('chapter') && !params.has('layer')) { st.sel = null; }
  renderPartText();
}
await start();
window.__protein = {
  state: () => ({ chapter: st.chapter, layer: st.layer, aa: st.aa, sel: st.sel, scene: sceneName, mode: view?.mode, depth: st.depth, join: st.join, bind: st.bind, tourAt, pep, focus: [...st.focus] }),
  select, setChapter, setLayer, setAmino, selectResidue, goTour, cam, view: () => view, scene: () => scene,
};
