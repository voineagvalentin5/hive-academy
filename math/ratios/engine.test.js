/* node math/ratios/engine.test.js */
var assert = require("assert");
var E = require("./engine.js");

// basics
assert.strictEqual(E.gcd(12, 18), 6);
assert.deepStrictEqual(E.simplest(4, 6), [2, 3]);
assert.deepStrictEqual(E.simplest(8, 12), [2, 3]);
assert.ok(E.sameRatio(2, 3, 4, 6), "2:3 and 4:6 are the same ratio");
assert.ok(!E.sameRatio(2, 3, 4, 5), "adding 2 to both is not the same ratio");

// paint: the shade is a function of the ratio only
function hex(b, y) { return E.mixColor(b, y).hex; }
assert.strictEqual(hex(1, 2), hex(2, 4));
assert.strictEqual(hex(1, 2), hex(5, 10));
assert.strictEqual(hex(2, 3), hex(8, 12));
assert.notStrictEqual(hex(1, 2), hex(2, 3), "adding one scoop to each changes the shade");
assert.notStrictEqual(hex(2, 3), hex(10, 10));
assert.strictEqual(E.mixColor(0, 0).hex, "#2a2b31");
// more yellow means more red and more green, less blue
var yellowish = E.mixColor(1, 5), bluish = E.mixColor(5, 1);
assert.ok(yellowish.r > bluish.r && yellowish.g > bluish.g, "yellow end is lighter");
assert.ok(yellowish.b <= bluish.b + 60);
// every shade is a real colour
for (var b = 0; b <= 20; b++) for (var y = 0; y <= 20; y++) {
  var c = E.mixColor(b, y);
  assert.ok(/^#[0-9a-f]{6}$/.test(c.hex), "hex for " + b + "," + y);
}
// the verdicts
assert.strictEqual(E.verdict({ blue: 1, yellow: 2 }, { blue: 3, yellow: 6 }), "same");
assert.strictEqual(E.verdict({ blue: 1, yellow: 2 }, { blue: 0, yellow: 0 }), "empty");
assert.notStrictEqual(E.verdict({ blue: 1, yellow: 2 }, { blue: 4, yellow: 2 }), "same");
assert.strictEqual(E.verdict({ blue: 1, yellow: 2 }, { blue: 4, yellow: 2 }), "different");
assert.strictEqual(E.leaning(1, 2), "more yellow than blue");
assert.strictEqual(E.leaning(3, 3), "the same amount of blue and yellow");

// every round is consistent
var ids = {};
E.ROUNDS.forEach(function (r) {
  assert.ok(!ids[r.id], "unique id " + r.id); ids[r.id] = 1;
  assert.ok(r.title && r.story && r.question && r.tryText && r.guessLegend && r.hint, r.id + " has its words and a hint");
  assert.ok(r.options.length === 4, r.id + " offers four guesses");
  var vals = r.options.map(function (o) { return o[0]; });
  assert.strictEqual(new Set(vals).size, 4, r.id + " guesses are different");
  vals.forEach(function (v, i) { assert.ok(r.options[i][1].length > 0); });
  // exactly one explanation is right, and every explanation has its reason
  assert.strictEqual(r.explain.length, 3);
  assert.strictEqual(r.explain.filter(function (e) { return e[0] === r.right; }).length, 1);
  r.explain.forEach(function (e) { assert.ok(e[1].length > 10 && e[2].length > 10, r.id + " explanation words"); });

  var right = E.answerOf(r);
  assert.ok(vals.indexOf(right) >= 0, r.id + " offers the right answer: " + right);
  if (r.kind === "recipe") {
    var s = E.solve(r), t = E.trap(r);
    assert.ok(Number.isInteger(s), r.id + " answer is a whole number");
    assert.notStrictEqual(s, t, r.id + " the slip differs from the answer");
    assert.ok(vals.indexOf(String(t)) >= 0, r.id + " offers the adding slip: " + t);
    // the right answer keeps the ratio
    var unitA = r.ask === "a" ? s : r.given, unitB = r.ask === "a" ? r.given : s;
    assert.ok(E.sameRatio(r.batch.a, r.batch.b, unitA, unitB), r.id + " the answer keeps the ratio");
    assert.ok(!E.sameRatio(r.batch.a, r.batch.b, r.ask === "a" ? t : r.given, r.ask === "a" ? r.given : t), r.id + " the slip breaks the ratio");
    // can the learner get there with whole batches? (needsSplit marks the one round that must cut the batch)
    var g = r.given, base = r.batch[E.givenKey(r)];
    assert.strictEqual(g % base === 0, !r.needsSplit, r.id + " whole batches reach the goal unless needsSplit");
    if (r.needsSplit) {
      assert.ok(E.canSplit(r.batch), r.id + " the batch can be cut in half");
      var half = { a: r.batch.a / 2, b: r.batch.b / 2 };
      assert.strictEqual(g % half[E.givenKey(r)], 0, r.id + " half batches reach the goal");
    }
    // the options hold no second right answer
    assert.strictEqual(vals.filter(function (v) { return v === String(s); }).length, 1);
  } else {
    var base2 = r.base;
    var good = E.paintOption(r.answer), bad = E.paintOption(r.trap);
    assert.ok(E.sameRatio(base2.blue, base2.yellow, good.blue, good.yellow), r.id + " the answer keeps the shade");
    assert.ok(!E.sameRatio(base2.blue, base2.yellow, bad.blue, bad.yellow), r.id + " the slip changes the shade");
    // only the answer is the same shade among the options
    var same = r.options.filter(function (o) { var p = E.paintOption(o[0]); return E.sameRatio(base2.blue, base2.yellow, p.blue, p.yellow); });
    assert.strictEqual(same.length, 1, r.id + " exactly one option matches the shade");
    // the slip is visibly different, so the "aha" can be seen
    var d = E.colorDistance(E.mixColor(base2.blue, base2.yellow), E.mixColor(bad.blue, bad.yellow));
    assert.ok(d > 0.04, r.id + " the slip looks different (" + d.toFixed(3) + ")");
    if (r.goal === "total") assert.strictEqual(good.blue + good.yellow, r.total);
    assert.ok(good.blue <= r.max && good.yellow <= r.max, r.id + " the answer fits on the buttons");
  }
});

// walk the recipe rounds the way a learner does: add batches (and cut one in half in the fruit punch)
E.ROUNDS.filter(function (r) { return r.kind === "recipe"; }).forEach(function (r) {
  var unit = { a: r.batch.a, b: r.batch.b }, count = 1, guard = 0;
  if (r.needsSplit) { count = 2; unit = unit; } // two whole batches first
  while (!E.reached(r, unit, count) && guard++ < 50) {
    if (r.needsSplit && E.totals(r, unit, count)[E.givenKey(r)] + unit[E.givenKey(r)] > r.given && E.canSplit(unit)) {
      unit = { a: unit.a / 2, b: unit.b / 2 }; count *= 2; // cutting a batch in half keeps the totals
      assert.deepStrictEqual(E.totals(r, unit, count), E.totals(r, { a: unit.a * 2, b: unit.b * 2 }, count / 2));
    }
    count++;
  }
  assert.ok(E.reached(r, unit, count), r.id + " is reachable");
  assert.strictEqual(String(E.totals(r, unit, count)[r.ask]), String(E.solve(r)), r.id + " the walk ends on the answer");
});

console.log("ratios engine.test.js ok (" + E.ROUNDS.length + " rounds)");
