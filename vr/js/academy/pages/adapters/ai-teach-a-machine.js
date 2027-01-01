// "Teach a machine" (ai/teach-a-machine on the Academy site) as a floating panel. The machine, its shapes, its fair tests and its rounds are
// the page's own engine (vendor/ai-teach-a-machine/engine.js): it keeps your examples and names a new drawing after the example it looks
// most like. This follows ai/teach-a-machine/app.js: you draw on a 10 by 10 grid (point at the squares and drag), add examples, and test.
// The one difference is the names in "teach it your own": there is no keyboard in the panel, so a button steps through some names.
// Your drawings stay in the panel; nothing is saved or sent anywhere.

import '../vendor/ai-teach-a-machine/engine.js';
import { COLORS, FONT, roundRect } from '../../ui.js';
import { createLabShell } from '../labshell.js';
import { STORES } from '../progress.js';
import { freshSeed, makeRng } from '../rng.js';

const E = globalThis.HiveTeach;
const N = E.N;
const COUNTS = [1, 2, 4, 8, 16];
const NAME_CHOICES = ['Shape A', 'Shape B', 'Star', 'Arrow', 'Heart', 'Smile', 'Tree', 'House', 'Moon', 'Fish'];
const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || `${one}s`)}`;
const pct = (x) => `${Math.round(x * 100)}%`;
const optionLabel = (r, v) => (r.options.find((o) => o[0] === v) ?? [])[1] ?? v;

// ---- drawing: a drawing as a small picture, the grid you draw on, and what the machine said ---------------------------------------------

function thumb(host, cells, x, y, size) {
  const { ctx } = host;
  const c = size / N;
  ctx.save();
  roundRect(ctx, x, y, size, size, 8);
  ctx.fillStyle = 'rgba(21,23,28,0.65)';
  ctx.fill();
  ctx.fillStyle = COLORS.gold;
  for (let i = 0; i < cells.length; i++) if (cells[i]) ctx.fillRect(x + (i % N) * c + 0.6, y + Math.floor(i / N) * c + 0.6, c - 1.2, c - 1.2);
  ctx.restore();
}

function figure(host, cells, caption, x, y, size, width = size + 40) {
  thumb(host, cells, x, y, size);
  host.ui.para(caption, x, y + size + 22, width, { font: `18px ${FONT.sans}`, color: COLORS.muted, lineHeight: 22, maxLines: 2 });
}

/** The grid you draw on. Pressing a square flips it, and dragging paints the squares you pass over the way the first one went. */
function drawingGrid(host, st, box, onChange) {
  const { ctx, ui } = host;
  const cell = box.w / N;
  ctx.save();
  roundRect(ctx, box.x - 10, box.y - 10, box.w + 20, box.h + 20, 20);
  ctx.fillStyle = 'rgba(21,23,28,0.6)';
  ctx.fill();
  for (let i = 0; i < N * N; i++) {
    ctx.fillStyle = st.cells[i] ? COLORS.gold : 'rgba(255,255,255,0.07)';
    roundRect(ctx, box.x + (i % N) * cell + 2, box.y + Math.floor(i / N) * cell + 2, cell - 4, cell - 4, 6);
    ctx.fill();
  }
  ctx.restore();
  const cellAt = (px, py) => {
    const cx = Math.floor((px - box.x) / cell);
    const cy = Math.floor((py - box.y) / cell);
    return cx >= 0 && cx < N && cy >= 0 && cy < N ? cy * N + cx : -1;
  };
  let mode = 1;
  const set = (i) => { if (st.cells[i] !== mode) { st.cells[i] = mode; onChange?.(); host.repaint(); } };
  ui.region('t-grid', box.x, box.y, box.w, box.h, null, {
    onDrag: (e) => {
      const i = cellAt(e.px, e.py);
      if (i < 0) return;
      if (e.phase === 'start') mode = st.cells[i] ? 0 : 1;
      set(i);
    },
  });
}

function resultsTable(host, box, head1, rows) {
  const { ctx, ui } = host;
  ui.text(head1.toUpperCase(), box.x + 8, box.y + 22, { font: `600 18px ${FONT.sans}`, color: COLORS.muted, spacing: 2 });
  ui.text('NAMED RIGHT', box.x + 360, box.y + 22, { font: `600 18px ${FONT.sans}`, color: COLORS.muted, spacing: 2 });
  ui.text('SHARE', box.x + 560, box.y + 22, { font: `600 18px ${FONT.sans}`, color: COLORS.muted, spacing: 2 });
  rows.forEach((rw, i) => {
    const y = box.y + 34 + i * 38;
    ui.text(rw.name, box.x + 8, y + 27, { font: `600 24px ${FONT.sans}`, color: COLORS.white, maxWidth: 340 });
    ui.text(`${rw.right} of ${rw.total}`, box.x + 360, y + 27, { font: `24px ${FONT.sans}`, color: COLORS.white });
    const bw = box.w - 560 - 80;
    ctx.save();
    roundRect(ctx, box.x + 560, y + 9, bw, 16, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    roundRect(ctx, box.x + 560, y + 9, Math.max(10, bw * rw.share), 16, 8);
    ctx.fillStyle = COLORS.gold;
    ctx.fill();
    ctx.restore();
    ui.text(pct(rw.share), box.x + box.w - 6, y + 27, { font: `22px ${FONT.sans}`, color: COLORS.muted, align: 'right' });
  });
  return rows.length * 38 + 40;
}

/** After a trial: what one of the machines saw, and some of the drawings it got wrong. Returns the y under them. */
function trialPictures(host, a, y, last, per) {
  const { ui } = host;
  ui.text('What one of the machines saw', a.x, y + 24, { font: `600 22px ${FONT.serif}`, color: COLORS.gold });
  let x = a.x;
  E.KINDS.forEach((k) => {
    last.sample.filter((e) => e.label === k).slice(0, 4).forEach((e) => { thumb(host, e.cells, x, y + 36, 52); x += 60; });
    x += 14;
  });
  if (per > 4) ui.para(`It saw ${per} of each shape. Four of each are shown.`, a.x + 760, y + 52, a.w - 760, { font: `18px ${FONT.sans}`, color: COLORS.muted, lineHeight: 22, maxLines: 3 });
  const my = y + 112;
  ui.text('Some mistakes', a.x, my + 24, { font: `600 22px ${FONT.serif}`, color: COLORS.gold });
  if (!last.mistakes.length) { ui.text('No mistakes this time.', a.x + 200, my + 24, { font: `22px ${FONT.sans}`, color: COLORS.muted }); return my + 40; }
  last.mistakes.slice(0, 6).forEach((m, i) => figure(host, m.cells, `Was ${E.NAMES[m.truth]}, said ${E.NAMES[m.said]}`, a.x + i * 166, my + 36, 64, 150));
  return my + 36 + 64 + 52;
}

export default {
  async create(host) {
    const rng = makeRng(freshSeed());
    const shown = new Map(); // the drawings shown in each round's guess step, made once per visit
    return createLabShell(host, {
      lab: 'teach-a-machine',
      store: STORES.ai,
      title: 'Teach a machine',
      kicker: 'AI lab · Ages 10 and up',
      rounds: E.ROUNDS,
      render: [renderGuess, renderTry, renderExplain],
    });

    // ---- step 1: Guess ----------------------------------------------------------------------------------------------------------------

    function renderGuess(r, api) {
      return api.guessStep(r, api, { stage: (a) => guessStage(r, a) });
    }
    function guessStage(r, a) {
      const { ui } = host;
      const goal = {
        examples: 'The machine will learn ring and plus.',
        more: 'Shapes can look different each time.',
        missing: 'Big shapes to learn from. Small shapes to name.',
        unsure: 'It knows these three. It has never seen these.',
        own: 'You will name the shapes and draw the examples.',
      }[r.id];
      ui.text(goal, a.x, a.y + 36, { font: `600 28px ${FONT.sans}`, color: COLORS.bright, maxWidth: a.w });
      // a few drawings to look at, made fresh each time (as on the page)
      const figs = {
        examples: [['ring', 'big', 'Ring'], ['plus', 'big', 'Plus']],
        more: [['ring', 'any', 'Ring'], ['ring', 'any', 'Ring'], ['plus', 'any', 'Plus'], ['plus', 'any', 'Plus'], ['square', 'any', 'Square'], ['square', 'any', 'Square']],
        missing: [['ring', 'big', 'Big ring'], ['ring', 'small', 'Small ring']],
        unsure: [['ring', 'big', 'Ring'], ['plus', 'big', 'Plus'], ['square', 'big', 'Square'], ['zigzag', null, 'Zigzag']],
        own: [],
      }[r.id];
      if (!shown.has(r.id)) shown.set(r.id, figs.map(([k, size, cap]) => [k === 'zigzag' ? E.UNKNOWN.zigzag.make() : E.synth(k, size, rng, r.id === 'more' ? 3 : 1), cap]));
      const size = r.id === 'more' ? 150 : 190;
      shown.get(r.id).forEach(([cells, cap], i) => figure(host, cells, cap, a.x + 6 + (i % 4) * (size + 44), a.y + 80 + Math.floor(i / 4) * (size + 70), size, size));
    }

    // ---- step 2: Try it ---------------------------------------------------------------------------------------------------------------

    function renderTry(r, api) {
      if (r.id === 'examples') return tryTeach(r, api, false);
      if (r.id === 'more') return tryMore(r, api);
      if (r.id === 'missing') return tryMissing(r, api);
      if (r.id === 'unsure') return tryUnsure(r, api);
      return tryTeach(r, api, true);
    }
    // the coach column of "Try it": the lab shell's, with this lab's guess and what just happened (read when it is drawn)
    function coachOf(r, api, st) {
      return (c) => api.tryCoach(c, r, { guess: optionLabel(r, api.scratch.guess), hint: st.hint, onHint: () => { st.hint = true; host.repaint(); }, fb: st.fb, why: st.why });
    }

    // Rounds 1 and 5: draw examples of two shapes, then draw a new one and ask the machine.
    function tryTeach(r, api, custom) {
      const { ui } = host;
      const { w } = api;
      const kinds = { a: 'ring', b: 'plus' };
      const st = { hint: false, fb: null, why: false, cells: E.blank(), examples: [], tested: false, answer: null, names: custom ? { a: 'Shape A', b: 'Shape B' } : { a: 'Ring', b: 'Plus' } };
      const nameOf = (l) => st.names[l] || E.NAMES[l] || l;
      const counts = () => ({ a: st.examples.filter((e) => e.label === 'a').length, b: st.examples.filter((e) => e.label === 'b').length });
      const checkGoal = () => { const c = counts(); if (st.tested && c.a >= 2 && c.b >= 2) st.why = true; };
      const add = (id, cells) => { st.examples.push({ label: id, cells: cells.slice() }); st.fb = null; checkGoal(); host.repaint(); };
      const addDrawing = (id) => {
        if (!E.count(st.cells)) { st.fb = { tone: 'info', title: 'Draw first', text: 'The grid is empty. Draw a shape first, then add it.' }; host.repaint(); return; }
        add(id, st.cells);
        st.cells = E.blank();
      };
      const removeLast = (id) => {
        for (let i = st.examples.length - 1; i >= 0; i--) if (st.examples[i].label === id) { st.examples.splice(i, 1); break; }
        st.fb = null;
        host.repaint();
      };
      const rename = (id) => {
        const other = st.names[id === 'a' ? 'b' : 'a'];
        let i = NAME_CHOICES.indexOf(st.names[id]);
        do { i = (i + 1) % NAME_CHOICES.length; } while (NAME_CHOICES[i] === other);
        st.names[id] = NAME_CHOICES[i];
        host.repaint();
      };
      const ask = () => {
        if (!E.count(st.cells)) { st.fb = { tone: 'info', title: 'Draw first', text: 'The grid is empty. Draw a new shape, then ask the machine.' }; host.repaint(); return; }
        const c = counts();
        if (c.a < 1 || c.b < 1) { st.fb = { tone: 'info', title: 'Teach it first', text: 'Add at least one example of each shape before you ask.' }; host.repaint(); return; }
        const drawing = st.cells.slice();
        st.answer = { drawing, res: E.classify(st.examples, drawing) };
        st.tested = true;
        if (c.a >= 2 && c.b >= 2) { st.fb = { tone: 'good', title: 'It answered', text: 'It compared your drawing with every example and took the name of the closest one. Now look at why.' }; st.why = true; } else st.fb = { tone: 'info', title: 'Teach it more', text: 'Add at least 2 examples of each shape, then ask again.' };
        host.repaint();
      };
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          ui.text('Your drawing', a.x + 8, a.y + 34, { font: `600 26px ${FONT.serif}`, color: COLORS.gold });
          drawingGrid(host, st, { x: a.x + 14, y: a.y + 56, w: 380, h: 380 }, () => { st.fb = null; });
          ui.text('Point at the squares and drag to draw.', a.x + 8, a.y + 474, { font: `21px ${FONT.sans}`, color: COLORS.muted, maxWidth: 404 });
          w.button('t-ask', a.x, a.y + 490, 404, 64, 'What does the machine say?', ask, { active: true, size: 24 });
          w.button('t-clear', a.x, a.y + 564, 404, 56, 'Clear the drawing', () => { st.cells = E.blank(); host.repaint(); }, { size: 22 });
          const rx = a.x + 424;
          const rw = a.w - 424;
          const c = counts();
          ['a', 'b'].forEach((id, k) => {
            const by = a.y + k * 216;
            quietPanel(host, rx, by, rw, 206);
            ui.text(st.names[id], rx + 20, by + 38, { font: `600 28px ${FONT.sans}`, color: COLORS.bright, maxWidth: custom ? rw - 230 : rw - 40 });
            if (custom) w.button(`t-name-${id}`, rx + rw - 206, by + 8, 190, 44, 'Change name', () => rename(id), { size: 20 });
            ui.text(`${plural(c[id], 'example')}${c[id] < 2 ? ' (add at least 2)' : ''}`, rx + 20, by + 68, { font: `21px ${FONT.sans}`, color: COLORS.muted });
            st.examples.filter((e) => e.label === id).slice(-9).forEach((e, i) => thumb(host, e.cells, rx + 20 + i * 58, by + 82, 52));
            const bw = custom ? [290, 0, 200] : [184, 176, 164];
            w.button(`t-add-${id}`, rx + 14, by + 142, bw[0], 52, 'Add drawing', () => addDrawing(id), { active: true, size: 20 });
            if (!custom) w.button(`t-sample-${id}`, rx + 22 + bw[0], by + 142, bw[1], 52, 'Add sample', () => add(id, E.synth(kinds[id], 'any', rng, 2)), { size: 20 });
            w.button(`t-remove-${id}`, rx + rw - 14 - bw[2], by + 142, bw[2], 52, 'Remove last', () => removeLast(id), { disabled: c[id] === 0, size: 20 });
          });
          const ay = a.y + 440;
          if (st.answer) {
            const { drawing, res } = st.answer;
            let line;
            if (!res.sure) line = 'Nothing alike. The machine cannot find anything in its examples that looks like this drawing.';
            else line = `The machine says: ${nameOf(res.label)}. Best match: ${pct(res.score)}.`;
            ui.text(line, rx, ay + 26, { font: `600 24px ${FONT.sans}`, color: COLORS.cream, maxWidth: rw });
            figure(host, drawing, 'Your drawing', rx, ay + 44, 84, 128);
            res.matches.forEach((m, k) => {
              const ex = st.examples[m.i];
              const ord = st.examples.slice(0, m.i + 1).filter((e) => e.label === ex.label).length;
              figure(host, ex.cells, `${k === 0 ? 'Closest' : 'Next'}: ${nameOf(ex.label)} example ${ord}: ${pct(m.score)}`, rx + (k + 1) * 140, ay + 44, 84, 128);
            });
          } else ui.para('Draw a new shape on the grid, then ask the machine.', rx, ay + 30, rw, { font: `23px ${FONT.sans}`, color: COLORS.muted, lineHeight: 30, maxLines: 2 });
        },
      };
    }

    // Round 2: how many examples each machine learned from, and how it did on new drawings.
    function tryMore(r, api) {
      const { ui } = host;
      const { w } = api;
      const st = { hint: false, fb: null, why: false, idx: 0, results: {}, last: null };
      const test = () => {
        const n = COUNTS[st.idx];
        const t = E.trial({ per: n, train: 'any', test: 'any', machines: 10, tests: 10, rng });
        st.results[n] = { right: t.right, total: t.total, share: t.share };
        st.last = { per: n, sample: t.sample, mistakes: t.mistakes };
        const ns = Object.keys(st.results).map(Number);
        const lo = Math.min(...ns);
        const hi = Math.max(...ns);
        if (lo <= 2 && hi >= 8) {
          st.fb = { tone: 'good', title: 'You saw both', text: `With ${plural(lo, 'example')} of each shape the machines named ${pct(st.results[lo].share)} of the new drawings. With ${plural(hi, 'example')} they named ${pct(st.results[hi].share)}. More examples helped.` };
          st.why = true;
        } else st.fb = { tone: 'info', title: 'Now try another', text: lo > 2 ? 'Try 1 or 2 examples too.' : 'Try 8 or 16 examples too.' };
        host.repaint();
      };
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          ui.text('Each result is the average of 10 machines. Each machine is shown 30 new drawings.', a.x, a.y + 32, { font: `600 24px ${FONT.sans}`, color: COLORS.bright, maxWidth: a.w });
          w.stepper({ id: 't-n', x: a.x, y: a.y + 56, label: 'Examples of each shape', value: st.idx, min: 0, max: COUNTS.length - 1, w: 620, format: (v) => String(COUNTS[v]), onChange: (v) => { st.idx = v; host.repaint(); } });
          w.button('t-test', a.x + 650, a.y + 56, a.w - 650, 64, 'Test the machines', test, { active: true, size: 25 });
          const rows = Object.keys(st.results).map(Number).sort((x, y) => x - y).map((n) => ({ name: plural(n, 'example'), ...st.results[n] }));
          let y = a.y + 146;
          if (rows.length) y += resultsTable(host, { x: a.x, y, w: a.w }, 'Examples of each shape', rows) + 6;
          if (st.last) trialPictures(host, a, y, st.last, st.last.per);
        },
      };
    }

    // Round 3: machines that only saw big shapes, named small ones.
    function tryMissing(r, api) {
      const { ui } = host;
      const { w } = api;
      const TRAIN = { big: 'Big shapes only', bigsmall: 'Big and small shapes' };
      const st = { hint: false, fb: null, why: false, train: 'big', results: {}, last: null };
      const test = () => {
        const t = E.trial({ per: 6, train: st.train, test: 'small', machines: 10, tests: 10, rng });
        st.results[st.train] = { right: t.right, total: t.total, share: t.share };
        st.last = { sample: t.sample, mistakes: t.mistakes };
        if (st.results.big && st.results.bigsmall) {
          st.fb = { tone: 'good', title: 'You saw both', text: `Machines that saw big shapes only named ${pct(st.results.big.share)} of the small drawings. Machines that saw some small ones too named ${pct(st.results.bigsmall.share)}. Both had 6 examples of each shape.` };
          st.why = true;
        } else st.fb = { tone: 'info', title: 'Now try the other', text: st.train === 'big' ? 'Now choose "Big and small shapes" and test again.' : 'Now choose "Big shapes only" and test again.' };
        host.repaint();
      };
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          ui.text('Every machine has 6 examples of each shape. Then it names small shapes.', a.x, a.y + 32, { font: `600 24px ${FONT.sans}`, color: COLORS.bright, maxWidth: a.w });
          Object.entries(TRAIN).forEach(([k, label], i) => w.button(`t-train-${k}`, a.x + i * 312, a.y + 56, 300, 64, label, () => { st.train = k; host.repaint(); }, { active: st.train === k, size: 22 }));
          w.button('t-test', a.x + 636, a.y + 56, a.w - 636, 64, 'Test on small shapes', test, { active: true, size: 24 });
          const rows = Object.keys(TRAIN).filter((k) => st.results[k]).map((k) => ({ name: TRAIN[k], ...st.results[k] }));
          let y = a.y + 146;
          if (rows.length) y += resultsTable(host, { x: a.x, y, w: a.w }, 'The machines learned from', rows) + 6;
          if (st.last) trialPictures(host, a, y, st.last, 6);
        },
      };
    }

    // Round 4: a machine that always answers, and a not-sure level that makes it say so when it should.
    function tryUnsure(r, api) {
      const { ui } = host;
      const { w } = api;
      const st = { hint: false, fb: null, why: false, machine: E.readyMachine(rng), level: 0, tests: [] };
      const judge = (t) => E.classify(st.machine, t.cells, st.level / 100);
      const status = () => {
        const odd = Object.keys(E.UNKNOWN).filter((k) => st.tests.some((t) => t.id === k));
        const known = st.tests.filter((t) => t.kind === 'known');
        const needOdd = Object.keys(E.UNKNOWN);
        if (!needOdd.every((k) => odd.includes(k)) || !known.length) {
          const missing = needOdd.filter((k) => !odd.includes(k)).map((k) => E.UNKNOWN[k].name.toLowerCase());
          st.fb = { tone: 'info', title: 'Keep testing', text: `${missing.length ? `Still to test: ${missing.join(', ')}. ` : ''}${known.length ? '' : 'Test a ring, a plus or a square too.'}` };
          st.why = false;
          return;
        }
        const oddNamed = st.tests.filter((t) => t.kind === 'odd' && judge(t).sure);
        const knownRefused = known.filter((t) => !judge(t).sure);
        if (!oddNamed.length && !knownRefused.length) {
          st.fb = { tone: 'good', title: 'Just right', text: 'The zigzag, the triangle and the cross are "not sure", and the shapes it knows are still named. A machine that always sounds sure is easy to trust too much, so people can build in a level like this.' };
          st.why = true;
        } else {
          st.why = false;
          const bits = [];
          if (oddNamed.length) bits.push(`It still names ${oddNamed.map((t) => t.name.toLowerCase()).join(', ')}. Raise the level.`);
          if (knownRefused.length) bits.push(`It now refuses ${knownRefused.map((t) => t.name.toLowerCase()).join(', ')}, which it knows. Lower the level.`);
          st.fb = { tone: 'try', title: 'Not yet', text: bits.join(' ') };
        }
      };
      const addTest = (t) => { st.tests.push(t); status(); host.repaint(); };
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          ui.text('This machine has learned from 12 examples. Test shapes it knows and shapes it does not.', a.x, a.y + 32, { font: `600 24px ${FONT.sans}`, color: COLORS.bright, maxWidth: a.w });
          ui.text('Not-sure level', a.x, a.y + 102, { font: `600 26px ${FONT.sans}`, color: COLORS.white });
          w.slider({ id: 't-level', x: a.x + 230, y: a.y + 72, w: 400, value: st.level, min: 0, max: 100, step: 1, onChange: (v) => { st.level = v; if (st.tests.length) status(); host.repaint(); } });
          ui.text(`${st.level}%${st.level === 0 ? ' (it always answers)' : ''}`, a.x + a.w, a.y + 102, { font: `600 24px ${FONT.sans}`, color: COLORS.bright, align: 'right' });
          ui.text('The machine says "not sure" when its best match is lower than this level.', a.x, a.y + 144, { font: `21px ${FONT.sans}`, color: COLORS.muted, maxWidth: a.w });
          ui.text('Shapes it knows', a.x, a.y + 190, { font: `600 22px ${FONT.serif}`, color: COLORS.gold });
          E.KINDS.forEach((k, i) => w.button(`t-known-${k}`, a.x + i * 334, a.y + 202, 322, 56, `Test a ${k}`, () => addTest({ id: `known-${k}`, name: `${E.NAMES[k]} (sample)`, cells: E.knownSample(st.machine, k, rng), kind: 'known' }), { size: 22 }));
          ui.text('Shapes it has never seen', a.x, a.y + 292, { font: `600 22px ${FONT.serif}`, color: COLORS.gold });
          Object.keys(E.UNKNOWN).forEach((k, i) => w.button(`t-odd-${k}`, a.x + i * 334, a.y + 304, 322, 56, `Test a ${E.UNKNOWN[k].name.toLowerCase()}`, () => addTest({ id: k, name: E.UNKNOWN[k].name, cells: E.UNKNOWN[k].make(), kind: 'odd' }), { size: 22 }));
          ui.text('Your tests, newest first', a.x, a.y + 398, { font: `600 22px ${FONT.serif}`, color: COLORS.gold });
          st.tests.slice(-4).reverse().forEach((t, i) => {
            const res = judge(t);
            const y = a.y + 412 + i * 60;
            thumb(host, t.cells, a.x, y, 52);
            ui.text(`${t.name}: ${res.sure ? `Says ${E.NAMES[res.label]} (match ${pct(res.score)})` : `Not sure (match ${pct(res.score)})`}`, a.x + 70, y + 35, { font: `600 24px ${FONT.sans}`, color: res.sure ? COLORS.white : COLORS.cream, maxWidth: a.w - 70 });
          });
        },
      };
    }

    // ---- step 3: Say why --------------------------------------------------------------------------------------------------------------

    function renderExplain(r, api) {
      const g = api.scratch.guess;
      const recap = g == null ? '' : (g === r.answer ? `Your guess was right: ${optionLabel(r, g)}.` : `You guessed: ${optionLabel(r, g)}. What happened: ${optionLabel(r, r.answer)}.`);
      return api.explainStep(r, api, { legend: E.EXPLAIN_LEGEND, recap });
    }
  },
};

// a quiet panel behind a group of controls
function quietPanel(host, x, y, w, h) {
  const { ctx } = host;
  ctx.save();
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = 'rgba(21,23,28,0.45)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(201,168,106,0.35)';
  ctx.stroke();
  ctx.restore();
}
