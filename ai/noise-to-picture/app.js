/* Picture from Noise lab page. Each round: Guess -> Try it -> Say why. Rules and words live in engine.js.
   The machine runs in this page. The words you type are not saved or sent anywhere. */
(function () {
  'use strict';
  var L = window.HiveLab;
  var E = window.HiveNoise;
  var el = L.el, clear = L.clear;
  var action = L.action, off = L.off, strong = L.strong, head = L.head;
  var ROUNDS = E.ROUNDS, W = E.W, H = E.H, STEPS = E.STEP_COUNTS;
  function $(id) { return document.getElementById(id); }

  /* a fresh set of dice every visit; ?seed=7 repeats a run (the tests use this) */
  var seedMatch = /[?&]seed=(\d+)/.exec(window.location.search);
  var rng = L.rng(seedMatch ? Number(seedMatch[1]) : ((Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0));

  var START_MAX = 9999;
  var FINAL = 32; // the pictures you make are cleaned in this many steps unless you choose another number
  function newStart() { return 1 + Math.floor(rng() * START_MAX); }
  function pick(list) { return list[Math.floor(rng() * list.length)]; }
  function pct(x) { return Math.round(x * 100) + '%'; }
  function niceScene() { return { time: pick(['day', 'sunset', 'dawn']), place: pick(E.PLACES), clouds: true }; } // bright enough to read while it is still half noise
  function optionLabel(r, value) { var o = r.options.filter(function (x) { return x[0] === value; })[0]; return o ? o[1] : value; }
  function list(words) { return words.join(', '); }
  var uid = (function () { var n = 0; return function (p) { n++; return p + n; }; })();

  /* ---- something that is still running (Play) must stop when the learner moves on ---- */
  var playTimer = null, onResize = null; // onResize: what the step on the screen wants done when the window changes size
  function stopPlay() { if (playTimer) { window.clearInterval(playTimer); playTimer = null; } }
  function leaveStage() { stopPlay(); onResize = null; } // moving to another step or round
  window.addEventListener('resize', function () { if (onResize) onResize(); });

  /* ---- pictures: a small canvas that the browser enlarges with sharp squares. A person who cannot see it reads the words beside it. ---- */
  function paint(canvas, img) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var data = ctx.createImageData(W, H), d = data.data;
    for (var i = 0, j = 0; i < img.length; i += 3, j += 4) { d[j] = img[i]; d[j + 1] = img[i + 1]; d[j + 2] = img[i + 2]; d[j + 3] = 255; }
    ctx.putImageData(data, 0, 0);
  }
  function figure(opts) { // opts.cls: extra class; the words go under the picture
    var cv = el('canvas', { class: 'pic', width: String(W), height: String(H), 'aria-hidden': 'true' });
    var cap = el('figcaption', { class: 'picdesc' });
    var fig = el('figure', { class: 'picfig' + (opts && opts.cls ? ' ' + opts.cls : '') }, [cv, cap]);
    return {
      node: fig, canvas: cv, caption: cap,
      show: function (img, text) { paint(cv, img); clear(cap); if (typeof text === 'string') cap.textContent = text; else if (text) cap.appendChild(text); }
    };
  }
  function final(opts, seed, S) { // the finished picture for these words, this start and this many steps
    var o = { time: opts.time, place: opts.place, clouds: !!opts.clouds, seed: seed };
    return E.mix(E.scene(o), E.noise(seed), S, S);
  }
  function differing(a, b, by) { // how many squares look different, out of all of them
    var n = 0;
    for (var i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > by) n++;
    return n;
  }
  function savePng(img, seed) { // a bigger copy of the picture goes to the learner's own device; nothing is sent anywhere
    var small = document.createElement('canvas'); small.width = W; small.height = H; paint(small, img);
    var scale = 8, big = document.createElement('canvas'); big.width = W * scale; big.height = H * scale;
    var ctx = big.getContext('2d');
    if (!ctx || !big.toBlob) return false;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, big.width, big.height);
    big.toBlob(function (blob) {
      if (!blob) return;
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = 'hive-picture-' + seed + '.png';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    }, 'image/png');
    return true;
  }

  /* ---- the same three little pieces every Try step has ---- */
  function intro(r, api) {
    leaveStage();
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

  /* ---- step 1: Guess ---- */
  function renderGuess(r, api) {
    leaveStage();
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
    if (r.id === 'noise') {
      var seed = newStart(), sc = niceScene();
      var a = figure(), b = figure();
      a.show(E.noise(seed), 'Where it starts: only random coloured dots. This is called noise.');
      b.show(final(sc, seed, FINAL), 'Where it ends: a finished picture.');
      api.stage.appendChild(el('p', { class: 'goal' }, ['The machine starts with ', strong('noise'), '. It ends with a picture.']));
      api.stage.appendChild(el('div', { class: 'ends' }, [a.node, b.node]));
    } else if (r.id === 'start') {
      var s1 = newStart(), s2 = newStart(); if (s2 === s1) s2 = (s1 % START_MAX) + 1;
      var n1 = figure(), n2 = figure();
      n1.show(E.noise(s1), 'Start number ' + s1 + ': one pile of noise.');
      n2.show(E.noise(s2), 'Start number ' + s2 + ': a different pile of noise.');
      api.stage.appendChild(el('p', { class: 'goal' }, ['The words are the same: ', strong('sunset, sea'), '. The noise is not.']));
      api.stage.appendChild(el('div', { class: 'ends' }, [n1.node, n2.node]));
    } else if (r.id === 'words') {
      api.stage.appendChild(el('p', { class: 'goal' }, ['This machine knows only a ', strong('few words'), '.']));
      api.stage.appendChild(el('dl', { class: 'vocab' }, [
        el('dt', { text: 'Times of day' }), el('dd', { text: list(['dawn', 'day', 'sunset', 'night']) }),
        el('dt', { text: 'Places' }), el('dd', { text: list(['sea', 'hills', 'desert', 'city']) }),
        el('dt', { text: 'Extra' }), el('dd', { text: 'clouds' })
      ]));
      api.stage.appendChild(el('p', { class: 'small', text: 'It also knows a few other words that mean the same, such as "ocean", "sunrise" and "dark".' }));
    } else if (r.id === 'steps') {
      var s3 = newStart(), n3 = figure();
      n3.show(E.noise(s3), 'Both machines start from this same noise (start number ' + s3 + ').');
      api.stage.appendChild(el('p', { class: 'goal' }, ['One machine takes ', strong('4 steps'), '. The other takes ', strong('32 steps'), '.']));
      api.stage.appendChild(n3.node);
    } else {
      api.stage.appendChild(el('p', { class: 'goal' }, ['You will choose the ', strong('words'), ' and the ', strong('start number'), '. Then you will pick which pictures to keep.']));
    }
  }

  /* ---- round 1: from noise to picture ---- */
  function tryNoise(r, api) {
    var st = api.scratch.noise || (api.scratch.noise = { S: 8, seed: newStart(), opts: null, step: 0, seenMid: false, seenEnd: false, said: '' });
    if (!st.opts) { var sc = niceScene(); st.opts = { time: sc.time, place: sc.place, clouds: true, seed: st.seed }; }
    var S = st.S;
    intro(r, api);
    clear(api.stage);
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    var fig = figure();
    var target = E.scene(st.opts), nz = E.noise(st.seed);
    var slider = el('input', { type: 'range', id: 'stepbar', min: '0', max: String(S), step: '1', value: String(st.step) });
    var out = el('output', { id: 'stepbar-out', for: 'stepbar', 'aria-live': 'off' });
    var play;
    function setPlayLabel(running) { play.textContent = running ? 'Pause' : 'Play'; }
    function show(n) {
      st.step = n;
      slider.value = String(n);
      fig.show(E.mix(target, nz, n, S), E.describe(st.opts, n, S));
      out.textContent = 'Step ' + n + ' of ' + S;
      slider.setAttribute('aria-valuetext', 'Step ' + n + ' of ' + S + ', noise ' + pct(E.noiseShare(n, S)));
      if (n >= 3 && n <= S - 3) st.seenMid = true;
      if (n === S) st.seenEnd = true;
      if (st.seenMid && st.seenEnd) {
        if (st.said !== 'both') {
          st.said = 'both';
          fb.show('good', 'You saw it', 'Halfway (step 4 of ' + S + '), ' + pct(E.noiseShare(4, S)) + ' of what you see is still noise, but the sky and the ground are already there. At the last step only ' + pct(E.noiseShare(S, S)) + ' is left.');
          why.hidden = false;
        }
      } else if (st.seenMid && st.said !== 'mid') {
        st.said = 'mid';
        fb.show('info', 'Halfway found', 'The sky and the ground show first, covered in speckles. Now go to the last step.');
      } else if (st.seenEnd && !st.seenMid && st.said !== 'end') {
        st.said = 'end';
        fb.show('info', 'The last step', 'That is the finished picture. Now slide back and find the picture halfway.');
      }
    }
    slider.addEventListener('input', function () { stopPlay(); setPlayLabel(false); show(Number(slider.value)); });
    play = action('Play', 'btn-lab--gold', function () {
      if (playTimer) { stopPlay(); setPlayLabel(false); return; }
      if (st.step >= S) show(0);
      setPlayLabel(true);
      playTimer = window.setInterval(function () {
        show(st.step + 1);
        if (st.step >= S) { stopPlay(); setPlayLabel(false); L.announce('The picture is finished.'); }
      }, 600);
    });
    var calm = L.reducedMotion();
    if (calm) off(play, true);
    // "Squint" blurs the picture so the speckles melt together: the big shapes were there all along
    var squinting = false;
    var squint = el('button', { type: 'button', class: 'btn-lab', text: 'Squint', 'aria-pressed': 'false' });
    var squintNote = el('p', { class: 'small', hidden: true, text: 'Squinting: the speckles blur together, and the big shapes show.' });
    function applySquint() { fig.canvas.style.filter = squinting ? 'blur(' + Math.max(2, Math.round(fig.canvas.clientWidth / W * 0.9)) + 'px)' : ''; }
    squint.addEventListener('click', function () {
      squinting = !squinting;
      squint.setAttribute('aria-pressed', squinting ? 'true' : 'false');
      squintNote.hidden = !squinting;
      applySquint();
    });
    onResize = applySquint;

    api.stage.insertBefore(el('p', { class: 'goal' }, ['Find the picture ', strong('halfway'), '. Then go to the last step.']), fb.node);
    api.stage.insertBefore(fig.node, fb.node);
    api.stage.insertBefore(el('div', { class: 'field' }, [el('label', { for: 'stepbar', text: 'Step' }), slider, out]), fb.node);
    api.stage.insertBefore(el('div', { class: 'btn-row' }, [play, squint]), fb.node);
    api.stage.insertBefore(squintNote, fb.node);
    if (calm) api.stage.insertBefore(el('p', { class: 'small', text: 'Play is off because your device asks for less movement. Use the slider.' }), fb.node);
    api.stage.appendChild(why);
    show(st.step);
  }

  /* ---- round 2: same words, new start ---- */
  function tryStart(r, api) {
    var st = api.scratch.start || (api.scratch.start = { pics: [], again: 0 });
    var opts = { time: 'sunset', place: 'sea', clouds: true };
    intro(r, api);
    clear(api.stage);
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    var gal = el('ul', { class: 'gallery', 'aria-label': 'Pictures from sunset, sea' });
    var MAX = 8;
    function addPic(seed, again, img) {
      st.pics.push({ seed: seed, again: !!again, img: img || final(opts, seed, FINAL) });
      if (st.pics.length > MAX) st.pics.shift();
    }
    function distinct() { var m = {}; st.pics.forEach(function (p) { m[p.seed] = 1; }); return Object.keys(m).length; }
    function paintAll() {
      clear(gal);
      st.pics.forEach(function (p) {
        var f = figure();
        var d = E.details({ time: opts.time, place: opts.place, clouds: opts.clouds, seed: p.seed });
        f.show(p.img, el('span', null, [strong('Start ' + p.seed + (p.again ? ', drawn again' : '')), el('br'), d]));
        var again = el('button', { type: 'button', class: 'btn-lab btn-lab--small', text: 'Draw it again', 'aria-label': 'Draw it again, start ' + p.seed });
        again.addEventListener('click', function () {
          var img = final(opts, p.seed, FINAL);
          var diff = differing(p.img, img, 0);
          addPic(p.seed, true, img); st.again++;
          paintAll();
          var back = [].filter.call(gal.querySelectorAll('button'), function (b) { return b.getAttribute('aria-label') === 'Draw it again, start ' + p.seed; })[0];
          if (back) back.focus(); // the gallery was drawn again, so keep the keyboard where it was
          var msg = 'Start ' + p.seed + ' again: ' + diff + ' of ' + (W * H) + ' squares are different. ' + (diff === 0 ? 'It is exactly the same picture.' : 'It is almost the same picture.');
          L.announce(msg);
          fb.show('good', 'Same start, same picture', msg + ' The words did not decide the small details. The start number did.' + left());
        });
        f.caption.appendChild(el('br'));
        f.caption.appendChild(again);
        gal.appendChild(el('li', null, [f.node]));
      });
    }
    function left() { // what is still to do, as words to add to what a button just said
      var need = [];
      if (distinct() < 3) need.push('make at least 3 different starts');
      if (st.again < 1) need.push('draw one start again');
      if (!need.length) { why.hidden = false; return ' You have seen both. Now look at why.'; }
      return ' Next: ' + need.join(' and ') + '.';
    }
    var more = action('New random start', 'btn-lab--gold', function () {
      var s = newStart(); while (st.pics.some(function (p) { return p.seed === s; })) s = (s % START_MAX) + 1;
      var last = st.pics.filter(function (p) { return !p.again; }).slice(-1)[0];
      addPic(s);
      paintAll();
      var mine = st.pics[st.pics.length - 1];
      var line = 'New start ' + s + ': a different picture of a sunset by the sea. ' + E.details({ time: opts.time, place: opts.place, clouds: opts.clouds, seed: s });
      if (last) line += ' About ' + Math.round(differing(last.img, mine.img, 40) / (W * H) * 100) + '% of the squares look different from start ' + last.seed + '.';
      L.announce(line);
      fb.show('info', 'New picture', line + left());
    });
    api.stage.insertBefore(el('p', { class: 'goal' }, ['The words stay the same: ', strong('sunset, sea, clouds'), '. Only the start changes.']), fb.node);
    api.stage.insertBefore(el('div', { class: 'btn-row' }, [more]), fb.node);
    api.stage.insertBefore(gal, fb.node);
    api.stage.appendChild(why);
    addPic(newStart());
    paintAll();
  }

  /* ---- chips that add a word, and the panel that says which words the machine knew ---- */
  function chipRow(input, onAdd) {
    var row = el('div', { class: 'chips', role: 'group', 'aria-label': 'Add a word' });
    ['dawn', 'day', 'sunset', 'night', 'sea', 'hills', 'desert', 'city', 'clouds'].forEach(function (w) {
      var b = el('button', { type: 'button', class: 'chip', text: w, 'aria-label': 'Add the word ' + w });
      b.addEventListener('click', function () {
        var v = input.value.replace(/\s+$/, '');
        input.value = (v ? v + ' ' : '') + w;
        if (input.value.length > 80) input.value = input.value.slice(0, 80);
        input.focus();
        if (onAdd) onAdd(w);
      });
      row.appendChild(b);
    });
    return row;
  }
  function wordsPanel(res) {
    var dl = el('dl', { class: 'words' });
    dl.appendChild(el('dt', { text: 'Words it knew' }));
    dl.appendChild(el('dd', { text: res.known.length ? list(res.known) : 'none' }));
    if (res.unknown.length) {
      dl.appendChild(el('dt', { text: 'Words it did not know' }));
      dl.appendChild(el('dd', null, [list(res.unknown) + '. ', strong('It left these out.')]));
    }
    res.notes.forEach(function (n) { dl.appendChild(el('dt', { text: 'Note' })); dl.appendChild(el('dd', { text: n })); });
    if (res.assumed.length) {
      var said = res.assumed.map(function (k) { return k === 'time' ? 'a time of day, so it chose ' + res.time : 'a place, so it chose ' + res.place; });
      dl.appendChild(el('dt', { text: 'It had to guess' }));
      dl.appendChild(el('dd', { text: 'You did not give ' + said.join(', and you did not give ') + '.' }));
    }
    return dl;
  }
  function summaryLine(res) {
    var bits = [];
    bits.push(res.known.length ? 'It knew ' + list(res.known) + '.' : 'It knew none of your words.');
    if (res.unknown.length) bits.push('It left out ' + list(res.unknown) + '.');
    return bits.join(' ');
  }

  /* ---- round 3: steer it with words ---- */
  function tryWords(r, api) {
    var st = api.scratch.words || (api.scratch.words = { seed: newStart(), made: 0, texts: {}, sawUnknown: false });
    intro(r, api);
    clear(api.stage);
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    var fig = figure();
    var panel = el('div', { class: 'panel' });
    var input = el('input', { type: 'text', id: 'prompt', class: 'textin', maxlength: '80', value: 'a purple elephant on the sea at sunset', autocomplete: 'off', spellcheck: 'false' });
    function make() {
      var res = E.parsePrompt(input.value);
      var o = { time: res.time, place: res.place, clouds: res.clouds, seed: st.seed };
      var img = final(o, st.seed, FINAL);
      fig.show(img, E.picture(o));
      clear(panel); panel.appendChild(wordsPanel(res));
      st.made++; st.texts[input.value.toLowerCase().replace(/\s+/g, ' ').trim()] = true;
      if (res.unknown.length) st.sawUnknown = true;
      var line = summaryLine(res);
      L.announce('Picture made. ' + line);
      if (Object.keys(st.texts).length >= 2 && st.sawUnknown) { // two different sets of words, one of them with a word it did not know
        fb.show('good', 'You steered it', line + ' Your words changed the picture, and the words it did not know changed nothing.');
        why.hidden = false;
      } else if (st.made === 1) {
        fb.show('info', 'First picture', line + ' Now change the words and make another picture.');
      } else if (Object.keys(st.texts).length < 2) {
        fb.show('info', 'Same words', line + ' These are the same words, so it is the same picture. Change the words and try again.');
      } else {
        fb.show('info', 'Another picture', line + (st.sawUnknown ? '' : ' Try a word it does not know, such as "elephant".'));
      }
    }
    var go = action('Make the picture', 'btn-lab--gold', make);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); make(); } });
    api.stage.insertBefore(el('p', { class: 'goal' }, ['Write words for a picture. See which words the machine ', strong('knew'), '.']), fb.node);
    api.stage.insertBefore(el('label', { class: 'label', for: 'prompt', text: 'Words for the picture' }), fb.node);
    api.stage.insertBefore(input, fb.node);
    api.stage.insertBefore(chipRow(input), fb.node);
    api.stage.insertBefore(el('div', { class: 'btn-row' }, [go]), fb.node);
    api.stage.insertBefore(fig.node, fb.node);
    api.stage.insertBefore(el('p', { class: 'small', text: 'Start number ' + st.seed + '. It stays the same in this round, so only your words change the picture.' }), fb.node);
    api.stage.insertBefore(panel, fb.node);
    api.stage.appendChild(why);
    fig.show(E.noise(st.seed), 'The machine starts here: only noise. Press "Make the picture".');
  }

  /* ---- round 4: how many steps ---- */
  function trySteps(r, api) {
    var st = api.scratch.steps || (api.scratch.steps = { idx: 1, seed: newStart(), opts: niceScene(), results: {} });
    intro(r, api);
    clear(api.stage);
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    var gal = el('ul', { class: 'gallery', 'aria-label': 'Pictures made with different numbers of steps' });
    var stepper = L.stepper({
      name: 'Number of steps', value: st.idx, min: 0, max: STEPS.length - 1, lessLabel: 'Fewer steps', moreLabel: 'More steps',
      format: function (v) { return String(STEPS[v]); }, onChange: function (v) { st.idx = v; }
    });
    function paintAll() {
      clear(gal);
      Object.keys(st.results).map(Number).sort(function (a, b) { return a - b; }).forEach(function (n) {
        var f = figure();
        var left = E.noiseShare(n, n);
        f.show(st.results[n], el('span', null, [strong(n + ' steps'), el('br'), 'Noise left: ' + pct(left)]));
        gal.appendChild(el('li', null, [f.node]));
      });
    }
    var make = action('Make the picture', 'btn-lab--gold', function () {
      var n = STEPS[st.idx];
      st.results[n] = final(st.opts, st.seed, n);
      paintAll();
      var msg = n + ' steps: noise left ' + pct(E.noiseShare(n, n)) + '.';
      L.announce(msg);
      var ns = Object.keys(st.results).map(Number), lo = Math.min.apply(null, ns), hi = Math.max.apply(null, ns);
      if (lo <= 4 && hi >= 16) {
        fb.show('good', 'You saw both', lo + ' steps left ' + pct(E.noiseShare(lo, lo)) + ' noise. ' + hi + ' steps left ' + pct(E.noiseShare(hi, hi)) + '. More steps cleaned it better.');
        why.hidden = false;
      } else {
        fb.show('info', 'Now try another', lo > 4 ? 'Also try 2 or 4 steps.' : 'Also try 16 or 32 steps.');
      }
    });
    api.stage.insertBefore(el('p', { class: 'goal' }, ['Same words and same start every time: ', strong(list([st.opts.time, st.opts.place, 'clouds']) + ', start ' + st.seed), '. Only the steps change.']), fb.node);
    api.stage.insertBefore(el('div', { class: 'field' }, [el('span', { class: 'field__name', text: 'Number of steps' }), stepper.node]), fb.node);
    api.stage.insertBefore(el('div', { class: 'btn-row' }, [make]), fb.node);
    api.stage.insertBefore(gal, fb.node);
    api.stage.appendChild(why);
  }

  /* ---- round 5: make your own ---- */
  function tryMake(r, api) {
    var st = api.scratch.make || (api.scratch.make = { seed: newStart(), idx: 3, current: null, kept: [] });
    intro(r, api);
    clear(api.stage);
    var fb = L.feedback(api.stage);
    var why = whyRow(api);
    var fig = figure();
    var panel = el('div', { class: 'panel' });
    var input = el('input', { type: 'text', id: 'mywords', class: 'textin', maxlength: '80', value: 'sunset hills with clouds', autocomplete: 'off', spellcheck: 'false' });
    var seedIn = el('input', { type: 'text', id: 'myseed', class: 'textin textin--short', inputmode: 'numeric', maxlength: '4', value: String(st.seed), autocomplete: 'off' });
    var stepper = L.stepper({
      name: 'Number of steps', value: st.idx, min: 0, max: STEPS.length - 1, lessLabel: 'Fewer steps', moreLabel: 'More steps',
      format: function (v) { return String(STEPS[v]); }, onChange: function (v) { st.idx = v; }
    });
    var keptList = el('ul', { class: 'gallery', 'aria-label': 'Pictures you kept' });
    var keptHead = el('h3', { class: 'h3', text: 'Pictures I kept' });
    var actions = el('div', { class: 'btn-row' });
    var copyBox = el('div', { class: 'copybox' });
    var MAXKEPT = 6;

    function readSeed() {
      var t = seedIn.value.replace(/\s+/g, '');
      if (!/^\d{1,4}$/.test(t) || Number(t) < 1) return null;
      return Number(t);
    }
    function make() {
      var s = readSeed();
      if (s == null) { fb.show('info', 'Check the start number', 'Use a whole number from 1 to ' + START_MAX + '.'); return; }
      st.seed = s;
      var res = E.parsePrompt(input.value), S = STEPS[st.idx];
      var o = { time: res.time, place: res.place, clouds: res.clouds, seed: s };
      var img = final(o, s, S);
      st.current = { img: img, opts: o, seed: s, S: S, words: res.known };
      fig.show(img, E.picture(o) + ' Made in ' + S + ' steps. Noise left: ' + pct(E.noiseShare(S, S)) + '.');
      clear(panel); panel.appendChild(wordsPanel(res));
      clear(copyBox);
      off(keep, false); off(save, false); off(copy, false);
      var line = summaryLine(res) + ' ' + S + ' steps, start ' + s + '.';
      L.announce('Picture made. ' + line);
      fb.show('info', 'Picture made', line + ' Keep it, save it, or make another.');
    }
    function paintKept() {
      clear(keptList);
      st.kept.forEach(function (k, i) {
        var f = figure();
        f.show(k.img, el('span', null, [strong('Start ' + k.seed + ', ' + k.S + ' steps'), el('br'), list([k.opts.time, k.opts.place].concat(k.opts.clouds ? ['clouds'] : []))]));
        var sv = el('button', { type: 'button', class: 'btn-lab btn-lab--small', text: 'Save', 'aria-label': 'Save the picture with start ' + k.seed + ' as an image file' });
        sv.addEventListener('click', function () { savePng(k.img, k.seed); L.announce('Saving the picture to your device.'); });
        var rm = el('button', { type: 'button', class: 'btn-lab btn-lab--small', text: 'Remove', 'aria-label': 'Remove the picture with start ' + k.seed + ' from the ones I kept' });
        rm.addEventListener('click', function () { st.kept.splice(i, 1); paintKept(); L.announce('Removed.'); keep.focus(); });
        f.caption.appendChild(el('br'));
        f.caption.appendChild(el('span', { class: 'rowbtns' }, [sv, rm]));
        keptList.appendChild(el('li', null, [f.node]));
      });
      keptHead.hidden = keptList.hidden = st.kept.length === 0;
    }
    var keep = action('Keep this picture', 'btn-lab--gold', function () {
      if (!st.current) { fb.show('info', 'Make one first', 'Press "Make the picture", then keep it.'); return; }
      if (st.kept.length >= MAXKEPT) { fb.show('info', 'That is enough', 'You can keep ' + MAXKEPT + ' pictures. Remove one to keep another.'); return; }
      st.kept.push(st.current); paintKept();
      L.announce('Kept. You have ' + st.kept.length + (st.kept.length === 1 ? ' picture.' : ' pictures.'));
      fb.show('good', 'Kept', 'You chose this picture out of everything the machine could make. That choice is yours.');
      why.hidden = false;
    });
    var save = action('Save as an image', '', function () {
      if (!st.current) { fb.show('info', 'Make one first', 'Press "Make the picture", then save it.'); return; }
      if (savePng(st.current.img, st.current.seed)) L.announce('Saving the picture to your device.');
      else fb.show('info', 'Could not save', 'This browser cannot make the image file.');
    });
    var copy = action('Copy how I made it', '', function () {
      if (!st.current) { fb.show('info', 'Make one first', 'Press "Make the picture", then copy how you made it.'); return; }
      var text = E.howMade(st.current.opts, st.current.seed, st.current.S, st.current.words);
      function showText() {
        clear(copyBox);
        var box = el('input', { type: 'text', class: 'textin', readonly: 'readonly', value: text, 'aria-label': 'How I made it. Select it and copy it.' });
        copyBox.appendChild(box);
        box.focus(); box.select();
        fb.show('info', 'Copy it yourself', 'This browser did not let the page copy for you. The line is selected: copy it with Ctrl+C or Cmd+C.');
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          clear(copyBox); copyBox.appendChild(el('p', { class: 'small', text: text }));
          L.announce('Copied.'); fb.show('good', 'Copied', 'You can paste it next to the picture, so people know a machine helped.');
        }, showText);
      } else showText();
    });
    off(keep, true); off(save, true); off(copy, true);
    actions.appendChild(keep); actions.appendChild(save); actions.appendChild(copy);

    var make1 = action('Make the picture', 'btn-lab--gold', make);
    var newSeed = action('New random start', '', function () { seedIn.value = String(newStart()); make(); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); make(); } });
    seedIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); make(); } });

    api.stage.insertBefore(el('p', { class: 'goal' }, ['You choose the ', strong('words'), ', the ', strong('start number'), ' and the ', strong('steps'), '.']), fb.node);
    api.stage.insertBefore(el('label', { class: 'label', for: 'mywords', text: 'Words for the picture' }), fb.node);
    api.stage.insertBefore(input, fb.node);
    api.stage.insertBefore(chipRow(input), fb.node);
    api.stage.insertBefore(el('label', { class: 'label', for: 'myseed', text: 'Start number (1 to ' + START_MAX + ')' }), fb.node);
    api.stage.insertBefore(el('div', { class: 'field' }, [seedIn, newSeed]), fb.node);
    api.stage.insertBefore(el('div', { class: 'field' }, [el('span', { class: 'field__name', text: 'Number of steps' }), stepper.node]), fb.node);
    api.stage.insertBefore(el('div', { class: 'btn-row' }, [make1]), fb.node);
    api.stage.insertBefore(fig.node, fb.node);
    api.stage.insertBefore(panel, fb.node);
    api.stage.insertBefore(actions, fb.node);
    api.stage.insertBefore(copyBox, fb.node);
    api.stage.insertBefore(keptHead, fb.node);
    api.stage.insertBefore(keptList, fb.node);
    api.stage.appendChild(why);
    fig.show(E.noise(st.seed), 'The machine starts here: only noise. Press "Make the picture".');
    paintKept();
    if (st.kept.length) why.hidden = false;
  }

  function renderTry(r, api) {
    leaveStage();
    if (r.id === 'noise') tryNoise(r, api);
    else if (r.id === 'start') tryStart(r, api);
    else if (r.id === 'words') tryWords(r, api);
    else if (r.id === 'steps') trySteps(r, api);
    else tryMake(r, api);
  }

  /* ---- step 3: Say why ---- */
  function recap(r, api) {
    var g = api.scratch.guess;
    if (g == null) return '';
    return g === r.answer ? 'Your guess was right: ' + optionLabel(r, g) + '.' : 'You guessed: ' + optionLabel(r, g) + '. What happened: ' + optionLabel(r, r.answer) + '.';
  }
  function renderExplain(r, api) { leaveStage(); L.explainStep(api, r, E.EXPLAIN_LEGEND, recap(r, api)); }

  /* ---- go ---- */
  var flow = new L.Flow({
    lab: 'noise-to-picture', rounds: ROUNDS, focus: ['coach', 'stage', 'coach'],
    els: { rounds: $('rounds'), rail: $('rail'), coach: $('coach'), stage: $('stage') },
    render: [renderGuess, renderTry, renderExplain]
  });
  var doneIds = L.store.done('noise-to-picture');
  var first = 0;
  for (var i = 0; i < ROUNDS.length; i++) { if (doneIds.indexOf(ROUNDS[i].id) < 0) { first = i; break; } }
  flow.start(first);
  $('reset').addEventListener('click', function () { leaveStage(); flow.reset(); L.announce('Progress reset. Back to round 1.'); });
  L.registerOffline();
})();
