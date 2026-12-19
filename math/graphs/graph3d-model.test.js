/* node math/graphs/graph3d-model.test.js */
var assert = require("assert");
var M = require("./graph3d-model.js");
var E = require("./engine.js");
var near = function (a, b, e) { return Math.abs(a - b) < (e || 1e-9); };

// the hill starts at home, ends at the park, and a steady pace covers the same path length every step
assert.deepStrictEqual(M.hillAt(0), M.HILL[0]);
assert.ok(near(M.hillAt(1)[0], M.HILL[3][0]) && near(M.hillAt(1)[1], M.HILL[3][1]));
var prev = M.hillAt(0), step = [];
for (var i = 1; i <= 50; i++) { var p = M.hillAt(i / 50); step.push(Math.hypot(p[0] - prev[0], p[1] - prev[1])); prev = p; }
// (a step that turns a corner cuts it a little, so it can be shorter, never longer)
step.forEach(function (s) { assert.ok(s <= M.hillLength / 50 + 1e-9 && s > M.hillLength / 50 * 0.85, "a steady pace along the path"); });
assert.ok(step.filter(function (s) { return near(s, M.hillLength / 50, 1e-6); }).length >= 47, "the same length each step");
assert.ok(M.hillAt(0.5)[1] > 0.9, "the middle of the walk is on top of the hill");
// ...while the graph of Mia's walk is a straight line: her distance grows the same each second
var mia = E.ROUNDS[0].truth;
for (var t = 0; t < 10; t++) assert.ok(near(E.valueAt(mia, t + 1) - E.valueAt(mia, t), 1));

// the track: home at the left, the far end at the right, never past either
assert.strictEqual(M.trackX(0, 8), M.TRACK.x0); assert.strictEqual(M.trackX(8, 8), M.TRACK.x1);
assert.strictEqual(M.trackX(-3, 8), M.TRACK.x0); assert.strictEqual(M.trackX(20, 8), M.TRACK.x1);
assert.ok(M.trackX(4, 8) < M.trackX(5, 8));

// Sam: walks away, stands still while tying his shoe, walks home faster
var sam = E.SAM;
var w1 = M.walkerAt(sam, 2, E.valueAt), w2 = M.walkerAt(sam, 5, E.valueAt), w3 = M.walkerAt(sam, 7, E.valueAt);
assert.ok(w1.moving && w1.speed > 0, "walking away");
assert.ok(!w2.moving && w2.speed === 0 && w2.d === 4, "stopped: flat on the graph");
assert.ok(w3.moving && w3.speed < 0 && Math.abs(w3.speed) > w1.speed, "home again, faster");
// Ana and Ben: the steeper line is the faster walker
assert.ok(near(M.walkerAt(E.ANA, 2, E.valueAt).speed, 2) && near(M.walkerAt(E.BEN, 2, E.valueAt).speed, 1));
assert.ok(M.walkerAt(E.ANA, 3, E.valueAt).d > M.walkerAt(E.BEN, 3, E.valueAt).d);

// fares: the coins always add up to the lesson's cost; Plan A starts with 3 coins, Plan B with none
for (var km = 0; km <= 8; km++) {
  ["A", "B"].forEach(function (pl) {
    var c = M.coins(pl, km, E.PLANS);
    assert.strictEqual(c.total, E.cost(pl, km));
    assert.strictEqual(M.coinStack(c.total).length, c.total);
  });
  assert.strictEqual(M.coins("A", km, E.PLANS).start, 3);
  assert.strictEqual(M.coins("B", km, E.PLANS).start, 0);
}
assert.strictEqual(M.coins("A", 3, E.PLANS).total, M.coins("B", 3, E.PLANS).total, "the stacks are the same height where the lines cross");
assert.strictEqual(M.coins("A", 5, E.PLANS).total, 13, "a 5 km ride is $13");
var cs = M.coinStack(4); for (var k = 1; k < cs.length; k++) assert.ok(near(cs[k] - cs[k - 1], M.COIN_H), "coins sit flat on each other");

// the board puts the axes' corners at the plot corners, and the trace ends where the walker is
E.ROUNDS.forEach(function (r) {
  var b = M.board(r.axes, 1024, 640);
  assert.ok(near(b.X(r.axes.x.min), b.pad.l) && near(b.X(r.axes.x.max), 1024 - b.pad.r));
  assert.ok(near(b.Y(r.axes.y.min), 640 - b.pad.b) && near(b.Y(r.axes.y.max), b.pad.t));
});
[0, 1.5, 4, 5.5, 8].forEach(function (t) {
  var tr = M.traceTo(sam, t, E.valueAt);
  assert.deepStrictEqual(tr[tr.length - 1], [t, E.valueAt(sam, t)]);
  tr.forEach(function (p, i) { if (i) assert.ok(p[0] >= tr[i - 1][0], "time only moves forward"); });
});

console.log("graphs graph3d-model.test.js ok");
