// The stage while you are in a district (Uruk, Daniel's Babylon): the five places, the light, and the story of the place you are at.
//
// It is the 'scene' module of the stage, drawn like every other. Everything it shows comes from the district's story
// (district-story.js status(), in the lesson's own words), and what you press goes back to it through scenes.storyAct().
import { COLORS, FONT } from '../ui.js';

const SMALL = `600 22px ${FONT.sans}`;
const label = (ui, text, x, y, maxWidth = null) => ui.text(text.toUpperCase(), x, y, { font: SMALL, color: COLORS.muted, spacing: 3, maxWidth });

export function drawDistrictPanel(ctx, ui, { W, H, status, scenes, leave, readPage, sounds }) {
  const left = 56;
  const colW = 670;
  const x = 790;
  const w = W - 870;
  const d = status.district;
  const act = (name, arg) => () => { scenes.storyAct(name, arg); sounds.select(); };
  const body = { font: `28px ${FONT.sans}`, color: COLORS.white, lineHeight: 39 };
  const title = (text, y = 262) => ui.text(text, x, y, { font: `46px ${FONT.serif}`, color: COLORS.bright, maxWidth: w });

  // --- the left: where to go, the light, and the way out ------------------------------------------------------------------
  label(ui, `Places  ·  ${d.count} of ${d.places.length} explored`, left + 8, 200);
  d.places.forEach((p, i) => ui.button(`sc-go-stop-${i}`, left, 224 + i * 80, colW, 68, `${p.done ? '✓' : i + 1}   ${p.name}`, act('go', i), { size: 26, active: p.open }));
  label(ui, 'Light', left + 8, 652);
  const lw = (colW - 16 * (d.lights.length - 1)) / d.lights.length;
  d.lights.forEach((l, i) => ui.button(`sc-light-${l.id}`, left + i * (lw + 16), 676, lw, 66, l.label, () => { scenes.setLook(l.id); sounds.select(); }, { size: 26, active: status.look === l.id }));
  if (readPage) ui.button('sc-page', left, H - 188, colW, 64, 'Read the lesson page', readPage, { size: 24 });
  ui.button('sc-leave', left, H - 108, colW, 64, 'Leave the scene', leave, { size: 26, active: true });

  // --- the right: a stop ------------------------------------------------------------------------------------------------------
  const s = d.stop;
  const bottom = H - 108;
  const row = (items) => { const bw = (w - 16 * (items.length - 1)) / items.length; items.forEach(([id, text, run, o], i) => ui.button(id, x + i * (bw + 16), bottom, bw, 64, text, run, { size: 24, ...o })); };
  if (s) {
    label(ui, `${s.index + 1} of ${d.places.length}  ·  ${s.place}`, x, 200, w - 240);
    ui.button('sc-clear', x + w - 220, 168, 220, 52, 'Journal', () => { scenes.clearSelection(); sounds.back(); }, { size: 22 });
    title(s.title);
    const tw = (w - 32) / 3;
    [['story', 'Story'], ['question', s.done ? 'Question ✓' : 'Question'], ['evidence', 'Evidence']].forEach(([id, text], i) => ui.button(`ds-tab-${id}`, x + i * (tw + 16), 290, tw, 58, text, act('tab', id), { size: 24, active: s.tab === id }));
    if (s.tab === 'story') {
      let y = ui.para(s.story, x, 404, w, { ...body, maxLines: 8 }) + 6;
      if (s.actions.length) {
        const bw = (w - 16 * (s.actions.length - 1)) / s.actions.length;
        s.actions.forEach((a, i) => ui.button(`ds-do-${a.id}`, x + i * (bw + 16), y, bw, 68, a.label, act('do', a.id), { size: 26, active: Boolean(a.lit) }));
        y += 116;
        if (s.said) ui.para(s.said, x, y, w, { font: `26px ${FONT.sans}`, color: COLORS.cream, lineHeight: 35, maxLines: 4 });
      }
      row([['ds-to-question', 'Answer the question', act('tab', 'question'), {}]]);
    } else if (s.tab === 'question') {
      let y = ui.para(s.question, x, 406, w, { font: `32px ${FONT.sans}`, color: COLORS.white, lineHeight: 43, maxLines: 3 });
      s.choices.forEach((c, i) => ui.button(`ds-ans-${i}`, x, y + i * 80, w, 68, c, act('answer', i), { size: 27, active: s.picked === i && s.right }));
      y += s.choices.length * 80 + 36;
      if (s.reply) {
        y = ui.para(s.right ? s.reply : `Not quite. ${s.reply}`, x, y, w, { font: `27px ${FONT.sans}`, color: s.right ? COLORS.good : COLORS.bad, lineHeight: 37, maxLines: 4 });
        if (s.right) ui.text(`In your journal: ${s.finding}`, x, y + 12, { font: `25px ${FONT.sans}`, color: COLORS.cream, maxWidth: w });
      }
      if (s.done) row([s.next ? ['ds-next', `Go on to ${s.next}`, act('go', s.index + 1), { active: true }] : ['ds-next', 'Open the journal', () => { scenes.clearSelection(); sounds.select(); }, { active: true }]]);
    } else {
      label(ui, 'What is known, and what is imagined', x, 400, w);
      const y = ui.para(s.evidence, x, 450, w, { ...body, maxLines: 9 }) + 30;
      label(ui, 'Source', x, y, w);
      ui.text(s.source, x, y + 44, { font: `28px ${FONT.sans}`, color: COLORS.cream, maxWidth: w });
    }
    return;
  }

  // --- the right: the journal, the learning depths, or what the place is based on ------------------------------------------
  if (d.view === 'depths') {
    const q = d.depths;
    label(ui, `Learning depth  ·  ${q.at + 1} of ${q.names.length}`, x, 200, w);
    title(q.name);
    const bw = (w - 32) / 3;
    q.names.forEach((n, i) => ui.button(`ds-depth-${i}`, x + (i % 3) * (bw + 16), 296 + Math.floor(i / 3) * 74, bw, 62, n, act('depth', i), { size: 23, active: i === q.at }));
    const y = ui.para(q.question, x, 500, w, { font: `32px ${FONT.sans}`, color: COLORS.white, lineHeight: 43, maxLines: 4 }) + 20;
    if (q.answer) ui.para(q.answer, x, y + 20, w, { ...body, color: COLORS.cream, maxLines: 6 });
    else ui.button('ds-show', x, y, w, 68, 'Compare your thinking', act('show'), { size: 26 });
    row([['ds-journal', 'Back to the journal', act('view', 'journal'), {}]]);
    return;
  }
  if (d.view === 'about') {
    title('What is real here');
    const y = ui.para(d.about.text, x, 330, w, { ...body, maxLines: 9 }) + 30;
    label(ui, 'Sources', x, y, w);
    d.about.sources.forEach((name, i) => ui.text(name, x, y + 46 + i * 40, { font: `26px ${FONT.sans}`, color: COLORS.cream, maxWidth: w }));
    row([['ds-journal', 'Back to the journal', act('view', 'journal'), {}]]);
    return;
  }
  title(d.journal.complete ? 'Expedition complete' : d.journal.title);
  let y = ui.para(d.journal.intro, x, 322, w, { ...body, maxLines: 3 }) + 24;
  label(ui, d.journal.findings.length ? 'Your findings' : 'Moving about', x, y, w);
  y += 44;
  if (d.journal.findings.length) for (const f of d.journal.findings) y = ui.para(`✓  ${f.text}`, x, y, w, { font: `27px ${FONT.sans}`, color: COLORS.good, lineHeight: 35, maxLines: 2 }) + 10;
  else {
    const how = status.xr
      ? ['Left stick: walk. Hold the left grip to run.', 'Right stick: turn sideways, or push forward to teleport.', 'Trigger: open the place you point at.', 'A or X: clear view.   B or Y: put this panel away.']
      : ['W A S D: walk. Shift: run. Drag: look around.', 'Click a place or its label to open it.', 'H: clear view.   Escape: put this panel away.'];
    how.forEach((line, i) => ui.text(line, x, y + i * 44, { font: `27px ${FONT.sans}`, color: COLORS.white, maxWidth: w }));
  }
  row([['ds-depths', 'Six learning depths', act('view', 'depths'), {}], ['ds-about', 'What is real here', act('view', 'about'), {}]]);
}
