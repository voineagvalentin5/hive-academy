// The floating-panel version of a lab, in the Academy site's own shape: rounds, and in each round three steps (Guess, Try it, Explain).
// This is the lab kit's Flow (math/labs/lab.js on the site) drawn on the stage panel. A lab's adapter supplies its rounds (from its engine,
// the same file the web page uses) and what is special to it: the picture and controls of "Try it". The guess and explain steps are the
// same for every lab and are here.
//
//   createLabShell(host, { lab, store, title, rounds, render: [guess, try, explain], steps? })
//   lab and store are the names the web page keeps its finished rounds under (progress.js), so a round finished here is finished there.
//   a step is { coach(area, w), stage?(area, w), wide?, tick?(dt) }: drawn each paint, with the widgets of widgets.js.
//   the step functions get (round, api): api.scratch is kept for the round, api.next() goes on, api.finish() ends the round.

import { COLORS, FONT } from '../ui.js';
import { createProgress, takeEarlier } from './progress.js';
import { createWidgets } from './widgets.js';

const HEAD_H = 76;

export function createLabShell(host, cfg) {
  const w = createWidgets(host);
  const { area, ui } = host;
  const STEPS = cfg.steps ?? ['Guess', 'Try it', 'Explain'];
  const rounds = cfg.rounds;
  const progress = createProgress({ store: cfg.store, lab: cfg.lab, earlier: takeEarlier(`academy.page.${host.id}.done`) });
  let done = new Set(progress.read().filter((id) => rounds.some((r) => r.id === id)));
  let idx = 0;
  let step = 0;
  let scratch = {};
  let finished = false;
  let current = null;

  const bodyY = area.y + HEAD_H + 8;
  const bodyH = area.h - HEAD_H - 8;
  const COACH_W = 640;
  const GUTTER = 28;
  const areas = {
    coach: { x: area.x, y: bodyY, w: COACH_W, h: bodyH },
    stage: { x: area.x + COACH_W + GUTTER, y: bodyY, w: area.w - COACH_W - GUTTER, h: bodyH },
    wide: { x: area.x, y: bodyY, w: area.w, h: bodyH },
  };

  const api = {
    host, w, areas,
    get round() { return rounds[idx]; },
    get index() { return idx; },
    get step() { return step; },
    get steps() { return STEPS; },
    get scratch() { return scratch; },
    get finished() { return finished; },
    get last() { return idx === rounds.length - 1; },
    get allDone() { return rounds.every((r) => done.has(r.id)); },
    repaint: () => host.repaint(),
    sound: host.sound,
    next() { step = Math.min(step + 1, STEPS.length - 1); enter(); },
    toStep(s) { step = s; enter(); },
    finish() { done.add(rounds[idx].id); progress.mark(rounds[idx].id); finished = true; host.sound.success?.(); host.repaint(); },
    nextRound() { go(idx + 1); },
    again() { go(0); },
    // the steps every lab shares (the adapters call these through api: the shell itself is not built yet when the first step is made)
    guessStep: (r, a, o) => guessStep(r, a, o),
    explainStep: (r, a, o) => explainStep(r, a, o),
    tryCoach: (c, r, o) => tryCoach(c, r, o),
  };

  function enter() {
    current?.destroy?.();
    finished = false;
    host.animate(false);
    current = cfg.render[step](rounds[idx], api);
    host.repaint();
  }
  function go(i, quiet = false) {
    idx = Math.max(0, Math.min(rounds.length - 1, i));
    step = 0;
    scratch = {};
    if (!quiet) host.sound.select?.();
    enter();
  }

  // The first round that has not been finished (so a visitor who comes back goes on where they were).
  go(Math.max(0, rounds.findIndex((r) => !done.has(r.id))), true);

  function drawHead(ctx) {
    const y = area.y;
    ui.text('ROUND', area.x, y + 44, { font: `600 20px ${FONT.sans}`, color: COLORS.muted, spacing: 3 });
    const size = 62;
    const gap = 10;
    rounds.forEach((r, i) => {
      const x = area.x + 108 + i * (size + gap);
      ui.button(`lab-round-${i}`, x, y, size, size, String(i + 1), () => go(i), { active: i === idx, size: 26 });
      if (done.has(r.id)) ui.check(x + size - 8, y + 9, 9, true);
    });
    // where you are in the round
    const sw = 188;
    const sx = area.x + area.w - STEPS.length * (sw + 8) + 8;
    STEPS.forEach((s, i) => {
      const x = sx + i * (sw + 8);
      const on = i === step;
      ctx.save();
      ctx.font = `${on ? 600 : 500} 24px ${FONT.sans}`;
      ctx.fillStyle = on ? COLORS.bright : i < step ? COLORS.good : COLORS.muted;
      ctx.textBaseline = 'middle';
      ctx.fillText(`${i + 1}  ${s}`, x + 10, y + size / 2);
      ctx.fillStyle = on ? COLORS.gold : 'rgba(255,255,255,0.14)';
      ctx.fillRect(x, y + size - 4, sw, on ? 4 : 2);
      ctx.restore();
    });
    ui.divider(area.x, y + HEAD_H - 6, area.w);
  }

  // ---- the steps every lab shares -------------------------------------------------------------------------------------------------

  /** Step 1: the story, the question and the choices; `stage(area, w)` draws the lab's picture beside them, and `label(value, text)`
   *  words a choice differently from the engine's text ("Graph A: ..."). */
  function guessStep(r, a, { stage = null, label = null } = {}) {
    const options = r.options.map(([value, text]) => ({ value, label: label ? label(value, text) : text }));
    return {
      coach(c) {
        // the biggest type in which the story, the question, the choices and the button all fit the column
        const size = w.fitSize([26, 24, 22, 20], c.h, (sz) => 56 + (r.story ? w.paraHeight(r.story, c.w, { size: sz, maxLines: 7 }) + 4 : 0)
          + w.paraHeight(r.question, c.w, { size: sz, maxLines: 4, weight: '600' }) + 10 + w.choiceHeight({ options, w: c.w, size: sz - 1, minH: 54, gap: 8 }) + 76 + 30);
        const lh = Math.round(size * 1.3);
        let y = w.heading('Guess first', c.x, c.y, c.w);
        if (r.story) y = w.para(r.story, c.x, y, c.w, { size, color: COLORS.white, lh, maxLines: 7 }) + 4;
        y = w.para(r.question, c.x, y, c.w, { size, color: COLORS.bright, lh, maxLines: 4, weight: '600' }) + 10;
        y = w.choice({
          id: 'g', x: c.x, y, w: c.w, size: size - 1, minH: 54, gap: 8, options,
          value: a.scratch.guess ?? null,
          onPick: (v) => { a.scratch.guess = v; a.sound.select?.(); a.repaint(); },
        });
        const practice = r.kind === 'practice';
        w.button('g-lock', c.x, y + 4, c.w, 68, practice ? 'Start practice' : 'Lock in my guess', () => { a.next(); }, { active: a.scratch.guess != null, disabled: a.scratch.guess == null, size: 28 });
        ui.text(practice ? 'You can change the level later by choosing round 7 again.' : 'A guess is not a test, and nothing is scored.', c.x, y + 106, { font: `21px ${FONT.sans}`, color: COLORS.muted, maxWidth: c.w });
      },
      stage(s) { stage?.(s, w, r); },
    };
  }

  /** The coach column of step 2, the same for every lab: what to do, the guess, a hint (and the lab's own buttons), what just happened, and
   *  the way on. buttons is [[id, label, onTap, opts], ...] after the hint button; fb is { tone, title, text }; why shows the way on. */
  function tryCoach(c, r, { guess = '', hint = false, onHint = () => {}, buttons = [], fb = null, why = false } = {}) {
    let y = w.heading('Try it', c.x, c.y, c.w);
    y = w.para(r.tryText, c.x, y - 6, c.w, { size: 23, maxLines: 5 }) + 2;
    if (guess) y = w.para(`Your guess: ${guess}`, c.x, y, c.w, { size: 23, color: COLORS.cream, maxLines: 2 }) + 8;
    const half = (c.w - 14) / 2;
    const all = [['t-hint', 'Need a hint?', onHint], ...buttons];
    all.forEach(([id, label, fn, o], i) => w.button(id, c.x + (i % 2) * (half + 14), y + Math.floor(i / 2) * 68, half, 58, label, fn, { size: 23, ...o }));
    y += Math.ceil(all.length / 2) * 68 + 2;
    if (hint) y = w.para(`Hint: ${r.hint}`, c.x, y, c.w, { size: 21, color: COLORS.cream, maxLines: 3 }) + 6;
    const bottom = c.y + c.h;
    if (fb) {
      // the biggest type in which the words fit what is left of the column (and the button under them)
      const room = bottom - y - (why ? 80 : 0);
      const size = w.fitSize([23, 22, 21, 20, 19], room, (sz) => 68 + w.paraHeight(fb.text, c.w - 48, { size: sz, maxLines: 14 }));
      const maxLines = Math.max(2, Math.floor((room - 72) / Math.round(size * 1.32)));
      y = w.feedback({ x: c.x, y, w: c.w, tone: fb.tone, title: fb.title, text: fb.text, size, maxLines }) + 10;
    }
    if (why) w.button('t-why', c.x, Math.min(y, bottom - 68), c.w, 64, 'Why does it work? →', () => api.next(), { active: true, size: 26 });
  }

  /** Step 3: pick the sentence that says why. r.explain is [[id, sentence, reason], ...] and r.right is the id. The sentences have the whole
   *  panel, or, when the lab gives a picture (`stage(area, w)`), the column beside it. */
  function explainStep(r, a, { legend, recap = '', stage = null } = {}) {
    let picked = null;
    let marks = {};
    let fb = null;
    return {
      wide: !stage,
      stage: stage ? (s) => stage(s, w, r) : undefined,
      coach(c) {
        const options = r.explain.map(([value, label]) => ({ value, label }));
        const reason = stage ? 5 : 3; // lines a reason may take: more in the narrow column
        // the biggest type in which the sentences, the button and the answer's feedback all fit
        const size = w.fitSize(stage ? [26, 24, 23, 22, 21] : [28, 26, 24, 22], c.h, (sz) => 56 + (recap ? w.paraHeight(recap, c.w, { size: sz - 2, maxLines: 2 }) + 6 : 0) + 44
          + w.choiceHeight({ options, w: c.w, size: sz, minH: 58, gap: 8 }) + 82
          + (stage ? 74 + Math.max(...r.explain.map((e) => w.paraHeight(`${e[2]} Pick again.`, c.w - 48, { size: Math.min(sz, 23), maxLines: reason }))) : 150));
        let y = w.heading('Say why', c.x, c.y, c.w);
        if (recap) y = w.para(recap, c.x, y - 6, c.w, { size: size - 2, color: COLORS.cream, maxLines: 2 }) + 6;
        ui.text(legend ?? '', c.x, y + 26, { font: `600 ${size - 2}px ${FONT.sans}`, color: COLORS.bright, maxWidth: c.w });
        y += 44;
        y = w.choice({
          id: 'e', x: c.x, y, w: c.w, size, minH: 58, gap: 8,
          options,
          value: picked, locked: a.finished, marks,
          onPick: (v) => { picked = v; marks = {}; fb = null; a.sound.select?.(); a.repaint(); },
        });
        const bh = 68;
        const bw = Math.min(420, (c.w - 16) / 2); // two buttons side by side, also in the narrow column
        if (!a.finished) {
          w.button('e-check', c.x, y + 2, 420, bh, 'Check my answer', () => {
            const e = r.explain.find((x) => x[0] === picked);
            if (!e) { fb = { tone: 'info', title: 'Pick one', text: 'Choose the sentence you think is best.' }; a.repaint(); return; }
            if (picked === r.right) {
              marks = { [picked]: 'good' };
              fb = { tone: 'good', title: 'Yes', text: e[2] };
              a.finish();
            } else {
              marks = { [picked]: 'bad' };
              fb = { tone: 'try', title: 'Not quite', text: `${e[2]} Pick again.` };
              a.sound.wrong?.();
              a.repaint();
            }
          }, { active: picked != null, disabled: false, size: 28 });
        } else {
          const label = a.last ? 'Do the lab again' : 'Next round →';
          w.button('e-next', c.x, y + 2, bw, bh, label, () => (a.last ? a.again() : a.nextRound()), { active: true, size: stage ? 26 : 28 });
          if (a.last) w.button('e-back', c.x + bw + 16, y + 2, bw, bh, 'Back to the pages', () => host.back(), { size: stage ? 26 : 28 });
          const said = a.allDone ? 'LAB FINISHED' : 'ROUND FINISHED';
          if (stage) ui.chip(said, c.x + c.w - 236, c.y + 8, { color: COLORS.good, size: 20 });
          else ui.chip(said, c.x + (a.last ? 880 : 440), y + 12, { color: COLORS.good, size: 22 });
        }
        if (fb) w.feedback({ x: c.x, y: y + bh + 14, w: c.w, tone: fb.tone, title: fb.title, text: fb.text, size: Math.min(size, stage ? 23 : 26), maxLines: reason });
      },
    };
  }

  const view = {
    get title() { return cfg.title; },
    get subtitle() { return `${cfg.kicker ?? 'Lab'} · Round ${idx + 1} of ${rounds.length}: ${rounds[idx].title}`; },
    draw(ctx) {
      drawHead(ctx);
      const s = current;
      if (!s) return;
      if (s.wide) s.coach?.(areas.wide, w);
      else { s.coach?.(areas.coach, w); s.stage?.(areas.stage, w); }
    },
    step(d) { go(idx + d); host.repaint(); },
    update(dt) { w.tick(dt); current?.tick?.(dt); },
    destroy() { current?.destroy?.(); host.animate(false); },
    // for tests
    api, go,
    get done() { return [...done]; },
    reset() { done = new Set(); progress.reset(); go(0); },
  };
  return view;
}
