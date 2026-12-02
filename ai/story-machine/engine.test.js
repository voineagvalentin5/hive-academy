/* node ai/story-machine/engine.test.js */
var assert = require("assert");
var E = require("./engine.js");

function mulberry(seed) { // the same small generator the pages use
  var a = seed >>> 0;
  return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }

// ---- reading the words ----
assert.deepStrictEqual(E.tokenize("The Cat sat. Is it OK, dad?"), ["the", "cat", "sat", ".", "is", "it", "ok", ",", "dad", "?"]);
assert.deepStrictEqual(E.tokenize("don’t stop well-known"), ["don't", "stop", "well-known"], "curly apostrophes and hyphens stay inside words");
assert.deepStrictEqual(E.tokenize("ăîșț café 3 cats 🐝"), ["ăîșț", "café", "3", "cats"], "other alphabets and numbers are words, emoji are dropped");
assert.deepStrictEqual(E.tokenize(null), []);
assert.deepStrictEqual(E.tokenize(""), []);
assert.ok(E.tokenize(new Array(5000).join("word ")).length <= E.MAX_TEXT / 2, "a very long text is cut off");

// ---- counting ----
var m = E.train("the cat sat. the cat ran. the dog sat");
assert.deepStrictEqual(E.after(m, "the"), [["cat", 2], ["dog", 1]]);
assert.deepStrictEqual(E.after(m, "cat"), [["ran", 1], ["sat", 1]], "ties are in alphabetical order, so the table never changes between runs");
assert.deepStrictEqual(E.after(m, E.START), [["the", 3]], "every sentence starts with 'the'");
assert.deepStrictEqual(E.after(m, "the cat"), [["ran", 1], ["sat", 1]], "it also counts what came after two words");
assert.deepStrictEqual(E.after(m, "sat"), [[".", 2]], "a last sentence with no full stop gets one");
assert.strictEqual(m.sentences, 3);
assert.strictEqual(m.words, 9);
assert.strictEqual(m.unique, 5, "the, cat, sat, ran, dog");
assert.deepStrictEqual(E.after(m, "nothing"), []);
assert.strictEqual(E.train("").sentences, 0);
assert.strictEqual(E.train(", , ,").words, 0);

// ---- boldness ----
assert.strictEqual(E.temperature(0), 0);
assert.ok(E.temperature(1) > 0.35 && E.temperature(100) === 2);
assert.strictEqual(E.temperature(-5), 0);
assert.strictEqual(E.temperature(500), 2, "boldness is capped at 100");
var opts = [["sat", 5], ["ran", 2], ["slept", 2], ["jumped", 1]];
var careful = E.chances(opts, 0);
assert.deepStrictEqual(careful.map(function (c) { return c[1]; }), [1, 0, 0, 0], "Careful always takes the most common word");
[0, 10, 30, 60, 100].forEach(function (b) {
  var c = E.chances(opts, b);
  assert.ok(Math.abs(sum(c.map(function (x) { return x[1]; })) - 1) < 1e-9, "chances add up to 1 at boldness " + b);
  assert.deepStrictEqual(c.map(function (x) { return x[0]; }), ["sat", "ran", "slept", "jumped"], "same order as the counts");
});
var prev = 2;
[1, 20, 40, 60, 80, 100].forEach(function (b) { var top = E.chances(opts, b)[0][1]; assert.ok(top < prev, "the most common word gets less likely as boldness goes up"); prev = top; });
var last = -1;
[1, 20, 40, 60, 80, 100].forEach(function (b) { var low = E.chances(opts, b)[3][1]; assert.ok(low > last, "the rarest word gets more likely as boldness goes up"); last = low; });
var c50 = E.chances(opts, 50);
assert.ok(c50[0][1] > c50[1][1] && c50[1][1] === c50[2][1] && c50[2][1] > c50[3][1], "a word seen more often is more likely");
assert.deepStrictEqual(E.chances([], 50), []);
assert.strictEqual(E.pick([], 50, mulberry(1)), null);

// picking follows the chances
var r = mulberry(2024), tally = { sat: 0, ran: 0, slept: 0, jumped: 0 }, N = 40000;
for (var i = 0; i < N; i++) tally[E.pick(opts, 50, r)]++;
E.chances(opts, 50).forEach(function (c) { assert.ok(Math.abs(tally[c[0]] / N - c[1]) < 0.012, c[0] + " is picked about as often as its chance says"); });
assert.strictEqual(E.pick(opts, 0, mulberry(1)), "sat");
assert.strictEqual(E.pick(opts, 0, function () { return 0.999999; }), "sat", "at Careful the dice do not matter");
assert.strictEqual(E.pick(opts, 100, function () { return 0.9999999; }), "jumped", "a high roll picks the last word");
assert.strictEqual(E.pick(opts, 100, function () { return 0; }), "sat");

