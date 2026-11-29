/* node math/times-tables/engine.test.js */
var assert = require("assert");
var E = require("./engine.js");

function fact(partial) {
  var base = E.emptyFact();
  Object.keys(partial || {}).forEach(function (k) { base[k] = partial[k]; });
  return base;
}

var q = E.pickQuestion({ tables: [3, 7], rng: function () { return 0; } });
assert.ok(q.a === 3 || q.a === 7, "question stays on a selected table");
assert.ok(q.b >= 1 && q.b <= 12, "factor is 1 through 12");

var only = [];
var i;
for (i = 0; i < 40; i++) {
  only.push(E.pickQuestion({ tables: [4], rng: Math.random }));
}
only.forEach(function (item) {
  assert.strictEqual(item.a, 4);
  assert.ok(item.b >= 1 && item.b <= 12);
});

var again = E.pickQuestion({ tables: [2], lastKey: "2x1", rng: function () { return 0; } });
assert.notStrictEqual(again.key, "2x1", "does not repeat the previous fact when another exists");

assert.strictEqual(E.pickQuestion({ tables: [] }), null);
assert.deepStrictEqual(E.clampTables([0, 1, 1, 12, 13, 7]), [1, 7, 12]);

var clean = E.weightOf(6, 6, {}, "practice");
var missed = E.weightOf(6, 6, { "6x6": fact({ miss: 2, ok: 0, n: 2, msSum: 8000, lastMs: 4000 }) }, "practice");
var slow = E.weightOf(6, 6, { "6x6": fact({ ok: 1, n: 1, msSum: 5000, lastMs: 5000, fast: 0 }) }, "practice");
assert.ok(missed > clean, "misses weigh more than a new fact");
assert.ok(slow > clean, "slow answers weigh more than a new fact");
assert.ok(E.weightOf(2, 12, {}, "challenge") > E.weightOf(2, 2, {}, "challenge"), "challenge prefers larger factors");
assert.strictEqual(E.weightOf(2, 12, {}, "practice"), E.weightOf(2, 2, {}, "practice"));

var heavy = { "9x9": fact({ miss: 4, ok: 0, n: 4, msSum: 20000, lastMs: 5000 }) };
var picks = { "9x9": 0, other: 0 };
for (i = 0; i < 200; i++) {
  var got = E.pickQuestion({ tables: [9], facts: heavy, rng: Math.random });
  if (got.key === "9x9") picks["9x9"]++;
  else picks.other++;
}
assert.ok(picks["9x9"] > 200 / 12, "a missed fact is chosen more often than an even share (" + picks["9x9"] + ")");

var practiceHit = E.scoreAnswer({ correct: true, ms: 800, streak: 1, score: 100, mode: "practice" });
assert.strictEqual(practiceHit.streak, 2);
assert.strictEqual(practiceHit.fast, true);
assert.ok(practiceHit.score > 100);

var practiceMiss = E.scoreAnswer({ correct: false, ms: 800, streak: 4, score: 100, mode: "practice" });
assert.strictEqual(practiceMiss.score, 100, "practice does not subtract points");
assert.strictEqual(practiceMiss.streak, 0);

var challengeMiss = E.scoreAnswer({ correct: false, ms: 800, streak: 3, score: 40, mode: "challenge" });
assert.strictEqual(challengeMiss.score, 0, "challenge penalty cannot push the score below zero");
assert.strictEqual(challengeMiss.streak, 0);
assert.ok(E.scoreAnswer({ correct: true, ms: 1000, streak: 0, score: 0, mode: "challenge" }).score >
  E.scoreAnswer({ correct: true, ms: 1000, streak: 0, score: 0, mode: "practice" }).score);

var hinted = E.scoreAnswer({ correct: true, ms: 400, streak: 0, score: 0, mode: "practice", hinted: true });
assert.strictEqual(hinted.fast, false, "a hinted answer does not count as fast");

var speedHit = E.scoreAnswer({ correct: true, ms: 900, streak: 0, score: 0, mode: "speed" });
assert.ok(speedHit.delta > 0 && speedHit.fast);

var src = { "2x2": fact({ ok: 1, fast: 1, n: 1, msSum: 1000, lastMs: 1000 }) };
var next = E.applyResult(src, { a: 2, b: 2, key: "2x2" }, { correct: false, fast: false, ms: 4000 });
assert.strictEqual(src["2x2"].miss, 0, "applyResult does not mutate the stored record");
assert.strictEqual(next["2x2"].miss, 1);
assert.strictEqual(next["2x2"].n, 2);
assert.strictEqual(next["2x2"].fast, 1);

