// Hive Academy: the page. The renderer, the Discovery Hub around you, the
// HUD, input from controllers, hands, mouse and keyboard, and the VR and
// passthrough sessions.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { XRHandPrimitiveModel } from 'three/addons/webxr/XRHandPrimitiveModel.js';
import { createHud, LAYER } from './hud.js';
import { createAcademyState } from './state.js';
import { createStage, loadFonts } from './ui.js';
import { createModules } from './modules.js';
import { createSounds } from './sounds.js';
import { createSite } from './site.js';
import { createWorlds } from './worlds.js';
import { createScenes } from './scenes/scenes.js';
import { NAV, PLACES, WORLDS, LIGHTS, worldById, lightsOf, lightFor } from './content.js';
import { createCombCore } from '../combcore-client.js';
import { createRoomSurfaces, createDepthVision, createDome, updateVision } from '../hive-vision.js';

const $ = (id) => document.getElementById(id);
const overlay = $('overlay');
const statusLine = $('status-line');
const debug = new URLSearchParams(location.search).has('debug');

// COMBCORE is optional: served by it and paired, headset console errors
// show up in its window on the PC.
const combcore = createCombCore();
combcore.forwardConsole();
combcore.init().catch(() => {});

// --- renderer, scene, light ---------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping; // the design's colours, as designed
renderer.xr.enabled = true;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const SKY = new THREE.Color('#05090e');
scene.background = SKY;
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 200);
camera.position.set(0, 1.6, 0);
camera.rotation.order = 'YXZ';
const look = { yaw: 0, pitch: -0.06 }; // the preview camera, dragged with the mouse

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.6;
scene.add(new THREE.HemisphereLight(0xfff4e0, 0x0b1520, 0.8));
const keyLight = new THREE.DirectionalLight(0xfff0dc, 1.2);
keyLight.position.set(0.6, 2.4, 1.2);
scene.add(keyLight);

// --- the Discovery Hub: stars and a honeycomb floor (not in passthrough) ----------
function honeycombTexture() {
  const c = document.createElement('canvas');
  // Flat-topped hexagons of radius r: the tile is two columns (6r) wide and
  // three rows (3·√3·r) tall, so it repeats seamlessly.
  c.width = 512;
  c.height = Math.round(512 * Math.sqrt(3) / 2);
  const ctx = c.getContext('2d');
  const r = 512 / 6;
  ctx.strokeStyle = 'rgba(201,163,106,0.55)';
  ctx.lineWidth = 3;
  for (let row = -1; row < 6; row++) {
    for (let col = -1; col < 5; col++) {
      const x = col * r * 1.5 * 2 + (row % 2 ? r * 1.5 : 0);
      const y = row * r * Math.sqrt(3) / 2;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = x + r * Math.cos(a), py = y + r * Math.sin(a);
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
function radialFade() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, '#bbbbbb');
  g.addColorStop(1, '#000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
const world = new THREE.Group();
{
  const tex = honeycombTexture();
  tex.repeat.set(14, 14);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(18, 72),
    new THREE.MeshBasicMaterial({ map: tex, alphaMap: radialFade(), transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  world.add(floor);
  const n = 1600;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    pos.set([r * Math.cos(a) * 80, Math.abs(u) * 80 * (u > -0.15 ? 1 : 0.2), r * Math.sin(a) * 80], i * 3);
  }
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)),
    new THREE.PointsMaterial({ color: 0xf6e7c1, size: 0.22, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false }),
  );
  world.add(stars);
  const glow = new THREE.Mesh(
    new THREE.CylinderGeometry(30, 30, 6, 64, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xc9a36a, transparent: true, opacity: 0.05, side: THREE.BackSide, depthWrite: false, toneMapped: false }),
  );
  glow.position.y = 1.5;
  world.add(glow);
}
scene.add(world);
// The other worlds: a 360-degree view of a place behind the HUD (VR and preview, never passthrough).
const worlds = createWorlds({ renderer, scene, hub: world, background: SKY, maxTexture: Number(new URLSearchParams(location.search).get('maxtex')) || undefined });

// --- the Academy ----------------------------------------------------------------------------
const sounds = createSounds();
const state = createAcademyState();
const site = createSite();
let currentMode = null; // null (preview), 'immersive-vr' or 'immersive-ar'

await loadFonts();
const hud = await createHud({
  url: new URL('./hive_academy_hud.glb', import.meta.url).href,
  onSubject: (subjectId) => state.focus(subjectId),
});
scene.add(hud.root);
$('loading').remove();

