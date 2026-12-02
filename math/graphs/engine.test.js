/* node math/graphs/engine.test.js */
var assert = require("assert");
var E = require("./engine.js");

// reading a graph
assert.strictEqual(E.valueAt(E.SAM, 0), 0);
assert.strictEqual(E.valueAt(E.SAM, 2), 2);
assert.strictEqual(E.valueAt(E.SAM, 4), 4);
assert.strictEqual(E.valueAt(E.SAM, 5), 4, "flat while he ties his shoe");
assert.strictEqual(E.valueAt(E.SAM, 7), 2);
assert.strictEqual(E.valueAt(E.SAM, 8), 0);
assert.strictEqual(E.valueAt(E.SAM, 100), 0, "after the end the value stays");
assert.strictEqual(E.valueAt(E.SAM, -3), 0, "before the start too");
var seg = E.segments(E.SAM);
assert.deepStrictEqual(seg.map(function (s) { return s.rate; }), [1, 0, -2]);
assert.strictEqual(E.words(E.SAM), "From 0 to 4 seconds the line goes up from 0 metres to 4 metres. From 4 to 6 seconds the line stays at 4 metres. From 6 to 8 seconds the line comes down from 4 metres to 0 metres.");
assert.ok(/goes up from 1 metre to/.test(E.words([[0, 1], [2, 3]])), "one metre is singular");

// rise over run
var r = E.rateBetween(E.ANA, 1, 3);
assert.deepStrictEqual([r.rise, r.run, r.rate], [4, 2, 2]);
[[0, 4], [0, 1], [1, 3], [2, 4], [3, 4]].forEach(function (p) { assert.strictEqual(E.rateBetween(E.ANA, p[0], p[1]).rate, 2, "any two points on a straight line give the same rate"); });
[[0, 8], [0, 1], [2, 5], [7, 8]].forEach(function (p) { assert.strictEqual(E.rateBetween(E.BEN, p[0], p[1]).rate, 1); });
assert.strictEqual(E.rateBetween(E.ANA, 2, 2).rate, null, "no run, no rate");
assert.ok(E.rateBetween(E.ANA, 0, 1).rate > E.rateBetween(E.BEN, 0, 1).rate, "steeper means faster");
// Sam: slower going out than coming home
assert.ok(Math.abs(seg[2].rate) > seg[0].rate);

// Leo: the graph the story asks for
var good = E.checkDraw([0, 6, 6, 0]);
assert.ok(good.ok && good.lines.length === 4 && good.lines.every(function (l) { return /right/.test(l); }));
assert.ok(E.sameShape(E.leoPoints(E.LEO), [[0, 0], [3, 6], [5, 6], [8, 0]]));
var flatGraph = E.checkDraw([0, 0, 0, 0]);
assert.ok(!flatGraph.ok);
assert.ok(/should go up/.test(flatGraph.lines[1]));
var noStop = E.checkDraw([0, 6, 3, 0]);
assert.ok(!noStop.ok && /stands still/.test(noStop.lines[2]) && /flat/.test(noStop.lines[2]), "a falling middle is not a stop");
var keepsGoing = E.checkDraw([0, 6, 6, 8]);
assert.ok(!keepsGoing.ok && /should come down/.test(keepsGoing.lines[3]));
var wrongStart = E.checkDraw([2, 6, 6, 0]);
assert.ok(/not 2 m/.test(wrongStart.lines[0]));
var tooFar = E.checkDraw([0, 8, 8, 0]);
assert.ok(!tooFar.ok && /not 8 m/.test(tooFar.lines[1]));
var endNotHome = E.checkDraw([0, 6, 6, 2]);
assert.ok(/not 2 m/.test(endNotHome.lines[3]));
// the feedback never says "right" about a part that is wrong
for (var a = 0; a <= 8; a++) for (var b = 0; b <= 8; b++) for (var c = 0; c <= 8; c++) for (var d = 0; d <= 8; d++) {
  var cd = E.checkDraw([a, b, c, d]);
  assert.strictEqual(cd.ok, a === 0 && b === 6 && c === 6 && d === 0);
  if (cd.ok) assert.ok(cd.lines.every(function (l) { return /right/.test(l); }));
  else assert.ok(cd.lines.some(function (l) { return !/right/.test(l); }), "something is said to be wrong for " + [a, b, c, d]);
  assert.strictEqual(cd.lines.length, 4);
}

