// The stage while you are in a scene: where you can go, how it looks, and what you pointed at.
//
// It is the 'scene' module of the stage (modules.js), drawn like every other module, so the HUD around it does not change: only the
// place behind it does. Everything it shows comes from the scene (scenes.js status()), and what you press goes back to it.
import { COLORS, FONT } from '../ui.js';
import { drawDeskPanel } from './desk-panel.js';
import { drawDistrictPanel } from './district-panel.js';

const SMALL = `600 22px ${FONT.sans}`;

const label = (ui, text, x, y) => ui.text(text.toUpperCase(), x, y, { font: SMALL, color: COLORS.muted, spacing: 3 });

/**
 * Draw the scene panel.
 * @param ctx   the stage's canvas context
 * @param ui    the stage's button and text helpers
 * @param o.W,o.H           the stage's size
 * @param o.status          scenes.status()
 * @param o.scenes          the scenes object (goto, setLook, clearSelection, stop)
 * @param o.leave           what Leave does (stops the scene and goes back to where you came from)
 * @param o.readPage        opens the lesson's page in the session, or null
 * @param o.sounds          the HUD's sounds
 */
export function drawScenePanel(ctx, ui, { W, H, status, scenes, leave, readPage, sounds }) {
  if (status.mode === 'desk') { drawDeskPanel(ctx, ui, { W, H, status, scenes, leave, sounds }); return; } // a desk (the scribe's table) has its own panel
  if (status.district) { drawDistrictPanel(ctx, ui, { W, H, status, scenes, leave, readPage, sounds }); return; } // so has a district
  const left = 56;
  const colW = 670;
  const x = 790;
  const w = W - 870;

  // --- the right: what you are reading ---------------------------------------------------------------------------------
  if (status.state === 'loading') {
    ui.text('Building the walk…', x, 260, { font: `46px ${FONT.serif}`, color: COLORS.bright, maxWidth: w });
    ui.para(status.built ? 'The place is being built at full size around you. The HUD stays with you.' : 'The model of the place is being read from the Academy site, and put at full size around you. The HUD stays with you.', x, 330, w, { font: `29px ${FONT.sans}`, color: COLORS.white, lineHeight: 41, maxLines: 4 });
  } else if (status.state === 'problem' || status.problem) {
    ui.text('The walk did not start', x, 260, { font: `46px ${FONT.serif}`, color: COLORS.bright, maxWidth: w });
    ui.para(status.problem ?? '', x, 330, w, { font: `29px ${FONT.sans}`, color: COLORS.white, lineHeight: 41, maxLines: 5 });
  } else if (status.selection) {
    const s = status.selection;
    ui.text(s.title, x, 250, { font: `46px ${FONT.serif}`, color: COLORS.bright, maxWidth: w });
    let y = ui.para(s.lead, x, 312, w, { font: `28px ${FONT.sans}`, color: COLORS.white, lineHeight: 39, maxLines: 5 }) + 14;
    for (const f of s.facts.slice(0, 4)) {
      const tw = f.tag ? ui.chip(f.tag.toUpperCase(), x, y - 20, { color: /^model/i.test(f.tag) ? COLORS.gold : COLORS.good, size: 18 }) + 14 : 0;
      y = ui.para(f.text, x + tw, y, w - tw, { font: `25px ${FONT.sans}`, color: COLORS.white, lineHeight: 34, maxLines: 3 }) + 12;
      if (y > H - 190) break;
    }
    if (s.note) ui.para(s.note, x, Math.min(y, H - 168), w, { font: `22px ${FONT.sans}`, color: COLORS.muted, lineHeight: 30, maxLines: 2 });
    if (s.foot) ui.para(s.foot, x, H - 120, w, { font: `20px ${FONT.sans}`, color: COLORS.muted, lineHeight: 27, maxLines: 3 });
    ui.button('sc-clear', W - 80 - 250, 196, 250, 56, 'Clear', () => { scenes.clearSelection(); sounds.back(); }, { size: 22 });
  } else {
    ui.text(status.name, x, 260, { font: `46px ${FONT.serif}`, color: COLORS.bright, maxWidth: w });
    ui.para(status.xr
      ? 'You are standing in it, at full size. Point a controller at any part of the model and press the trigger to read about it.'
      : 'You are standing in it, at full size. Click any part of the model to read about it.', x, 330, w, { font: `29px ${FONT.sans}`, color: COLORS.white, lineHeight: 41, maxLines: 4 });
    label(ui, 'Moving about', x, 540);
    const how = status.xr
      ? ['Left stick: walk, the way you face.', 'Hold the left grip: run.', 'Right stick sideways: turn in steps.', 'Right stick forward, then let go: teleport to the spot the arc lands on.', 'A or X: clear view. The HUD fades to a hex and a compass; the hex brings it back.', 'B or Y: put this panel away. It comes back when you point at a part.']
      : ['W A S D: walk.', 'Shift: run.', 'Drag: look around.', 'Click a part: read about it.', 'H: clear view. The HUD fades to a hex and a compass; the hex brings it back.', 'Escape: put this panel away. It comes back when you click a part.'];
    how.forEach((line, i) => ui.text(line, x, 594 + i * 46, { font: `27px ${FONT.sans}`, color: COLORS.white, maxWidth: w }));
  }

  // --- the left: where to go, how it looks, and the way out ---------------------------------------------------------------
  label(ui, 'Go to', left + 8, 200);
  const spots = status.spots.slice(0, 5);
  spots.forEach((s, i) => {
    ui.button(`sc-go-${s.key}`, left, 224 + i * 80, colW, 68, s.label, () => { scenes.goto(s.key); sounds.select(); }, { size: 26, disabled: status.state !== 'on' });
  });
  if (!status.built) {
    const lookY = 224 + Math.max(spots.length, 1) * 80 + 28;
    label(ui, 'Look', left + 8, lookY);
    const half = (colW - 16) / 2;
    ui.button('sc-look-solid', left, lookY + 24, half, 66, 'Solid', () => { scenes.setLook('solid'); sounds.select(); }, { size: 26, active: status.look === 'solid', disabled: status.state !== 'on' });
    ui.button('sc-look-holo', left + half + 16, lookY + 24, half, 66, 'Hologram', () => { scenes.setLook('holo'); sounds.select(); }, { size: 26, active: status.look === 'holo', disabled: status.state !== 'on' });
  }

  if (readPage) ui.button('sc-page', left, H - 188, colW, 64, 'Read the lesson page', readPage, { size: 24 });
  ui.button('sc-leave', left, H - 108, colW, 64, status.state === 'loading' ? 'Cancel' : status.state === 'on' ? 'Leave the scene' : 'Close', leave, { size: 26, active: true });
}