const stage = createStage({ width: 1.36, height: 0.8 });
stage.setOrder(LAYER.stage);
stage.mesh.visible = false;
hud.stageAnchor.add(stage.mesh);

// Hive Sense: the honeycomb on your real surfaces (passthrough) or a dome.
const sense = (() => {
  const surfaces = createRoomSurfaces(scene);
  const depth = createDepthVision();
  scene.add(depth.mesh);
  const dome = createDome();
  dome.visible = false;
  scene.add(dome);
  let on = false;
  let status = { planes: 0, meshes: 0, depth: false, source: 'off' };
  let signature = '';
  return {
    status: () => ({ mode: currentMode, on, ...status }),
    set(value) {
      on = value;
      if (on) state.sense({ on: true });
    },
    update(frame, refSpace, t, head) {
      updateVision(t, head);
      if (currentMode === 'immersive-ar' && frame && refSpace) {
        // A HUD must stay readable in front of real furniture, so real
        // things don't hide it here. (Depth still feeds the honeycomb.)
        const occlusion = renderer.xr.getDepthSensingMesh?.();
        if (occlusion) occlusion.visible = false;
        const counts = surfaces.update(frame, refSpace, on);
        const geometry = counts.planes > 0 || counts.meshes > 0;
        const drawing = depth.update(renderer, on && !geometry);
        dome.visible = false;
        status = {
          planes: counts.planes,
          meshes: counts.meshes,
          depth: Boolean(renderer.xr.hasDepthSensing?.()),
          source: !on ? 'off' : geometry ? (counts.meshes ? 'your room mesh' : 'your room’s surfaces') : drawing ? 'the depth map' : 'looking for your room…',
        };
        if (on && (geometry || drawing)) state.sense({ room: true });
      } else {
        depth.update(renderer, false);
        dome.visible = on;
        if (on) dome.position.set(head.x, 0, head.z);
        status = { planes: 0, meshes: 0, depth: false, source: on ? 'a dome around you' : 'off' };
      }
      const sig = JSON.stringify(status) + on;
      if (sig !== signature) {
        signature = sig;
        if (modules.current === 'sense') modules.repaint();
      }
    },
    clear() { surfaces.clear(); },
  };
})();

// Pages of the lab's sites. A web page opens in the Quest Browser, the
// headset's own web window, so the immersive view ends first. On a Quest that
// window is the one tab you have, so the page opens right there and Back
// brings you home (the Academy remembers where you were, and says welcome
// back). Elsewhere a new tab keeps the Academy open.
const RETURN_KEY = 'academy.return';
const sameTab = /OculusBrowser|Quest/i.test(navigator.userAgent) || new URLSearchParams(location.search).has('sametab');
let pendingItem = null;
function showAppPrompt(item) {
  $('app-prompt-title').textContent = item.name;
  $('app-prompt-text').textContent = `${item.tagline ?? item.subtitle ?? ''}. Tap to open it in a new tab.`;
  $('app-prompt-link').href = item.url;
  $('app-prompt').style.display = 'flex';
}
$('app-prompt-close').addEventListener('click', () => { $('app-prompt').style.display = 'none'; });
$('app-prompt-link').addEventListener('click', () => { $('app-prompt').style.display = 'none'; });
function leaveFor(item) {
  if (sameTab) { location.assign(item.url); return; }
  const tab = window.open(item.url, '_blank');
  if (tab) tab.opener = null; else showAppPrompt(item);
}
function openHere(item) {
  if (!item?.url) return;
  sounds.select();
  combcore.log(`academy: opening ${item.name}`);
  try { sessionStorage.setItem(RETURN_KEY, JSON.stringify({ name: item.name, mode: currentMode, at: Date.now() })); } catch { /* private mode */ }
  const session = renderer.xr.getSession();
  if (session) {
    pendingItem = item;
    session.end();
    return;
  }
  leaveFor(item);
}
const handoff = {
  here: openHere,
  // A paired companion can open the lab's pages in your PC's browser.
  canSendToPc: () => combcore.mode === 'live' || combcore.mode === 'reconnecting',
  hasPc: () => combcore.possible, // a published copy has no companion to pair with, so it does not offer one
  async toPc(item) {
    try {
      await combcore.api('/api/open', { method: 'POST', body: { url: item.url } });
      sounds.success();
      combcore.log(`academy: sent ${item.name} to the PC`);
      return { ok: true };
    } catch (err) {
      sounds.wrong();
      return { ok: false, message: err.message };
    }
  },
};
// Back from a page you left for: say so, and make the way back in one press.
function welcomeBack() {
  let back = null;
  try { back = JSON.parse(sessionStorage.getItem(RETURN_KEY) ?? 'null'); } catch { /* nothing */ }
  if (!back || Date.now() - back.at > 12 * 3600_000) return;
  $('wb-name').textContent = back.name;
  $('welcome-back').hidden = false;
  const ar = back.mode === 'immersive-ar';
  if (back.mode) {
    $('btn-vr').classList.toggle('primary', !ar);
    $('btn-ar').classList.toggle('primary', ar);
  }
}
welcomeBack();
addEventListener('pageshow', (e) => { if (e.persisted) welcomeBack(); });

