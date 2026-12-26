// "Graph stories" (math/graphs on the Academy site) as a floating panel. The rules, the rounds and the words are the page's own engine
// (vendor/math-graphs/engine.js); this follows math/graphs/app.js: a walk that draws its own graph while it happens, two walkers whose
// steepness you measure, a graph you make by moving four dots, and taxi fares as lines that start somewhere and cross.

import '../vendor/math-graphs/engine.js';
import { COLORS, FONT, roundRect } from '../../ui.js';
import { createLabShell } from '../labshell.js';
import { STORES } from '../progress.js';

const E = globalThis.HiveGraphs;
const QA = '#ffd36b'; // the first line: Ana, Plan A, the walk itself
const QB = '#5ec8e5'; // the second: Ben, Plan B
const GOOD = '#7ee2a8';
const GREY = '#a7a29a';
const INK = '#111216';
const SPEED = 1.2; // seconds of the walk for each second you watch, as on the page

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const fmt = (n) => String(Math.round(n * 100) / 100);
const plural = (n, one, many) => (n === 1 ? one : many);
const metres = (n) => `${fmt(n)} ${plural(n, 'metre', 'metres')}`;
const opt = (r, v) => r.options.find((o) => o[0] === v);
const optionLabel = (r, v) => opt(r, v)?.[1] ?? v;
const guessWord = (r, v) => (r.kind === 'match' ? `Graph ${v}` : optionLabel(r, v));
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const sentence = (s) => `${s.charAt(0).toUpperCase()}${s.slice(1)}.`;

// ---- a graph: panel, grid, numbers, axes with their words, and a few ways to draw on it in the lab's own numbers -----------------------

const PAD = { l: 104, r: 30, t: 20, b: 76 };

function graph(host, box, ax) {
  const { ctx, ui } = host;
  const pw = box.w - PAD.l - PAD.r;
  const ph = box.h - PAD.t - PAD.b;
  const X = (v) => box.x + PAD.l + ((v - ax.x.min) / (ax.x.max - ax.x.min)) * pw;
  const Y = (v) => box.y + PAD.t + ph - ((v - ax.y.min) / (ax.y.max - ax.y.min)) * ph;
  ctx.save();
  roundRect(ctx, box.x, box.y, box.w, box.h, 22);
  ctx.fillStyle = 'rgba(21,23,28,0.6)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(236,232,225,0.13)';
  ctx.fillStyle = COLORS.muted;
  ctx.font = `600 23px ${FONT.sans}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  for (let v = ax.x.min; v <= ax.x.max + 1e-9; v += ax.x.step) {
    ctx.beginPath(); ctx.moveTo(X(v), Y(ax.y.max)); ctx.lineTo(X(v), Y(ax.y.min)); ctx.stroke();
    ctx.fillText(fmt(v), X(v), Y(ax.y.min) + 38);
  }
  ctx.textAlign = 'right';
  for (let v = ax.y.min; v <= ax.y.max + 1e-9; v += ax.y.step) {
    ctx.beginPath(); ctx.moveTo(X(ax.x.min), Y(v)); ctx.lineTo(X(ax.x.max), Y(v)); ctx.stroke();
    ctx.fillText(fmt(v), X(ax.x.min) - 26, Y(v) + 8);
  }
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = GREY;
  ctx.beginPath(); ctx.moveTo(X(ax.x.min), Y(ax.y.max)); ctx.lineTo(X(ax.x.min), Y(ax.y.min)); ctx.lineTo(X(ax.x.max), Y(ax.y.min)); ctx.stroke();
  ctx.restore();
  ui.text(ax.x.label, X(ax.x.min) + pw / 2, box.y + box.h - 12, { font: `600 22px ${FONT.sans}`, color: COLORS.white, align: 'center', maxWidth: pw });
  ctx.save();
  ctx.translate(box.x + 32, box.y + PAD.t + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ui.text(ax.y.label, 0, 0, { font: `600 22px ${FONT.sans}`, color: COLORS.white, align: 'center', maxWidth: box.h - 36 });
  ctx.restore();

  const path = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); };
  return {
    X, Y, pw, ph, box,
    valueFromY: (py) => ax.y.min + ((Y(ax.y.min) - py) / ph) * (ax.y.max - ax.y.min),
    line(pts, { color = QA, width = 5.5, alpha = 1, dash = null } = {}) {
      if (pts.length < 2) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      if (dash) ctx.setLineDash(dash);
      path(pts);
      ctx.stroke();
      ctx.restore();
    },
    help(x1, y1, x2, y2) { // the dashed guide lines of rise and run
      ctx.save();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ece8e1';
      ctx.setLineDash([8, 8]);
      path([[x1, y1], [x2, y2]]);
      ctx.stroke();
      ctx.restore();
    },
    dot(x, y, { color = QA, r = 11, ring = false } = {}) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(X(x), Y(y), r, 0, Math.PI * 2);
      if (ring) { ctx.lineWidth = 4; ctx.strokeStyle = GOOD; ctx.stroke(); } else {
        ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
      }
      ctx.restore();
    },
    text(str, x, y, { color = COLORS.white, align = 'left', size = 24 } = {}) { // outlined, so it stays readable over a line
      ctx.save();
      ctx.font = `700 ${size}px ${FONT.sans}`;
      ctx.textAlign = align;
      ctx.textBaseline = 'alphabetic';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(21,23,28,0.88)';
      ctx.strokeText(str, X(x), Y(y));
      ctx.fillStyle = color;
      ctx.fillText(str, X(x), Y(y));
      ctx.restore();
    },
  };
}

// ---- scenes: a track (walking away from home) and a hill (a walk over ground that goes up and down) ------------------------------------

function track(host, box, maxD, d) {
  const { ctx, ui } = host;
  const x0 = box.x + box.w * 0.17;
  const x1 = box.x + box.w * 0.94;
  const gy = box.y + box.h * 0.46;
  const k = Math.min(1.25, box.h / 84);
  ctx.save();
  const hx = box.x + box.w * 0.03;
  const hw = 40 * k;
  ctx.beginPath();
  ctx.moveTo(hx, gy); ctx.lineTo(hx, gy - 20 * k); ctx.lineTo(hx + hw / 2, gy - 34 * k); ctx.lineTo(hx + hw, gy - 20 * k); ctx.lineTo(hx + hw, gy); ctx.closePath();
  ctx.fillStyle = '#c99a4b';
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#6d6f78';
  ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x1, gy); ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = GREY;
  ctx.fillStyle = COLORS.muted;
  ctx.font = `600 21px ${FONT.sans}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (let m = 0; m <= maxD + 1e-9; m += 2) {
    const x = x0 + (m / maxD) * (x1 - x0);
    ctx.beginPath(); ctx.moveTo(x, gy - 8); ctx.lineTo(x, gy + 8); ctx.stroke();
    ctx.fillText(fmt(m), x, gy + 33);
  }
  ctx.beginPath();
  ctx.arc(x0 + (clamp(d, 0, maxD) / maxD) * (x1 - x0), gy - 17 * k, 12.5 * k, 0, Math.PI * 2);
  ctx.fillStyle = QA;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
  ui.text('Home', hx + hw / 2, gy + 33, { font: `700 21px ${FONT.sans}`, color: COLORS.white, align: 'center' });
}

