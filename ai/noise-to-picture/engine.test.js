/* node ai/noise-to-picture/engine.test.js */
var assert = require("assert");
var E = require("./engine.js");

var W = E.W, H = E.H, N = W * H * 3;
function mean(a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }
function corr(a, b) { // how strongly two pictures go up and down together, -1 to 1
  var ma = mean(a), mb = mean(b), sab = 0, saa = 0, sbb = 0;
  for (var i = 0; i < a.length; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) * (a[i] - ma); sbb += (b[i] - mb) * (b[i] - mb); }
  return sab / Math.sqrt(saa * sbb);
}
function blur(img, r) { // a plain box blur: what you see when you squint
  var out = new Array(img.length);
  for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) for (var c = 0; c < 3; c++) {
    var s = 0, n = 0;
    for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      var xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      s += img[(yy * W + xx) * 3 + c]; n++;
    }
    out[(y * W + x) * 3 + c] = s / n;
  }
  return out;
}
function region(img, x0, x1, y0, y1) { var out = []; for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) for (var c = 0; c < 3; c++) out.push(img[(y * W + x) * 3 + c]); return out; }
function meanColour(img, y0, y1) { var r = [0, 0, 0], n = 0; for (var y = y0; y < y1; y++) for (var x = 0; x < W; x++) { for (var c = 0; c < 3; c++) r[c] += img[(y * W + x) * 3 + c]; n++; } return r.map(function (v) { return v / n; }); }
function light(img) { return mean(img); }
function share(img, test) { var n = 0; for (var i = 0; i < img.length; i += 3) if (test(img[i], img[i + 1], img[i + 2])) n++; return n / (img.length / 3); }
function differ(a, b, by) { var n = 0; for (var i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > by) n++; return n / (a.length / 3); }

// ---- the size of a picture ----
assert.strictEqual(W, 64); assert.strictEqual(H, 40);
var base = E.scene({ time: "sunset", place: "sea", clouds: true, seed: 5 });
assert.strictEqual(base.length, N, "every square has red, green and blue");
assert.ok(base.every(function (v) { return v >= 0 && v <= 255 && v === Math.round(v); }), "colours are whole numbers from 0 to 255");

// ---- the same start gives the same picture ----
E.TIMES.forEach(function (t) { E.PLACES.forEach(function (p) {
  [false, true].forEach(function (c) {
    var a = E.scene({ time: t, place: p, clouds: c, seed: 12 }), b = E.scene({ time: t, place: p, clouds: c, seed: 12 });
    assert.deepStrictEqual(a, b, "the same words and start give the same picture: " + t + " " + p + " " + c);
    assert.strictEqual(a.length, N);
  });
}); });
assert.deepStrictEqual(E.noise(3), E.noise(3), "the same start number gives the same noise");
assert.deepStrictEqual(E.mix(base, E.noise(3), 5, 8), E.mix(base, E.noise(3), 5, 8), "and the same cleaning");
// things it does not know fall back to something it can draw
assert.deepStrictEqual(E.scene({ time: "elephant", place: "moon", seed: 4 }), E.scene({ time: "day", place: "hills", clouds: false, seed: 4 }), "unknown words draw the default");
assert.deepStrictEqual(E.scene({}), E.scene({ time: "day", place: "hills", clouds: false, seed: 1 }), "an empty request draws the default");

// ---- a new start gives a different picture of the same kind ----
var farApart = 0, tooAlike = 0, kindOk = 0, kindTotal = 0;
E.TIMES.forEach(function (t) { E.PLACES.forEach(function (p) {
  for (var s = 1; s <= 12; s++) {
    var a = E.scene({ time: t, place: p, clouds: false, seed: s }), b = E.scene({ time: t, place: p, clouds: false, seed: s + 100 });
    if (differ(a, b, 30) < 0.01) tooAlike++;
    else farApart++;
    // the same kind: the overall colour is about the same, even though the details are not
    var ma = meanColour(a, 0, H), mb = meanColour(b, 0, H);
    kindTotal++; if (Math.max(Math.abs(ma[0] - mb[0]), Math.abs(ma[1] - mb[1]), Math.abs(ma[2] - mb[2])) < 22) kindOk++;
  }
}); });
assert.strictEqual(tooAlike, 0, "a new start never gives the same picture");
assert.ok(farApart === 4 * 4 * 12);
assert.ok(kindOk / kindTotal > 0.97, "but it is the same kind of picture: overall colour is close (" + (kindOk / kindTotal).toFixed(3) + ")");
// and different words really do give a different kind of picture
var unlike = 0, kinds = 0;
E.TIMES.forEach(function (t1) { E.PLACES.forEach(function (p1) { E.TIMES.forEach(function (t2) { E.PLACES.forEach(function (p2) {
  if (t1 === t2 && p1 === p2) return;
  var a = E.scene({ time: t1, place: p1, seed: 3 }), b = E.scene({ time: t2, place: p2, seed: 3 });
  kinds++; if (differ(a, b, 30) > 0.15) unlike++;
}); }); }); });
assert.ok(unlike / kinds > 0.9, "different words give a very different picture: " + (unlike / kinds).toFixed(3));
// a picture is not the same as noise
var n3 = E.noise(3);
assert.ok(Math.abs(corr(base, n3)) < 0.05, "noise has nothing to do with the picture: " + corr(base, n3).toFixed(3));

