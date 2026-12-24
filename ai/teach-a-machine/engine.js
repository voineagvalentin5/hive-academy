/* Teach a Machine: a tiny machine that learns shapes from examples. You draw on a 10 x 10 grid. The machine keeps your
   examples. To name a new drawing it finds the example that looks most like it and uses that example's name.
   No DOM and no network, so the page and the tests use exactly the same rules.
   This is one of the simplest ways to learn from examples ("the closest example wins"). Today's image tools use much
   bigger networks, but the main idea is the same: what a machine can do depends on the examples it learned from. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HiveTeach = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var N = 10;                       // the grid is N x N
  var TOLERANCE = 1;                // how many squares a drawing may be moved when it is compared

  /* ---- drawings are lists of N*N zeros and ones, row by row ---- */
  function blank() { var a = []; for (var i = 0; i < N * N; i++) a.push(0); return a; }
  function put(g, x, y) { if (x >= 0 && x < N && y >= 0 && y < N) g[y * N + x] = 1; }
  function count(g) { var n = 0; for (var i = 0; i < g.length; i++) if (g[i]) n++; return n; }
  function fromRows(rows) {
    var g = blank();
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) if ((rows[y] || '').charAt(x) === '#') g[y * N + x] = 1;
    return g;
  }
  function toRows(g) {
    var rows = [];
    for (var y = 0; y < N; y++) { var r = ''; for (var x = 0; x < N; x++) r += g[y * N + x] ? '#' : '.'; rows.push(r); }
    return rows;
  }

  /* ---- what the machine looks at: the drawing moved to the middle, then blurred a little so a wobble is forgiven ---- */
  function center(g) {
    var x0 = N, x1 = -1, y0 = N, y1 = -1, i, x, y;
    for (i = 0; i < g.length; i++) if (g[i]) { x = i % N; y = Math.floor(i / N); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return g.slice();
    var sx = Math.round((N - 1) / 2 - (x0 + x1) / 2), sy = Math.round((N - 1) / 2 - (y0 + y1) / 2);
    var out = blank();
    for (i = 0; i < g.length; i++) if (g[i]) { x = i % N + sx; y = Math.floor(i / N) + sy; if (x >= 0 && x < N && y >= 0 && y < N) out[y * N + x] = 1; }
    return out;
  }
  function blur(g) {
    var out = [];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var s = 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        var xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= N || yy >= N || !g[yy * N + xx]) continue;
        s += (dx === 0 && dy === 0) ? 1 : (dx === 0 || dy === 0) ? 0.5 : 0.25;
      }
      out.push(s);
    }
    return out;
  }
  function prepare(g) { return blur(center(g)); }
  function shifted(v, dx, dy) {
    var out = [];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var xx = x - dx, yy = y - dy;
      out.push(xx < 0 || yy < 0 || xx >= N || yy >= N ? 0 : v[yy * N + xx]);
    }
    return out;
  }
  function dot(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  /* how alike two prepared drawings are: 0 (nothing in common) to 1 (the same) */
  function alike(a, b) {
    var na = Math.sqrt(dot(a, a)), nb = Math.sqrt(dot(b, b));
    if (!na || !nb) return 0;
    var best = 0;
    for (var dy = -TOLERANCE; dy <= TOLERANCE; dy++) for (var dx = -TOLERANCE; dx <= TOLERANCE; dx++) {
      var s = dot(a, shifted(b, dx, dy)) / (na * nb);
      if (s > best) best = s;
    }
    return Math.min(1, best);
  }

  /* ---- naming a drawing: the closest example wins ----
     examples: [{label, cells}] . Returns the label (or null when the best match is below `notSure`), the best match score,
     the closest examples, and the best score for each label. */
  function classify(examples, cells, notSure) {
    var p = prepare(cells);
    var scored = examples.map(function (e, i) {
      if (!e.prep) e.prep = prepare(e.cells);
      return { i: i, label: e.label, score: count(cells) ? alike(p, e.prep) : 0 };
    });
    scored.sort(function (a, b) { return b.score - a.score || a.i - b.i; });
    var best = scored[0];
    var per = {};
    scored.forEach(function (s) { if (per[s.label] == null) per[s.label] = s.score; });
    var labels = Object.keys(per).map(function (l) { return { label: l, score: per[l] }; }).sort(function (a, b) { return b.score - a.score; });
    if (!best) return { label: null, score: 0, matches: [], ranked: [], sure: false };
    var sure = best.score >= (notSure || 0) && best.score > 0;
    return { label: sure ? best.label : null, guess: best.label, score: best.score, matches: scored.slice(0, 3), ranked: labels, sure: sure };
  }

  /* ---- shapes a machine can be shown: made by code, with a wobble, for the rounds that need many drawings ---- */
  function ringBox(g, cx, cy, h) {
    for (var dy = -h; dy <= h; dy++) for (var dx = -h; dx <= h; dx++) {
      var edge = Math.max(Math.abs(dx), Math.abs(dy)) === h;
      var corner = Math.abs(dx) === h && Math.abs(dy) === h;
      if (edge && !corner) put(g, cx + dx, cy + dy);
    }
  }
  function plusSign(g, cx, cy, a) { for (var k = -a; k <= a; k++) { put(g, cx + k, cy); put(g, cx, cy + k); } }
  function solid(g, cx, cy, h) { for (var y = -h; y <= h; y++) for (var x = -h; x <= h; x++) put(g, cx + x, cy + y); }
  function line(g, x0, y0, x1, y1) {
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (var i = 0; i <= n; i++) put(g, Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n));
  }
  var KINDS = ['ring', 'plus', 'square'];
  var NAMES = { ring: 'Ring', plus: 'Plus', square: 'Square' };
  var SIZES = { // how big each shape may be (half its width), in squares
    big: { ring: [3, 4], plus: [3, 4], square: [2, 3] },
    small: { ring: [2], plus: [2], square: [1] },
    any: { ring: [2, 3, 4], plus: [2, 3, 4], square: [1, 2, 3] }
  };
  function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }
  /* one drawing of a shape. size: 'big', 'small' or 'any'. wobble: 0 (neat) to 7 (very messy) */
  function synth(kind, size, rng, wobble) {
    var h = pick(rng, SIZES[size][kind]);
    var cx = pick(rng, [4, 5]), cy = pick(rng, [4, 5]);
    var g = blank();
    if (kind === 'ring') ringBox(g, cx, cy, h); else if (kind === 'plus') plusSign(g, cx, cy, h); else solid(g, cx, cy, h);
    var cells = [], i;
    for (i = 0; i < g.length; i++) if (g[i]) cells.push(i);
    var drops = Math.floor(rng() * ((wobble || 0) + 1));
    for (i = 0; i < drops; i++) g[cells[Math.floor(rng() * cells.length)]] = 0;
    var adds = Math.floor(rng() * ((wobble || 0) + 1));
    for (i = 0; i < adds; i++) { var c = cells[Math.floor(rng() * cells.length)]; put(g, c % N + pick(rng, [-1, 0, 1]), Math.floor(c / N) + pick(rng, [-1, 0, 1])); }
    return g;
  }
  /* shapes it was never taught */
  var UNKNOWN = {
    zigzag: { name: 'Zigzag', make: function () { var g = blank(); line(g, 1, 1, 8, 1); line(g, 8, 1, 1, 8); line(g, 1, 8, 8, 8); return g; } },
    triangle: { name: 'Triangle', make: function () { var g = blank(); line(g, 4, 1, 8, 8); line(g, 8, 8, 1, 8); line(g, 1, 8, 4, 1); return g; } },
    cross: { name: 'Cross', make: function () { var g = blank(); line(g, 1, 1, 8, 8); line(g, 8, 1, 1, 8); return g; } }
  };

  /* ---- a fair test: several machines, each shown new drawings ----
     o: { per: examples of each shape, train: 'any' | 'big' | 'bigsmall', test: 'any' | 'big' | 'small', machines, tests (per shape), wobble, rng } */
  function trial(o) {
    var wobble = o.wobble == null ? 3 : o.wobble;
    var machines = o.machines || 10, tests = o.tests || 10;
    var right = 0, total = 0, mistakes = [], sample = null;
    for (var m = 0; m < machines; m++) {
      var ex = [];
      KINDS.forEach(function (k) {
        var i;
        if (o.train === 'bigsmall') {
          for (i = 0; i < Math.ceil(o.per / 2); i++) ex.push({ label: k, cells: synth(k, 'big', o.rng, wobble) });
          for (i = 0; i < Math.floor(o.per / 2); i++) ex.push({ label: k, cells: synth(k, 'small', o.rng, wobble) });
        } else {
          for (i = 0; i < o.per; i++) ex.push({ label: k, cells: synth(k, o.train, o.rng, wobble) });
        }
      });
      if (!sample) sample = ex.slice();
      KINDS.forEach(function (k) {
        for (var t = 0; t < tests; t++) {
          var d = synth(k, o.test, o.rng, wobble);
          var c = classify(ex, d);
          total++;
          if (c.guess === k) right++;
          else if (mistakes.length < 12) mistakes.push({ cells: d, truth: k, said: c.guess });
        }
      });
    }
    return { right: right, total: total, share: total ? right / total : 0, mistakes: mistakes, sample: sample };
  }

  /* the machine used in the "not sure" round: a fixed set of examples, so everyone starts from the same place */
  function readyMachine(rng) {
    var ex = [];
    KINDS.forEach(function (k) { for (var i = 0; i < 4; i++) ex.push({ label: k, cells: synth(k, 'any', rng, 2) }); });
    return ex;
  }

  /* a drawing of a shape that machine knows. Drawn by chance alone, about one ring in seven looks no more like its examples than a zigzag
     does: then no not-sure level is right and the round cannot be finished. So draw again until the match is clearly better than that of
     every shape it has never seen (and keep the best drawing if none is). */
  function knownSample(machine, kind, rng) {
    var floor = 0.06 + Math.max.apply(null, Object.keys(UNKNOWN).map(function (k) { return classify(machine, UNKNOWN[k].make(), 0).score; }));
    var best = null;
    for (var i = 0; i < 40; i++) {
      var cells = synth(kind, 'any', rng, 2), score = classify(machine, cells, 0).score;
      if (!best || score > best.score) best = { cells: cells, score: score };
      if (score >= floor) break;
    }
    return best.cells;
  }

  /* ---- the rounds ---- */
  var EXPLAIN_LEGEND = 'Which sentence says why?';
  var ROUNDS = [
    {
      id: 'examples', title: 'Show it examples',
      story: 'A machine can learn shapes from examples. You will show it rings and plus signs. Then you will draw a new one.',
      question: 'You show it 3 rings and 3 plus signs. Then you draw a new, wobbly ring. Will it know it is a ring?',
      guessLegend: 'Will the machine know the new ring?',
      options: [['yes', 'Yes, it finds the example your drawing looks most like'], ['rule', 'No, someone must tell it that a ring has a hole'], ['many', 'No, it needs a thousand examples first'], ['plus', 'It will always say plus']], answer: 'yes',
      tryText: 'Draw a ring and a plus sign a few times. Add each drawing as an example. Then draw something new and ask the machine.',
      hint: 'Click or tap the squares to draw. Add at least 2 rings and 2 plus signs before you ask.',
      explain: [
        ['a', 'The machine compares your new drawing with every example. It uses the name of the example it looks most like.', 'Yes. Nobody wrote a rule about holes. The examples did the teaching.'],
        ['b', 'The machine knows what a ring is, so it checks for a hole.', 'It has no idea what a ring is. It only compares drawings with the examples you gave it.'],
        ['c', 'The machine guesses by luck.', 'It is not luck. It looks for the example that is most alike.']
      ], right: 'a'
    },
    {
      id: 'more', title: 'More examples',
      story: 'Rings, plus signs and squares can be drawn in many ways: big, small, wobbly. We built machines with different numbers of examples. Each machine then saw 30 new drawings.',
      question: 'Is a machine with 8 examples of each shape better than a machine with 1 example of each shape?',
      guessLegend: 'Which machine does better?',
      options: [['same', 'No, 1 example is enough'], ['better', 'Yes, it gets more of the new drawings right'], ['worse', 'No, more examples confuse it'], ['perfect', 'Yes, it gets every drawing right']], answer: 'better',
      tryText: 'Choose how many examples of each shape to give the machines. Press Test. Try 1 example, then 8.',
      hint: 'Look at how many of the new drawings the machines got right.',
      explain: [
        ['a', 'A shape can look many ways. More examples show the machine more of those ways, so it matches new drawings better.', 'Yes. Even with many examples it still makes some mistakes.'],
        ['b', 'More examples only make the machine slower.', 'It is not only slower. It gets more of the new drawings right.'],
        ['c', 'One example is best, because then the machine cannot get mixed up.', 'It is not mixed up. It just knows only one way each shape can look.']
      ], right: 'a'
    },
    {
      id: 'missing', title: 'What is missing?',
      story: 'Now we teach machines with big shapes only. But the new drawings they must name are small.',
      question: 'Will a machine that only saw big shapes do well on small shapes?',
      guessLegend: 'How will the big-shapes machine do?',
      options: [['yes', 'Yes, a ring is a ring at any size'], ['no', 'No, it will make many mistakes on small shapes'], ['same', 'About as well as it does on big shapes'], ['learn', 'It will work out what small shapes look like']], answer: 'no',
      tryText: 'Test machines that saw big shapes only. Then test machines that saw big and small shapes.',
      hint: 'Look at the mistakes. What does the machine call a small ring?',
      explain: [
        ['a', 'The machine only knows what its examples looked like. If they leave out small shapes, it is bad at small shapes.', 'Yes. Real machines have blind spots too when their examples leave people or things out. That is why people choose examples with care.'],
        ['b', 'The machine understands that a ring is a ring at any size.', 'It does not understand rings. It compares drawings with its examples.'],
        ['c', 'Small shapes are too hard for any machine.', 'The same machines do well on small shapes once they have seen some.']
      ], right: 'a'
    },
    {
      id: 'unsure', title: 'It always answers',
      story: 'This machine has learned rings, plus signs and squares. You will show it things it has never seen, like a zigzag.',
      question: 'You show the machine a zigzag. It was never taught a zigzag. What will it do?',
      guessLegend: 'What will the machine say about a zigzag?',
      options: [['unknown', 'It will say it does not know'], ['guess', 'It will pick one of its shapes anyway'], ['broken', 'It will stop working'], ['new', 'It will add a new shape called zigzag']], answer: 'guess',
      tryText: 'Test the machine with a zigzag, a triangle and a cross. Then set the not-sure level so it says "not sure" for those, but still knows a ring.',
      hint: 'Raise the not-sure level a little at a time. Stop when the zigzag, triangle and cross are "not sure" but the ring is still named.',
      explain: [
        ['a', 'The machine always picks the example it looks most like. It only says "not sure" if a person builds that in.', 'Yes. A not-sure level helps. But if it is too high, the machine also refuses shapes it knows. Be careful with machines that always sound sure.'],
        ['b', 'The machine knows which things it has not seen.', 'It has no idea what it has not seen. It just finds the closest example.'],
        ['c', 'A machine that does not know will stop.', 'It does not stop. It gives an answer unless someone builds in a not-sure level.']
      ], right: 'a'
    },
    {
      id: 'own', title: 'Teach it your own',
      story: 'Now teach the machine two shapes of your own. You choose the names and the examples.',
      question: 'Who decides what the machine learns?',
      guessLegend: 'Who decides what it learns?',
      options: [['machine', 'The machine decides by itself'], ['you', 'You do, with the examples you choose'], ['browser', 'The web browser decides'], ['nobody', 'Nobody. It just happens']], answer: 'you',
      tryText: 'Name your two shapes. Draw at least 2 examples of each. Then test the machine with new drawings.',
      hint: 'Try giving it only one kind of example, then a mix. Does it change what the machine says?',
      explain: [
        ['a', 'The machine only has your examples. If they are few, messy or leave things out, it will make mistakes.', 'Yes. People choose the examples, so people are responsible for what a machine learns.'],
        ['b', 'The machine works out the shapes on its own.', 'It cannot. Without your examples it knows nothing.'],
        ['c', 'The browser decides what the machine learns.', 'The browser only runs the page. The examples came from you.']
      ], right: 'a'
    }
  ];

  // Each round is written with the right guess and the right reason first. place() moves them to a different spot
  // from round to round (1 = first), so "always pick the first one" does not work.
  var GUESS_AT = [2, 4, 1, 3, 4], REASON_AT = [3, 1, 2, 3, 2];
  function moveTo(list, isRight, pos) {
    var from = -1;
    list.forEach(function (x, i) { if (isRight(x)) from = i; });
    if (from < 0) return;
    var item = list.splice(from, 1)[0];
    list.splice(Math.min(pos, list.length), 0, item);
  }
  ROUNDS.forEach(function (r, i) {
    moveTo(r.options, function (o) { return o[0] === r.answer; }, GUESS_AT[i] - 1);
    moveTo(r.explain, function (e) { return e[0] === r.right; }, REASON_AT[i] - 1);
  });

  return {
    N: N, TOLERANCE: TOLERANCE, KINDS: KINDS, NAMES: NAMES, SIZES: SIZES, UNKNOWN: UNKNOWN,
    blank: blank, count: count, fromRows: fromRows, toRows: toRows, center: center, blur: blur, prepare: prepare, alike: alike,
    classify: classify, synth: synth, trial: trial, readyMachine: readyMachine, knownSample: knownSample,
    ROUNDS: ROUNDS, EXPLAIN_LEGEND: EXPLAIN_LEGEND
  };
});
