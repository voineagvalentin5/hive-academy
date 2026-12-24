/* Teach a Machine lab page. Each round: Guess -> Try it -> Say why. Rules and words live in engine.js.
   The machine runs in this page. Your drawings are not saved or sent anywhere. */
(function () {
  'use strict';
  var L = window.HiveLab;
  var E = window.HiveTeach;
  var el = L.el, svg = L.svg, clear = L.clear;
  var action = L.action, off = L.off, strong = L.strong, head = L.head;
  var ROUNDS = E.ROUNDS;
  var N = E.N;
  function $(id) { return document.getElementById(id); }

  /* a fresh set of dice every visit; ?seed=7 repeats a run (the tests use this) */
  var seedMatch = /[?&]seed=(\d+)/.exec(window.location.search);
  var rng = L.rng(seedMatch ? Number(seedMatch[1]) : ((Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0));

  function optionLabel(r, value) { var o = r.options.filter(function (x) { return x[0] === value; })[0]; return o ? o[1] : value; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  function pct(x) { return Math.round(x * 100) + '%'; }

  /* ---- a small picture of a drawing ---- */
  function thumb(cells, label) {
    var s = svg('svg', { viewBox: '0 0 ' + N + ' ' + N, class: 'tsvg', role: 'img', 'aria-label': label, focusable: 'false' });
    for (var i = 0; i < cells.length; i++) if (cells[i]) s.appendChild(svg('rect', { x: i % N, y: Math.floor(i / N), width: 1, height: 1 }));
    return s;
  }
  function figure(cells, label, caption) {
    return el('figure', { class: 'tfig' }, [thumb(cells, label), el('figcaption', { text: caption })]);
  }

  /* ---- the drawing grid: tap or drag to fill squares; with the keyboard, arrows move and Space fills ---- */
  function drawGrid(o) {
    var cells = E.blank(), act = Math.floor(N * N / 2) - Math.floor(N / 2), down = false, mode = 1, nodes = [];
    var root = el('div', { class: 'pgrid', role: 'grid', 'aria-label': o.label, 'aria-rowcount': String(N), 'aria-colcount': String(N) });
    for (var y = 0; y < N; y++) {
      var row = el('div', { class: 'prow', role: 'row', 'aria-rowindex': String(y + 1) });
      for (var x = 0; x < N; x++) {
        var c = el('div', { class: 'pcell', role: 'gridcell', 'data-i': String(y * N + x), 'aria-colindex': String(x + 1), 'aria-selected': 'false', 'aria-label': 'Row ' + (y + 1) + ', column ' + (x + 1), tabindex: '-1' });
        nodes.push(c); row.appendChild(c);
      }
      root.appendChild(row);
    }
    nodes[act].setAttribute('tabindex', '0');
    function paint(i) { nodes[i].classList.toggle('on', !!cells[i]); nodes[i].setAttribute('aria-selected', cells[i] ? 'true' : 'false'); }
    function setCell(i, v) { if (cells[i] === v) return; cells[i] = v; paint(i); if (o.onChange) o.onChange(); }
    function markActive(i) { nodes[act].setAttribute('tabindex', '-1'); act = i; nodes[act].setAttribute('tabindex', '0'); }
    function focusCell(i) { markActive(i); nodes[act].focus(); }
    root.addEventListener('focusin', function (e) { // however a square got focus (Tab, a click, a screen reader), the keys act on that square
      var i = e.target && e.target.getAttribute ? e.target.getAttribute('data-i') : null;
      if (i != null && Number(i) !== act) markActive(Number(i));
    });
    function cellAt(e) {
      var r = root.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      if (px < 0 || py < 0 || px >= 1 || py >= 1) return -1;
      return Math.floor(py * N) * N + Math.floor(px * N);
    }
    root.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var i = cellAt(e); if (i < 0) return;
      down = true; mode = cells[i] ? 0 : 1; setCell(i, mode); focusCell(i);
      try { root.setPointerCapture(e.pointerId); } catch (err) { /* fine without it */ }
      e.preventDefault();
    });
    root.addEventListener('pointermove', function (e) { if (!down) return; var i = cellAt(e); if (i >= 0) setCell(i, mode); });
    ['pointerup', 'pointercancel'].forEach(function (t) { root.addEventListener(t, function () { down = false; }); });
    root.addEventListener('keydown', function (e) {
      var x = act % N, y = Math.floor(act / N), moved = true;
      switch (e.key) {
        case 'ArrowLeft': x = Math.max(0, x - 1); break;
        case 'ArrowRight': x = Math.min(N - 1, x + 1); break;
        case 'ArrowUp': y = Math.max(0, y - 1); break;
        case 'ArrowDown': y = Math.min(N - 1, y + 1); break;
        case 'Home': x = 0; break;
        case 'End': x = N - 1; break;
        case 'PageUp': y = 0; break;
        case 'PageDown': y = N - 1; break;
        case ' ': case 'Enter': setCell(act, cells[act] ? 0 : 1); e.preventDefault(); return;
        case 'Delete': case 'Backspace': setCell(act, 0); e.preventDefault(); return;
        default: moved = false;
      }
      if (moved) { e.preventDefault(); focusCell(y * N + x); }
    });
    return {
      node: root,
      get: function () { return cells.slice(); },
      set: function (arr) { cells = arr.slice(); for (var i = 0; i < nodes.length; i++) paint(i); if (o.onChange) o.onChange(); },
      clear: function () { cells = E.blank(); for (var i = 0; i < nodes.length; i++) paint(i); if (o.onChange) o.onChange(); },
      count: function () { return E.count(cells); }
    };
  }

  /* ---- the same three little pieces every Try step has ---- */
  function intro(r, api) {
    head(api, 'Try it', function () { return r.tryText; });
    api.coach.appendChild(el('p', { class: 'prompt', text: r.tryText }));
    api.coach.appendChild(el('p', { class: 'guessline' }, ['Your guess: ', strong(optionLabel(r, api.scratch.guess))]));
    api.extra = r.tryText;
    var hintBox = el('div');
    api.coach.appendChild(hintBox);
    api.coach.appendChild(el('div', { class: 'btn-row' }, [
      action('Need a hint?', '', function () { clear(hintBox); hintBox.appendChild(el('p', { class: 'hint', text: 'Hint: ' + r.hint })); })
    ]));
  }
  function whyRow(api) {
    var row = el('div', { class: 'btn-row' }, [action('Why does it work? →', 'btn-lab--gold', function () { api.next(); })]);
    row.hidden = true;
    return row;
  }
  function gridNote() { return el('p', { class: 'small', text: 'Tap or drag to draw. With a keyboard: arrow keys move, Space fills a square.' }); }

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
    if (r.id === 'examples') {
      api.stage.appendChild(el('p', { class: 'goal' }, ['The machine will learn ', strong('ring'), ' and ', strong('plus'), '.']));
      api.stage.appendChild(el('div', { class: 'tfigs' }, [
        figure(E.synth('ring', 'big', rng, 1), 'A ring', 'A ring'),
        figure(E.synth('plus', 'big', rng, 1), 'A plus sign', 'A plus')
      ]));
    } else if (r.id === 'more') {
      api.stage.appendChild(el('p', { class: 'goal' }, ['Shapes can look different each time.']));
      api.stage.appendChild(el('div', { class: 'tfigs' }, ['ring', 'ring', 'plus', 'plus', 'square', 'square'].map(function (k, i) {
        return figure(E.synth(k, 'any', rng, 3), 'A ' + k, E.NAMES[k]);
      })));
    } else if (r.id === 'missing') {
      api.stage.appendChild(el('p', { class: 'goal' }, [strong('Big'), ' shapes to learn from. ', strong('Small'), ' shapes to name.']));
      api.stage.appendChild(el('div', { class: 'tfigs' }, [
        figure(E.synth('ring', 'big', rng, 1), 'A big ring', 'Big ring'), figure(E.synth('ring', 'small', rng, 1), 'A small ring', 'Small ring')
      ]));
    } else if (r.id === 'unsure') {
      api.stage.appendChild(el('p', { class: 'goal' }, ['It knows these three. It has never seen these.']));
      api.stage.appendChild(el('div', { class: 'tfigs' }, [
        figure(E.synth('ring', 'big', rng, 1), 'A ring', 'Ring'), figure(E.synth('plus', 'big', rng, 1), 'A plus', 'Plus'), figure(E.synth('square', 'big', rng, 1), 'A square', 'Square'),
        figure(E.UNKNOWN.zigzag.make(), 'A zigzag', 'Zigzag')
      ]));
    } else {
      api.stage.appendChild(el('p', { class: 'goal' }, ['You will name the shapes and draw the examples.']));
    }
  }

  /* ---- how the machine answered, in words and pictures ---- */
  function ordinalInLabel(examples, i) { var n = 0; for (var k = 0; k <= i; k++) if (examples[k].label === examples[i].label) n++; return n; }
  function answerBox(examples, names, drawing, res, level) {
    var box = el('div', { class: 'answer' });
    function nameOf(l) { return names[l] || E.NAMES[l] || l; }
    if (!res.sure && !level) {
      box.appendChild(el('p', { class: 'answer__main' }, [strong('Nothing alike.'), ' The machine cannot find anything in its examples that looks like this drawing.']));
    } else if (!res.sure) {
      box.appendChild(el('p', { class: 'answer__main' }, [strong('Not sure.'), ' Its best match is only ' + pct(res.score) + ', and your not-sure level is ' + level + '%. It would have said ' + nameOf(res.guess) + '.']));
    } else {
      box.appendChild(el('p', { class: 'answer__main' }, ['The machine says: ', strong(nameOf(res.label)), '. Best match: ' + pct(res.score) + '.']));
    }
    var figs = el('div', { class: 'tfigs' }, [figure(drawing, 'Your drawing', 'Your drawing')]);
    res.matches.forEach(function (m, k) {
      var ex = examples[m.i];
      var cap = nameOf(ex.label) + ' example ' + ordinalInLabel(examples, m.i) + ': ' + pct(m.score);
      figs.appendChild(figure(ex.cells, (k === 0 ? 'Closest example. ' : 'Next closest example. ') + cap, (k === 0 ? 'Closest: ' : 'Next: ') + cap));
    });
    box.appendChild(figs);
    return box;
  }

  /* ---- rounds 1 and 5: teach it with your own drawings ---- */
  function tryTeach(r, api, custom) {
    var st = api.scratch.teach || (api.scratch.teach = { examples: [], names: custom ? { a: 'Shape A', b: 'Shape B' } : { a: 'Ring', b: 'Plus' }, tested: false });
    var kinds = { a: 'ring', b: 'plus' };
    intro(r, api);
    clear(api.stage);
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    var result = el('div', { class: 'result', role: 'status' });
    var grid = drawGrid({ label: 'Drawing grid, 10 by 10 squares' });
    var boxes = {};

    function counts() { return { a: st.examples.filter(function (e) { return e.label === 'a'; }).length, b: st.examples.filter(function (e) { return e.label === 'b'; }).length }; }
    function paintBox(id) {
      var b = boxes[id];
      clear(b.thumbs);
      var n = 0;
      st.examples.forEach(function (e) {
        if (e.label !== id) return;
        n++;
        b.thumbs.appendChild(el('li', null, [figure(e.cells, st.names[id] + ' example ' + n, '#' + n)]));
      });
      b.count.textContent = plural(n, 'example') + (n < 2 ? ' (add at least 2)' : '');
      off(b.remove, n === 0);
    }
    function ready() { var c = counts(); return c.a >= 1 && c.b >= 1; }
    function checkGoal() {
      var c = counts();
      if (st.tested && c.a >= 2 && c.b >= 2) why.hidden = false;
    }
    function add(id, cells) {
      st.examples.push({ label: id, cells: cells });
      paintBox(id);
      L.announce('Added ' + st.names[id] + ' example ' + counts()[id] + '.');
      fb.clear(); checkGoal();
    }
    function box(id) {
      var nameNode;
      if (custom) {
        nameNode = el('input', { type: 'text', class: 'nameinput', maxlength: '14', value: st.names[id], 'aria-label': 'Name of shape ' + (id === 'a' ? '1' : '2'), autocomplete: 'off' });
        nameNode.addEventListener('input', function () { st.names[id] = nameNode.value.replace(/\s+/g, ' ').trim() || (id === 'a' ? 'Shape A' : 'Shape B'); boxes[id].addBtn.textContent = 'Add my drawing as ' + st.names[id]; });
      } else {
        nameNode = el('h3', { text: st.names[id] });
      }
      var thumbs = el('ul', { class: 'thumbs', 'aria-label': 'Examples' });
      var count = el('p', { class: 'small' });
      var addBtn = action('Add my drawing as ' + st.names[id], 'btn-lab--gold', function () {
        if (!grid.count()) { fb.show('info', 'Draw first', 'The grid is empty. Draw a shape first, then add it.'); return; }
        add(id, grid.get()); grid.clear();
      });
      var sampleBtn = custom ? null : action('Add a sample ' + st.names[id].toLowerCase(), '', function () { add(id, E.synth(kinds[id], 'any', rng, 2)); });
      var remove = action('Remove the last one', '', function () {
        for (var i = st.examples.length - 1; i >= 0; i--) if (st.examples[i].label === id) { st.examples.splice(i, 1); break; }
        paintBox(id); fb.clear();
      });
      boxes[id] = { thumbs: thumbs, count: count, remove: remove, addBtn: addBtn };
      var sec = el('section', { class: 'cbox' }, [nameNode, thumbs, count, el('div', { class: 'btn-row' }, [addBtn, sampleBtn, remove])]);
      return sec;
    }
    var test = action('What does the machine say?', 'btn-lab--gold', function () {
      if (!grid.count()) { fb.show('info', 'Draw first', 'The grid is empty. Draw a new shape, then ask the machine.'); return; }
      if (!ready()) { fb.show('info', 'Teach it first', 'Add at least one example of each shape before you ask.'); return; }
      var drawing = grid.get();
      var res = E.classify(st.examples, drawing);
      clear(result);
      result.appendChild(answerBox(st.examples, st.names, drawing, res, 0));
      st.tested = true;
      L.announce('The machine says ' + (st.names[res.label] || res.label) + '.');
      var c = counts();
      if (c.a >= 2 && c.b >= 2) {
        fb.show('good', 'It answered', 'It compared your drawing with every example and took the name of the closest one. Now look at why.');
        why.hidden = false;
      } else {
        fb.show('info', 'Teach it more', 'Add at least 2 examples of each shape, then ask again.');
      }
    });
    var tools = el('div', { class: 'btn-row' }, [test, action('Clear the drawing', '', function () { grid.clear(); })]);
    var left = el('div', { class: 'tm__draw' }, [
      el('h3', { text: 'Your drawing' }), grid.node, gridNote(), tools
    ]);
    var right = el('div', { class: 'tm__boxes' }, [box('a'), box('b')]);
    api.stage.insertBefore(el('p', { class: 'goal' }, [custom ? 'Name your two shapes. Draw examples of each. Then test it.' : 'Draw examples of a ring and a plus sign. Then draw a new one and test it.']), fb.node);
    api.stage.insertBefore(el('div', { class: 'tm' }, [left, right]), fb.node);
    api.stage.insertBefore(result, fb.node);
    api.stage.appendChild(why);
    paintBox('a'); paintBox('b');
  }

  /* ---- a table of results that stays on the page ---- */
  function resultsTable(caption, head1, rows) {
    var tbl = el('table', { class: 'bars' });
    tbl.appendChild(el('caption', { text: caption }));
    tbl.appendChild(el('thead', null, [el('tr', null, [el('th', { scope: 'col', text: head1 }), el('th', { scope: 'col', text: 'New drawings named right' }), el('th', { scope: 'col', text: 'Share' })])]));
    var body = el('tbody');
    rows.forEach(function (rw) {
      body.appendChild(el('tr', null, [
        el('th', { scope: 'row', text: rw.name }),
        el('td', { text: rw.right + ' of ' + rw.total }),
        el('td', null, [el('span', { class: 'bar', 'aria-hidden': 'true' }, [el('i', { style: 'width:' + Math.max(3, Math.round(rw.share * 100)) + '%' })]), el('span', { class: 'bar__n', text: pct(rw.share) })])
      ]));
    });
    tbl.appendChild(body);
    return el('div', { class: 'tablewrap' }, [tbl]);
  }
  function mistakesGallery(mistakes) {
    var wrap = el('div', { class: 'mistakes' }, [el('h3', { text: 'Some mistakes' })]);
    if (!mistakes.length) { wrap.appendChild(el('p', { class: 'small', text: 'No mistakes this time.' })); return wrap; }
    wrap.appendChild(el('div', { class: 'tfigs' }, mistakes.slice(0, 6).map(function (m) {
      return figure(m.cells, 'A drawing of a ' + E.NAMES[m.truth].toLowerCase() + ' that the machine called a ' + E.NAMES[m.said].toLowerCase(), 'Was ' + E.NAMES[m.truth] + ', said ' + E.NAMES[m.said]);
    })));
    return wrap;
  }
  function sawGallery(sample, per) {
    var wrap = el('div', { class: 'saw' }, [el('h3', { text: 'What one of the machines saw' })]);
    var figs = el('div', { class: 'tfigs' });
    E.KINDS.forEach(function (k) {
      sample.filter(function (e) { return e.label === k; }).slice(0, 4).forEach(function (e, i) {
        figs.appendChild(figure(e.cells, E.NAMES[k] + ' example ' + (i + 1), E.NAMES[k]));
      });
    });
    wrap.appendChild(figs);
    if (per > 4) wrap.appendChild(el('p', { class: 'small', text: 'It saw ' + per + ' of each shape. Four of each are shown.' }));
    return wrap;
  }

  /* ---- round 2: more examples ---- */
  var COUNTS = [1, 2, 4, 8, 16];
  function tryMore(r, api) {
    var st = api.scratch.more || (api.scratch.more = { idx: 0, results: {}, last: null });
    intro(r, api);
    clear(api.stage);
    var out = el('div', { class: 'out' });
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    var stepper = L.stepper({
      name: 'Examples of each shape', value: st.idx, min: 0, max: COUNTS.length - 1, lessLabel: 'Fewer examples', moreLabel: 'More examples',
      format: function (v) { return String(COUNTS[v]); }, onChange: function (v) { st.idx = v; }
    });
    function paintOut() {
      clear(out);
      var rows = Object.keys(st.results).map(Number).sort(function (a, b) { return a - b; }).map(function (n) {
        var x = st.results[n]; return { name: plural(n, 'example'), right: x.right, total: x.total, share: x.share };
      });
      if (rows.length) out.appendChild(resultsTable('What the machines got right, for each number of examples', 'Examples of each shape', rows));
      if (st.last) { out.appendChild(sawGallery(st.last.sample, st.last.per)); out.appendChild(mistakesGallery(st.last.mistakes)); }
    }
    var test = action('Test the machines', 'btn-lab--gold', function () {
      var n = COUNTS[st.idx];
      var t = E.trial({ per: n, train: 'any', test: 'any', machines: 10, tests: 10, rng: rng });
      st.results[n] = { right: t.right, total: t.total, share: t.share };
      st.last = { per: n, sample: t.sample, mistakes: t.mistakes };
      paintOut();
      L.announce(plural(n, 'example') + ' of each shape: ' + t.right + ' of ' + t.total + ' right, ' + pct(t.share) + '.');
      var ns = Object.keys(st.results).map(Number), lo = Math.min.apply(null, ns), hi = Math.max.apply(null, ns);
      if (lo <= 2 && hi >= 8) {
        fb.show('good', 'You saw both', 'With ' + plural(lo, 'example') + ' of each shape the machines named ' + pct(st.results[lo].share) + ' of the new drawings. With ' + plural(hi, 'example') + ' they named ' + pct(st.results[hi].share) + '. More examples helped.');
        why.hidden = false;
      } else {
        fb.show('info', 'Now try another', lo > 2 ? 'Try 1 or 2 examples too.' : 'Try 8 or 16 examples too.');
      }
    });
    api.stage.insertBefore(el('p', { class: 'goal' }, ['Each result is the average of ', strong('10 machines'), '. Each machine is shown 30 new drawings.']), fb.node);
    api.stage.insertBefore(el('div', { class: 'field' }, [el('span', { class: 'field__name', text: 'Examples of each shape' }), stepper.node]), fb.node);
    api.stage.insertBefore(el('div', { class: 'btn-row' }, [test]), fb.node);
    api.stage.insertBefore(out, fb.node);
    api.stage.appendChild(why);
  }

  /* ---- round 3: what is missing ---- */
  function tryMissing(r, api) {
    var st = api.scratch.missing || (api.scratch.missing = { train: 'big', results: {}, last: null });
    intro(r, api);
    clear(api.stage);
    var out = el('div', { class: 'out' });
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    var TRAIN = { big: 'Big shapes only', bigsmall: 'Big and small shapes' };
    var toggles = el('div', { class: 'chips', role: 'group', 'aria-label': 'What the machines learn from' });
    function paintToggles() { Array.prototype.forEach.call(toggles.children, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-train') === st.train ? 'true' : 'false'); }); }
    Object.keys(TRAIN).forEach(function (k) {
      var b = el('button', { type: 'button', class: 'chip', 'data-train': k, text: TRAIN[k], 'aria-pressed': 'false' });
      b.addEventListener('click', function () { st.train = k; paintToggles(); });
      toggles.appendChild(b);
    });
    function paintOut() {
      clear(out);
      var rows = Object.keys(TRAIN).filter(function (k) { return st.results[k]; }).map(function (k) { var x = st.results[k]; return { name: TRAIN[k], right: x.right, total: x.total, share: x.share }; });
      if (rows.length) out.appendChild(resultsTable('How the machines did on small shapes', 'The machines learned from', rows));
      if (st.last) { out.appendChild(sawGallery(st.last.sample, 6)); out.appendChild(mistakesGallery(st.last.mistakes)); }
    }
    var test = action('Test on small shapes', 'btn-lab--gold', function () {
      var t = E.trial({ per: 6, train: st.train, test: 'small', machines: 10, tests: 10, rng: rng });
      st.results[st.train] = { right: t.right, total: t.total, share: t.share };
      st.last = { sample: t.sample, mistakes: t.mistakes };
      paintOut();
      L.announce(TRAIN[st.train] + ': ' + t.right + ' of ' + t.total + ' small drawings named right, ' + pct(t.share) + '.');
      if (st.results.big && st.results.bigsmall) {
        fb.show('good', 'You saw both', 'Machines that saw big shapes only named ' + pct(st.results.big.share) + ' of the small drawings. Machines that saw some small ones too named ' + pct(st.results.bigsmall.share) + '. Both had 6 examples of each shape.');
        why.hidden = false;
      } else {
        fb.show('info', 'Now try the other', st.train === 'big' ? 'Now choose "Big and small shapes" and test again.' : 'Now choose "Big shapes only" and test again.');
      }
    });
    api.stage.insertBefore(el('p', { class: 'goal' }, ['Every machine has ', strong('6 examples'), ' of each shape. Then it names ', strong('small'), ' shapes.']), fb.node);
    api.stage.insertBefore(toggles, fb.node);
    api.stage.insertBefore(el('div', { class: 'btn-row' }, [test]), fb.node);
    api.stage.insertBefore(out, fb.node);
    api.stage.appendChild(why);
    paintToggles();
  }

  /* ---- round 4: it always answers ---- */
  function tryUnsure(r, api) {
    var st = api.scratch.unsure || (api.scratch.unsure = { machine: E.readyMachine(rng), level: 0, tests: [] });
    intro(r, api);
    clear(api.stage);
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    var list = el('ol', { class: 'tests' });
    var out = el('output', { id: 'level-out', for: 'level' });
    var slider = el('input', { type: 'range', id: 'level', min: '0', max: '100', step: '1', value: '0', 'aria-describedby': 'level-out' });
    var grid = drawGrid({ label: 'Drawing grid, 10 by 10 squares' });
    var KNOWN_NAMES = { ring: 'a ring', plus: 'a plus', square: 'a square' };
    function judge(t) { return E.classify(st.machine, t.cells, st.level / 100); }
    function paintTests() {
      clear(list);
      st.tests.slice(-6).reverse().forEach(function (t) {
        var res = judge(t);
        var text = res.sure ? 'Says ' + E.NAMES[res.label] + ' (match ' + pct(res.score) + ')' : 'Not sure (match ' + pct(res.score) + ')';
        list.appendChild(el('li', { class: 'test' }, [thumb(t.cells, t.name), el('span', null, [strong(t.name + ': '), text])]));
      });
    }
    function status() {
      // the goal: every odd shape tried says "not sure", and a known shape is still named
      var odd = Object.keys(E.UNKNOWN).filter(function (k) { return st.tests.some(function (t) { return t.id === k; }); });
      var knownTests = st.tests.filter(function (t) { return t.kind === 'known'; });
      var needOdd = Object.keys(E.UNKNOWN);
      var allOdd = needOdd.every(function (k) { return odd.indexOf(k) >= 0; });
      if (!allOdd || !knownTests.length) {
        var missing = needOdd.filter(function (k) { return odd.indexOf(k) < 0; }).map(function (k) { return E.UNKNOWN[k].name.toLowerCase(); });
        fb.show('info', 'Keep testing', (missing.length ? 'Still to test: ' + missing.join(', ') + '. ' : '') + (knownTests.length ? '' : 'Test a ring, a plus or a square too.'));
        why.hidden = true;
        return;
      }
      var oddNamed = st.tests.filter(function (t) { return t.kind === 'odd' && judge(t).sure; });
      var knownRefused = knownTests.filter(function (t) { return !judge(t).sure; });
      if (!oddNamed.length && !knownRefused.length) {
        fb.show('good', 'Just right', 'The zigzag, the triangle and the cross are "not sure", and the shapes it knows are still named. A machine that always sounds sure is easy to trust too much, so people can build in a level like this.');
        why.hidden = false;
      } else {
        why.hidden = true;
        var bits = [];
        if (oddNamed.length) bits.push('It still names ' + oddNamed.map(function (t) { return t.name.toLowerCase(); }).join(', ') + '. Raise the level.');
        if (knownRefused.length) bits.push('It now refuses ' + knownRefused.map(function (t) { return t.name.toLowerCase(); }).join(', ') + ', which it knows. Lower the level.');
        fb.show('try', 'Not yet', bits.join(' '));
      }
    }
    function addTest(t) {
      st.tests.push(t);
      clear(result);
      result.appendChild(answerBox(st.machine, {}, t.cells, judge(t), st.level));
      paintTests(); status();
      var res = judge(t);
      L.announce(res.sure ? 'The machine says ' + E.NAMES[res.label] + '.' : 'The machine is not sure.');
    }
    function sync() {
      st.level = Number(slider.value);
      out.textContent = st.level + '%' + (st.level === 0 ? ' (it always answers)' : '');
      slider.setAttribute('aria-valuetext', st.level + ' percent' + (st.level === 0 ? ', it always answers' : ''));
      if (st.tests.length) { paintTests(); status(); }
    }
    slider.addEventListener('input', sync);
    var result = el('div', { class: 'result', role: 'status' });

    var known = el('div', { class: 'btn-row' }, E.KINDS.map(function (k) {
      return action('Test ' + KNOWN_NAMES[k], '', function () { var c = E.knownSample ? E.knownSample(st.machine, k, rng) : E.synth(k, 'any', rng, 2); // (an older engine.js can still be in the cache)
        addTest({ id: 'known-' + k, name: E.NAMES[k] + ' (sample)', cells: c, kind: 'known' }); });
    }));
    var odd = el('div', { class: 'btn-row' }, Object.keys(E.UNKNOWN).map(function (k) {
      return action('Test a ' + E.UNKNOWN[k].name.toLowerCase(), '', function () { addTest({ id: k, name: E.UNKNOWN[k].name, cells: E.UNKNOWN[k].make(), kind: 'odd' }); });
    }));
    var mine = action('Test my drawing', 'btn-lab--gold', function () {
      if (!grid.count()) { fb.show('info', 'Draw first', 'The grid is empty. Draw something, then test it.'); return; }
      addTest({ id: 'mine', name: 'My drawing', cells: grid.get(), kind: 'mine' });
    });
    var learned = el('div', { class: 'tfigs' }, st.machine.map(function (e, i) { return figure(e.cells, E.NAMES[e.label] + ' example', E.NAMES[e.label]); }));

    api.stage.insertBefore(el('p', { class: 'goal' }, ['This machine has learned from ', strong('12 examples'), '. Test shapes it knows and shapes it does not.']), fb.node);
    api.stage.insertBefore(el('details', { class: 'saw' }, [el('summary', { text: 'See the 12 examples it learned from' }), learned]), fb.node);
    api.stage.insertBefore(el('div', { class: 'field' }, [el('label', { for: 'level', text: 'Not-sure level' }), slider, out]), fb.node);
    api.stage.insertBefore(el('p', { class: 'small', text: 'The machine says "not sure" when its best match is lower than this level.' }), fb.node);
    api.stage.insertBefore(el('h3', { class: 'h3', text: 'Shapes it knows' }), fb.node);
    api.stage.insertBefore(known, fb.node);
    api.stage.insertBefore(el('h3', { class: 'h3', text: 'Shapes it has never seen' }), fb.node);
    api.stage.insertBefore(odd, fb.node);
    api.stage.insertBefore(result, fb.node);
    api.stage.insertBefore(el('h3', { class: 'h3', text: 'Your tests, newest first' }), fb.node);
    api.stage.insertBefore(list, fb.node);
    api.stage.appendChild(why);
    api.stage.appendChild(el('h3', { class: 'h3', text: 'Or draw your own' }));
    api.stage.appendChild(el('div', { class: 'tm__draw' }, [grid.node, gridNote(), el('div', { class: 'btn-row' }, [mine, action('Clear the drawing', '', function () { grid.clear(); })])]));
    sync();
  }

  function renderTry(r, api) {
    if (r.id === 'examples') tryTeach(r, api, false);
    else if (r.id === 'more') tryMore(r, api);
    else if (r.id === 'missing') tryMissing(r, api);
    else if (r.id === 'unsure') tryUnsure(r, api);
    else tryTeach(r, api, true);
  }

  /* ---- step 3: Say why ---- */
  function recap(r, api) {
    var g = api.scratch.guess;
    if (g == null) return '';
    return g === r.answer ? 'Your guess was right: ' + optionLabel(r, g) + '.' : 'You guessed: ' + optionLabel(r, g) + '. What happened: ' + optionLabel(r, r.answer) + '.';
  }
  function renderExplain(r, api) { L.explainStep(api, r, E.EXPLAIN_LEGEND, recap(r, api)); }

  /* ---- go ---- */
  var flow = new L.Flow({
    lab: 'teach-a-machine', rounds: ROUNDS, focus: ['coach', 'stage', 'coach'],
    els: { rounds: $('rounds'), rail: $('rail'), coach: $('coach'), stage: $('stage') },
    render: [renderGuess, renderTry, renderExplain]
  });
  var doneIds = L.store.done('teach-a-machine');
  var first = 0;
  for (var i = 0; i < ROUNDS.length; i++) { if (doneIds.indexOf(ROUNDS[i].id) < 0) { first = i; break; } }
  flow.start(first);
  $('reset').addEventListener('click', function () { flow.reset(); L.announce('Progress reset. Back to round 1.'); });
  L.registerOffline();
})();
