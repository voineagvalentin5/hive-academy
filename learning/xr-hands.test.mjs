// node learning/xr-hands.test.mjs : the manipulation math behind XR hands (grab offset, one- and two-hand world moves,
// snap turn, push / pull, the glide home). Uses the vendored Three.js r160; no browser, no network.
import assert from 'node:assert/strict';
import * as T from '../science/matter/optics/vendor/three-0.160.0/three.module.min.js';
import { yawOf, oneHandDolly, twoHandDolly, turnDolly, shiftDolly, grabOffset, heldLocal, homeStep } from './xr-hands.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const near = (a, b, e = 1e-6, msg) => assert.ok(Math.abs(a - b) <= e, (msg || '') + ' ' + a + ' vs ' + b);
const nearV = (a, b, e = 1e-6, msg) => { near(a.x, b.x, e, msg); near(a.y, b.y, e, msg); near(a.z, b.z, e, msg); };
const at = (M, p) => p.clone().applyMatrix4(M);
const yawQ = (a) => new T.Quaternion().setFromAxisAngle(V(0, 1, 0), a);
const scaleOf = (M) => new T.Vector3().setFromMatrixScale(M).x;
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

// heading of a rotation about +Y
for (const a of [0, 0.3, -1.2, 2.5]) near(yawOf(T, yawQ(a)), a, 1e-9, 'yaw');

// one hand: the world point under the hand at the grab stays under the hand, for any start dolly and any hand move
for (let n = 0; n < 50; n++) {
  const D0 = new T.Matrix4().compose(V(rnd() * 4 - 2, rnd(), rnd() * 4 - 2), yawQ(rnd() * 6), V(1, 1, 1).multiplyScalar(0.5 + rnd()));
  const h0 = V(rnd() - 0.5, 1 + rnd() * 0.5, -rnd()), h1 = V(rnd() - 0.5, 1 + rnd() * 0.5, -rnd());
  const y0 = rnd() * 2 - 1, y1 = rnd() * 2 - 1;
  const D = oneHandDolly(T, D0, h0, y0, h1, y1);
  nearV(at(D, h1), at(D0, h0), 1e-9, 'one hand keeps the grabbed point');
  near(scaleOf(D), scaleOf(D0), 1e-9, 'one hand keeps the size');
  // twisting the hand by +t turns the world by +t around the hand (the world follows the hand)
  const p0 = h0.clone().add(V(0.3, 0, 0));                        // a world point next to the hand at the grab
  const Dt = oneHandDolly(T, D0, h0, 0, h0, 0.5);
  const seen = at(new T.Matrix4().copy(Dt).invert(), at(D0, p0));   // where that point now sits in hand space
  near(Math.atan2(-(seen.z - h0.z), seen.x - h0.x), 0.5, 1e-9, 'twist turns the world with the hand');
}
// no movement: no change
{ const D0 = new T.Matrix4().makeTranslation(1, 2, 3); const D = oneHandDolly(T, D0, V(0, 1, 0), 0.2, V(0, 1, 0), 0.2); assert.ok(D.equals(D0) || D.elements.every((v, i) => Math.abs(v - D0.elements[i]) < 1e-12)); }

// two hands: both grabbed points stay under the hands when the hands move apart / turn in a level plane
for (let n = 0; n < 50; n++) {
  const D0 = new T.Matrix4().compose(V(rnd(), 0, rnd()), yawQ(rnd() * 6), V(1, 1, 1));
  const y = 1.1, a0 = V(-0.2, y, -0.4), b0 = V(0.2, y, -0.4);
  const turn = rnd() * 2 - 1, spread = 0.6 + rnd() * 0.8, mid = V(rnd() * 0.4 - 0.2, y, -0.3 - rnd() * 0.3);
  const half = V(Math.cos(turn), 0, -Math.sin(turn)).multiplyScalar(0.2 * spread);
  const a1 = mid.clone().sub(half), b1 = mid.clone().add(half);
  const D = twoHandDolly(T, D0, a0, b0, a1, b1);
  nearV(at(D, a1), at(D0, a0), 1e-9, 'left hand keeps its point');
  nearV(at(D, b1), at(D0, b0), 1e-9, 'right hand keeps its point');
  near(scaleOf(D), 1 / spread, 1e-9, 'spreading the hands makes the world bigger (the dolly smaller)');
}
// the size stays within limits
{ const D = twoHandDolly(T, new T.Matrix4(), V(-0.01, 1, 0), V(0.01, 1, 0), V(-2, 1, 0), V(2, 1, 0)); near(scaleOf(D), 0.125, 1e-9, 'max world size'); }
{ const D = twoHandDolly(T, new T.Matrix4(), V(-1, 1, 0), V(1, 1, 0), V(-0.001, 1, 0), V(0.001, 1, 0)); near(scaleOf(D), 10, 1e-9, 'min world size'); }
// hands stacked vertically: no turn from a meaningless heading
{ const D = twoHandDolly(T, new T.Matrix4(), V(0, 1, 0), V(0, 1.4, 0), V(0, 1, 0), V(0, 1.4, 0)); assert.ok(new T.Matrix4().equals(D) || D.elements.every((v, i) => Math.abs(v - new T.Matrix4().elements[i]) < 1e-12)); }

