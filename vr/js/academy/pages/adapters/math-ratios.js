// "Stretch the recipe" (math/ratios on the Academy site) as a floating panel. The rules, the rounds and the words are the page's own engine
// (vendor/math-ratios/engine.js); this follows math/ratios/app.js: recipes built from batches (with a double number line and a ratio
// table) and paint mixed in scoops until it is the same shade.

import '../vendor/math-ratios/engine.js';
import { COLORS, FONT, roundRect } from '../../ui.js';
import { createLabShell } from '../labshell.js';
import { STORES } from '../progress.js';

const E = globalThis.HiveRatios;
const QA = '#ffd36b'; // the first quantity, drawn as squares
const QB = '#5ec8e5'; // the second, drawn as circles
const fmt = (n) => String(Math.round(n * 100) / 100);
const optionLabel = (r, value) => (r.options.find((o) => o[0] === value) ?? [])[1] ?? value;
const unitWord = (split, n) => (split ? 'small batch' : 'batch') + (n === 1 ? '' : 'es');
const totalsText = (r, st) => { const t = E.totals(r, st.unit, st.count); return `${st.count} ${unitWord(st.split, st.count)}: ${t.a} ${r.names.a} and ${t.b} ${r.names.b}`; };

function pip(ctx, kind, x, y, s) {
  ctx.fillStyle = kind === 'a' ? QA : QB;
  if (kind === 'a') { roundRect(ctx, x, y, s, s, 3); ctx.fill(); } else { ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2); ctx.fill(); }
}