// Scenes: a lesson's model walked through at full size, in this same session (scenes/). The HUD stays; the place around you changes.
const scenes = createScenes({
  renderer, scene, camera, look, hud, worlds,
  inputs: () => pointers.map((p) => ({ handedness: p.source?.handedness ?? null, gamepad: p.source?.gamepad ?? null, controller: p.controller })),
  getMode: () => currentMode,
  // A part you point at opens the panel if you had put it away (B or Y); anything else just redraws it.
  onChange: ({ type }) => {
    if (type === 'walked') { setClearView(true); if (modules.current === 'scene') modules.close(); } // the first walk: the place, not the chrome
    else if (type === 'engaged') { setClearView(true); hud.setClear(clearView, clearKeeps()); } // sitting down at a desk: the HUD gives way, and the stage (the task) stays
    else if (type === 'left') setClearView(false);
    else if (type === 'selection' && scenes.selection && !modules.current) modules.open('scene');
    else modules.repaint();
  },
  // Leaving a scene brings back the module you came from (or closes the scene's panel).
  onLeave: (from) => { if (modules.current === 'scene') { if (from) modules.open(from); else modules.close(); } },
});
const modules = createModules({ state, hud, stage, openApp: openHere, sense, sounds, site, handoff, scenes });

// --- the clear view: the HUD gives way, so the place is what you see ---------------------------------------------
// Standing in a place (a scene, or a 360° world), the HUD can fade down to the hex below you and the compass. A or X (H on a screen)
// switches it; so does pointing at the hex; the first time you walk in a scene it switches itself on. The Hub is the HUD's own place:
// there it is always whole. What is open on the stage stays.
let clearView = false;
const inPlace = () => { const showing = worlds.status().showing; return Boolean(showing) && showing !== 'hub'; };
function setClearView(on) {
  on = Boolean(on) && inPlace();
  if (on === clearView) return;
  clearView = on;
  hud.setClear(on, clearKeeps());
  sounds.turn();
}
// At a desk even the hex and the compass go: they sit where you aim. A or X brings the HUD back, and Leave the scene does too.
const clearKeeps = () => (scenes.active && scenes.mode === 'desk' ? [] : undefined);
// leaving a place for the Hub, or for passthrough, brings the HUD back
worlds.onChange(() => { if (clearView && !inPlace()) setClearView(false); });

