// "Picture from noise" (ai/noise-to-picture on the Academy site) as a floating panel. The tiny picture machine, its words and its rounds are the
// page's own engine (vendor/ai-noise-to-picture/engine.js): it starts from a screen of random coloured dots and cleans it a little at a time.
// This follows ai/noise-to-picture/app.js, with one difference: there is no keyboard in the panel, so the words for a picture are built from
// buttons (the words the machine knows, and a few it does not) instead of typed. Nothing is saved or sent anywhere.

import '../vendor/ai-noise-to-picture/engine.js';
import { COLORS, FONT, roundRect } from '../../ui.js';
import { createLabShell } from '../labshell.js';
import { STORES } from '../progress.js';
import { freshSeed, makeRng } from '../rng.js';

const E = globalThis.HiveNoise;
const W = E.W;
const H = E.H;
const STEPS = E.STEP_COUNTS;
const FINAL = 32; // the pictures you make are cleaned in this many steps unless you choose another number
const START_MAX = 9999;
const KNOWN_WORDS = ['dawn', 'day', 'sunset', 'night', 'sea', 'hills', 'desert', 'city', 'clouds'];
const OTHER_WORDS = ['ocean', 'elephant', 'purple'];
const pct = (x) => `${Math.round(x * 100)}%`;
const list = (words) => words.join(', ');
const optionLabel = (r, v) => (r.options.find((o) => o[0] === v) ?? [])[1] ?? v;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const range0 = (n) => Array.from({ length: n + 1 }, (_, i) => i);

const small = document.createElement('canvas'); // the picture as the machine makes it: 64 by 40 squares, which is then drawn larger with sharp edges
small.width = W;
small.height = H;

/** A picture (the machine's list of colours) drawn on the panel, `w` wide. `soft` blurs it, so the speckles melt together. */
function drawPicture(host, img, x, y, w, { soft = false } = {}) {
  const sc = small.getContext('2d');
  const data = sc.createImageData(W, H);
  for (let i = 0, j = 0; i < img.length; i += 3, j += 4) { data.data[j] = img[i]; data.data[j + 1] = img[i + 1]; data.data[j + 2] = img[i + 2]; data.data[j + 3] = 255; }
  sc.putImageData(data, 0, 0);
  const { ctx } = host;
  const h = (w * H) / W;
  ctx.save();
  roundRect(ctx, x, y, w, h, 10);
  ctx.clip();
  ctx.imageSmoothingEnabled = soft;
  if (soft && 'filter' in ctx) ctx.filter = `blur(${Math.max(3, Math.round(w / W))}px)`;
  ctx.drawImage(small, x, y, w, h);
  ctx.restore();
  ctx.save();
  roundRect(ctx, x, y, w, h, 10);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(201,168,106,0.6)';
  ctx.stroke();
  ctx.restore();
  return h;
}

// the finished picture for these words, this start and this many steps
function finished(o, seed, S) { return E.mix(E.scene({ time: o.time, place: o.place, clouds: !!o.clouds, seed }), E.noise(seed), S, S); }
function differing(a, b, by) {
  let n = 0;
  for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > by) n++;
  return n;
}

/** What the machine made of some words: the ones it knew, the ones it left out, and what it had to guess. Returns the y under it. */
function wordsPanel(host, res, x, y, w) {
  const { ui } = host;
  const rows = [['Words it knew', res.known.length ? list(res.known) : 'none', COLORS.good]];
  if (res.unknown.length) rows.push(['Words it did not know', `${list(res.unknown)}. It left these out.`, COLORS.bad]);
  res.notes.forEach((n) => rows.push(['Note', n, COLORS.cream]));
  if (res.assumed.length) {
    const said = res.assumed.map((k) => (k === 'time' ? `a time of day, so it chose ${res.time}` : `a place, so it chose ${res.place}`));
    rows.push(['It had to guess', `You did not give ${said.join(', and you did not give ')}.`, COLORS.cream]);
  }
  let cy = y;
  rows.forEach(([label, text, color]) => {
    ui.text(label.toUpperCase(), x, cy + 18, { font: `600 17px ${FONT.sans}`, color, spacing: 2 });
    cy = ui.para(text, x, cy + 44, w, { font: `22px ${FONT.sans}`, color: COLORS.white, lineHeight: 28, maxLines: 3 }) + 10 - 22;
  });
  return cy;
}