// snap turn keeps the head in place and turns by the step
{ const head = V(0.3, 1.6, -0.2); const D0 = new T.Matrix4().makeTranslation(1, 0, 2);
  const D = turnDolly(T, D0, head, -Math.PI / 6);
  near(at(D, V(head.x, 0, head.z)).distanceTo(at(D0, V(head.x, 0, head.z))), 0, 1e-9, 'head stays put');
  const q = new T.Quaternion(); D.decompose(V(0, 0, 0), q, V(0, 0, 0)); near(yawOf(T, q), -Math.PI / 6, 1e-9, 'turned by the step'); }
// push / pull moves the viewer by the vector in dolly space
{ const D0 = new T.Matrix4().compose(V(0, 0, 0), yawQ(Math.PI / 2), V(2, 2, 2)); const D = shiftDolly(T, D0, V(0, 0, 1));
  nearV(at(D, V(0, 0, 0)), V(2, 0, 0), 1e-9, 'shift follows the dolly turn and size'); }

// holding an object: it keeps its pose relative to the hand, in its parent's space
{ const parent = new T.Matrix4().compose(V(0, 0.7, -1), yawQ(0.4), V(0.3, 0.3, 0.3));
  const objLocal = new T.Matrix4().compose(V(1, 0.2, 0), yawQ(0.1), V(1, 1, 1));
  const objWorld = new T.Matrix4().multiplyMatrices(parent, objLocal);
  const hand0 = new T.Matrix4().compose(V(0.1, 1.1, -0.5), yawQ(-0.2), V(1, 1, 1));
  const off = grabOffset(T, hand0, objWorld);
  let L = heldLocal(T, hand0, off, parent);                         // not moved: same local pose
  nearV(L.position, V(1, 0.2, 0), 1e-9, 'held object starts where it was'); near(L.scale.x, 1, 1e-9);
  const hand1 = new T.Matrix4().compose(V(0.4, 1.3, -0.6), yawQ(0.7), V(1, 1, 1));
  L = heldLocal(T, hand1, off, parent);
  const w = new T.Matrix4().multiplyMatrices(parent, new T.Matrix4().compose(L.position, L.quaternion, L.scale));
  const expect = new T.Matrix4().multiplyMatrices(hand1, off);
  w.elements.forEach((v, i) => near(v, expect.elements[i], 1e-9, 'held object follows the hand'));
  near(yawOf(T, L.quaternion), 0.1 + 0.9, 1e-9, 'turning the hand turns the object'); }

// the glide home ends exactly at home and moves only forward
{ const from = { position: V(1, 1, 1), quaternion: yawQ(1), scale: V(1, 1, 1) }, home = { position: V(0, 0, 0), quaternion: yawQ(0), scale: V(1, 1, 1) };
  let prev = Infinity;
  for (const u of [0, 0.2, 0.5, 0.8, 1, 1.4]) { const s = homeStep(T, from, home, u); const d = s.position.length(); assert.ok(d <= prev + 1e-12, 'glide moves toward home'); prev = d; }
  const end = homeStep(T, from, home, 1); nearV(end.position, home.position, 1e-12); near(yawOf(T, end.quaternion), 0, 1e-9); }

console.log('learning xr-hands.test.mjs ok');