// the taxis
assert.strictEqual(E.cost("A", 5), 13);
assert.strictEqual(E.cost("A", 0), 3, "the start fee is where the line begins");
assert.strictEqual(E.cost("A", 1) - E.cost("A", 0), 2, "the rate is how much it goes up for one more km");
assert.strictEqual(E.cost("B", 0), 0);
assert.strictEqual(E.cost("B", 6), 18);
assert.strictEqual(E.equalAt(), 3);
assert.strictEqual(E.cheaper(2), "B");
assert.strictEqual(E.cheaper(3), "same");
assert.strictEqual(E.cheaper(4), "A");
assert.strictEqual(E.cheaper(6), "A");
assert.strictEqual(E.cost("A", 8), 19);
assert.strictEqual(E.cost("B", 8), 24);

// every round
var ids = {};
E.ROUNDS.forEach(function (r) {
  assert.ok(!ids[r.id], "unique id " + r.id); ids[r.id] = 1;
  assert.ok(r.title && r.story && r.question && r.tryText && r.hint && r.guessLegend && r.axes, r.id + " has its words");
  var vals = r.options.map(function (o) { return o[0]; });
  assert.strictEqual(new Set(vals).size, vals.length, r.id + " guesses are different");
  assert.ok(vals.indexOf(E.answerOf(r)) >= 0, r.id + " offers the right answer");
  assert.strictEqual(r.explain.length, 3);
  assert.strictEqual(r.explain.filter(function (e) { return e[0] === r.right; }).length, 1);
  r.explain.forEach(function (e) { assert.ok(e[1].length > 10 && e[2].length > 10); });
  var ax = r.axes;
  assert.ok(ax.x.max > ax.x.min && ax.y.max > ax.y.min && ax.x.step > 0 && ax.y.step > 0);
  if (r.kind === "match") {
    assert.strictEqual(r.options.length, 4);
    var fits = r.options.filter(function (o) { return r.fits(o[2]); });
    assert.strictEqual(fits.length, 1, r.id + " exactly one graph fits the story");
    assert.strictEqual(fits[0][0], r.answer);
    assert.ok(E.sameShape(fits[0][2], r.truth) || r.id === "hill", r.id + " the right graph is the one that is drawn");
    // the picture-of-the-path trap and the "no flat part" trap are among the options
    r.options.forEach(function (o) { assert.ok(o[1].length > 5); o[2].forEach(function (p) { assert.ok(p[0] >= ax.x.min && p[0] <= ax.x.max && p[1] >= ax.y.min && p[1] <= ax.y.max, r.id + " option " + o[0] + " fits the axes"); }); });
    r.truth.forEach(function (p) { assert.ok(p[0] <= ax.x.max && p[1] <= ax.y.max); });
  }
  if (r.kind === "rate") {
    assert.strictEqual(E.rateBetween(r.walkers.ana.pts, 0, 4).rate, Number(r.answer));
    assert.ok(r.walkers.ana.pts.concat(r.walkers.ben.pts).every(function (p) { return p[0] <= ax.x.max && p[1] <= ax.y.max; }));
    assert.ok(r.options.some(function (o) { return o[0] === "8"; }), "the distance is offered as a wrong speed");
  }
  if (r.kind === "draw") {
    assert.deepStrictEqual(r.times, E.LEO_TIMES);
    assert.strictEqual(String(E.valueAt(E.leoPoints(E.LEO), 5)), r.answer, "6 m at 5 seconds");
    assert.ok(r.want.every(function (v) { return v <= ax.y.max; }));
  }
  if (r.kind === "rule") assert.strictEqual(String(E.cost("A", r.goalKm)), r.answer);
  if (r.kind === "compare") { assert.strictEqual(E.cheaper(6), r.answer); assert.strictEqual(E.equalAt(), r.goalKm); assert.ok(E.cost("B", 8) <= ax.y.max && E.cost("A", 8) <= ax.y.max); }
  if (r.id === "taxi") ["10", "15", "25"].forEach(function (w) { assert.ok(vals.indexOf(w) >= 0); });
});
console.log("graphs engine.test.js ok (" + E.ROUNDS.length + " rounds)");
