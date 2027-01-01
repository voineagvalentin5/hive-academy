// Scenes: a place of the Academy site that you walk through, in the same VR session as the HUD.
//
// The HUD stays with you; only the scene around you changes. A walk is the lesson's own model at full size (lesson3d/walk-world.js
// and the lesson's own modules, pinned in vendor/): it takes the place of the Hub or of a 360° world behind the HUD, and you walk
// in it with the sticks (or W A S D on a screen), turn in steps, aim a teleport arc, and point at a part to read about it on the
// stage. Leaving puts the Hub, or the world you were in, back. The session never ends and no page opens: it feels like changing
// scene, not like opening a page.
//
// Drawing: the model is drawn first, in a scene of its own with only its own light and fog, exactly as the lesson's page draws it; then
// the HUD is drawn over it. So the HUD's lights do not colour the model, the model's fog does not touch the HUD, and the HUD is never
// hidden behind a wall you walk into.
//
// How you move in a headset: your own room stays your room. The walker's place in the model (`pos`, `yaw`) is the origin of the
// session's reference space (renderer.xr.setReferenceSpace with an offset of the session's own space), so the head, the controllers,
// the hands and the HUD that follows the head are all already where they should be in the model, and nothing else needs to move.
//
//   left stick  walk, the way your head faces          hold the left grip  run
//   right stick turn in steps (sideways); push it forward to aim a teleport arc, let go to go there
//   trigger     on a part of the model: read about it   (on the HUD it presses the HUD, as it always does)
//
// On a screen: W A S D walk, Shift runs, drag to look, click a part to read about it.
import * as THREE from 'three';
import { WALKS, DESKS, SITE, loadWalkWorld } from './lessons.js';
import { createDeskScene } from './desk-scene.js';
import { DISTRICTS } from './districts.js';
import { isLabHost } from '../pages/router.js';

const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const ARC = 30; // points of the teleport arc
const FADE_OUT = 0.32; // seconds to black when the scene changes
const FADE_IN = 0.5;
const FIRST_WALK = 1.2; // metres walked (or teleported) in a scene before the HUD gives way to the clear view

/** The way a head faces, about the up axis (radians; 0 looks along -Z, the way the walk's own yaw reads). */
const yawOf = (q, v = new THREE.Vector3()) => { v.set(0, 0, -1).applyQuaternion(q); return Math.atan2(-v.x, -v.z); };

