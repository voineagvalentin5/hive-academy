/* Balance lab page. Each round: Guess -> Try it -> Explain. Rules and words live in engine.js. Nothing leaves the page. */
(function () {
  'use strict';
  var L = window.HiveLab;
  var E = window.HiveBalance;
  var el = L.el, svg = L.svg, clear = L.clear;
  var action = L.action, off = L.off, strong = L.strong, head = L.head;
  var ROUNDS = E.ROUNDS;
  function $(id) { return document.getElementById(id); }
  function optionLabel(r, value) { var o = r.options.filter(function (x) { return x[0] === value; })[0]; return o ? o[1] : value; }
  function plural(n, one, many) { return n === 1 ? one : many; }

  /* ---- the scale: a 3D beam balance (scale3d.html in an auto-sizing frame, real torque physics).
     The flat SVG scale below stays as the fallback when a device has no WebGL. Same { node, show } either way. ---- */
  var frameHeight = 0; // the last height the 3D frame asked for, so a new step does not jump
  function has3D() {
    try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
    catch (e) { return false; }
  }
  function makeScale() {
    var flat = makeFlatScale();
    if (!has3D()) return flat;
    var wrap = el('div', { class: 'scale3d' });
    var frame = document.createElement('iframe');
    frame.className = 'scale3d__frame';
    frame.title = 'A 3D balance scale. It tips toward the heavier side and is level when both sides weigh the same.';
    frame.setAttribute('src', 'scale3d.html?embed=1');
    frame.setAttribute('allow', 'xr-spatial-tracking; fullscreen');
    frame.setAttribute('scrolling', 'no');
    if (frameHeight) frame.style.height = frameHeight + 'px';
    var full = document.createElement('a');
    full.className = 'scale3d__full'; full.href = 'scale3d.html';
    full.appendChild(document.createTextNode('Open Full-Screen / Quest 3S WebXR '));
    var arrow = document.createElement('span'); arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '↗'; full.appendChild(arrow);
    wrap.appendChild(frame); wrap.appendChild(full);
    var ready = false, pending = null, last = null, gone = false;
    function send() { if (ready && pending && frame.contentWindow) { frame.contentWindow.postMessage(pending, location.origin); pending = null; } }
    function useFlat() {
      if (gone) return; gone = true; window.removeEventListener('message', onMsg);
      if (wrap.parentNode) wrap.parentNode.replaceChild(flat.node, wrap);
      if (last) flat.show(last[0], last[1]);
    }
    function onMsg(e) {
      if (!wrap.isConnected) { window.removeEventListener('message', onMsg); return; }
      if (e.origin !== location.origin || e.source !== frame.contentWindow || !e.data) return;
      var t = e.data.type;
      if (t === 'hive-balance-ready') { ready = true; send(); }
      else if (t === 'hive-balance-height') {
        var h = Math.round(+e.data.height);
        if (h > 0 && h < 5000) { frame.style.height = h + 'px'; frameHeight = h; }
      } else if (t === 'hive-balance-nogl') useFlat();
    }
    window.addEventListener('message', onMsg);
    return {
      node: wrap,
      show: function (state, o) {
        o = o || {};
        last = [state, o];
        if (gone) { flat.show(state, o); return; }
        pending = { type: 'hive-balance-show', state: { L: { x: state.L.x, c: state.L.c }, R: { x: state.R.x, c: state.R.c }, xv: state.xv },
          xTry: o.xTry == null ? null : o.xTry, bagText: o.bagText || 'x', labels: o.labels || null };
        send();
      }
    };
  }

  /* the flat scale (fallback): a beam that tips, two pans with bags and weights */
  function makeFlatScale() {
    var s = svg('svg', { viewBox: '0 0 420 300', class: 'scale', 'aria-hidden': 'true', focusable: 'false' });
    s.appendChild(svg('path', { d: 'M210 76 L174 268 L246 268 Z', class: 'sc-stand' }));
    s.appendChild(svg('rect', { x: 138, y: 266, width: 144, height: 12, rx: 6, class: 'sc-base' }));
    var panL = svg('g'), panR = svg('g');
    var beam = svg('g', null, [svg('rect', { x: 56, y: 64, width: 308, height: 12, rx: 6, class: 'sc-beam' })]);
    var pivot = svg('circle', { cx: 210, cy: 70, r: 12, class: 'sc-pivot' });
    [panL, panR, beam, pivot].forEach(function (n) { s.appendChild(n); });
    var angle = 0, raf = 0;

    function place(deg) {
      angle = deg;
      var rad = deg * Math.PI / 180, dx = 150 * Math.cos(rad), dy = 150 * Math.sin(rad);
      beam.setAttribute('transform', 'rotate(' + deg.toFixed(2) + ' 210 70)');
      panL.setAttribute('transform', 'translate(' + (210 - dx).toFixed(1) + ' ' + (70 - dy).toFixed(1) + ')');
      panR.setAttribute('transform', 'translate(' + (210 + dx).toFixed(1) + ' ' + (70 + dy).toFixed(1) + ')');
    }
    function animate(to) {
      window.cancelAnimationFrame(raf);
      if (L.reducedMotion() || Math.abs(to - angle) < 0.01) { place(to); return; }
      var from = angle, t0 = null;
      function step(ts) {
        if (t0 === null) t0 = ts;
        var k = Math.min(1, (ts - t0) / 500), e = 1 - Math.pow(1 - k, 3);
        place(from + (to - from) * e);
        if (k < 1) raf = window.requestAnimationFrame(step);
      }
      raf = window.requestAnimationFrame(step);
    }
    function bag(g, x, y, text) {
      var b = svg('g', { class: 'sc-bag', transform: 'translate(' + x + ' ' + y + ')' });
      b.appendChild(svg('path', { d: 'M12 4 Q20 -1 28 4 L31 11 Q40 20 37 30 Q35 36 20 36 Q5 36 3 30 Q0 20 9 11 Z', class: 'sc-sack' }));
      b.appendChild(svg('path', { d: 'M11 6 Q20 11 29 6', class: 'sc-tie' }));
      b.appendChild(svg('text', { x: 20, y: 29, 'text-anchor': 'middle', class: 'sc-bagtext', text: text }));
      g.appendChild(b);
    }
    function fillPan(g, p, bagText, label) {
      clear(g);
      g.appendChild(svg('path', { d: 'M0 0 L-62 118 M0 0 L62 118', class: 'sc-string' }));
      g.appendChild(svg('rect', { x: -72, y: 118, width: 144, height: 10, rx: 5, class: 'sc-plate' }));
      var inner = svg('g');
      var cx = -70, rowY = 118, rowH = 0, top = 118, i, items = [];
      for (i = 0; i < p.x; i++) items.push({ t: 'b', w: 40, h: 36, gap: 3 });
      for (i = 0; i < p.c; i++) items.push({ t: 'w', w: 16, h: 16, gap: 3 });
      items.forEach(function (it) {
        if (cx + it.w > 70.1) { rowY -= rowH + 4; cx = -70; rowH = 0; }
        if (it.t === 'b') bag(inner, cx, rowY - it.h, bagText);
        else inner.appendChild(svg('rect', { x: cx, y: rowY - it.h, width: it.w, height: it.h, rx: 3, class: 'sc-w' }));
        top = Math.min(top, rowY - it.h);
        cx += it.w + it.gap; rowH = Math.max(rowH, it.h);
      });
      if (top < 14) { // a very full pan is drawn a little smaller so it never touches the beam
        var k = (118 - 14) / (118 - top);
        inner.setAttribute('transform', 'translate(0 118) scale(' + k.toFixed(3) + ') translate(0 -118)');
      }
      g.appendChild(inner);
      g.appendChild(svg('text', { x: 0, y: 154, 'text-anchor': 'middle', class: 'sc-label', text: label }));
    }
    place(0);
    return {
      node: s,
      show: function (state, o) {
        o = o || {};
        var d = E.diff(state, o.xTry);
        fillPan(panL, state.L, o.bagText || 'x', o.labels ? o.labels[0] : E.sideText(state.L));
        fillPan(panR, state.R, o.bagText || 'x', o.labels ? o.labels[1] : E.sideText(state.R));
        pivot.setAttribute('class', 'sc-pivot' + (d === 0 ? ' is-level' : ''));
        animate(E.tiltDegrees(d));
      }
    };
  }
  function stateLine(p, d) {
    p.className = 'scalestate ' + (d === 0 ? 'is-level' : 'is-off');
    clear(p);
    p.appendChild(el('strong', { text: d === 0 ? 'Level' : 'Not level' }));
    p.appendChild(document.createTextNode(d === 0 ? 'Both sides weigh the same.' : 'The ' + (d > 0 ? 'right' : 'left') + ' side is heavier, so it goes down.'));
  }

  /* ---- step 1: Guess ---- */
  function renderGuess(r, api) {
    head(api, 'Guess first', function () { return r.story + ' ' + r.question + ' ' + r.options.map(function (o) { return o[1]; }).join('. '); });
    api.coach.appendChild(el('p', { class: 'prompt' }, [r.story + ' ', strong(r.question)]));
    var lock;
    var group = L.choiceGroup({
      legend: r.guessLegend,
      options: r.options.map(function (o) { return { value: o[0], label: o[1] }; }),
      onChange: function () { off(lock, false); }
    });
    api.coach.appendChild(group.node);
    var fb = L.feedback(api.coach);
    lock = action(r.kind === 'practice' ? 'Start practice' : 'Lock in my guess', 'btn-lab--gold', function () {
      var v = group.value();
      if (!v) { fb.show('info', 'Pick one', 'Choose an answer first.'); return; }
      api.scratch.guess = v;
      api.next();
    });
    off(lock, true);
    api.coach.appendChild(el('div', { class: 'btn-row' }, [lock]));
    api.coach.appendChild(el('p', { class: 'small', text: r.kind === 'practice' ? 'You can change the level later by choosing round 7 again.' : 'A guess is not a test, and nothing is scored.' }));

    clear(api.stage);
    var st = r.kind === 'practice' ? ROUNDS[1].state : r.state;
    var scale = makeScale();
    var eq = el('p', { class: 'eq', text: r.eqText || E.equation(st) });
    var line = el('p', { class: 'scalestate' });
    var contents = el('p', { class: 'contents', text: 'Left pan: ' + (r.id === 'equals' ? '8 + 4 weights' : E.sideWords(st.L)) + '. Right pan: ' + (r.id === 'equals' ? 'a bag and 5 weights' : E.sideWords(st.R)) + '.' });
    api.stage.appendChild(eq); api.stage.appendChild(scale.node); api.stage.appendChild(line); api.stage.appendChild(contents);
    scale.show(st, { bagText: r.bagLabel || 'x', labels: r.id === 'equals' ? ['8 + 4', '? + 5'] : null });
    stateLine(line, 0);
  }

  /* ---- step 2: Try it, "8 + 4 = ? + 5": fill the bag until the scale is level ---- */
  function tryFill(r, api) {
    api.extra = r.tryText;
    head(api, 'Try it', function () { return r.tryText; });
    api.coach.appendChild(el('p', { class: 'prompt', text: r.tryText }));
    api.coach.appendChild(el('p', { class: 'guessline' }, ['Your guess: ', strong(optionLabel(r, api.scratch.guess))]));
    var hintBox = el('div');
    var val;
    api.coach.appendChild(hintBox);
    api.coach.appendChild(el('div', { class: 'btn-row' }, [
      action('Need a hint?', '', function () { hintBox.textContent = ''; hintBox.appendChild(el('p', { class: 'hint', text: 'Hint: ' + r.hint })); }),
      action('Show me', '', function () { val.set(Number(r.answer)); })
    ]));

    clear(api.stage);
    var scale = makeScale();
    var eq = el('p', { class: 'eq', text: r.eqText });
    var line = el('p', { class: 'scalestate' });
    var contents = el('p', { class: 'contents' });
    api.stage.appendChild(eq); api.stage.appendChild(scale.node); api.stage.appendChild(line); api.stage.appendChild(contents);
    val = L.stepper({ name: 'Weights in the bag', value: 0, min: 0, max: 14, lessLabel: 'Fewer weights in the bag', moreLabel: 'More weights in the bag', onChange: function () { paint(); } });
    api.stage.appendChild(el('div', { class: 'field' }, [el('span', { class: 'field__name', text: 'Weights in the bag' }), val.node]));
    var fb = L.feedback(api.stage);
    var why = action('Why does it work? →', 'btn-lab--gold', function () { api.next(); });
    var whyRow = el('div', { class: 'btn-row' }, [why]);
    whyRow.hidden = true;
    api.stage.appendChild(whyRow);

    function paint() {
      var v = val.get();
      var d = E.diff(r.state, v);
      scale.show(r.state, { xTry: v, bagText: String(v), labels: ['8 + 4', '? + 5'] });
      stateLine(line, d);
      contents.textContent = 'Left pan: 8 + 4 = ' + E.weight(r.state, 'L', v) + ' weights. Right pan: ' + v + ' in the bag + 5 = ' + E.weight(r.state, 'R', v) + ' weights.';
      if (d === 0) {
        fb.show('good', 'Level', 'With ' + v + ' in the bag, both sides weigh ' + E.weight(r.state, 'L', v) + '. ' + (api.scratch.guess === r.answer ? 'Your guess was right.' : 'You guessed ' + api.scratch.guess + '. Now you can see that ' + v + ' is the number that works.'));
        whyRow.hidden = false;
      } else {
        fb.show('info', d > 0 ? 'The right side is heavier' : 'The left side is heavier', 'With ' + v + ' in the bag, the ' + (d > 0 ? 'right' : 'left') + ' side weighs ' + Math.abs(d) + ' more. Try another number.');
        whyRow.hidden = true;
      }
    }
    paint();
  }

  /* ---- step 2: Try it, find the secret number by doing the same to both sides ---- */
  function trySolve(r, api) {
    var practice = r.kind === 'practice';
    var level = practice ? Number(api.scratch.guess) : 0;
    var rng = L.rng((Math.random() * 4294967296) >>> 0);
    var cur = practice ? E.generate(level, rng) : E.copy(r.state);
    var start = E.copy(cur);
    var hist = [], xTry = null, everSolved = false, tally = 0;
    var first = r.first || null;

    api.extra = r.tryText;
    head(api, 'Try it', function () { return r.tryText; });
    api.coach.appendChild(el('p', { class: 'prompt', text: r.tryText }));
    if (!practice) api.coach.appendChild(el('p', { class: 'guessline' }, ['Your guess: ', strong(optionLabel(r, api.scratch.guess))]));
    var hintBox = el('div');
    api.coach.appendChild(hintBox);
    var tallyEl = el('p', { class: 'tally' });
    var tools = el('div', { class: 'btn-row' }, [
      action('Need a hint?', '', function () { hintBox.textContent = ''; hintBox.appendChild(el('p', { class: 'hint', text: 'Hint: ' + r.hint })); }),
      action('Show me the next step', '', function () {
        if (cur.broken) { fb.show('info', 'Press Undo first', 'The scale is not level. Press Undo, then try again.'); return; }
        var st = E.nextStep(cur);
        if (!st) { fb.show('info', 'Nothing left to do', 'The bag is already alone.'); return; }
        run(st.op, st.n, 'both', 'Next step: ' + E.describeStep(st));
      })
    ]);
    api.coach.appendChild(tools);
    if (practice) api.coach.appendChild(tallyEl);

    clear(api.stage);
    var scale = makeScale();
    var eq = el('p', { class: 'eq' });
    var line = el('p', { class: 'scalestate' });
    var contents = el('p', { class: 'contents' });
    api.stage.appendChild(eq); api.stage.appendChild(scale.node); api.stage.appendChild(line); api.stage.appendChild(contents);

    var fb = L.feedback(api.stage); // what just happened sits right under the scale, above the buttons
    var why = action('Why does it work? →', 'btn-lab--gold', function () { api.next(); });
    var whyRow = el('div', { class: 'btn-row' }, practice
      ? [action('Another one', '', function () { newOne(); }), why]
      : [why]);
    whyRow.hidden = true;
    api.stage.appendChild(whyRow);

    var ops = el('div', { class: 'ops', role: 'group', 'aria-label': 'Change the scale' });
    api.stage.appendChild(ops);
    ops.appendChild(el('p', { class: 'ops__title', text: 'Change the scale' }));
    var nA = L.stepper({ name: 'How many weights or bags', value: first ? first.n : 1, min: 1, max: 12, lessLabel: 'Fewer', moreLabel: 'More', onChange: labels });
    var nG = L.stepper({ name: 'How many groups', value: 2, min: 2, max: 6, lessLabel: 'Fewer groups', moreLabel: 'More groups', onChange: labels });
    var bSub = action('', '', function () { run('subUnits', nA.get(), sides()); });
    var bAdd = action('', '', function () { run('addUnits', nA.get(), sides()); });
    var bBag = action('', '', function () { run('subBags', nA.get(), sides()); });
    var bShare = action('', '', function () { run('share', nG.get(), sides()); });
    ops.appendChild(el('div', { class: 'oprow' }, [el('span', { class: 'opname', text: 'How many?' }), nA.node, bSub, bAdd, bBag]));
    ops.appendChild(el('div', { class: 'oprow' }, [el('span', { class: 'opname', text: 'Equal groups' }), nG.node, bShare]));
    var sideName = 'side' + Math.random().toString(36).slice(2, 7);
    var radios = {};
    var seg = el('fieldset', { class: 'seg' }, [el('legend', { text: 'Which side?' })]);
    var segRow = el('div', { class: 'seg__row' });
    [['both', 'Both sides'], ['L', 'Left side only'], ['R', 'Right side only']].forEach(function (o) {
      var inp = el('input', { type: 'radio', name: sideName, value: o[0] });
      radios[o[0]] = inp;
      segRow.appendChild(el('label', null, [inp, el('span', { text: o[1] })]));
    });
    seg.appendChild(segRow);
    ops.appendChild(seg);
    radios[first ? first.which : 'both'].checked = true;
    var undo = action('Undo', '', function () {
      if (!hist.length) return;
      cur = hist.pop(); radios.both.checked = true;
      fb.show('info', 'Undone', 'Back to ' + E.equation(cur) + '.');
      paint();
    });
    var again = action('Start over', '', function () {
      cur = E.copy(start); hist = []; xTry = null; radios.both.checked = true;
      if (testBox) { testBox.checked = false; testWrap.hidden = true; }
      fb.show('info', 'Start over', 'Back to ' + E.equation(cur) + '.');
      paint();
    });
    ops.appendChild(el('div', { class: 'btn-row' }, [undo, again]));

    var testBox = null, testWrap = null, test = null;
    if (r.test) { // put a number in the bag and see whether the scale stays level
      test = L.stepper({ name: 'Number in the bag', value: 3, min: 0, max: 12, lessLabel: 'Fewer in the bag', moreLabel: 'More in the bag', onChange: function (v) { xTry = v; testMessage(); paint(); } });
      testBox = el('input', { type: 'checkbox' });
      testWrap = el('div', { class: 'field' }, [el('span', { class: 'field__name', text: 'Number in the bag' }), test.node]);
      testWrap.hidden = true;
      testBox.addEventListener('change', function () {
        testWrap.hidden = !testBox.checked;
        xTry = testBox.checked ? test.get() : null;
        if (testBox.checked) testMessage(); else fb.show('info', 'Secret again', 'The bag holds its secret number again.');
        paint();
      });
      ops.appendChild(el('label', { class: 'testbox' }, [testBox, 'Test a number in the bag']));
      ops.appendChild(testWrap);
    }

    function sides() { return ['both', 'L', 'R'].filter(function (k) { return radios[k].checked; })[0] || 'both'; }
    function labels() {
      var a = nA.get(), g = nG.get();
      bSub.textContent = 'Take off ' + a + ' ' + plural(a, 'weight', 'weights');
      bAdd.textContent = 'Add ' + a + ' ' + plural(a, 'weight', 'weights');
      bBag.textContent = 'Take off ' + a + ' ' + plural(a, 'bag', 'bags');
      bShare.textContent = 'Share into ' + g + ' groups';
    }
    function testMessage() {
      var d = E.diff(cur, xTry);
      fb.show(d === 0 ? 'good' : 'info', d === 0 ? 'Level' : 'Not level', 'With ' + xTry + ' in the bag, ' + (d === 0 ? 'both sides weigh the same.' : 'the ' + (d > 0 ? 'right' : 'left') + ' side is heavier and goes down.'));
    }
    function run(op, n, which, lead) {
      var res = E.apply(cur, op, n, which);
      if (!res.ok) { fb.show('info', 'Not possible', res.say); return; }
      hist.push(cur); cur = res.state;
      if (cur.broken) {
        var d = E.diff(cur);
        fb.show('try', 'Not level', res.say + ' The ' + (d > 0 ? 'right' : 'left') + ' side goes down: the two sides are not equal any more. Press Undo.');
      } else {
        fb.show('info', 'Done', (lead ? lead + ' ' : '') + res.say + ' Now: ' + E.equation(cur) + '.');
      }
      paint();
    }
    function newOne() {
      cur = E.generate(level, L.rng((Math.random() * 4294967296) >>> 0)); start = E.copy(cur); hist = []; xTry = null; everSolved = false;
      radios.both.checked = true;
      whyRow.hidden = tally === 0;
      fb.show('info', 'New equation', E.equation(cur) + '. Find the number in the bag.');
      paint();
    }
    function paint() {
      var v = E.solved(cur);
      var shown = xTry != null ? xTry : (v !== null ? v : null);
      scale.show(cur, { xTry: xTry, bagText: shown != null ? String(shown) : 'x' });
      eq.textContent = cur.broken ? E.equation(cur).replace(' = ', ' ≠ ') : E.equation(cur); // after a change to one side only, the sides are no longer equal
      if (cur.broken) eq.appendChild(el('span', { class: 'eq-note', text: '(not equal any more: press Undo)' }));
      else if (xTry != null) eq.appendChild(el('span', { class: 'eq-note', text: '(testing a number in the bag)' }));
      stateLine(line, E.diff(cur, xTry));
      contents.textContent = 'Left pan: ' + E.sideWords(cur.L) + '. Right pan: ' + E.sideWords(cur.R) + '.';
      off(undo, hist.length === 0);
      if (v !== null && !cur.broken && xTry == null) {
        fb.show('good', 'You found it', 'The bag holds ' + v + '. Check it in the first equation, ' + E.equation(start) + ': with ' + v + ' in the bag, both sides weigh ' + E.weight(start, 'L', v) + '.' +
          (!practice && api.scratch.guess === r.answer ? ' Your guess was right.' : ''));
        if (!everSolved) { everSolved = true; tally += 1; }
        whyRow.hidden = false;
      } else if (everSolved || tally > 0) {
        whyRow.hidden = false;
      }
      if (practice) tallyEl.textContent = tally === 0 ? 'Solved so far: none yet.' : 'Solved so far: ' + tally + '.';
    }
    labels();
    paint();
  }

  function renderTry(r, api) { if (r.kind === 'fill') tryFill(r, api); else trySolve(r, api); }

  /* ---- step 3: Explain ---- */
  function recap(r, api) {
    var g = api.scratch.guess;
    if (g == null) return '';
    if (r.kind === 'practice') return 'You practiced: ' + optionLabel(r, g) + '.';
    var ans = optionLabel(r, r.answer);
    if (r.id === 'both-sides') return g === r.answer ? 'Your guess was right: ' + ans + '.' : 'You guessed "' + optionLabel(r, g) + '". The scale did this: ' + ans + '.';
    return g === r.answer ? 'Your guess was right: the bag holds ' + ans + '.' : 'You guessed ' + optionLabel(r, g) + '. The bag holds ' + ans + '.';
  }
  function renderExplain(r, api) { L.explainStep(api, r, E.EXPLAIN_LEGEND, recap(r, api)); }

  /* ---- go ---- */
  var flow = new L.Flow({
    lab: 'balance', rounds: ROUNDS, focus: ['coach', 'stage', 'coach'],
    els: { rounds: $('rounds'), rail: $('rail'), coach: $('coach'), stage: $('stage') },
    render: [renderGuess, renderTry, renderExplain]
  });
  var doneIds = L.store.done('balance');
  var first = 0;
  for (var i = 0; i < ROUNDS.length; i++) { if (doneIds.indexOf(ROUNDS[i].id) < 0) { first = i; break; } }
  flow.start(first);
  $('reset').addEventListener('click', function () { flow.reset(); L.announce('Progress reset. Back to round 1.'); });
  L.registerOffline();
})();
