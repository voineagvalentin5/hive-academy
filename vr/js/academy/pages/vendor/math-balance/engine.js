/* Balance lab: the rules, the rounds and the words. No DOM, no network. Used by the page and by node tests.
   A scale holds some bags (each with the same secret number of weights) and some single weights on each side.
   "=" means the two sides weigh the same. Do the same thing to both sides and the scale stays level. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.HiveBalance = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var MAX_WEIGHTS = 20; // what fits on a pan

  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function side(x, c) { return { x: x, c: c }; }
  function make(L, R, xv) { return { L: side(L.x, L.c), R: side(R.x, R.c), xv: xv, broken: false }; }
  function copy(s) { return { L: side(s.L.x, s.L.c), R: side(s.R.x, s.R.c), xv: s.xv, broken: s.broken }; }

  /* ---- how much each side weighs, and which way the scale tips ---- */
  function weight(s, which, xTry) {
    var v = xTry == null ? s.xv : xTry;
    var p = which === "L" ? s.L : s.R;
    return p.x * v + p.c;
  }
  function diff(s, xTry) { return weight(s, "R", xTry) - weight(s, "L", xTry); } // > 0: the right side is heavier
  function level(s, xTry) { return diff(s, xTry) === 0; }
  function tiltDegrees(d) { // a small difference must still be easy to see
    if (d === 0) return 0;
    var a = Math.min(18, 5 + 1.6 * Math.abs(d));
    return d > 0 ? a : -a;
  }
  function direction(d) { return d === 0 ? "level" : (d > 0 ? "right" : "left"); } // which side goes DOWN

  /* ---- words for an equation ---- */
  function sideText(p) {
    var t = "";
    if (p.x > 0) t = (p.x === 1 ? "" : String(p.x)) + "x";
    if (p.c > 0 || p.x === 0) t += (t ? " + " : "") + p.c;
    return t;
  }
  function equation(s) { return sideText(s.L) + " = " + sideText(s.R); }
  function sideWords(p) {
    var parts = [];
    if (p.x > 0) parts.push(p.x + (p.x === 1 ? " bag" : " bags"));
    if (p.c > 0 || p.x === 0) parts.push(p.c + (p.c === 1 ? " weight" : " weights"));
    return parts.join(" and ");
  }

  /* ---- the four things you can do ---- */
  // op: "subUnits" | "addUnits" | "subBags" | "share"; which: "both" | "L" | "R"
  // returns { ok, state, say } or { ok: false, say }
  function plural(n, one, many) { return n === 1 ? one : many; }
  function apply(s, op, n, which) {
    which = which || "both";
    n = Math.floor(n);
    if (s.broken) return { ok: false, say: "The scale is not level. Press Undo first." };
    if (!(n >= 1)) return { ok: false, say: "Choose a number of 1 or more." };
    var t = copy(s);
    var sides = which === "both" ? ["L", "R"] : [which];
    var where = which === "both" ? "both sides" : (which === "L" ? "the left side only" : "the right side only");
    var i, p;
    if (op === "subUnits") {
      for (i = 0; i < sides.length; i++) { p = t[sides[i]]; if (p.c < n) return { ok: false, say: "You cannot take off " + n + " " + plural(n, "weight", "weights") + ": the " + (sides[i] === "L" ? "left" : "right") + " side has only " + p.c + "." }; }
      sides.forEach(function (k) { t[k].c -= n; });
      var verb = "Took " + n + " " + plural(n, "weight", "weights") + " off " + where + ".";
    } else if (op === "addUnits") {
      for (i = 0; i < sides.length; i++) { p = t[sides[i]]; if (p.c + n > MAX_WEIGHTS) return { ok: false, say: "That is too many weights for the scale." }; }
      sides.forEach(function (k) { t[k].c += n; });
      verb = "Added " + n + " " + plural(n, "weight", "weights") + " to " + where + ".";
    } else if (op === "subBags") {
      for (i = 0; i < sides.length; i++) { p = t[sides[i]]; if (p.x < n) return { ok: false, say: "You cannot take off " + n + " " + plural(n, "bag", "bags") + ": the " + (sides[i] === "L" ? "left" : "right") + " side has " + p.x + "." }; }
      sides.forEach(function (k) { t[k].x -= n; });
      verb = "Took " + n + " " + plural(n, "bag", "bags") + " off " + where + ".";
    } else if (op === "share") {
      if (n < 2) return { ok: false, say: "Share into 2 or more groups." };
      if (which !== "both") return { ok: false, say: "You can only share both sides at the same time." };
      var bad = ["L", "R"].filter(function (k) { return t[k].x % n !== 0 || t[k].c % n !== 0; })[0];
      if (bad) return { ok: false, say: "You cannot share " + sideWords(t[bad]) + " into " + n + " equal groups." };
      ["L", "R"].forEach(function (k) { t[k].x /= n; t[k].c /= n; });
      verb = "Shared both sides into " + n + " equal groups and kept one group of each.";
    } else {
      return { ok: false, say: "That is not something the scale can do." };
    }
    t.broken = which !== "both";
    return { ok: true, state: t, say: verb };
  }

  /* ---- solved: one bag on its own on one side ---- */
  function solved(s) {
    if (s.broken) return null;
    if (s.L.x === 1 && s.L.c === 0 && s.R.x === 0) return s.R.c;
    if (s.R.x === 1 && s.R.c === 0 && s.L.x === 0) return s.L.c;
    return null;
  }

  /* ---- the next sensible step (used by "Show me" and by the tests) ---- */
  function nextStep(s) {
    if (s.broken || solved(s) !== null) return null;
    var m = Math.min(s.L.x, s.R.x);
    if (m > 0) return { op: "subBags", n: m };
    var bagSide = s.L.x > 0 ? s.L : s.R, otherSide = s.L.x > 0 ? s.R : s.L;
    if (bagSide.c > 0) return { op: "subUnits", n: bagSide.c };
    if (bagSide.x > 1) return { op: "share", n: bagSide.x };
    return null;
  }
  function describeStep(st) {
    if (st.op === "subUnits") return "Take off " + st.n + " " + plural(st.n, "weight", "weights") + " from both sides.";
    if (st.op === "subBags") return "Take off " + st.n + " " + plural(st.n, "bag", "bags") + " from both sides.";
    if (st.op === "share") return "Share both sides into " + st.n + " equal groups.";
    return "Add " + st.n + " " + plural(st.n, "weight", "weights") + " to both sides.";
  }
  function solveAll(s) { // the steps that solve it, one by one
    var steps = [], cur = s, guard = 0;
    while (solved(cur) === null && guard++ < 12) {
      var st = nextStep(cur);
      if (!st) break;
      var r = apply(cur, st.op, st.n, "both");
      if (!r.ok) break;
      steps.push(st); cur = r.state;
    }
    return { steps: steps, end: cur, value: solved(cur) };
  }

  /* ---- fresh equations for practice ---- */
  function pick(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function generate(level, rng) { // keeps every pan within what fits (18 weights, so there is room to add a few)
    var xv, a, b, k, j, L, R, t, tries = 0;
    do {
      if (level === 1) { xv = pick(rng, 1, 9); a = pick(rng, 1, 9); L = { x: 1, c: a }; R = { x: 0, c: xv + a }; }
      else if (level === 2) { k = pick(rng, 2, 5); xv = pick(rng, 1, 6); L = { x: k, c: 0 }; R = { x: 0, c: k * xv }; }
      else if (level === 3) { k = pick(rng, 2, 4); xv = pick(rng, 1, 6); a = pick(rng, 1, 8); L = { x: k, c: a }; R = { x: 0, c: k * xv + a }; }
      else { j = pick(rng, 1, 2); k = j + pick(rng, 1, 3); xv = pick(rng, 1, 6); a = pick(rng, 1, 5); b = (k - j) * xv + a; L = { x: k, c: a }; R = { x: j, c: b }; }
    } while (Math.max(L.c, R.c) > 18 && tries++ < 200);
    if (rng() < 0.5) { t = L; L = R; R = t; }
    return make(L, R, xv);
  }
  var LEVELS = [
    ["1", "Level 1: a bag and some weights, like x + 3 = 8"],
    ["2", "Level 2: equal groups, like 3x = 12"],
    ["3", "Level 3: two steps, like 2x + 3 = 11"],
    ["4", "Level 4: bags on both sides, like 3x + 2 = x + 8"]
  ];

  var EXPLAIN_LEGEND = "Which sentence says why?";

  var ROUNDS = [
    {
      id: "equals", kind: "fill", title: "Is it balanced?",
      story: "On the left of this scale are 8 + 4 weights. On the right is a bag with a secret number of weights, and 5 more weights.",
      eqText: "8 + 4 = ? + 5", question: "The scale is level. How many weights are in the bag?",
      state: make({ x: 0, c: 12 }, { x: 1, c: 5 }, 7), bagLabel: "?",
      guessLegend: "How many weights are in the bag?",
      options: [["5", "5 weights"], ["7", "7 weights"], ["12", "12 weights"], ["17", "17 weights"]], answer: "7",
      tryText: "Put weights in the bag with the buttons. Find the number that makes the scale level.",
      hint: "The left side has 12 weights. The right side has 5 weights and the bag. What must the bag hold so both sides are 12?",
      explain: [
        ["a", "The equals sign says both sides weigh the same. 8 + 4 is 12, so ? + 5 must be 12, and ? is 7.", "Yes. Equals means the same amount on both sides."],
        ["b", "The equals sign means the answer comes next, so ? is 12.", "If the bag held 12, the right side would be 12 + 5 = 17 and the scale would tip. Equals does not mean \"write the answer here\"."],
        ["c", "Add all the numbers: 8 + 4 + 5 = 17, so ? is 17.", "Adding every number makes a new total. The scale compares two sides, and the left side is only 12."]
      ], right: "a"
    },
    {
      id: "one-bag", kind: "solve", title: "A secret bag",
      story: "A bag with a secret number of weights is on the left, with 3 more weights. The right side has 8 weights. The scale is level.",
      question: "How many weights are in the bag?",
      state: make({ x: 1, c: 3 }, { x: 0, c: 8 }, 5), bagLabel: "x",
      guessLegend: "How many weights are in the bag?",
      options: [["3", "3 weights"], ["5", "5 weights"], ["8", "8 weights"], ["11", "11 weights"]], answer: "5",
      tryText: "Find the bag's number without opening it. Take the same thing off both sides, until the bag is alone. You can also test a number in the bag.",
      hint: "Take the 3 weights off both sides. What is left?",
      test: true,
      explain: [
        ["a", "Take 3 weights off both sides. The bag is alone with 5 weights, so it holds 5.", "Yes. Taking the same from both sides keeps the scale level."],
        ["b", "Take the 3 weights off the left side only. Then the bag holds 8.", "The scale would tip, because the left side lost weight and the right side did not. Take 3 off the right side too."],
        ["c", "The bag holds 3, because there is a 3 in the equation.", "The 3 is the single weights next to the bag. The bag's number is a secret, and only 5 keeps the scale level."]
      ], right: "a"
    },
    {
      id: "both-sides", kind: "solve", title: "The same to both sides",
      story: "A bag and 5 weights are on the left. The right side has 12 weights. The scale is level.",
      question: "You take 5 weights off the LEFT side only. What happens to the scale?",
      state: make({ x: 1, c: 5 }, { x: 0, c: 12 }, 7), bagLabel: "x",
      guessLegend: "What happens when you take 5 weights off the left side only?",
      options: [["level", "It stays level"], ["right", "The right side goes down"], ["left", "The left side goes down"]], answer: "right",
      first: { op: "subUnits", n: 5, which: "L" },
      tryText: "Take 5 weights off the left side only, and watch. Then press Undo, and take them off both sides to find the bag.",
      hint: "After you press Undo, choose \"Both sides\" and take off 5 weights.",
      explain: [
        ["a", "A scale only stays level if you do the same thing to both sides.", "Yes. That rule lets you find the bag without opening it."],
        ["b", "You can change one side if the numbers look nice.", "Then the two sides are not equal any more, and the scale tips."],
        ["c", "Taking weights off always makes both sides lighter, so it stays level.", "Only the side you take them from gets lighter. The other side stays heavy."]
      ], right: "a"
    },
    {
      id: "groups", kind: "solve", title: "Equal groups",
      story: "Three bags are on the left. The right side has 12 weights. The scale is level, and every bag holds the same number.",
      question: "How many weights are in each bag?",
      state: make({ x: 3, c: 0 }, { x: 0, c: 12 }, 4), bagLabel: "x",
      guessLegend: "How many weights are in each bag?",
      options: [["3", "3 weights"], ["4", "4 weights"], ["9", "9 weights"], ["12", "12 weights"]], answer: "4",
      tryText: "Share both sides into 3 equal groups. Keep one group of each, and see what one bag weighs.",
      hint: "Three bags weigh the same as 12 weights. Share both sides into 3 equal groups.",
      explain: [
        ["a", "3 bags weigh 12, so each bag weighs 12 ÷ 3 = 4.", "Yes. Sharing both sides into 3 equal groups keeps the scale level and leaves one bag alone."],
        ["b", "Each bag weighs 12, because 12 is on the other side.", "12 is what all 3 bags weigh together, not one bag."],
        ["c", "Each bag weighs 3, because there are 3 bags.", "The 3 tells you how many bags there are. What each bag weighs is the secret number."]
      ], right: "a"
    },
    {
      id: "two-steps", kind: "solve", title: "Two steps",
      story: "Two bags and 3 weights are on the left. The right side has 11 weights. The scale is level.",
      question: "How many weights are in each bag?",
      state: make({ x: 2, c: 3 }, { x: 0, c: 11 }, 4), bagLabel: "x",
      guessLegend: "How many weights are in each bag?",
      options: [["4", "4 weights"], ["5", "5 weights"], ["7", "7 weights"], ["8", "8 weights"]], answer: "4",
      tryText: "It takes two steps. First get the bags alone, then share what is left into equal groups.",
      hint: "Take the 3 weights off both sides first. Then there are 2 bags and 8 weights.",
      explain: [
        ["a", "Take off the 3 weights, then share the rest into 2 equal groups. Each bag holds 4.", "Yes. First get the bags alone, then share into equal groups."],
        ["b", "Share into 2 groups first: 11 ÷ 2 = 5.5.", "The 3 weights get in the way: 11 and 3 cannot be shared into 2 equal groups of whole weights. Take them off first."],
        ["c", "Take off 2 bags from both sides first.", "The right side has no bags. You can only take off as many bags as both sides have."]
      ], right: "a"
    },
    {
      id: "bags-both", kind: "solve", title: "Bags on both sides",
      story: "Three bags and 2 weights are on the left. One bag and 8 weights are on the right. The scale is level, and every bag holds the same number.",
      question: "How many weights are in each bag?",
      state: make({ x: 3, c: 2 }, { x: 1, c: 8 }, 3), bagLabel: "x",
      guessLegend: "How many weights are in each bag?",
      options: [["2", "2 weights"], ["3", "3 weights"], ["4", "4 weights"], ["6", "6 weights"]], answer: "3",
      tryText: "There are bags on both sides. Take the same number of bags off both sides first.",
      hint: "Take 1 bag off both sides. Then take 2 weights off both sides.",
      explain: [
        ["a", "Take 1 bag off both sides so the bags are on one side only. Then take off 2 weights and share into 2 groups.", "Yes. Same thing to both sides, one step at a time, until one bag is alone."],
        ["b", "Take the 2 weights off the left side only. Then the bag holds 6.", "Taking weights off only one side breaks the balance."],
        ["c", "There are bags on both sides, so it cannot be solved.", "It can. Take the same number of bags off both sides first."]
      ], right: "a"
    },
    {
      id: "practice", kind: "practice", title: "Practice",
      story: "Now make your own. Pick a level and the scale gives you a new equation each time.",
      question: "Which level do you want?",
      guessLegend: "Choose a level",
      options: LEVELS.slice(), answer: "1",
      tryText: "Find the bag's number. Do the same thing to both sides. Press \"Another one\" when you are ready.",
      hint: "Look at the bags first. If there are bags on both sides, take the same number off both.",
      explain: [
        ["a", "I did the same thing to both sides until one bag was alone.", "Yes. That works every time, for small numbers and big ones."],
        ["b", "I changed whichever side was easier.", "Then the scale would tip. Both sides need the same change."],
        ["c", "I guessed numbers until one worked.", "Guessing can work, but doing the same to both sides finds the answer every time, even when the numbers are big."]
      ], right: "a"
    }
  ];

  function answerOf(r) { return r.answer; }

  return {
    MAX_WEIGHTS: MAX_WEIGHTS, gcd: gcd, make: make, copy: copy,
    weight: weight, diff: diff, level: level, tiltDegrees: tiltDegrees, direction: direction,
    sideText: sideText, equation: equation, sideWords: sideWords,
    apply: apply, solved: solved, nextStep: nextStep, describeStep: describeStep, solveAll: solveAll,
    generate: generate, LEVELS: LEVELS, ROUNDS: ROUNDS, EXPLAIN_LEGEND: EXPLAIN_LEGEND, answerOf: answerOf
  };
});