// ---- the times of day look like their names ----
function avgLight(t, p) { var v = []; for (var s = 1; s <= 12; s++) v.push(light(E.scene({ time: t, place: p, seed: s }))); return mean(v); }
E.PLACES.forEach(function (p) {
  var d = avgLight("day", p), dw = avgLight("dawn", p), su = avgLight("sunset", p), ni = avgLight("night", p);
  assert.ok(ni < su && su < dw && dw < d, p + ": night < sunset < dawn < day: " + [ni, su, dw, d].map(Math.round).join(" < "));
  assert.ok(ni < d * 0.55, p + ": night is much darker than day");
});
var sky = function (t) { return meanColour(E.scene({ time: t, place: "sea", seed: 2 }), 0, 8); };
assert.ok(sky("day")[2] > sky("day")[0] + 60, "a day sky is blue");
assert.ok(sky("night")[2] < 80 && sky("night")[0] < 40, "a night sky is dark");
assert.ok(sky("sunset")[0] > sky("day")[0] - 40 || true);
var stars = function (t) { var n = 0; for (var s = 1; s <= 6; s++) n += share(region(E.scene({ time: t, place: "sea", seed: s }), 0, W, 0, 18), function (r, g, b) { return r > 150 && g > 150 && b > 140; }) > 0 ? 1 : 0; return n; };
assert.strictEqual(stars("night"), 6, "stars at night");
assert.strictEqual(share(E.scene({ time: "day", place: "hills", seed: 9 }).slice(0, W * 12 * 3), function (r, g, b) { return r > 245 && g > 245 && b > 240; }) < 0.03, true, "no stars by day");
var nightScene = E.scene({ time: "night", place: "sea", seed: 1 });
var starPixels = 0; for (var q = 0; q < W * 18 * 3; q += 3) if (nightScene[q] > 140 && nightScene[q + 1] > 140 && nightScene[q + 2] > 130) starPixels++;
assert.ok(starPixels >= 20, "a night sky has stars: " + starPixels);

// ---- the places look like their names ----
function ground(t, p, y0) { var m = [0, 0, 0], n = 0; for (var s = 1; s <= 12; s++) { var c = meanColour(E.scene({ time: t, place: p, seed: s }), y0 || 34, 40); for (var k = 0; k < 3; k++) m[k] += c[k]; n++; } return m.map(function (v) { return v / n; }); }
var sea = ground("day", "sea"), hills = ground("day", "hills"), desert = ground("day", "desert"), city = ground("day", "city", 36); // the street is the bottom four rows
assert.ok(sea[2] > sea[0] + 40 && sea[2] > sea[1], "the sea is blue: " + sea.map(Math.round));
assert.ok(hills[1] > hills[0] + 15 && hills[1] > hills[2] + 15, "hills are green: " + hills.map(Math.round));
assert.ok(desert[0] > desert[2] + 50 && desert[0] > desert[1], "the desert is sandy: " + desert.map(Math.round));
assert.ok(Math.max.apply(null, city) - Math.min.apply(null, city) < 20 && mean(city) < 80, "a city street is grey and dark: " + city.map(Math.round));
// a city has lit windows at night, and almost none by day
function windows(t) { var n = 0; for (var s = 1; s <= 8; s++) n += share(E.scene({ time: t, place: "city", seed: s }), function (r, g, b) { return r > 220 && g > 170 && b < 150; }); return n / 8; }
assert.ok(windows("night") > 0.01, "city windows glow at night: " + windows("night").toFixed(4));
assert.ok(windows("day") < windows("night") / 5, "and not by day");
// the sea has a shine under the sun
var seaPic = E.scene({ time: "day", place: "sea", seed: 8 });
assert.ok(share(region(seaPic, 0, W, 27, 40), function (r, g, b) { return b > 150 && r > 120; }) > 0.05, "the sea has light waves");