function fillTable(table, fast) {
  var facts = {};
  var b;
  for (b = 1; b <= 12; b++) {
    facts[E.key(table, b)] = fact({ ok: fast, fast: fast, n: fast, msSum: 800 * fast, lastMs: 800 });
  }
  return facts;
}
assert.strictEqual(E.tableState(fillTable(4, 2), 4), "mastered");
assert.strictEqual(E.tableState(fillTable(4, 1), 4), "progress", "one fast correct is not mastery");
var started = E.applyResult({}, { a: 5, b: 1, key: "5x1" }, { correct: true, fast: true, ms: 500 });
assert.strictEqual(E.tableState(started, 5), "progress");
assert.strictEqual(E.tableState(started, 6), "new");
var summary = E.masterySummary(Object.assign(fillTable(4, 2), started));
assert.strictEqual(summary.mastered, 1);
assert.strictEqual(summary.progress, 1);
assert.strictEqual(summary.fresh, 10);
assert.strictEqual(summary.total, 12);

var prog = E.progressCount(started);
assert.strictEqual(prog.done, 1);
assert.strictEqual(prog.total, 144);

assert.strictEqual(E.speedRemaining(1000, 1000), 60000);
assert.strictEqual(E.speedRemaining(1000, 16000), 45000);
assert.strictEqual(E.speedRemaining(1000, 70000), 0);
assert.strictEqual(E.speedRemaining(null, 99999), 60000);
assert.strictEqual(E.speedEnded(1000, 61000), true);
assert.strictEqual(E.speedEnded(1000, 2000), false);
assert.strictEqual(E.speedEnded(null, 99999), false);
assert.strictEqual(E.formatClock(60000), "1:00");
assert.strictEqual(E.formatClock(0), "0:00");
assert.strictEqual(E.formatClock(4500), "0:05");
assert.strictEqual(E.bestSpeed(800, 1200, true), 1200);
assert.strictEqual(E.bestSpeed(1500, 1200, true), 1500);
assert.strictEqual(E.bestSpeed(800, 1200, false), 800);

assert.strictEqual(E.formatMs(800), "0.8s");
assert.strictEqual(E.formatMs(1200), "1.2s");
assert.strictEqual(E.formatScore(2480), "2,480");
assert.deepStrictEqual(E.pushRecent([{ a: 1 }], { a: 2 }, 5).map(function (x) { return x.a; }), [2, 1]);
assert.strictEqual(E.pushRecent([1, 2, 3, 4, 5], 6, 5).length, 5);

assert.strictEqual(E.chartReadout(7, 8), "7 \u00d7 8 = 56");
assert.deepStrictEqual(E.chartCellAction("practice", 7, 8).loadQuestion, { a: 7, b: 8, key: "7x8" });
assert.strictEqual(E.chartCellAction("challenge", 7, 8).loadQuestion, null);
assert.strictEqual(E.chartCellAction("speed", 7, 8).loadQuestion, null);
assert.strictEqual(E.chartHeaderAction("row", 7).label, "7 times table");
assert.strictEqual(E.chartHeaderAction("col", 7).label, "\u00d7 7 column");
assert.strictEqual(E.chartHeaderAction("row", 0), null);

var samples = [1, 18, 36, 54, 72, 90, 108, 126, 144];
var hues = samples.map(function (n) { return E.productColor(n).h; });
for (i = 1; i < hues.length; i++) {
  assert.ok(hues[i] < hues[i - 1], "heat hue warms as the product grows: " + hues.join(","));
}
assert.ok(hues[0] > 150 && hues[0] < 190, "small products are teal");
assert.ok(hues[hues.length - 1] < 20, "144 is red");
assert.ok(hues[4] > 50 && hues[4] < 110, "mid products are yellow-olive");

for (i = 1; i <= 144; i++) {
  var color = E.productColor(i);
  assert.strictEqual(color.text, "#ffffff");
  assert.ok(E.contrast(color.hex, "#ffffff") >= 4.5, i + " " + color.hex + " contrast " + E.contrast(color.hex, "#ffffff"));
}
assert.ok(E.contrast("#c99a4b", "#1a1408") >= 4.5, "gold headers stay readable with dark ink");

var cell = E.heatCell(next, 2, 2);
assert.strictEqual(cell.attempts, 2);
assert.strictEqual(cell.accuracy, 0.5);
assert.ok(cell.avgMs > 0);
assert.strictEqual(E.heatCell({}, 3, 3).accuracy, null);

console.log("engine.test.js: " + samples.map(function (n) {
  var c = E.productColor(n);
  return n + " " + c.hex;
}).join("  "));
console.log("engine.test.js ok");
