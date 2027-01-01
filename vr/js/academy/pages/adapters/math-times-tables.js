// "Multiplication trainer" (math/times-tables on the Academy site) as a floating panel. The questions, scoring, mastery and speed round are the
// page's own engine (vendor/math-times-tables/engine.js); this follows math/times-tables/app.js. It is a trainer, not a lab with rounds: pick
// the tables, answer on the keypad (practice, challenge or a 60 second speed round), and look at the chart of every fact. Progress is kept on
// this device only and nothing is sent anywhere: the panel and the page share one set of numbers (progress.js).

import '../vendor/math-times-tables/engine.js';
import { COLORS, FONT, roundRect } from '../../ui.js';
import { TRAINER, createSharedState, takeEarlier } from '../progress.js';

const E = globalThis.HiveTimes;
const T = E.TABLES; // 12
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const MODES = [['practice', 'Practice'], ['challenge', 'Challenge'], ['speed', 'Speed']];

export default {
  async create(host) {
    const { ui, ctx } = host;
    const kept = createSharedState({ key: TRAINER, earlier: takeEarlier(`academy.page.${host.id}.state`) });
    const state = load();
    let view = 'practice'; // 'practice' or 'chart'
    let phase = 'ask'; // ask, feedback, timeup or empty
    let current = null;
    let shownAt = 0;
    let hinted = false;
    let typed = '';
    let note = '';
    let resetArmed = false;
    let heat = false; // chart colours: the product (false) or how you have done (true)
    const chart = { selected: null, lock: null };
    const speed = { running: false, startedAt: null, round: 0, advanceAt: 0, limit: E.SPEED_MS };

    function load() {
      const s = kept.get() ?? {};
      let tables = E.clampTables(s.tables);
      if (!tables.length) tables = range(1, T);
      const facts = {};
      Object.keys(s.facts ?? {}).forEach((k) => {
        const [a, b] = String(k).split('x').map(Number);
        if (a >= 1 && a <= T && b >= 1 && b <= T) facts[E.key(a, b)] = E.factOf(s.facts, a, b);
      });
      const recent = (Array.isArray(s.recent) ? s.recent : []).filter((r) => r && r.a >= 1 && r.a <= T && r.b >= 1 && r.b <= T).slice(0, 5)
        .map((r) => ({ a: r.a | 0, b: r.b | 0, given: r.given | 0, ok: !!r.ok, ms: Math.max(0, Number(r.ms) || 0) }));
      return { tables, mode: s.mode === 'challenge' || s.mode === 'speed' ? s.mode : 'practice', score: Math.max(0, s.score | 0), streak: Math.max(0, s.streak | 0), bestSpeed: Math.max(0, s.bestSpeed | 0), facts, recent };
    }
    const save = () => kept.set({ tables: state.tables, mode: state.mode, score: state.score, streak: state.streak, bestSpeed: state.bestSpeed, facts: state.facts, recent: state.recent });

    // ---- the flow, as on the page ----------------------------------------------------------------------------------------------------

    function stopSpeed(record) {
      if (record && speed.running) state.bestSpeed = E.bestSpeed(state.bestSpeed, speed.round, true);
      speed.running = false;
      speed.startedAt = null;
      speed.advanceAt = 0;
      host.animate(false);
    }
    function startSpeed() {
      stopSpeed(false);
      if (!state.tables.length) { phase = 'empty'; current = null; host.repaint(); return; }
      speed.running = true;
      speed.startedAt = host.now();
      speed.round = 0;
      host.animate(true);
      newQuestion();
    }
    function endSpeed() {
      const round = speed.round;
      stopSpeed(true);
      phase = 'timeup';
      typed = '';
      note = `Time is up. This round: ${E.formatScore(round)}. Best: ${E.formatScore(state.bestSpeed)}.`;
      save();
      host.sound.success?.();
      host.repaint();
    }
    function newQuestion(fixed) {
      speed.advanceAt = 0;
      if (!state.tables.length) { current = null; phase = 'empty'; host.repaint(); return; }
      if (state.mode === 'speed' && !speed.running) { phase = 'timeup'; host.repaint(); return; }
      hinted = false;
      typed = '';
      note = '';
      current = fixed ? { a: fixed.a, b: fixed.b, key: fixed.key, fromChart: true } : E.pickQuestion({ tables: state.tables, facts: state.facts, mode: state.mode, lastKey: current ? current.key : '' });
      shownAt = host.now();
      phase = 'ask';
      host.repaint();
    }
    function submit() {
      if (phase === 'feedback') { newQuestion(); return; }
      if (phase === 'timeup' && state.mode === 'speed') { startSpeed(); return; }
      if (phase !== 'ask' || !current) return;
      if (state.mode === 'speed' && speed.running && E.speedEnded(speed.startedAt, host.now(), speed.limit)) { endSpeed(); return; }
      if (!typed) { note = 'Type an answer first.'; host.repaint(); return; }
      const given = Number(typed);
      const ms = Math.round(Math.max(0, host.now() - shownAt));
      const correct = given === current.a * current.b;
      const scored = E.scoreAnswer({ correct, ms, streak: state.streak, score: state.score, mode: state.mode, hinted });
      state.score = scored.score;
      state.streak = scored.streak;
      state.facts = E.applyResult(state.facts, current, { correct, fast: scored.fast, ms });
      state.recent = E.pushRecent(state.recent, { a: current.a, b: current.b, given, ok: correct, ms }, 5);
      if (state.mode === 'speed' && speed.running) speed.round += Math.max(0, scored.delta);
      const product = current.a * current.b;
      current.ok = correct;
      note = correct ? `Yes. ${current.a} × ${current.b} = ${product}.` : `The answer is ${product}. You answered ${given}.`;
      save();
      phase = 'feedback';
      if (correct) host.sound.success?.(); else host.sound.wrong?.();
      if (state.mode === 'speed' && speed.running) speed.advanceAt = host.now() + 800;
      host.repaint();
    }
    function pushDigit(d) { if (phase === 'ask' && typed.length < 3) { typed += d; host.repaint(); } }
    function backspace() { if (phase === 'ask') { typed = typed.slice(0, -1); host.repaint(); } }
    function hint() {
      if (state.mode !== 'practice' || phase !== 'ask' || !current || hinted) return;
      hinted = true;
      note = `${current.b} groups of ${current.a}.`;
      host.repaint();
    }
    function setMode(mode) {
      resetArmed = false;
      if (mode === 'speed') { if (speed.running) return; state.mode = 'speed'; save(); startSpeed(); return; }
      if (speed.running) stopSpeed(true);
      state.mode = mode;
      save();
      newQuestion();
    }
    function toggleTable(n) {
      resetArmed = false;
      const i = state.tables.indexOf(n);
      if (i >= 0) state.tables.splice(i, 1); else state.tables.push(n);
      state.tables = E.clampTables(state.tables);
      save();
      if (!state.tables.length) { if (speed.running) stopSpeed(true); current = null; phase = 'empty'; host.repaint(); return; }
      if (phase === 'empty') { if (state.mode === 'speed') startSpeed(); else newQuestion(); return; }
      if (current && !state.tables.includes(current.a) && phase === 'ask') newQuestion(); else host.repaint();
    }
    function resetProgress() {
      if (!resetArmed) { resetArmed = true; host.repaint(); return; }
      resetArmed = false;
      Object.assign(state, { score: 0, streak: 0, bestSpeed: 0, facts: {}, recent: [] });
      speed.round = 0;
      save();
      host.repaint();
    }

    // ---- drawing ---------------------------------------------------------------------------------------------------------------------

    const label = (text, x, y) => ui.text(text.toUpperCase(), x, y, { font: `600 19px ${FONT.sans}`, color: COLORS.gold, spacing: 3 });

    function drawLeft(a) {
      const lw = 560;
      label('Mode', a.x, a.y + 18);
      const bw = (lw - 20) / 3;
      MODES.forEach(([m, name], i) => ui.button(`t-mode-${m}`, a.x + i * (bw + 10), a.y + 30, bw, 60, name, () => setMode(m), { active: state.mode === m, size: 23 }));
      label('Times tables', a.x, a.y + 126);
      const tw = (lw - 30) / 4;
      range(1, T).forEach((n, i) => ui.button(`t-table-${n}`, a.x + (i % 4) * (tw + 10), a.y + 140 + Math.floor(i / 4) * 66, tw, 56, `${n}×`, () => toggleTable(n), { active: state.tables.includes(n), size: 24 }));
      const sy = a.y + 358;
      [['Score', E.formatScore(state.score)], ['Streak', String(state.streak)], ['Best speed', E.formatScore(state.bestSpeed)]].forEach(([name, v], i) => {
        const x = a.x + i * 190;
        ui.text(v, x, sy + 36, { font: `600 40px ${FONT.sans}`, color: i === 1 && state.streak ? COLORS.bright : COLORS.white });
        ui.text(name.toUpperCase(), x, sy + 64, { font: `600 17px ${FONT.sans}`, color: COLORS.muted, spacing: 2 });
      });
      const sum = E.masterySummary(state.facts);
      const prog = E.progressCount(state.facts);
      ui.para(`${sum.mastered} of 12 tables mastered. ${sum.progress} in progress. ${sum.fresh} not started.`, a.x, sy + 112, lw, { font: `23px ${FONT.sans}`, color: COLORS.white, lineHeight: 30, maxLines: 2 });
      ctx.save();
      roundRect(ctx, a.x, sy + 176, lw, 18, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
      roundRect(ctx, a.x, sy + 176, Math.max(12, (lw * prog.pct) / 100), 18, 9);
      ctx.fillStyle = COLORS.gold;
      ctx.fill();
      ctx.restore();
      ui.text(`${prog.done} of ${prog.total} facts tried (${prog.pct}%)`, a.x, sy + 222, { font: `21px ${FONT.sans}`, color: COLORS.muted, maxWidth: lw });
      label('Your last answers', a.x, sy + 258);
      state.recent.slice(0, 4).forEach((r, i) => {
        ui.text(`${r.a} × ${r.b} = ${r.a * r.b}${r.ok ? '' : `  (you said ${r.given})`}`, a.x, sy + 290 + i * 30, { font: `22px ${FONT.sans}`, color: r.ok ? COLORS.good : COLORS.bad, maxWidth: lw - 110 });
        ui.text(E.formatMs(r.ms), a.x + lw, sy + 290 + i * 30, { font: `22px ${FONT.sans}`, color: COLORS.muted, align: 'right' });
      });
      if (!state.recent.length) ui.text('Answer a question to see it here.', a.x, sy + 290, { font: `22px ${FONT.sans}`, color: COLORS.muted });
    }

    function drawPractice(rx, rw, a) {
      const left = speed.running ? E.speedRemaining(speed.startedAt, host.now(), speed.limit) : 0;
      const tag = state.mode === 'speed' ? 'Speed round' : current?.fromChart ? 'From the chart' : 'Random question';
      ui.text(current && phase !== 'empty' ? tag : 'Choose a table', rx, a.y + 130, { font: `600 24px ${FONT.sans}`, color: COLORS.gold });
      if (state.mode === 'speed' && speed.running) {
        ui.text(E.formatClock(left), rx + rw, a.y + 134, { font: `600 44px ${FONT.sans}`, color: left < 10000 ? COLORS.bad : COLORS.bright, align: 'right' });
        ctx.save();
        roundRect(ctx, rx, a.y + 150, rw, 12, 6);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fill();
        roundRect(ctx, rx, a.y + 150, Math.max(8, (rw * left) / speed.limit), 12, 6);
        ctx.fillStyle = left < 10000 ? COLORS.bad : COLORS.gold;
        ctx.fill();
        ctx.restore();
      }
      if (!current || phase === 'empty') {
        ui.text('Choose at least one times table.', rx + rw / 2, a.y + 300, { font: `600 40px ${FONT.serif}`, color: COLORS.muted, align: 'center' });
        return;
      }
      const mark = phase === 'feedback' ? String(current.a * current.b) : phase === 'timeup' ? '?' : typed || '?';
      const color = phase === 'feedback' ? (current.ok ? COLORS.good : COLORS.bad) : typed ? COLORS.bright : COLORS.muted;
      const eq = `${current.a} × ${current.b} = `;
      ctx.save();
      ctx.font = `600 112px ${FONT.sans}`;
      const ew = ctx.measureText(eq).width;
      const mw = ctx.measureText(mark === '?' || !mark ? '?' : mark).width;
      ctx.restore();
      const ex = rx + (rw - ew - Math.max(mw, 120)) / 2;
      ui.text(eq, ex, a.y + 280, { font: `600 112px ${FONT.sans}`, color: COLORS.white });
      ui.text(mark, ex + ew, a.y + 280, { font: `600 112px ${FONT.sans}`, color });
      ui.text(note, rx, a.y + 340, { font: `600 28px ${FONT.sans}`, color: phase === 'feedback' ? (current.ok ? COLORS.good : COLORS.bad) : COLORS.cream, maxWidth: rw });
      // the keypad
      const kw = 180;
      const kh = 76;
      const kx = rx + 20;
      const ky = a.y + 366;
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', phase === 'feedback' ? 'Next' : phase === 'timeup' ? 'Start' : 'Check'];
      keys.forEach((k, i) => {
        const id = k === '⌫' ? 't-back' : /\d/.test(k) ? `t-key-${k}` : 't-enter';
        const onTap = k === '⌫' ? backspace : /\d/.test(k) ? () => pushDigit(k) : submit;
        ui.button(id, kx + (i % 3) * (kw + 12), ky + Math.floor(i / 3) * (kh + 10), kw, kh, k, onTap, { active: !/\d|⌫/.test(k), disabled: phase === 'empty', size: /\d|⌫/.test(k) ? 38 : 26 });
      });
      // the other buttons
      const ox = kx + 3 * (kw + 12) + 24;
      const ow = rx + rw - ox;
      if (state.mode === 'practice') ui.button('t-hint', ox, ky, ow, 70, 'Hint', hint, { disabled: phase !== 'ask' || hinted, size: 26 });
      ui.button('t-new', ox, ky + 84, ow, 70, phase === 'timeup' ? 'Try again' : 'New question', () => (phase === 'timeup' ? startSpeed() : newQuestion()), { size: 24 });
    }

    function drawChart(rx, rw, a) {
      const cw = 62;
      const ch = 43;
      const gx = rx + cw;
      const gy = a.y + 84 + ch;
      const hot = (n, axis) => (chart.lock && chart.lock.axis === axis && chart.lock.n === n) || (chart.selected && (axis === 'row' ? chart.selected.a === n : chart.selected.b === n));
      range(1, T).forEach((n) => {
        [['col', gx + (n - 1) * cw, a.y + 84], ['row', rx, gy + (n - 1) * ch]].forEach(([axis, x, y]) => {
          const act = E.chartHeaderAction(axis, n);
          const id = `t-head-${axis}-${n}`;
          const lit = hot(n, axis) || ui.isHover(id);
          ctx.save();
          roundRect(ctx, x + 2, y + 2, cw - 4, ch - 4, 12);
          ctx.fillStyle = lit ? '#6C5937' : '#3D3F45';
          ctx.fill();
          ctx.lineWidth = lit ? 3 : 2;
          ctx.strokeStyle = lit ? COLORS.bright : '#C9A86A';
          ctx.stroke();
          ctx.restore();
          ui.text(String(n), x + cw / 2, y + ch / 2 + 8, { font: `600 22px ${FONT.sans}`, color: lit ? '#FBEFD2' : COLORS.white, align: 'center' });
          ui.region(id, x, y, cw, ch, () => { chart.lock = chart.lock && chart.lock.axis === axis && chart.lock.n === n ? null : { axis, n, label: act.label }; host.repaint(); });
        });
      });
      let hoverCell = chart.selected;
      range(1, T).forEach((r) => range(1, T).forEach((c) => {
        const id = `t-cell-${r}-${c}`;
        const x = gx + (c - 1) * cw;
        const y = gy + (r - 1) * ch;
        let bg;
        let fg;
        let text;
        if (heat) {
          const cell = E.heatCell(state.facts, r, c);
          if (!cell.attempts) { bg = '#2a2824'; fg = '#e4dccb'; text = '–'; } else {
            const fast = cell.accuracy >= 0.999 && cell.avgMs != null && cell.avgMs < E.FAST_MS && cell.attempts >= 2;
            bg = fast ? '#e2b768' : cell.accuracy >= 0.8 ? '#2d6a3e' : cell.accuracy >= 0.5 ? '#8a5a14' : '#7a3030';
            fg = E.inkOn(bg);
            text = String(Math.round(cell.accuracy * 100));
          }
        } else { const p = E.productColor(r * c); bg = p.hex; fg = p.text; text = String(r * c); }
        const sel = chart.selected && chart.selected.a === r && chart.selected.b === c;
        const cross = (chart.lock && ((chart.lock.axis === 'row' && chart.lock.n === r) || (chart.lock.axis === 'col' && chart.lock.n === c))) || (chart.selected && (chart.selected.a === r || chart.selected.b === c));
        if (ui.isHover(id)) hoverCell = { a: r, b: c };
        ctx.save();
        roundRect(ctx, x + 2, y + 2, cw - 4, ch - 4, 6);
        ctx.fillStyle = bg;
        ctx.fill();
        if (cross && !sel) { ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke(); }
        if (sel || ui.isHover(id)) { ctx.lineWidth = 4; ctx.strokeStyle = COLORS.bright; ctx.stroke(); }
        ctx.restore();
        ui.text(text, x + cw / 2, y + ch / 2 + 8, { font: `600 22px ${FONT.sans}`, color: fg, align: 'center' });
        ui.region(id, x, y, cw, ch, () => { chart.selected = { a: r, b: c }; chart.lock = null; host.repaint(); });
      }));
      // the side: what the chosen cell says, and what to do with it
      const sx = gx + T * cw + 24;
      const sw = rx + rw - sx;
      const read = hoverCell ? E.chartReadout(hoverCell.a, hoverCell.b) : chart.lock ? chart.lock.label : 'Point at a cell.';
      ui.para(read, sx, a.y + 130, sw, { font: `600 34px ${FONT.sans}`, color: hoverCell || chart.lock ? COLORS.bright : COLORS.muted, lineHeight: 42, maxLines: 3 });
      const act = chart.selected ? E.chartCellAction(state.mode, chart.selected.a, chart.selected.b) : null;
      ui.button('t-practise', sx, a.y + 250, sw, 64, 'Practise this one', () => { setView('practice'); newQuestion(act.loadQuestion); }, { disabled: !act?.loadQuestion || (state.mode === 'speed' && !speed.running), size: 22 });
      if (state.mode !== 'practice') ui.para('Practising a chosen fact is in Practice mode.', sx, a.y + 338, sw, { font: `20px ${FONT.sans}`, color: COLORS.muted, lineHeight: 26, maxLines: 3 });
      label('Colours', sx, a.y + 420);
      ui.button('t-heat-product', sx, a.y + 436, sw, 56, 'The products', () => { heat = false; host.repaint(); }, { active: !heat, size: 22 });
      ui.button('t-heat-mine', sx, a.y + 502, sw, 56, 'How I have done', () => { heat = true; host.repaint(); }, { active: heat, size: 22 });
    }

    function setView(v) { view = v; host.repaint(); }

    const api = {
      get title() { return 'Multiplication trainer'; },
      get subtitle() { return 'Math · Patterns and number sense'; },
      draw() {
        const a = host.area;
        const rx = a.x + 600;
        const rw = a.w - 600;
        drawLeft(a);
        ui.button('t-view-practice', rx, a.y, 200, 56, 'Practice', () => setView('practice'), { active: view === 'practice', size: 24 });
        ui.button('t-view-chart', rx + 212, a.y, 200, 56, 'Chart', () => setView('chart'), { active: view === 'chart', size: 24 });
        ui.button('t-reset', rx + rw - 340, a.y, 340, 56, resetArmed ? 'Erase saved progress?' : 'Reset progress', resetProgress, { active: resetArmed, size: 22 });
        ui.divider(rx, a.y + 76, rw);
        if (view === 'practice') drawPractice(rx, rw, a); else drawChart(rx, rw, a);
      },
      update() {
        if (speed.running && E.speedEnded(speed.startedAt, host.now(), speed.limit)) endSpeed();
        else if (speed.running && speed.advanceAt && host.now() >= speed.advanceAt && phase === 'feedback') newQuestion();
      },
      destroy() { stopSpeed(false); },
      // for tests
      get snapshot() { return { mode: state.mode, view, phase, current: current && { a: current.a, b: current.b }, score: state.score, streak: state.streak, bestSpeed: state.bestSpeed, tables: [...state.tables], running: speed.running }; },
      setSpeedLimit(ms) { speed.limit = ms; },
    };
    if (state.mode === 'speed') state.mode = 'practice'; // a speed round starts on purpose
    newQuestion();
    return api;
  },
};
