/* Balance lab · 3D scale physics. A small, self-written rigid-beam model: no DOM, no network, no physics library.
   Used by scale3d.js (the 3D scale) and by node tests (scale-physics.test.js).

   The beam is a rigid lever on a knife-edge fulcrum. Each pan hangs from a beam end, a lever arm A from the pivot,
   so its weight always acts straight down at a horizontal distance A·cos(theta). The beam's own centre of mass sits
   a little BELOW the pivot (H), which gives the restoring torque that makes a real balance settle at an angle
   instead of crashing to one side:

       torque(theta) = g·A·cos(theta)·(mR − mL)  −  g·M·H·sin(theta)        (theta > 0: the RIGHT side goes down)

   The beam stops in equilibrium where the torque is zero:  tan(theta*) = A·(mR − mL) / (M·H),
   so equal sides (the equation holds) give theta* = 0 exactly, and the heavier side goes down.
   Mechanical end stops limit the swing to ±MAX_DEG, like the stops on a real classroom balance.
   Motion: I·theta'' = torque − C·theta' with C = 2·ZETA·sqrt(g·M·H·I), integrated with small semi-implicit Euler sub-steps. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.HiveScalePhysics = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var G = 9.81;          // m/s²
  var A = 1.5;           // lever arm: pivot to each pan hook (scene units ≈ m)
  var M = 6.6;           // beam + hangers, in "weights"
  var H = 2.0;           // beam centre of mass below the pivot: M·H = 13.2, so 1 weight of difference ≈ 6.5°
  var PAN = 1.0;         // each empty pan, in "weights" (they cancel out)
  var I0 = 6.0;          // beam's own moment of inertia about the pivot
  var ZETA = 0.4;        // damping ratio (air + knife-edge friction): a visible swing and a small overshoot, settled in a few seconds
  var MAX_DEG = 18;      // end stops
  var MAX = MAX_DEG * Math.PI / 180;
  var STOP_BOUNCE = 0.25;

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  /* Mass on each pan, in weights: bags × the number in each bag + single weights. xv is the bag's (secret) number. */
  function sideMass(p, xv) { return (p.x || 0) * (xv || 0) + (p.c || 0); }

  function torque(theta, mL, mR) {
    return G * A * Math.cos(theta) * (mR - mL) - G * M * H * Math.sin(theta);
  }
  function inertia(mL, mR) { return I0 + (mL + mR + 2 * PAN) * A * A; }
  function damping(mL, mR) { return 2 * ZETA * Math.sqrt(G * M * H * inertia(mL, mR)); }

  /* The angle the beam settles at (radians), including the end stops. */
  function equilibrium(mL, mR) {
    var d = mR - mL;
    if (d === 0) return 0;
    return clamp(Math.atan(A * d / (M * H)), -MAX, MAX);
  }

  /* Advance { theta, omega } by dt seconds. Returns the same object. */
  function step(s, mL, mR, dt) {
    var n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n, I = inertia(mL, mR), C = damping(mL, mR), i, a;
    for (i = 0; i < n; i++) {
      a = (torque(s.theta, mL, mR) - C * s.omega) / I;
      s.omega += a * h;
      s.theta += s.omega * h;
      if (s.theta > MAX) { s.theta = MAX; if (s.omega > 0) s.omega = -s.omega * STOP_BOUNCE; }
      else if (s.theta < -MAX) { s.theta = -MAX; if (s.omega < 0) s.omega = -s.omega * STOP_BOUNCE; }
    }
    // a settled beam rests exactly at its equilibrium (so a level scale reads exactly 0°)
    var eq = equilibrium(mL, mR);
    if (Math.abs(s.omega) < 2e-3 && Math.abs(s.theta - eq) < 2e-3) { s.theta = eq; s.omega = 0; }
    return s;
  }
  function settled(s, mL, mR) { return s.omega === 0 && s.theta === equilibrium(mL, mR); }

  /* Falling blocks: a block dropped onto a pan falls under gravity and bounces a little before it rests. */
  var DROP_G = 9.81, BOUNCE = 0.28;
  function dropStep(b, dt) { // b: { y (height above its resting place), vy }; returns true when at rest
    if (b.rest) return true;
    b.vy -= DROP_G * dt;
    b.y += b.vy * dt;
    if (b.y <= 0) {
      b.y = 0;
      if (Math.abs(b.vy) < 0.6) { b.vy = 0; b.rest = true; }
      else b.vy = -b.vy * BOUNCE;
    }
    return !!b.rest;
  }

  /* Where items sit on a round pan (local x, z and stack height y). Bags (big blocks) first, then unit weights.
     Rings fill outward; when a layer is full the next layer stacks on top. */
  var PAN_R = 0.62, BAG = 0.26, UNIT = 0.15;
  function layoutPan(nBags, nUnits) {
    var out = [], i;
    function ring(count, size, y0) {
      var pos = [], placed = 0, r = 0, k;
      while (placed < count) {
        if (r === 0) { pos.push([0, 0]); placed++; r = size * 1.12; continue; }
        if (r > PAN_R - size * 0.5 + 1e-9) break;
        var cap = Math.max(1, Math.floor((2 * Math.PI * r) / (size * 1.12)));
        for (k = 0; k < cap && placed < count; k++) { var a = (k / cap) * Math.PI * 2 + r; pos.push([r * Math.cos(a), r * Math.sin(a)]); placed++; }
        r += size * 1.12;
      }
      return pos.map(function (p) { return [p[0], y0, p[1]]; });
    }
    function layers(count, size, y0) {
      var res = [], y = y0, left = count;
      var per = ring(999, size, 0).length;
      while (left > 0) { var n = Math.min(per, left); res = res.concat(ring(n, size, y)); left -= n; y += size; }
      return { pos: res, top: res.length ? y : y0 };
    }
    var b = layers(nBags, BAG, 0);
    for (i = 0; i < b.pos.length; i++) out.push({ kind: "bag", p: b.pos[i] });
    // unit weights take the free floor spots around the bags first, then stack on top of the bags' layer
    var floorBags = b.pos.filter(function (q) { return q[1] === 0; });
    var free = ring(999, UNIT, 0).filter(function (q) {
      return floorBags.every(function (bq) { return Math.hypot(q[0] - bq[0], q[2] - bq[2]) >= (BAG + UNIT) * 0.5 + 0.01; });
    });
    var nFloor = Math.min(nUnits, free.length);
    for (i = 0; i < nFloor; i++) out.push({ kind: "unit", p: free[i] });
    var u = layers(nUnits - nFloor, UNIT, nBags > 0 ? b.top : UNIT);
    for (i = 0; i < u.pos.length; i++) out.push({ kind: "unit", p: u.pos[i] });
    return out;
  }

  return {
    G: G, A: A, M: M, H: H, MAX_DEG: MAX_DEG, MAX: MAX, PAN_R: PAN_R, BAG: BAG, UNIT: UNIT,
    sideMass: sideMass, torque: torque, inertia: inertia, damping: damping, equilibrium: equilibrium, step: step, settled: settled,
    dropStep: dropStep, layoutPan: layoutPan
  };
});