// --- keeping the HUD in step with progress -------------------------------------------
let shownLocation;
function syncHud() {
  hud.setQuest(state.trackedView());
  hud.setProfile(state.level());
  hud.setBadges(state.unreadNotices(), state.unreadMessages());
  const loc = state.data.location ? PLACES[state.data.location] : null;
  if (loc !== shownLocation) {
    shownLocation = loc;
    hud.setLocation(loc);
  }
}
// The World chooser on the start card, in step with the setting (which the Hub's settings panel changes too).
const worldRow = document.querySelector('.worlds');
for (const w of WORLDS) {
  const b = document.createElement('button');
  b.className = 'world';
  b.dataset.world = w.id;
  b.title = w.blurb;
  b.setAttribute('aria-pressed', String(w.id === 'hub'));
  b.textContent = w.card ?? w.short;
  worldRow.append(b);
}
const worldButtons = [...document.querySelectorAll('.world')];
// The Light chooser: shown only for a world that comes in more than one light (the Pont du Gard, Giza, ...), with just the lights that world has.
const lightRow = document.querySelector('.lights');
for (const l of LIGHTS) {
  const b = document.createElement('button');
  b.className = 'light';
  b.dataset.light = l.id;
  b.title = l.blurb;
  b.setAttribute('aria-pressed', 'false');
  b.textContent = l.name;
  lightRow.append(b);
}
const lightButtons = [...document.querySelectorAll('.light')];
function syncWorldButtons() {
  const chosen = state.settings().world;
  for (const b of worldButtons) b.setAttribute('aria-pressed', String(b.dataset.world === chosen));
  const lights = lightsOf(chosen);
  lightRow.hidden = lights.length < 2;
  const shownLight = lightFor(chosen, state.settings().light); // a light this world lacks is shown as the world's first
  for (const b of lightButtons) {
    b.hidden = !lights.includes(b.dataset.light);
    b.style.order = String(Math.max(0, lights.indexOf(b.dataset.light))); // in the order the world lists them (the label stays first)
    b.setAttribute('aria-pressed', String(b.dataset.light === shownLight));
  }
  const w = worlds.status();
  const problem = worlds.problem(chosen);
  if (problem) statusLine.textContent = problem;
  else if (w.loading.includes(chosen)) statusLine.textContent = 'Loading the world…';
  else if (statusLine.textContent === 'Loading the world…' || statusLine.textContent === problemText) statusLine.textContent = readyText;
  problemText = problem ?? '';
}
let readyText = statusLine.textContent;
let problemText = '';
for (const b of worldButtons) b.addEventListener('click', () => state.setSetting('world', b.dataset.world));
for (const b of lightButtons) b.addEventListener('click', () => state.setSetting('light', b.dataset.light));
worlds.onChange(() => syncWorldButtons());
const params = new URLSearchParams(location.search);
if (params.get('world')) state.setSetting('world', params.get('world'));
if (params.get('light')) state.setSetting('light', params.get('light'));
function applySettings() {
  const s = state.settings();
  hud.setSize(s.size);
  hud.setFollow(s.follow);
  sounds.enabled = s.sound;
  worlds.select(s.world, s.light);
  syncWorldButtons();
  if (!renderer.xr.isPresenting) fitPreview();
}
state.on((type, detail) => {
  if (type === 'change') syncHud();
  if (type === 'settings') applySettings();
  if (type === 'level') sounds.level();
  if (type === 'quest') sounds.success();
  if (type === 'focus' && hud.centerSubject !== detail) hud.focusSubject(detail);
  if (type === 'path') combcore.log(`academy: path chosen, ${detail}`);
});
applySettings();
hud.focusSubject(state.data.focus, { animate: false });
hud.setNav(Math.max(0, NAV.findIndex((n) => n.id === 'hub')));
syncHud();

// --- picking -----------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
raycaster.far = 8;
function shown(o) {
  for (let x = o; x; x = x.parent) if (!x.visible) return false;
  return true;
}
function castTargets() {
  const list = [];
  if (stage.mesh.visible) list.push(stage.mesh);
  for (const t of modules.targets()) list.push(t);
  return list;
}
// The stage and module objects by ray casting; the HUD against its design's
// own shapes. The nearest wins.
function pick(origin, direction) {
  raycaster.set(origin, direction);
  let best = null;
  for (const hit of raycaster.intersectObjects(castTargets(), false)) {
    if (shown(hit.object)) { best = hit; break; }
  }
  const onHud = hud.pick(origin, direction);
  if (onHud && (!best || onHud.distance < best.distance)) best = onHud;
  return best;
}

// One pointer at a time drives hover: the last one used.
let hoverHit = null;
function setHover(hit) {
  const prev = hoverHit?.object ?? null;
  const next = hit?.object ?? null;
  if (prev && prev !== next) {
    if (prev === stage.mesh) stage.leave();
    prev.userData.hit?.onLeave?.();
  }
  hoverHit = hit;
  if (!hit) { hud.setHover(null); return; }
  const kind = hit.object.userData.hit?.kind;
  hud.setHover(kind && kind !== 'stage' && kind !== 'module' ? hit.object : null);
  if (next === stage.mesh) {
    if (stage.hover(hit.uv) && stage.hoverId) sounds.hover();
  } else {
    hit.object.userData.hit?.onHover?.(hit);
    if (prev !== next) sounds.hover();
  }
}

function activate(hit) {
  const h = hit?.object.userData.hit;
  if (!h) return;
  sounds.unlock();
  switch (h.kind) {
    case 'nav': {
      const id = NAV[h.index].id;
      if (modules.current === id) { modules.close(); sounds.back(); } else { modules.open(id); sounds.select(); }
      break;
    }
    case 'quest':
    case 'quest-action':
      modules.view.quests.selected = state.data.tracked;
      modules.open('quests');
      sounds.select();
      break;
    case 'brand': modules.showSite(null); break; // the lab's logo: the lab's site
    case 'profile':
    case 'title':
      modules.open('hub');
      sounds.select();
      break;
    case 'notices': modules.open('notices'); sounds.select(); break;
    case 'inbox': modules.open('inbox'); sounds.select(); break;
    case 'globe': modules.open('atlas'); sounds.select(); break;
    case 'compass': hud.recenter(); sounds.turn(); break;
    case 'subject':
      // The subject bar: choose a subject and open its panel.
      hud.focusSubject(h.id);
      state.focus(h.id);
      modules.open('subject');
      sounds.select();
      break;
    case 'subjects-badge': if (clearView) setClearView(false); else { modules.open('subject'); sounds.select(); } break;
    case 'stage': stage.select(hit.uv); break;
    case 'module': h.onSelect?.(hit); break;
    default: break;
  }
}

