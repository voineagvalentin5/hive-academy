// The stage while you are at the scribe's desk: the wedge you press with, the light, and the task, with what it says about your tablet.
//
// It is the 'scene' module of the stage (modules.js), drawn like every other module, so the HUD around it does not change. Everything it
// shows comes from the desk (desk-scene.js status(), which is the Academy lab's own session and desk), and what you press goes back to it.
import { COLORS, FONT } from '../ui.js';

const SMALL = `600 22px ${FONT.sans}`;
const label = (ui, text, x, y) => ui.text(text.toUpperCase(), x, y, { font: SMALL, color: COLORS.muted, spacing: 3 });

/** A wedge as a small picture on a button: head wide, tail narrowing, the way each one is pressed. */
function wedgeIcon(ctx, kind, cx, cy, lit) {
  const poly = {
    vertical: [[-9, -17], [9, -17], [0, 19]],
    horizontal: [[-17, -9], [-17, 9], [19, 0]],
    diagonal: [[-19, -5], [-5, -19], [14, 14]],
    corner: [[9, -11], [9, 11], [-10, 0]],
  }[kind];
  ctx.save();
  ctx.beginPath();
  poly.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x, cy + y) : ctx.moveTo(cx + x, cy + y)));
  ctx.closePath();
  ctx.fillStyle = lit ? COLORS.bright : COLORS.gold;
  ctx.shadowColor = lit ? 'rgba(240,165,48,0.7)' : 'transparent';
  ctx.shadowBlur = lit ? 10 : 0;
  ctx.fill();
  ctx.restore();
}

/**
 * Draw the desk's panel.
 * @param ctx   the stage's canvas context
 * @param ui    the stage's button and text helpers
 * @param o.W,o.H     the stage's size
 * @param o.status    scenes.status(): { state, name, problem, mode: 'desk', desk }
 * @param o.scenes    the scenes object (deskAct)
 * @param o.leave     what Leave does
 * @param o.sounds    the HUD's sounds
 */
export function drawDeskPanel(ctx, ui, { W, H, status, scenes, leave, sounds }) {
  const left = 56;
  const colW = 670;
  const x = 790;
  const w = W - 870;
  const d = status.desk;
  const act = (name, arg) => () => { scenes.deskAct(name, arg); sounds.select(); };

  if (status.state === 'loading' || !d) {
    ui.text(status.problem ? 'The desk did not start' : 'Setting up the desk…', x, 260, { font: `46px ${FONT.serif}`, color: COLORS.bright, maxWidth: w });
    ui.para(status.problem ?? 'The tablet, the lamp and the stylus are being set down in front of you. The HUD stays with you.', x, 330, w, { font: `29px ${FONT.sans}`, color: COLORS.white, lineHeight: 41, maxLines: 5 });
    ui.button('sc-leave', left, H - 108, colW, 64, status.state === 'loading' ? 'Cancel' : 'Close', leave, { size: 26, active: true });
    return;
  }

  const t = d.task;
  const writes = t.kind === 'press' || t.kind === 'copy' || t.kind === 'write';
  const lastTask = t.step === t.steps - 1 && t.task === t.tasks - 1;

  // --- the left: what you press with, and the light ------------------------------------------------------------------------------
  label(ui, writes ? 'Press with' : 'Wedges', left + 8, 200);
  const half = (colW - 16) / 2;
  d.tools.forEach((tool, i) => {
    const bx = left + (i % 2) * (half + 16);
    const by = 224 + Math.floor(i / 2) * 84;
    ui.button(`dk-tool-${tool.kind}`, bx, by, half, 72, tool.label.replace(' wedge', ''), act('tool', tool.kind), { size: 25, active: d.tool === tool.kind && writes, disabled: !writes, align: 'left' });
    wedgeIcon(ctx, tool.kind, bx + half - 40, by + 36, d.tool === tool.kind && writes);
  });
  label(ui, 'Light', left + 8, 436);
  const q = (colW - 36) / 4;
  [['left', '◀ Swing'], ['right', 'Swing ▶'], ['higher', 'Higher'], ['lower', 'Lower']].forEach(([dir, name], i) => {
    ui.button(`dk-light-${dir}`, left + i * (q + 12), 460, q, 64, name, act('light', dir), { size: 21 });
  });
  ui.text(`Light ${d.lampWords}`, left + 8, 566, { font: `25px ${FONT.sans}`, color: COLORS.white, maxWidth: colW - 190 });
  ui.button('dk-light-reset', left + colW - 170, 538, 170, 44, 'Reset', act('light', 'reset'), { size: 19 });
  ui.button('dk-undo', left, 604, half, 64, 'Undo', act('undo'), { size: 24, disabled: !writes || d.wedges === 0 });
  ui.button('dk-smooth', left + half + 16, 604, half, 64, 'Smooth the clay', act('smooth'), { size: 24, disabled: !writes || d.wedges === 0 });
  ui.button('sc-leave', left, H - 108, colW, 64, 'Leave the scene', leave, { size: 26, active: true });

  // --- the right: the task --------------------------------------------------------------------------------------------------------
  if (t.done) {
    ui.text('Every step is done', x, 260, { font: `46px ${FONT.serif}`, color: COLORS.bright, maxWidth: w });
    ui.para('You pressed the four wedges, copied a teacher’s row, and read and wrote numbers in base 60, the way scribes counted. Leave the scene when you are ready, or press Back to the start to go round again.', x, 330, w, { font: `29px ${FONT.sans}`, color: COLORS.white, lineHeight: 41, maxLines: 6 });
    ui.button('dk-again', x, 600, w, 68, 'Back to the start', act('goto', 0), { size: 26 });
    return;
  }
  ui.text(`STEP ${t.step + 1} OF ${t.steps}  ·  ${t.stepTitle.toUpperCase()}${t.tasks > 1 ? `  ·  ${t.task + 1}/${t.tasks}` : ''}`, x, 228, { font: SMALL, color: COLORS.muted, spacing: 2, maxWidth: w });
  let y = ui.para(t.prompt, x, 290, w, { font: `32px ${FONT.sans}`, color: COLORS.white, lineHeight: 44, maxLines: 4 }) + 10;
  if (d.feedback) {
    y = ui.para(d.feedback.message, x, y + 6, w, { font: `27px ${FONT.sans}`, color: d.feedback.ok ? COLORS.good : COLORS.bad, lineHeight: 37, maxLines: 5 }) + 8;
  } else if (t.showHint) {
    y = ui.para(`Hint: ${t.hint}`, x, y + 6, w, { font: `25px ${FONT.sans}`, color: COLORS.muted, lineHeight: 34, maxLines: 3 }) + 8;
  }
  const by = Math.max(y + 18, 470);
  if (t.solved) {
    ui.button('dk-next', x, by, w, 80, lastTask ? 'Finish' : 'Next', act('next'), { size: 32, active: true });
  } else if (writes) {
    ui.button('dk-check', x, by, w, 80, 'Check', act('check'), { size: 32, active: true, disabled: d.wedges === 0 });
    ui.text(d.sentence, x, by + 118, { font: `24px ${FONT.sans}`, color: COLORS.muted, maxWidth: w });
  } else if (t.choices) {
    const cw = (w - 16) / 2;
    t.choices.forEach((n, i) => ui.button(`dk-ans-${i}`, x + (i % 2) * (cw + 16), by + Math.floor(i / 2) * 96, cw, 80, String(n), act('answer', n), { size: 38 }));
  }
  ui.button('dk-skip', x + w - 230, H - 108, 230, 56, 'Skip this one', act('skip'), { size: 21 });
}