const HILL = [[24, 98], [112, 36], [252, 36], [396, 98]]; // the ground, on the page's 420 by 132 drawing
const HILL_LENS = HILL.slice(1).map((p, i) => Math.hypot(p[0] - HILL[i][0], p[1] - HILL[i][1]));
const HILL_TOTAL = HILL_LENS.reduce((s, l) => s + l, 0);
function hillAt(f) {
  let d = clamp(f, 0, 1) * HILL_TOTAL;
  for (let k = 0; k < HILL_LENS.length; k++) {
    if (d <= HILL_LENS[k] + 1e-9) { const u = d / HILL_LENS[k]; return [HILL[k][0] + (HILL[k + 1][0] - HILL[k][0]) * u, HILL[k][1] + (HILL[k + 1][1] - HILL[k][1]) * u]; }
    d -= HILL_LENS[k];
  }
  return HILL.at(-1);
}

function hill(host, box, f) {
  const { ctx, ui } = host;
  const sx = (box.w - 60) / 420; // 30 px each side, for the words Home and Park
  const sy = box.h / 132;
  const P = ([u, v]) => [box.x + 30 + u * sx, box.y + v * sy];
  ctx.save();
  ctx.beginPath();
  [...HILL, [396, 124], [24, 124]].forEach((p, i) => { const [x, y] = P(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
  ctx.closePath();
  ctx.fillStyle = '#25332a';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#6f8f6f';
  ctx.stroke();
  ctx.beginPath();
  [[4, 98], [4, 82], [14, 72], [24, 82], [24, 98]].forEach((p, i) => { const [x, y] = P(p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
  ctx.closePath();
  ctx.fillStyle = '#c99a4b';
  ctx.fill();
  const [tx, ty] = P([407, 78]);
  ctx.fillStyle = '#6f8f6f';
  ctx.fillRect(tx - 3, ty + 6 * sy, 6, 16 * sy);
  ctx.beginPath(); ctx.arc(tx, ty, 11 * sy, 0, Math.PI * 2); ctx.fill();
  const [wx, wy] = hillAt(f);
  const [px, py] = P([wx, wy - 12]);
  ctx.beginPath();
  ctx.arc(px, py, 13, 0, Math.PI * 2);
  ctx.fillStyle = QA;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
  const home = P([14, 118]);
  const park = P([404, 118]);
  ui.text('Home', home[0], home[1], { font: `700 21px ${FONT.sans}`, color: COLORS.white, align: 'center' });
  ui.text('Park', park[0], park[1], { font: `700 21px ${FONT.sans}`, color: COLORS.white, align: 'center' });
}

const scene = (host, kind, box, maxD, d) => (kind === 'hill' ? hill(host, box, d / maxD) : track(host, box, maxD, d));

// ---- the small things: a graph's thumbnail, a fare card, the cost table, a number you change, the time controls -------------------------

/** A choice drawn as a picture: the graph's letter, and its shape. Pointing at it chooses it. */
function thumb(host, box, value, pts, ax, api) {
  const { ctx, ui } = host;
  const id = `th-${value}`;
  const chosen = api.scratch.guess === value;
  const hot = ui.isHover(id);
  ctx.save();
  roundRect(ctx, box.x, box.y, box.w, box.h, 20);
  ctx.fillStyle = chosen ? 'rgba(232,185,100,0.16)' : hot ? 'rgba(255,220,140,0.1)' : 'rgba(21,23,28,0.55)';
  ctx.fill();
  ctx.lineWidth = chosen ? 4 : 2;
  ctx.strokeStyle = chosen ? COLORS.bright : 'rgba(201,168,106,0.5)';
  ctx.stroke();
  const gx = box.x + 84;
  const gy = box.y + 22;
  const gw = box.w - 84 - 26;
  const gh = box.h - 22 - 26;
  const X = (t) => gx + 14 + ((t - ax.x.min) / (ax.x.max - ax.x.min)) * (gw - 28);
  const Y = (v) => gy + gh - 12 - ((v - ax.y.min) / (ax.y.max - ax.y.min)) * (gh - 28);
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = GREY;
  ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh); ctx.stroke();
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.strokeStyle = QA;
  ctx.beginPath();
  pts.forEach(([t, v], i) => (i ? ctx.lineTo(X(t), Y(v)) : ctx.moveTo(X(t), Y(v))));
  ctx.stroke();
  ctx.restore();
  ui.text(value, box.x + 28, box.y + 72, { font: `700 54px ${FONT.sans}`, color: chosen ? COLORS.bright : COLORS.gold });
  ui.region(id, box.x, box.y, box.w, box.h, () => { api.scratch.guess = value; api.sound.select?.(); api.repaint(); });
}

const SCENE_W = 520; // the walk's picture is drawn this wide; the words or the time controls sit beside it
const SCENE_H = { hill: 150, track: 124 };
const TOP_H = 156; // the row of picture and time controls above the graph

const FARE_H = 112;
function fareCards(host, plans, x, y, w) {
  const { ctx, ui } = host;
  const gap = 16;
  const cw = (w - gap * (plans.length - 1)) / plans.length;
  plans.forEach((plan, i) => {
    const p = E.PLANS[plan];
    const cx = x + i * (cw + gap);
    ctx.save();
    roundRect(ctx, cx, y, cw, FARE_H, 18);
    ctx.fillStyle = 'rgba(32,34,40,0.7)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = plan === 'B' ? 'rgba(94,200,229,0.65)' : 'rgba(232,185,100,0.6)';
    ctx.stroke();
    ctx.restore();
    ui.text(p.name, cx + 22, y + 38, { font: `700 28px ${FONT.sans}`, color: plan === 'B' ? QB : QA });
    ui.para(sentence(p.say), cx + 22, y + 72, cw - 44, { font: `23px ${FONT.sans}`, color: COLORS.white, lineHeight: 29, maxLines: 2 });
  });
}

/** Every cost, for anyone who would rather read the numbers than the picture; the column for the distance you are at is lit. */
function costTable(host, box, kmMax, rows, km) {
  const { ctx } = host;
  const labelW = 250;
  const cw = (box.w - labelW) / (kmMax + 1);
  const rh = 34;
  ctx.save();
  roundRect(ctx, box.x + labelW + km * cw + 2, box.y - 2, cw - 4, rows.length * rh + 4, 8);
  ctx.fillStyle = 'rgba(232,185,100,0.2)';
  ctx.fill();
  ctx.textBaseline = 'middle';
  rows.forEach(([name, fn], i) => {
    const y = box.y + i * rh + rh / 2 + 1;
    ctx.font = `600 21px ${FONT.sans}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(name, box.x + 8, y);
    ctx.textAlign = 'center';
    for (let k = 0; k <= kmMax; k++) {
      ctx.font = `${k === km ? 700 : 500} 22px ${FONT.sans}`;
      ctx.fillStyle = k === km ? COLORS.bright : COLORS.white;
      ctx.fillText(String(fn(k)), box.x + labelW + k * cw + cw / 2, y);
    }
  });
  ctx.restore();
  return rows.length * rh + 4;
}

/** A number with a button each side, small enough that four sit in a row. */
function miniStepper(host, { id, x, y, w, label, value, min, max, onChange }) {
  const { ui } = host;
  ui.text(label, x + w / 2, y + 22, { font: `500 22px ${FONT.sans}`, color: COLORS.white, align: 'center', maxWidth: w });
  const bw = 66;
  const by = y + 32;
  ui.button(`${id}-less`, x, by, bw, 60, '−', () => onChange(clamp(value - 1, min, max)), { disabled: value <= min, size: 38 });
  ui.text(String(value), x + w / 2, by + 43, { font: `600 32px ${FONT.sans}`, color: COLORS.bright, align: 'center' });
  ui.button(`${id}-more`, x + w - bw, by, bw, 60, '+', () => onChange(clamp(value + 1, min, max)), { disabled: value >= max, size: 38 });
  return 92;
}

export default {
  async create(host) {
    return createLabShell(host, {
      lab: 'graphs',
      store: STORES.math,
      title: 'Graph stories',
      kicker: 'Math lab · Functions · Grade 8',
      rounds: E.ROUNDS,
      render: [renderGuess, renderTry, renderExplain],
    });

    // Play and Pause, the slider for the time, and (unless the picture already says it) the seconds, in one row 64 px high.
    // row is { x, y, w }; st is { t, playing }; setT moves the lab to a time.
    function timeRow(api, row, T, st, setT, { showTime = true } = {}) {
      const { w } = api;
      const stop = () => { st.playing = false; host.animate(false); };
      let sx = row.x;
      if (!host.reducedMotion()) {
        w.button('t-play', row.x, row.y, 150, 64, st.playing ? 'Pause' : 'Play', () => {
          if (st.playing) { stop(); host.repaint(); return; }
          if (st.t >= T) setT(0);
          st.playing = true;
          host.animate(true);
          host.repaint();
        }, { active: st.playing, size: 26 });
        sx = row.x + 150;
      }
      const trackX = sx + 40;
      const end = row.x + row.w - (showTime ? 84 : 0) - 26;
      w.slider({ id: 't-time', x: trackX, y: row.y, w: end - trackX, value: st.t, min: 0, max: T, step: 0.5, onChange: (v) => { stop(); setT(v); } });
      if (showTime) host.ui.text(`${fmt(st.t)} s`, row.x + row.w, row.y + 44, { font: `600 28px ${FONT.sans}`, color: COLORS.bright, align: 'right' });
    }

    // The coach column of "Try it" is the lab shell's; this adds what is Graph stories' own: the guess as the page words it, and Show me.
    function coachFor(api, r, c, { hint, onHint, onShow, more = [], fb = null, why = false }) {
      api.tryCoach(c, r, { guess: guessWord(r, api.scratch.guess), hint, onHint, buttons: [['t-show', 'Show me', onShow], ...more], fb, why });
    }

    // ---- step 1: Guess ----------------------------------------------------------------------------------------------------------------

    function renderGuess(r, api) {
      return api.guessStep(r, api, {
        label: r.kind === 'match' ? (v, text) => `Graph ${v}: ${text}` : null,
        stage: (a, w) => guessStage(r, api, a, w),
      });
    }

    function guessStage(r, api, a, w) {
      const ax = r.axes;
      if (r.kind === 'match') {
        const isHill = r.scene === 'hill';
        const sh = isHill ? SCENE_H.hill : SCENE_H.track;
        scene(host, r.scene, { x: a.x, y: a.y, w: SCENE_W, h: sh }, ax.y.max, 0);
        const words = `The graph will show time across the bottom and ${isHill ? 'how far she has walked' : 'how far from home he is'} up the side. Pick the graph that fits the story.`;
        w.para(words, a.x + SCENE_W + 28, a.y + 6, a.w - SCENE_W - 28, { size: 23, color: COLORS.cream, lh: 30, maxLines: 5 });
        const top = a.y + sh + 12;
        const gap = 14;
        const cw = (a.w - gap) / 2;
        const ch = (a.y + a.h - top - gap) / 2;
        r.options.forEach(([v, , pts], i) => thumb(host, { x: a.x + (i % 2) * (cw + gap), y: top + Math.floor(i / 2) * (ch + gap), w: cw, h: ch }, v, pts, ax, api));
        return;
      }
      if (r.kind === 'rate') {
        const A = r.walkers.ana.pts;
        const B = r.walkers.ben.pts;
        const words = `${E.words(A).replace(/the line/g, "Ana's line")} ${E.words(B).replace(/the line/g, "Ben's line")}`;
        const wh = w.paraHeight(words, a.w, { size: 22, lh: 29, maxLines: 4 });
        const g = graph(host, { x: a.x, y: a.y, w: a.w, h: a.h - wh - 12 }, ax);
        g.line(A);
        g.line(B, { color: QB });
        g.text('Ana', 4.15, 7.85, { color: QA });
        g.text('Ben', 7.85, 7.0, { color: QB, align: 'right' });
        w.para(words, a.x, a.y + a.h - wh + 4, a.w, { size: 22, color: COLORS.cream, lh: 29, maxLines: 4 });
        return;
      }
      if (r.kind === 'draw') {
        const sh = 104;
        track(host, { x: a.x, y: a.y, w: a.w, h: sh }, ax.y.max, 0);
        graph(host, { x: a.x, y: a.y + sh + 10, w: a.w, h: a.h - sh - 10 }, ax);
        return;
      }
      const plans = r.kind === 'compare' ? ['A', 'B'] : ['A'];
      fareCards(host, plans, a.x, a.y, a.w);
      graph(host, { x: a.x, y: a.y + FARE_H + 12, w: a.w, h: a.h - FARE_H - 12 }, ax);
    }

    // ---- step 2: Try it ---------------------------------------------------------------------------------------------------------------

    function renderTry(r, api) {
      if (r.kind === 'match') return tryMatch(r, api);
      if (r.kind === 'rate') return tryRate(r, api);
      if (r.kind === 'draw') return tryDraw(r, api);
      return tryFare(r, api);
    }

    // Watch a walk and see the graph drawn as it happens.
    function tryMatch(r, api) {
      const { ui } = host;
      const ax = r.axes;
      const T = ax.x.max;
      const truth = r.truth;
      const isHill = r.scene === 'hill';
      const guess = api.scratch.guess;
      const wrong = guess !== r.answer;
      const guessOpt = opt(r, guess);
      const st = { t: 0, playing: false };
      let fb = null;
      let why = false;
      let hint = false;

      function setT(t) {
        st.t = clamp(t, 0, T);
        if (st.t >= T && !why) {
          const lines = [`The gold line is the real graph. ${E.words(truth)}`];
          if (isHill) lines.push('The path goes up and down, but the line is straight: she walks the same distance every second.');
          lines.push(wrong
            ? `You guessed Graph ${guess}: ${guessOpt[1].toLowerCase()}. That is the grey dashed line. It does not match the walk.`
            : `Your guess, Graph ${guess}, matches the walk.`);
          fb = { tone: 'good', title: 'You watched the whole walk', text: lines.join(' ') };
          why = true;
        }
        host.repaint();
      }

      return {
        coach: (c) => coachFor(api, r, c, { hint, onHint: () => { hint = true; host.repaint(); }, onShow: () => { st.playing = false; host.animate(false); setT(T); }, fb, why }),
        stage(a) {
          const sh = isHill ? SCENE_H.hill : SCENE_H.track;
          const d = E.valueAt(truth, st.t);
          scene(host, r.scene, { x: a.x, y: a.y, w: SCENE_W, h: sh }, ax.y.max, d);
          // beside the picture: where the walk is, and the time controls
          const rx = a.x + SCENE_W + 28;
          const rw = a.w - SCENE_W - 28;
          ui.text(`Time ${fmt(st.t)} s`, rx, a.y + 38, { font: `600 34px ${FONT.sans}`, color: COLORS.bright, maxWidth: rw });
          ui.text(`${isHill ? 'Walked' : 'Distance from home'} ${metres(d)}`, rx, a.y + 76, { font: `600 26px ${FONT.sans}`, color: COLORS.white, maxWidth: rw });
          timeRow(api, { x: rx, y: a.y + 90, w: rw }, T, st, setT, { showTime: false });
          const gy = a.y + TOP_H + 12;
          const g = graph(host, { x: a.x, y: gy, w: a.w, h: a.y + a.h - gy }, ax);
          if (wrong) g.line(guessOpt[2], { color: GREY, width: 4.5, dash: [14, 10] });
          g.line(truth.filter((p) => p[0] < st.t).concat([[st.t, d]]));
          g.dot(st.t, d);
        },
        tick(dt) {
          if (!st.playing) return;
          setT(st.t + dt * SPEED);
          if (st.t >= T) { st.playing = false; host.animate(false); }
        },
        destroy() { st.playing = false; },
      };
    }

    // Measure how steep a line is: rise over run, between two times, for two walkers.
    function tryRate(r, api) {
      const { ui } = host;
      const { w } = api;
      const ax = r.axes;
      const W2 = r.walkers;
      const st = { who: 'ana', t1: 0, t2: 2 };
      const measured = { ana: false, ben: false };
      const last = {};
      let fb = null;
      let why = false;
      let hint = false;
      const clampT = () => {
        const m = W2[st.who].pts.at(-1)[0];
        if (st.t2 > m) st.t2 = m;
        if (st.t1 >= st.t2) st.t1 = Math.max(0, st.t2 - 1);
      };
      function measure() {
        const wk = W2[st.who];
        const m = E.rateBetween(wk.pts, st.t1, st.t2);
        const lines = [
          `${wk.name} is ${metres(m.d1)} from home at ${fmt(m.t1)} s and ${metres(m.d2)} at ${fmt(m.t2)} s.`,
          `Rise (how far up): ${fmt(m.rise)} m. Run (how long): ${fmt(m.run)} s.`,
          `Rise ÷ run = ${fmt(m.rise)} ÷ ${fmt(m.run)} = ${fmt(m.rate)} metres each second.`,
        ];
        const prev = last[st.who];
        if (prev && (prev.t1 !== m.t1 || prev.t2 !== m.t2) && prev.rate === m.rate) lines.push('That is the same speed again. On a straight line, any two points give the same rate.');
        last[st.who] = m;
        measured[st.who] = true;
        if (measured.ana && measured.ben) {
          lines.push(`You have measured both walkers: Ana ${fmt(E.rateBetween(W2.ana.pts, 0, 4).rate)} m each second, Ben ${fmt(E.rateBetween(W2.ben.pts, 0, 8).rate)} m each second. The steeper line is the faster walker.`);
          fb = { tone: 'good', title: 'Measured', text: lines.join(' ') };
          why = true;
        } else fb = { tone: 'info', title: 'Measured', text: lines.join(' ') };
        host.repaint();
      }
      const setTimes = (a, b) => { st.t1 = a; st.t2 = b; clampT(); measure(); };
      measure();

      return {
        coach: (c) => coachFor(api, r, c, { hint, onHint: () => { hint = true; host.repaint(); }, onShow: () => { st.who = 'ben'; setTimes(0, 4); }, fb, why }),
        stage(a) {
          ui.text('Which walker?', a.x, a.y + 42, { font: `600 26px ${FONT.sans}`, color: COLORS.white });
          w.segmented({
            id: 't-who', x: a.x + 230, y: a.y, w: 420, h: 60, size: 28,
            options: [{ value: 'ana', label: 'Ana' }, { value: 'ben', label: 'Ben' }],
            value: st.who,
            onPick: (v) => { st.who = v; clampT(); measure(); },
          });
          const rows = 2 * 64 + 10;
          const gy = a.y + 72;
          const gh = a.h - 72 - 8 - rows - 8;
          const g = graph(host, { x: a.x, y: gy, w: a.w, h: gh }, ax);
          const wk = W2[st.who];
          const m = E.rateBetween(wk.pts, st.t1, st.t2);
          const color = wk.color === 'b' ? QB : QA;
          g.line(W2.ana.pts, { color: QA, width: st.who === 'ana' ? 5.5 : 3.5, alpha: st.who === 'ana' ? 1 : 0.55 });
          g.line(W2.ben.pts, { color: QB, width: st.who === 'ben' ? 5.5 : 3.5, alpha: st.who === 'ben' ? 1 : 0.55 });
          g.text('Ana', 4.15, 7.85, { color: QA });
          g.text('Ben', 7.85, 7.0, { color: QB, align: 'right' });
          g.help(m.t1, m.d1, m.t2, m.d1);
          g.help(m.t2, m.d1, m.t2, m.d2);
          g.text(`run ${fmt(m.run)} s`, (m.t1 + m.t2) / 2, m.d1 < 0.8 ? m.d1 + 0.7 : m.d1 - 0.45, { align: 'center' });
          const nearEdge = g.X(m.t2) > g.box.x + g.box.w - 200;
          g.text(`rise ${fmt(m.rise)} m`, nearEdge ? m.t2 - 0.15 : m.t2 + 0.15, (m.d1 + m.d2) / 2, { align: nearEdge ? 'right' : 'left' });
          g.dot(m.t1, m.d1, { color });
          g.dot(m.t2, m.d2, { color });
          const sy = gy + gh + 8;
          w.stepper({ id: 't-from', x: a.x, y: sy, label: 'From time (seconds)', value: st.t1, min: 0, max: 7, w: 640, onChange: (v) => { st.t1 = v; if (st.t2 <= st.t1) st.t2 = st.t1 + 1; clampT(); measure(); } });
          w.stepper({ id: 't-to', x: a.x, y: sy + 74, label: 'To time (seconds)', value: st.t2, min: 1, max: 8, w: 640, onChange: (v) => { st.t2 = v; if (st.t1 >= st.t2) st.t1 = st.t2 - 1; clampT(); measure(); } });
          // which walkers you have measured: the lab goes on when both are
          [['ana', 'Ana'], ['ben', 'Ben']].forEach(([k, name], i) => {
            ui.check(a.x + 700, sy + 30 + i * 74, 17, measured[k], { color: k === 'ben' ? QB : QA });
            ui.text(`${name} measured`, a.x + 732, sy + 40 + i * 74, { font: `24px ${FONT.sans}`, color: measured[k] ? COLORS.white : COLORS.muted });
          });
        },
      };
    }

    // Make Leo's graph: four dots to move up and down, a check, and a walk that follows your line.
    function tryDraw(r, api) {
      const { ui } = host;
      const { w } = api;
      const ax = r.axes;
      const times = r.times;
      const vals = times.map(() => 0);
      const st = { t: 0, playing: false };
      let fb = null;
      let why = false;
      let hint = false;
      let checked = false;

      const forget = () => { if (checked) { fb = null; why = false; checked = false; } };
      function setVal(i, v) {
        vals[i] = clamp(Math.round(v), ax.y.min, ax.y.max);
        forget();
        host.repaint();
      }
      function setT(t) { st.t = clamp(t, 0, ax.x.max); host.repaint(); }
      const check = () => {
        const res = E.checkDraw(vals);
        checked = true;
        if (res.ok) { fb = { tone: 'good', title: 'That is the graph', text: [...res.lines, 'Up is walking away, flat is standing still, down is coming home.'].join(' ') }; why = true; } else { fb = { tone: 'try', title: 'Not yet', text: res.lines.join(' ') }; why = false; }
        host.repaint();
      };
      const startOver = () => { vals.fill(0); fb = null; why = false; checked = false; host.repaint(); };

      return {
        coach: (c) => coachFor(api, r, c, {
          hint, onHint: () => { hint = true; host.repaint(); },
          onShow: () => { r.want.forEach((v, i) => { vals[i] = v; }); forget(); host.repaint(); },
          more: [['t-check', 'Check my graph', check, { active: true }], ['t-again', 'Start over', startOver]],
          fb, why,
        }),
        stage(a) {
          const GH = a.h - 242; // what is left under the graph: its words, four numbers, and a row with a strip of track and the time controls
          const g = graph(host, { x: a.x, y: a.y, w: a.w, h: GH }, ax);
          const pts = E.leoPoints(vals);
          g.line(pts);
          const d = E.valueAt(pts, st.t);
          if (st.t > 0) g.dot(st.t, d, { r: 9 });
          times.forEach((t, i) => {
            const id = `t-h${i}`;
            const cx = g.X(t);
            const cy = g.Y(vals[i]);
            const lit = ui.isHover(id) || ui.isPressed(id);
            const { ctx } = host;
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, lit ? 19 : 16, 0, Math.PI * 2);
            ctx.fillStyle = lit ? '#fff0b8' : QA;
            ctx.fill();
            ctx.lineWidth = 4;
            ctx.strokeStyle = INK;
            ctx.stroke();
            ctx.restore();
            ui.region(id, cx - 38, cy - 38, 76, 76, null, { onDrag: (e) => setVal(i, g.valueFromY(e.py)) });
          });
          w.para(E.words(pts), a.x, a.y + GH + 8, a.w, { size: 21, color: COLORS.cream, lh: 27, maxLines: 2 });
          const gap = 12;
          const cw = (a.w - gap * (times.length - 1)) / times.length;
          const sy = a.y + GH + 8 + 58 + 6;
          times.forEach((t, i) => miniStepper(host, { id: `t-v${i}`, x: a.x + i * (cw + gap), y: sy, w: cw, label: `At ${t} seconds (m)`, value: vals[i], min: ax.y.min, max: ax.y.max, onChange: (v) => setVal(i, v) }));
          // Play your graph: Leo walks it on the track, and the time controls sit beside the track
          const by = a.y + a.h - 70;
          track(host, { x: a.x, y: by, w: 440, h: 70 }, ax.y.max, d);
          timeRow(api, { x: a.x + 470, y: by + 3, w: a.w - 470 }, ax.x.max, st, setT);
        },
        tick(dt) {
          if (!st.playing) return;
          setT(st.t + dt * SPEED);
          if (st.t >= ax.x.max) { st.playing = false; host.animate(false); }
        },
        destroy() { st.playing = false; },
      };
    }

    // A start fee plus a rate (one plan), and two plans whose lines cross.
    function tryFare(r, api) {
      const { ui } = host;
      const { w } = api;
      const ax = r.axes;
      const compare = r.kind === 'compare';
      const lineA = range(0, 8).map((k) => [k, E.cost('A', k)]);
      const lineB = range(0, 8).map((k) => [k, E.cost('B', k)]);
      let km = 0;
      let fb = null;
      let why = false;
      let hint = false;

      function setKm(v) {
        km = clamp(v, 0, 8);
        if (km === r.goalKm) {
          const guess = api.scratch.guess;
          const a = E.cost('A', km);
          const b = E.cost('B', km);
          const first = compare
            ? `At ${km} km, Plan A costs $${a} and Plan B costs $${b}. ${E.cheaper(km) === 'same' ? 'They cost the same.' : `Plan ${E.cheaper(km)} is cheaper.`}`
            : `At ${km} km: $3 to start, plus ${km} × $2 = $${a}.`;
          const lines = compare
            ? [first, 'Where the lines cross, both plans cost the same.', guess === r.answer ? `Your guess for 6 km was right: ${optionLabel(r, guess)}.` : `You guessed ${optionLabel(r, guess)} for 6 km. Plan A costs $${E.cost('A', 6)} and Plan B $${E.cost('B', 6)}.`]
            : [first, guess === r.answer ? 'Your guess was right.' : `You guessed ${optionLabel(r, guess)}. Now you can see why it is $${r.answer}.`];
          fb = { tone: 'good', title: compare ? 'Found it' : `You reached ${km} km`, text: lines.join(' ') };
          why = true;
        } else fb = null;
        host.repaint();
      }

      const readout = () => {
        const a = E.cost('A', km);
        const b = E.cost('B', km);
        if (!compare) return `At ${km} km: $3 to start, plus ${km} × $2 = $${a}.`;
        const c = E.cheaper(km);
        return `At ${km} km, Plan A costs $${a} and Plan B costs $${b}. ${c === 'same' ? 'They cost the same.' : `Plan ${c} is cheaper.`}`;
      };

      return {
        coach: (c) => coachFor(api, r, c, { hint, onHint: () => { hint = true; host.repaint(); }, onShow: () => setKm(r.goalKm), fb, why }),
        stage(a) {
          fareCards(host, compare ? ['A', 'B'] : ['A'], a.x, a.y, a.w);
          const rows = [['Distance (km)', (k) => k], ['Plan A cost ($)', (k) => E.cost('A', k)]];
          if (compare) rows.push(['Plan B cost ($)', (k) => E.cost('B', k)]);
          const tableH = rows.length * 34 + 4;
          const gy = a.y + FARE_H + 10;
          const gh = a.h - FARE_H - 10 - 8 - 40 - 8 - 64 - 8 - tableH;
          const g = graph(host, { x: a.x, y: gy, w: a.w, h: gh }, ax);
          const costA = E.cost('A', km);
          g.line(lineA);
          if (compare) g.line(lineB, { color: QB });
          if (!compare) {
            g.dot(0, 3, { ring: true, r: 10 });
            g.text('start: $3', 0.2, 8.2, { color: QA });
            g.help(0, 3, 1, 3);
            g.help(1, 3, 1, 5);
            g.text('+$2', 1.2, 3.6);
          } else {
            g.text('Plan A', 5.2, 11.0, { color: QA });
            g.text('Plan B', 5.6, 19.0, { color: QB });
            if (km === E.equalAt()) g.dot(km, costA, { ring: true, r: 14 });
          }
          g.dot(km, costA);
          if (compare) g.dot(km, E.cost('B', km), { color: QB });
          let y = gy + gh + 8;
          ui.text(readout(), a.x, y + 31, { font: `600 26px ${FONT.sans}`, color: COLORS.white, maxWidth: a.w });
          y += 48;
          w.stepper({ id: 't-km', x: a.x, y, label: 'Kilometres', value: km, min: 0, max: 8, w: 560, onChange: setKm });
          y += 72;
          costTable(host, { x: a.x, y, w: a.w }, 8, rows, km);
        },
      };
    }

    // ---- step 3: Explain -------------------------------------------------------------------------------------------------------------

    function renderExplain(r, api) {
      return api.explainStep(r, api, { legend: E.EXPLAIN_LEGEND, recap: recapOf(r, api.scratch.guess) });
    }

    function recapOf(r, g) {
      if (g == null) return '';
      const ok = g === r.answer;
      if (r.kind === 'match') return ok ? `Your guess was right: Graph ${g}.` : `You guessed Graph ${g}. The right graph is Graph ${r.answer}: ${optionLabel(r, r.answer).toLowerCase()}.`;
      if (r.kind === 'rate') return ok ? `Your guess was right: Ana walks ${optionLabel(r, g)}.` : `You guessed ${optionLabel(r, g)}. Ana walks ${fmt(E.rateBetween(r.walkers.ana.pts, 0, 4).rate)} metres each second.`;
      if (r.kind === 'draw') return ok ? `Your guess was right: ${optionLabel(r, g)}.` : `You guessed ${optionLabel(r, g)}. After 5 seconds Leo is ${fmt(E.valueAt(E.leoPoints(E.LEO), 5))} metres from home.`;
      if (r.kind === 'rule') return ok ? `Your guess was right: ${optionLabel(r, g)}.` : `You guessed ${optionLabel(r, g)}. A 5 km ride costs $${E.cost('A', 5)}.`;
      return ok ? `Your guess was right: ${optionLabel(r, g)}.` : `You guessed ${optionLabel(r, g)}. For 6 km, Plan A costs $${E.cost('A', 6)} and Plan B costs $${E.cost('B', 6)}.`;
    }
  },
};