// Dragging: the HUD globe and the Atlas globe spin as you sweep across them.
function dragOf(hit) {
  const h = hit?.object.userData.hit;
  if (!h) return null;
  if (h.kind === 'globe') return (dx) => hud.spinGlobe(dx * 2.5);
  return h.drag ?? null;
}

function firstRun() {
  if (!state.data.briefed && !modules.current) modules.open('hub');
}

// --- desktop: mouse and keyboard -----------------------------------------------------
const mouse = new THREE.Vector2();
let press = null;
function mousePick(ev) {
  mouse.set((ev.clientX / window.innerWidth) * 2 - 1, -(ev.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(mouse, camera);
  return pick(raycaster.ray.origin.clone(), raycaster.ray.direction.clone());
}
const canvas = renderer.domElement;

// Where a ray meets the stage panel's plane, as the panel's own 0..1 coordinates: also outside the panel, so a drag that started on it
// keeps following the pointer when it strays past the edge.
const _stageInv = new THREE.Matrix4();
const _stageA = new THREE.Vector3();
const _stageB = new THREE.Vector3();
function stageUV(origin, direction) {
  stage.mesh.updateWorldMatrix(true, false);
  _stageInv.copy(stage.mesh.matrixWorld).invert();
  _stageA.copy(origin).applyMatrix4(_stageInv);
  _stageB.copy(origin).add(direction).applyMatrix4(_stageInv).sub(_stageA);
  if (Math.abs(_stageB.z) < 1e-6) return null;
  const t = -_stageA.z / _stageB.z;
  const { width, height } = stage.mesh.geometry.parameters;
  return { x: (_stageA.x + t * _stageB.x) / width + 0.5, y: (_stageA.y + t * _stageB.y) / height + 0.5 };
}
function mouseStageUV(ev) {
  mouse.set((ev.clientX / window.innerWidth) * 2 - 1, -(ev.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(mouse, camera);
  return stageUV(raycaster.ray.origin, raycaster.ray.direction);
}
canvas.addEventListener('pointerdown', (ev) => {
  if (renderer.xr.isPresenting) return;
  sounds.unlock();
  const hit = mousePick(ev);
  press = { x: ev.clientX, y: ev.clientY, hit, drag: dragOf(hit), moved: 0 };
  // A region on the stage that takes drags (a slider, a drawing grid, a scrolling page) has the press from here to the release.
  if (hit?.object === stage.mesh && stage.beginDrag(hit.uv)) press.stageDrag = true;
  canvas.setPointerCapture(ev.pointerId);
});
canvas.addEventListener('pointercancel', (ev) => {
  if (press?.stageDrag) stage.endDrag(null);
  press = null;
});
canvas.addEventListener('pointermove', (ev) => {
  if (renderer.xr.isPresenting) return;
  if (press?.stageDrag) { stage.moveDrag(mouseStageUV(ev)); return; }
  if (press) {
    const dx = ev.movementX, dy = ev.movementY;
    press.moved += Math.abs(dx) + Math.abs(dy);
    if (press.moved > 5) {
      const radPerPx = (camera.fov * Math.PI / 180) / window.innerHeight;
      if (press.drag) press.drag(dx * radPerPx);
      else if (!press.hit || press.hit.object.userData.hit?.kind !== 'stage') {
        look.yaw -= dx * radPerPx;
        look.pitch = THREE.MathUtils.clamp(look.pitch - dy * radPerPx, -1.2, 1.2);
      }
    }
    return;
  }
  const h = mousePick(ev);
  setHover(h);
  if (scenes.active) { if (!h) scenes.hover(raycaster.ray.origin, raycaster.ray.direction) ?? scenes.clearHover(); else scenes.clearHover(); }
});
canvas.addEventListener('pointerup', (ev) => {
  if (renderer.xr.isPresenting || !press) return;
  const p = press;
  press = null;
  if (p.stageDrag) { stage.endDrag(mouseStageUV(ev)); return; }
  if (p.moved > 5) return;
  const hit = mousePick(ev);
  if (hit && p.hit && hit.object === p.hit.object) activate(hit);
  else if (!hit && !p.hit && scenes.active) scenes.press(raycaster.ray.origin, raycaster.ray.direction);
});
canvas.addEventListener('wheel', (ev) => {
  if (renderer.xr.isPresenting) return;
  ev.preventDefault();
  const d = Math.sign(ev.deltaY);
  const onStage = hoverHit && (hoverHit.object === stage.mesh || modules.targets().includes(hoverHit.object));
  if (onStage) modules.stick(0, d);
  else { hud.stepSubject(d); sounds.turn(); }
}, { passive: false });
window.addEventListener('keydown', (ev) => {
  if (renderer.xr.isPresenting || !overlay.classList.contains('hidden')) return;
  const k = ev.key;
  if (k === 'ArrowLeft' || k === 'ArrowRight') {
    const d = k === 'ArrowLeft' ? -1 : 1;
    if (!(hoverHit?.object === stage.mesh && modules.stick(d, 0))) { hud.stepSubject(d); sounds.turn(); }
  } else if (k === 'ArrowUp' || k === 'ArrowDown') {
    modules.stick(0, k === 'ArrowUp' ? -1 : 1);
  } else if (k === 'Enter') {
    modules.open('subject');
    sounds.select();
  } else if (k === 'Escape') {
    if (modules.current) modules.dismiss(); else if (scenes.active) modules.open('scene');
  } else if (k === 'h' || k === 'H') {
    if (inPlace()) setClearView(!clearView);
  } else if (k === 'r' || k === 'R') {
    hud.recenter();
  } else if (/^[0-9]$/.test(k)) {
    const i = k === '0' ? 9 : Number(k) - 1;
    if (NAV[i]) { modules.open(NAV[i].id); sounds.select(); }
  }
});

// --- XR: controllers and hands -----------------------------------------------------------
class HandModel extends THREE.Object3D {
  constructor(controller) { super(); this.controller = controller; this.motionController = null; }
  updateMatrixWorld(force) { super.updateMatrixWorld(force); this.motionController?.updateMesh(); }
}
const pointers = [];
const _origin = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _rot = new THREE.Matrix4();
function rayOf(p) {
  p.controller.updateMatrixWorld(true);
  _rot.identity().extractRotation(p.controller.matrixWorld);
  _origin.setFromMatrixPosition(p.controller.matrixWorld);
  _dir.set(0, 0, -1).applyMatrix4(_rot);
  return { origin: _origin, direction: _dir };
}
let activePointer = null;
function setupControllers() {
  for (let i = 0; i < 2; i++) {
    const controller = renderer.xr.getController(i);
    if (controller.userData.academy) continue;
    controller.userData.academy = true;
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]),
      new THREE.LineBasicMaterial({ color: 0xf9dc9c, transparent: true, opacity: 0.75, toneMapped: false }),
    );
    line.scale.z = 3;
    controller.add(line);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 8), new THREE.MeshBasicMaterial({ color: 0xf9dc9c, toneMapped: false, depthTest: false }));
    dot.renderOrder = LAYER.reticle + 10;
    dot.visible = false;
    scene.add(dot);
    const p = { controller, line, dot, source: null, hit: null, press: null, yaw: 0, cooldown: 0, buttons: [false, false, false] };
    controller.addEventListener('connected', (e) => { p.source = e.data; controller.visible = true; });
    controller.addEventListener('disconnected', () => { p.source = null; p.hit = null; p.press = null; controller.visible = false; dot.visible = false; });
    controller.addEventListener('selectstart', () => {
      activePointer = p;
      sounds.unlock();
      const { direction } = rayOf(p);
      p.press = { hit: p.hit, drag: dragOf(p.hit), moved: 0, yaw: Math.atan2(direction.x, -direction.z) };
      if (p.hit?.object === stage.mesh && stage.beginDrag(p.hit.uv)) p.press.stageDrag = true;
      if (p.source?.gamepad?.hapticActuators?.[0]) p.source.gamepad.hapticActuators[0].pulse(0.3, 30);
    });
    controller.addEventListener('selectend', () => {
      const pr = p.press;
      p.press = null;
      if (pr?.stageDrag) {
        const { origin, direction } = rayOf(p);
        stage.endDrag(stageUV(origin, direction));
        return;
      }
      if (!pr || pr.moved > 0.05) return;
      if (p.hit && pr.hit && p.hit.object === pr.hit.object) activate(p.hit);
      else if (!p.hit && !pr.hit && scenes.active) { const { origin, direction } = rayOf(p); scenes.press(origin, direction); }
    });
    scene.add(controller);
    const hand = renderer.xr.getHand(i);
    const model = new HandModel(hand);
    hand.addEventListener('connected', (e) => {
      if (e.data.hand && !model.motionController) {
        model.motionController = new XRHandPrimitiveModel(model, hand, null, e.data.handedness, { primitive: 'sphere' });
      }
    });
    hand.add(model);
    scene.add(hand);
    pointers.push(p);
  }
}
let sceneFrame = 0;
function updatePointers(dt) {
  sceneFrame++;
  let sceneHover = false;
  for (const p of pointers) {
    if (!p.source) continue;
    const { origin, direction } = rayOf(p);
    p.hit = pick(origin, direction);
    let reach = p.hit ? p.hit.distance : 3;
    if (scenes.active && !p.hit) { // not on the HUD: over the model of the scene
      if ((sceneFrame + pointers.indexOf(p)) % 3 === 0) p.sceneReach = scenes.hover(origin, direction);
      if (p.sceneReach !== null && p.sceneReach !== undefined) { reach = p.sceneReach; sceneHover = true; }
    } else p.sceneReach = null;
    p.line.scale.z = reach;
    p.dot.visible = Boolean(p.hit);
    if (p.hit) p.dot.position.copy(p.hit.point);
    if (!activePointer || (p.hit && !activePointer.hit)) activePointer = p;
    // A drag on a stage region follows where the ray meets the panel.
    if (p.press?.stageDrag) stage.moveDrag(stageUV(origin, direction));
    // Dragging by sweeping the ray sideways.
    if (p.press) {
      const yaw = Math.atan2(direction.x, -direction.z);
      const d = Math.atan2(Math.sin(yaw - p.press.yaw), Math.cos(yaw - p.press.yaw));
      p.press.yaw = yaw;
      p.press.moved += Math.abs(d);
      if (p.press.drag && Math.abs(d) > 0.0005) p.press.drag(d);
    }
    // Thumbstick: sideways steps along the subject bar (or steps what is on
    // stage when you point at it); up and down scroll the stage.
    const gp = p.source.gamepad;
    if (!gp) continue;
    const x = gp.axes[2] ?? 0, y = gp.axes[3] ?? 0;
    p.cooldown -= dt;
    if (scenes.active) p.cooldown = 0; // in a scene the sticks walk, turn and aim: the scene reads them
    else if (Math.abs(x) < 0.3 && Math.abs(y) < 0.3) p.cooldown = 0;
    else if (p.cooldown <= 0) {
      p.cooldown = 0.32;
      const onStage = p.hit && (p.hit.object === stage.mesh || modules.targets().includes(p.hit.object));
      if (Math.abs(x) >= Math.abs(y)) {
        const d = Math.sign(x);
        if (!(onStage && modules.stick(d, 0))) { hud.stepSubject(d); sounds.turn(); }
      } else if (onStage) {
        modules.stick(0, Math.sign(y));
      }
    }
    // Thumbstick press recentres; A/X opens the chosen subject; B/Y closes
    // the stage.
    [3, 4, 5].forEach((b, i) => {
      const down = Boolean(gp.buttons[b]?.pressed);
      if (down && !p.buttons[i]) {
        if (b === 3) hud.recenter();
        if (b === 4) { if (inPlace()) setClearView(!clearView); else { modules.open('subject'); sounds.select(); } }
        if (b === 5) { if (modules.current) modules.dismiss(); else if (scenes.active) modules.open('scene'); }
      }
      p.buttons[i] = down;
    });
  }
  if (scenes.active && !sceneHover) scenes.clearHover();
  setHover(activePointer?.hit ?? null);
}