// ---- writing ----
var VOCAB = {};
Object.keys(E.CORPORA).forEach(function (id) {
  var model = E.corpusModel(id);
  var vocab = {}; model.tokens.forEach(function (t) { vocab[t] = 1; });
  VOCAB[id] = vocab;
  [1, 2].forEach(function (order) {
    for (var seed = 1; seed <= 12; seed++) {
      var rng = mulberry(seed * 31 + order);
      for (var k = 0; k < 60; k++) {
        var w = E.write(model, { order: order, boldness: [0, 25, 50, 100][k % 4], rng: rng, maxWords: 24 });
        assert.ok(w.words.length > 0, id + ": it always writes something");
        assert.ok(w.words.length <= 25, id + ": it stops");
        assert.ok(/[.!?]$/.test(w.text), id + ": it always ends the sentence");
        assert.ok(w.words.every(function (x) { return vocab[x]; }), id + ": it only uses words it read");
        assert.ok(!w.stuck, id + ": it is never stuck when it picks its own start");
      }
    }
  });
});
var cat = E.corpusModel("cat");
var withStart = E.write(cat, { order: 2, boldness: 40, start: ["the", "cat"], rng: mulberry(5) });
assert.deepStrictEqual(withStart.words.slice(0, 2), ["the", "cat"], "it keeps the words it was given");
var stuck = E.write(cat, { order: 1, boldness: 0, start: ["purple", "elephant"], rng: mulberry(5) });
assert.ok(stuck.stuck && stuck.words.length > 0 && stuck.words.indexOf("purple") < 0, "words it never read are dropped and it starts a fresh sentence");
assert.strictEqual(E.write(E.train(""), { order: 1, boldness: 0, rng: mulberry(1) }).words.length, 0, "a machine that read nothing writes nothing");
assert.strictEqual(E.write(cat, { order: 1, boldness: 50, rng: mulberry(3), maxWords: 3 }).words.length <= 4, true);

// ---- joining words into a sentence ----
assert.strictEqual(E.join(["the", "cat", "sat", "."]), "The cat sat.");
assert.strictEqual(E.join(["hello", ",", "i", "am", "here", ".", "i", "can't", "go", "!"]), "Hello, I am here. I can't go!");
assert.strictEqual(E.join(["what", "?", "yes", "."]), "What? Yes.");
assert.strictEqual(E.join([]), "");
var pc = E.pieces(["the", "cat", ",", "i", "ran", "."]);
assert.deepStrictEqual(pc.map(function (x) { return x.text; }), ["The", "cat", ",", "I", "ran", "."]);
assert.deepStrictEqual(pc.map(function (x) { return x.space; }), [false, true, false, true, true, false], "a space before each word, none before , or .");
assert.deepStrictEqual(pc.map(function (x) { return x.i; }), [0, 1, 2, 3, 4, 5], "each piece remembers which word it is");

// ---- copying ----
var verb = E.train("the cat sat on the mat. the dog ran to the park.");
assert.ok(E.isVerbatim(verb, ["the", "cat", "sat", "on", "the", "mat", "."]));
assert.ok(!E.isVerbatim(verb, ["the", "dog", "sat", "on", "the", "mat", "."]));
assert.strictEqual(E.copiedShare(verb, ["the", "cat", "sat", "on", "the", "mat", "."]), 1);
assert.strictEqual(E.copiedShare(verb, ["the", "dog", "sat", "on", "the", "park", "."]), 0);
assert.strictEqual(E.copiedShare(verb, []), 0);
assert.deepStrictEqual(E.copiedFlags(verb, ["the", "cat", "sat", "on", "a", "hill", "."]), [true, true, true, true, false, false, false], "only the run of four copied words is marked");
assert.deepStrictEqual(E.copiedFlags(verb, ["the", "cat"]), [false, false], "a short line has no run of four");
var half = E.copiedShare(verb, ["the", "cat", "sat", "on", "a", "hill", "."]);
assert.ok(half > 0 && half < 1, "part of a sentence can be copied");

// ---- the lesson claims hold in the data ----
// round 1: "sat" really is what comes after "cat" most often, and "flew" never does
var afterCat = E.after(cat, "cat");
assert.strictEqual(afterCat[0][0], "sat");
assert.ok(afterCat[0][1] > afterCat[1][1], "one clear winner after 'cat'");
assert.ok(!afterCat.some(function (x) { return x[0] === "flew"; }));
["slept", "ran"].forEach(function (w) { assert.ok(afterCat.some(function (x) { return x[0] === w; }), w + " came after cat"); });
var afterDog = E.after(cat, "dog");
assert.ok(afterDog[0][1] > afterDog[1][1], "one clear winner after 'dog' too");
assert.ok(E.after(cat, "the").length >= 6, "after 'the' there are many choices");

