// The Math concept labs (math/fractions, integers, geometry, probability, trigonometry, growth, expressions and linear on the Academy site) as
// floating panels. All eight are one page script on the site (math/new-labs/app.js) over one engine, so they are one panel here: the rounds,
// the models and every word come from the page's own engine (vendor/math-concepts/engine.js), the pictures from math-concepts-picture.js.
// A round: guess from the starting model, set the controls to the numbers it asks for and check, then say which sentence fits the model.

import '../vendor/math-concepts/engine.js';
import { COLORS, FONT, roundRect } from '../../ui.js';
import { createLabShell } from '../labshell.js';
import { STORES } from '../progress.js';
import { FRAME, drawModel, minus } from './math-concepts-picture.js';

const M = globalThis.HiveMath;
const SEED = 17; // the page's first sample, and the step to the next one
const NEXT_SEED = 7919;
const startOf = (r) => r.controls.map((c) => c.start);
const targetOf = (r) => r.controls.map((c) => c.target);
const taskOf = (r) => `Set ${r.controls.map((c) => `${c.label.toLowerCase()} to ${minus(c.target)}`).join(' and ')}.`;

/** The panel of one of the labs: 'fractions', 'integers', ... (its name in the engine and in its address). */
export const forLab = (lab) => ({
  async create(host) {
    const L = M.labs[lab];
    const { ui, ctx } = host;
    let set = null; // where the controls of this round stand
    const shell = createLabShell(host, {
      lab,
      store: STORES.math,
      title: L.title,
      kicker: `Math lab · ${L.branch} · ${L.grade}`,
      // the engine's rounds in the shell's words
      rounds: L.rounds.map((r) => ({ ...r, options: r.answers.map((text, i) => [String(i), text]), answer: String(r.correct), tryText: `${r.question}\n${taskOf(r)}`, hint: M.tips[r.id] })),
      render: [
        (r, api) => api.guessStep(r, api, { stage: (a, w) => model(a, w, r, startOf(r), SEED, 'Starting model') }),
        tryIt,
        (r, api) => api.explainStep(r, api, { legend: 'Which explanation fits the model?', stage: (a, w) => model(a, w, r, targetOf(r), api.scratch.seed ?? SEED, 'Your result') }),
      ],
    });
    return Object.defineProperty(shell, 'values', { get: () => set }); // for tests

    // The model as a picture, its numbers beside it and what it says in a sentence under it. Returns the y below.
    function model(a, w, r, values, seed, caption) {
      const m = M.evaluate(r.mode, values, seed);
      const pw = 760;
      const ph = Math.round(pw * FRAME.h / FRAME.w);
      ctx.save();
      roundRect(ctx, a.x, a.y, pw, ph, 20);
      ctx.clip();
      ctx.translate(a.x, a.y);
      ctx.scale(pw / FRAME.w, pw / FRAME.w);
      drawModel(ctx, m, { mode: r.mode, font: FONT.sans, fmt: M.fmt, caption });
      ctx.restore();
      ctx.save();
      roundRect(ctx, a.x, a.y, pw, ph, 20);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(232,185,100,0.5)';
      ctx.stroke();
      ctx.restore();

      const x = a.x + pw + 16;
      const tw = a.w - pw - 16;
      const gap = 10;
      const th = Math.min(100, (ph - gap * (m.stats.length - 1)) / m.stats.length);
      m.stats.forEach(([name, value], i) => {
        const y = a.y + i * (th + gap);
        ctx.save();
        roundRect(ctx, x, y, tw, th, 14);
        ctx.fillStyle = 'rgba(20,21,26,0.55)';
        ctx.fill();
        ctx.restore();
        ui.text(name, x + 16, y + 31, { font: `21px ${FONT.sans}`, color: COLORS.muted, maxWidth: tw - 28 });
        const said = minus(value);
        const size = [32, 28, 25, 22].find((s) => { ctx.save(); ctx.font = `600 ${s}px ${FONT.sans}`; const fits = ctx.measureText(said).width <= tw - 28; ctx.restore(); return fits; }) ?? 20;
        ui.text(said, x + 16, y + th - 19, { font: `600 ${size}px ${FONT.sans}`, color: COLORS.bright, maxWidth: tw - 28 });
      });
      return w.para(minus(m.summary), a.x, a.y + ph + 10, a.w, { size: 23, color: COLORS.cream, maxLines: 2 });
    }

    function tryIt(r, api) {
      const { w } = api;
      const values = startOf(r);
      set = values;
      let seed = api.scratch.seed ?? SEED;
      let hint = false;
      let fb = null;
      let why = false;
      const changed = () => { fb = null; why = false; api.repaint(); };
      const check = () => {
        const missing = r.controls.find((c, i) => c.target !== values[i]);
        if (missing) { fb = { tone: 'info', title: 'Try this', text: `Set ${missing.label.toLowerCase()} to ${minus(missing.target)}. Then check again.` }; why = false; } else {
          const matched = Number(api.scratch.guess) === r.correct;
          fb = { tone: matched ? 'good' : 'info', title: matched ? 'Your guess matches' : 'Here is what happens', text: `${r.answers[r.correct]}. ${minus(M.evaluate(r.mode, values, seed).summary)}` };
          why = true;
        }
        api.sound.select?.();
        api.repaint();
      };
      return {
        coach(c) {
          const buttons = [['t-check', 'Check model', check, { active: true }]];
          if (r.mode === 'sample') buttons.push(['t-again', 'Repeat the sample', () => { seed = (seed + NEXT_SEED) >>> 0; api.scratch.seed = seed; api.sound.select?.(); changed(); }]);
          api.tryCoach(c, r, { guess: r.answers[Number(api.scratch.guess)] ?? '', hint, onHint: () => { hint = !hint; api.repaint(); }, buttons, fb, why });
        },
        stage(a) {
          model(a, w, r, values, seed, 'Your model');
          const n = r.controls.length;
          const cw = a.w / n;
          const y = a.y + a.h - 98;
          r.controls.forEach((ctl, i) => {
            const x = a.x + i * cw;
            ui.text(ctl.label, x + cw / 2, y + 20, { font: `600 22px ${FONT.sans}`, color: values[i] === ctl.target ? COLORS.good : COLORS.white, align: 'center', maxWidth: cw - 12 });
            w.stepper({ id: `t-c${i}`, x: x + (cw - 254) / 2, y: y + 32, w: 254, value: values[i], min: ctl.min, max: ctl.max, step: ctl.step, format: minus, onChange: (v) => { values[i] = v; changed(); } });
          });
        },
      };
    }
  },
});