// --- sessions ------------------------------------------------------------------------------------
function applyMode() {
  worlds.apply(currentMode);
}
let refType = 'local-floor';
let needFloor = false;
async function start(mode) {
  sounds.unlock();
  const init = mode === 'immersive-ar'
    ? {
      optionalFeatures: ['local-floor', 'hand-tracking', 'depth-sensing', 'plane-detection', 'mesh-detection'],
      depthSensing: { usagePreference: ['gpu-optimized'], dataFormatPreference: ['float32', 'luminance-alpha'] },
    }
    : { optionalFeatures: ['local-floor', 'hand-tracking'] };
  try {
    const session = await navigator.xr.requestSession(mode, init);
    refType = await session.requestReferenceSpace('local-floor').then(() => 'local-floor', () => 'local');
    currentMode = mode;
    setupControllers();
    renderer.xr.setReferenceSpaceType(refType);
    await renderer.xr.setSession(session);
    session.addEventListener('end', onSessionEnd);
    renderer.xr.setFoveation?.(1);
    hud.setCurved(true);
    hud.setPassthrough(mode === 'immersive-ar');
    applyMode();
    needFloor = refType !== 'local-floor';
    world.position.y = 0;
    hud.resetFollow();
    worlds.faceHead();
    overlay.classList.add('hidden');
    $('exit-preview').style.display = 'none';
    $('help').style.display = 'none';
    try { sessionStorage.removeItem(RETURN_KEY); } catch { /* private mode */ }
    $('welcome-back').hidden = true;
    combcore.log(`academy: ${mode} started (${refType})`);
    firstRun();
  } catch (err) {
    statusLine.textContent = `Could not start: ${err.message}`;
  }
}
function onSessionEnd() {
  setClearView(false);
  scenes.cancel(); // a walk still loading is dropped, and one that is on goes with the session
  scenes.stop({ immediate: true });
  currentMode = null;
  hud.setCurved(false);
  hud.setPassthrough(false);
  fitPreview();
  applyMode();
  sense.clear();
  for (const p of pointers) p.dot.visible = false;
  setHover(null);
  hud.resetFollow();
  overlay.classList.remove('hidden');
  if (pendingItem) {
    const item = pendingItem;
    pendingItem = null;
    leaveFor(item);
  }
}

