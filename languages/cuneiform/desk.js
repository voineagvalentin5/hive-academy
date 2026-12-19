// The scribe's desk: a table, a clay tablet tilted toward you, a lamp that you move, and a stylus that follows where you aim.
//
// This is the whole scene and its rules, with no page, no renderer and no VR session, so the lab page and the Hive Academy HUD's desk scene
// (a headset session that never leaves the HUD) can both build on it. A host does four things:
//
//   scene.add(desk.group)                  everything it draws, with its lights; the origin is the middle of the table's top, x to the
//                                          right, y up, and you sit on the +z side looking toward -z
//   desk.aim(origin, direction)            every frame a pointer is over the scene: a ray in the host's world space. Shows where a press
//                                          would land; returns { x, y, distance } in clay units, or null when the ray misses the face
//   desk.press()                           the pointer was pressed: a wedge of the chosen tool goes into the clay there; returns it
//   desk.update(dt)                        every frame
//
// plus the tool (setTool), the lamp (setLamp, nudgeLamp, carryLamp), what is in the clay (wedges, undo, smooth, setModel) and a sentence
// about it for those who cannot see it (describe). What counts as right is engine.js's job, not this file's.
//
// Three.js is the copy the page's import map names; r160 (the site) and r187 (the HUD) both work.
import * as THREE from 'three';
import { FACE, SHAPES, KINDS, extentOf } from './engine.js';
import { createTablet, THICK, UNIT, PRESS_MARGIN } from './tablet.js';

const TILT = THREE.MathUtils.degToRad(20); // the tablet leans toward you, as it would in the hand
const SNAP = 0.125; // a wedge lands on a grid of an eighth of a unit: tidy rows, however the hand shakes
const MAX_WEDGES = 80;
const HOVER = 0.016; // how high the stylus hovers above the clay while you aim
// Where the lamp starts: upper left of the tablet and low, the way tablets are conventionally lit for reading and drawing.
export const LAMP_DEFAULT = { azimuth: -135, elevation: 30, distance: 0.5 }; // degrees round the face (0 your side, 90 right, 180 far side), degrees above it, metres
export const LAMP_LIMITS = { elevation: [4, 88], distance: [0.22, 0.7] };
export const ROOM = 0x0d0906; // the colour of the room beyond the desk: a host paints it behind the desk

const deg = THREE.MathUtils.degToRad;
const snap = (v) => Math.round(v / SNAP) * SNAP;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function ghostGeometry(kind) {
  // the wedge as seen from above, in the tablet's own space (y up the face), with the head at the origin
  const s = SHAPES[kind];
  const dx = s.dir[0];
  const dy = -s.dir[1];
  const px = -dy;
  const py = dx;
  const hw = s.width / 2;
  const pts = [[px * hw, py * hw], [dx * s.len, dy * s.len], [-px * hw, -py * hw], [-dx * 0.1, -dy * 0.1]].map(([x, y]) => new THREE.Vector2(x * UNIT, y * UNIT));
  return new THREE.ShapeGeometry(new THREE.Shape(pts));
}

/**
 * @param {object} [o]
 * @param {() => boolean} [o.reduced]   true when the person asked for less motion: nothing eases, it all just happens
 * @param {number} [o.pixels]           the clay's pixels to the unit
 */
