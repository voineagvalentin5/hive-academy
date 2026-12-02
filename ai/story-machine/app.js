/* Story Machine lab page. Each round: Guess -> Try it -> Say why. Rules and words live in engine.js.
   The machine runs in this page. Nothing you type is saved or sent anywhere. */
(function () {
  'use strict';
  var L = window.HiveLab;
  var E = window.HiveStory;
  var el = L.el, clear = L.clear;
  var action = L.action, off = L.off, strong = L.strong, head = L.head;
  var ROUNDS = E.ROUNDS;
  function $(id) { return document.getElementById(id); }

  /* a fresh set of dice every visit; ?seed=7 repeats a run (the tests use this) */
  var seedMatch = /[?&]seed=(\d+)/.exec(window.location.search);
  var rng = L.rng(seedMatch ? Number(seedMatch[1]) : ((Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0));

  function optionLabel(r, value) { var o = r.options.filter(function (x) { return x[0] === value; })[0]; return o ? o[1] : value; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  function pct(n) { return Math.round(n * 100) + '%'; }
  function lines(id) { return (E.CORPORA[id].match(/[^.]+\./g) || []).map(function (s) { return s.trim(); }); }
  function distinct(list) { var s = {}; list.forEach(function (x) { s[x] = 1; }); return Object.keys(s).length; }

  /* ---- the stories a machine read (a scrolling box you can reach with the keyboard) ---- */
  function storiesBox(title, list, focusWord) {
    var ul = el('ul', { class: 'stories__list' });
    list.forEach(function (line) {
      var li = el('li');
      var parts = line.split(' ');
      parts.forEach(function (w, i) {
        var bare = w.replace(/[.,]$/, '');
        var node;
        if (focusWord && bare === focusWord) node = el('b', { text: w });
        else if (focusWord && i > 0 && parts[i - 1].replace(/[.,]$/, '') === focusWord) node = el('mark', { class: 'next', text: w });
        else node = document.createTextNode(w);
        li.appendChild(node);
        if (i < parts.length - 1) li.appendChild(document.createTextNode(' '));
      });
      ul.appendChild(li);
    });
    return el('section', { class: 'stories', role: 'region', 'aria-label': title, tabindex: '0' }, [el('h3', { text: title }), ul]);
  }

  /* ---- a table of what came after a word, with bars ---- */
  function barsTable(model, word) {
    var rows = E.after(model, word);
    var total = rows.reduce(function (a, r) { return a + r[1]; }, 0);
    var tbl = el('table', { class: 'bars' });
    tbl.appendChild(el('caption', { text: 'After "' + word + '", these words came next (' + plural(total, 'time') + ' in all)' }));
    tbl.appendChild(el('thead', null, [el('tr', null, [el('th', { scope: 'col', text: 'Next word' }), el('th', { scope: 'col', text: 'Times' }), el('th', { scope: 'col', text: 'Share' })])]));
    var body = el('tbody');
    rows.slice(0, 8).forEach(function (r) {
      var share = r[1] / total;
      body.appendChild(el('tr', null, [
        el('th', { scope: 'row', text: r[0] }),
        el('td', { text: String(r[1]) }),
        el('td', null, [el('span', { class: 'bar', 'aria-hidden': 'true' }, [el('i', { style: 'width:' + Math.max(4, Math.round(share * 100)) + '%' })]), el('span', { class: 'bar__n', text: pct(share) })])
      ]));
    });
    tbl.appendChild(body);
    return { node: el('div', { class: 'tablewrap' }, [tbl]), rows: rows, total: total };
  }

  /* ---- what the machine wrote: one line each, with the copied words marked when asked ---- */
  function lineNode(model, written, showCopy) {
    var flags = showCopy ? E.copiedFlags(model, written.words) : null;
    var span = el('span', { class: 'line__text' });
    E.pieces(written.words).forEach(function (p) {
      if (p.space) span.appendChild(document.createTextNode(' '));
      span.appendChild(flags && flags[p.i] ? el('mark', { class: 'copied', text: p.text }) : document.createTextNode(p.text));
    });
    return span;
  }
  function writeMany(model, n, o) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var w = E.write(model, { order: o.order, boldness: o.boldness, start: o.start, rng: rng, maxWords: o.maxWords || 16 });
      out.push(w);
    }
    return out;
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
  function whyRow(api, text) {
    var row = el('div', { class: 'btn-row' }, [action(text || 'Why does it work? →', 'btn-lab--gold', function () { api.next(); })]);
    row.hidden = true;
    return row;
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
    if (r.id === 'read') {
      api.stage.appendChild(el('div', { class: 'two' }, [
        storiesBox('Pirate stories', lines('pirate').slice(0, 8)),
        storiesBox('Space stories', lines('space').slice(0, 8))
      ]));
    } else if (r.id === 'true') {
      api.stage.appendChild(storiesBox('The true sentences the machine read', lines('sounds')));
    } else if (r.id === 'own') {
      api.stage.appendChild(el('p', { class: 'goal' }, ['The machine will read ', strong('your'), ' words.']));
      api.stage.appendChild(el('p', { class: 'small', text: 'Next, you will type or paste a few sentences. The machine forgets them when you leave the page.' }));
    } else {
      api.stage.appendChild(storiesBox('The stories the machine read', lines('cat')));
    }
  }

  /* ---- round 1: count what comes next ---- */
  function tryCount(r, api) {
    var model = E.corpusModel('cat');
    var st = api.scratch.count || (api.scratch.count = { word: 'cat', asked: false });
    intro(r, api);
    clear(api.stage);
    var chips = el('div', { class: 'chips', role: 'group', 'aria-label': 'Pick a word to look at' });
    var view = el('div', { class: 'view' });
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    var ask = action('What would the machine pick?', 'btn-lab--gold', function () {
      var top = E.after(model, st.word)[0];
      var total = E.after(model, st.word).reduce(function (a, x) { return a + x[1]; }, 0);
      if (st.word === 'cat') {
        var g = api.scratch.guess;
        fb.show('good', 'It picks "' + top[0] + '"', 'After "cat" it saw "' + top[0] + '" ' + plural(top[1], 'time') + ' out of ' + total + '. ' +
          (g === top[0] ? 'Your guess was right.' : 'You guessed "' + g + '".') + ' It counted. That is all it did.');
        why.hidden = false;
        L.announce('It picks ' + top[0] + '.');
      } else {
        fb.show('info', 'It picks "' + top[0] + '"', 'That is the word it saw most after "' + st.word + '". Now look at "cat".');
        L.announce('It picks ' + top[0] + '.');
      }
    });
    function paint() {
      clear(view);
      view.appendChild(storiesBox('The stories, with the words after "' + st.word + '" marked', lines('cat'), st.word));
      view.appendChild(barsTable(model, st.word).node);
      Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-word') === st.word ? 'true' : 'false'); });
    }
    ['the', 'cat', 'dog', 'sat', 'on'].forEach(function (w) {
      var b = el('button', { type: 'button', class: 'chip', 'data-word': w, text: w, 'aria-pressed': 'false' });
      b.addEventListener('click', function () { st.word = w; fb.clear(); why.hidden = true; paint(); L.announce('Showing what came after ' + w + '.'); });
      chips.appendChild(b);
    });
    api.stage.insertBefore(el('p', { class: 'goal' }, ['Pick a word. ', strong('Longer bars'), ' mean the word came more often.']), fb.node);
    api.stage.insertBefore(chips, fb.node);
    api.stage.insertBefore(view, fb.node);
    api.stage.insertBefore(el('div', { class: 'btn-row' }, [ask]), fb.node);
    api.stage.appendChild(why);
    paint();
  }

  /* ---- round 2: pick a word (boldness) ---- */
  function boldWord(v) { return v <= 10 ? 'Careful' : v >= 70 ? 'Bold' : 'in the middle'; }
  function tryChoose(r, api) {
    var model = E.corpusModel('cat');
    var st = api.scratch.choose || (api.scratch.choose = { bold: 50, careful: false, bolder: false });
    intro(r, api);
    clear(api.stage);
    var out = el('output', { id: 'bold-out', for: 'bold' });
    var slider = el('input', { type: 'range', id: 'bold', min: '0', max: '100', step: '5', value: String(st.bold), 'aria-describedby': 'bold-out' });
    function sync() {
      st.bold = Number(slider.value);
      out.textContent = st.bold + ' (' + boldWord(st.bold) + ')';
      slider.setAttribute('aria-valuetext', st.bold + ', ' + boldWord(st.bold));
    }
    slider.addEventListener('input', sync);
    var list = el('ol', { class: 'lines' });
    var summary = el('p', { class: 'summary', role: 'status' });
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    var write = action('Write 5 starts', 'btn-lab--gold', function () {
      var got = writeMany(model, 5, { order: 1, boldness: st.bold, start: ['the', 'cat'], maxWords: 14 });
      clear(list);
      got.forEach(function (w) { list.appendChild(el('li', { class: 'line' }, [lineNode(model, w, false)])); });
      var n = distinct(got.map(function (w) { return w.text; }));
      var looped = got.some(function (w) { return w.words.length >= 14; });
      summary.textContent = '5 starts, ' + n + ' different. (Boldness ' + st.bold + ', ' + boldWord(st.bold) + '.)';
      L.announce('5 starts written. ' + n + ' different.');
      if (st.bold <= 10) {
        st.careful = true;
        fb.show('info', 'Careful', 'All the starts are the same. With Careful the machine has no choice to make: it always takes the most common word.' +
          (looped ? ' It can even go round in circles, because the most common word leads back to where it started.' : ''));
      } else if (st.bold >= 70) {
        st.bolder = true;
        fb.show('info', 'Bold', 'The starts are different now. Bold takes more chances on words it saw less often. Some may sound odd.');
      } else {
        fb.show('info', 'In the middle', 'Some starts match and some do not. Now try Careful (slide to 0), and Bold (slide to 100).');
      }
      if (st.careful && st.bolder) {
        fb.show('good', 'You saw both', 'Careful gave the same start again and again. Bold gave different ones. That is what boldness does.');
        why.hidden = false;
      }
    });
    api.stage.appendChild(el('p', { class: 'goal' }, ['Every start begins with ', strong('"the cat"'), '. Slide, then write.']));
    api.stage.appendChild(el('div', { class: 'field' }, [el('label', { for: 'bold', text: 'Boldness' }), slider, out]));
    api.stage.appendChild(el('p', { class: 'small', text: 'Careful (0): always the most common word. Bold (100): sometimes a word it saw less.' }));
    api.stage.appendChild(el('div', { class: 'btn-row' }, [write]));
    api.stage.appendChild(summary);
    api.stage.appendChild(list);
    api.stage.appendChild(fb.node);
    api.stage.appendChild(why);
    sync();
  }

  /* ---- round 3: look back further (memory) ---- */
  function tryMemory(r, api) {
    var model = E.corpusModel('cat');
    var st = api.scratch.memory || (api.scratch.memory = { order: 1, seen1: false, seen2: false });
    intro(r, api);
    clear(api.stage);
    var stepper = L.stepper({
      name: 'Memory, in words', value: st.order, min: 1, max: 2, lessLabel: 'Shorter memory', moreLabel: 'Longer memory',
      format: function (v) { return plural(v, 'word'); }, onChange: function (v) { st.order = v; }
    });
    var list = el('ol', { class: 'lines' });
    var summary = el('p', { class: 'summary', role: 'status' });
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    var write = action('Write 5 sentences', 'btn-lab--gold', function () {
      var got = writeMany(model, 5, { order: st.order, boldness: 50, maxWords: 20 });
      clear(list);
      got.forEach(function (w) { list.appendChild(el('li', { class: 'line' }, [lineNode(model, w, true)])); });
      var same = got.filter(function (w) { return E.isVerbatim(model, w.words); }).length;
      var share = got.reduce(function (a, w) { return a + E.copiedShare(model, w.words); }, 0) / got.length;
      summary.textContent = 'Memory ' + plural(st.order, 'word') + ': ' + same + ' of 5 sentences are in the stories word for word. ' + pct(share) + ' of the words are copied in runs of 4 or more.';
      L.announce(summary.textContent);
      if (st.order === 1) st.seen1 = true; else st.seen2 = true;
      if (st.seen1 && st.seen2) {
        fb.show('good', 'You saw both', 'A memory of 2 words copies far more of the stories than a memory of 1 word. Try each a few times.');
        why.hidden = false;
      } else {
        fb.show('info', 'One more', st.order === 1 ? 'Now give it a memory of 2 words and write again.' : 'Now give it a memory of 1 word and write again.');
      }
    });
    api.stage.appendChild(el('p', { class: 'goal' }, ['Write with a short memory, then with a longer one. ', strong('Marked words'), ' are copied from the stories.']));
    api.stage.appendChild(el('div', { class: 'field' }, [el('span', { class: 'field__name', text: 'Memory' }), stepper.node]));
    api.stage.appendChild(el('div', { class: 'btn-row' }, [write]));
    api.stage.appendChild(summary);
    api.stage.appendChild(list);
    api.stage.appendChild(fb.node);
    api.stage.appendChild(why);
    api.stage.appendChild(storiesBox('The stories the machine read', lines('cat')));
  }

  /* ---- round 4: what it read (two machines) ---- */
  function tryRead(r, api) {
    var pirate = E.corpusModel('pirate'), space = E.corpusModel('space');
    var st = api.scratch.read || (api.scratch.read = { wrote: false });
    intro(r, api);
    clear(api.stage);
    var colP = el('ol', { class: 'lines' }), colS = el('ol', { class: 'lines' });
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    var vocab = function (m) { var v = {}; m.tokens.forEach(function (t) { v[t] = 1; }); return v; };
    var vp = vocab(pirate), vs = vocab(space);
    var write = action('Write 3 lines with each', 'btn-lab--gold', function () {
      var a = writeMany(pirate, 3, { order: 2, boldness: 60, start: ['the', 'ship'], maxWords: 16 });
      var b = writeMany(space, 3, { order: 2, boldness: 60, start: ['the', 'ship'], maxWords: 16 });
      clear(colP); clear(colS);
      a.forEach(function (w) { colP.appendChild(el('li', { class: 'line' }, [lineNode(pirate, w, false)])); });
      b.forEach(function (w) { colS.appendChild(el('li', { class: 'line' }, [lineNode(space, w, false)])); });
      function only(list, mine, other) { var o = {}; list.forEach(function (w) { w.words.forEach(function (t) { if (mine[t] && !other[t] && /^[a-z]/.test(t)) o[t] = 1; }); }); return Object.keys(o).slice(0, 4); }
      var po = only(a, vp, vs), so = only(b, vs, vp);
      st.wrote = true;
      fb.show('good', 'Same start, different words',
        'The pirate machine wrote words only it knows, like ' + (po.join(', ') || '(none this time)') + '. The space machine wrote words like ' + (so.join(', ') || '(none this time)') + '. Neither one is wrong. They read different stories.');
      why.hidden = false;
      L.announce('Both machines wrote three lines.');
    });
    api.stage.appendChild(el('p', { class: 'goal' }, ['Both machines start with ', strong('"the ship"'), '.']));
    api.stage.appendChild(el('div', { class: 'btn-row' }, [write]));
    api.stage.appendChild(el('div', { class: 'two' }, [
      el('section', { class: 'col' }, [el('h3', { text: 'Pirate machine' }), colP]),
      el('section', { class: 'col' }, [el('h3', { text: 'Space machine' }), colS])
    ]));
    api.stage.appendChild(fb.node);
    api.stage.appendChild(why);
    api.stage.appendChild(el('div', { class: 'two' }, [
      storiesBox('What the pirate machine read', lines('pirate')),
      storiesBox('What the space machine read', lines('space'))
    ]));
  }

  /* ---- round 5: sounds right, is it true? ---- */
  function tryTrue(r, api) {
    var model = E.corpusModel('sounds');
    var st = api.scratch.truth || (api.scratch.truth = { items: [], found: false });
    intro(r, api);
    clear(api.stage);
    var list = el('ol', { class: 'lines lines--judge' });
    var tally = el('p', { class: 'summary', role: 'status' });
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    function paintTally() {
      var judged = st.items.filter(function (i) { return i.judged; }).length;
      var untrue = st.items.filter(function (i) { return i.judged && i.truth === 'false'; }).length;
      tally.textContent = judged ? 'You checked ' + plural(judged, 'sentence') + '. The machine wrote ' + untrue + ' that ' + (untrue === 1 ? 'is' : 'are') + ' not true.' : '';
    }
    function judge(item, said, li, buttons, result) {
      item.judged = true;
      item.said = said;
      buttons.forEach(function (b) { b.setAttribute('aria-disabled', 'true'); });
      var right = (item.truth === 'true') === (said === 'true');
      var animal = item.words[1], sound = item.words[5];
      result.textContent = item.truth === 'true'
        ? 'True. A ' + animal + ' says "' + sound + '". ' + (right ? 'You were right.' : 'You said not true.')
        : 'Not true. A ' + animal + ' says "' + E.SOUNDS[animal] + '", not "' + sound + '". ' + (right ? 'You were right.' : 'You said true.');
      li.classList.add(item.truth === 'true' ? 'is-true' : 'is-false');
      paintTally();
      if (item.truth === 'false' && !st.found) {
        st.found = true;
        fb.show('good', 'It wrote something that is not true', 'The sentence sounded fine, and the machine wrote it just as calmly as the true ones. This machine looks back only 2 words, so when it picks the sound it has forgotten the animal.');
        why.hidden = false;
      }
      L.announce(result.textContent);
    }
    function addItem(w) {
      var item = { words: w.words, text: w.text, truth: E.soundTruth(w.words), judged: false };
      st.items.push(item);
      var result = el('span', { class: 'judge__result' });
      var bTrue = el('button', { type: 'button', class: 'btn-lab', 'aria-label': 'True: ' + w.text, text: 'True' });
      var bFalse = el('button', { type: 'button', class: 'btn-lab', 'aria-label': 'Not true: ' + w.text, text: 'Not true' });
      var li = el('li', { class: 'line' }, [el('span', { class: 'line__text', text: w.text }), el('span', { class: 'judge' }, [
        el('span', { class: 'small', text: 'Is it true?' }), bTrue, bFalse])]);
      li.appendChild(result);
      [[bTrue, 'true'], [bFalse, 'false']].forEach(function (p) {
        p[0].addEventListener('click', function () { if (item.judged) return; judge(item, p[1], li, [bTrue, bFalse], result); });
      });
      list.insertBefore(li, list.firstChild);
    }
    var ask = action('Ask for a sentence', 'btn-lab--gold', function () {
      var w = writeMany(model, 1, { order: 2, boldness: 50, maxWords: 10 })[0];
      addItem(w);
      L.announce('New sentence: ' + w.text);
    });
    api.stage.appendChild(el('p', { class: 'goal' }, ['Ask for a sentence. Say if it is ', strong('true'), '. Then see.']));
    api.stage.appendChild(el('div', { class: 'btn-row' }, [ask]));
    api.stage.appendChild(list);
    api.stage.appendChild(tally);
    api.stage.appendChild(fb.node);
    api.stage.appendChild(why);
    api.stage.appendChild(storiesBox('The true sentences the machine read', lines('sounds')));
    paintTally();
  }

  /* ---- round 6: your own words ---- */
  function copyText(text, done) {
    var n = window.navigator;
    if (n.clipboard && n.clipboard.writeText) n.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    else done(false);
  }
  function tryOwn(r, api) {
    var st = api.scratch.own || (api.scratch.own = { model: null, order: 1, bold: 50, wrote: false });
    intro(r, api);
    clear(api.stage);
    var area = el('textarea', { id: 'own-text', rows: '5', maxlength: String(E.MAX_TEXT), autocomplete: 'off', spellcheck: 'true' });
    var teachFb = L.feedback(api.stage);
    var settings = el('div');
    var list = el('ol', { class: 'lines' });
    var story = el('textarea', { id: 'my-story', rows: '5', maxlength: '4000', autocomplete: 'off', spellcheck: 'true' });
    var tools = el('div', { class: 'btn-row' });
    var copyFb = el('p', { class: 'summary', role: 'status' });
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    var out = el('output', { id: 'own-bold-out', for: 'own-bold' });
    var slider = el('input', { type: 'range', id: 'own-bold', min: '0', max: '100', step: '5', value: String(st.bold), 'aria-describedby': 'own-bold-out' });
    function sync() { st.bold = Number(slider.value); out.textContent = st.bold + ' (' + boldWord(st.bold) + ')'; slider.setAttribute('aria-valuetext', st.bold + ', ' + boldWord(st.bold)); }
    slider.addEventListener('input', sync);
    var stepper = L.stepper({
      name: 'Memory, in words', value: st.order, min: 1, max: 2, lessLabel: 'Shorter memory', moreLabel: 'Longer memory',
      format: function (v) { return plural(v, 'word'); }, onChange: function (v) { st.order = v; }
    });

    var teach = action('Teach the machine', 'btn-lab--gold', function () {
      var text = area.value;
      if (!E.readable(text)) {
        teachFb.show('try', 'A little more', 'Give the machine at least ' + E.MIN_OWN_WORDS + ' words to read. A few sentences will do. Or press "Use the sample".');
        settings.hidden = true;
        return;
      }
      st.model = E.train(text);
      teachFb.show('good', 'The machine has read your words', 'It read ' + plural(st.model.words, 'word') + ' and knows ' + plural(st.model.unique, 'different word') + '. It can only pick from those.');
      settings.hidden = false;
      L.announce('The machine has read ' + st.model.words + ' words.');
    });
    var sample = action('Use the sample', '', function () { area.value = E.SAMPLE; teachFb.clear(); area.focus(); });
    var write = action('Write 3 lines', 'btn-lab--gold', function () {
      if (!st.model) return;
      var got = writeMany(st.model, 3, { order: st.order, boldness: st.bold, maxWords: 20 });
      clear(list);
      got.forEach(function (w) {
        var keep = el('button', { type: 'button', class: 'btn-lab', 'aria-label': 'Keep this line: ' + w.text, text: 'Keep' });
        keep.addEventListener('click', function () {
          story.value = (story.value ? story.value.replace(/\s+$/, '') + ' ' : '') + w.text;
          keep.setAttribute('aria-disabled', 'true');
          copyFb.textContent = 'Kept. It is in My story now. You can change it.';
          L.announce('Kept. Added to My story.');
        });
        list.appendChild(el('li', { class: 'line' }, [lineNode(st.model, w, true), keep]));
      });
      st.wrote = true;
      var same = got.filter(function (w) { return E.isVerbatim(st.model, w.words); }).length;
      fb.show('info', 'Three lines', same + ' of them ' + (same === 1 ? 'is' : 'are') + ' exactly in your words. Marked words are copied in runs of 4 or more. Keep the lines you like, then change them to make them yours.');
      why.hidden = false;
      L.announce('Three lines written.');
    });
    settings.hidden = true;
    settings.appendChild(el('div', { class: 'field' }, [el('label', { for: 'own-bold', text: 'Boldness' }), slider, out]));
    settings.appendChild(el('div', { class: 'field' }, [el('span', { class: 'field__name', text: 'Memory' }), stepper.node]));
    settings.appendChild(el('div', { class: 'btn-row' }, [write]));
    settings.appendChild(list);
    var listen = L.listenButton(function () { return story.value; });
    var copy = action('Copy my story', '', function () {
      if (!story.value) { copyFb.textContent = 'There is nothing in My story yet.'; return; }
      copyText(story.value, function (ok) {
        if (ok) copyFb.textContent = 'Copied. It is on your clipboard now.';
        else { story.focus(); story.select(); copyFb.textContent = 'Your browser would not copy it. It is selected: press Ctrl+C (Command+C on a Mac).'; }
      });
    });
    tools.appendChild(copy);
    if (listen) { listen.setAttribute('aria-label', 'Listen to my story'); tools.appendChild(listen); }

    api.stage.insertBefore(el('p', { class: 'goal' }, ['Give the machine ', strong('your own words'), ' to read.']), teachFb.node);
    api.stage.insertBefore(el('label', { for: 'own-text', class: 'label', text: 'Words for the machine to read' }), teachFb.node);
    api.stage.insertBefore(area, teachFb.node);
    api.stage.insertBefore(el('p', { class: 'small', text: 'Please do not type names, addresses or other private things. Your words stay on this device and are not saved.' }), teachFb.node);
    api.stage.insertBefore(el('div', { class: 'btn-row' }, [teach, sample]), teachFb.node);
    api.stage.appendChild(settings);
    api.stage.appendChild(fb.node);
    api.stage.appendChild(why);
    api.stage.appendChild(el('h3', { class: 'story__h', text: 'My story' }));
    api.stage.appendChild(el('label', { for: 'my-story', class: 'sr-only', text: 'My story. You can type in this box.' }));
    api.stage.appendChild(story);
    api.stage.appendChild(tools);
    api.stage.appendChild(copyFb);
    sync();
  }

  function renderTry(r, api) {
    ({ count: tryCount, choose: tryChoose, memory: tryMemory, read: tryRead, 'true': tryTrue, own: tryOwn })[r.id](r, api);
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
    lab: 'story-machine', rounds: ROUNDS, focus: ['coach', 'stage', 'coach'],
    els: { rounds: $('rounds'), rail: $('rail'), coach: $('coach'), stage: $('stage') },
    render: [renderGuess, renderTry, renderExplain]
  });
  var doneIds = L.store.done('story-machine');
  var first = 0;
  for (var i = 0; i < ROUNDS.length; i++) { if (doneIds.indexOf(ROUNDS[i].id) < 0) { first = i; break; } }
  flow.start(first);
  $('reset').addEventListener('click', function () { flow.reset(); L.announce('Progress reset. Back to round 1.'); });
  L.registerOffline();
})();
