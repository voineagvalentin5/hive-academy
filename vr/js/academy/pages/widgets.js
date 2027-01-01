// Controls for the floating-panel versions of the labs, drawn with the HUD's own look on the stage panel. They take panel pixels, draw
// with the stage's canvas, and register what can be pointed at as they draw (see ui.js). Everything is sized for a controller ray: a button
// is never smaller than about 4 cm on the panel.
//
//   const w = createWidgets(host);
//   y = w.para('Words', x, y, width);                    -> the y below
//   y = w.choice({ id, x, y, w, options, value, onPick }) -> the y below
//   w.stepper({ id, x, y, label, value, min, max, onChange });
//   w.slider({ id, x, y, w, value, min, max, step, onChange });
//   y = w.feedback({ x, y, w, tone: 'good' | 'try' | 'info', title, text });

import { COLORS, FONT, roundRect, wrapText } from '../ui.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createWidgets(host) {
  const { ui } = host;
  const ctx = () => host.ctx;

  const para = (text, x, y, w, { size = 26, color = COLORS.white, lh = Math.round(size * 1.32), maxLines = 12, font = null, weight = '' } = {}) =>
    ui.para(text, x, y + size, w, { font: font ?? `${weight}${weight ? ' ' : ''}${size}px ${FONT.sans}`, color, lineHeight: lh, maxLines }) - size + 4;

  // How tall words and choices will be, without drawing them: a step picks the biggest type that fits the room it has.
  const paraHeight = (text, width, { size = 26, lh = Math.round(size * 1.32), maxLines = 12, weight = '' } = {}) => {
    const c = ctx();
    c.save();
    c.font = `${weight}${weight ? ' ' : ''}${size}px ${FONT.sans}`;
    const n = wrapText(c, text, width, maxLines).length;
    c.restore();
    return n * lh + 4;
  };
  const choiceHeight = ({ options, w, size = 25, gap = 10, minH = 62 }) => {
    const c = ctx();
    c.save();
    c.font = `${size}px ${FONT.sans}`;
    const lh = Math.round(size * 1.3);
    let h = 0;
    for (const o of options) h += Math.max(minH, wrapText(c, o.label, w - 96, 5).length * lh + 26) + gap;
    c.restore();
    return h;
  };
  /** The first size in `sizes` (biggest first) for which total(size) fits in `room`; the smallest if none does. */
  const fitSize = (sizes, room, total) => sizes.find((sz) => total(sz) <= room) ?? sizes.at(-1);

  const heading = (text, x, y, w) => {
    ui.text(text, x, y + 38, { font: `600 40px ${FONT.serif}`, color: COLORS.bright, maxWidth: w });
    return y + 56;
  };

  const label = (text, x, y, { color = COLORS.gold, size = 20 } = {}) => {
    ui.text(text.toUpperCase(), x, y + size, { font: `600 ${size}px ${FONT.sans}`, color, spacing: 3 });
    return y + size + 12;
  };

  // A button: the HUD's own. Its region taps.
  const button = (id, x, y, w, h, text, onTap, opts = {}) => ui.button(id, x, y, w, h, text, onTap, { size: 26, ...opts });

  // A list of choices, one chosen: each a row with a ring that fills when it is the choice. marks: { value: 'good' | 'bad' } after checking.
  function choice({ id, x, y, w, options, value, locked = false, marks = {}, onPick, size = 25, gap = 10, minH = 62 }) {
    const c = ctx();
    let cy = y;
    for (const o of options) {
      c.save();
      c.font = `${size}px ${FONT.sans}`;
      const lines = wrapText(c, o.label, w - 96, 5);
      c.restore();
      const lh = Math.round(size * 1.3);
      const h = Math.max(minH, lines.length * lh + 26);
      const chosen = value === o.value;
      const mark = marks[o.value];
      const rid = `${id}-${o.value}`;
      ui.row(rid, x, cy, w, h, locked ? null : () => onPick(o.value), { selected: chosen && !mark });
      c.save();
      roundRect(c, x, cy, w, h, 16);
      c.lineWidth = 2;
      c.strokeStyle = mark === 'good' ? COLORS.good : mark === 'bad' ? COLORS.bad : chosen ? COLORS.bright : 'rgba(201,168,106,0.45)';
      c.stroke();
      if (mark) { c.fillStyle = mark === 'good' ? 'rgba(187,224,158,0.14)' : 'rgba(242,161,137,0.12)'; c.fill(); }
      // the ring
      const cx = x + 36, cyy = cy + h / 2;
      c.beginPath();
      c.arc(cx, cyy, 15, 0, Math.PI * 2);
      c.lineWidth = 3;
      c.strokeStyle = mark === 'good' ? COLORS.good : mark === 'bad' ? COLORS.bad : chosen ? COLORS.bright : COLORS.gold;
      c.stroke();
      if (chosen || mark === 'good') {
        c.beginPath();
        c.arc(cx, cyy, 8, 0, Math.PI * 2);
        c.fillStyle = mark === 'good' ? COLORS.good : mark === 'bad' ? COLORS.bad : COLORS.bright;
        c.fill();
      }
      c.font = `${size}px ${FONT.sans}`;
      c.fillStyle = locked && !chosen && !mark ? COLORS.muted : COLORS.white;
      c.textBaseline = 'alphabetic';
      lines.forEach((l, i) => c.fillText(l, x + 70, cy + (h - lines.length * lh) / 2 + lh * 0.78 + i * lh));
      c.restore();
      cy += h + gap;
    }
    return cy;
  }

  // A row of buttons, one lit (a radio group laid out sideways).
  function segmented({ id, x, y, w, options, value, onPick, h = 64, size = 24, gap = 12 }) {
    const bw = (w - gap * (options.length - 1)) / options.length;
    options.forEach((o, i) => {
      ui.button(`${id}-${o.value}`, x + i * (bw + gap), y, bw, h, o.label, () => onPick(o.value), { active: value === o.value, size });
    });
    return y + h;
  }

  // A button that goes on while it is held: one step at the press, then, after a moment, about ten a second until it is let go (or until the
  // step it repeats is no longer on the panel, as when a number has reached its end). The shell calls tick(dt) every frame.
  let held = null; // { id, wait }
  const repeats = new Map(); // id -> the step as the last paint made it (it knows the number as it is now)
  function holdButton(id, x, y, bw, h, text, onStep, opts = {}) {
    ui.button(id, x, y, bw, h, text, null, opts);
    if (opts.disabled) { repeats.delete(id); return; }
    repeats.set(id, onStep);
    ui.region(id, x, y, bw, h, null, {
      onDrag: (e) => {
        if (e.phase === 'start') { held = { id, wait: 0.45 }; onStep(); } else if (e.phase === 'end') held = null;
      },
    });
  }
  function tick(dt) {
    if (!held) return;
    held.wait -= dt;
    if (held.wait > 0) return;
    held.wait = 0.1;
    const step = repeats.get(held.id);
    if (step) step(); else held = null;
  }

  // "Label   ‹ 3 ›": the number is changed by two big buttons, which go on while they are held. Returns the height it used.
  function stepper({ id, x, y, label: text, value, min, max, onChange, step = 1, w = 560, labelW = 0, format = (v) => String(v) }) {
    const bw = 72;
    const right = x + w;
    const lw = labelW || w - bw * 2 - 110;
    if (text) ui.text(text, x, y + 44, { font: `25px ${FONT.sans}`, color: COLORS.white, maxWidth: lw });
    const bx = right - (bw * 2 + 110);
    holdButton(`${id}-less`, bx, y, bw, 64, '−', () => onChange(clamp(value - step, min, max)), { disabled: value <= min, size: 40 });
    ui.text(format(value), bx + bw + 55, y + 44, { font: `600 32px ${FONT.sans}`, color: COLORS.bright, align: 'center' });
    holdButton(`${id}-more`, bx + bw + 110, y, bw, 64, '+', () => onChange(clamp(value + step, min, max)), { disabled: value >= max, size: 40 });
    return 64;
  }

  // A slider you drag with the ray. The region is wider than the track so the knob is easy to catch.
  function slider({ id, x, y, w, value, min, max, step = 1, onChange, ticks = null, format = null }) {
    const t = clamp((value - min) / (max - min || 1), 0, 1);
    const c = ctx();
    c.save();
    roundRect(c, x, y + 22, w, 10, 5);
    c.fillStyle = 'rgba(255,255,255,0.14)';
    c.fill();
    roundRect(c, x, y + 22, w * t, 10, 5);
    c.fillStyle = COLORS.gold;
    c.fill();
    if (ticks) for (const tv of ticks) { const tx = x + w * clamp((tv - min) / (max - min || 1), 0, 1); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(tx - 1, y + 14, 2, 26); }
    const lit = ui.isHover(id) || ui.isPressed(id);
    c.beginPath();
    c.arc(x + w * t, y + 27, lit ? 26 : 22, 0, Math.PI * 2);
    c.fillStyle = COLORS.bright;
    c.shadowColor = 'rgba(240,165,48,0.8)';
    c.shadowBlur = lit ? 18 : 8;
    c.fill();
    c.restore();
    if (format) ui.text(format(value), x + w * t, y - 8, { font: `600 24px ${FONT.sans}`, color: COLORS.bright, align: 'center' });
    ui.region(id, x - 30, y - 4, w + 60, 62, null, {
      onDrag: (e) => {
        const raw = min + clamp((e.px - x) / w, 0, 1) * (max - min);
        const v = clamp(Math.round(raw / step) * step, min, max);
        if (v !== value) onChange(v);
      },
    });
    return 62;
  }

  // What just happened: a box under the picture. tone: 'good' | 'try' | 'info'.
  function feedback({ x, y, w, tone = 'info', title, text, size = 24, maxLines = 4, minH = 0 }) {
    const c = ctx();
    const color = tone === 'good' ? COLORS.good : tone === 'try' ? COLORS.bad : COLORS.gold;
    c.save();
    c.font = `${size}px ${FONT.sans}`;
    const lines = wrapText(c, text, w - 48, maxLines);
    const lh = Math.round(size * 1.32);
    const h = Math.max(minH, 24 + 34 + lines.length * lh + 14);
    roundRect(c, x, y, w, h, 16);
    c.fillStyle = tone === 'good' ? 'rgba(187,224,158,0.12)' : tone === 'try' ? 'rgba(242,161,137,0.12)' : 'rgba(232,185,100,0.08)';
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = color;
    c.stroke();
    c.fillStyle = color;
    c.font = `600 ${size - 4}px ${FONT.sans}`;
    if ('letterSpacing' in c) c.letterSpacing = '2px';
    c.textBaseline = 'alphabetic';
    c.fillText(title.toUpperCase(), x + 24, y + 22 + size - 4);
    if ('letterSpacing' in c) c.letterSpacing = '0px';
    c.font = `${size}px ${FONT.sans}`;
    c.fillStyle = COLORS.white;
    lines.forEach((l, i) => c.fillText(l, x + 24, y + 24 + 34 + lh * 0.78 + i * lh));
    c.restore();
    return y + h;
  }

  const chip = (text, x, y, opts) => ui.chip(text, x, y, opts);

  return { para, paraHeight, choiceHeight, fitSize, heading, label, button, holdButton, choice, segmented, stepper, slider, feedback, chip, clamp, tick };
}