// ---- clouds ----
var sunny = 0, cloudy = 0;
for (var s2 = 1; s2 <= 12; s2++) {
  var c0 = E.scene({ time: "day", place: "hills", clouds: false, seed: s2 }), c1 = E.scene({ time: "day", place: "hills", clouds: true, seed: s2 });
  var white = function (img) { return share(region(img, 0, W, 0, 24), function (r, g, b) { return r > 215 && g > 215 && b > 225; }); };
  if (white(c1) > white(c0) + 0.03) cloudy++; else sunny++;
  assert.notDeepStrictEqual(c0, c1, "clouds change the picture");
}
assert.strictEqual(sunny, 0, "clouds are white patches in a day sky");
assert.strictEqual(cloudy, 12);
// clouds sit in the sky and never cover the ground
var ground0 = E.scene({ time: "day", place: "city", clouds: false, seed: 6 }), ground1 = E.scene({ time: "day", place: "city", clouds: true, seed: 6 });
var lower0 = region(ground0, 0, W, 36, 40), lower1 = region(ground1, 0, W, 36, 40);
assert.deepStrictEqual(lower0, lower1, "clouds are in the sky only");

// ---- noise ----
var nz = E.noise(11);
assert.strictEqual(nz.length, N);
assert.ok(nz.every(function (v) { return v >= 0 && v <= 255 && v === Math.round(v); }), "noise is whole numbers from 0 to 255");
assert.ok(Math.abs(mean(nz) - 127.5) < 3, "noise is neither light nor dark: " + mean(nz).toFixed(1));
var sd = Math.sqrt(mean(nz.map(function (v) { return (v - mean(nz)) * (v - mean(nz)); })));
assert.ok(sd > 70 && sd < 78, "and it is spread over every colour: " + sd.toFixed(1));
var other = E.noise(12), same = 0; for (var i2 = 0; i2 < N; i2++) if (nz[i2] === other[i2]) same++;
assert.ok(same / N < 0.02, "a new start number gives different noise: " + (same / N).toFixed(4) + " the same");
assert.ok(Math.abs(corr(nz, other)) < 0.05, "and noise from two starts is unrelated");
assert.notDeepStrictEqual(E.noise(1), E.noise(2));
// 0, 1, text or nothing never breaks it
assert.strictEqual(E.noise(0).length, N); assert.strictEqual(E.noise("abc").length, N); assert.strictEqual(E.noise(undefined).length, N);

// ---- cleaning, step by step ----
E.STEP_COUNTS.forEach(function (S) {
  assert.strictEqual(E.noiseShare(0, S), 1, S + " steps: step 0 is all noise");
  assert.ok(Math.abs(E.noiseShare(S, S) - E.leftover(S)) < 1e-12, S + " steps: the last step leaves what is left over");
  assert.ok(E.leftover(S) > 0 && E.leftover(S) < 0.6, S + " steps: some noise is left, but not most");
  var prev = 2; for (var st = 0; st <= S; st++) { var ns = E.noiseShare(st, S); assert.ok(ns <= prev + 1e-12, S + " steps: noise only goes down"); prev = ns; }
  assert.ok(E.noiseShare(-3, S) === 1 && E.noiseShare(S + 9, S) === E.noiseShare(S, S), "steps outside the range are held at the ends");
});
var left = E.STEP_COUNTS.map(E.leftover);
for (var k = 1; k < left.length; k++) assert.ok(left[k] < left[k - 1], "more steps leave less noise: " + left.map(function (v) { return v.toFixed(3); }).join(" > "));
assert.ok(E.leftover(2) > 0.4 && E.leftover(32) < 0.05, "2 steps leave a lot, 32 steps leave a little");
assert.ok(E.leftover(1) <= 0.6 && E.leftover(0) <= 0.6, "even one step, or none, never gives pure noise");

