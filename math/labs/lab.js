/* Shared helpers for the concept labs (Math, and AI & Creativity). No network, no trackers: everything here runs in the page.
   Progress (which rounds you finished) is kept in this browser's localStorage and nowhere else.
   Read-aloud uses the voice your own device already has (speechSynthesis); nothing is sent to a server.
   A section says how it uses this kit with data- attributes on the script tag that loads it (the Math pages use none):
     data-store="hive-ai-labs-v1"   the localStorage key for that section's progress
     data-sw="/ai/sw.js" data-scope="/ai/"   the offline worker that section registers
     data-speak="plain"             read text out as written (Math turns 2:3 into "2 to 3", = into "equals" and so on)
     data-back="/ai/" data-backlabel="Back to AI & Creativity"   where "the lab is finished" sends the learner (Math: /math/) */
(function (root) {
  'use strict';
  var doc = root.document;
  var me = doc.currentScript; // the <script> that loaded this file
  function opt(name, dflt) { var v = me && me.getAttribute('data-' + name); return v || dflt; }
  var KEY = opt('store', 'hive-math-labs-v1');
  var PLAIN_SPEECH = opt('speak', '') === 'plain';

  function safe(fn, dflt) { try { return fn(); } catch (e) { return dflt; } }

  /* ---- progress, on this device only ---- */
  var store = {
    read: function () {
      return safe(function () {
        var d = JSON.parse(root.localStorage.getItem(KEY));
        return d && d.v === 1 && d.labs ? d : { v: 1, labs: {} };
      }, { v: 1, labs: {} });
    },
    write: function (d) { safe(function () { root.localStorage.setItem(KEY, JSON.stringify(d)); }); },
    done: function (lab) { var l = store.read().labs[lab]; return (l && l.done) ? l.done.slice() : []; },
    mark: function (lab, round) {
      var d = store.read();
      var l = d.labs[lab] || (d.labs[lab] = { done: [] });
      if (l.done.indexOf(round) < 0) l.done.push(round);
      store.write(d);
    },
    reset: function (lab) { var d = store.read(); delete d.labs[lab]; store.write(d); }
  };

  /* ---- small DOM builders ---- */
  function el(tag, attrs, kids) {
    var n = doc.createElement(tag);
    fill(n, attrs, kids);
    return n;
  }
  function svg(tag, attrs, kids) {
    var n = doc.createElementNS('http://www.w3.org/2000/svg', tag);
    fill(n, attrs, kids);
    return n;
  }
  function fill(n, attrs, kids) {
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === false || v == null) return;
      if (k === 'class') n.setAttribute('class', v);
      else if (k === 'text') n.textContent = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : String(v));
    });
    (kids || []).forEach(function (c) {
      if (c == null) return;
      n.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c);
    });
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }

  /* ---- numbers ---- */
  function fmt(n) {
    var r = Math.round(n * 100) / 100;
    return String(r);
  }
  function rng(seed) { // small seeded generator (mulberry32), so tests can repeat a run
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function reducedMotion() {
    return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* ---- telling a screen reader what changed (one polite region for the whole page) ---- */
  var live = null;
  var liveTimer = 0;
  function announce(msg) {
    if (!live) {
      live = el('div', { class: 'sr-only', 'aria-live': 'polite', 'aria-atomic': 'true', id: 'lab-live' });
      doc.body.appendChild(live);
    }
    root.clearTimeout(liveTimer);
    liveTimer = root.setTimeout(function () { live.textContent = ''; root.setTimeout(function () { live.textContent = msg; }, 30); }, 120);
  }

  /* ---- read aloud with the device's own voice ---- */
  var canSpeak = !!(root.speechSynthesis && root.SpeechSynthesisUtterance);
  function speakable(text) { // say maths the way you would say it out loud
    if (PLAIN_SPEECH) return String(text).replace(/\s+/g, ' ').trim();
    return String(text)
      .replace(/(\d)\s*:\s*(\d)/g, '$1 to $2')
      .replace(/\s*×\s*/g, ' times ')
      .replace(/\s*÷\s*/g, ' divided by ')
      .replace(/\s*[−–]\s*(?=\d|x\b)/g, ' minus ')
      .replace(/\s*≠\s*/g, ' is not equal to ')
      .replace(/\s*=\s*/g, ' equals ')
      .replace(/\s*\+\s*/g, ' plus ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function stopSpeaking() { if (canSpeak) safe(function () { root.speechSynthesis.cancel(); }); }
  function speak(text, onend) {
    if (!canSpeak) return false;
    stopSpeaking();
    var u = new root.SpeechSynthesisUtterance(speakable(text));
    u.lang = doc.documentElement.lang || 'en';
    u.rate = 0.95;
    if (onend) { u.onend = onend; u.onerror = onend; }
    safe(function () { root.speechSynthesis.speak(u); });
    return true;
  }
  function speakerIcon() {
    return svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, [
      svg('path', { d: 'M3 9v6h4l5 4V5L7 9H3z', fill: 'currentColor' }),
      svg('path', { d: 'M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round' })
    ]);
  }
  function listenButton(getText) { // null when this device has no voice, so nothing is shown that does not work
    if (!canSpeak) return null;
    var b = el('button', { type: 'button', class: 'listen', 'aria-pressed': 'false' }, [speakerIcon(), el('span', { text: 'Listen' })]);
    b.addEventListener('click', function () {
      if (b.getAttribute('aria-pressed') === 'true') { stopSpeaking(); b.setAttribute('aria-pressed', 'false'); return; }
      b.setAttribute('aria-pressed', 'true');
      speak(getText(), function () { b.setAttribute('aria-pressed', 'false'); });
    });
    return b;
  }

  /* ---- a question with one right answer ---- */
  function choiceGroup(o) {
    var name = 'g' + Math.random().toString(36).slice(2, 8);
    var fs = el('fieldset', { class: 'choices' }, [el('legend', { text: o.legend })]);
    var labels = [];
    var inputs = [];
    o.options.forEach(function (op) {
      var inp = el('input', { type: 'radio', name: name, value: op.value });
      var lab = el('label', { class: 'choice' }, op.node ? [inp, op.node, el('span', { text: op.label })] : [inp, el('span', { text: op.label })]); // op.node: a small picture beside the words
      inp.addEventListener('change', function () {
        labels.forEach(function (l) { l.classList.remove('is-picked'); });
        lab.classList.add('is-picked');
        if (o.onChange) o.onChange(op.value);
      });
      labels.push(lab); inputs.push(inp);
      fs.appendChild(lab);
    });
    return {
      node: fs,
      value: function () { var c = inputs.filter(function (i) { return i.checked; })[0]; return c ? c.value : null; },
      lock: function () { inputs.forEach(function (i) { i.disabled = true; }); labels.forEach(function (l) { l.classList.add('is-locked'); }); },
      mark: function (right, picked) { // show which one was right, and which one was picked if it was not
        o.options.forEach(function (op, i) {
          if (op.value === right) labels[i].classList.add('is-right');
          else if (op.value === picked) labels[i].classList.add('is-off');
        });
      },
      focus: function () { var c = inputs.filter(function (i) { return i.checked; })[0] || inputs[0]; if (c) c.focus(); }
    };
  }

  /* ---- words back to the learner (a live region; the tag is text, not just colour) ---- */
  function feedback(parent) {
    var box = el('div', { class: 'fb', role: 'status' });
    parent.appendChild(box);
    return {
      node: box,
      show: function (kind, tag, text) {
        clear(box);
        box.className = 'fb fb--' + kind;
        box.appendChild(el('span', { class: 'fb__tag', text: tag }));
        if (Array.isArray(text)) box.appendChild(el('ul', null, text.map(function (t) { return el('li', { text: t }); })));
        else box.appendChild(doc.createTextNode(text));
      },
      clear: function () { clear(box); box.className = 'fb'; }
    };
  }

  /* ---- a number you change with + and - ---- */
  function stepper(o) {
    var v = o.value;
    var out = el('output', { text: String(v) });
    var minus = el('button', { type: 'button', 'aria-label': o.lessLabel || ('Less ' + o.name) }, ['−']);
    var plus = el('button', { type: 'button', 'aria-label': o.moreLabel || ('More ' + o.name) }, ['+']);
    var step = o.step || 1;
    function paint() {
      out.textContent = o.format ? o.format(v) : fmt(v);
      minus.setAttribute('aria-disabled', v <= o.min ? 'true' : 'false');
      plus.setAttribute('aria-disabled', v >= o.max ? 'true' : 'false');
    }
    function set(n, silent) {
      n = Math.max(o.min, Math.min(o.max, Math.round(n / step) * step));
      var changed = n !== v;
      v = n; paint();
      if (changed && !silent && o.onChange) o.onChange(v);
    }
    minus.addEventListener('click', function () { set(v - step); });
    plus.addEventListener('click', function () { set(v + step); });
    var wrap = el('div', { class: 'stepper', role: 'group', 'aria-label': o.name }, [minus, out, plus]);
    paint();
    return { node: wrap, get: function () { return v; }, set: set };
  }

  /* ---- a lab is a list of rounds, and each round goes Guess -> Try it -> Explain ---- */
  function Flow(cfg) {
    var lab = cfg.lab;
    var rounds = cfg.rounds;
    var STEPS = cfg.steps || ['Guess', 'Try it', 'Explain'];
    var els = cfg.els; // { rounds, rail, coach, stage }
    var idx = 0;
    var step = 0;
    var scratch = {};
    var started = false; // do not pull focus on the first paint, only after the learner acts
    var done = {};
    store.done(lab).forEach(function (id) { done[id] = true; });

    var roundBtns = rounds.map(function (r, i) {
      var b = el('button', { type: 'button', text: String(i + 1) });
      b.addEventListener('click', function () { started = true; go(i, 0); });
      return b;
    });
    els.rounds.setAttribute('aria-label', 'Rounds');
    els.rounds.appendChild(el('span', { class: 'rounds__k', 'aria-hidden': 'true', text: 'Round' }));
    roundBtns.forEach(function (b) { els.rounds.appendChild(b); });
    els.rail.setAttribute('aria-label', 'Steps in this round');
    var railItems = STEPS.map(function (s) { var li = el('li', { text: s }); els.rail.appendChild(li); return li; });

    function paint() {
      roundBtns.forEach(function (b, i) {
        var r = rounds[i];
        b.setAttribute('aria-label', 'Round ' + (i + 1) + ': ' + r.title + (done[r.id] ? ', finished' : ''));
        if (i === idx) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        b.classList.toggle('is-done', !!done[r.id]);
      });
      railItems.forEach(function (li, i) {
        if (i === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
        li.classList.toggle('is-done', i < step);
      });
    }

    function go(i, s) {
      idx = i; step = s || 0; scratch = {};
      render();
    }

    function render() {
      stopSpeaking();
      var round = rounds[idx];
      paint();
      // the "Give us your feedback" form reads this to say where the learner was (nothing is sent anywhere by this)
      els.coach.setAttribute('data-hfb-context', 'Round ' + (idx + 1) + ' of ' + rounds.length + ': ' + round.title + ' (' + STEPS[step] + ')');
      clear(els.coach);
      var api = {
        round: round, index: idx, step: step, steps: STEPS, coach: els.coach, stage: els.stage, scratch: scratch,
        toStep: function (s) { started = true; step = s; render(); },
        next: function () { started = true; step = Math.min(step + 1, STEPS.length - 1); render(); },
        finish: function () { finishRound(round); },
        announce: announce
      };
      cfg.render[step](round, api);
      if (started) {
        // focus goes where the work is: the picture and its buttons for "Try it", the question otherwise
        var onStage = cfg.focus && cfg.focus[step] === 'stage';
        var target = onStage ? els.stage : els.coach.querySelector('h2');
        if (target) {
          target.setAttribute('tabindex', '-1');
          target.focus({ preventScroll: true });
          var rc = target.getBoundingClientRect();
          if (rc.top < 64 || rc.top > root.innerHeight * 0.55) target.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
        }
        announce('Round ' + (idx + 1) + ' of ' + rounds.length + ', step ' + (step + 1) + ' of ' + STEPS.length + ': ' + STEPS[step] + '.' + (api.extra ? ' ' + api.extra : ''));
      }
    }

    function finishRound(round) {
      done[round.id] = true;
      store.mark(lab, round.id);
      paint();
      var last = idx === rounds.length - 1;
      var all = rounds.every(function (r) { return done[r.id]; });
      var box = el('div', { class: 'fb fb--good', role: 'status' }, [
        el('span', { class: 'fb__tag', text: all ? 'Lab finished' : 'Round finished' }),
        all ? 'You have done every round. Come back any time. Nothing here is scored.' : 'Nice thinking. Nothing is scored; the guesses are for you.'
      ]);
      var row = el('div', { class: 'btn-row' });
      var primary;
      if (!last) {
        primary = el('button', { type: 'button', class: 'btn-lab btn-lab--gold', text: 'Next round →' });
        primary.addEventListener('click', function () { started = true; go(idx + 1, 0); });
        row.appendChild(primary);
      } else {
        primary = el('button', { type: 'button', class: 'btn-lab btn-lab--gold', text: 'Do the lab again' });
        primary.addEventListener('click', function () { started = true; go(0, 0); });
        row.appendChild(primary);
        row.appendChild(el('a', { class: 'btn-lab', href: opt('back', '/math/'), text: opt('backlabel', 'Back to Math') }));
      }
      els.coach.appendChild(box);
      els.coach.appendChild(row);
      started = true;
      primary.focus();
    }

    return {
      start: function (i) { go(i || 0, 0); },
      reset: function () { store.reset(lab); done = {}; started = true; go(0, 0); },
      go: go,
      get index() { return idx; },
      get step() { return step; }
    };
  }

  /* ---- helpers every lab uses ---- */
  function action(text, cls, fn) { // a button that stays focusable when it is not available (aria-disabled), so focus is never lost
    var b = el('button', { type: 'button', class: 'btn-lab' + (cls ? ' ' + cls : ''), text: text });
    b.addEventListener('click', function (e) { if (b.getAttribute('aria-disabled') === 'true') { e.preventDefault(); return; } fn(b); });
    return b;
  }
  function off(b, yes) { b.setAttribute('aria-disabled', yes ? 'true' : 'false'); }
  function strong(t) { return el('strong', { text: t }); }
  function head(api, title, spoken) { // the coach panel's heading, with a Listen button when the device has a voice
    api.coach.appendChild(el('h2', { text: title }));
    var lb = listenButton(spoken);
    if (lb) api.coach.appendChild(el('div', { class: 'coach__tools' }, [lb]));
  }
  /* the last step of every round: pick the sentence that says why. r.explain is [[id, sentence, reason], ...] and r.right is the id */
  function explainStep(api, r, legend, recap) {
    api.extra = legend;
    head(api, 'Say why', function () { return recap + ' ' + legend + ' ' + r.explain.map(function (e) { return e[1]; }).join(' Or: '); });
    if (recap) api.coach.appendChild(el('p', { class: 'guessline', text: recap }));
    var check;
    var group = choiceGroup({
      legend: legend,
      options: r.explain.map(function (e) { return { value: e[0], label: e[1] }; }),
      onChange: function () { off(check, false); }
    });
    api.coach.appendChild(group.node);
    var fb = feedback(api.coach);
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

  function registerOffline() {
    if (!('serviceWorker' in root.navigator)) return;
    root.addEventListener('load', function () {
      root.navigator.serviceWorker.register(opt('sw', '/math/sw.js'), { scope: opt('scope', '/math/') }).catch(function () {});
    });
  }

  root.HiveLab = {
    store: store, el: el, svg: svg, clear: clear, fmt: fmt, rng: rng, reducedMotion: reducedMotion,
    announce: announce, speak: speak, stopSpeaking: stopSpeaking, listenButton: listenButton, speakable: speakable,
    choiceGroup: choiceGroup, feedback: feedback, stepper: stepper, Flow: Flow, registerOffline: registerOffline,
    action: action, off: off, strong: strong, head: head, explainStep: explainStep,
    canSpeak: canSpeak
  };
})(window);
