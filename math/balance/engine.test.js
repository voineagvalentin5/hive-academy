/* node math/balance/engine.test.js */
var assert = require("assert");
var E = require("./engine.js");

function mulberry(seed) { // the same small generator the page uses
  var a = seed >>> 0;
  return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// weights, tilt and words
var s = E.make({ x: 1, c: 3 }, { x: 0, c: 8 }, 5);
assert.strictEqual(E.weight(s, "L"), 8);
assert.strictEqual(E.weight(s, "R"), 8);
assert.ok(E.level(s));
assert.strictEqual(E.diff(s, 3), 2, "a lighter bag leaves the right side heavier");
assert.strictEqual(E.direction(E.diff(s, 3)), "right", "the heavier side goes down: the right");
assert.strictEqual(E.direction(E.diff(s, 9)), "left");
assert.strictEqual(E.direction(0), "level");
assert.strictEqual(E.tiltDegrees(0), 0);
assert.ok(E.tiltDegrees(1) > 5 && E.tiltDegrees(1) < 8, "one weight of difference is easy to see");
assert.strictEqual(E.tiltDegrees(100), 18);
assert.strictEqual(E.tiltDegrees(-100), -18);
assert.ok(E.tiltDegrees(2) > E.tiltDegrees(1));
assert.strictEqual(E.tiltDegrees(-3), -E.tiltDegrees(3));
assert.strictEqual(E.equation(s), "x + 3 = 8");
assert.strictEqual(E.equation(E.make({ x: 3, c: 0 }, { x: 0, c: 12 }, 4)), "3x = 12");
assert.strictEqual(E.equation(E.make({ x: 2, c: 3 }, { x: 0, c: 11 }, 4)), "2x + 3 = 11");
assert.strictEqual(E.equation(E.make({ x: 3, c: 2 }, { x: 1, c: 8 }, 3)), "3x + 2 = x + 8");
assert.strictEqual(E.equation(E.make({ x: 0, c: 8 }, { x: 1, c: 3 }, 5)), "8 = x + 3");
assert.strictEqual(E.sideWords({ x: 2, c: 1 }), "2 bags and 1 weight");
assert.strictEqual(E.sideWords({ x: 0, c: 0 }), "0 weights");

// the same thing to both sides keeps the scale level; to one side it does not
var r1 = E.apply(s, "subUnits", 3, "both");
assert.ok(r1.ok && E.level(r1.state) && E.equation(r1.state) === "x = 5" && E.solved(r1.state) === 5);
assert.ok(!E.apply(s, "subUnits", 9, "both").ok, "cannot take off more than is there");
var one = E.apply(s, "subUnits", 3, "L");
assert.ok(one.ok && one.state.broken && !E.level(one.state), "one side only tips the scale");
assert.strictEqual(E.direction(E.diff(one.state)), "right", "the left lost weight, so the right side goes down");
assert.ok(!E.apply(one.state, "subUnits", 1, "both").ok, "a tipped scale needs Undo first");
assert.strictEqual(E.solved(one.state), null);
assert.strictEqual(E.weight(s, "L"), 8, "the original state is not changed");
assert.ok(!E.apply(s, "subUnits", 0, "both").ok);
assert.ok(!E.apply(s, "bogus", 1, "both").ok);
var plus = E.apply(s, "addUnits", 2, "both");
assert.ok(plus.ok && E.level(plus.state) && E.equation(plus.state) === "x + 5 = 10");
assert.ok(!E.apply(E.make({ x: 1, c: 19 }, { x: 0, c: 20 }, 1), "addUnits", 2, "both").ok, "no more than 20 weights on a pan");
var bags = E.make({ x: 3, c: 2 }, { x: 1, c: 8 }, 3);
assert.ok(E.level(bags));
var b1 = E.apply(bags, "subBags", 1, "both");
assert.ok(b1.ok && E.level(b1.state) && E.equation(b1.state) === "2x + 2 = 8");
assert.ok(!E.apply(b1.state, "subBags", 1, "both").ok, "the right side has no bags left");
var g = E.make({ x: 3, c: 0 }, { x: 0, c: 12 }, 4);
assert.ok(E.apply(g, "share", 3, "both").ok && E.solved(E.apply(g, "share", 3, "both").state) === 4);
assert.ok(!E.apply(g, "share", 2, "both").ok, "3 bags cannot be shared into 2 equal groups");
assert.ok(!E.apply(g, "share", 3, "L").ok, "sharing is always for both sides");
assert.ok(!E.apply(E.make({ x: 2, c: 3 }, { x: 0, c: 11 }, 4), "share", 2, "both").ok, "the 3 weights get in the way");

// every round starts level, is solved by the same-to-both-sides rule, and has the words it needs
var ids = {};
E.ROUNDS.forEach(function (r) {
  assert.ok(!ids[r.id], "unique id " + r.id); ids[r.id] = 1;
  assert.ok(r.title && r.story && r.question && r.tryText && r.hint && r.guessLegend, r.id + " has its words");
  var vals = r.options.map(function (o) { return o[0]; });
  assert.strictEqual(new Set(vals).size, vals.length, r.id + " guesses are different");
  assert.ok(vals.indexOf(E.answerOf(r)) >= 0, r.id + " offers the right guess");
  assert.strictEqual(r.explain.length, 3);
  assert.strictEqual(r.explain.filter(function (e) { return e[0] === r.right; }).length, 1);
  r.explain.forEach(function (e) { assert.ok(e[1].length > 10 && e[2].length > 10, r.id + " explanation words"); });
  if (r.kind === "practice") { assert.strictEqual(r.options.length, 4); return; }
  assert.ok(E.level(r.state), r.id + " starts level");
  assert.ok(vals.length >= 3);
  var sol = E.solveAll(r.state);
  if (r.id !== "both-sides") assert.strictEqual(String(sol.value), r.answer, r.id + " the steps end on the answer");
  assert.strictEqual(sol.value, r.state.xv, r.id + " the steps find the secret number");
  assert.ok(sol.steps.length <= 4, r.id + " is solved in a few steps");
  assert.ok(["fill", "solve"].indexOf(r.kind) >= 0);
});
// the one-sided round predicts the way the scale tips
var rs = E.ROUNDS.filter(function (r) { return r.id === "both-sides"; })[0];
var tip = E.apply(rs.state, rs.first.op, rs.first.n, rs.first.which);
assert.ok(tip.ok && tip.state.broken);
assert.strictEqual(E.direction(E.diff(tip.state)), rs.answer, "taking 5 off the left makes the right side go down");
assert.strictEqual(rs.answer, "right");
// the first round is the "8 + 4 = ? + 5" probe: 12, 17 are the common wrong answers, 7 is right
var fill = E.ROUNDS[0];
assert.strictEqual(fill.eqText, "8 + 4 = ? + 5");
assert.strictEqual(E.weight(fill.state, "L"), 12);
assert.strictEqual(E.weight(fill.state, "R", 7), 12);
assert.notStrictEqual(E.weight(fill.state, "R", 12), 12);
assert.notStrictEqual(E.weight(fill.state, "R", 17), 12);
assert.ok(["12", "17"].every(function (v) { return fill.options.some(function (o) { return o[0] === v; }); }));
// only the secret number keeps the scale level
E.ROUNDS.filter(function (r) { return r.kind === "solve"; }).forEach(function (r) {
  var levels = 0;
  for (var v = 0; v <= 14; v++) if (E.level(r.state, v)) levels++;
  assert.strictEqual(levels, 1, r.id + ": exactly one number keeps it level");
});

// fresh equations: always level, always solvable, never more than fits on a pan
[1, 2, 3, 4].forEach(function (level) {
  var rng = mulberry(1000 + level);
  for (var i = 0; i < 400; i++) {
    var st = E.generate(level, rng);
    assert.ok(E.level(st), "level " + level + " starts level");
    assert.ok(st.xv >= 1 && st.xv <= 9);
    var cur = st, n = 0;
    while (E.solved(cur) === null) {
      var step = E.nextStep(cur);
      assert.ok(step, "a next step exists for " + E.equation(cur));
      var res = E.apply(cur, step.op, step.n, "both");
      assert.ok(res.ok, E.equation(cur) + " " + step.op + " " + step.n + ": " + res.say);
      assert.ok(E.level(res.state));
      assert.ok(res.state.L.c <= E.MAX_WEIGHTS && res.state.R.c <= E.MAX_WEIGHTS);
      cur = res.state; n++;
      assert.ok(n <= 4, "few steps");
    }
    assert.strictEqual(E.solved(cur), st.xv, "found the secret number for " + E.equation(st));
    assert.ok(st.L.c <= E.MAX_WEIGHTS && st.R.c <= E.MAX_WEIGHTS);
    if (level === 4) assert.ok(st.L.x > 0 && st.R.x > 0, "level 4 has bags on both sides");
    if (level === 2) assert.ok(st.L.c === 0 && st.R.x === 0 || st.R.c === 0 && st.L.x === 0);
  }
});
// the same seed gives the same equation
assert.strictEqual(E.equation(E.generate(3, mulberry(5))), E.equation(E.generate(3, mulberry(5))));
// describe the steps in words
assert.strictEqual(E.describeStep({ op: "subUnits", n: 1 }), "Take off 1 weight from both sides.");
assert.strictEqual(E.describeStep({ op: "share", n: 3 }), "Share both sides into 3 equal groups.");

console.log("balance engine.test.js ok (" + E.ROUNDS.length + " rounds)");