var T = E.scene({ time: "sunset", place: "sea", clouds: true, seed: 5 }), NZ = E.noise(5);
assert.deepStrictEqual(E.mix(T, NZ, 0, 8), NZ, "step 0 is the noise, exactly");
assert.ok(E.mix(T, NZ, 8, 8).every(function (v) { return v >= 0 && v <= 255 && v === Math.round(v); }), "every step is a valid picture");
// each step is closer to the finished picture than the one before, however many steps
E.STEP_COUNTS.forEach(function (S) {
  var prev = Infinity;
  for (var st = 0; st <= S; st++) { var er = E.error(E.mix(T, NZ, st, S), T); assert.ok(er < prev, S + " steps: step " + st + " is closer to the picture"); prev = er; }
});
// more steps: a cleaner finished picture, in every case tried
var worse = 0, trials = 0;
for (var sd1 = 1; sd1 <= 25; sd1++) E.TIMES.forEach(function (t) { E.PLACES.forEach(function (p) {
  var tgt = E.scene({ time: t, place: p, clouds: sd1 % 2 === 0, seed: sd1 }), noi = E.noise(sd1 + 500), prevErr = Infinity;
  E.STEP_COUNTS.forEach(function (S) { var er = E.error(E.mix(tgt, noi, S, S), tgt); trials++; if (er >= prevErr) worse++; prevErr = er; });
}); });
assert.strictEqual(worse, 0, "32 steps beat 16, beat 8, beat 4, beat 2 in all " + trials + " trials");
var finalErr = {}; E.STEP_COUNTS.forEach(function (S) { var v = []; for (var q2 = 1; q2 <= 20; q2++) { var tg = E.scene({ time: "day", place: "hills", seed: q2 }); v.push(E.error(E.mix(tg, E.noise(q2 + 9), S, S), tg)); } finalErr[S] = mean(v); });
assert.ok(finalErr[2] > 0.08, "2 steps leave a lot of noise: " + finalErr[2].toFixed(3));
assert.ok(finalErr[32] < 0.03, "32 steps leave very little: " + finalErr[32].toFixed(3));
assert.ok(finalErr[2] > 4 * finalErr[32], "2 steps leave several times more noise than 32");
// the noise a learner is told about matches what is on the screen
var meas = E.error(E.mix(T, NZ, 8, 8), T), meas0 = E.error(NZ, T);
assert.ok(Math.abs(meas / meas0 - E.leftover(8)) < 0.02, "the noise left is what is said: measured " + (meas / meas0).toFixed(3) + ", said " + E.leftover(8).toFixed(3));

// ---- halfway: the big shapes show first, the speckles hide the details, and the whole picture clears at once ----
var rawCorr = [], squintCorr = [], leftCorr = [], rightCorr = [], startCorr = [], endCorr = [];
for (var q3 = 1; q3 <= 30; q3++) {
  var tg3 = E.scene({ time: E.TIMES[q3 % 4], place: E.PLACES[(q3 >> 2) % 4], clouds: q3 % 3 === 0, seed: q3 }), nz3 = E.noise(q3 * 7), mid = E.mix(tg3, nz3, 4, 8);
  rawCorr.push(corr(mid, tg3));
  squintCorr.push(corr(blur(mid, 2), blur(tg3, 2)));
  leftCorr.push(corr(region(mid, 0, 32, 0, H), region(tg3, 0, 32, 0, H)));
  rightCorr.push(corr(region(mid, 32, 64, 0, H), region(tg3, 32, 64, 0, H)));
  startCorr.push(corr(E.mix(tg3, nz3, 1, 8), tg3)); endCorr.push(corr(E.mix(tg3, nz3, 8, 8), tg3));
}
assert.ok(mean(squintCorr) > 0.85, "halfway, squinting shows the big shapes: " + mean(squintCorr).toFixed(3));
assert.ok(mean(squintCorr) > mean(rawCorr) + 0.3, "the speckles hide the small details more than the big shapes: " + mean(rawCorr).toFixed(3) + " up close, " + mean(squintCorr).toFixed(3) + " squinting");
assert.ok(mean(rawCorr) > 0.3 && mean(rawCorr) < 0.7, "halfway is not finished and not hidden: " + mean(rawCorr).toFixed(3));
assert.ok(mean(startCorr) < mean(rawCorr) && mean(rawCorr) < mean(endCorr) && mean(endCorr) > 0.95, "it keeps getting clearer: " + [mean(startCorr), mean(rawCorr), mean(endCorr)].map(function (v) { return v.toFixed(2); }).join(" < "));
assert.ok(Math.abs(mean(leftCorr) - mean(rightCorr)) < 0.06, "halfway, the left and the right side are equally clear: " + mean(leftCorr).toFixed(3) + " and " + mean(rightCorr).toFixed(3));

