/* Graph Stories lab: the rules, the rounds and the words. No DOM, no network. Used by the page and by node tests.
   A graph shows how one amount changes as another does. Flat means "not changing". Steeper means "changing faster".
   A graph of distance and time is not a picture of the path. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.HiveGraphs = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  /* ---- piecewise-straight graphs: a list of [time, value] points ---- */
  function valueAt(pts, t) {
    if (t <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) {
      if (t <= pts[i][0]) {
        var a = pts[i - 1], b = pts[i];
        return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
      }
    }
    return pts[pts.length - 1][1];
  }
  function segments(pts) {
    var out = [];
    for (var i = 1; i < pts.length; i++) {
      out.push({ t0: pts[i - 1][0], t1: pts[i][0], d0: pts[i - 1][1], d1: pts[i][1], rate: (pts[i][1] - pts[i - 1][1]) / (pts[i][0] - pts[i - 1][0]) });
    }
    return out;
  }
  function plural(n, one, many) { return n === 1 ? one : many; }
  function words(pts, u) { // the graph in words, for anyone who cannot see it
    u = u || { t: "second", t2: "seconds", d: "metre", d2: "metres" };
    return segments(pts).map(function (s) {
      var span = "From " + s.t0 + " to " + s.t1 + " " + u.t2;
      var d0 = s.d0 + " " + plural(s.d0, u.d, u.d2), d1 = s.d1 + " " + plural(s.d1, u.d, u.d2);
      if (s.rate === 0) return span + " the line stays at " + d0 + ".";
      return span + " the line " + (s.rate > 0 ? "goes up from " : "comes down from ") + d0 + " to " + d1 + ".";
    }).join(" ");
  }
  function rateBetween(pts, t1, t2) { // rise over run between two times on the graph
    var a = valueAt(pts, t1), b = valueAt(pts, t2);
    return { t1: t1, t2: t2, d1: a, d2: b, rise: b - a, run: t2 - t1, rate: t2 === t1 ? null : (b - a) / (t2 - t1) };
  }
  function sameShape(a, b) {
    if (a.length !== b.length) return false;
    return a.every(function (p, i) { return p[0] === b[i][0] && p[1] === b[i][1]; });
  }

  /* ---- the walks ---- */
  var MIA = [[0, 0], [10, 10]];                                // steady pace over a hill: the line is straight
  var SAM = [[0, 0], [4, 4], [6, 4], [8, 0]];                  // away slowly, stops, home faster
  var ANA = [[0, 0], [4, 8]];                                  // 2 m each second
  var BEN = [[0, 0], [8, 8]];                                  // 1 m each second
  var LEO_TIMES = [0, 3, 5, 8];
  var LEO = [0, 6, 6, 0];                                      // the graph Leo's story asks for

  function leoPoints(vals) { return LEO_TIMES.map(function (t, i) { return [t, vals[i]]; }); }
  function checkDraw(vals) { // one line of feedback for each part of the story
    var ok = vals.length === 4 && vals.every(function (v, i) { return v === LEO[i]; });
    var L = [];
    L.push(vals[0] === 0 ? "At 0 seconds Leo is at home (0 m): right." : "At 0 seconds Leo is at home, so the first point should be 0 m, not " + vals[0] + " m.");
    if (vals[1] === 6) L.push("At 3 seconds he has walked 6 m away: right.");
    else if (vals[1] <= vals[0]) L.push("In the first 3 seconds Leo walks away from home, so the line should go up.");
    else L.push("In the first 3 seconds Leo walks 6 m away, so at 3 seconds he is 6 m from home, not " + vals[1] + " m.");
    L.push(vals[2] === vals[1] ? "From 3 to 5 seconds he stands still, so the line stays flat: right." : "From 3 to 5 seconds Leo stands still. His distance does not change, so the line should stay flat.");
    if (vals[3] === 0) L.push(vals[2] > 0 ? "At 8 seconds he is home again: right." : "At 8 seconds he is home, but he walks home from far away, so the line should come down.");
    else if (vals[3] >= vals[2]) L.push("From 5 to 8 seconds Leo walks home, so the line should come down.");
    else L.push("At 8 seconds Leo is home again, so the last point should be 0 m, not " + vals[3] + " m.");
    return { ok: ok, lines: L };
  }

  /* ---- taxis ---- */
  var PLANS = { A: { start: 3, per: 2, name: "Plan A", say: "$3 to start, then $2 for each kilometre" }, B: { start: 0, per: 3, name: "Plan B", say: "no start fee, $3 for each kilometre" } };
  function cost(plan, km) { var p = PLANS[plan]; return p.start + p.per * km; }
  function equalAt() { // the kilometres where both plans cost the same
    for (var k = 0; k <= 8; k++) if (cost("A", k) === cost("B", k)) return k;
    return null;
  }
  function cheaper(km) { var a = cost("A", km), b = cost("B", km); return a === b ? "same" : (a < b ? "A" : "B"); }

  /* ---- what each story needs of its graph (so the tests can check the options) ---- */
  function allRatesEqualPositive(pts) { var s = segments(pts); return s.length > 0 && s.every(function (x) { return x.rate > 0 && x.rate === s[0].rate; }); }
  function upFlatDownFaster(pts) {
    var s = segments(pts);
    return s.length === 3 && s[0].rate > 0 && s[1].rate === 0 && s[2].rate < 0 && Math.abs(s[2].rate) > s[0].rate && pts[0][1] === 0 && pts[3][1] === 0;
  }

  var EXPLAIN_LEGEND = "Which sentence says why?";
  var AX = { t: "Time (seconds)", d: "Distance from home (metres)" };

  var ROUNDS = [
    {
      id: "hill", kind: "match", title: "Over the hill", scene: "hill",
      story: "Mia walks from home to the park at a steady pace. Her path goes up a hill, across flat ground, and down the other side.",
      question: "Which graph shows how far she has walked from home as time goes by?",
      guessLegend: "Which graph is right?",
      axes: { x: { min: 0, max: 10, step: 2, label: "Time (seconds)" }, y: { min: 0, max: 10, step: 2, label: "Distance walked (metres)" } },
      truth: MIA,
      options: [
        ["A", "A straight line going up", [[0, 0], [10, 10]]],
        ["B", "Goes up, stays flat, then comes down, like the hill", [[0, 0], [3, 8], [7, 8], [10, 0]]],
        ["C", "Goes up fast, then stays flat", [[0, 0], [3, 8], [10, 8]]],
        ["D", "A line going down", [[0, 10], [10, 0]]]
      ], answer: "A", fits: allRatesEqualPositive,
      tryText: "Watch Mia walk. Press Play, or slide the time. The graph is drawn as she goes.",
      hint: "She walks at a steady pace the whole way. Does her distance from home ever stop growing?",
      explain: [
        ["a", "Mia walks at a steady pace, so her distance grows by the same amount every second. The line is straight, even when the ground goes up and down.", "Yes. A graph of distance and time does not show the shape of the path."],
        ["b", "The graph should go up, stay flat, and come down, like the hill.", "That would be a picture of the hill. This graph shows how far she has walked, and that keeps growing."],
        ["c", "The graph goes flat on the flat ground, because the ground is flat.", "Flat ground does not mean she stopped. She is still walking, so her distance keeps growing."]
      ], right: "a"
    },
    {
      id: "stop", kind: "match", title: "A stop on the way", scene: "track",
      story: "Sam walks away from home at a steady pace. He stops to tie his shoe. Then he walks home, faster than he went out.",
      question: "Which graph shows how far Sam is from home?",
      guessLegend: "Which graph is right?",
      axes: { x: { min: 0, max: 8, step: 2, label: "Time (seconds)" }, y: { min: 0, max: 8, step: 2, label: "Distance from home (metres)" } },
      truth: SAM,
      options: [
        ["A", "Goes up slowly, stays flat, then comes down steeply", [[0, 0], [4, 4], [6, 4], [8, 0]]],
        ["B", "Goes up steeply, stays flat, then comes down slowly", [[0, 0], [2, 4], [4, 4], [8, 0]]],
        ["C", "Goes up, stays flat, then goes up again", [[0, 0], [4, 4], [6, 4], [8, 8]]],
        ["D", "Goes up, then comes straight back down, with no flat part", [[0, 0], [4, 4], [8, 0]]]
      ], answer: "A", fits: upFlatDownFaster,
      tryText: "Watch Sam walk. Press Play, or slide the time. Look at what the line does while he ties his shoe.",
      hint: "While Sam ties his shoe, is his distance from home changing?",
      explain: [
        ["a", "A flat part means he stopped, because his distance did not change. The steeper line on the way home means he walked faster.", "Yes. Flat means not changing. Steeper means changing faster."],
        ["b", "A flat part means he walked along level ground.", "On this graph, flat means his distance from home stayed the same, so he was standing still."],
        ["c", "Walking faster makes the line less steep.", "Faster means more distance in less time, so the line is steeper."]
      ], right: "a"
    },
    {
      id: "rate", kind: "rate", title: "Steeper means faster",
      story: "Ana and Ben both walk from home to the park, 8 metres away. Ana's line is steeper than Ben's.",
      question: "How fast does Ana walk? Look at her line.",
      guessLegend: "How fast does Ana walk?",
      axes: { x: { min: 0, max: 8, step: 2, label: "Time (seconds)" }, y: { min: 0, max: 8, step: 2, label: "Distance from home (metres)" } },
      walkers: { ana: { name: "Ana", pts: ANA, color: "a" }, ben: { name: "Ben", pts: BEN, color: "b" } },
      options: [["1", "1 metre each second"], ["2", "2 metres each second"], ["4", "4 metres each second"], ["8", "8 metres each second"]], answer: "2",
      tryText: "Pick a walker and two times. The lab shows how far they went (rise) and how long it took (run). Try a few pairs.",
      hint: "Ana goes 8 metres in 4 seconds. How far is that in 1 second?",
      explain: [
        ["a", "Speed is how far you go in one second: rise ÷ run. Ana goes 8 m in 4 s, so 2 m each second.", "Yes. Divide how far by how long."],
        ["b", "Ana's speed is 8 m each second, because her line ends at 8 m.", "8 m is how far she went, not how fast. Divide by the time it took."],
        ["c", "Ben is faster, because his line is longer.", "Ben's line takes more time, but it is less steep. Steeper means faster, so Ana is faster."]
      ], right: "a"
    },
    {
      id: "draw", kind: "draw", title: "Draw the graph",
      story: "Leo starts at home. He walks 6 metres away in 3 seconds, stands still for 2 seconds, then walks back home in 3 seconds.",
      question: "How far from home is Leo after 5 seconds?",
      guessLegend: "How far from home is Leo after 5 seconds?",
      axes: { x: { min: 0, max: 8, step: 1, label: "Time (seconds)" }, y: { min: 0, max: 8, step: 2, label: "Distance from home (metres)" } },
      times: LEO_TIMES, want: LEO,
      options: [["0", "0 metres"], ["3", "3 metres"], ["6", "6 metres"], ["8", "8 metres"]], answer: "6",
      tryText: "Set how far Leo is from home at 0, 3, 5 and 8 seconds. Drag the dots or use the number buttons. Then check your graph and play it.",
      hint: "At 3 seconds Leo is 6 metres away. Then he stands still for 2 seconds. Where is he at 5 seconds?",
      explain: [
        ["a", "The graph goes up for 3 seconds, stays flat for 2 seconds, then comes back down to 0.", "Yes. Up is walking away, flat is standing still, down is coming home."],
        ["b", "The graph should keep going up for all 8 seconds.", "Leo comes home, so his distance goes back to 0."],
        ["c", "While he stands still, the line goes down, because he has stopped.", "Standing still means his distance does not change, so the line stays flat."]
      ], right: "a"
    },
    {
      id: "taxi", kind: "rule", title: "Start fee and rate",
      story: "A taxi charges $3 to start. Then it charges $2 for every kilometre.",
      question: "How much does a 5 km ride cost?",
      guessLegend: "How much does a 5 km ride cost?",
      axes: { x: { min: 0, max: 8, step: 1, label: "Distance (kilometres)" }, y: { min: 0, max: 20, step: 5, label: "Cost (dollars)" } },
      options: [["10", "$10"], ["13", "$13"], ["15", "$15"], ["25", "$25"]], answer: "13", goalKm: 5,
      tryText: "Slide the distance. Watch the point move along the line. Stop at 5 km.",
      hint: "Pay $3 to start. Then add $2 for each of the 5 kilometres.",
      explain: [
        ["a", "The 3 is the cost at 0 km, where the line starts. The 2 is how much the cost goes up for each kilometre.", "Yes. The start is where the line begins. The rate is how steep it is."],
        ["b", "The 3 is how much the cost goes up for each kilometre.", "That is the 2. The 3 is paid once, before the taxi goes anywhere."],
        ["c", "The cost goes up by 3 + 2 = 5 for each kilometre.", "The 3 is paid only once, at the start. Only the 2 is added for each kilometre."]
      ], right: "a"
    },
    {
      id: "plans", kind: "compare", title: "Which plan is cheaper?",
      story: "Plan A: $3 to start, then $2 for each kilometre. Plan B: no start fee, but $3 for each kilometre.",
      question: "For a 6 km ride, which plan is cheaper?",
      guessLegend: "Which plan is cheaper for 6 km?",
      axes: { x: { min: 0, max: 8, step: 1, label: "Distance (kilometres)" }, y: { min: 0, max: 25, step: 5, label: "Cost (dollars)" } },
      options: [["A", "Plan A"], ["B", "Plan B"], ["same", "They cost the same"]], answer: "A", goalKm: 3,
      tryText: "Slide the distance and watch both lines. Find the ride where the two plans cost the same.",
      hint: "Look for the place where the two lines cross.",
      explain: [
        ["a", "Where the lines cross, both plans cost the same. Before that Plan B is cheaper. After that Plan A is cheaper.", "Yes. The crossing point is the one ride length where the plans match."],
        ["b", "Plan B is always cheaper, because it has no start fee.", "Plan B costs $3 for every kilometre, so on a long ride it costs more than Plan A."],
        ["c", "The lines cross at 0 km.", "At 0 km Plan A costs $3 and Plan B costs $0. They cross at 3 km."]
      ], right: "a"
    }
  ];

  function answerOf(r) { return r.answer; }

  return {
    valueAt: valueAt, segments: segments, words: words, rateBetween: rateBetween, sameShape: sameShape,
    MIA: MIA, SAM: SAM, ANA: ANA, BEN: BEN, LEO_TIMES: LEO_TIMES, LEO: LEO, leoPoints: leoPoints, checkDraw: checkDraw,
    PLANS: PLANS, cost: cost, equalAt: equalAt, cheaper: cheaper,
    ROUNDS: ROUNDS, EXPLAIN_LEGEND: EXPLAIN_LEGEND, AX: AX, answerOf: answerOf
  };
});
