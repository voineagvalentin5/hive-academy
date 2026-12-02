/* Ratios lab page. Each round: Guess -> Try it -> Explain. Rules and words live in engine.js. Nothing leaves the page. */
(function () {
  'use strict';
  var L = window.HiveLab;
  var E = window.HiveRatios;
  var el = L.el, svg = L.svg, clear = L.clear;
  var ROUNDS = E.ROUNDS;
  function $(id) { return document.getElementById(id); }

  /* ---- little helpers ---- */
  function action(text, cls, fn) { // a button that stays focusable when it is not available (aria-disabled), so focus is never lost
    var b = el('button', { type: 'button', class: 'btn-lab' + (cls ? ' ' + cls : ''), text: text });
    b.addEventListener('click', function (e) { if (b.getAttribute('aria-disabled') === 'true') { e.preventDefault(); return; } fn(b); });
    return b;
  }
  function off(b, yes) { b.setAttribute('aria-disabled', yes ? 'true' : 'false'); }
  function strong(t) { return el('strong', { text: t }); }
  function head(api, title, spoken) {
    api.coach.appendChild(el('h2', { text: title }));
    var lb = L.listenButton(spoken);
    if (lb) api.coach.appendChild(el('div', { class: 'coach__tools' }, [lb]));
  }
  function optionLabel(r, value) { var o = r.options.filter(function (x) { return x[0] === value; })[0]; return o ? o[1] : value; }

  /* ---- the picture of a recipe: batch boxes, a double number line and a ratio table ---- */
  function legend(r) {
    return el('p', { class: 'tiles__legend' }, [
      el('span', null, [el('span', { class: 'key key--a', 'aria-hidden': 'true' }), r.names.a]),
      el('span', null, [el('span', { class: 'key key--b', 'aria-hidden': 'true' }), r.names.b])
    ]);
  }
  function row(k, n) {
    var d = el('div', { class: 'tile__row' }, [el('span', { class: 'tile__n', text: String(n) })]);
    if (n <= 8) { for (var i = 0; i < n; i++) d.appendChild(el('i', { class: 'pip pip--' + k })); }
    else { d.appendChild(el('i', { class: 'pip pip--' + k })); d.appendChild(el('span', { class: 'tile__n', text: '× ' + n })); }
    return d;
  }
  function tile(unit, small) {
    return el('div', { class: 'tile' + (small ? ' tile--small' : '') }, [row('a', unit.a), row('b', unit.b)]);
  }
  function unitWord(split, n) { return (split ? 'small batch' : 'batch') + (n === 1 ? '' : 'es'); }
  function totalsText(r, st) {
    var t = E.totals(r, st.unit, st.count);
    return st.count + ' ' + unitWord(st.split, st.count) + ': ' + t.a + ' ' + r.names.a + ' and ' + t.b + ' ' + r.names.b;
  }

  function numberLine(r, st) {
    var gk = E.givenKey(r), ak = r.ask, unit = st.unit, count = st.count;
    var x0 = 26, x1 = 392, yG = 58, yA = 132;
    var t = E.totals(r, unit, count);
    var maxG = Math.max(r.given, t[gk]) * 1.08;
    function X(v) { return x0 + (v / maxG) * (x1 - x0); }
    var color = { a: 'var(--qa)', b: 'var(--qb)' };
    var s = svg('svg', { viewBox: '0 0 420 186', class: 'nline', 'aria-hidden': 'true', focusable: 'false' });
    s.appendChild(svg('text', { x: x0, y: 16, class: 'nl-name', text: r.names[gk] + ' (you know)' }));
    s.appendChild(svg('text', { x: x0, y: 180, class: 'nl-name', text: r.names[ak] + ' (you want)' }));
    s.appendChild(svg('line', { x1: x0, x2: x1, y1: yG, y2: yG, stroke: color[gk], 'stroke-width': 3, 'stroke-linecap': 'round' }));
    s.appendChild(svg('line', { x1: x0, x2: x1, y1: yA, y2: yA, stroke: color[ak], 'stroke-width': 3, 'stroke-linecap': 'round' }));
    for (var k = 0; k <= count; k++) {
      var gv = unit[gk] * k, av = unit[ak] * k, x = X(gv);
      s.appendChild(svg('line', { x1: x, x2: x, y1: yG - 7, y2: yG + 7, stroke: color[gk], 'stroke-width': 3 }));
      s.appendChild(svg('line', { x1: x, x2: x, y1: yA - 7, y2: yA + 7, stroke: color[ak], 'stroke-width': 3 }));
      if (k > 0) s.appendChild(svg('line', { x1: x, x2: x, y1: yG + 9, y2: yA - 9, class: 'nl-link' }));
      s.appendChild(svg('text', { x: x, y: yG - 14, 'text-anchor': 'middle', text: L.fmt(gv) }));
      s.appendChild(svg('text', { x: x, y: yA + 28, 'text-anchor': 'middle', text: L.fmt(av) }));
      if (k > 0 && count <= 8) {
        var mid = (X(unit[gk] * (k - 1)) + x) / 2;
        s.appendChild(svg('text', { x: mid, y: yG + 22, 'text-anchor': 'middle', class: 'nl-hop', text: '+' + L.fmt(unit[gk]) }));
        s.appendChild(svg('text', { x: mid, y: yA - 12, 'text-anchor': 'middle', class: 'nl-hop', text: '+' + L.fmt(unit[ak]) }));
      }
    }
    var gx = X(r.given);
    s.appendChild(svg('circle', { cx: gx, cy: yG, r: 7, class: 'nl-goal', stroke: '#111216', 'stroke-width': 2 }));
    s.appendChild(svg('text', { x: gx, y: yG + 46, 'text-anchor': 'middle', class: 'nl-goaltxt', text: 'goal' }));
    return s;
  }

  function ratioTable(r, st) {
    var gk = E.givenKey(r), ak = r.ask;
    var tbl = el('table', { class: 'numtable' });
    tbl.appendChild(el('caption', { text: 'Ratio table, one column for each ' + (st.split ? 'small batch' : 'batch') }));
    var h = el('tr', null, [el('th', { scope: 'row', text: st.split ? 'Small batches' : 'Batches' })]);
    var g = el('tr', null, [el('th', { scope: 'row', text: r.names[gk] })]);
    var a = el('tr', null, [el('th', { scope: 'row', text: r.names[ak] })]);
    for (var k = 1; k <= st.count; k++) {
      var last = k === st.count ? 'is-now' : '';
      h.appendChild(el('td', { class: last, text: String(k) }));
      g.appendChild(el('td', { class: last, text: L.fmt(st.unit[gk] * k) }));
      a.appendChild(el('td', { class: last, text: L.fmt(st.unit[ak] * k) }));
    }
    tbl.appendChild(h); tbl.appendChild(g); tbl.appendChild(a);
    return el('div', { class: 'tablewrap', role: 'region', 'aria-label': 'Ratio table' }, [tbl]);
  }

  /* ---- step 1: Guess ---- */
  function renderGuess(r, api) {
    head(api, 'Guess first', function () {
      return r.story + ' ' + r.question + ' ' + r.options.map(function (o) { return o[1]; }).join('. ');
    });
    api.coach.appendChild(el('p', { class: 'prompt' }, [r.story + ' ', strong(r.question)]));
    var lock;
    var group = L.choiceGroup({
      legend: r.guessLegend,
      options: r.options.map(function (o) { return { value: o[0], label: o[1] }; }),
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
    if (r.kind === 'recipe') {
      api.stage.appendChild(el('p', { class: 'goal' }, ['The recipe']));
      api.stage.appendChild(legend(r));
      api.stage.appendChild(el('div', { class: 'tiles', 'aria-hidden': 'true' }, [tile(r.batch, false)]));
      api.stage.appendChild(el('p', { class: 'totals' }, ['One batch: ', strong(r.batch.a + ' ' + r.names.a), ' and ', strong(r.batch.b + ' ' + r.names.b), '.']));
    } else {
      api.stage.appendChild(el('p', { class: 'goal' }, ['The target green']));
      var c = E.mixColor(r.base.blue, r.base.yellow);
      api.stage.appendChild(el('figure', { class: 'swatch' }, [
        el('div', { class: 'swatch__chip', style: 'background:' + c.hex, 'aria-hidden': 'true' }),
        el('figcaption', null, [strong('Target'), r.base.blue + ' blue : ' + r.base.yellow + ' yellow (' + E.leaning(r.base.blue, r.base.yellow) + ')'])
      ]));
    }
  }

  /* ---- step 2: Try it (recipes) ---- */
  function tryRecipe(r, api) {
    var gk = E.givenKey(r), ak = r.ask;
    var st = api.scratch.recipe || (api.scratch.recipe = { unit: { a: r.batch.a, b: r.batch.b }, count: 1, split: false });
    var done = false;

    head(api, 'Try it', function () { return r.tryText; });
    api.coach.appendChild(el('p', { class: 'prompt', text: r.tryText }));
    api.coach.appendChild(el('p', { class: 'guessline' }, ['Your guess: ', strong(optionLabel(r, api.scratch.guess))]));
    api.extra = r.tryText;
    var hintBox = el('div');
    var tools = el('div', { class: 'btn-row' }, [
      action('Need a hint?', '', function () { hintBox.textContent = ''; hintBox.appendChild(el('p', { class: 'hint', text: 'Hint: ' + r.hint })); }),
      action('Show me', '', function () {
        if (r.needsSplit) { st.unit = { a: r.batch.a / 2, b: r.batch.b / 2 }; st.split = true; st.count = r.given / st.unit[gk]; }
        else { st.unit = { a: r.batch.a, b: r.batch.b }; st.split = false; st.count = r.given / r.batch[gk]; }
        paint(true);
      })
    ]);
    api.coach.appendChild(hintBox);
    api.coach.appendChild(tools);

    clear(api.stage);
    var visual = el('div', { class: 'visual' });
    var add = action('Add a batch', 'btn-lab--gold', function () { st.count += 1; paint(true); });
    var less = action('Take one away', '', function () { if (st.count > 1) { st.count -= 1; paint(true); } });
    var cut = r.needsSplit ? action('Cut the batch in half', '', function () {
      if (E.canSplit(st.unit)) { st.unit = { a: st.unit.a / 2, b: st.unit.b / 2 }; st.count *= 2; st.split = true; paint(true); }
    }) : null;
    var restart = action('Start over', '', function () { st.unit = { a: r.batch.a, b: r.batch.b }; st.count = 1; st.split = false; paint(true); });
    var controls = el('div', { class: 'btn-row' }, [add, less, cut, restart]);
    api.stage.appendChild(visual);
    api.stage.appendChild(controls);
    var fb = L.feedback(api.stage); // the answer to what you just did sits right under the buttons
    var why = action('Why does it work? →', 'btn-lab--gold', function () { api.next(); });
    var whyRow = el('div', { class: 'btn-row' }, [why]);
    whyRow.hidden = true;
    api.stage.appendChild(whyRow);

    function paint(say) {
      clear(visual);
      var t = E.totals(r, st.unit, st.count);
      visual.appendChild(el('p', { class: 'goal' }, ['Goal: ', strong(r.given + ' ' + r.names[gk]), '. You want to know the ' + r.names[ak] + '.']));
      visual.appendChild(legend(r));
      var tiles = el('div', { class: 'tiles', 'aria-hidden': 'true' });
      for (var i = 0; i < st.count; i++) tiles.appendChild(tile(st.unit, st.split));
      visual.appendChild(tiles);
      visual.appendChild(el('p', { class: 'totals' }, [totalsText(r, st) + '.']));
      visual.appendChild(numberLine(r, st));
      var tw = ratioTable(r, st);
      visual.appendChild(tw);
      if (tw.scrollWidth > tw.clientWidth) tw.setAttribute('tabindex', '0');
      off(less, st.count <= 1);
      if (cut) off(cut, !(E.canSplit(st.unit)));
      var reached = E.reached(r, st.unit, st.count);
      var over = t[gk] > r.given;
      if (reached) {
        var guess = api.scratch.guess, right = String(E.solve(r));
        fb.show('good', 'You reached it', 'That is ' + t[gk] + ' ' + r.names[gk] + ', and it takes ' + t[ak] + ' ' + r.names[ak] + '. ' +
          (guess === right ? 'Your guess was right.' : 'You guessed ' + guess + '. Now you can see why it is ' + right + '.'));
        whyRow.hidden = false;
        if (!done) { done = true; L.announce('You reached the goal. ' + totalsText(r, st)); }
      } else if (over) {
        fb.show('info', 'A bit too far', 'That is more than ' + r.given + ' ' + r.names[gk] + '. Take one away' + (r.needsSplit ? ', or cut a batch in half' : '') + '.');
        whyRow.hidden = true;
      } else {
        fb.clear();
        whyRow.hidden = true;
      }
      if (say && !reached) L.announce(totalsText(r, st));
    }
    paint(false);
  }

  /* ---- step 2: Try it (paint) ---- */
  function tryPaint(r, api) {
    var st = api.scratch.paint || (api.scratch.paint = { blue: r.base.blue, yellow: r.base.yellow });
    var target = E.mixColor(r.base.blue, r.base.yellow);
    var done = false;

    head(api, 'Try it', function () { return r.tryText; });
    api.coach.appendChild(el('p', { class: 'prompt', text: r.tryText }));
    api.coach.appendChild(el('p', { class: 'guessline' }, ['Your guess: ', strong(optionLabel(r, api.scratch.guess))]));
    api.extra = r.tryText;
    var hintBox = el('div');
    var good = E.paintOption(r.answer);
    var blue, yellow;
    var tools = el('div', { class: 'btn-row' }, [
      action('Need a hint?', '', function () { hintBox.textContent = ''; hintBox.appendChild(el('p', { class: 'hint', text: 'Hint: ' + r.hint })); }),
      action('Show me', '', function () { blue.set(good.blue); yellow.set(good.yellow); })
    ]);
    api.coach.appendChild(hintBox);
    api.coach.appendChild(tools);

    clear(api.stage);
    var swatches = el('div', { class: 'swatches' });
    var verdict = el('p', { class: 'verdict', role: 'status' });
    blue = L.stepper({ name: 'Blue scoops', value: st.blue, min: 0, max: r.max, lessLabel: 'Fewer blue scoops', moreLabel: 'More blue scoops', onChange: function (v) { st.blue = v; paint(); } });
    yellow = L.stepper({ name: 'Yellow scoops', value: st.yellow, min: 0, max: r.max, lessLabel: 'Fewer yellow scoops', moreLabel: 'More yellow scoops', onChange: function (v) { st.yellow = v; paint(); } });
    var mixers = el('div', { class: 'mixers' }, [
      el('div', { class: 'field' }, [el('span', { class: 'field__name', text: 'Blue scoops' }), blue.node]),
      el('div', { class: 'field' }, [el('span', { class: 'field__name', text: 'Yellow scoops' }), yellow.node])
    ]);
    api.stage.appendChild(el('p', { class: 'goal' }, [r.goal === 'total' ? 'Make exactly ' : 'Make a bigger bucket of the same green. ', r.goal === 'total' ? strong(r.total + ' scoops') : '', r.goal === 'total' ? ' in all, in the same shade.' : '']));
    api.stage.appendChild(swatches);
    api.stage.appendChild(verdict);
    api.stage.appendChild(mixers);
    var fb = L.feedback(api.stage);
    var why = action('Why does it work? →', 'btn-lab--gold', function () { api.next(); });
    var whyRow = el('div', { class: 'btn-row' }, [why]);
    whyRow.hidden = true;
    api.stage.appendChild(whyRow);

    function paint() {
      clear(swatches);
      var mix = { blue: st.blue, yellow: st.yellow };
      var n = mix.blue + mix.yellow;
      var c = E.mixColor(mix.blue, mix.yellow);
      swatches.appendChild(el('figure', { class: 'swatch' }, [
        el('div', { class: 'swatch__chip', style: 'background:' + target.hex, 'aria-hidden': 'true' }),
        el('figcaption', null, [strong('Target'), r.base.blue + ' blue : ' + r.base.yellow + ' yellow'])
      ]));
      swatches.appendChild(el('figure', { class: 'swatch' + (n === 0 ? ' swatch--empty' : '') }, [
        el('div', { class: 'swatch__chip', style: n === 0 ? '' : 'background:' + c.hex, 'aria-hidden': 'true' }),
        el('figcaption', null, [strong('Your mix'), st.blue + ' blue : ' + st.yellow + ' yellow (' + E.leaning(st.blue, st.yellow) + ', ' + n + ' scoops in all)'])
      ]));
      var v = E.verdict(r.base, mix);
      var small = E.simplest(st.blue, st.yellow);
      var tag, msg;
      if (v === 'empty') { tag = 'Empty bucket'; msg = 'Add some paint to start.'; }
      else if (v === 'same') { tag = 'Same shade'; msg = 'In the smallest numbers your mix is ' + small[0] + ' : ' + small[1] + ', just like the target.'; }
      else if (v === 'close') { tag = 'Close, but not the same'; msg = 'The shade is nearly right, but the amounts are not in the same ratio.'; }
      else { tag = 'Different shade'; msg = 'Your mix is ' + E.leaning(st.blue, st.yellow) + '. The target is ' + E.leaning(r.base.blue, r.base.yellow) + '.'; }
      clear(verdict);
      verdict.className = 'verdict verdict--' + (v === 'empty' ? 'different' : v);
      verdict.appendChild(el('strong', { text: tag }));
      verdict.appendChild(document.createTextNode(msg));
      var ok = v === 'same' && (r.goal === 'total' ? n === r.total : (n >= r.minTotal && !(st.blue === r.base.blue && st.yellow === r.base.yellow)));
      if (ok) {
        fb.show('good', 'You matched it', 'You made ' + n + ' scoops: ' + st.blue + ' blue and ' + st.yellow + ' yellow. Look at what happened to both numbers.');
        whyRow.hidden = false;
        if (!done) { done = true; L.announce('Matched. ' + st.blue + ' blue and ' + st.yellow + ' yellow is the same shade.'); }
      } else {
        fb.clear();
        whyRow.hidden = true;
      }
    }
    paint();
  }

  function renderTry(r, api) { if (r.kind === 'recipe') tryRecipe(r, api); else tryPaint(r, api); }

  /* ---- step 3: Explain ---- */
  function recap(r, api) {
    var g = api.scratch.guess;
    if (g == null) return '';
    if (r.kind === 'recipe') {
      var right = String(E.solve(r));
      return g === right ? 'Your guess was right: ' + right + ' ' + r.names[r.ask] + '.' : 'You guessed ' + g + '. The batches say ' + right + ' ' + r.names[r.ask] + '.';
    }
    return g === r.answer ? 'Your guess was right: ' + optionLabel(r, g) + '.' : 'You guessed ' + optionLabel(r, g) + '. The matching mix is ' + optionLabel(r, r.answer) + '.';
  }
  function renderExplain(r, api) {
    var text = recap(r, api);
    api.extra = E.EXPLAIN_LEGEND;
    head(api, 'Say why', function () { return text + ' ' + E.EXPLAIN_LEGEND + ' ' + r.explain.map(function (e) { return e[1]; }).join(' Or: '); });
    if (text) api.coach.appendChild(el('p', { class: 'guessline', text: text }));
    var check;
    var group = L.choiceGroup({
      legend: E.EXPLAIN_LEGEND,
      options: r.explain.map(function (e) { return { value: e[0], label: e[1] }; }),
      onChange: function () { off(check, false); }
    });
    api.coach.appendChild(group.node);
    var fb = L.feedback(api.coach);
    var finished = false;
    check = action('Check my answer', 'btn-lab--gold', function () {
      if (finished) return;
      var v = group.value();
      if (!v) { fb.show('info', 'Pick one', 'Choose the sentence you think is best.'); return; }
      var e = r.explain.filter(function (x) { return x[0] === v; })[0];
      if (v === r.right) {
        finished = true; group.lock(); group.mark(v); off(check, true);
        fb.show('good', 'Yes', e[2]);
        api.finish();
      } else {
        fb.show('try', 'Not quite', e[2] + ' Pick again.');
      }
    });
    off(check, true);
    api.coach.appendChild(el('div', { class: 'btn-row' }, [check]));
  }

  /* ---- go ---- */
  var flow = new L.Flow({
    lab: 'ratios', rounds: ROUNDS, focus: ['coach', 'stage', 'coach'],
    els: { rounds: $('rounds'), rail: $('rail'), coach: $('coach'), stage: $('stage') },
    render: [renderGuess, renderTry, renderExplain]
  });
  var doneIds = L.store.done('ratios');
  var first = 0;
  for (var i = 0; i < ROUNDS.length; i++) { if (doneIds.indexOf(ROUNDS[i].id) < 0) { first = i; break; } }
  flow.start(first);
  $('reset').addEventListener('click', function () { flow.reset(); L.announce('Progress reset. Back to round 1.'); });
  L.registerOffline();
})();