// round 2: Careful gives the same start every time, Bold does not
for (var seed = 1; seed <= 25; seed++) {
  var rr = mulberry(seed), carefulSet = {}, boldSet = {};
  for (var j = 0; j < 5; j++) carefulSet[E.write(cat, { order: 1, boldness: 0, start: ["the", "cat"], rng: rr, maxWords: 14 }).text] = 1;
  assert.strictEqual(Object.keys(carefulSet).length, 1, "Careful: 5 starts, all the same (seed " + seed + ")");
}
var enoughVariety = 0;
for (var seed2 = 1; seed2 <= 100; seed2++) {
  var r3 = mulberry(seed2 * 17), set3 = {};
  for (var j2 = 0; j2 < 5; j2++) set3[E.write(cat, { order: 1, boldness: 100, start: ["the", "cat"], rng: r3, maxWords: 14 }).text] = 1;
  if (Object.keys(set3).length >= 3) enoughVariety++;
}
assert.ok(enoughVariety >= 90, "Bold: at least 3 different starts out of 5, almost every time (" + enoughVariety + " of 100)");
// Careful with a short memory goes round in circles (the lesson says so)
var circle = E.write(cat, { order: 1, boldness: 0, start: ["the", "cat"], rng: mulberry(1), maxWords: 14 });
assert.ok(circle.words.length >= 14 && circle.text.indexOf("cat sat on the cat sat") >= 0, "Careful with 1 word of memory repeats itself: " + circle.text);

// round 3: a longer memory makes more sense and copies more
var SENSE = /^the (cat|dog)( and the (cat|dog))? (sat|slept|ran|jumped|played) (on|in|by|to) the (mat|bed|sofa|door|sun|park)\.$|^the (sun|park|bed|door) was (warm|big|soft|open)\.$/;
function memoryStats(order) {
  var rng = mulberry(77), n = 3000, verbatim = 0, sensible = 0, copied = 0;
  for (var i = 0; i < n; i++) {
    var w = E.write(cat, { order: order, boldness: 50, rng: rng, maxWords: 24 });
    if (E.isVerbatim(cat, w.words)) verbatim++;
    if (SENSE.test(w.text.toLowerCase())) sensible++;
    copied += E.copiedShare(cat, w.words);
  }
  return { verbatim: verbatim / n, sense: sensible / n, copied: copied / n };
}
var m1 = memoryStats(1), m2 = memoryStats(2);
assert.ok(m2.sense > m1.sense + 0.25, "2 words of memory make more sense: " + m1.sense.toFixed(2) + " -> " + m2.sense.toFixed(2));
assert.ok(m2.verbatim > m1.verbatim + 0.25, "and copy whole sentences more: " + m1.verbatim.toFixed(2) + " -> " + m2.verbatim.toFixed(2));
assert.ok(m2.copied > m1.copied + 0.2, "and copy more words: " + m1.copied.toFixed(2) + " -> " + m2.copied.toFixed(2));

// round 4: two machines, same two words, different books
var pirate = E.corpusModel("pirate"), space = E.corpusModel("space");
var pOpts = E.options(pirate, [E.START, "the", "ship"], 2).map(function (x) { return x[0]; });
var sOpts = E.options(space, [E.START, "the", "ship"], 2).map(function (x) { return x[0]; });
assert.ok(pOpts.length >= 3 && sOpts.length >= 3, "each machine has a few choices after 'the ship'");
assert.ok(pOpts.every(function (w) { return sOpts.indexOf(w) < 0; }), "and they share none of them: " + pOpts + " | " + sOpts);
var rp = mulberry(8), rs = mulberry(9), pSet = {}, sSet = {};
for (var q = 0; q < 200; q++) {
  pSet[E.write(pirate, { order: 2, boldness: 60, start: ["the", "ship"], rng: rp }).text] = 1;
  sSet[E.write(space, { order: 2, boldness: 60, start: ["the", "ship"], rng: rs }).text] = 1;
}
Object.keys(pSet).forEach(function (t) { assert.ok(!sSet[t], "the pirate machine never writes what the space machine writes: " + t); });
assert.ok(!/\b(moon|dust|planet|stars)\b/i.test(Object.keys(pSet).join(" ")), "the pirate machine never uses space words");
assert.ok(!/\b(storm|rocks|waves|deck|island|gold)\b/i.test(Object.keys(sSet).join(" ")), "the space machine never uses pirate words");

