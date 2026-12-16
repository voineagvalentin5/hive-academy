/* node math/ratios/ratio3d-model.test.js */
var assert = require("assert");
var M = require("./ratio3d-model.js");
var E = require("./engine.js");

// springs settle exactly on their target
var s = { x: 0, v: 0 }, t = 0;
while (!M.springSettled(s, 2) && t < 10) { M.spring(s, 2, 1 / 60); t += 1 / 60; }
assert.strictEqual(s.x, 2); assert.ok(t > 0.2 && t < 3, "settles in a short, visible time");

var recipes = E.ROUNDS.filter(function (r) { return r.kind === "recipe"; });
recipes.forEach(function (r) {
  var hU = M.unitHeight(r, E.solve);
  var goalCount = r.given / r.batch[E.givenKey(r)];
  var units = [r.batch];
  if (r.needsSplit) units.push({ a: r.batch.a / 2, b: r.batch.b / 2 });
  units.forEach(function (u) {
    for (var count = 1; count <= 20; count++) {
      // the trays fit on the counter and never overlap
      var L = M.trayLayout(count, u);
      assert.strictEqual(L.length, Math.min(count, M.MAX_TRAYS));
      L.forEach(function (p, i) {
        assert.ok(p.x - p.w * p.scale / 2 >= M.COUNTER.x0 - 1e-9 && p.x + p.w * p.scale / 2 <= M.COUNTER.x1 + 1e-9, r.id + ": inside the counter (x)");
        assert.ok(p.z - p.d * p.scale / 2 >= M.COUNTER.z0 - 1e-9 && p.z + p.d * p.scale / 2 <= M.COUNTER.z1 + 1e-9, r.id + ": inside the counter (z)");
        L.forEach(function (q, j) {
          if (j <= i) return;
          var apart = Math.abs(p.x - q.x) >= (p.w * p.scale + q.w * q.scale) / 2 - 1e-9 || Math.abs(p.z - q.z) >= (p.d * p.scale + q.d * q.scale) / 2 - 1e-9;
          assert.ok(apart, r.id + ": trays do not overlap");
        });
      });
      if (L.length === 1) assert.ok(L[0].scale > 1, r.id + ": one tray grows so it is easy to read");
      // the two columns always stand in the ratio of one batch: that is the whole lesson
      var tot = E.totals(r, u, count);
      var hA = tot.a * hU, hB = tot.b * hU;
      assert.ok(Math.abs(hA * u.b - hB * u.a) < 1e-9, r.id + ": the columns keep the batch ratio");
    }
    // every token has its own spot on the tray
    var slots = M.tokenSlots(u), tsz = M.traySize(u), all = slots.a.concat(slots.b);
    assert.strictEqual(slots.a.length, u.a); assert.strictEqual(slots.b.length, u.b);
    all.forEach(function (p, i) {
      assert.ok(Math.abs(p[0]) <= tsz.w / 2 && Math.abs(p[1]) <= tsz.d / 2, "token on the tray");
      all.forEach(function (q, j) { if (j > i) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) >= tsz.cell - 1e-9, "tokens apart"); });
    });
  });
  // at the goal, the known amount's column reaches the goal mark
  var unit = r.needsSplit ? { a: r.batch.a / 2, b: r.batch.b / 2 } : r.batch;
  var cnt = r.given / unit[E.givenKey(r)];
  assert.ok(Number.isInteger(cnt), r.id + ": the goal is a whole number of (small) batches");
  var atGoal = E.totals(r, unit, cnt);
  assert.strictEqual(atGoal[r.ask], E.solve(r), r.id + ": the asked amount at the goal is the answer");
  assert.ok(Math.abs(Math.max(atGoal.a, atGoal.b) * hU - M.TOWER_H) < 1e-9, r.id + ": the taller column reaches the goal height");
  assert.ok(goalCount > 0);
});

// cutting a batch in half doubles the batches and keeps the totals
var punch = E.ROUNDS.filter(function (r) { return r.id === "fruit-punch"; })[0];
for (var c = 1; c <= 4; c++) {
  var big = E.totals(punch, punch.batch, c), small = E.totals(punch, { a: punch.batch.a / 2, b: punch.batch.b / 2 }, c * 2);
  assert.deepStrictEqual(big, small);
}

// paint: buckets fill with the scoops, arcs start and end where they should, columns show copies of the target
assert.strictEqual(M.bucketLevel(0, 12), 0);
assert.strictEqual(M.bucketLevel(12, 12), M.BUCKET_H);
assert.ok(M.bucketLevel(6, 12) < M.bucketLevel(7, 12));
assert.strictEqual(M.bucketLevel(30, 12), M.BUCKET_H, "never spills over");
var a0 = M.arc([0, 1, 0], [2, 0, 1], 0), a1 = M.arc([0, 1, 0], [2, 0, 1], 1), am = M.arc([0, 1, 0], [2, 0, 1], 0.5);
assert.deepStrictEqual(a0, [0, 1, 0]); assert.deepStrictEqual(a1, [2, 0, 1]); assert.ok(am[1] > 0.5, "the scoop flies up and over");
assert.deepStrictEqual(M.scoopColumns(2, 4, E.simplest), [{ blue: 1, yellow: 2 }, { blue: 1, yellow: 2 }], "2:4 is two copies of 1:2");
assert.deepStrictEqual(M.scoopColumns(8, 12, E.simplest).length, 4, "8:12 is four copies of 2:3");
assert.deepStrictEqual(M.scoopColumns(2, 3, E.simplest), [{ blue: 2, yellow: 3 }]);
assert.deepStrictEqual(M.scoopColumns(0, 0, E.simplest), []);
var col = M.lerpColor([0, 0, 0], [100, 50, 10], 1);
assert.deepStrictEqual(col, [100, 50, 10]);

console.log("ratios ratio3d-model.test.js ok");