export default {
  async create(host) {
    const rng = makeRng(freshSeed());
    const newStart = () => 1 + Math.floor(rng() * START_MAX);
    const pick = (items) => items[Math.floor(rng() * items.length)];
    const niceScene = () => ({ time: pick(['day', 'sunset', 'dawn']), place: pick(E.PLACES), clouds: true }); // bright enough to read while it is still half noise
    const shown = new Map(); // the pictures in each round's guess step, made once per visit
    return createLabShell(host, {
      lab: 'noise-to-picture',
      store: STORES.ai,
      title: 'Picture from noise',
      kicker: 'AI lab · Ages 10 and up',
      rounds: E.ROUNDS,
      render: [renderGuess, renderTry, renderExplain],
    });

    // ---- step 1: Guess ----------------------------------------------------------------------------------------------------------------

    function renderGuess(r, api) {
      return api.guessStep(r, api, { stage: (a, w) => guessStage(r, a, w) });
    }
    function guessStage(r, a, w) {
      const { ui } = host;
      const goal = {
        noise: 'The machine starts with noise. It ends with a picture.',
        start: 'The words are the same: sunset, sea. The noise is not.',
        words: 'This machine knows only a few words.',
        steps: 'One machine takes 4 steps. The other takes 32 steps.',
        make: 'You will choose the words and the start number. Then you will pick which pictures to keep.',
      }[r.id];
      ui.para(goal, a.x, a.y + 34, a.w, { font: `600 28px ${FONT.sans}`, color: COLORS.bright, lineHeight: 36, maxLines: 2 });
      if (!shown.has(r.id)) {
        const seed = newStart();
        const s2 = (seed % START_MAX) + 1;
        shown.set(r.id, { seed, s2, scene: niceScene() });
      }
      const g = shown.get(r.id);
      const pw = 440;
      if (r.id === 'noise') {
        drawPicture(host, E.noise(g.seed), a.x, a.y + 100, pw);
        ui.para('Where it starts: only random coloured dots. This is called noise.', a.x, a.y + 100 + 275 + 30, pw, { font: `22px ${FONT.sans}`, color: COLORS.muted, lineHeight: 28, maxLines: 3 });
        drawPicture(host, finished(g.scene, g.seed, FINAL), a.x + pw + 40, a.y + 100, pw);
        ui.para('Where it ends: a finished picture.', a.x + pw + 40, a.y + 100 + 275 + 30, pw, { font: `22px ${FONT.sans}`, color: COLORS.muted, lineHeight: 28, maxLines: 3 });
      } else if (r.id === 'start') {
        drawPicture(host, E.noise(g.seed), a.x, a.y + 100, pw);
        ui.text(`Start number ${g.seed}: one pile of noise.`, a.x, a.y + 100 + 275 + 34, { font: `22px ${FONT.sans}`, color: COLORS.muted, maxWidth: pw });
        drawPicture(host, E.noise(g.s2), a.x + pw + 40, a.y + 100, pw);
        ui.text(`Start number ${g.s2}: a different pile of noise.`, a.x + pw + 40, a.y + 100 + 275 + 34, { font: `22px ${FONT.sans}`, color: COLORS.muted, maxWidth: pw });
      } else if (r.id === 'words') {
        const rows = [['Times of day', list(['dawn', 'day', 'sunset', 'night'])], ['Places', list(['sea', 'hills', 'desert', 'city'])], ['Extra', 'clouds']];
        rows.forEach(([name, words], i) => {
          ui.text(name.toUpperCase(), a.x, a.y + 120 + i * 90, { font: `600 20px ${FONT.sans}`, color: COLORS.gold, spacing: 3 });
          ui.text(words, a.x, a.y + 160 + i * 90, { font: `30px ${FONT.sans}`, color: COLORS.white, maxWidth: a.w });
        });
        ui.para('It also knows a few other words that mean the same, such as "ocean", "sunrise" and "dark".', a.x, a.y + 410, a.w, { font: `23px ${FONT.sans}`, color: COLORS.muted, lineHeight: 30, maxLines: 3 });
      } else if (r.id === 'steps') {
        drawPicture(host, E.noise(g.seed), a.x + (a.w - pw) / 2, a.y + 100, pw);
        ui.text(`Both machines start from this same noise (start number ${g.seed}).`, a.x, a.y + 100 + 275 + 34, { font: `22px ${FONT.sans}`, color: COLORS.muted, maxWidth: a.w });
      }
      void w;
    }

    // ---- step 2: Try it ---------------------------------------------------------------------------------------------------------------

    function renderTry(r, api) {
      return ({ noise: tryNoise, start: tryStart, words: tryWords, steps: trySteps, make: tryMake })[r.id](r, api);
    }
    function coachOf(r, api, st) {
      return (c) => api.tryCoach(c, r, { guess: optionLabel(r, api.scratch.guess), hint: st.hint, onHint: () => { st.hint = true; host.repaint(); }, fb: st.fb, why: st.why });
    }

    // a prompt made of buttons: its words, and the buttons that add one
    function promptBuilder(api, st, a, y) {
      const { ui } = host;
      const { w } = api;
      const text = st.words.join(' ');
      ui.text('WORDS FOR THE PICTURE', a.x, y + 16, { font: `600 18px ${FONT.sans}`, color: COLORS.muted, spacing: 3 });
      const { ctx } = host;
      ctx.save();
      roundRect(ctx, a.x, y + 26, a.w, 54, 12);
      ctx.fillStyle = 'rgba(21,23,28,0.6)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(201,168,106,0.45)';
      ctx.stroke();
      ctx.restore();
      ui.text(text || 'Choose some words below.', a.x + 18, y + 64, { font: `27px ${FONT.sans}`, color: text ? COLORS.white : COLORS.muted, maxWidth: a.w - 36 });
      const add = (word) => { if (st.words.join(' ').length + word.length + 1 <= 80) { st.words.push(word); host.repaint(); } };
      const all = [...KNOWN_WORDS, ...OTHER_WORDS];
      const bw = 124;
      all.forEach((word, i) => {
        const row = Math.floor(i / 7);
        w.button(`t-w-${word}`, a.x + (i % 7) * (bw + 10), y + 90 + row * 54, bw, 46, word, () => add(word), { size: 20 });
      });
      w.button('t-w-undo', a.x + 5 * (bw + 10), y + 90 + 54, 170, 46, 'Remove last', () => { st.words.pop(); host.repaint(); }, { disabled: !st.words.length, size: 20 });
      w.button('t-w-clear', a.x + 5 * (bw + 10) + 180, y + 90 + 54, 110, 46, 'Clear', () => { st.words = []; host.repaint(); }, { disabled: !st.words.length, size: 20 });
      return y + 90 + 2 * 54;
    }

    // Round 1: slide the step from noise to the finished picture.
    function tryNoise(r, api) {
      const { ui } = host;
      const { w } = api;
      const S = 8;
      const scene = niceScene();
      const seed = newStart();
      const opts = { time: scene.time, place: scene.place, clouds: true, seed };
      const target = E.scene(opts);
      const nz = E.noise(seed);
      const st = { hint: false, fb: null, why: false, step: 0, playing: false, acc: 0, seenMid: false, seenEnd: false, said: '', squint: false };
      const cache = new Map();
      const imgAt = (n) => { if (!cache.has(n)) cache.set(n, E.mix(target, nz, n, S)); return cache.get(n); };
      function show(n) {
        st.step = clamp(n, 0, S);
        if (st.step >= 3 && st.step <= S - 3) st.seenMid = true;
        if (st.step === S) st.seenEnd = true;
        if (st.seenMid && st.seenEnd) {
          if (st.said !== 'both') {
            st.said = 'both';
            st.fb = { tone: 'good', title: 'You saw it', text: `Halfway (step 4 of ${S}), ${pct(E.noiseShare(4, S))} of what you see is still noise, but the sky and the ground are already there. At the last step only ${pct(E.noiseShare(S, S))} is left.` };
            st.why = true;
          }
        } else if (st.seenMid && st.said !== 'mid') {
          st.said = 'mid';
          st.fb = { tone: 'info', title: 'Halfway found', text: 'The sky and the ground show first, covered in speckles. Now go to the last step.' };
        } else if (st.seenEnd && !st.seenMid && st.said !== 'end') {
          st.said = 'end';
          st.fb = { tone: 'info', title: 'The last step', text: 'That is the finished picture. Now slide back and find the picture halfway.' };
        }
        host.repaint();
      }
      const stop = () => { st.playing = false; host.animate(false); };
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          ui.text('Find the picture halfway. Then go to the last step.', a.x, a.y + 34, { font: `600 26px ${FONT.sans}`, color: COLORS.bright, maxWidth: a.w });
          const ph = drawPicture(host, imgAt(st.step), a.x, a.y + 56, 600, { soft: st.squint });
          ui.text(`Step ${st.step} of ${S}`, a.x + 630, a.y + 100, { font: `600 32px ${FONT.sans}`, color: COLORS.bright });
          ui.text(`Noise left: ${pct(E.noiseShare(st.step, S))}`, a.x + 630, a.y + 142, { font: `26px ${FONT.sans}`, color: COLORS.white });
          ui.para(E.describe(opts, st.step, S), a.x + 630, a.y + 190, a.w - 630, { font: `21px ${FONT.sans}`, color: COLORS.muted, lineHeight: 27, maxLines: 9 });
          const y = a.y + 56 + ph + 24;
          w.slider({ id: 't-step', x: a.x + 20, y, w: 560, value: st.step, min: 0, max: S, step: 1, ticks: range0(S), onChange: (v) => { stop(); show(v); } });
          let bx = a.x;
          if (!host.reducedMotion()) {
            w.button('t-play', bx, y + 78, 180, 64, st.playing ? 'Pause' : 'Play', () => {
              if (st.playing) { stop(); host.repaint(); return; }
              if (st.step >= S) show(0);
              st.playing = true;
              st.acc = 0;
              host.animate(true);
              host.repaint();
            }, { active: st.playing, size: 26 });
            bx += 200;
          }
          w.button('t-squint', bx, y + 78, 200, 64, 'Squint', () => { st.squint = !st.squint; host.repaint(); }, { active: st.squint, size: 26 });
          if (st.squint) ui.text('Squinting: the speckles blur together, and the big shapes show.', bx + 220, y + 118, { font: `21px ${FONT.sans}`, color: COLORS.muted, maxWidth: a.w - bx - 220 + a.x });
        },
        tick(dt) {
          if (!st.playing) return;
          st.acc += dt;
          if (st.acc >= 0.6) { st.acc = 0; show(st.step + 1); if (st.step >= S) stop(); }
        },
        destroy() { st.playing = false; },
      };
    }
    // Round 2: the same words with new start numbers. Each start makes a different picture; the same start makes the same one.
    function tryStart(r, api) {
      const { ui } = host;
      const { w } = api;
      const opts = { time: 'sunset', place: 'sea', clouds: true };
      const st = { hint: false, fb: null, why: false, pics: [], again: 0 };
      const MAX = 8;
      const addPic = (seed, again, img) => { st.pics.push({ seed, again: !!again, img: img || finished(opts, seed, FINAL) }); if (st.pics.length > MAX) st.pics.shift(); };
      const distinct = () => new Set(st.pics.map((p) => p.seed)).size;
      const left = () => {
        const need = [];
        if (distinct() < 3) need.push('make at least 3 different starts');
        if (st.again < 1) need.push('draw one start again');
        if (!need.length) { st.why = true; return ' You have seen both. Now look at why.'; }
        return ` Next: ${need.join(' and ')}.`;
      };
      const more = () => {
        let s = newStart();
        while (st.pics.some((p) => p.seed === s)) s = (s % START_MAX) + 1;
        const last = st.pics.filter((p) => !p.again).at(-1);
        addPic(s);
        const mine = st.pics.at(-1);
        let line = `New start ${s}: a different picture of a sunset by the sea. ${E.details({ ...opts, seed: s })}`;
        if (last) line += ` About ${Math.round((differing(last.img, mine.img, 40) / (W * H)) * 100)}% of the squares look different from start ${last.seed}.`;
        st.fb = { tone: 'info', title: 'New picture', text: line + left() };
        host.repaint();
      };
      const again = (i) => {
        const p = st.pics[i];
        const img = finished(opts, p.seed, FINAL);
        const diff = differing(p.img, img, 0);
        addPic(p.seed, true, img);
        st.again++;
        const msg = `Start ${p.seed} again: ${diff} of ${W * H} squares are different. ${diff === 0 ? 'It is exactly the same picture.' : 'It is almost the same picture.'}`;
        st.fb = { tone: 'good', title: 'Same start, same picture', text: `${msg} The words did not decide the small details. The start number did.${left()}` };
        host.repaint();
      };
      addPic(newStart());
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          ui.text('The words stay the same: sunset, sea, clouds. Only the start changes.', a.x, a.y + 34, { font: `600 26px ${FONT.sans}`, color: COLORS.bright, maxWidth: a.w });
          w.button('t-new', a.x, a.y + 56, 340, 60, 'New random start', more, { active: true, size: 25 });
          const cw = (a.w - 3 * 14) / 4;
          st.pics.forEach((p, i) => {
            const x = a.x + (i % 4) * (cw + 14);
            const y = a.y + 138 + Math.floor(i / 4) * 254;
            const ph = drawPicture(host, p.img, x, y, cw);
            ui.text(`Start ${p.seed}${p.again ? ', drawn again' : ''}`, x, y + ph + 26, { font: `600 21px ${FONT.sans}`, color: COLORS.white, maxWidth: cw });
            w.button(`t-again-${i}`, x, y + ph + 38, cw, 44, 'Draw it again', () => again(i), { size: 19 });
          });
        },
      };
    }

    // Round 3: steer it with words. Words the machine knows change the picture; others change nothing.
    function tryWords(r, api) {
      const { ui } = host;
      const { w } = api;
      const st = { hint: false, fb: null, why: false, seed: newStart(), made: 0, texts: new Set(), sawUnknown: false, words: ['a', 'purple', 'elephant', 'on', 'the', 'sea', 'at', 'sunset'], pic: null, res: null };
      const make = () => {
        const res = E.parsePrompt(st.words.join(' '));
        const o = { time: res.time, place: res.place, clouds: res.clouds, seed: st.seed };
        st.pic = { img: finished(o, st.seed, FINAL), text: E.picture(o) };
        st.res = res;
        st.made++;
        st.texts.add(st.words.join(' ').toLowerCase().replace(/\s+/g, ' ').trim());
        if (res.unknown.length) st.sawUnknown = true;
        const bits = [res.known.length ? `It knew ${list(res.known)}.` : 'It knew none of your words.'];
        if (res.unknown.length) bits.push(`It left out ${list(res.unknown)}.`);
        const line = bits.join(' ');
        if (st.texts.size >= 2 && st.sawUnknown) { st.fb = { tone: 'good', title: 'You steered it', text: `${line} Your words changed the picture, and the words it did not know changed nothing.` }; st.why = true; } else if (st.made === 1) st.fb = { tone: 'info', title: 'First picture', text: `${line} Now change the words and make another picture.` };
        else if (st.texts.size < 2) st.fb = { tone: 'info', title: 'Same words', text: `${line} These are the same words, so it is the same picture. Change the words and try again.` };
        else st.fb = { tone: 'info', title: 'Another picture', text: line + (st.sawUnknown ? '' : ' Try a word it does not know, such as "elephant".') };
        host.repaint();
      };
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          ui.text('Choose words for a picture. See which words the machine knew.', a.x, a.y + 30, { font: `600 24px ${FONT.sans}`, color: COLORS.bright, maxWidth: a.w });
          const y = promptBuilder(api, st, a, a.y + 40);
          w.button('t-make', a.x, y + 12, 330, 60, 'Make the picture', make, { active: true, size: 25 });
          const py = y + 90;
          if (st.pic) {
            drawPicture(host, st.pic.img, a.x, py, 420);
            wordsPanel(host, st.res, a.x + 450, py - 6, a.w - 450);
          } else {
            drawPicture(host, E.noise(st.seed), a.x, py, 420);
            ui.para('The machine starts here: only noise. Press "Make the picture".', a.x + 450, py + 10, a.w - 450, { font: `22px ${FONT.sans}`, color: COLORS.muted, lineHeight: 28, maxLines: 3 });
          }
          ui.text(`Start number ${st.seed}. It stays the same in this round, so only your words change the picture.`, a.x, a.y + a.h - 6, { font: `19px ${FONT.sans}`, color: COLORS.muted, maxWidth: a.w });
        },
      };
    }

    // Round 4: the same picture made in 2, 4, 8, 16 or 32 steps.
    function trySteps(r, api) {
      const { ui } = host;
      const { w } = api;
      const scene = niceScene();
      const st = { hint: false, fb: null, why: false, idx: 1, seed: newStart(), opts: scene, results: {} };
      const make = () => {
        const n = STEPS[st.idx];
        st.results[n] = finished(st.opts, st.seed, n);
        const ns = Object.keys(st.results).map(Number);
        const lo = Math.min(...ns);
        const hi = Math.max(...ns);
        if (lo <= 4 && hi >= 16) { st.fb = { tone: 'good', title: 'You saw both', text: `${lo} steps left ${pct(E.noiseShare(lo, lo))} noise. ${hi} steps left ${pct(E.noiseShare(hi, hi))}. More steps cleaned it better.` }; st.why = true; } else st.fb = { tone: 'info', title: 'Now try another', text: lo > 4 ? 'Also try 2 or 4 steps.' : 'Also try 16 or 32 steps.' };
        host.repaint();
      };
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          ui.para(`Same words and same start every time: ${list([st.opts.time, st.opts.place, 'clouds'])}, start ${st.seed}. Only the steps change.`, a.x, a.y + 30, a.w, { font: `600 24px ${FONT.sans}`, color: COLORS.bright, lineHeight: 31, maxLines: 2 });
          w.stepper({ id: 't-n', x: a.x, y: a.y + 96, label: 'Number of steps', value: st.idx, min: 0, max: STEPS.length - 1, w: 620, format: (v) => String(STEPS[v]), onChange: (v) => { st.idx = v; host.repaint(); } });
          w.button('t-make', a.x + 650, a.y + 96, a.w - 650, 64, 'Make the picture', make, { active: true, size: 25 });
          const ns = Object.keys(st.results).map(Number).sort((x, y) => x - y);
          const cw = (a.w - 4 * 14) / 5;
          ns.forEach((n, i) => {
            const x = a.x + i * (cw + 14);
            const ph = drawPicture(host, st.results[n], x, a.y + 200, cw);
            ui.text(`${n} steps`, x, a.y + 200 + ph + 32, { font: `600 24px ${FONT.sans}`, color: COLORS.white });
            ui.text(`Noise left: ${pct(E.noiseShare(n, n))}`, x, a.y + 200 + ph + 62, { font: `20px ${FONT.sans}`, color: COLORS.muted, maxWidth: cw });
          });
        },
      };
    }

    // Round 5: make your own: the words, the start number and the steps are yours, and so is which pictures to keep.
    function tryMake(r, api) {
      const { ui } = host;
      const { w } = api;
      const st = { hint: false, fb: null, why: false, seed: newStart(), idx: 3, words: ['sunset', 'hills', 'with', 'clouds'], current: null, kept: [] };
      const MAXKEPT = 6;
      const make = () => {
        const res = E.parsePrompt(st.words.join(' '));
        const S = STEPS[st.idx];
        const o = { time: res.time, place: res.place, clouds: res.clouds, seed: st.seed };
        st.current = { img: finished(o, st.seed, S), opts: o, seed: st.seed, S, words: res.known, res, text: E.picture(o) };
        const bits = [res.known.length ? `It knew ${list(res.known)}.` : 'It knew none of your words.'];
        if (res.unknown.length) bits.push(`It left out ${list(res.unknown)}.`);
        if (res.assumed.length) bits.push(`You did not give ${res.assumed.map((k) => (k === 'time' ? `a time of day, so it chose ${res.time}` : `a place, so it chose ${res.place}`)).join(', and you did not give ')}.`);
        st.fb = { tone: 'info', title: 'Picture made', text: `${bits.join(' ')} ${S} steps, start ${st.seed}. Keep it, or make another.` };
        host.repaint();
      };
      const keep = () => {
        if (!st.current) { st.fb = { tone: 'info', title: 'Make one first', text: 'Press "Make the picture", then keep it.' }; host.repaint(); return; }
        if (st.kept.length >= MAXKEPT) { st.fb = { tone: 'info', title: 'That is enough', text: `You can keep ${MAXKEPT} pictures. Remove one to keep another.` }; host.repaint(); return; }
        st.kept.push(st.current);
        st.fb = { tone: 'good', title: 'Kept', text: 'You chose this picture out of everything the machine could make. That choice is yours.' };
        st.why = true;
        host.repaint();
      };
      return {
        coach: coachOf(r, api, st),
        stage(a) {
          ui.text('You choose the words, the start number and the steps.', a.x, a.y + 28, { font: `600 24px ${FONT.sans}`, color: COLORS.bright, maxWidth: a.w });
          const y = promptBuilder(api, st, a, a.y + 38);
          w.stepper({ id: 't-seed', x: a.x, y: y + 6, label: 'Start number', value: st.seed, min: 1, max: START_MAX, w: 490, onChange: (v) => { st.seed = v; host.repaint(); } });
          w.stepper({ id: 't-n', x: a.x + 509, y: y + 6, label: 'Number of steps', value: st.idx, min: 0, max: STEPS.length - 1, w: 490, format: (v) => String(STEPS[v]), onChange: (v) => { st.idx = v; host.repaint(); } });
          const py = y + 84;
          drawPicture(host, st.current ? st.current.img : E.noise(st.seed), a.x, py, 300);
          const rx = a.x + 324;
          const rw = a.w - 324;
          w.button('t-make', rx, py, 280, 58, 'Make the picture', make, { active: true, size: 24 });
          w.button('t-newstart', rx + 292, py, rw - 292, 58, 'New random start', () => { st.seed = newStart(); host.repaint(); }, { size: 22 });
          const note = st.current ? `${st.current.text} Made in ${st.current.S} steps. Noise left: ${pct(E.noiseShare(st.current.S, st.current.S))}.` : 'The machine starts here: only noise. Press "Make the picture".';
          ui.para(note, rx, py + 90, rw, { font: `21px ${FONT.sans}`, color: COLORS.muted, lineHeight: 27, maxLines: 3 });
          const by = py + 162;
          w.button('t-keep', rx, by, 150, 58, 'Keep it', keep, { active: true, disabled: !st.current, size: 22 });
          w.button('t-how', rx + 160, by, 200, 58, 'How I made it', () => { if (st.current) { st.fb = { tone: 'info', title: 'How I made it', text: `${E.howMade(st.current.opts, st.current.seed, st.current.S, st.current.words)} Paste it next to the picture, so people know a machine helped.` }; host.repaint(); } }, { disabled: !st.current, size: 22 });
          w.button('t-unkeep', rx + 370, by, rw - 370, 58, 'Remove last kept', () => { st.kept.pop(); host.repaint(); }, { disabled: !st.kept.length, size: 20 });
          if (st.kept.length) {
            ui.text('PICTURES I KEPT', a.x, a.y + a.h - 94, { font: `600 17px ${FONT.sans}`, color: COLORS.gold, spacing: 3 });
            st.kept.forEach((k, i) => drawPicture(host, k.img, a.x + i * 144, a.y + a.h - 80, 130));
          }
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