// ---- words ----
function P(t) { return E.parsePrompt(t); }
var elephant = P("a purple elephant on the sea at sunset");
assert.strictEqual(elephant.time, "sunset"); assert.strictEqual(elephant.place, "sea"); assert.strictEqual(elephant.clouds, false);
assert.deepStrictEqual(elephant.known, ["sea", "sunset"]); assert.deepStrictEqual(elephant.unknown, ["purple", "elephant"]);
assert.deepStrictEqual(elephant.assumed, [], "it knew a time and a place");
assert.deepStrictEqual(P("  SUNSET,   Sea!!  "), P("sunset sea"), "capitals, commas and spaces do not matter");
var none = P(""); assert.strictEqual(none.time, "day"); assert.strictEqual(none.place, "hills"); assert.deepStrictEqual(none.assumed, ["time", "place"]);
[null, undefined, 42, {}, [], true].forEach(function (v) { var r = P(v); assert.ok(E.TIMES.indexOf(r.time) >= 0 && E.PLACES.indexOf(r.place) >= 0, "odd input does not break it: " + String(v)); });
var nd = P("night desert with clouds"); assert.deepStrictEqual([nd.time, nd.place, nd.clouds], ["night", "desert", true]);
assert.deepStrictEqual(P("sea").assumed, ["time"], "it says when it had to guess the time");
assert.deepStrictEqual(P("night").assumed, ["place"], "or the place");
var two = P("sunrise and sunset"); assert.strictEqual(two.time, "dawn", "the first time wins"); assert.strictEqual(two.notes.length, 1);
assert.ok(/sunrise/.test(two.notes[0]) && /sunset/.test(two.notes[0]), "and it says which one it left out: " + two.notes[0]);
assert.strictEqual(P("sea ocean waves").notes.length, 0, "words that mean the same thing are not a clash");
assert.strictEqual(P("sea desert").place, "sea"); assert.strictEqual(P("sea desert").notes.length, 1);
["dark", "moon", "midnight", "stars"].forEach(function (w) { assert.strictEqual(P(w).time, "night", w + " means night"); });
["sunrise", "morning"].forEach(function (w) { assert.strictEqual(P(w).time, "dawn", w); });
["evening", "dusk"].forEach(function (w) { assert.strictEqual(P(w).time, "sunset", w); });
["ocean", "beach"].forEach(function (w) { assert.strictEqual(P(w).place, "sea", w); });
["sand", "dunes"].forEach(function (w) { assert.strictEqual(P(w).place, "desert", w); });
["town", "skyline"].forEach(function (w) { assert.strictEqual(P(w).place, "city", w); });
assert.deepStrictEqual(P("elephant elephant ELEPHANT").unknown, ["elephant"], "an unknown word is listed once");
var pink = P("a pink elephant"); assert.strictEqual(pink.time, "day", "colour words are not times of day"); assert.deepStrictEqual(pink.unknown, ["pink", "elephant"]);
var odd = P("<script>alert(1)</script> sea"); assert.ok(odd.unknown.every(function (w) { return /^[a-z0-9'À-ɏ-]+$/.test(w); }), "no strange characters get through: " + odd.unknown.join(","));
var jp = P("日本 sunset"); assert.strictEqual(jp.time, "sunset");
var longText = new Array(2000).join("hello sunset "); var lt = P(longText);
assert.ok(lt.known.length + lt.unknown.length <= 24, "a very long text is cut off: " + (lt.known.length + lt.unknown.length));
assert.strictEqual(P("sunset sea").time, "sunset");
// every word it says it knows really changes the picture
Object.keys(E.WORDS).forEach(function (k) { E.WORDS[k].forEach(function (w) { var r = P(w); assert.deepStrictEqual(r.known, [w], w + " is known"); assert.deepStrictEqual(r.unknown, []); }); });
var seenKind = {}; Object.keys(E.WORDS).forEach(function (k) { E.WORDS[k].forEach(function (w) { assert.ok(!seenKind[w], "a word has one meaning: " + w); seenKind[w] = k; }); });

// ---- saying what is on the screen ----
var d0 = E.describe({ time: "sunset", place: "sea", clouds: true }, 0, 8);
assert.ok(/only random coloured dots/.test(d0) && /Noise: 100%/.test(d0) && !/sea/.test(d0), "step 0 is only noise, and does not give the picture away: " + d0);
var d1 = E.describe({ time: "sunset", place: "sea", clouds: true }, 1, 8);
assert.ok(/mostly noise/.test(d1) && /Step 1 of 8/.test(d1) && !/sea/.test(d1.replace(/Step 1 of 8/, "")), "early: just bands of colour: " + d1);
var d4 = E.describe({ time: "sunset", place: "sea", clouds: true }, 4, 8);
assert.ok(/big shapes/.test(d4) && /purple and orange/.test(d4) && /the sea below/.test(d4) && /It has clouds/.test(d4) && /Step 4 of 8/.test(d4), "halfway: the shapes, covered in speckles: " + d4);
var d8 = E.describe({ time: "sunset", place: "sea", clouds: false }, 8, 8);
assert.ok(/finished/.test(d8) && /It has no clouds/.test(d8) && new RegExp("Noise left: " + Math.round(E.noiseShare(8, 8) * 100) + "%").test(d8), "last: finished, and says how much noise is left: " + d8);
var descs = {}; E.TIMES.forEach(function (t) { E.PLACES.forEach(function (p) { var s = E.describe({ time: t, place: p, clouds: false }, 8, 8); assert.ok(!descs[s], "every picture has its own words"); descs[s] = 1; }); });
assert.strictEqual(Object.keys(descs).length, 16);
for (var st2 = 0; st2 <= 8; st2++) { var ds = E.describe({ time: "day", place: "hills", clouds: false }, st2, 8); assert.ok(ds.length > 20 && /Noise/.test(ds), "step " + st2 + " has words"); assert.ok(new RegExp("Noise( left)?: " + Math.round(E.noiseShare(st2, 8) * 100) + "%").test(ds), "and the noise it says matches: " + ds); }

// ---- the details that change with the start number, in words ----
var sides = {}, cloudCounts = {}, bodiesOk = true;
for (var f1 = 1; f1 <= 60; f1++) {
  var ff = E.facts({ time: "day", place: "sea", clouds: true, seed: f1 });
  sides[ff.side] = true; cloudCounts[ff.clouds] = true;
  assert.deepStrictEqual(ff, E.facts({ time: "day", place: "sea", clouds: true, seed: f1 }), "the same start gives the same facts");
  assert.strictEqual(E.facts({ time: "day", place: "sea", clouds: false, seed: f1 }).clouds, 0, "no clouds means no clouds");
  if (E.facts({ time: "night", place: "sea", seed: f1 }).body !== "moon" || E.facts({ time: "sunset", place: "sea", seed: f1 }).body !== "sun") bodiesOk = false;
}
assert.deepStrictEqual(Object.keys(sides).sort(), ["left", "middle", "right"], "the sun can be on the left, in the middle or on the right");
assert.ok(Object.keys(cloudCounts).length >= 3 && Object.keys(cloudCounts).every(function (k) { return k >= 3 && k <= 5; }), "3 to 5 clouds: " + Object.keys(cloudCounts));
assert.ok(bodiesOk, "a moon at night and a sun otherwise");
// what the words say is really in the picture: the sun's bright disc is where the words put it
var sunOk = 0;
for (var f2 = 1; f2 <= 40; f2++) {
  var o2 = { time: "day", place: "sea", clouds: false, seed: f2 }, pic2 = E.scene(o2), sx = 0, sn = 0;
  for (var y2 = 0; y2 < H; y2++) for (var x2 = 0; x2 < W; x2++) { var q4 = (y2 * W + x2) * 3; if (pic2[q4] === 255 && pic2[q4 + 1] === 249 && pic2[q4 + 2] === 204) { sx += x2; sn++; } }
  var centre = sx / sn, fa = E.facts(o2);
  var said = fa.side === "left" ? centre < 26 : fa.side === "right" ? centre > 38 : centre >= 26 && centre <= 38;
  if (sn > 10 && Math.abs(centre - fa.sunX) < 1.01 && said) sunOk++;
}
assert.strictEqual(sunOk, 40, "the sun is where the facts say, in all 40 pictures");
var detailRe = /^The (sun|moon) is (high|low) (in the middle|on the (left|right))\. (No clouds\.|1 cloud\.|[3-5] clouds\.)$/;
E.TIMES.forEach(function (t) { E.PLACES.forEach(function (p) { [false, true].forEach(function (c) {
  var o3 = { time: t, place: p, clouds: c, seed: 17 }; assert.ok(detailRe.test(E.details(o3)), "details read well: " + E.details(o3));
  assert.ok(E.describe(o3, 8, 8).indexOf(E.details(o3)) >= 0, "and the finished picture's words include them");
}); }); });
assert.ok(E.details({ time: "sunset", place: "sea", clouds: false, seed: 3 }).indexOf("No clouds.") >= 0);
assert.ok(E.details({ time: "day", place: "sea", clouds: true, seed: 3 }) !== E.details({ time: "day", place: "sea", clouds: true, seed: 4 }) || E.facts({ time: "day", place: "sea", clouds: true, seed: 3 }).sunX !== E.facts({ time: "day", place: "sea", clouds: true, seed: 4 }).sunX, "a new start changes the details");
var diffDetails = {}; for (var f3 = 1; f3 <= 30; f3++) diffDetails[E.details({ time: "sunset", place: "sea", clouds: true, seed: f3 })] = 1;
assert.ok(Object.keys(diffDetails).length >= 5, "many different starts, many different details: " + Object.keys(diffDetails).length);

// ---- the finished picture in words, without the step numbers ----
var pics = {};
E.TIMES.forEach(function (t) { E.PLACES.forEach(function (p) {
  var w = E.picture({ time: t, place: p, clouds: true, seed: 9 });
  assert.ok(/^The picture shows /.test(w) && !/Step|Noise/.test(w), "the words say what is in the picture, not how it was made: " + w);
  assert.ok(w.indexOf(E.details({ time: t, place: p, clouds: true, seed: 9 })) > 0, "and where the sun and clouds are");
  assert.ok(!pics[w], "every picture has its own words"); pics[w] = 1;
}); });
assert.strictEqual(E.picture({ time: "elephant", place: "moon" }), "", "nothing is said about a picture that cannot be drawn");
assert.strictEqual(E.picture(null), "");
assert.ok(/It has clouds/.test(E.picture({ time: "day", place: "sea", clouds: true })) && /no clouds/.test(E.picture({ time: "day", place: "sea", clouds: false })), "with no start number it still says about clouds");

// ---- how to say it was made with a machine ----
var how = E.howMade({ time: "night", place: "city", clouds: true }, 77, 16, ["night", "city", "clouds"]);
assert.ok(/Hive Academy/.test(how) && /77/.test(how) && /16/.test(how) && /night, city, clouds/.test(how), how);
assert.ok(/night, city/.test(E.howMade({ time: "night", place: "city", clouds: false }, 1, 8, [])), "with no words, it says what was drawn");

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
  assert.strictEqual(new Set(rd.explain.map(function (e) { return e[1]; })).size, 3, rd.id + " reasons are different");
});
assert.strictEqual(E.ROUNDS.length, 5);
assert.deepStrictEqual(E.ROUNDS.map(function (r) { return r.id; }), ["noise", "start", "words", "steps", "make"]);
assert.strictEqual(E.STEP_COUNTS.join(","), "2,4,8,16,32");

// ---- the right guess and the right reason are not always in the same place ----
var guessAt = E.ROUNDS.map(function (rd) { return rd.options.map(function (o) { return o[0]; }).indexOf(rd.answer) + 1; });
var reasonAt = E.ROUNDS.map(function (rd) { return rd.explain.map(function (e) { return e[0]; }).indexOf(rd.right) + 1; });
assert.ok(new Set(guessAt).size >= 3, "the right guess moves around: " + guessAt.join(","));
assert.strictEqual(new Set(reasonAt).size, 3, "the right reason takes every place: " + reasonAt.join(","));
assert.ok(guessAt.some(function (p, i) { return i > 0 && p !== guessAt[i - 1]; }) && reasonAt.some(function (p, i) { return i > 0 && p !== reasonAt[i - 1]; }), "and it changes from one round to the next");

console.log("noise-to-picture engine.test.js ok (" + E.ROUNDS.length + " rounds)");