export function createScenes({ renderer, scene, camera, look, hud, worlds, inputs, getMode = () => null, onChange = () => {}, onLeave = () => {}, fetchImpl = (...a) => fetch(...a) }) {
  let current = null; // the scene on: { id, walk, kind, page, from, world, config, info, W }
  let loading = null;
  let ticket = 0; // each start takes one; cancelling (or starting another) makes the earlier one give up when its model arrives
  let problem = null;
  let leaving = false;
  const pos = new THREE.Vector3(); // the walker's feet, in the model's metres: the one vector the world reads and moves
  let yaw = 0; // radians, about the model's up: how the session's own space is turned into the model's
  let base = null; // the session's own reference space, before any offset
  let sel = null; // the selection read about, from parts.js
  let hoverSel = null;
  let text = null; // what to say about `sel`: { title, lead, facts: [{ tag, text }], note, foot }
  let station = null;
  let boost = 1;
  let travelled = 0; // metres walked since the scene began; at FIRST_WALK the HUD is told, once
  let walkedTold = false;
  const keys = new Set();
  const lastHead = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };
  const saved = { far: camera.far, position: new THREE.Vector3(), yaw: 0, pitch: 0 };
  const root = new THREE.Scene(); // the model, with its own light and fog (see above)
  root.name = 'academy-scene-root';
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reduceMotion = () => Boolean(reduced?.matches);
  const notify = (type) => onChange({ type, status: status() });
  // A desk (the scribe's table) is a scene of another kind: nothing to walk, so none of the walk's floors, parts or arc. It has its own adapter.
  const deskScene = createDeskScene({ renderer, root, camera, look, worlds, inputs, notify, reduceMotion, keys: () => keys });

  // --- the fade between scenes (a black ball round the head, so the change is a blink, not a cut) -------------------------
  const veil = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, toneMapped: false, fog: false }),
  );
  veil.renderOrder = 1e6;
  veil.frustumCulled = false;
  veil.visible = false;
  veil.name = 'academy-scene-veil';
  scene.add(veil);
  let fade = 0;
  let fadeTarget = 0;
  let fadeRate = 1 / FADE_IN;
  let fadeResolve = null;
  const settleFade = () => { if (fadeResolve) { const r = fadeResolve; fadeResolve = null; r(); } };
  /** Fade to black (1) or back to clear (0); the promise settles when it gets there (or after a moment, if frames stop). */
  function fadeTo(target, seconds) {
    settleFade(); // a newer fade takes over from an older one
    fadeTarget = target;
    fadeRate = 1 / (reduceMotion() ? 0.01 : Math.max(0.01, seconds));
    if (fade === target) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(() => { fade = target; settleFade(); }, (seconds + 1.5) * 1000);
      fadeResolve = () => { clearTimeout(timer); resolve(); };
    });
  }
  function stepFade(dt, headPosition) {
    if (fade !== fadeTarget) {
      fade += Math.sign(fadeTarget - fade) * Math.min(Math.abs(fadeTarget - fade), dt * fadeRate);
      if (Math.abs(fade - fadeTarget) < 1e-4) fade = fadeTarget;
    }
    if (fade === fadeTarget) settleFade();
    veil.visible = fade > 0.002;
    veil.material.opacity = fade * fade * (3 - 2 * fade);
    if (veil.visible) veil.position.copy(headPosition);
  }

  // --- where the walker is: the session's reference space is offset by it ---------------------------------------------------
  function applyOffset() {
    if (!renderer.xr.isPresenting || !base) return;
    const q = new THREE.Quaternion().setFromAxisAngle(UP, yaw).invert();
    const p = pos.clone().applyQuaternion(q).negate();
    const t = new XRRigidTransform({ x: p.x, y: p.y, z: p.z }, { x: q.x, y: q.y, z: q.z, w: q.w });
    renderer.xr.setReferenceSpace(base.getOffsetReferenceSpace(t));
  }
  function applyPreview() {
    if (renderer.xr.isPresenting || !current || current.mode === 'desk') return;
    camera.position.set(pos.x, pos.y + (current.config.eye ?? 1.6), pos.z);
  }
  const region = () => (current?.config?.region ? current.config.region(pos.x, pos.z) : null);
  const here = () => region() || station || null;
  /** Face the way a spot looks: in a headset you are already facing somewhere, so the model is turned to meet that. */
  function face(spotYaw) {
    if (spotYaw === null || spotYaw === undefined) return;
    if (renderer.xr.isPresenting) yaw = spotYaw - (yawOf(lastHead.quaternion) - yaw); // scene yaw of the head = yaw + the head's own
    else { yaw = spotYaw; look.yaw = yaw; }
  }

  // --- starting and leaving ----------------------------------------------------------------------------------------
  async function fetchWith(url, kind) {
    const u = new URL(url);
    if (!isLabHost(u)) throw new Error('that is not one of the lab’s own sites');
    const res = await fetchImpl(u.href, { credentials: 'omit', redirect: 'follow' });
    if (!res.ok) throw new Error(`${u.pathname} answered ${res.status}`);
    return kind === 'json' ? res.json() : res.text();
  }
  const candidatesOf = (html) => [...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('[data-part]')].map((c) => c.dataset.part);

  /**
   * Start a walk. `page` is the lesson's page on the site (its buttons list the selections the lesson offers), `kind` is 'history'
   * or 'science' (the lesson's wording), `from` is the module to return to. Resolves true once you are standing in it.
   */
  async function start(id, { page = null, kind = 'history', from = null } = {}) {
    if (DESKS[id]) return startDesk(id, { from });
    if (DISTRICTS[id]) return startDistrict(id, { page, kind, from });
    const walk = WALKS[id];
    if (!walk || loading || leaving) return false;
    if (current?.id === id) return true;
    if (getMode() === 'immersive-ar') { problem = 'A walk needs the whole view: choose VR, not passthrough.'; notify('problem'); return false; }
    if (current) await stop({ silent: true });
    const mine = ++ticket;
    loading = id;
    problem = null;
    notify('loading');
    try {
      const [[worldMod, configMod], walkWorld] = await Promise.all([walk.load(), loadWalkWorld()]);
      const world = worldMod.default;
      const config = configMod.default;
      const at = `${SITE}/${walk.dir}/`;
      const [html, info] = await Promise.all([
        fetchWith(new URL(page ?? `/${walk.dir}/`, SITE).href, 'text').catch(() => ''),
        fetchWith(new URL(world.model.info, at).href, 'json').catch(() => null),
      ]);
      // the renderer is for the scenery a lesson builds round its model (a valley, hills, sun shadows); W.dispose() gives it back as it was
      const W = await walkWorld.createWalkWorld({ world, config, glbUrl: new URL(world.model.glb, at).href, candidates: candidatesOf(html), pos, renderer });
      if (mine !== ticket) { W.dispose(); return false; } // cancelled while the model was on its way
      await mount({ id, walk, kind, page, from, world, config, info, W }, mine);
    } catch (err) {
      if (mine !== ticket) return false;
      problem = `The walk could not start: ${err?.message ?? err}.`;
      loading = null;
      notify('problem');
      return false;
    }
    loading = null;
    return true;
  }

  /** Walk into a district (Uruk, Daniel's Babylon): the lesson's page builds the place in code, so it is built here, while the view is dark. */
  async function startDistrict(id, { page, kind, from }) {
    const def = DISTRICTS[id];
    if (loading || leaving) return false;
    if (current?.id === id) return true;
    if (getMode() === 'immersive-ar') { problem = 'A walk needs the whole view: choose VR, not passthrough.'; notify('problem'); return false; }
    if (current) await stop({ silent: true });
    const mine = ++ticket;
    loading = id;
    problem = null;
    notify('loading');
    try {
      const [mods, { createDistrict }] = await Promise.all([def.load(), import('./district.js')]);
      if (mine !== ticket) return false;
      await fadeTo(1, FADE_OUT);
      if (mine !== ticket) { fadeTo(0, FADE_IN); return false; }
      const W = createDistrict({ def, mods, pos, renderer });
      await mount({ id, walk: def, kind, page, from, world: W.world, config: W.config, info: null, W }, mine);
    } catch (err) {
      if (mine !== ticket) return false;
      problem = `The walk could not start: ${err?.message ?? err}.`;
      loading = null;
      fadeTo(0, FADE_IN);
      notify('problem');
      return false;
    }
    loading = null;
    return true;
  }

  async function mount(s, mine) {
    await fadeTo(1, FADE_OUT);
    if (mine !== ticket) { s.W.dispose(); fadeTo(0, FADE_IN); return; } // cancelled while the screen went dark
    current = s;
    loading = null; // from here on you are in it (the fade back in is still to come)
    saved.position.copy(camera.position);
    saved.yaw = look.yaw; saved.pitch = look.pitch;
    saved.far = camera.far;
    camera.far = Math.max(camera.far, 3000);
    camera.updateProjectionMatrix();
    root.add(s.W.group);
    surround(s.W);
    station = s.world.stations ? (s.world.defaultStation || Object.keys(s.world.stations)[0]) : null;
    sel = null; hoverSel = null; text = null;
    boost = 1;
    travelled = 0; walkedTold = false;
    yaw = 0;
    const spotYaw = s.W.place(s.config.spots[s.config.start]); // stands the walker (pos) on the lesson's first spot
    if (renderer.xr.isPresenting) base = renderer.xr.getReferenceSpace();
    face(spotYaw);
    if (renderer.xr.isPresenting) applyOffset(); else { look.pitch = 0; applyPreview(); }
    hud.resetFollow();
    s.W.paint(null, null);
    notify('started');
    await fadeTo(0, FADE_IN);
  }

  /** What is round the model, as it wants it: fog, the colour behind it and, for a place that has one, the light it reflects. */
  function surround(W) {
    root.fog = W.fog;
    root.background = new THREE.Color(W.clear);
    root.environment = W.environment ?? null;
    root.environmentIntensity = W.environmentIntensity ?? 1;
    worlds.hold(W.clear);
  }

  /** Sit down at a desk (the scribe's table): the same fade as a walk, then the desk set down in front of you. */
  async function startDesk(id, { from = null } = {}) {
    const def = DESKS[id];
    if (!def || loading || leaving) return false;
    if (current?.id === id) return true;
    if (getMode() === 'immersive-ar') { problem = 'A desk needs the whole view: choose VR, not passthrough.'; notify('problem'); return false; }
    if (current) await stop({ silent: true });
    const mine = ++ticket;
    loading = id;
    problem = null;
    notify('loading');
    try {
      const mods = await def.load();
      if (mine !== ticket) return false;
      await mountDesk({ id, mode: 'desk', def, from, mods }, mine);
    } catch (err) {
      if (mine !== ticket) return false;
      problem = `The desk could not start: ${err?.message ?? err}.`;
      loading = null;
      notify('problem');
      return false;
    }
    loading = null;
    return true;
  }

  async function mountDesk(s, mine) {
    await fadeTo(1, FADE_OUT);
    if (mine !== ticket) { fadeTo(0, FADE_IN); return; }
    current = s;
    loading = null;
    saved.position.copy(camera.position);
    saved.yaw = look.yaw; saved.pitch = look.pitch;
    saved.far = camera.far;
    deskScene.mount(s, lastHead);
    hud.resetFollow();
    notify('started');
    notify('engaged'); // the HUD gives way at once: a desk wants the whole view (the stage, with the task, stays)
    await fadeTo(0, FADE_IN);
  }

  /** Give up on a walk that is still loading (its model is dropped when it arrives). */
  function cancel() {
    if (!loading) return;
    ticket++;
    loading = null;
    notify('cancelled');
  }

  /** Leave the scene: back to the Hub, or the 360° world you were in. `silent` is for going straight to another scene. */
  async function stop({ immediate = false, silent = false } = {}) {
    if (!current || leaving) return;
    leaving = true;
    const s = current;
    if (!immediate) await fadeTo(1, FADE_OUT);
    unmount(s);
    leaving = false;
    notify('left');
    if (!silent) onLeave(s.from);
    if (!immediate && !silent) await fadeTo(0, FADE_IN);
  }
  function unmount(s) {
    arc.visible = marker.visible = false;
    aiming = false;
    if (s.mode === 'desk') deskScene.unmount(); else s.W.dispose();
    root.fog = null;
    root.background = null;
    root.environment = null;
    root.environmentIntensity = 1;
    camera.far = saved.far;
    camera.updateProjectionMatrix();
    worlds.release();
    if (renderer.xr.isPresenting && base) renderer.xr.setReferenceSpace(base);
    if (!renderer.xr.isPresenting) { camera.position.copy(saved.position); look.yaw = saved.yaw; look.pitch = saved.pitch; }
    base = null;
    current = null;
    sel = null; hoverSel = null; text = null;
    keys.clear();
    hud.resetFollow();
    if (fadeTarget === 0) { fade = 0; veil.visible = false; }
  }

  // --- reading about a part -----------------------------------------------------------------------------------------
  function describe(s) {
    if (!s || !current) return null;
    const { world, info, kind } = current;
    try {
      const d = world.parts.describe(s, info, kind, true, here());
      return {
        title: d.title,
        lead: d.lead,
        facts: (d.facts || []).map((f) => ({ tag: world.tags?.[f.kind] || world.tags?.model || '', text: f.text })),
        note: d.hidden ? world.outOfSight : null,
        foot: world.parts.foot?.(kind) ?? '',
      };
    } catch { return { title: 'This part', lead: '', facts: [], note: null, foot: '' }; }
  }
  function select(s) {
    if (current?.mode === 'desk') return;
    sel = s || null;
    text = describe(sel);
    current?.W.opened?.(sel); // a district opens the story of the place
    current?.W.paint(sel, hoverSel);
    notify('selection');
  }

  // --- the pointer: a ray (a controller, or the mouse) over the model -------------------------------------------------------
  const keyOf = (s) => (s ? current.world.parts.key(s) : null);
  /**
   * The distance to the part under the ray, lighting it up, or null when there is none. Call it only for a ray that is not on the HUD;
   * it never clears a part another ray is over: when no ray is over any, call clearHover().
   */
  function hover(origin, direction) {
    if (!current) return null;
    if (current.mode === 'desk') return deskScene.hover(origin, direction);
    const h = current.W.hitAt(origin, direction);
    if (!h) return null;
    const s = current.W.selFor(h.part, here());
    if (keyOf(s) !== keyOf(hoverSel)) { hoverSel = s; current.W.paint(sel, hoverSel); }
    return h.distance;
  }
  /** A press on the model: read about the part under the ray; a press on nothing clears it. Returns true when a scene is on. */
  function press(origin, direction) {
    if (!current) return false;
    if (current.mode === 'desk') return deskScene.press(origin, direction);
    const h = current.W.hitAt(origin, direction);
    select(h ? current.W.selFor(h.part, here()) : null);
    return true;
  }
  function clearHover() {
    if (current?.mode === 'desk') { deskScene.clearHover(); return; }
    if (current && hoverSel) { hoverSel = null; current.W.paint(sel, null); }
  }

  // --- the teleport arc ----------------------------------------------------------------------------------------------
  const arc = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(ARC * 3), 3)), new THREE.LineBasicMaterial({ color: 0xF2A900, transparent: true, opacity: 0.9, depthTest: false, toneMapped: false }));
  arc.frustumCulled = false;
  arc.visible = false;
  arc.renderOrder = 1e5;
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xF2A900, transparent: true, opacity: 0.9, depthTest: false, toneMapped: false, side: THREE.DoubleSide }));
  marker.visible = false;
  marker.renderOrder = 1e5;
  scene.add(arc, marker);
  let landing = null;
  let aiming = false;
  const GRAVITY = new THREE.Vector3(0, -9.8, 0);
  function aimArc(controller) {
    const { W } = current;
    const o = new THREE.Vector3();
    controller.getWorldPosition(o);
    const v = new THREE.Vector3(0, 0, -1).applyQuaternion(controller.getWorldQuaternion(new THREE.Quaternion())).multiplyScalar(8);
    const pts = arc.geometry.attributes.position;
    landing = null;
    const p = o.clone();
    let n = 0;
    for (; n < ARC; n++) {
      pts.setXYZ(n, p.x, p.y, p.z);
      if (n > 0) {
        const hs = W.heightsAt(p.x, p.z).map((h) => h.y);
        if (!hs.length && p.y < pos.y - 30) break;
        if (hs.length && p.y <= Math.max(...hs)) { // it has come down through the highest floor here: it lands there
          const y = Math.max(...hs);
          const f = W.floorAt(p.x, p.z, y + 0.01, 0.05);
          if (f !== null && Math.abs(f - pos.y) < 40) landing = new THREE.Vector3(p.x, f, p.z);
          break;
        }
      }
      p.addScaledVector(v, 0.06); v.addScaledVector(GRAVITY, 0.06);
    }
    for (let k = n; k < ARC; k++) pts.setXYZ(k, p.x, p.y, p.z);
    pts.needsUpdate = true;
    arc.visible = true;
    arc.material.color.set(landing ? 0xF2A900 : 0x7a3b2a);
    marker.visible = Boolean(landing);
    if (landing) marker.position.copy(landing).add(new THREE.Vector3(0, 0.02, 0));
  }
  function teleport(headPosition) {
    if (!landing) return false;
    // keep the walker's own place in their room: move the walker so that the head arrives over the landing spot
    _was.copy(pos);
    pos.x += landing.x - headPosition.x; pos.z += landing.z - headPosition.z; pos.y = landing.y;
    travel(_was.distanceTo(pos));
    landing = null;
    blink();
    return true;
  }
  /** A short blink for a jump (teleport, a place from the list): the HUD comes with you, in front of you. */
  function blink() {
    hud.resetFollow();
    fade = Math.max(fade, 0.55);
    fadeTo(0, 0.25);
  }

  // --- each frame ---------------------------------------------------------------------------------------------------
  const _fwd = new THREE.Vector3();
  const _head = new THREE.Vector3();
  const _was = new THREE.Vector3();
  /** Move one step (the world slides along walls) and count how far the walker really went. */
  function step(dx, dz) {
    _was.copy(pos);
    const moved = current.W.move(dx, dz);
    if (moved) travel(_was.distanceTo(pos));
    return moved;
  }
  function travel(metres) {
    travelled += metres;
    if (!walkedTold && travelled >= FIRST_WALK) { walkedTold = true; notify('walked'); }
  }
  const axes = (gp) => (gp.axes.length >= 4 ? [gp.axes[2] ?? 0, gp.axes[3] ?? 0] : [gp.axes[0] ?? 0, gp.axes[1] ?? 0]);
  let turned = false;

  function driveXR(dt, head) {
    const { config, W } = current;
    const SPRINT = config.sprint || 3.5;
    const list = inputs().filter((i) => i.gamepad);
    const left = list.find((i) => i.handedness === 'left');
    const right = list.find((i) => i.handedness === 'right');
    let changed = false;
    // running: the left grip held while the left stick walks (the stick press and the face buttons belong to the HUD)
    const lmove = left ? Math.hypot(...axes(left.gamepad)) > 0.15 : false;
    const run = Boolean(left && left.gamepad.buttons[1]?.pressed && lmove);
    boost += ((run ? SPRINT : 1) - boost) * (1 - Math.exp(-dt / 0.3));
    if (left && lmove) { // smooth walking, where the head faces
      const [ax, ay] = axes(left.gamepad);
      _fwd.set(0, 0, -1).applyQuaternion(head.quaternion); _fwd.y = 0;
      if (_fwd.lengthSq() < 1e-6) _fwd.set(0, 0, -1);
      _fwd.normalize();
      const sp = config.speed * boost * dt;
      if (step((_fwd.x * -ay + -_fwd.z * ax) * sp, (_fwd.z * -ay + _fwd.x * ax) * sp)) changed = true;
    }
    if (right) { // snap turn, and the teleport arc
      const [ax, ay] = axes(right.gamepad);
      if (Math.abs(ax) > 0.7 && !turned && Math.abs(ay) < 0.6) {
        turned = true;
        // turn about the head, not the walker's feet: the head stays where it is in the model
        _head.copy(head.position);
        const phys = _head.clone().sub(pos).applyAxisAngle(UP, -yaw); // where the head is in the walker's own frame
        yaw += -Math.sign(ax) * 30 * DEG;
        const after = phys.applyAxisAngle(UP, yaw).add(pos);
        pos.x += _head.x - after.x; pos.z += _head.z - after.z;
        changed = true; // (the HUD follows the turn the way it follows your head turning: it comes round lazily)
      } else if (Math.abs(ax) < 0.3) turned = false;
      if (ay < -0.6) { aiming = true; aimArc(right.controller); } else if (aiming && ay > -0.3) {
        aiming = false;
        arc.visible = marker.visible = false;
        if (teleport(head.position)) changed = true;
      }
    }
    if (changed) applyOffset();
  }

  function drivePreview(dt) {
    const { config, W } = current;
    const SPRINT = config.sprint || 3.5;
    let f = 0; let r = 0;
    if (keys.has('w')) f += 1;
    if (keys.has('s')) f -= 1;
    if (keys.has('d')) r += 1;
    if (keys.has('a')) r -= 1;
    boost += ((keys.has('shift') ? SPRINT : 1) - boost) * (1 - Math.exp(-dt / 0.3));
    const m = Math.hypot(f, r);
    if (m > 0) {
      const sp = (config.speed * boost * dt) / m;
      const s = Math.sin(look.yaw); const c = Math.cos(look.yaw);
      step((-s * f + c * r) * sp, (-c * f - s * r) * sp);
    }
    yaw = look.yaw;
    applyPreview();
  }

  const onKey = (down) => (e) => {
    if (!current || renderer.xr.isPresenting || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
    const k = e.key.toLowerCase();
    if (!['w', 'a', 's', 'd', 'shift'].includes(k)) return;
    if (down) keys.add(k); else keys.delete(k);
  };
  window.addEventListener('keydown', onKey(true));
  window.addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); });
  window.addEventListener('blur', () => keys.clear());

  /** Every frame, after the head has been read: `head` is { position, quaternion } in the model's own coordinates. */
  function update(dt, t, head) {
    lastHead.position.copy(head.position);
    lastHead.quaternion.copy(head.quaternion);
    stepFade(dt, head.position);
    if (!current || leaving) return;
    if (current.mode === 'desk') { deskScene.update(dt); return; }
    current.W.update(t, reduceMotion(), head.position);
    const r = region();
    if (r && r !== station) { station = r; if (sel) select(sel); }
    if (renderer.xr.isPresenting) driveXR(dt, head); else drivePreview(dt);
  }

  /** Draw the frame: the model first, then the HUD over it (or just the HUD, when there is no scene). */
  function render() {
    if (!current) { renderer.render(scene, camera); return; }
    const background = scene.background;
    const auto = renderer.autoClear;
    scene.background = null; // a background would clear what the model drew
    renderer.autoClear = true;
    const { toneMapping, toneMappingExposure } = renderer;
    const tone = current.W?.tone; // a place drawn through a film curve on its page: the HUD's own colours are not
    if (tone) { renderer.toneMapping = tone.mapping; renderer.toneMappingExposure = tone.exposure; }
    renderer.render(root, camera);
    if (tone) Object.assign(renderer, { toneMapping, toneMappingExposure });
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(scene, camera);
    renderer.autoClear = auto;
    scene.background = background;
  }

  function setLook(next) {
    if (!current || current.mode === 'desk') return;
    current.W.setLook(next);
    surround(current.W);
    current.W.paint(sel, hoverSel);
    notify('look');
  }
  function goto(key) {
    if (!current || current.mode === 'desk') return;
    const spot = current.config.spots[key];
    if (!spot) return;
    const spotYaw = current.W.place(spot);
    face(spotYaw);
    if (renderer.xr.isPresenting) applyOffset(); else applyPreview();
    blink();
    notify('moved');
  }

  /** What the stage presses in a district: 'go' takes you to a place and opens it, the rest is the story's (district-story.js act). */
  function storyAct(name, arg) {
    const W = current?.W;
    if (!W?.story) return;
    if (name === 'go') { goto(`stop-${arg}`); select({ stop: arg }); return; }
    W.story.act[name]?.(arg);
    W.paint(sel, hoverSel); // a stop that is finished gets its tick
    notify('story');
  }

  /** The places the panel offers: the lesson's own labels, a station's name, or (a lesson with just one place) the way back to its start. */
  function spotsOf(s) {
    const list = Object.entries(s.config.spots)
      .map(([key, v]) => ({ key, label: v.label ?? s.world.stations?.[key]?.name ?? null }))
      .filter((x) => x.label);
    return list.length ? list : [{ key: s.config.start, label: 'Back to the start' }];
  }

  function status() {
    const s = current;
    const key = s?.id ?? loading;
    const desk = s?.mode === 'desk';
    return {
      state: leaving ? 'leaving' : loading ? 'loading' : s ? 'on' : problem ? 'problem' : 'off',
      id: key ?? null,
      name: (WALKS[key] ?? DESKS[key] ?? DISTRICTS[key])?.name ?? '',
      mode: desk || (!s && DESKS[loading]) ? 'desk' : 'walk',
      desk: desk ? deskScene.status() : null,
      built: Boolean(DISTRICTS[key]), // built here, not read from the site
      district: s?.W?.story ? { ...s.W.story.status(), lights: s.W.lights } : null,
      problem,
      look: s?.W?.look ?? 'solid',
      spots: s && !desk ? spotsOf(s) : [],
      here: s && !desk ? (region() || station) : null,
      selection: text,
      xr: renderer.xr.isPresenting,
      page: s?.page ?? null,
      from: s?.from ?? null,
    };
  }

  return {
    start,
    stop,
    cancel,
    update,
    render,
    hover,
    press,
    clearHover,
    select,
    clearSelection: () => select(null),
    setLook,
    goto,
    status,
    get active() { return Boolean(current) && !leaving; },
    /** 'desk' while you sit at one, else 'walk'. */
    get mode() { return current?.mode ?? 'walk'; },
    /** What the stage presses at a desk: tool, light, undo, smooth, check, answer, next, skip, goto. */
    deskAct(name, arg) { if (current?.mode === 'desk') deskScene.act[name]?.(arg); },
    storyAct,
    get desk() { return deskScene.desk; },
    get deskSession() { return deskScene.session; },
    get loading() { return loading; },
    get id() { return current?.id ?? null; },
    get selection() { return text; },
    /** The walker's place and the way it faces: for checks. */
    get walker() { return { x: pos.x, y: pos.y, z: pos.z, yaw }; },
    get world() { return current?.W ?? null; },
    /** For checks: put the walker somewhere and show it. */
    debugPlace(x, z, newYaw = yaw) {
      if (!current) return;
      pos.set(x, current.W.floorAt(x, z, 1e4, 1e4) ?? pos.y, z);
      yaw = newYaw;
      if (renderer.xr.isPresenting) applyOffset(); else { look.yaw = yaw; applyPreview(); }
    },
    problem: () => problem,
    clearProblem() { problem = null; notify('problem'); },
    veil,
    root,
  };
}
