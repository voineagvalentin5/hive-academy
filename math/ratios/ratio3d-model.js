/* Ratios lab · 3D model. Where the batch trays, the ingredients and the two measuring columns go, and how things move.
   No DOM, no network. Used by recipe3d.js and by node tests (ratio3d-model.test.js).
   The idea it shows: a recipe grows one whole batch at a time, so BOTH amounts climb together in fixed steps,
   and the two measuring columns always stand in the same ratio as one batch. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.HiveRatio3D = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var COUNTER = { x0: -2.95, x1: 0.85, z0: -1.0, z1: 1.0 };  // where trays may sit (the columns stand to the right)
  var MAX_TRAYS = 16;
  var GROW = 2.0;              // biggest a single row of trays grows          // drawn trays; more batches still count, and a tag says how many
  var TOWER_H = 1.5;           // the height the goal amount reaches on a column (the column itself is taller)
  var TOWER_MAX = 2.0;
  var BUCKET_H = 1.0;

  /* a damped spring toward a target: { x, v } */
  function spring(s, target, dt, k, zeta) {
    k = k || 60; zeta = zeta == null ? 0.75 : zeta;
    var c = 2 * zeta * Math.sqrt(k), n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (var i = 0; i < n; i++) { s.v += (k * (target - s.x) - c * s.v) * h; s.x += s.v * h; }
    if (Math.abs(target - s.x) < 1e-3 && Math.abs(s.v) < 1e-3) { s.x = target; s.v = 0; }
    return s;
  }
  function springSettled(s, target) { return s.x === target && s.v === 0; }

  /* tokens on one tray: a row of "a" items at the back, "b" items in front, wrapping into more rows */
  function trayCols(unit) { return Math.max(2, Math.min(4, Math.max(unit.a, unit.b))); }
  function traySize(unit) {
    var cols = trayCols(unit), rowsA = Math.ceil(unit.a / cols), rowsB = Math.ceil(unit.b / cols), cell = 0.28;
    return { w: cols * cell + 0.12, d: (rowsA + rowsB) * cell + 0.16, cell: cell, cols: cols, rowsA: rowsA, rowsB: rowsB };
  }
  function tokenSlots(unit) { // local x, z for each token on a tray
    var t = traySize(unit), out = { a: [], b: [] }, i;
    var z = -t.d / 2 + 0.08 + t.cell / 2;
    for (i = 0; i < unit.a; i++) out.a.push([(-(t.cols - 1) / 2 + (i % t.cols)) * t.cell, z + Math.floor(i / t.cols) * t.cell]);
    z += t.rowsA * t.cell;
    for (i = 0; i < unit.b; i++) out.b.push([(-(t.cols - 1) / 2 + (i % t.cols)) * t.cell, z + Math.floor(i / t.cols) * t.cell]);
    return out;
  }
  /* trays fill the counter left to right, then a second and third row further back, like the columns of a ratio table */
  function trayLayout(count, unit) {
    var t = traySize(unit), gap = 0.1, n = Math.min(count, MAX_TRAYS);
    var span = COUNTER.x1 - COUNTER.x0, perRow = Math.max(1, Math.floor((span + gap) / (t.w + gap)));
    var rows = Math.ceil(n / perRow), scale = 1;
    var maxDepth = COUNTER.z1 - COUNTER.z0;
    /* one row of a few trays grows to fill the counter, so a batch or two is easy to read */
    if (rows === 1) {
      var wide = n * t.w + (n - 1) * gap;
      scale = Math.max(1, Math.min(GROW, span / wide, maxDepth / t.d));
    }
    var depth = (rows * t.d + (rows - 1) * gap) * scale;
    if (depth > maxDepth) scale = maxDepth / depth;
    var out = [];
    for (var i = 0; i < n; i++) {
      var r = Math.floor(i / perRow), c = i % perRow;
      var inRow = Math.min(perRow, n - r * perRow);
      var rowW = (inRow * t.w + (inRow - 1) * gap) * scale;
      var x = COUNTER.x0 + (span - rowW) / 2 + (t.w / 2 + c * (t.w + gap)) * scale;
      var z = (COUNTER.z1 - t.d / 2 * scale) - r * (t.d + gap) * scale;
      out.push({ x: x, z: z, w: t.w, d: t.d, scale: scale });
    }
    return out;
  }
  /* the two measuring columns share one scale for the round, chosen so the goal amounts sit at TOWER_H */
  function unitHeight(r, solveFn) {
    var goal = r.ask === "a" ? { a: solveFn(r), b: r.given } : { a: r.given, b: solveFn(r) };
    return TOWER_H / Math.max(goal.a, goal.b);
  }
  function towerHeight(total, hUnit) { return Math.min(TOWER_MAX, total * hUnit); }

  /* paint */
  function bucketLevel(scoops, max) { return max > 0 ? Math.max(0, Math.min(1, scoops / max)) * BUCKET_H : 0; }
  function arc(from, to, u, lift) { // a thrown scoop: straight across, with a parabola on top
    lift = lift == null ? 0.6 : lift;
    var p = [0, 1, 2].map(function (i) { return from[i] + (to[i] - from[i]) * u; });
    p[1] += 4 * lift * u * (1 - u);
    return p;
  }
  function lerpColor(c, target, k) { return [0, 1, 2].map(function (i) { var v = c[i] + (target[i] - c[i]) * k; return Math.abs(v - target[i]) < 0.5 ? target[i] : v; }); }
  /* a mix laid out as columns of scoops: one column per copy of the simplest ratio when it is the same green */
  function scoopColumns(blue, yellow, simplestFn) {
    var s = simplestFn(blue, yellow);
    if (blue + yellow === 0) return [];
    var copies = blue === 0 || yellow === 0 ? 1 : blue / s[0];
    var cols = [];
    if (Number.isInteger(copies) && copies > 1 && copies <= 10) {
      for (var i = 0; i < copies; i++) cols.push({ blue: s[0], yellow: s[1] });
    } else cols.push({ blue: blue, yellow: yellow });
    return cols;
  }

  return {
    COUNTER: COUNTER, MAX_TRAYS: MAX_TRAYS, TOWER_H: TOWER_H, TOWER_MAX: TOWER_MAX, BUCKET_H: BUCKET_H,
    spring: spring, springSettled: springSettled, traySize: traySize, tokenSlots: tokenSlots, trayLayout: trayLayout,
    unitHeight: unitHeight, towerHeight: towerHeight, bucketLevel: bucketLevel, arc: arc, lerpColor: lerpColor, scoopColumns: scoopColumns
  };
});
