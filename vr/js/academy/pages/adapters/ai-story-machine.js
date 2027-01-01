// "Story machine" (ai/story-machine on the Academy site) as a floating panel. The machine, its rounds and its words are the page's own engine
// (vendor/ai-story-machine/engine.js): it reads a short text, counts which word comes after which, and writes one picked word at a time.
// This follows ai/story-machine/app.js, with one difference: there is no keyboard in the panel, so in "your own words" the machine reads the
// sample (or one of the lab's own stories) instead of text you type. Nothing is saved or sent anywhere.

import '../vendor/ai-story-machine/engine.js';
import { COLORS, FONT, roundRect } from '../../ui.js';
import { createLabShell } from '../labshell.js';
import { STORES } from '../progress.js';
import { freshSeed, makeRng } from '../rng.js';

const E = globalThis.HiveStory;
const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || `${one}s`)}`;
const pct = (n) => `${Math.round(n * 100)}%`;
const optionLabel = (r, v) => (r.options.find((o) => o[0] === v) ?? [])[1] ?? v;
const linesOf = (id) => (E.CORPORA[id].match(/[^.]+\./g) || []).map((s) => s.trim());
const distinct = (list) => new Set(list).size;
const boldWord = (v) => (v <= 10 ? 'Careful' : v >= 70 ? 'Bold' : 'in the middle');
const MARK = 'rgba(232,185,100,0.38)';

// ---- drawing: the stories a machine read, the table of what came next, and what it wrote ------------------------------------------------

/** A box of short lines in columns. The word `focus` is bold and the word after it is marked (as on the page). */
function storiesBox(host, title, list, box, { cols = 1, size = 20, lh = 25, focus = null } = {}) {
  const { ctx, ui } = host;
  ctx.save();
  roundRect(ctx, box.x, box.y, box.w, box.h, 18);
  ctx.fillStyle = 'rgba(21,23,28,0.55)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(201,168,106,0.35)';
  ctx.stroke();
  ctx.restore();
  ui.text(title, box.x + 20, box.y + 34, { font: `600 ${size + 2}px ${FONT.sans}`, color: COLORS.gold, maxWidth: box.w - 40 });
  const per = Math.ceil(list.length / cols);
  const cw = (box.w - 40) / cols;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  list.forEach((line, i) => {
    let x = box.x + 20 + Math.floor(i / per) * cw;
    const y = box.y + 68 + (i % per) * lh;
    const parts = line.split(' ');
    parts.forEach((word, k) => {
      const bare = word.replace(/[.,]$/, '');
      const isFocus = focus && bare === focus;
      const isNext = focus && k > 0 && parts[k - 1].replace(/[.,]$/, '') === focus;
      ctx.font = `${isFocus ? 700 : 400} ${size}px ${FONT.sans}`;
      const wd = ctx.measureText(word).width;
      if (isNext) { roundRect(ctx, x - 3, y - size + 2, wd + 6, size + 7, 5); ctx.fillStyle = MARK; ctx.fill(); }
      ctx.fillStyle = isFocus ? COLORS.bright : COLORS.white;
      ctx.fillText(word, x, y);
      x += wd + size * 0.3;
    });
  });
  ctx.restore();
}

/** What the machine wrote: its words, with those copied in runs of four or more marked when `model` is given. Returns the y under it. */
function written(host, w, x, y, maxW, { model = null, size = 25, lh = 32, draw = true } = {}) {
  const { ctx } = host;
  const flags = model ? E.copiedFlags(model, w.words) : null;
  ctx.save();
  ctx.font = `${size}px ${FONT.sans}`;
  ctx.textBaseline = 'alphabetic';
  const space = ctx.measureText(' ').width;
  let cx = x;
  let cy = y;
  E.pieces(w.words).forEach((p, n) => {
    const wd = ctx.measureText(p.text).width;
    if (p.space && cx + space + wd > x + maxW) { cx = x; cy += lh; } else if (p.space && n) cx += space;
    if (draw) {
      if (flags?.[p.i]) { roundRect(ctx, cx - 3, cy - size + 3, wd + 6, size + 7, 6); ctx.fillStyle = MARK; ctx.fill(); }
      ctx.fillStyle = COLORS.white;
      ctx.fillText(p.text, cx, cy);
    }
    cx += wd;
  });
  ctx.restore();
  return cy + lh;
}

/** The words that came after one word, with a bar for each one's share. */
function barsTable(host, rows, total, box) {
  const { ctx, ui } = host;
  const rh = 38;
  ui.text('NEXT WORD', box.x + 8, box.y + 22, { font: `600 19px ${FONT.sans}`, color: COLORS.muted, spacing: 2 });
  ui.text('TIMES', box.x + 214, box.y + 22, { font: `600 19px ${FONT.sans}`, color: COLORS.muted, spacing: 2, align: 'right' });
  ui.text('SHARE', box.x + 250, box.y + 22, { font: `600 19px ${FONT.sans}`, color: COLORS.muted, spacing: 2 });
  rows.slice(0, 8).forEach(([word, n], i) => {
    const y = box.y + 34 + i * rh;
    const share = n / total;
    ctx.save();
    if (i === 0) { roundRect(ctx, box.x, y, box.w, rh - 4, 8); ctx.fillStyle = 'rgba(232,185,100,0.12)'; ctx.fill(); }
    ctx.restore();
    ui.text(word, box.x + 8, y + 26, { font: `600 25px ${FONT.sans}`, color: COLORS.white, maxWidth: 190 });
    ui.text(String(n), box.x + 214, y + 26, { font: `25px ${FONT.sans}`, color: COLORS.white, align: 'right' });
    const bw = box.w - 250 - 70;
    ctx.save();
    roundRect(ctx, box.x + 250, y + 8, bw, 16, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    roundRect(ctx, box.x + 250, y + 8, Math.max(10, bw * share), 16, 8);
    ctx.fillStyle = COLORS.gold;
    ctx.fill();
    ctx.restore();
    ui.text(pct(share), box.x + box.w - 6, y + 26, { font: `22px ${FONT.sans}`, color: COLORS.muted, align: 'right' });
  });
}

export default {
  async create(host) {
    const rng = makeRng(freshSeed());
    const writeMany = (model, n, o) => Array.from({ length: n }, () => E.write(model, { order: o.order, boldness: o.boldness, start: o.start, rng, maxWords: o.maxWords || 16 }));
    return createLabShell(host, {
      lab: 'story-machine',
      store: STORES.ai,
      title: 'Story machine',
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
      if (r.id === 'read') {
        const gap = 16;
        const bw = (a.w - gap) / 2;
        storiesBox(host, 'Pirate stories', linesOf('pirate').slice(0, 8), { x: a.x, y: a.y, w: bw, h: 300 }, { size: 20, lh: 27 });
        storiesBox(host, 'Space stories', linesOf('space').slice(0, 8), { x: a.x + bw + gap, y: a.y, w: bw, h: 300 }, { size: 20, lh: 27 });
      } else if (r.id === 'true') {
        storiesBox(host, 'The true sentences the machine read', linesOf('sounds'), { x: a.x, y: a.y, w: a.w, h: 270 }, { size: 24, lh: 34 });
      } else if (r.id === 'own') {
        ui.text('The machine will read your words.', a.x, a.y + 44, { font: `600 32px ${FONT.sans}`, color: COLORS.bright, maxWidth: a.w });
        ui.para('Next, you will give it a few sentences to read. It forgets them when you leave the page.', a.x, a.y + 90, a.w, { font: `24px ${FONT.sans}`, color: COLORS.muted, lineHeight: 32, maxLines: 3 });
      } else {
        storiesBox(host, 'The stories the machine read', linesOf('cat'), { x: a.x, y: a.y, w: a.w, h: 430 }, { cols: 2, size: 23, lh: 30 });
      }
    }

    // ---- step 2: Try it ---------------------------------------------------------------------------------------------------------------

    function renderTry(r, api) {
      return ({ count: tryCount, choose: tryChoose, memory: tryMemory, read: tryRead, true: tryTrue, own: tryOwn })[r.id](r, api);
    }

    // The coach column: the instruction, the guess, a hint, and what just happened. `state` is read when it is drawn.
    function coachOf(r, api, state) {
      return (c) => api.tryCoach(c, r, {
        guess: optionLabel(r, api.scratch.guess),
        hint: state.hint,
        onHint: () => { state.hint = true; host.repaint(); },
        fb: state.fb,
        why: state.why,
      });
    }

    // Round 1: tap a word, see what came after it in the stories, and ask the machine what it would pick.
    function tryCount(r, api) {
      const { ui } = host;
      const { w } = api;
      const model = E.corpusModel('cat');
      const st = { hint: false, fb: null, why: false, word: 'cat' };
      const ask = () => {
        const rows = E.after(model, st.word);
        const top = rows[0];
        const total = rows.reduce((n, x) => n + x[1], 0);
        if (st.word === 'cat') {
          const g = api.scratch.guess;
          st.fb = { tone: 'good', title: `It picks "${top[0]}"`, text: `After "cat" it saw "${top[0]}" ${plural(top[1], 'time')} out of ${total}. ${g === top[0] ? 'Your guess was right.' : `You guessed "${g}".`} It counted. That is all it did.` };
          st.why = true;
        } else st.fb = { tone: 'info', title: `It picks "${top[0]}"`, text: `That is the word it saw most after "${st.word}". Now look at "cat".` };
        host.repaint();
      };
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          storiesBox(host, `The stories, with the words after "${st.word}" marked`, linesOf('cat'), { x: a.x, y: a.y, w: 470, h: a.h }, { size: 19, lh: 24, focus: st.word });
          const rx = a.x + 494;
          const rw = a.w - 494;
          ui.para('Pick a word. Longer bars mean the word came more often.', rx, a.y + 28, rw, { font: `600 24px ${FONT.sans}`, color: COLORS.bright, lineHeight: 30, maxLines: 2 });
          const cw = (rw - 40) / 5;
          ['the', 'cat', 'dog', 'sat', 'on'].forEach((word, i) => w.button(`t-word-${word}`, rx + i * (cw + 10), a.y + 74, cw, 58, word, () => { st.word = word; st.fb = null; st.why = false; host.repaint(); }, { active: st.word === word, size: 24 }));
          const rows = E.after(model, st.word);
          const total = rows.reduce((n, x) => n + x[1], 0);
          ui.para(`After "${st.word}", these words came next (${plural(total, 'time')} in all)`, rx, a.y + 168, rw, { font: `22px ${FONT.sans}`, color: COLORS.muted, lineHeight: 28, maxLines: 2 });
          barsTable(host, rows, total, { x: rx, y: a.y + 224, w: rw });
          w.button('t-ask', rx, a.y + a.h - 64, rw, 64, 'What would the machine pick?', ask, { active: true, size: 26 });
        },
      };
    }

    // Round 2: boldness. Careful always takes the most common word; bold takes chances.
    function tryChoose(r, api) {
      const { ui } = host;
      const { w } = api;
      const model = E.corpusModel('cat');
      const st = { hint: false, fb: null, why: false, bold: 50, careful: false, bolder: false, got: null, summary: '' };
      const write = () => {
        const got = writeMany(model, 5, { order: 1, boldness: st.bold, start: ['the', 'cat'], maxWords: 14 });
        st.got = got;
        const n = distinct(got.map((x) => x.text));
        const looped = got.some((x) => x.words.length >= 14);
        st.summary = `5 starts, ${n} different. (Boldness ${st.bold}, ${boldWord(st.bold)}.)`;
        if (st.bold <= 10) {
          st.careful = true;
          st.fb = { tone: 'info', title: 'Careful', text: `All the starts are the same. With Careful the machine has no choice to make: it always takes the most common word.${looped ? ' It can even go round in circles, because the most common word leads back to where it started.' : ''}` };
        } else if (st.bold >= 70) {
          st.bolder = true;
          st.fb = { tone: 'info', title: 'Bold', text: 'The starts are different now. Bold takes more chances on words it saw less often. Some may sound odd.' };
        } else st.fb = { tone: 'info', title: 'In the middle', text: 'Some starts match and some do not. Now try Careful (slide to 0), and Bold (slide to 100).' };
        if (st.careful && st.bolder) {
          st.fb = { tone: 'good', title: 'You saw both', text: 'Careful gave the same start again and again. Bold gave different ones. That is what boldness does.' };
          st.why = true;
        }
        host.repaint();
      };
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          ui.text('Every start begins with "the cat". Slide, then write.', a.x, a.y + 34, { font: `600 26px ${FONT.sans}`, color: COLORS.bright, maxWidth: a.w });
          ui.text('Boldness', a.x, a.y + 106, { font: `600 26px ${FONT.sans}`, color: COLORS.white });
          w.slider({ id: 't-bold', x: a.x + 190, y: a.y + 76, w: 460, value: st.bold, min: 0, max: 100, step: 5, onChange: (v) => { st.bold = v; host.repaint(); } });
          ui.text(`${st.bold} (${boldWord(st.bold)})`, a.x + a.w, a.y + 106, { font: `600 26px ${FONT.sans}`, color: COLORS.bright, align: 'right' });
          ui.para('Careful (0): always the most common word. Bold (100): sometimes a word it saw less.', a.x, a.y + 150, a.w, { font: `21px ${FONT.sans}`, color: COLORS.muted, lineHeight: 27, maxLines: 2 });
          w.button('t-write', a.x, a.y + 208, 360, 64, 'Write 5 starts', write, { active: true, size: 26 });
          if (st.got) {
            ui.text(st.summary, a.x, a.y + 318, { font: `600 24px ${FONT.sans}`, color: COLORS.cream, maxWidth: a.w });
            st.got.forEach((g, i) => {
              ui.text(`${i + 1}.`, a.x, a.y + 366 + i * 48, { font: `600 24px ${FONT.sans}`, color: COLORS.gold });
              written(host, g, a.x + 44, a.y + 366 + i * 48, a.w - 44, { size: 26 });
            });
          }
        },
      };
    }

    // Round 3: memory. How many words back the machine looks, and how much it copies.
    function tryMemory(r, api) {
      const { ui } = host;
      const { w } = api;
      const model = E.corpusModel('cat');
      const st = { hint: false, fb: null, why: false, order: 1, seen1: false, seen2: false, got: null, summary: '' };
      const write = () => {
        const got = writeMany(model, 5, { order: st.order, boldness: 50, maxWords: 20 });
        st.got = got;
        const same = got.filter((x) => E.isVerbatim(model, x.words)).length;
        const share = got.reduce((n, x) => n + E.copiedShare(model, x.words), 0) / got.length;
        st.summary = `Memory ${plural(st.order, 'word')}: ${same} of 5 sentences are in the stories word for word. ${pct(share)} of the words are copied in runs of 4 or more.`;
        if (st.order === 1) st.seen1 = true; else st.seen2 = true;
        if (st.seen1 && st.seen2) {
          st.fb = { tone: 'good', title: 'You saw both', text: 'A memory of 2 words copies far more of the stories than a memory of 1 word. Try each a few times.' };
          st.why = true;
        } else st.fb = { tone: 'info', title: 'One more', text: st.order === 1 ? 'Now give it a memory of 2 words and write again.' : 'Now give it a memory of 1 word and write again.' };
        host.repaint();
      };
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          ui.para('Write with a short memory, then with a longer one. Marked words are copied from the stories.', a.x, a.y + 28, a.w, { font: `600 24px ${FONT.sans}`, color: COLORS.bright, lineHeight: 31, maxLines: 2 });
          w.stepper({ id: 't-mem', x: a.x, y: a.y + 84, label: 'Memory, in words', value: st.order, min: 1, max: 2, w: 640, onChange: (v) => { st.order = v; host.repaint(); } });
          w.button('t-write', a.x, a.y + 168, 400, 64, 'Write 5 sentences', write, { active: true, size: 26 });
          if (st.got) {
            ui.para(st.summary, a.x, a.y + 276, a.w, { font: `600 22px ${FONT.sans}`, color: COLORS.cream, lineHeight: 29, maxLines: 2 });
            let y = a.y + 352;
            st.got.forEach((g, i) => {
              ui.text(`${i + 1}.`, a.x, y, { font: `600 24px ${FONT.sans}`, color: COLORS.gold });
              y = written(host, g, a.x + 44, y, a.w - 44, { model, size: 25, lh: 31 }) + 12;
            });
          }
        },
      };
    }

    // Round 4: two machines that read different stories, started with the same two words.
    function tryRead(r, api) {
      const { ui } = host;
      const { w } = api;
      const pirate = E.corpusModel('pirate');
      const space = E.corpusModel('space');
      const st = { hint: false, fb: null, why: false, a: null, b: null };
      const vocab = (m) => new Set(m.tokens);
      const vp = vocab(pirate);
      const vs = vocab(space);
      const write = () => {
        const a = writeMany(pirate, 3, { order: 2, boldness: 60, start: ['the', 'ship'], maxWords: 16 });
        const b = writeMany(space, 3, { order: 2, boldness: 60, start: ['the', 'ship'], maxWords: 16 });
        const only = (list, mine, other) => {
          const o = new Set();
          list.forEach((x) => x.words.forEach((t) => { if (mine.has(t) && !other.has(t) && /^[a-z]/.test(t)) o.add(t); }));
          return [...o].slice(0, 4);
        };
        const po = only(a, vp, vs);
        const so = only(b, vs, vp);
        st.a = a;
        st.b = b;
        st.fb = { tone: 'good', title: 'Same start, different words', text: `The pirate machine wrote words only it knows, like ${po.join(', ') || '(none this time)'}. The space machine wrote words like ${so.join(', ') || '(none this time)'}. Neither one is wrong. They read different stories.` };
        st.why = true;
        host.repaint();
      };
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          ui.text('Both machines start with "the ship".', a.x, a.y + 34, { font: `600 26px ${FONT.sans}`, color: COLORS.bright, maxWidth: a.w });
          w.button('t-write', a.x, a.y + 58, 460, 64, 'Write 3 lines with each', write, { active: true, size: 26 });
          const gap = 16;
          const cw = (a.w - gap) / 2;
          [['Pirate machine', st.a, 0], ['Space machine', st.b, 1]].forEach(([name, got, col]) => {
            const x = a.x + col * (cw + gap);
            ui.text(name, x, a.y + 170, { font: `600 25px ${FONT.serif}`, color: COLORS.gold });
            let y = a.y + 208;
            (got ?? []).forEach((g) => { y = written(host, g, x, y, cw, { size: 23, lh: 29 }) + 8; });
          });
          const bw = cw;
          storiesBox(host, 'What the pirate machine read', linesOf('pirate').slice(0, 8), { x: a.x, y: a.y + a.h - 256, w: bw, h: 256 }, { size: 18, lh: 22 });
          storiesBox(host, 'What the space machine read', linesOf('space').slice(0, 8), { x: a.x + cw + gap, y: a.y + a.h - 256, w: bw, h: 256 }, { size: 18, lh: 22 });
        },
      };
    }

    // Round 5: the machine writes sentences that sound right. Say whether each is true.
    function tryTrue(r, api) {
      const { ui } = host;
      const { w } = api;
      const model = E.corpusModel('sounds');
      const st = { hint: false, fb: null, why: false, items: [], found: false };
      const judge = (item, said) => {
        item.judged = true;
        const right = (item.truth === 'true') === (said === 'true');
        const animal = item.words[1];
        const sound = item.words[5];
        item.result = item.truth === 'true'
          ? `True. A ${animal} says "${sound}". ${right ? 'You were right.' : 'You said not true.'}`
          : `Not true. A ${animal} says "${E.SOUNDS[animal]}", not "${sound}". ${right ? 'You were right.' : 'You said true.'}`;
        item.tone = item.truth === 'true' ? COLORS.good : COLORS.bad;
        if (item.truth === 'false' && !st.found) {
          st.found = true;
          st.fb = { tone: 'good', title: 'It wrote something that is not true', text: 'The sentence sounded fine, and the machine wrote it just as calmly as the true ones. This machine looks back only 2 words, so when it picks the sound it has forgotten the animal.' };
          st.why = true;
        }
        host.repaint();
      };
      const ask = () => {
        const g = writeMany(model, 1, { order: 2, boldness: 50, maxWords: 10 })[0];
        st.items.push({ words: g.words, text: g.text, truth: E.soundTruth(g.words), judged: false, result: '', tone: COLORS.white });
        host.repaint();
      };
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          ui.text('Ask for a sentence. Say if it is true. Then see.', a.x, a.y + 34, { font: `600 26px ${FONT.sans}`, color: COLORS.bright, maxWidth: a.w });
          w.button('t-ask', a.x, a.y + 58, 420, 64, 'Ask for a sentence', ask, { active: true, size: 26 });
          // the newest sentences first, three at a time
          const shown = st.items.map((it, i) => [it, i]).reverse().slice(0, 3);
          shown.forEach(([it, i], row) => {
            const y = a.y + 144 + row * 88;
            ui.text(it.text, a.x, y + 36, { font: `26px ${FONT.sans}`, color: COLORS.white, maxWidth: 520 });
            if (!it.judged) {
              ui.text('Is it true?', a.x + 560, y + 36, { font: `22px ${FONT.sans}`, color: COLORS.muted });
              w.button(`t-true-${i}`, a.x + 690, y, 130, 54, 'True', () => judge(it, 'true'), { size: 24 });
              w.button(`t-false-${i}`, a.x + 830, y, 169, 54, 'Not true', () => judge(it, 'false'), { size: 24 });
            } else ui.text(it.result, a.x, y + 70, { font: `600 22px ${FONT.sans}`, color: it.tone, maxWidth: a.w });
          });
          const judged = st.items.filter((x) => x.judged).length;
          const untrue = st.items.filter((x) => x.judged && x.truth === 'false').length;
          if (judged) ui.text(`You checked ${plural(judged, 'sentence')}. The machine wrote ${untrue} that ${untrue === 1 ? 'is' : 'are'} not true.`, a.x, a.y + 414, { font: `600 22px ${FONT.sans}`, color: COLORS.cream, maxWidth: a.w });
          storiesBox(host, 'The true sentences the machine read', linesOf('sounds'), { x: a.x, y: a.y + a.h - 222, w: a.w, h: 222 }, { size: 19, lh: 26 });
        },
      };
    }

    // Round 6: the machine reads other words, writes, and you keep the lines you like. (No keyboard here: it reads the sample, or a lab story.)
    function tryOwn(r, api) {
      const { ui, ctx } = host;
      const { w } = api;
      const st = { hint: false, fb: null, why: false, text: '', model: null, order: 1, bold: 50, got: null, story: [], kept: new Set() };
      const teach = () => {
        if (!E.readable(st.text)) {
          st.fb = { tone: 'try', title: 'A little more', text: `Give the machine at least ${E.MIN_OWN_WORDS} words to read. Press "Use the sample" or choose one of the stories.` };
          host.repaint();
          return;
        }
        st.model = E.train(st.text);
        st.fb = { tone: 'good', title: 'The machine has read your words', text: `It read ${plural(st.model.words, 'word')} and knows ${plural(st.model.unique, 'different word')}. It can only pick from those.` };
        host.repaint();
      };
      const write = () => {
        st.got = writeMany(st.model, 3, { order: st.order, boldness: st.bold, maxWords: 20 });
        st.kept = new Set();
        const same = st.got.filter((x) => E.isVerbatim(st.model, x.words)).length;
        st.fb = { tone: 'info', title: 'Three lines', text: `${same} of them ${same === 1 ? 'is' : 'are'} exactly in your words. Marked words are copied in runs of 4 or more. Keep the lines you like, then change them to make them yours.` };
        st.why = true;
        host.repaint();
      };
      const setText = (t) => { st.text = t; st.model = null; st.got = null; st.fb = null; host.repaint(); };
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          if (!st.model) {
            ui.text('Give the machine words to read.', a.x, a.y + 34, { font: `600 26px ${FONT.sans}`, color: COLORS.bright, maxWidth: a.w });
            ctx.save();
            roundRect(ctx, a.x, a.y + 58, a.w, 220, 16);
            ctx.fillStyle = 'rgba(21,23,28,0.55)';
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = 'rgba(201,168,106,0.4)';
            ctx.stroke();
            ctx.restore();
            ui.para(st.text || 'The words for the machine to read will show here. Choose some below.', a.x + 20, a.y + 98, a.w - 40, { font: `23px ${FONT.sans}`, color: st.text ? COLORS.white : COLORS.muted, lineHeight: 30, maxLines: 6 });
            const bw = (a.w - 3 * 12) / 4;
            [['t-sample', 'Use the sample', E.SAMPLE], ['t-cat', 'Cat stories', E.CORPORA.cat], ['t-pirate', 'Pirate stories', E.CORPORA.pirate], ['t-space', 'Space stories', E.CORPORA.space]]
              .forEach(([id, label, text], i) => w.button(id, a.x + i * (bw + 12), a.y + 296, bw, 60, label, () => setText(text), { active: st.text === text, size: 22 }));
            w.button('t-teach', a.x, a.y + 376, 420, 64, 'Teach the machine', teach, { active: true, size: 26 });
            ui.para('There is no keyboard in the panel, so choose words to read above. On a computer you can type your own on the page itself. Please never type names, addresses or other private things.', a.x, a.y + 474, a.w, { font: `21px ${FONT.sans}`, color: COLORS.muted, lineHeight: 28, maxLines: 4 });
            return;
          }
          ui.text(`It read ${plural(st.model.words, 'word')} and knows ${plural(st.model.unique, 'different word')}.`, a.x, a.y + 34, { font: `600 26px ${FONT.sans}`, color: COLORS.bright, maxWidth: a.w });
          ui.text('Boldness', a.x, a.y + 106, { font: `600 26px ${FONT.sans}`, color: COLORS.white });
          w.slider({ id: 't-bold', x: a.x + 190, y: a.y + 76, w: 460, value: st.bold, min: 0, max: 100, step: 5, onChange: (v) => { st.bold = v; host.repaint(); } });
          ui.text(`${st.bold} (${boldWord(st.bold)})`, a.x + a.w, a.y + 106, { font: `600 26px ${FONT.sans}`, color: COLORS.bright, align: 'right' });
          w.stepper({ id: 't-mem', x: a.x, y: a.y + 136, label: 'Memory, in words', value: st.order, min: 1, max: 2, w: 640, onChange: (v) => { st.order = v; host.repaint(); } });
          w.button('t-write', a.x, a.y + 222, 300, 64, 'Write 3 lines', write, { active: true, size: 26 });
          w.button('t-other', a.x + 320, a.y + 222, 380, 64, 'Choose other words', () => { st.model = null; st.got = null; host.repaint(); }, { size: 24 });
          if (st.got) {
            let y = a.y + 330;
            st.got.forEach((g, i) => {
              const bottom = written(host, g, a.x, y, a.w - 190, { model: st.model, size: 24, lh: 30 });
              w.button(`t-keep-${i}`, a.x + a.w - 170, y - 30, 170, 52, st.kept.has(i) ? 'Kept' : 'Keep', () => { if (!st.kept.has(i)) { st.kept.add(i); st.story.push(g.text); host.repaint(); } }, { disabled: st.kept.has(i), size: 22 });
              y = Math.max(bottom, y + 40) + 24; // room for the button beside the line
            });
          }
          ui.text('MY STORY', a.x, a.y + a.h - 108, { font: `600 20px ${FONT.sans}`, color: COLORS.gold, spacing: 3 });
          ui.para(st.story.length ? st.story.join(' ') : 'The lines you keep go here.', a.x, a.y + a.h - 76, a.w, { font: `23px ${FONT.sans}`, color: st.story.length ? COLORS.white : COLORS.muted, lineHeight: 29, maxLines: 3 });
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
