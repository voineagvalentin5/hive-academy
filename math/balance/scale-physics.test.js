/* node math/balance/scale-physics.test.js */
var assert = require("assert");
var P = require("./scale-physics.js");
var E = require("./engine.js");
var deg = function (r) { return r * 180 / Math.PI; };
function settle(mL, mR, theta0) {
  var s = { theta: theta0 || 0, omega: 0 }, t = 0;
  while (t < 30 && !P.settled(s, mL, mR)) { P.step(s, mL, mR, 1 / 60); t += 1 / 60; }
  return { s: s, t: t };
}

// torque: sign and size
assert.strictEqual(P.torque(0, 5, 5), 0, "equal sides: no torque when level");
assert.ok(P.torque(0, 5, 6) > 0, "a heavier right side turns the beam right-side-down (theta > 0)");
assert.ok(P.torque(0, 6, 5) < 0, "a heavier left side turns it the other way");
assert.ok(Math.abs(P.torque(0, 0, 1) - P.G * P.A) < 1e-9, "one weight of difference at the lever arm: g·A");
assert.ok(P.torque(0.2, 5, 5) < 0 && P.torque(-0.2, 5, 5) > 0, "a tilted, equal beam is pushed back to level");
assert.ok(Math.abs(P.torque(0.1, 3, 7) + P.torque(-0.1, 7, 3)) < 1e-9, "mirror symmetry");

// equilibrium angle: tan(theta*) = A·Δm / (M·H), with the end stops
assert.strictEqual(P.equilibrium(8, 8), 0, "the equation holds: the beam is exactly level");
var e1 = P.equilibrium(0, 1);
assert.ok(Math.abs(Math.tan(e1) - P.A / (P.M * P.H)) < 1e-12);
assert.ok(deg(e1) > 5 && deg(e1) < 8, "one weight of difference is easy to see");
assert.ok(Math.abs(P.torque(e1, 0, 1)) < 1e-9, "the torque is zero at the equilibrium angle");
assert.ok(P.equilibrium(0, 2) > P.equilibrium(0, 1), "more difference, more tilt");
assert.strictEqual(P.equilibrium(0, 100), P.MAX, "end stop");
assert.strictEqual(P.equilibrium(100, 0), -P.MAX, "end stop, other side");
assert.strictEqual(P.equilibrium(7, 3), -P.equilibrium(3, 7));
assert.strictEqual(Math.sign(P.equilibrium(4, 9)), Math.sign(E.tiltDegrees(5)), "tips the same way as the lesson's flat scale");

// motion: the beam swings, damps and settles at the equilibrium
var r = settle(5, 5, P.MAX);
assert.strictEqual(r.s.theta, 0, "released from the stop with equal sides, it comes back exactly level");
assert.ok(r.t > 0.5 && r.t < 8, "it takes a visible but short time to settle (" + r.t.toFixed(2) + " s)");
r = settle(3, 4);
assert.strictEqual(r.s.theta, P.equilibrium(3, 4), "settles at the torque balance angle");
var s = { theta: 0, omega: 0 }, maxT = 0;
for (var i = 0; i < 600; i++) { P.step(s, 0, 2, 1 / 60); maxT = Math.max(maxT, s.theta); assert.ok(s.theta <= P.MAX + 1e-12 && s.theta >= -P.MAX - 1e-12, "never passes the stops"); }
assert.ok(maxT > P.equilibrium(0, 2), "an under-damped swing overshoots a little before settling");
r = settle(0, 50);
assert.strictEqual(r.s.theta, P.MAX, "a big difference rests on the stop");

// every lesson round is level with its secret number, and tips with a wrong one
E.ROUNDS.filter(function (rd) { return rd.state; }).forEach(function (rd) {
  var st = rd.state, mL = P.sideMass(st.L, st.xv), mR = P.sideMass(st.R, st.xv);
  assert.strictEqual(mL, E.weight(st, "L"), rd.id + ": masses match the lesson's weights");
  assert.strictEqual(P.equilibrium(mL, mR), 0, rd.id + ": level when the equation holds");
  if (st.L.x !== st.R.x) {
    var wrong = st.xv + 1, wL = P.sideMass(st.L, wrong), wR = P.sideMass(st.R, wrong);
    assert.strictEqual(Math.sign(P.equilibrium(wL, wR)), Math.sign(E.diff(st, wrong)), rd.id + ": a wrong number tips it the right way");
  }
});

// falling blocks come to rest on the pan
var b = { y: 1.2, vy: 0 }, n = 0;
while (!P.dropStep(b, 1 / 60) && n++ < 600) {}
assert.ok(b.rest && b.y === 0 && n < 240, "a dropped block lands, bounces and rests");

// pan layout: everything fits on the pan, nothing overlaps on the same layer
[[0, 0], [0, 12], [1, 5], [3, 2], [5, 20], [0, 20], [12, 0]].forEach(function (c) {
  var L = P.layoutPan(c[0], c[1]);
  assert.strictEqual(L.length, c[0] + c[1]);
  L.forEach(function (it, i) {
    var size = it.kind === "bag" ? P.BAG : P.UNIT;
    assert.ok(Math.hypot(it.p[0], it.p[2]) + size * 0.5 <= P.PAN_R + 1e-6, "inside the pan");
    L.forEach(function (o, j) {
      if (j <= i || o.kind !== it.kind || Math.abs(o.p[1] - it.p[1]) > 1e-9) return;
      assert.ok(Math.hypot(o.p[0] - it.p[0], o.p[2] - it.p[2]) >= size * 0.999, "no overlap");
    });
    if (it.kind === "unit" && it.p[1] === 0) L.forEach(function (o) {
      if (o.kind === "bag" && o.p[1] === 0) assert.ok(Math.hypot(o.p[0] - it.p[0], o.p[2] - it.p[2]) >= (P.BAG + P.UNIT) * 0.5, "a weight on the floor does not sit inside a bag");
    });
  });
});

console.log("balance scale-physics.test.js ok");