$('btn-vr').addEventListener('click', () => start('immersive-vr'));
$('btn-ar').addEventListener('click', () => start('immersive-ar'));
// On a screen the HUD lies flat as designed; fit the view to it.
function fitPreview() {
  const e = hud.flatExtent;
  const aspect = window.innerWidth / window.innerHeight;
  look.pitch = Math.atan((e.top + e.bottom) / 2);
  const halfV = Math.max((e.top - e.bottom) / 2 * 1.06, (e.half * 1.04) / aspect);
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfV));
  camera.updateProjectionMatrix();
}
hud.setCurved(false);
fitPreview();
$('btn-preview').addEventListener('click', () => {
  sounds.unlock();
  look.yaw = 0;
  fitPreview();
  worlds.faceHead();
  overlay.classList.add('hidden');
  $('exit-preview').style.display = 'block';
  $('help').style.display = 'block';
  hud.resetFollow();
  firstRun();
});
$('btn-preview').disabled = false; // greyed out until now: a press while the HUD was still loading was lost
$('exit-preview').addEventListener('click', () => {
  overlay.classList.remove('hidden');
  $('exit-preview').style.display = 'none';
  $('help').style.display = 'none';
});

(async () => {
  if (!navigator.xr) {
    statusLine.textContent = 'This browser has no WebXR: preview it here, or open it in the Meta Quest Browser.';
    return;
  }
  const [vr, ar] = await Promise.all([
    navigator.xr.isSessionSupported('immersive-vr').catch(() => false),
    navigator.xr.isSessionSupported('immersive-ar').catch(() => false),
  ]);
  $('btn-vr').disabled = !vr;
  $('btn-ar').disabled = !ar;
  statusLine.textContent = vr || ar ? 'Ready. Put on your headset and choose a view.' : 'No headset found: preview it on this screen.';
  readyText = statusLine.textContent;
})();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  if (!renderer.xr.isPresenting) fitPreview();
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- the frame -------------------------------------------------------------------------------------
const timer = new THREE.Timer();
const head = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
renderer.setAnimationLoop((time, frame) => {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 0.05);
  const t = timer.getElapsed();
  let refSpace = null;
  if (frame) {
    refSpace = renderer.xr.getReferenceSpace();
    const pose = refSpace && frame.getViewerPose(refSpace);
    if (pose) {
      const { position: p, orientation: o } = pose.transform;
      head.position.set(p.x, p.y, p.z);
      head.quaternion.set(o.x, o.y, o.z, o.w);
      if (needFloor) { needFloor = false; world.position.y = head.position.y - 1.6; }
    }
  } else {
    camera.rotation.set(look.pitch, look.yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
    head.position.copy(camera.position);
    head.quaternion.copy(camera.quaternion);
  }
  hud.stageOpen = stage.mesh.visible;
  hud.update(dt, head);
  worlds.update(head.position, head.quaternion, world.position.y);
  scenes.update(dt, t, head);
  modules.update(dt);
  sense.update(frame, refSpace, t, head.position);
  if (renderer.xr.isPresenting) updatePointers(dt);
  scenes.render();
});

if (debug) {
  window.__academy = { THREE, scene, camera, renderer, hud, state, stage, modules, site, handoff, pointers, look, sense, activate, pick, world, worlds, scenes, setClearView, get clearView() { return clearView; }, get hoverHit() { return hoverHit; } };
}
