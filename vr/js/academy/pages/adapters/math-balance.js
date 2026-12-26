// "Balance the scale" (math/balance on the Academy site) as a floating panel. The rules, the rounds, the equations and the words are the
// page's own engine (vendor/math-balance/engine.js, pinned by tools/academy-pages/sync.mjs); this file is only how they are drawn and
// pointed at in VR, following math/balance/app.js step for step: guess, try it, say why.

import '../vendor/math-balance/engine.js';
import { COLORS, FONT, roundRect } from '../../ui.js';
import { createLabShell } from '../labshell.js';
import { STORES } from '../progress.js';

const E = globalThis.HiveBalance;
const plural = (n, one, many) => (n === 1 ? one : many);
const optionLabel = (r, value) => (r.options.find((o) => o[0] === value) ?? [])[1] ?? value;

const SACK = new Path2D('M12 4 Q20 -1 28 4 L31 11 Q40 20 37 30 Q35 36 20 36 Q5 36 3 30 Q0 20 9 11 Z');
const TIE = new Path2D('M11 6 Q20 11 29 6');

/** The scale, drawn the way the page draws it (a 420 x 300 picture): a beam that tips and two pans with bags and weights. */
function createScale(host) {
  let angle = 0;
  let target = 0;
  let model = { state: null, bagText: 'x', labels: null, level: false };

  function pan(ctx, cx, cy, p, bagText, label) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = '#a7a29a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(-62, 118);
    ctx.moveTo(0, 0); ctx.lineTo(62, 118);
    ctx.stroke();
    roundRect(ctx, -72, 118, 144, 10, 5);
    ctx.fillStyle = '#8a8f99';
    ctx.fill();
    // what is on the pan: bags first, then single weights, in rows that stack upwards
    const items = [];
    for (let i = 0; i < p.x; i++) items.push({ t: 'b', w: 40, h: 36, gap: 3 });
    for (let i = 0; i < p.c; i++) items.push({ t: 'w', w: 16, h: 16, gap: 3 });
    let x = -70, rowY = 118, rowH = 0, top = 118;
    const placed = [];
    for (const it of items) {
      if (x + it.w > 70.1) { rowY -= rowH + 4; x = -70; rowH = 0; }
      placed.push({ ...it, x, y: rowY - it.h });
      top = Math.min(top, rowY - it.h);
      x += it.w + it.gap;
      rowH = Math.max(rowH, it.h);
    }
    ctx.save();
    if (top < 14) { const k = (118 - 14) / (118 - top); ctx.translate(0, 118); ctx.scale(k, k); ctx.translate(0, -118); } // a very full pan is drawn a little smaller
    for (const it of placed) {
      if (it.t === 'b') {
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.fillStyle = '#c99a4b'; ctx.strokeStyle = '#7a5a22'; ctx.lineWidth = 2;
        ctx.fill(SACK); ctx.stroke(SACK); ctx.stroke(TIE);
        ctx.fillStyle = '#16130d'; ctx.font = `800 17px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(bagText, 20, 29);
        ctx.restore();
      } else {
        ctx.fillStyle = '#ece8e1'; ctx.strokeStyle = '#6d6f78'; ctx.lineWidth = 1;
        roundRect(ctx, it.x, it.y, it.w, it.h, 3);
        ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
    ctx.fillStyle = COLORS.white; ctx.font = `700 20px ${FONT.sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, 0, 154);
    ctx.restore();
  }

  return {
    show(state, o = {}) {
      model = { state, bagText: o.bagText ?? 'x', labels: o.labels ?? null, level: E.diff(state, o.xTry) === 0 };
      target = E.tiltDegrees(E.diff(state, o.xTry));
      if (host.reducedMotion?.() || Math.abs(target - angle) < 0.01) { angle = target; host.animate(false); } else host.animate(true);
    },
    // ease towards the tilt; true while it is still moving
    tick(dt) {
      if (Math.abs(target - angle) < 0.02) { angle = target; return false; }
      angle += (target - angle) * (1 - Math.exp(-dt * 9));
      return true;
    },
    draw(ctx, ox, oy, k) {
      const { state } = model;
      if (!state) return;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(k, k);
      ctx.beginPath(); ctx.moveTo(210, 76); ctx.lineTo(174, 268); ctx.lineTo(246, 268); ctx.closePath();
      ctx.fillStyle = '#262730'; ctx.fill(); ctx.strokeStyle = 'rgba(201,154,75,.35)'; ctx.lineWidth = 2; ctx.stroke();
      roundRect(ctx, 138, 266, 144, 12, 6); ctx.fillStyle = '#34353d'; ctx.fill();
      const rad = (angle * Math.PI) / 180;
      const dx = 150 * Math.cos(rad), dy = 150 * Math.sin(rad);
      ctx.save();
      ctx.translate(210, 70); ctx.rotate(rad);
      roundRect(ctx, -154, -6, 308, 12, 6); ctx.fillStyle = '#c99a4b'; ctx.fill();
      ctx.restore();
      pan(ctx, 210 - dx, 70 - dy, state.L, model.bagText, model.labels ? model.labels[0] : E.sideText(state.L));
      pan(ctx, 210 + dx, 70 + dy, state.R, model.bagText, model.labels ? model.labels[1] : E.sideText(state.R));
      ctx.beginPath(); ctx.arc(210, 70, 12, 0, Math.PI * 2);
      ctx.fillStyle = model.level ? '#7ee2a8' : '#ffd36b'; ctx.fill(); ctx.strokeStyle = '#111216'; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    },
  };
}

// The scale with its equation above and what it says below: beside the controls (left half of the stage) or big and centred (the guess).
function drawScene(host, a, { eq, note = '', scale, state, xTry = null, contents, center = false, k = 1 }) {
  const { ui } = host;
  const cx = center ? a.x + a.w / 2 : a.x + 230;
  const left = center ? cx - 210 * k : a.x + 10;
  const align = center ? 'center' : 'left';
  const tx = center ? cx : a.x + 14;
  const tw = center ? a.w - 40 : 450;
  ui.text(eq, cx, a.y + 46, { font: `800 44px ${FONT.sans}`, color: COLORS.white, align: 'center', maxWidth: 460 + (center ? 400 : 0) });
  if (note) ui.text(note, cx, a.y + 80, { font: `22px ${FONT.sans}`, color: COLORS.muted, align: 'center', maxWidth: 460 });
  scale.draw(host.ctx, left, a.y + 96, k);
  const bottom = a.y + 96 + 300 * k;
  const d = E.diff(state, xTry);
  ui.text(d === 0 ? 'Level' : 'Not level', tx, bottom + 34, { font: `700 28px ${FONT.sans}`, color: d === 0 ? COLORS.good : COLORS.bad, align, maxWidth: tw });
  ui.text(d === 0 ? 'Both sides weigh the same.' : `The ${d > 0 ? 'right' : 'left'} side is heavier, so it goes down.`, tx, bottom + 70, { font: `24px ${FONT.sans}`, color: COLORS.white, align, maxWidth: tw });
  if (center) ui.text(contents, tx, bottom + 108, { font: `22px ${FONT.sans}`, color: COLORS.muted, align, maxWidth: tw });
  else ui.para(contents, tx, bottom + 108, tw, { font: `22px ${FONT.sans}`, color: COLORS.muted, lineHeight: 30, maxLines: 3 });
}

export default {
  async create(host) {
    const ROUNDS = E.ROUNDS;
    return createLabShell(host, {
      lab: 'balance',
      store: STORES.math,
      title: 'Balance the scale',
      kicker: 'Math lab · Equations · Grade 7',
      rounds: ROUNDS,
      render: [renderGuess, renderTry, renderExplain],
    });

    // ---- step 1: guess ---------------------------------------------------------------------------------------------------------
    function renderGuess(r, api) {
      const scale = createScale(host);
      const st = r.kind === 'practice' ? ROUNDS[1].state : r.state;
      scale.show(st, { bagText: r.bagLabel || 'x', labels: r.id === 'equals' ? ['8 + 4', '? + 5'] : null });
      const step = api.guessStep(r, api, {
        stage: (a) => drawScene(host, a, {
          eq: r.eqText || E.equation(st), scale, state: st,
          contents: `Left pan: ${r.id === 'equals' ? '8 + 4 weights' : E.sideWords(st.L)}. Right pan: ${r.id === 'equals' ? 'a bag and 5 weights' : E.sideWords(st.R)}.`,
          center: true, k: 1.3,
        }),
      });
      step.tick = (dt) => host.animate(scale.tick(dt));
      return step;
    }

    // ---- step 2: try it --------------------------------------------------------------------------------------------------------
    function renderTry(r, api) {
      const practice = r.kind === 'practice';
      const fill = r.kind === 'fill';
      const scale = createScale(host);
      const { w } = api;
      const rnd = () => Math.random();
      const level = practice ? Number(api.scratch.guess) : 0;
      let cur = practice ? E.generate(level, rnd) : E.copy(r.state);
      let start = E.copy(cur);
      let hist = [];
      let xTry = null;
      let everSolved = false;
      let tally = 0;
      let n = r.first ? r.first.n : 1;
      let groups = 2;
      let side = r.first ? r.first.which : 'both';
      let bag = 0; // the "fill" round: how many weights in the bag
      let testOn = false;
      let testVal = 3;
      let fb = null;
      let why = false;

      const say = (tone, title, text) => { fb = { tone, title, text }; };
      function paint() {
        if (fill) {
          const d = E.diff(r.state, bag);
          scale.show(r.state, { xTry: bag, bagText: String(bag), labels: ['8 + 4', '? + 5'] });
          if (d === 0) {
            say('good', 'Level', `With ${bag} in the bag, both sides weigh ${E.weight(r.state, 'L', bag)}. ${api.scratch.guess === r.answer ? 'Your guess was right.' : `You guessed ${api.scratch.guess}. Now you can see that ${bag} is the number that works.`}`);
            why = true;
          } else {
            say('info', d > 0 ? 'The right side is heavier' : 'The left side is heavier', `With ${bag} in the bag, the ${d > 0 ? 'right' : 'left'} side weighs ${Math.abs(d)} more. Try another number.`);
            why = false;
          }
        } else {
          const v = E.solved(cur);
          const shown = xTry != null ? xTry : (v !== null ? v : null);
          scale.show(cur, { xTry, bagText: shown != null ? String(shown) : 'x' });
          if (v !== null && !cur.broken && xTry == null) {
            say('good', 'You found it', `The bag holds ${v}. Check it in the first equation, ${E.equation(start)}: with ${v} in the bag, both sides weigh ${E.weight(start, 'L', v)}.${!practice && api.scratch.guess === r.answer ? ' Your guess was right.' : ''}`);
            if (!everSolved) { everSolved = true; tally += 1; }
            why = true;
          } else if (everSolved || tally > 0) why = true;
        }
        api.repaint();
      }
      function run(op, count, which, lead) {
        const res = E.apply(cur, op, count, which);
        if (!res.ok) { say('info', 'Not possible', res.say); api.repaint(); return; }
        hist.push(cur);
        cur = res.state;
        if (cur.broken) {
          const d = E.diff(cur);
          say('try', 'Not level', `${res.say} The ${d > 0 ? 'right' : 'left'} side goes down: the two sides are not equal any more. Press Undo.`);
        } else say('info', 'Done', `${lead ? `${lead} ` : ''}${res.say} Now: ${E.equation(cur)}.`);
        paint();
      }
      function testMessage() {
        const d = E.diff(cur, xTry);
        say(d === 0 ? 'good' : 'info', d === 0 ? 'Level' : 'Not level', `With ${xTry} in the bag, ${d === 0 ? 'both sides weigh the same.' : `the ${d > 0 ? 'right' : 'left'} side is heavier and goes down.`}`);
      }
      paint();

      return {
        coach(c) {
          let y = w.heading('Try it', c.x, c.y, c.w);
          y = w.para(r.tryText, c.x, y - 6, c.w, { size: 24, maxLines: 5 }) + 6;
          if (!practice) y = w.para(`Your guess: ${optionLabel(r, api.scratch.guess)}`, c.x, y, c.w, { size: 24, color: COLORS.cream, maxLines: 2 }) + 8;
          const half = (c.w - 16) / 2;
          w.button('t-hint', c.x, y, half, 64, 'Need a hint?', () => { say('info', 'Hint', r.hint); api.repaint(); }, { size: 24 });
          if (fill) w.button('t-show', c.x + half + 16, y, half, 64, 'Show me', () => { bag = Number(r.answer); paint(); }, { size: 24 });
          else {
            w.button('t-next', c.x + half + 16, y, half, 64, 'Show the next step', () => {
              if (cur.broken) { say('info', 'Press Undo first', 'The scale is not level. Press Undo, then try again.'); api.repaint(); return; }
              const st = E.nextStep(cur);
              if (!st) { say('info', 'Nothing left to do', 'The bag is already alone.'); api.repaint(); return; }
              run(st.op, st.n, 'both', `Next step: ${E.describeStep(st)}`);
            }, { size: 24 });
          }
          y += 76;
          if (practice) { ui_tally(c.x, y, c.w); y += 36; }
          if (r.test && !fill) {
            w.button('t-test', c.x, y, c.w, 60, testOn ? 'Testing a number in the bag' : 'Test a number in the bag', () => {
              testOn = !testOn;
              xTry = testOn ? testVal : null;
              if (testOn) testMessage(); else say('info', 'Secret again', 'The bag holds its secret number again.');
              paint();
            }, { size: 24, active: testOn });
            y += 70;
            if (testOn) {
              w.stepper({ id: 't-testn', x: c.x, y, label: 'Number in the bag', value: testVal, min: 0, max: 12, w: c.w, onChange: (v) => { testVal = v; xTry = v; testMessage(); paint(); } });
              y += 74;
            }
          }
          if (fb) y = w.feedback({ x: c.x, y, w: c.w, tone: fb.tone, title: fb.title, text: fb.text, size: 23, maxLines: 5 }) + 10;
          if (why) {
            w.button('t-why', c.x, Math.min(y, c.y + c.h - 68), practice ? (c.w - 16) / 2 : c.w, 64, 'Why does it work? →', () => api.next(), { active: true, size: 26 });
            if (practice) w.button('t-another', c.x + (c.w - 16) / 2 + 16, Math.min(y, c.y + c.h - 68), (c.w - 16) / 2, 64, 'Another one', () => {
              cur = E.generate(level, rnd); start = E.copy(cur); hist = []; xTry = null; everSolved = false; side = 'both'; testOn = false;
              say('info', 'New equation', `${E.equation(cur)}. Find the number in the bag.`);
              why = tally > 0;
              paint();
            }, { size: 26 });
          }
        },
        stage(a) {
          const left = { x: a.x, y: a.y, w: 470, h: a.h };
          const eq = fill ? r.eqText : (cur.broken ? E.equation(cur).replace(' = ', ' ≠ ') : E.equation(cur));
          const note = fill ? '' : cur.broken ? '(not equal any more: press Undo)' : xTry != null ? '(testing a number in the bag)' : '';
          const state = fill ? r.state : cur;
          drawScene(host, left, {
            eq, note, scale, state, xTry: fill ? bag : xTry,
            contents: fill ? `Left pan: 8 + 4 = ${E.weight(r.state, 'L', bag)} weights. Right pan: ${bag} in the bag + 5 = ${E.weight(r.state, 'R', bag)} weights.`
              : `Left pan: ${E.sideWords(cur.L)}. Right pan: ${E.sideWords(cur.R)}.`,
          });
          const x = a.x + 500, ww = a.w - 500;
          let y = a.y;
          if (fill) {
            w.label('Weights in the bag', x, y + 40);
            w.stepper({ id: 't-bag', x, y: y + 80, label: '', value: bag, min: 0, max: 14, w: ww, onChange: (v) => { bag = v; paint(); } });
            return;
          }
          w.label('Change the scale', x, y);
          y += 40;
          w.stepper({ id: 't-n', x, y, label: 'How many?', value: n, min: 1, max: 12, w: ww, onChange: (v) => { n = v; api.repaint(); } });
          y += 74;
          w.button('t-sub', x, y, ww, 60, `Take off ${n} ${plural(n, 'weight', 'weights')}`, () => run('subUnits', n, side), { size: 24 }); y += 66;
          w.button('t-add', x, y, ww, 60, `Add ${n} ${plural(n, 'weight', 'weights')}`, () => run('addUnits', n, side), { size: 24 }); y += 66;
          w.button('t-bag', x, y, ww, 60, `Take off ${n} ${plural(n, 'bag', 'bags')}`, () => run('subBags', n, side), { size: 24 }); y += 74;
          w.stepper({ id: 't-g', x, y, label: 'Equal groups', value: groups, min: 2, max: 6, w: ww, onChange: (v) => { groups = v; api.repaint(); } });
          y += 72;
          w.button('t-share', x, y, ww, 60, `Share into ${groups} groups`, () => run('share', groups, side), { size: 24 }); y += 74;
          w.segmented({ id: 't-side', x, y, w: ww, options: [{ value: 'both', label: 'Both sides' }, { value: 'L', label: 'Left only' }, { value: 'R', label: 'Right only' }], value: side, onPick: (v) => { side = v; api.repaint(); }, h: 60, size: 22 });
          y += 72;
          const half = (ww - 12) / 2;
          w.button('t-undo', x, y, half, 60, 'Undo', () => {
            if (!hist.length) return;
            cur = hist.pop(); side = 'both';
            say('info', 'Undone', `Back to ${E.equation(cur)}.`);
            paint();
          }, { size: 24, disabled: hist.length === 0 });
          w.button('t-again', x + half + 12, y, half, 60, 'Start over', () => {
            cur = E.copy(start); hist = []; xTry = null; side = 'both'; testOn = false;
            say('info', 'Start over', `Back to ${E.equation(cur)}.`);
            paint();
          }, { size: 24 });
        },
        tick: (dt) => host.animate(scale.tick(dt)),
      };

      function ui_tally(x, y, width) {
        host.ui.text(tally === 0 ? 'Solved so far: none yet.' : `Solved so far: ${tally}.`, x, y + 26, { font: `22px ${FONT.sans}`, color: COLORS.muted, maxWidth: width });
      }
    }

    // ---- step 3: say why ---------------------------------------------------------------------------------------------------------
    function renderExplain(r, api) {
      const g = api.scratch.guess;
      let recap = '';
      if (g != null) {
        if (r.kind === 'practice') recap = `You practiced: ${optionLabel(r, g)}.`;
        else {
          const ans = optionLabel(r, r.answer);
          if (r.id === 'both-sides') recap = g === r.answer ? `Your guess was right: ${ans}.` : `You guessed "${optionLabel(r, g)}". The scale did this: ${ans}.`;
          else recap = g === r.answer ? `Your guess was right: the bag holds ${ans}.` : `You guessed ${optionLabel(r, g)}. The bag holds ${ans}.`;
        }
      }
      return api.explainStep(r, api, { legend: E.EXPLAIN_LEGEND, recap });
    }

  },
};