// One batch: two rows of pips (a row of more than eight is one pip and "× n").
function tile(ctx, x, y, unit, small, s = 1) {
  const w = tileWidth(unit) * s, h = 74 * s;
  ctx.save();
  roundRect(ctx, x, y, w, h, 12 * s);
  ctx.fillStyle = 'rgba(32,34,40,0.7)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(232,185,100,0.5)';
  if (small) ctx.setLineDash([6, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `700 ${Math.round(20 * s)}px ${FONT.sans}`;
  ctx.textBaseline = 'middle';
  ['a', 'b'].forEach((k, i) => {
    const n = unit[k];
    const cy = y + (18 + i * 38) * s;
    ctx.fillStyle = COLORS.white;
    ctx.fillText(fmt(n), x + 12 * s, cy + 8 * s);
    const px = x + 40 * s;
    if (n <= 8) for (let j = 0; j < n; j++) pip(ctx, k, px + j * 24 * s, cy, 18 * s);
    else { pip(ctx, k, px, cy, 18 * s); ctx.fillStyle = COLORS.white; ctx.fillText(`× ${fmt(n)}`, px + 28 * s, cy + 8 * s); }
  });
  ctx.restore();
}
const tileWidth = (unit) => 52 + Math.min(8, Math.max(unit.a <= 8 ? unit.a : 2, unit.b <= 8 ? unit.b : 2)) * 24;

function legend(host, r, x, y) {
  const { ctx } = host;
  ctx.save();
  ctx.font = `24px ${FONT.sans}`;
  ctx.textBaseline = 'middle';
  pip(ctx, 'a', x, y + 4, 18);
  ctx.fillStyle = COLORS.white;
  ctx.fillText(r.names.a, x + 28, y + 14);
  const x2 = x + 28 + ctx.measureText(r.names.a).width + 36;
  pip(ctx, 'b', x2, y + 4, 18);
  ctx.fillStyle = COLORS.white;
  ctx.fillText(r.names.b, x2 + 28, y + 14);
  ctx.restore();
}

// The double number line: what you know above, what you want below, a hop for each batch.
function numberLine(host, r, st, x, y, w) {
  const { ctx } = host;
  const gk = E.givenKey(r), ak = r.ask;
  const { unit, count } = st;
  const t = E.totals(r, unit, count);
  const x0 = x + 30, x1 = x + w - 30;
  const maxG = Math.max(r.given, t[gk]) * 1.08;
  const X = (v) => x0 + (v / maxG) * (x1 - x0);
  const yG = y + 52, yA = y + 124;
  const color = { a: QA, b: QB };
  ctx.save();
  ctx.font = `600 20px ${FONT.sans}`;
  ctx.fillStyle = COLORS.muted;
  ctx.textAlign = 'left';
  ctx.fillText(`${r.names[gk]} (you know)`, x0, y + 18);
  ctx.fillText(`${r.names[ak]} (you want)`, x0, y + 172);
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const [yy, k] of [[yG, gk], [yA, ak]]) { ctx.strokeStyle = color[k]; ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x1, yy); ctx.stroke(); }
  ctx.textAlign = 'center';
  for (let k = 0; k <= count; k++) {
    const gv = unit[gk] * k, av = unit[ak] * k, px = X(gv);
    ctx.lineWidth = 3;
    ctx.strokeStyle = color[gk]; ctx.beginPath(); ctx.moveTo(px, yG - 8); ctx.lineTo(px, yG + 8); ctx.stroke();
    ctx.strokeStyle = color[ak]; ctx.beginPath(); ctx.moveTo(px, yA - 8); ctx.lineTo(px, yA + 8); ctx.stroke();
    if (k > 0) { ctx.strokeStyle = 'rgba(236,232,225,.22)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(px, yG + 10); ctx.lineTo(px, yA - 10); ctx.stroke(); ctx.setLineDash([]); }
    ctx.fillStyle = COLORS.white; ctx.font = `600 21px ${FONT.sans}`;
    ctx.fillText(fmt(gv), px, yG - 16);
    ctx.fillText(fmt(av), px, yA + 32);
    if (k > 0 && count <= 8) {
      const mid = (X(unit[gk] * (k - 1)) + px) / 2;
      ctx.fillStyle = COLORS.muted; ctx.font = `18px ${FONT.sans}`;
      ctx.fillText(`+${fmt(unit[gk])}`, mid, yG + 26);
      ctx.fillText(`+${fmt(unit[ak])}`, mid, yA - 14);
    }
  }
  const gx = X(r.given);
  ctx.beginPath(); ctx.arc(gx, yG, 8, 0, Math.PI * 2); ctx.fillStyle = COLORS.bright; ctx.fill(); ctx.strokeStyle = '#111216'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = COLORS.bright; ctx.font = `700 18px ${FONT.sans}`; ctx.fillText('goal', gx, yG + 50);
  ctx.restore();
}

function ratioTable(host, r, st, x, y, w) {
  const { ctx } = host;
  const gk = E.givenKey(r), ak = r.ask;
  const shown = Math.min(st.count, 12);
  const first = st.count - shown + 1;
  const labelW = 230;
  const cw = Math.min(74, (w - labelW) / (shown + (first > 1 ? 1 : 0)));
  const rows = [
    [st.split ? 'Small batches' : 'Batches', (k) => String(k)],
    [r.names[gk], (k) => fmt(st.unit[gk] * k)],
    [r.names[ak], (k) => fmt(st.unit[ak] * k)],
  ];
  ctx.save();
  rows.forEach(([name, val], i) => {
    const yy = y + i * 36;
    if (i === 0) { ctx.fillStyle = 'rgba(232,185,100,0.14)'; roundRect(ctx, x, yy, w, 36, 8); ctx.fill(); }
    ctx.font = `600 20px ${FONT.sans}`; ctx.fillStyle = COLORS.muted; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(name.length > 22 ? `${name.slice(0, 21)}…` : name, x + 10, yy + 19);
    ctx.textAlign = 'center';
    let cx = x + labelW;
    if (first > 1) { ctx.fillStyle = COLORS.muted; ctx.fillText('…', cx + cw / 2, yy + 19); cx += cw; }
    for (let k = first; k <= st.count; k++, cx += cw) {
      ctx.font = `${k === st.count ? 700 : 500} 21px ${FONT.sans}`;
      ctx.fillStyle = k === st.count ? COLORS.bright : COLORS.white;
      ctx.fillText(val(k), cx + cw / 2, yy + 19);
    }
  });
  ctx.restore();
}

export default {
  async create(host) {
    const ROUNDS = E.ROUNDS;
    return createLabShell(host, {
      lab: 'ratios',
      store: STORES.math,
      title: 'Stretch the recipe',
      kicker: 'Math lab · Ratios · Grade 6',
      rounds: ROUNDS,
      render: [renderGuess, renderTry, renderExplain],
    });

    function renderGuess(r, api) {
      return api.guessStep(r, api, {
        stage: (a, w) => {
          const { ui, ctx } = host;
          if (r.kind === 'recipe') {
            ui.text('THE RECIPE', a.x + a.w / 2, a.y + 40, { font: `600 22px ${FONT.sans}`, color: COLORS.gold, align: 'center', spacing: 4 });
            legend(host, r, a.x + a.w / 2 - 190, a.y + 70);
            tile(ctx, a.x + a.w / 2 - tileWidth(r.batch) * 0.75, a.y + 130, r.batch, false, 1.5);
            ui.text(`One batch: ${r.batch.a} ${r.names.a} and ${r.batch.b} ${r.names.b}.`, a.x + a.w / 2, a.y + 310, { font: `600 28px ${FONT.sans}`, color: COLORS.white, align: 'center', maxWidth: a.w - 40 });
          } else {
            const c = E.mixColor(r.base.blue, r.base.yellow);
            ui.text('THE TARGET GREEN', a.x + a.w / 2, a.y + 40, { font: `600 22px ${FONT.sans}`, color: COLORS.gold, align: 'center', spacing: 4 });
            ctx.save();
            roundRect(ctx, a.x + a.w / 2 - 190, a.y + 90, 380, 200, 22);
            ctx.fillStyle = c.hex; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(236,232,225,.6)'; ctx.stroke();
            ctx.restore();
            ui.text('Target', a.x + a.w / 2, a.y + 336, { font: `700 26px ${FONT.sans}`, color: COLORS.white, align: 'center' });
            ui.text(`${r.base.blue} blue : ${r.base.yellow} yellow (${E.leaning(r.base.blue, r.base.yellow)})`, a.x + a.w / 2, a.y + 372, { font: `24px ${FONT.sans}`, color: COLORS.muted, align: 'center', maxWidth: a.w - 40 });
          }
          void w;
        },
      });
    }

    function renderTry(r, api) {
      const { w } = api;
      const { ui, ctx } = host;
      let fb = null;
      let why = false;
      const say = (tone, title, text) => { fb = { tone, title, text }; };
      const hint = () => { say('info', 'Hint', r.hint); api.repaint(); };

      if (r.kind === 'recipe') {
        const gk = E.givenKey(r), ak = r.ask;
        const st = api.scratch.recipe || (api.scratch.recipe = { unit: { a: r.batch.a, b: r.batch.b }, count: 1, split: false });
        let announced = false;
        const paint = () => {
          const t = E.totals(r, st.unit, st.count);
          const reached = E.reached(r, st.unit, st.count);
          if (reached) {
            const guess = api.scratch.guess, right = String(E.solve(r));
            say('good', 'You reached it', `That is ${t[gk]} ${r.names[gk]}, and it takes ${t[ak]} ${r.names[ak]}. ${guess === right ? 'Your guess was right.' : `You guessed ${guess}. Now you can see why it is ${right}.`}`);
            why = true;
            announced = true;
          } else if (t[gk] > r.given) {
            say('info', 'A bit too far', `That is more than ${r.given} ${r.names[gk]}. Take one away${r.needsSplit ? ', or cut a batch in half' : ''}.`);
            why = false;
          } else { fb = null; why = false; }
          void announced;
          api.repaint();
        };
        paint();
        return {
          coach(c) {
            let y = w.heading('Try it', c.x, c.y, c.w);
            y = w.para(r.tryText, c.x, y - 6, c.w, { size: 24, maxLines: 4 }) + 4;
            y = w.para(`Your guess: ${optionLabel(r, api.scratch.guess)}`, c.x, y, c.w, { size: 24, color: COLORS.cream, maxLines: 2 }) + 8;
            const half = (c.w - 16) / 2;
            w.button('t-hint', c.x, y, half, 64, 'Need a hint?', hint, { size: 24 });
            w.button('t-show', c.x + half + 16, y, half, 64, 'Show me', () => {
              if (r.needsSplit) { st.unit = { a: r.batch.a / 2, b: r.batch.b / 2 }; st.split = true; st.count = r.given / st.unit[gk]; }
              else { st.unit = { a: r.batch.a, b: r.batch.b }; st.split = false; st.count = r.given / r.batch[gk]; }
              paint();
            }, { size: 24 });
            y += 80;
            if (fb) y = w.feedback({ x: c.x, y, w: c.w, tone: fb.tone, title: fb.title, text: fb.text, size: 23, maxLines: 5 }) + 10;
            if (why) w.button('t-why', c.x, Math.min(y, c.y + c.h - 68), c.w, 64, 'Why does it work? →', () => api.next(), { active: true, size: 26 });
          },
          stage(a) {
            let y = a.y;
            ui.para(`Goal: ${r.given} ${r.names[gk]}. You want to know the ${r.names[ak]}.`, a.x, y + 24, a.w, { font: `600 26px ${FONT.sans}`, color: COLORS.bright, lineHeight: 32, maxLines: 2 });
            y += 40;
            legend(host, r, a.x, y);
            y += 40;
            // the batches, as many as fit: smaller when there are many
            const per = Math.max(1, Math.floor(a.w / (tileWidth(st.unit) * 0.9 + 10)));
            const rows = Math.ceil(st.count / per);
            const s = rows <= 2 ? 0.9 : Math.max(0.5, 2 / rows * 0.9);
            const tw = tileWidth(st.unit) * s + 10;
            const perRow = Math.max(1, Math.floor(a.w / tw));
            const shown = Math.min(st.count, perRow * Math.max(2, Math.ceil(2 / s)));
            for (let i = 0; i < shown; i++) tile(ctx, a.x + (i % perRow) * tw, y + Math.floor(i / perRow) * (74 * s + 8), st.unit, st.split, s);
            const tilesH = Math.ceil(shown / perRow) * (74 * s + 8);
            y += tilesH + 6;
            ui.text(`${totalsText(r, st)}.`, a.x, y + 24, { font: `600 24px ${FONT.sans}`, color: COLORS.white, maxWidth: a.w });
            y += 36;
            numberLine(host, r, st, a.x, y, a.w);
            y += 188;
            ratioTable(host, r, st, a.x, y, a.w);
            // controls along the bottom
            const bw = r.needsSplit ? (a.w - 36) / 4 : (a.w - 24) / 3;
            let bx = a.x;
            const by = a.y + a.h - 62;
            w.button('t-add', bx, by, bw, 60, 'Add a batch', () => { st.count += 1; paint(); }, { active: true, size: 24 }); bx += bw + 12;
            w.button('t-less', bx, by, bw, 60, 'Take one away', () => { if (st.count > 1) { st.count -= 1; paint(); } }, { disabled: st.count <= 1, size: 24 }); bx += bw + 12;
            if (r.needsSplit) {
              w.button('t-cut', bx, by, bw, 60, 'Cut the batch in half', () => { if (E.canSplit(st.unit)) { st.unit = { a: st.unit.a / 2, b: st.unit.b / 2 }; st.count *= 2; st.split = true; paint(); } }, { disabled: !E.canSplit(st.unit), size: 22 }); bx += bw + 12;
            }
            w.button('t-restart', bx, by, bw, 60, 'Start over', () => { st.unit = { a: r.batch.a, b: r.batch.b }; st.count = 1; st.split = false; paint(); }, { size: 24 });
          },
        };
      }

      // ---- paint ----
      const st = api.scratch.paint || (api.scratch.paint = { blue: r.base.blue, yellow: r.base.yellow });
      const target = E.mixColor(r.base.blue, r.base.yellow);
      const good = E.paintOption(r.answer);
      const verdictText = () => {
        const v = E.verdict(r.base, { blue: st.blue, yellow: st.yellow });
        const small = E.simplest(st.blue, st.yellow);
        if (v === 'empty') return { v: 'different', tag: 'Empty bucket', msg: 'Add some paint to start.' };
        if (v === 'same') return { v, tag: 'Same shade', msg: `In the smallest numbers your mix is ${small[0]} : ${small[1]}, just like the target.` };
        if (v === 'close') return { v, tag: 'Close, but not the same', msg: 'The shade is nearly right, but the amounts are not in the same ratio.' };
        return { v, tag: 'Different shade', msg: `Your mix is ${E.leaning(st.blue, st.yellow)}. The target is ${E.leaning(r.base.blue, r.base.yellow)}.` };
      };
      const check = () => {
        const n = st.blue + st.yellow;
        const v = E.verdict(r.base, { blue: st.blue, yellow: st.yellow });
        const ok = v === 'same' && (r.goal === 'total' ? n === r.total : (n >= r.minTotal && !(st.blue === r.base.blue && st.yellow === r.base.yellow)));
        if (ok) { say('good', 'You matched it', `You made ${n} scoops: ${st.blue} blue and ${st.yellow} yellow. Look at what happened to both numbers.`); why = true; } else { fb = null; why = false; }
        api.repaint();
      };
      check();
      return {
        coach(c) {
          let y = w.heading('Try it', c.x, c.y, c.w);
          y = w.para(r.tryText, c.x, y - 6, c.w, { size: 24, maxLines: 4 }) + 4;
          y = w.para(`Your guess: ${optionLabel(r, api.scratch.guess)}`, c.x, y, c.w, { size: 24, color: COLORS.cream, maxLines: 2 }) + 8;
          const half = (c.w - 16) / 2;
          w.button('t-hint', c.x, y, half, 64, 'Need a hint?', hint, { size: 24 });
          w.button('t-show', c.x + half + 16, y, half, 64, 'Show me', () => { st.blue = good.blue; st.yellow = good.yellow; check(); }, { size: 24 });
          y += 80;
          if (fb) y = w.feedback({ x: c.x, y, w: c.w, tone: fb.tone, title: fb.title, text: fb.text, size: 23, maxLines: 5 }) + 10;
          if (why) w.button('t-why', c.x, Math.min(y, c.y + c.h - 68), c.w, 64, 'Why does it work? →', () => api.next(), { active: true, size: 26 });
        },
        stage(a) {
          ui.text(r.goal === 'total' ? `Make exactly ${r.total} scoops in all, in the same shade.` : 'Make a bigger bucket of the same green.', a.x + a.w / 2, a.y + 34, { font: `600 26px ${FONT.sans}`, color: COLORS.bright, align: 'center', maxWidth: a.w - 20 });
          const n = st.blue + st.yellow;
          const mix = E.mixColor(st.blue, st.yellow);
          const sw = 380, sy = a.y + 70, gap = 50;
          const sx = a.x + (a.w - sw * 2 - gap) / 2;
          ctx.save();
          roundRect(ctx, sx, sy, sw, 170, 20); ctx.fillStyle = target.hex; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(236,232,225,.6)'; ctx.stroke();
          roundRect(ctx, sx + sw + gap, sy, sw, 170, 20);
          if (n === 0) { ctx.fillStyle = 'rgba(236,232,225,0.08)'; ctx.fill(); ctx.setLineDash([10, 8]); } else { ctx.fillStyle = mix.hex; ctx.fill(); }
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(236,232,225,.6)'; ctx.stroke();
          ctx.restore();
          ui.text('Target', sx + sw / 2, sy + 208, { font: `700 24px ${FONT.sans}`, color: COLORS.white, align: 'center' });
          ui.text(`${r.base.blue} blue : ${r.base.yellow} yellow`, sx + sw / 2, sy + 238, { font: `22px ${FONT.sans}`, color: COLORS.muted, align: 'center', maxWidth: sw });
          ui.text('Your mix', sx + sw + gap + sw / 2, sy + 208, { font: `700 24px ${FONT.sans}`, color: COLORS.white, align: 'center' });
          ui.text(`${st.blue} blue : ${st.yellow} yellow (${E.leaning(st.blue, st.yellow)}, ${n} scoops in all)`, sx + sw + gap + sw / 2, sy + 238, { font: `22px ${FONT.sans}`, color: COLORS.muted, align: 'center', maxWidth: sw + 30 });
          const vd = verdictText();
          const col = vd.v === 'same' ? COLORS.good : vd.v === 'close' ? COLORS.bright : COLORS.bad;
          ui.text(vd.tag, a.x + a.w / 2, sy + 292, { font: `700 28px ${FONT.sans}`, color: col, align: 'center', maxWidth: a.w });
          ui.text(vd.msg, a.x + a.w / 2, sy + 328, { font: `23px ${FONT.sans}`, color: COLORS.white, align: 'center', maxWidth: a.w - 20 });
          const y = sy + 372;
          w.stepper({ id: 't-blue', x: a.x + 20, y, label: 'Blue scoops', value: st.blue, min: 0, max: r.max, w: 450, onChange: (v) => { st.blue = v; check(); } });
          w.stepper({ id: 't-yellow', x: a.x + a.w - 470, y, label: 'Yellow scoops', value: st.yellow, min: 0, max: r.max, w: 450, onChange: (v) => { st.yellow = v; check(); } });
        },
      };
    }

    function renderExplain(r, api) {
      const g = api.scratch.guess;
      let recap = '';
      if (g != null) {
        if (r.kind === 'recipe') {
          const right = String(E.solve(r));
          recap = g === right ? `Your guess was right: ${right} ${r.names[r.ask]}.` : `You guessed ${g}. The batches say ${right} ${r.names[r.ask]}.`;
        } else recap = g === r.answer ? `Your guess was right: ${optionLabel(r, g)}.` : `You guessed ${optionLabel(r, g)}. The matching mix is ${optionLabel(r, r.answer)}.`;
      }
      return api.explainStep(r, api, { legend: E.EXPLAIN_LEGEND, recap });
    }
  },
};
