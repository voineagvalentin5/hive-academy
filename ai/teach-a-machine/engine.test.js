/* node ai/teach-a-machine/engine.test.js */
var assert = require("assert");
var E = require("./engine.js");

function mulberry(seed) { // the same small generator the pages use
  var a = seed >>> 0;
  return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function mean(a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }

// ---- drawings ----
assert.strictEqual(E.N, 10);
assert.strictEqual(E.blank().length, 100);
assert.strictEqual(E.count(E.blank()), 0);
var rows = ["..........", "...####...", "..#....#..", "..#....#..", "...####...", "..........", "..........", "..........", "..........", "#........#"];
var d = E.fromRows(rows);
assert.deepStrictEqual(E.toRows(d), rows, "rows go in and come out the same");
assert.strictEqual(E.count(d), 4 + 2 + 2 + 4 + 2);
assert.strictEqual(E.fromRows(["#"])[0], 1, "short rows are fine");
assert.strictEqual(E.fromRows([]).length, 100);

// ---- centring: where on the grid you draw does not matter ----
var corner = E.fromRows(["##........", "##........"]);
var middle = E.center(corner);
assert.strictEqual(E.count(middle), 4, "nothing is lost");
var xs = [], ys = [];
middle.forEach(function (v, i) { if (v) { xs.push(i % 10); ys.push(Math.floor(i / 10)); } });
assert.ok(Math.abs((Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2 - 4.5) <= 0.5, "the drawing is moved to the middle across");
assert.ok(Math.abs((Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2 - 4.5) <= 0.5, "and down");
assert.deepStrictEqual(E.center(E.blank()), E.blank(), "an empty grid stays empty");
// the same drawing in two places is the same to the machine
var a1 = E.fromRows(["#.#.......", ".#........", "#.#......."]);
var a2 = E.fromRows([".........", "......#.#.", ".......#..", "......#.#."]);
assert.ok(E.alike(E.prepare(a1), E.prepare(a2)) > 0.99, "same shape, different place: the same");

// ---- how alike two drawings are ----
var ring = E.synth("ring", "big", mulberry(1), 0), plus = E.synth("plus", "big", mulberry(1), 0), square = E.synth("square", "big", mulberry(1), 0);
assert.ok(Math.abs(E.alike(E.prepare(ring), E.prepare(ring)) - 1) < 1e-9, "a drawing is exactly like itself");
assert.ok(Math.abs(E.alike(E.prepare(ring), E.prepare(plus)) - E.alike(E.prepare(plus), E.prepare(ring))) < 1e-9, "alike goes both ways");
assert.strictEqual(E.alike(E.prepare(E.blank()), E.prepare(ring)), 0, "nothing is not like anything");
assert.ok(E.alike(E.prepare(ring), E.prepare(plus)) < 0.7 && E.alike(E.prepare(ring), E.prepare(square)) < 0.7 && E.alike(E.prepare(plus), E.prepare(square)) < 0.8, "different shapes are not very alike");
var wobbly = ring.slice(); wobbly[wobbly.indexOf(1)] = 0;
assert.ok(E.alike(E.prepare(ring), E.prepare(wobbly)) > 0.9, "a missing square is forgiven");
var shiftedRing = E.fromRows(E.toRows(ring).map(function (r) { return "." + r.slice(0, 9); }));
assert.ok(E.alike(E.prepare(ring), E.prepare(shiftedRing)) > 0.9, "a move by one square is forgiven");
var s = E.alike(E.prepare(ring), E.prepare(plus));
assert.ok(s >= 0 && s <= 1, "alike is between 0 and 1");

// ---- naming a drawing: the closest example wins ----
var examples = [
  { label: "ring", cells: E.synth("ring", "big", mulberry(11), 1) }, { label: "ring", cells: E.synth("ring", "any", mulberry(12), 1) },
  { label: "plus", cells: E.synth("plus", "big", mulberry(13), 1) }, { label: "plus", cells: E.synth("plus", "any", mulberry(14), 1) }
];
var c = E.classify(examples, E.synth("ring", "big", mulberry(99), 1));
assert.strictEqual(c.guess, "ring", "it names a new ring a ring");
assert.strictEqual(c.label, "ring", "and, with no not-sure level, it answers");
assert.ok(c.sure && c.score > 0.5, "a new ring looks most like the rings it was shown: " + c.score.toFixed(2));
assert.strictEqual(c.matches.length, 3, "it shows the three closest examples");
assert.ok(c.matches[0].score >= c.matches[1].score && c.matches[1].score >= c.matches[2].score, "closest first");
assert.deepStrictEqual(c.ranked.map(function (r) { return r.label; }).sort(), ["plus", "ring"], "and a score for each name");
assert.ok(c.ranked[0].score >= c.ranked[1].score);
assert.strictEqual(E.classify(examples, E.synth("plus", "big", mulberry(98), 1)).guess, "plus");
var empty = E.classify(examples, E.blank());
assert.ok(!empty.sure && empty.label === null && empty.score === 0, "an empty drawing is not named");
var none = E.classify([], ring);
assert.ok(none.label === null && !none.sure && none.matches.length === 0, "a machine with no examples names nothing");
var notSure = E.classify(examples, E.UNKNOWN.zigzag.make(), 0.95);
assert.ok(!notSure.sure && notSure.label === null && notSure.guess, "below the not-sure level it says not sure, but still knows what it would have said");
assert.ok(E.classify(examples, E.UNKNOWN.zigzag.make(), 0).sure, "with no not-sure level it always answers");
// the same drawing gives the same answer, and examples are not changed
var before = JSON.stringify(examples.map(function (e) { return e.cells; }));
var again = E.classify(examples, E.synth("ring", "big", mulberry(99), 1));
assert.strictEqual(again.score, c.score);
assert.strictEqual(JSON.stringify(examples.map(function (e) { return e.cells; })), before, "the examples are kept as drawn");

// ---- the shapes it can make ----
["big", "small", "any"].forEach(function (size) {
  E.KINDS.forEach(function (k) {
    for (var i = 0; i < 80; i++) {
      var g = E.synth(k, size, mulberry(i * 13 + 5), 7);
      assert.strictEqual(g.length, 100);
      assert.ok(E.count(g) >= 3, size + " " + k + " is never empty");
      assert.ok(g.every(function (v) { return v === 0 || v === 1; }));
    }
  });
});
assert.deepStrictEqual(E.synth("ring", "big", mulberry(3), 3), E.synth("ring", "big", mulberry(3), 3), "the same dice give the same drawing");
assert.notDeepStrictEqual(E.synth("ring", "any", mulberry(3), 3), E.synth("ring", "any", mulberry(4), 3), "different dice, different drawings (most of the time)");
Object.keys(E.UNKNOWN).forEach(function (k) { assert.ok(E.count(E.UNKNOWN[k].make()) >= 8, k + " is drawn"); });

// ---- the lesson claims hold in the data ----
function share(o, seeds) { var v = []; for (var s = 1; s <= seeds; s++) { o.rng = mulberry(s * 7919); v.push(E.trial(o).share); } return v; }

// round 1: a few examples are enough to name new shapes of the same size most of the time
var r1 = mean(share({ per: 3, train: "any", test: "any", machines: 10, tests: 10, wobble: 2 }, 20));
assert.ok(r1 > 0.8, "3 examples of each shape name most new drawings right: " + r1.toFixed(2));

// round 2: more examples, better answers (each setting is the average of many machines)
var curve = [1, 2, 4, 8, 16].map(function (n) { return mean(share({ per: n, train: "any", test: "any", machines: 10, tests: 10 }, 12)); });
for (var i = 1; i < curve.length; i++) assert.ok(curve[i] > curve[i - 1], "more examples are better: " + curve.map(function (x) { return x.toFixed(2); }).join(" < "));
assert.ok(curve[3] - curve[0] > 0.15, "8 examples are clearly better than 1: " + curve[0].toFixed(2) + " -> " + curve[3].toFixed(2));
assert.ok(curve[0] > 0.45 && curve[0] < 0.85, "1 example is not hopeless, and not enough: " + curve[0].toFixed(2));
assert.ok(curve[4] < 1 && curve[4] > 0.9, "16 examples are very good, but not perfect: " + curve[4].toFixed(2));
// and a single press of the Test button is nearly always in the right order (the lesson would confuse otherwise)
var wrong = 0, presses = 200;
for (var p = 1; p <= presses; p++) {
  var r = mulberry(p * 31);
  var low = E.trial({ per: 1, train: "any", test: "any", machines: 10, tests: 10, rng: r }).share;
  var high = E.trial({ per: 8, train: "any", test: "any", machines: 10, tests: 10, rng: r }).share;
  if (high <= low) wrong++;
}
assert.ok(wrong === 0, "8 examples beat 1 example on every one of " + presses + " presses (" + wrong + " were not)");

// round 3: examples that leave out small shapes make a machine bad at small shapes
var bigOnly = mean(share({ per: 6, train: "big", test: "small", machines: 10, tests: 10 }, 12));
var both = mean(share({ per: 6, train: "bigsmall", test: "small", machines: 10, tests: 10 }, 12));
var bigOnBig = mean(share({ per: 6, train: "big", test: "big", machines: 10, tests: 10 }, 12));
assert.ok(bigOnly < 0.6, "machines that only saw big shapes are poor on small ones: " + bigOnly.toFixed(2));
assert.ok(both > 0.8, "with some small examples they do well: " + both.toFixed(2));
assert.ok(bigOnBig > 0.9, "the same big-shape machines are good on big shapes: " + bigOnBig.toFixed(2));
var wrong3 = 0;
for (var p3 = 1; p3 <= presses; p3++) {
  var r3 = mulberry(p3 * 57);
  var lo = E.trial({ per: 6, train: "big", test: "small", machines: 10, tests: 10, rng: r3 }).share;
  var hi = E.trial({ per: 6, train: "bigsmall", test: "small", machines: 10, tests: 10, rng: r3 }).share;
  if (hi - lo < 0.25) wrong3++;
}
assert.ok(wrong3 === 0, "adding small examples fixes it by a wide margin on every press (" + wrong3 + " were not)");
var mist = E.trial({ per: 6, train: "big", test: "small", machines: 10, tests: 10, rng: mulberry(5) }).mistakes;
assert.ok(mist.length >= 6, "there are mistakes to look at");
assert.ok(mist.some(function (m) { return m.truth === "ring" && m.said === "square"; }), "a small ring is called a square");
assert.ok(mist.every(function (m) { return m.truth !== m.said && m.cells.length === 100; }));

// round 4: a machine always answers, and a not-sure level helps
var machine = E.readyMachine(mulberry(2024));
assert.strictEqual(machine.length, 12, "the ready machine has 4 examples of each of 3 shapes");
var unknownScores = {}, known = [];
for (var s2 = 1; s2 <= 150; s2++) {
  var rr = mulberry(s2 * 101), m = E.readyMachine(rr);
  Object.keys(E.UNKNOWN).forEach(function (k) {
    var res = E.classify(m, E.UNKNOWN[k].make());
    assert.ok(res.sure && ["ring", "plus", "square"].indexOf(res.label) >= 0, "with no not-sure level it names " + k + " as one of its shapes anyway");
    (unknownScores[k] = unknownScores[k] || []).push(res.score);
  });
  E.KINDS.forEach(function (k) { for (var j = 0; j < 4; j++) known.push(E.classify(m, E.synth(k, "any", rr, 2)).score); });
}
known.sort(function (a, b) { return a - b; });
var knownLow = known[Math.floor(known.length * 0.1)];
var worst = 0; Object.keys(unknownScores).forEach(function (k) { var a = unknownScores[k].slice().sort(function (x, y) { return x - y; }); worst = Math.max(worst, a[Math.floor(a.length * 0.9)]); });
assert.ok(knownLow > worst + 0.03, "a not-sure level exists that separates them: known shapes are above " + knownLow.toFixed(2) + ", unknown ones below " + worst.toFixed(2));
assert.ok(knownLow - worst < 0.2, "but the gap is small, so a level that is too high refuses real shapes too");
var level = (knownLow + worst) / 2, refusedKnown = 0, namedUnknown = 0, tests = 0;
for (var s3 = 1; s3 <= 100; s3++) {
  var r4 = mulberry(s3 * 211), mm = E.readyMachine(r4);
  Object.keys(E.UNKNOWN).forEach(function (k) { if (E.classify(mm, E.UNKNOWN[k].make(), level).sure) namedUnknown++; tests++; });
  E.KINDS.forEach(function (k) { if (!E.classify(mm, E.synth(k, "any", r4, 2), level).sure) refusedKnown++; });
}
assert.ok(namedUnknown / tests < 0.1, "at that level unknown shapes are almost always 'not sure': " + (namedUnknown / tests).toFixed(2));
assert.ok(refusedKnown / (3 * 100) < 0.15, "and known shapes are mostly still named: " + (refusedKnown / 300).toFixed(2) + " refused");
var tooHigh = 0; for (var s4 = 1; s4 <= 100; s4++) { var r5 = mulberry(s4 * 5), m5 = E.readyMachine(r5); E.KINDS.forEach(function (k) { if (!E.classify(m5, E.synth(k, "any", r5, 2), 0.99).sure) tooHigh++; }); }
assert.ok(tooHigh / 300 > 0.5, "a level of 99% refuses most shapes it knows: " + (tooHigh / 300).toFixed(2));

// ---- the not-sure round can always be finished: some level names every sample the page hands out, and none of the shapes never seen ----
for (var s6 = 1; s6 <= 100; s6++) {
  var r6 = mulberry(s6 * 17), m6 = E.readyMachine(r6);
  var odd6 = Math.max.apply(null, Object.keys(E.UNKNOWN).map(function (k) { return E.classify(m6, E.UNKNOWN[k].make()).score; }));
  var level6 = (Math.floor(odd6 * 100) + 1) / 100; // the lowest slider level that is "not sure" about all of them
  E.KINDS.forEach(function (k) { assert.ok(E.classify(m6, E.knownSample(m6, k, r6), level6).sure, "game " + s6 + ": a level works for the " + k); });
}

// ---- the rounds have everything the page needs ----
var ids = {};
E.ROUNDS.forEach(function (rd) {
  assert.ok(!ids[rd.id], "unique id " + rd.id); ids[rd.id] = 1;
  ["title", "story", "question", "guessLegend", "tryText", "hint"].forEach(function (k) { assert.ok(rd[k] && rd[k].length > 8, rd.id + " has " + k); });
  var vals = rd.options.map(function (o) { return o[0]; });
  assert.strictEqual(new Set(vals).size, vals.length, rd.id + " guesses are different");
  assert.strictEqual(vals.length, 4, rd.id + " offers four guesses");
  assert.ok(vals.indexOf(rd.answer) >= 0, rd.id + " offers the right guess");
  assert.strictEqual(rd.explain.length, 3, rd.id + " has three ways to say why");
  assert.strictEqual(rd.explain.filter(function (e) { return e[0] === rd.right; }).length, 1, rd.id + " has exactly one right reason");
  rd.explain.forEach(function (e) { assert.ok(e[1].length > 15 && e[2].length > 15, rd.id + " explanation words"); });
});
assert.strictEqual(E.ROUNDS.length, 5);

// ---- the right guess and the right reason are not always in the same place ----
var guessAt = E.ROUNDS.map(function (rd) { return rd.options.map(function (o) { return o[0]; }).indexOf(rd.answer) + 1; });
var reasonAt = E.ROUNDS.map(function (rd) { return rd.explain.map(function (e) { return e[0]; }).indexOf(rd.right) + 1; });
assert.ok(new Set(guessAt).size >= 3, "the right guess moves around: " + guessAt.join(","));
assert.strictEqual(new Set(reasonAt).size, 3, "the right reason takes every place: " + reasonAt.join(","));
assert.ok(guessAt.some(function (p, i) { return i > 0 && p !== guessAt[i - 1]; }) && reasonAt.some(function (p, i) { return i > 0 && p !== reasonAt[i - 1]; }), "and it changes from one round to the next");
assert.ok(E.ROUNDS.every(function (rd) { return rd.options.length === 4 && rd.explain.length === 3; }), "moving them loses nothing");

console.log("teach-a-machine engine.test.js ok (" + E.ROUNDS.length + " rounds)");
