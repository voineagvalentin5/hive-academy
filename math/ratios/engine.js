/* Ratios lab: the rules, the rounds and the words. No DOM, no network. Used by the page and by node tests.
   A ratio keeps its meaning when BOTH amounts are multiplied by the same number. Adding the same amount to both changes it. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.HiveRatios = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function simplest(a, b) { var g = gcd(a, b) || 1; return [a / g, b / g]; }
  function sameRatio(a, b, c, d) { return a * d === b * c; }

  /* ---- paint: the shade depends only on the ratio ---- */
  // Paint mixes the way filters do: each colour lets some light through, and a mix lets through the weighted geometric mean.
  var BLUE = [0.02, 0.30, 0.95];
  var YELLOW = [0.99, 0.88, 0.02];
  function mixColor(blue, yellow) {
    var n = blue + yellow;
    if (n <= 0) return { r: 42, g: 43, b: 49, hex: "#2a2b31" };
    var wb = blue / n, wy = yellow / n;
    var out = [0, 1, 2].map(function (i) { return Math.round(255 * Math.pow(BLUE[i], wb) * Math.pow(YELLOW[i], wy)); });
    var hex = "#" + out.map(function (v) { return (v < 16 ? "0" : "") + v.toString(16); }).join("");
    return { r: out[0], g: out[1], b: out[2], hex: hex };
  }
  function colorDistance(p, q) { // 0 (same) to 1 (as far apart as black and white)
    return Math.sqrt(Math.pow(p.r - q.r, 2) + Math.pow(p.g - q.g, 2) + Math.pow(p.b - q.b, 2)) / (255 * Math.sqrt(3));
  }
  function verdict(base, mix) { // how does your mix compare with the target?
    if (mix.blue + mix.yellow === 0) return "empty";
    if (sameRatio(base.blue, base.yellow, mix.blue, mix.yellow)) return "same";
    var d = colorDistance(mixColor(base.blue, base.yellow), mixColor(mix.blue, mix.yellow));
    return d < 0.06 ? "close" : "different";
  }
  function leaning(blue, yellow) {
    if (blue + yellow === 0) return "nothing in the bucket yet";
    if (blue === yellow) return "the same amount of blue and yellow";
    return blue > yellow ? "more blue than yellow" : "more yellow than blue";
  }

  /* ---- recipes: batches ---- */
  function solve(r) { return r.ask === "a" ? r.given * r.batch.a / r.batch.b : r.given * r.batch.b / r.batch.a; }
  function trap(r) { // what you get by ADDING the same amount to both, the common slip
    return r.ask === "a" ? r.batch.a + (r.given - r.batch.b) : r.batch.b + (r.given - r.batch.a);
  }
  function givenKey(r) { return r.ask === "a" ? "b" : "a"; }
  function totals(r, unit, count) { return { a: unit.a * count, b: unit.b * count }; }
  function canSplit(unit) { return unit.a % 2 === 0 && unit.b % 2 === 0; }
  function reached(r, unit, count) { return totals(r, unit, count)[givenKey(r)] === r.given; }

  var EXPLAIN_LEGEND = "Which sentence says why?";

  var ROUNDS = [
    {
      id: "pancakes", kind: "recipe", title: "Pancakes",
      story: "This pancake recipe makes 3 servings. It uses 2 cups of flour.",
      question: "You want 6 servings. How many cups of flour do you need?",
      batch: { a: 2, b: 3 }, names: { a: "cups of flour", b: "servings", aOne: "cup of flour", bOne: "serving" },
      ask: "a", given: 6, guessLegend: "How many cups of flour for 6 servings?",
      options: [["3", "3 cups"], ["4", "4 cups"], ["5", "5 cups"], ["6", "6 cups"]],
      tryText: "Add batches until you reach 6 servings. Watch the cups of flour as you go.",
      hint: "One batch makes 3 servings. How many batches make 6 servings?",
      explain: [
        ["a", "Every 3 servings need 2 cups. 6 servings is 2 batches, so 2 × 2 = 4 cups.", "Yes. Twice the servings needs twice the flour. Both numbers get multiplied by the same amount."],
        ["b", "6 is 3 more than 3, so add 3 to the flour: 5 cups.", "Adding 3 servings means one more batch. One batch uses 2 cups of flour, not 3. So you add 2, not 3."],
        ["c", "The cups and the servings are always the same number.", "Not here: 2 cups of flour make 3 servings. The two numbers are different, but they grow together."]
      ], right: "a"
    },
    {
      id: "paint-match", kind: "paint", title: "Matching green",
      story: "A paint mix uses 1 scoop of blue and 2 scoops of yellow. It makes a yellowish green.",
      question: "You want a bigger bucket of exactly the same green. Which mix is it?",
      base: { blue: 1, yellow: 2 }, max: 12, minTotal: 4, goal: "match",
      guessLegend: "Which mix is exactly the same green?",
      options: [["2:4", "2 blue and 4 yellow"], ["2:3", "2 blue and 3 yellow"], ["3:4", "3 blue and 4 yellow"], ["4:2", "4 blue and 2 yellow"]],
      answer: "2:4", trap: "2:3",
      tryText: "Mix paint with the buttons. Find a bigger mix that is the same shade as the target.",
      hint: "Try making two copies of the target mix.",
      explain: [
        ["a", "Two copies of 1 blue + 2 yellow is 2 blue + 4 yellow. Both amounts doubled, so the shade stays the same.", "Yes. Multiply both scoops by the same number and the shade stays exactly the same."],
        ["b", "Adding 1 scoop to each color keeps the shade.", "Blue goes from 1 to 2, which is double. Yellow goes from 2 to 3, which is not double. The mix gets bluer."],
        ["c", "Any mix with more yellow than blue is the same shade.", "It depends on how much more. 1 : 2 and 1 : 5 both have more yellow, but they are different shades."]
      ], right: "a"
    },
    {
      id: "lemonade", kind: "recipe", title: "Lemonade",
      story: "This lemonade uses 3 lemons for 8 cups of water.",
      question: "You are filling a big jug with 16 cups of water. How many lemons do you need?",
      batch: { a: 3, b: 8 }, names: { a: "lemons", b: "cups of water", aOne: "lemon", bOne: "cup of water" },
      ask: "a", given: 16, guessLegend: "How many lemons for 16 cups of water?",
      options: [["3", "3 lemons"], ["6", "6 lemons"], ["11", "11 lemons"], ["16", "16 lemons"]],
      tryText: "Add batches until you reach 16 cups of water. Watch the lemons.",
      hint: "One batch uses 8 cups of water. How many batches make 16 cups?",
      explain: [
        ["a", "16 cups is 2 batches of 8 cups. 2 batches need 2 × 3 = 6 lemons.", "Yes. Two batches of water need two batches of lemons."],
        ["b", "16 is 8 more than 8, so add 8 lemons: 11 lemons.", "Adding 8 cups of water means one more batch. One batch uses 3 lemons, not 8."],
        ["c", "There are always as many lemons as cups of water.", "3 lemons go with 8 cups of water. The numbers are not equal."]
      ], right: "a"
    },
    {
      id: "trail-mix", kind: "recipe", title: "Trail mix",
      story: "Trail mix uses 2 scoops of nuts for every 3 scoops of raisins.",
      question: "You have 8 scoops of nuts. How many scoops of raisins go with them?",
      batch: { a: 2, b: 3 }, names: { a: "scoops of nuts", b: "scoops of raisins", aOne: "scoop of nuts", bOne: "scoop of raisins" },
      ask: "b", given: 8, guessLegend: "How many scoops of raisins for 8 scoops of nuts?",
      options: [["8", "8 scoops"], ["9", "9 scoops"], ["12", "12 scoops"], ["16", "16 scoops"]],
      tryText: "This time you know the nuts. Add batches until you reach 8 scoops of nuts. Watch the raisins.",
      hint: "One batch uses 2 scoops of nuts. How many batches use 8 scoops?",
      explain: [
        ["a", "8 scoops of nuts is 4 batches of 2. 4 batches need 4 × 3 = 12 scoops of raisins.", "Yes. Count the batches first, then multiply the other amount."],
        ["b", "8 is 6 more than 2, so add 6 to the raisins: 9.", "6 more scoops of nuts is 3 more batches. Each batch adds 3 raisins, so that is 9 more, not 6."],
        ["c", "Use as many raisins as nuts: 8.", "The recipe has 2 nuts for every 3 raisins. There are always more raisins than nuts."]
      ], right: "a"
    },
    {
      id: "fruit-punch", kind: "recipe", title: "Fruit punch",
      story: "Fruit punch uses 4 cups of juice and 6 cups of fizzy water.",
      question: "You have 10 cups of juice. How many cups of fizzy water go with it?",
      batch: { a: 4, b: 6 }, names: { a: "cups of juice", b: "cups of fizzy water", aOne: "cup of juice", bOne: "cup of fizzy water" },
      ask: "b", given: 10, needsSplit: true, guessLegend: "How many cups of fizzy water for 10 cups of juice?",
      options: [["10", "10 cups"], ["12", "12 cups"], ["15", "15 cups"], ["16", "16 cups"]],
      tryText: "10 is not a whole number of these batches. Add batches, and cut a batch in half when you need smaller steps.",
      hint: "Two batches use 8 cups of juice. You still need 2 more. Cut a batch in half to get a batch with 2 cups of juice.",
      explain: [
        ["a", "Cut the batch in half: 2 juice and 3 fizzy water. 10 juice is 5 of those small batches, so 5 × 3 = 15.", "Yes. Smaller batches make the same mix in smaller steps."],
        ["b", "10 is 6 more than 4, so add 6 to the fizzy water: 12.", "6 more juice is 3 small batches of 2. Each small batch adds 3 water. That is 9 more, not 6."],
        ["c", "10 is not a whole number of batches, so it cannot be done.", "It can. Cut the batch into smaller batches. 2 juice and 3 fizzy water is the same mix."]
      ], right: "a"
    },
    {
      id: "paint-twenty", kind: "paint", title: "Twenty scoops",
      story: "A paint mix uses 2 scoops of blue and 3 scoops of yellow.",
      question: "You need exactly 20 scoops of the same green. How many scoops of each?",
      base: { blue: 2, yellow: 3 }, max: 20, goal: "total", total: 20,
      guessLegend: "How many scoops of blue and of yellow make 20 in all?",
      options: [["8:12", "8 blue and 12 yellow"], ["10:10", "10 blue and 10 yellow"], ["2:18", "2 blue and 18 yellow"], ["6:14", "6 blue and 14 yellow"]],
      answer: "8:12", trap: "10:10",
      tryText: "Mix exactly 20 scoops in all. Match the target shade.",
      hint: "One batch is 2 + 3 = 5 scoops. How many batches make 20 scoops?",
      explain: [
        ["a", "One batch is 2 + 3 = 5 scoops. 20 scoops is 4 batches: 8 blue and 12 yellow.", "Yes. Find how many batches fit, then multiply both colors."],
        ["b", "Split 20 evenly: 10 blue and 10 yellow.", "That is a different shade. The target has more yellow than blue."],
        ["c", "Keep 2 blue and fill the rest with yellow.", "The blue would be far too weak. Both colors have to grow by the same number of batches."]
      ], right: "a"
    }
  ];

  function answerOf(r) { return r.kind === "recipe" ? String(solve(r)) : r.answer; }
  function paintOption(v) { var p = v.split(":"); return { blue: +p[0], yellow: +p[1] }; }

  return {
    gcd: gcd, simplest: simplest, sameRatio: sameRatio,
    mixColor: mixColor, colorDistance: colorDistance, verdict: verdict, leaning: leaning,
    solve: solve, trap: trap, givenKey: givenKey, totals: totals, canSplit: canSplit, reached: reached,
    answerOf: answerOf, paintOption: paintOption,
    ROUNDS: ROUNDS, EXPLAIN_LEGEND: EXPLAIN_LEGEND
  };
});