// round 5: sounds that sound right and are not
assert.strictEqual(E.soundTruth(["the", "cow", "makes", "a", "loud", "moo", "."]), "true");
assert.strictEqual(E.soundTruth(["the", "cow", "makes", "a", "loud", "quack", "."]), "false");
assert.strictEqual(E.soundTruth(["the", "cat", "sat", "."]), null);
assert.strictEqual(E.soundTruth(["the", "hen", "makes", "a", "loud", "cluck", "."]), null, "an animal it does not know is not judged");
assert.strictEqual(E.soundTruth(["the", "constructor", "makes", "a", "loud", "moo", "."]), null, "words like 'constructor' are not animals");
var sounds = E.corpusModel("sounds");
var rsnd = mulberry(4), falseCount = 0, trueCount = 0, total = 3000;
for (var z = 0; z < total; z++) {
  var sw = E.write(sounds, { order: 2, boldness: 50, rng: rsnd });
  var t = E.soundTruth(sw.words);
  assert.ok(t === "true" || t === "false", "every sentence from the sounds machine can be judged: " + sw.text);
  if (t === "false") falseCount++; else trueCount++;
}
assert.ok(falseCount / total > 0.7 && falseCount / total < 0.92, "most sentences with a 2-word memory are not true: " + (falseCount / total).toFixed(2));
assert.ok(trueCount > 0, "and some are true");
Object.keys(E.SOUNDS).forEach(function (a) {
  assert.ok(E.CORPORA.sounds.indexOf("the " + a + " makes a loud " + E.SOUNDS[a] + ".") >= 0, "the machine read the true sentence for the " + a);
});

// round 6: your own words
assert.ok(E.readable(E.SAMPLE), "the sample is long enough");
assert.ok(E.train(E.SAMPLE).words >= E.MIN_OWN_WORDS);
assert.ok(!E.readable("the cat sat. the dog ran."), "a few words are not enough to read");
assert.ok(!E.readable("... ??? !!!"), "no words, nothing to read");
var own = E.train(E.SAMPLE);
var seen = {}; own.tokens.forEach(function (t) { seen[t] = 1; });
for (var s2 = 1; s2 <= 40; s2++) {
  var ow = E.write(own, { order: 1 + (s2 % 2), boldness: 50, rng: mulberry(s2), maxWords: 20 });
  assert.ok(ow.words.length > 0 && ow.words.every(function (x) { return seen[x]; }), "it only uses words from your text");
}
var tiny = E.train("a b c d e f g h i j k l m n o p q r s t u v w x y z");
assert.ok(E.write(tiny, { order: 2, boldness: 100, rng: mulberry(1) }).words.length > 0, "even a strange text gives something");

// ---- the rounds have everything the page needs ----
var ids = {};
E.ROUNDS.forEach(function (rd) {
  assert.ok(!ids[rd.id], "unique id " + rd.id); ids[rd.id] = 1;
  ["title", "story", "question", "guessLegend", "tryText", "hint"].forEach(function (k) { assert.ok(rd[k] && rd[k].length > 8, rd.id + " has " + k); });
  var vals = rd.options.map(function (o) { return o[0]; });
  assert.strictEqual(new Set(vals).size, vals.length, rd.id + " guesses are different");
  assert.ok(vals.length === 4, rd.id + " offers four guesses");
  assert.ok(vals.indexOf(rd.answer) >= 0, rd.id + " offers the right guess");
  assert.strictEqual(rd.explain.length, 3, rd.id + " has three ways to say why");
  assert.strictEqual(rd.explain.filter(function (e) { return e[0] === rd.right; }).length, 1, rd.id + " has exactly one right reason");
  rd.explain.forEach(function (e) { assert.ok(e[1].length > 15 && e[2].length > 15, rd.id + " explanation words"); });
});
assert.strictEqual(E.ROUNDS.length, 6);

// ---- the right guess and the right reason are not always in the same place ----
var guessAt = E.ROUNDS.map(function (rd) { return rd.options.map(function (o) { return o[0]; }).indexOf(rd.answer) + 1; });
var reasonAt = E.ROUNDS.map(function (rd) { return rd.explain.map(function (e) { return e[0]; }).indexOf(rd.right) + 1; });
assert.ok(new Set(guessAt).size >= 3, "the right guess moves around: " + guessAt.join(","));
assert.strictEqual(new Set(reasonAt).size, 3, "the right reason takes every place: " + reasonAt.join(","));
assert.ok(guessAt.some(function (p, i) { return i > 0 && p !== guessAt[i - 1]; }) && reasonAt.some(function (p, i) { return i > 0 && p !== reasonAt[i - 1]; }), "and it changes from one round to the next");
assert.ok(E.ROUNDS.every(function (rd) { return rd.options.length === 4 && rd.explain.length === 3; }), "moving them loses nothing");

console.log("story-machine engine.test.js ok (" + E.ROUNDS.length + " rounds)");