export function createDesk({ reduced = () => false, pixels = 64 } = {}) {
  const group = new THREE.Group();
  group.name = 'cuneiform-desk';

  // --- the table and the tablet -------------------------------------------------------------------------------------------------
  const wood = new THREE.MeshStandardMaterial({ color: 0x3b2819, roughness: 0.82, metalness: 0 });
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.75), wood);
  table.position.set(0, -0.025, 0);
  table.name = 'table';
  group.add(table);

  const tablet = createTablet({ pixels });
  const H = tablet.height;
  tablet.group.rotation.x = -Math.PI / 2 + TILT;
  const front = 0.15; // where the lower edge of the tablet rests, from the middle of the table
  tablet.group.position.set(0, (H / 2) * Math.sin(TILT) + (THICK / 2 + 0.006) * Math.cos(TILT), front - (H / 2) * Math.cos(TILT));
  tablet.group.updateMatrix();
  group.add(tablet.group);
  const prop = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.09), wood); // holds up the back of the tablet
  prop.position.set(0, 0.025, -0.1);
  group.add(prop);

  // --- the lamp -------------------------------------------------------------------------------------------------------------------
  const lamp = new THREE.Group();
  lamp.name = 'lamp';
  const brass = new THREE.MeshStandardMaterial({ color: 0xc89b4a, metalness: 0.85, roughness: 0.35 });
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.022, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), brass);
  bowl.scale.set(1.25, 0.7, 1);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffe3ac, toneMapped: false }));
  flame.scale.set(1, 1.7, 1);
  flame.position.set(0, 0.012, 0);
  const light = new THREE.PointLight(0xffc27a, 1.7, 0, 2);
  light.position.copy(flame.position);
  lamp.add(bowl, flame, light);
  group.add(lamp);
  const fill = new THREE.HemisphereLight(0x6a5240, 0x120c08, 0.75);
  group.add(fill);

  // --- the ghost wedge and the stylus ----------------------------------------------------------------------------------------------
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0xf2a900, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const ghosts = Object.fromEntries(KINDS.map((k) => [k, ghostGeometry(k)]));
  const ghost = new THREE.Mesh(ghosts.vertical, ghostMat);
  ghost.visible = false;
  ghost.renderOrder = 10;
  tablet.group.add(ghost);
  const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0064, 0.12, 3), new THREE.MeshStandardMaterial({ color: 0xb59a5c, roughness: 0.85, metalness: 0 }));
  reed.visible = false;
  tablet.group.add(reed);
  const LEAN = new THREE.Vector3(Math.sin(deg(52)), -Math.sin(deg(10)), Math.cos(deg(52))).normalize(); // a right hand holds it leaning right and toward you
  reed.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), LEAN);

  // --- state ------------------------------------------------------------------------------------------------------------------------
  let tool = 'vertical';
  let aimed = null; // { x, y } where a press would land, in clay units
  let model = []; // wedges already in the clay that are not the student's: the teacher's row, a number to read
  const student = []; // what the student has pressed
  let dip = 0; // the stylus going in: 1 at the press, back to 0
  const lampNow = { ...LAMP_DEFAULT };
  const lampWant = { ...LAMP_DEFAULT };
  const _v = new THREE.Vector3();
  const _m = new THREE.Matrix4();

  function placeLamp() {
    const a = deg(lampNow.azimuth);
    const e = deg(lampNow.elevation);
    // round the face: 0 degrees is on your side, positive is toward your right; elevation is above the face
    _v.set(lampNow.distance * Math.cos(e) * Math.sin(a), -lampNow.distance * Math.cos(e) * Math.cos(a), lampNow.distance * Math.sin(e));
    _v.applyMatrix4(tablet.group.matrix);
    lamp.position.copy(_v);
    light.intensity = 1.7 * (lampNow.distance / 0.5) ** 1.5; // closer is brighter, but not by the whole inverse square: a lamp in the hand must not blind
  }
  placeLamp();

  function redraw() {
    tablet.clay.rebuild([...model, ...student]);
  }

  function setTool(kind) {
    if (!SHAPES[kind]) return;
    tool = kind;
    ghost.geometry = ghosts[kind];
    if (aimed) aimed = null;
    ghost.visible = reed.visible = false;
  }
  setTool('vertical');

  function keepOnFace(x, y) {
    const e = extentOf({ kind: tool, x, y });
    if (e.x0 < PRESS_MARGIN) x += PRESS_MARGIN - e.x0;
    if (e.x1 > FACE.w - PRESS_MARGIN) x -= e.x1 - (FACE.w - PRESS_MARGIN);
    if (e.y0 < PRESS_MARGIN) y += PRESS_MARGIN - e.y0;
    if (e.y1 > FACE.h - PRESS_MARGIN) y -= e.y1 - (FACE.h - PRESS_MARGIN);
    return { x, y };
  }

  function aim(origin, direction) {
    group.updateWorldMatrix(true, true);
    const hit = tablet.pick(origin, direction, 0.7);
    if (!hit) { aimed = null; ghost.visible = reed.visible = false; return null; }
    aimed = keepOnFace(snap(hit.x), snap(hit.y));
    tablet.surfacePoint(aimed.x, aimed.y, 0.0014, ghost.position);
    ghost.visible = true;
    reed.visible = true;
    return { x: aimed.x, y: aimed.y, distance: hit.distance };
  }
  function clearAim() { aimed = null; ghost.visible = reed.visible = false; }

  /** Press the chosen wedge in where the pointer is. Returns the wedge, or null (nothing aimed at, or the tablet is full). */
  function press() {
    if (!aimed || student.length >= MAX_WEDGES) return null;
    const w = { kind: tool, x: aimed.x, y: aimed.y };
    student.push(w);
    tablet.clay.stamp(w);
    dip = 1;
    if (reduced()) dip = 0;
    return w;
  }
  function undo() {
    if (!student.length) return null;
    const w = student.pop();
    redraw();
    return w;
  }
  function smooth() {
    student.length = 0;
    redraw();
  }
  /** Wedges that are already in the clay: `list` is [{ kind, x, y }], `depth` scales how deep (a hidden number is shallow). */
  function setModel(list, depth = 1) {
    model = (list || []).map((w) => ({ kind: w.kind, x: w.x, y: w.y, depth }));
    redraw();
  }

  // --- the lamp ---------------------------------------------------------------------------------------------------------------------
  const limit = (s) => {
    s.azimuth = ((s.azimuth + 540) % 360) - 180;
    s.elevation = clamp(s.elevation, ...LAMP_LIMITS.elevation);
    s.distance = clamp(s.distance, ...LAMP_LIMITS.distance);
  };
  function setLamp(next, { now = false } = {}) {
    Object.assign(lampWant, next);
    limit(lampWant);
    if (now || reduced()) { Object.assign(lampNow, lampWant); placeLamp(); }
  }
  const nudgeLamp = (dAz = 0, dEl = 0, dDist = 0) => setLamp({ azimuth: lampWant.azimuth + dAz, elevation: lampWant.elevation + dEl, distance: lampWant.distance + dDist });
  /** A hand carries the lamp: `world` is where the hand is, in the host's world space. The lamp goes to it at once. */
  function carryLamp(world) {
    group.updateWorldMatrix(true, true);
    _v.copy(world);
    group.worldToLocal(_v);
    _m.copy(tablet.group.matrix).invert();
    _v.applyMatrix4(_m);
    const d = Math.max(1e-4, _v.length());
    setLamp({ azimuth: THREE.MathUtils.radToDeg(Math.atan2(_v.x, -_v.y)), elevation: THREE.MathUtils.radToDeg(Math.asin(clamp(_v.z / d, -1, 1))), distance: d }, { now: true });
  }

  // --- each frame ---------------------------------------------------------------------------------------------------------------------
  function update(dt) {
    if (!reduced()) {
      const k = 1 - Math.exp(-dt * 9);
      let moved = false;
      let da = lampWant.azimuth - lampNow.azimuth;
      if (da > 180) da -= 360; else if (da < -180) da += 360;
      for (const [key, d] of [['azimuth', da], ['elevation', lampWant.elevation - lampNow.elevation], ['distance', lampWant.distance - lampNow.distance]]) {
        if (Math.abs(d) > 1e-3) { lampNow[key] += d * k; moved = true; } else if (d !== 0) lampNow[key] = lampWant[key];
      }
      if (moved) { limit(lampNow); placeLamp(); }
      dip = Math.max(0, dip - dt / 0.22);
    }
    if (reed.visible && aimed) {
      // the stylus hovers over the aim and dips into the clay when you press: down and up again over the dip's 0.22 s
      const lift = HOVER - (dip > 0 ? (HOVER + 0.004) * Math.sin(Math.PI * (1 - dip)) : 0);
      reed.position.copy(tablet.surfacePoint(aimed.x, aimed.y, lift, _v)).addScaledVector(LEAN, 0.06);
    }
    tablet.update();
  }

  /** Where the lamp is, for hosts that let a person grab it: world position and a radius for a generous grab. */
  function lampSphere(out = new THREE.Vector3()) {
    group.updateWorldMatrix(true, true);
    return { centre: lamp.getWorldPosition(out), radius: 0.07 };
  }

  /** A sentence about the tablet, for those who cannot see it. */
  function describe() {
    const all = student;
    if (!all.length) return 'The tablet is smooth clay: nothing has been pressed yet.';
    const n = (k) => all.filter((w) => w.kind === k).length;
    const parts = KINDS.filter((k) => n(k)).map((k) => `${n(k)} ${SHAPES[k].label.toLowerCase()}${n(k) > 1 ? 's' : ''}`);
    return `The tablet has ${all.length} wedge${all.length > 1 ? 's' : ''} pressed in: ${parts.join(', ')}.`;
  }

  function dispose() {
    tablet.dispose();
    for (const g of Object.values(ghosts)) g.dispose();
    ghostMat.dispose();
    reed.geometry.dispose(); reed.material.dispose();
    table.geometry.dispose(); prop.geometry.dispose(); wood.dispose();
    bowl.geometry.dispose(); flame.geometry.dispose(); flame.material.dispose(); brass.dispose();
  }

  return {
    group, tablet, light, lamp,
    aim, clearAim, press, undo, smooth, setModel, setTool, setLamp, nudgeLamp, carryLamp, lampSphere, update, describe, dispose,
    get wedges() { return student.map((w) => ({ ...w })); },
    get model() { return model.map((w) => ({ ...w })); },
    get tool() { return tool; },
    get aimed() { return aimed ? { ...aimed } : null; },
    /** Where the lamp is now (it eases toward where it was sent), and where it was sent: { azimuth, elevation, distance }. */
    get lampState() { return { ...lampNow }; },
    get lampTarget() { return { ...lampWant }; },
    /**
     * Cameras a screen host can use, in the desk's own space (where to stand, what to look at, how wide). `close` fills the view with the
     * tablet (the lab's page); `wide` stands back and looks level, so the HUD's stage panel fits above the tablet (the HUD's preview).
     */
    views: {
      close: { eye: [0, 0.4, 0.55], target: [-0.05, 0.08, -0.02], fov: 44 },
      wide: { eye: [0, 0.45, 0.75], target: [0, 0.07, 0.02], fov: 64, pitch: -15 },
    },
  };
}
