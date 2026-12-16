/* Graph Stories lab page. Each round: Guess -> Try it -> Explain. Rules and words live in engine.js. Nothing leaves the page. */
(function () {
  'use strict';
  var L = window.HiveLab;
  var E = window.HiveGraphs;
  var el = L.el, svg = L.svg, clear = L.clear, fmt = L.fmt;
  var action = L.action, off = L.off, strong = L.strong, head = L.head;
  var ROUNDS = E.ROUNDS;
  function $(id) { return document.getElementById(id); }
  function opt(r, v) { return r.options.filter(function (o) { return o[0] === v; })[0]; }
  function optionLabel(r, v) { var o = opt(r, v); return o ? o[1] : v; }
  function plural(n, one, many) { return n === 1 ? one : many; }
  function metres(n) { return fmt(n) + ' ' + plural(n, 'metre', 'metres'); }

  /* ---- a graph: grid, axes with words, lines, and a layer for what moves ---- */
  var W = 420, H = 300, PL = 56, PR = 16, PT = 14, PB = 58;
  function makeGraph(ax) {
    var pw = W - PL - PR, ph = H - PT - PB;
    function X(v) { return PL + (v - ax.x.min) / (ax.x.max - ax.x.min) * pw; }
    function Y(v) { return PT + ph - (v - ax.y.min) / (ax.y.max - ax.y.min) * ph; }
    var s = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'graph', 'aria-hidden': 'true', focusable: 'false' });
    var v;
    for (v = ax.x.min; v <= ax.x.max + 1e-9; v += ax.x.step) {
      s.appendChild(svg('line', { x1: X(v), x2: X(v), y1: PT, y2: PT + ph, class: 'g-grid' }));
      s.appendChild(svg('text', { x: X(v), y: PT + ph + 30, 'text-anchor': 'middle', class: 'g-tick', text: fmt(v) }));
    }
    for (v = ax.y.min; v <= ax.y.max + 1e-9; v += ax.y.step) {
      s.appendChild(svg('line', { x1: PL, x2: PL + pw, y1: Y(v), y2: Y(v), class: 'g-grid' }));
      s.appendChild(svg('text', { x: PL - 8, y: Y(v) + 5, 'text-anchor': 'end', class: 'g-tick', text: fmt(v) }));
    }
    s.appendChild(svg('path', { d: 'M' + PL + ' ' + PT + ' V' + (PT + ph) + ' H' + (PL + pw), class: 'g-axes' }));
    s.appendChild(svg('text', { x: PL + pw / 2, y: H - 8, 'text-anchor': 'middle', class: 'g-title', text: ax.x.label }));
    s.appendChild(svg('text', { x: 14, y: PT + ph / 2, 'text-anchor': 'middle', class: 'g-title', transform: 'rotate(-90 14 ' + (PT + ph / 2) + ')', text: ax.y.label }));
    var layer = svg('g');
    s.appendChild(layer);
    function pts(a) { return a.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join(' '); }
    return {
      node: s, X: X, Y: Y,
      reset: function () { clear(layer); },
      line: function (a, cls) { if (a.length > 1) layer.appendChild(svg('polyline', { points: pts(a), class: cls })); },
      seg: function (x1, y1, x2, y2, cls) { layer.appendChild(svg('line', { x1: X(x1), y1: Y(y1), x2: X(x2), y2: Y(y2), class: cls })); },
      dot: function (x, y, cls, r) { layer.appendChild(svg('circle', { cx: X(x), cy: Y(y), r: r || 7, class: cls })); },
      text: function (x, y, t, cls, anchor) { layer.appendChild(svg('text', { x: X(x), y: Y(y), 'text-anchor': anchor || 'start', class: cls || 'g-label', text: t })); },
      valueFromY: function (py) { return ax.y.min + ((PT + ph) - py) / ph * (ax.y.max - ax.y.min); },
      add: function (node) { s.appendChild(node); }
    };
  }
  function thumb(pts, ax) { // a small picture of a graph, to sit beside its words
    var s = svg('svg', { viewBox: '0 0 112 80', class: 'thumb', 'aria-hidden': 'true', focusable: 'false' });
    function X(v) { return 10 + (v - ax.x.min) / (ax.x.max - ax.x.min) * 94; }
    function Y(v) { return 70 - (v - ax.y.min) / (ax.y.max - ax.y.min) * 58; }
    s.appendChild(svg('path', { d: 'M8 6 V72 H106', class: 'th-axes' }));
    s.appendChild(svg('polyline', { points: pts.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join(' '), class: 'th-line' }));
    return s;
  }

  /* ---- scenes: a track (walking away from home) and a hill (a walk over ground that goes up and down) ---- */
  function makeTrack(maxD) {
    var x0 = 72, x1 = 396, y = 58;
    var s = svg('svg', { viewBox: '0 0 420 96', class: 'scene', 'aria-hidden': 'true', focusable: 'false' });
    s.appendChild(svg('path', { d: 'M14 58 V38 L32 22 L50 38 V58 Z', class: 'sc-house' }));
    s.appendChild(svg('text', { x: 32, y: 78, 'text-anchor': 'middle', class: 'sc-tag', text: 'Home' }));
    s.appendChild(svg('line', { x1: x0, x2: x1, y1: y, y2: y, class: 'sc-ground' }));
    for (var m = 0; m <= maxD + 1e-9; m += 2) {
      var x = x0 + (m / maxD) * (x1 - x0);
      s.appendChild(svg('line', { x1: x, x2: x, y1: y - 6, y2: y + 6, class: 'sc-tick' }));
      s.appendChild(svg('text', { x: x, y: y + 24, 'text-anchor': 'middle', class: 'sc-num', text: fmt(m) }));
    }
    var dot = svg('circle', { cx: x0, cy: y - 16, r: 11, class: 'sc-walker' });
    s.appendChild(dot);
    return { node: s, set: function (d) { dot.setAttribute('cx', (x0 + (d / maxD) * (x1 - x0)).toFixed(1)); } };
  }
  function makeHill() {
    var P = [[24, 98], [112, 36], [252, 36], [396, 98]], lens = [], total = 0, i;
    for (i = 1; i < P.length; i++) { var l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); lens.push(l); total += l; }
    function at(f) { var d = f * total; for (var k = 0; k < lens.length; k++) { if (d <= lens[k] + 1e-9) { var u = d / lens[k]; return [P[k][0] + (P[k + 1][0] - P[k][0]) * u, P[k][1] + (P[k + 1][1] - P[k][1]) * u]; } d -= lens[k]; } return P[P.length - 1]; }
    var s = svg('svg', { viewBox: '0 0 420 132', class: 'scene', 'aria-hidden': 'true', focusable: 'false' });
    s.appendChild(svg('polygon', { points: P.map(function (p) { return p.join(','); }).concat(['396,124', '24,124']).join(' '), class: 'sc-hill' }));
    s.appendChild(svg('path', { d: 'M4 98 V82 L14 72 L24 82 V98 Z', class: 'sc-house' }));
    s.appendChild(svg('text', { x: 14, y: 116, 'text-anchor': 'middle', class: 'sc-tag', text: 'Home' }));
    s.appendChild(svg('rect', { x: 405, y: 84, width: 4, height: 14, class: 'sc-tree' }));
    s.appendChild(svg('circle', { cx: 407, cy: 78, r: 10, class: 'sc-tree' }));
    s.appendChild(svg('text', { x: 404, y: 116, 'text-anchor': 'middle', class: 'sc-tag', text: 'Park' }));
    var dot = svg('circle', { cx: P[0][0], cy: P[0][1] - 12, r: 10, class: 'sc-walker' });
    s.appendChild(dot);
    return { node: s, set: function (d, maxD) { var p = at(Math.max(0, Math.min(1, d / maxD))); dot.setAttribute('cx', p[0].toFixed(1)); dot.setAttribute('cy', (p[1] - 12).toFixed(1)); } };
  }

  /* ---- the 3D scene (story3d.html in an auto-sizing frame): a walk, a race or a taxi ride, with a graph board that
     draws the same story. The flat track and hill stay as the fallback. set(d, maxD, extra) matches the flat scenes. ---- */
  function scene3d(r, flat) {
    var f = window.HiveLab3D.frame({
      page: 'story3d.html',
      title: 'A 3D scene of this story, with a graph board behind it that draws the story as it happens.',
      fallback: flat ? function () { var s = flat(); return { node: s.node, show: function (p) { s.set(p.d, p.maxD); } }; } : null
    });
    return {
      node: f.node,
      set: function (d, maxD, extra) {
        var p = { round: r.id, d: d, maxD: maxD };
        if (extra) for (var k in extra) p[k] = extra[k];
        f.show(p);
      }
    };
  }

  /* ---- time: a slider, and a Play button for those who are not asking for reduced motion ---- */
  function timeControls(T, onTime) {
    var id = 'time' + Math.random().toString(36).slice(2, 7);
    var input = el('input', { type: 'range', id: id, min: 0, max: T, step: 0.5, value: 0 });
    var out = el('output', { class: 'timeout', for: id, text: '0 s' });
    var play = null, t = 0, raf = 0, last = 0, playing = false;
    function set(v) { t = Math.max(0, Math.min(T, v)); input.value = t; out.textContent = fmt(t) + ' s'; onTime(t); }
    function stop() { playing = false; window.cancelAnimationFrame(raf); if (play) play.textContent = 'Play'; }
    function step(ts) {
      if (!last) last = ts;
      var dt = (ts - last) / 1000; last = ts;
      set(Math.min(T, t + dt * 1.2));
      if (t >= T) stop(); else raf = window.requestAnimationFrame(step);
    }
    input.addEventListener('input', function () { stop(); set(Number(input.value)); });
    var kids = [el('label', { for: id, text: 'Time' }), input, out];
    if (!L.reducedMotion()) {
      play = action('Play', '', function () {
        if (playing) { stop(); return; }
        if (t >= T) set(0);
        playing = true; play.textContent = 'Pause'; last = 0; raf = window.requestAnimationFrame(step);
      });
      kids.push(play);
    }
    return { node: el('div', { class: 'timebox' }, kids), input: input, set: set, get: function () { return t; }, stop: stop };
  }

  function seg(legend, name, items, onPick, firstValue) { // a row of round choices, used where there are only a few
    var fs = el('fieldset', { class: 'sides seg' }, [el('legend', { text: legend })]);
    var row = el('div', { class: 'seg__row' });
    var inputs = {};
    items.forEach(function (it) {
      var inp = el('input', { type: 'radio', name: name, value: it[0] });
      inputs[it[0]] = inp;
      inp.addEventListener('change', function () { onPick(it[0]); });
      row.appendChild(el('label', null, [inp, el('span', { text: it[1] })]));
    });
    fs.appendChild(row);
    inputs[firstValue].checked = true;
    return { node: fs, value: function () { return items.filter(function (it) { return inputs[it[0]].checked; })[0][0]; }, set: function (v) { inputs[v].checked = true; onPick(v); } };
  }
  function fareCard(plan, cls) {
    var p = E.PLANS[plan];
    return el('div', { class: 'farecard' + (cls || '') }, [el('h3', { text: p.name }), el('p', { text: p.say.charAt(0).toUpperCase() + p.say.slice(1) + '.' })]);
  }
  function costTable(caption, kmMax, fns) { // every cost, for anyone who is not reading the picture
    var rows = [['Distance (km)'].concat(range(0, kmMax))];
    fns.forEach(function (f) { rows.push([f[0]].concat(range(0, kmMax).map(f[1]))); });
    var tbl = el('table', { class: 'numtable' }, [el('caption', { text: caption })].concat(rows.map(function (r) {
      return el('tr', null, r.map(function (c, i) { return i === 0 ? el('th', { scope: 'row', text: c }) : el('td', { text: String(c) }); }));
    })));
    return el('details', { class: 'moredata' }, [el('summary', { text: 'See all the numbers' }), el('div', { class: 'tablewrap', role: 'region', 'aria-label': caption }, [tbl])]);
  }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) o.push(i); return o; }

  /* ---- step 1: Guess ---- */
  function renderGuess(r, api) {
    head(api, 'Guess first', function () { return r.story + ' ' + r.question + ' ' + r.options.map(function (o) { return (r.kind === 'match' ? 'Graph ' + o[0] + ': ' : '') + o[1]; }).join('. '); });
    api.coach.appendChild(el('p', { class: 'prompt' }, [r.story + ' ', strong(r.question)]));
    var lock;
    var group = L.choiceGroup({
      legend: r.guessLegend,
      options: r.options.map(function (o) {
        var item = { value: o[0], label: r.kind === 'match' ? 'Graph ' + o[0] + ': ' + o[1] : o[1] };
        if (r.kind === 'match') item.node = thumb(o[2], r.axes);
        return item;
      }),
      onChange: function () { off(lock, false); }
    });
    api.coach.appendChild(group.node);
    var fb = L.feedback(api.coach);
    lock = action('Lock in my guess', 'btn-lab--gold', function () {
      var v = group.value();
      if (!v) { fb.show('info', 'Pick one', 'Choose a guess first.'); return; }
      api.scratch.guess = v;
      api.next();
    });
    off(lock, true);
    api.coach.appendChild(el('div', { class: 'btn-row' }, [lock]));
    api.coach.appendChild(el('p', { class: 'small', text: 'A guess is not a test, and nothing is scored.' }));

    clear(api.stage);
    if (r.kind === 'match') {
      var sc = scene3d(r, function () { return r.scene === 'hill' ? makeHill() : makeTrack(r.axes.y.max); });
      api.stage.appendChild(sc.node);
      sc.set(0, r.axes.y.max, { t: 0 });
      var g0 = makeGraph(r.axes);
      api.stage.appendChild(g0.node);
      api.stage.appendChild(el('p', { class: 'gwords', text: 'The graph will show time across the bottom and ' + (r.scene === 'hill' ? 'how far she has walked' : 'how far from home he is') + ' up the side.' }));
    } else if (r.kind === 'rate') {
      var s1 = scene3d(r, null);
      api.stage.appendChild(s1.node);
      s1.set(0, r.axes.y.max, { t: 0 });
      var g1 = makeGraph(r.axes);
      var A = r.walkers.ana.pts, B = r.walkers.ben.pts;
      g1.line(A, 'g-line'); g1.line(B, 'g-line g-line--b');
      g1.text(4, 8.7, 'Ana', 'g-label g-label--a', 'middle'); g1.text(8, 8.7, 'Ben', 'g-label g-label--b', 'end');
      api.stage.appendChild(g1.node);
      api.stage.appendChild(el('p', { class: 'gwords', text: E.words(A).replace(/the line/g, "Ana's line") + ' ' + E.words(B).replace(/the line/g, "Ben's line") }));
    } else if (r.kind === 'draw') {
      var tr = scene3d(r, function () { return makeTrack(r.axes.y.max); });
      api.stage.appendChild(tr.node);
      tr.set(0, r.axes.y.max, { t: 0, pts: E.leoPoints([0, 0, 0, 0]) });
      api.stage.appendChild(makeGraph(r.axes).node);
    } else if (r.kind === 'rule') {
      api.stage.appendChild(el('div', { class: 'farecards' }, [fareCard('A')]));
      var s2 = scene3d(r, null); api.stage.appendChild(s2.node); s2.set(0, 0, { km: 0 });
      api.stage.appendChild(makeGraph(r.axes).node);
    } else {
      api.stage.appendChild(el('div', { class: 'farecards' }, [fareCard('A'), fareCard('B', ' farecard--b')]));
      var s3 = scene3d(r, null); api.stage.appendChild(s3.node); s3.set(0, 0, { km: 0 });
      api.stage.appendChild(makeGraph(r.axes).node);
    }
  }

  /* shared pieces of the Try step */
  function tryFrame(r, api, extra) {
    api.extra = r.tryText;
    head(api, 'Try it', function () { return r.tryText; });
    api.coach.appendChild(el('p', { class: 'prompt', text: r.tryText }));
    api.coach.appendChild(el('p', { class: 'guessline' }, ['Your guess: ', strong(r.kind === 'match' ? 'Graph ' + api.scratch.guess : optionLabel(r, api.scratch.guess))]));
    var hintBox = el('div');
    api.coach.appendChild(hintBox);
    var btns = [action('Need a hint?', '', function () { hintBox.textContent = ''; hintBox.appendChild(el('p', { class: 'hint', text: 'Hint: ' + r.hint })); })];
    if (extra) btns.push(extra);
    api.coach.appendChild(el('div', { class: 'btn-row' }, btns));
  }
  function tryTail(api) { // the feedback and the way on, both under the picture
    var fb = L.feedback(api.stage);
    var why = action('Why does it work? →', 'btn-lab--gold', function () { api.next(); });
    var row = el('div', { class: 'btn-row' }, [why]);
    row.hidden = true;
    api.stage.appendChild(row);
    return { fb: fb, row: row };
  }

  /* ---- step 2: Try it, watch a walk and see the graph drawn ---- */
  function tryMatch(r, api) {
    var ax = r.axes, T = ax.x.max, truth = r.truth;
    var guessOpt = opt(r, api.scratch.guess), wrong = api.scratch.guess !== r.answer, finished = false;
    var tc, scene;
    var showMe = action('Show me', '', function () { tc.set(T); });
    tryFrame(r, api, showMe);

    clear(api.stage);
    scene = scene3d(r, function () { return r.scene === 'hill' ? makeHill() : makeTrack(ax.y.max); });
    var g = makeGraph(ax);
    var readout = el('p', { class: 'readout' });
    tc = timeControls(T, paint);
    api.stage.appendChild(scene.node); api.stage.appendChild(g.node); api.stage.appendChild(readout); api.stage.appendChild(tc.node);
    api.stage.appendChild(el('p', { class: 'sr-only', text: 'The real graph in words: ' + E.words(truth) }));
    var tail = tryTail(api);

    function paint(t) {
      var d = E.valueAt(truth, t);
      scene.set(d, ax.y.max, { t: t });
      g.reset();
      if (wrong) g.line(guessOpt[2], 'g-guess');
      g.line(truth.filter(function (p) { return p[0] < t; }).concat([[t, d]]), 'g-trace');
      g.dot(t, d, 'g-dot');
      readout.textContent = 'Time ' + fmt(t) + ' s. ' + (r.scene === 'hill' ? 'Walked ' : 'Distance from home ') + metres(d) + '.';
      tc.input.setAttribute('aria-valuetext', fmt(t) + ' seconds, ' + metres(d));
      if (t >= T && !finished) {
        finished = true;
        var lines = ['The gold line is the real graph. ' + E.words(truth)];
        if (r.scene === 'hill') lines.push('The path goes up and down, but the line is straight: she walks the same distance every second.');
        lines.push(wrong ? 'You guessed Graph ' + api.scratch.guess + ': ' + guessOpt[1].toLowerCase() + '. That is the grey dashed line. It does not match the walk.' : 'Your guess, Graph ' + api.scratch.guess + ', matches the walk.');
        tail.fb.show('good', 'You watched the whole walk', lines);
        tail.row.hidden = false;
      }
    }
    paint(0);
  }

  /* ---- step 2: Try it, measure the steepness: rise over run ---- */
  function tryRate(r, api) {
    var ax = r.axes, W2 = r.walkers, measured = { ana: false, ben: false }, last = {};
    var who = 'ana', t1 = 0, t2 = 2, sideSeg;
    tryFrame(r, api, action('Show me', '', function () { sideSeg.set('ben'); setT(0, 4); }));

    clear(api.stage);
    var s3d = scene3d(r, null);
    api.stage.appendChild(s3d.node);
    var g = makeGraph(ax);
    api.stage.appendChild(g.node);
    var tf = L.stepper({ name: 'From time (seconds)', value: t1, min: 0, max: 7, lessLabel: 'Earlier start time', moreLabel: 'Later start time', onChange: function (v) { t1 = v; if (t2 <= t1) t2 = t1 + 1; clampT(); sync(); paint(); } });
    var tt = L.stepper({ name: 'To time (seconds)', value: t2, min: 1, max: 8, lessLabel: 'Earlier end time', moreLabel: 'Later end time', onChange: function (v) { t2 = v; if (t1 >= t2) t1 = t2 - 1; clampT(); sync(); paint(); } });
    sideSeg = seg('Which walker?', 'walker' + Math.random().toString(36).slice(2, 6), [['ana', 'Ana'], ['ben', 'Ben']], function (v) { who = v; clampT(); sync(); paint(); }, 'ana');
    api.stage.appendChild(sideSeg.node);
    api.stage.appendChild(el('div', { class: 'drawgrid' }, [
      el('div', { class: 'field' }, [el('span', { class: 'field__name', text: 'From time (seconds)' }), tf.node]),
      el('div', { class: 'field' }, [el('span', { class: 'field__name', text: 'To time (seconds)' }), tt.node])
    ]));
    var tail = tryTail(api);
    function clampT() { var m = W2[who].pts[W2[who].pts.length - 1][0]; if (t2 > m) t2 = m; if (t1 >= t2) t1 = Math.max(0, t2 - 1); }
    function sync() { tf.set(t1, true); tt.set(t2, true); }
    function setT(a, b) { t1 = a; t2 = b; clampT(); sync(); paint(); }
    function paint() {
      var w = W2[who], m = E.rateBetween(w.pts, t1, t2);
      s3d.set(0, ax.y.max, { who: who, t1: t1, t2: t2 });
      g.reset();
      g.line(W2.ana.pts, 'g-line' + (who === 'ana' ? '' : ' g-line--thin'));
      g.line(W2.ben.pts, 'g-line g-line--b' + (who === 'ben' ? '' : ' g-line--thin'));
      g.text(4, 8.7, 'Ana', 'g-label g-label--a', 'middle'); g.text(8, 8.7, 'Ben', 'g-label g-label--b', 'end');
      g.seg(m.t1, m.d1, m.t2, m.d1, 'g-help'); g.seg(m.t2, m.d1, m.t2, m.d2, 'g-help');
      g.text((m.t1 + m.t2) / 2, m.d1 - 0.4, 'run ' + fmt(m.run) + ' s', 'g-label', 'middle');
      g.text(m.t2 + 0.15, (m.d1 + m.d2) / 2, 'rise ' + fmt(m.rise) + ' m', 'g-label');
      g.dot(m.t1, m.d1, 'g-dot' + (w.color === 'b' ? ' g-dot--b' : '')); g.dot(m.t2, m.d2, 'g-dot' + (w.color === 'b' ? ' g-dot--b' : ''));
      var lines = [w.name + ' is ' + metres(m.d1) + ' from home at ' + fmt(m.t1) + ' s and ' + metres(m.d2) + ' at ' + fmt(m.t2) + ' s.',
        'Rise (how far up): ' + fmt(m.rise) + ' m. Run (how long): ' + fmt(m.run) + ' s.',
        'Rise ÷ run = ' + fmt(m.rise) + ' ÷ ' + fmt(m.run) + ' = ' + fmt(m.rate) + ' metres each second.'];
      var prev = last[who];
      if (prev && (prev.t1 !== m.t1 || prev.t2 !== m.t2) && prev.rate === m.rate) lines.push('That is the same speed again. On a straight line, any two points give the same rate.');
      last[who] = m; measured[who] = true;
      if (measured.ana && measured.ben) {
        lines.push('You have measured both walkers: Ana ' + fmt(E.rateBetween(W2.ana.pts, 0, 4).rate) + ' m each second, Ben ' + fmt(E.rateBetween(W2.ben.pts, 0, 8).rate) + ' m each second. The steeper line is the faster walker.');
        tail.fb.show('good', 'Measured', lines); tail.row.hidden = false;
      } else tail.fb.show('info', 'Measured', lines);
    }
    paint();
  }

  /* ---- step 2: Try it, draw Leo's graph ---- */
  function tryDraw(r, api) {
    var ax = r.axes, times = r.times, vals = times.map(function () { return 0; }), steppers = [], handles = [], dragging = -1, checked = false;
    var tc, scene, g, words, hg, tail, play = 0;
    tryFrame(r, api, action('Show me', '', function () { r.want.forEach(function (v, i) { setVal(i, v, true); }); }));

    clear(api.stage);
    g = makeGraph(ax);
    api.stage.appendChild(g.node);
    hg = svg('g'); g.add(hg);
    times.forEach(function (t, i) {
      var h = svg('circle', { r: 11, class: 'g-handle', cx: g.X(t), cy: g.Y(0) });
      h.addEventListener('pointerdown', function (e) { dragging = i; h.setPointerCapture(e.pointerId); h.classList.add('is-drag'); e.preventDefault(); });
      h.addEventListener('pointermove', function (e) {
        if (dragging !== i) return;
        var box = g.node.getBoundingClientRect();
        setVal(i, Math.round(g.valueFromY((e.clientY - box.top) * (H / box.height))), false);
      });
      var done = function () { dragging = -1; h.classList.remove('is-drag'); };
      h.addEventListener('pointerup', done); h.addEventListener('pointercancel', done);
      hg.appendChild(h); handles.push(h);
    });
    words = el('p', { class: 'gwords' });
    api.stage.appendChild(words);
    api.stage.appendChild(el('p', { class: 'small', text: 'Drag the dots up and down, or use the buttons.' }));
    var grid = el('div', { class: 'drawgrid' });
    times.forEach(function (t, i) {
      var st = L.stepper({ name: 'Distance at ' + t + ' seconds', value: 0, min: ax.y.min, max: ax.y.max, lessLabel: 'Closer to home at ' + t + ' seconds', moreLabel: 'Farther from home at ' + t + ' seconds', onChange: function (v) { setVal(i, v, true); } });
      steppers.push(st);
      grid.appendChild(el('div', { class: 'field' }, [el('span', { class: 'field__name', text: 'At ' + t + ' seconds (metres)' }), st.node]));
    });
    api.stage.appendChild(grid);
    var checkBtn = action('Check my graph', 'btn-lab--gold', function () {
      var res = E.checkDraw(vals);
      checked = true;
      if (res.ok) { tail.fb.show('good', 'That is the graph', res.lines.concat(['Up is walking away, flat is standing still, down is coming home.'])); tail.row.hidden = false; }
      else { tail.fb.show('try', 'Not yet', res.lines); tail.row.hidden = true; }
    });
    var again = action('Start over', '', function () { vals.forEach(function (v, i) { setVal(i, 0, true); }); tail.fb.clear(); tail.row.hidden = true; });
    api.stage.appendChild(el('div', { class: 'btn-row' }, [checkBtn, again]));
    scene = scene3d(r, function () { return makeTrack(ax.y.max); });
    api.stage.appendChild(el('p', { class: 'ops__title', text: 'Play your graph' }));
    api.stage.appendChild(scene.node);
    tc = timeControls(ax.x.max, function () { paint(); });
    api.stage.appendChild(tc.node);
    tail = tryTail(api);

    function setVal(i, v, fromControl) {
      v = Math.max(ax.y.min, Math.min(ax.y.max, v));
      vals[i] = v; steppers[i].set(v, true);
      if (checked) { tail.fb.clear(); tail.row.hidden = true; checked = false; }
      paint();
    }
    function paint() {
      var pts = E.leoPoints(vals);
      g.reset();
      g.line(pts, 'g-line');
      var t = tc.get(), d = E.valueAt(pts, t);
      if (t > 0) g.dot(t, d, 'g-dot', 6);
      scene.set(d, ax.y.max, { t: t, pts: pts });
      handles.forEach(function (h, i) { h.setAttribute('cy', g.Y(vals[i]).toFixed(1)); });
      words.textContent = 'Your graph in words: ' + E.words(pts);
      tc.input.setAttribute('aria-valuetext', fmt(t) + ' seconds, ' + metres(d) + ' from home');
    }
    paint();
  }

  /* ---- step 2: Try it, a start fee plus a rate; and two plans that cross ---- */
  function tryFare(r, api) {
    var ax = r.axes, compare = r.kind === 'compare', km = 0, done = false;
    var st;
    tryFrame(r, api, action('Show me', '', function () { st.set(r.goalKm); }));

    clear(api.stage);
    api.stage.appendChild(el('div', { class: 'farecards' }, compare ? [fareCard('A'), fareCard('B', ' farecard--b')] : [fareCard('A')]));
    var s3f = scene3d(r, null);
    api.stage.appendChild(s3f.node);
    var g = makeGraph(ax);
    api.stage.appendChild(g.node);
    var readout = el('p', { class: 'readout' });
    api.stage.appendChild(readout);
    st = L.stepper({ name: 'Kilometres', value: 0, min: 0, max: 8, lessLabel: 'Fewer kilometres', moreLabel: 'More kilometres', onChange: function (v) { km = v; paint(); } });
    api.stage.appendChild(el('div', { class: 'field' }, [el('span', { class: 'field__name', text: 'Kilometres' }), st.node]));
    var fns = [['Plan A cost ($)', function (k) { return E.cost('A', k); }]];
    if (compare) fns.push(['Plan B cost ($)', function (k) { return E.cost('B', k); }]);
    api.stage.appendChild(costTable('Cost for each distance', 8, fns));
    var tail = tryTail(api);
    var lineA = range(0, 8).map(function (k) { return [k, E.cost('A', k)]; });
    var lineB = range(0, 8).map(function (k) { return [k, E.cost('B', k)]; });

    function paint() {
      var a = E.cost('A', km), b = E.cost('B', km);
      s3f.set(0, 0, { km: km });
      g.reset();
      g.line(lineA, 'g-line');
      if (compare) g.line(lineB, 'g-line g-line--b');
      if (!compare) {
        g.dot(0, 3, 'g-ring', 9); g.text(0.25, 4.4, 'start: $3', 'g-label g-label--a');
        g.seg(0, 3, 1, 3, 'g-help'); g.seg(1, 3, 1, 5, 'g-help'); g.text(1.15, 3.6, '+$2', 'g-label', 'start');
      } else {
        g.text(5.2, 11.2, 'Plan A', 'g-label g-label--a'); g.text(5.6, 18.5, 'Plan B', 'g-label g-label--b');
        if (km === E.equalAt()) g.dot(km, a, 'g-ring', 11);
      }
      g.dot(km, a, 'g-dot');
      if (compare) g.dot(km, b, 'g-dot g-dot--b');
      var lines;
      if (!compare) {
        lines = ['At ' + km + ' km: $3 to start, plus ' + km + ' × $2 = $' + a + '.'];
        readout.textContent = lines[0];
      } else {
        var c = E.cheaper(km);
        lines = ['At ' + km + ' km, Plan A costs $' + a + ' and Plan B costs $' + b + '. ' + (c === 'same' ? 'They cost the same.' : 'Plan ' + c + ' is cheaper.')];
        readout.textContent = lines[0];
      }
      var reached = km === r.goalKm;
      if (reached) {
        var guess = api.scratch.guess;
        var msg = compare ? [lines[0], 'Where the lines cross, both plans cost the same.', guess === r.answer ? 'Your guess for 6 km was right: ' + optionLabel(r, guess) + '.' : 'You guessed ' + optionLabel(r, guess) + ' for 6 km. Plan A costs $' + E.cost('A', 6) + ' and Plan B $' + E.cost('B', 6) + '.']
          : [lines[0], guess === r.answer ? 'Your guess was right.' : 'You guessed ' + optionLabel(r, guess) + '. Now you can see why it is $' + r.answer + '.'];
        tail.fb.show('good', compare ? 'Found it' : 'You reached 5 km', msg);
        done = true; tail.row.hidden = false;
      } else { tail.fb.clear(); tail.row.hidden = !done; }
    }
    paint();
  }

  function renderTry(r, api) {
    if (r.kind === 'match') tryMatch(r, api);
    else if (r.kind === 'rate') tryRate(r, api);
    else if (r.kind === 'draw') tryDraw(r, api);
    else tryFare(r, api);
  }

  /* ---- step 3: Explain ---- */
  function recap(r, api) {
    var g = api.scratch.guess;
    if (g == null) return '';
    var ok = g === r.answer;
    if (r.kind === 'match') return ok ? 'Your guess was right: Graph ' + g + '.' : 'You guessed Graph ' + g + '. The right graph is Graph ' + r.answer + ': ' + optionLabel(r, r.answer).toLowerCase() + '.';
    if (r.kind === 'rate') return ok ? 'Your guess was right: Ana walks ' + optionLabel(r, g) + '.' : 'You guessed ' + optionLabel(r, g) + '. Ana walks 2 metres each second.';
    if (r.kind === 'draw') return ok ? 'Your guess was right: ' + optionLabel(r, g) + '.' : 'You guessed ' + optionLabel(r, g) + '. After 5 seconds Leo is 6 metres from home.';
    if (r.kind === 'rule') return ok ? 'Your guess was right: ' + optionLabel(r, g) + '.' : 'You guessed ' + optionLabel(r, g) + '. A 5 km ride costs $13.';
    return ok ? 'Your guess was right: ' + optionLabel(r, g) + '.' : 'You guessed ' + optionLabel(r, g) + '. For 6 km, Plan A costs $15 and Plan B costs $18.';
  }
  function renderExplain(r, api) { L.explainStep(api, r, E.EXPLAIN_LEGEND, recap(r, api)); }

  /* ---- go ---- */
  var flow = new L.Flow({
    lab: 'graphs', rounds: ROUNDS, focus: ['coach', 'stage', 'coach'],
    els: { rounds: $('rounds'), rail: $('rail'), coach: $('coach'), stage: $('stage') },
    render: [renderGuess, renderTry, renderExplain]
  });
  var doneIds = L.store.done('graphs');
  var first = 0;
  for (var i = 0; i < ROUNDS.length; i++) { if (doneIds.indexOf(ROUNDS[i].id) < 0) { first = i; break; } }
  flow.start(first);
  $('reset').addEventListener('click', function () { flow.reset(); L.announce('Progress reset. Back to round 1.'); });
  L.registerOffline();
})();
