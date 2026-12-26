// The pictures of the Math concept labs (tiles, a line on its axes, fraction bars, the number line, tiled rectangles, tokens in a bag, a right
// triangle, growth against steady change), as the web page draws them (math/new-labs/app.js on the site) in the page's own 640 by 380 frame.
// Plain canvas calls and nothing else, so Node can draw every setting of every control and look for what runs off the picture
// (server/test/academy-pages.test.js). The smallest words are larger than on the page: in a headset they are read from further away.

export const FRAME = { w: 640, h: 380 };

const C = { gold: '#ecc27a', cyan: '#7fdcee', muted: '#c4beb3', grid: '#3a3b44', violet: '#b5a0fa', ink: '#0e0f13', fill: '#3b8492', tray: '#2b2c34', empty: '#2f3039' };
/** Numbers in words and labels with a real minus sign: "-2 − (-4)" is "−2 − (−4)". (A hyphen inside a word stays one.) */
export const minus = (v) => String(v).replace(/(^|[\s(,=])-(?=[\d.x])/g, '$1−');

/**
 * Draw one state of a model: m is what the engine's evaluate() returned for `mode`. `font` is the family to write in, `fmt` the engine's
 * way of writing a number, and `caption` says which state it is ("Your result").
 */
export function drawModel(ctx, m, { mode, font, fmt, caption = '' }) {
  const { w: W, h: H } = FRAME;
  const line = (x, y, x2, y2, color = C.grid, width = 1) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); };
  const text = (t, x, y, color = C.muted, size = 23, align = 'center') => { ctx.font = `600 ${size}px ${font}`; ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(String(t), x, y); };
  const rect = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  const dot = (x, y, color, r = 8) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke(); };
  const poly = (points, color) => { ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); };

  ctx.save();
  ctx.textBaseline = 'alphabetic';
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#1d1e25');
  g.addColorStop(1, '#0e0f13');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let x = 20; x < W; x += 30) line(x, 0, x, H, '#212229', 0.6);
  for (let y = 20; y < H; y += 30) line(0, y, W, y, '#212229', 0.6);
  if (caption) text(caption, 24, 36, C.gold, 22, 'left');

  if (m.count) tiles();
  else if (m.slope !== undefined) lineGraph();
  else if (m.bars) bars();
  else if (m.end !== undefined) numberLine();
  else if (m.w !== undefined) shape();
  else if (m.gold !== undefined) tokens();
  else if (m.angle !== undefined) triangle();
  else if (m.series) growth();
  ctx.restore();

  // groups of x, and the loose tiles beside them (or, in a pack, inside it)
  function tiles() {
    const packs = mode === 'packs';
    text(m.formula, 320, 84, C.cyan, 32);
    for (let i = 0; i < m.count; i++) {
      const y = 109 + i * 69;
      rect(76, y, packs ? 487 : 326, 60, C.tray);
      text('x', 107, y + 38, C.cyan, 26);
      for (let j = 0; j < m.x; j++) rect(144 + 41 * j, y + 12, 35, 35, C.cyan);
      if (packs) for (let j = 0; j < 2; j++) dot(458 + j * 55, y + 30, C.gold, 17);
    }
    if (!packs) for (let j = 0; j < m.extra; j++) dot(490, 138 + j * 53, C.gold, 18);
    text(`${m.count} × ${m.x} + ${m.extra} = ${m.total}`, 320, 357, C.gold, 28);
  }

  // y = ax + b, the step along and the step up from the starting value
  function lineGraph() {
    const X = (x) => 318 + x * 60;
    const Y = (y) => 201 - y * 13;
    text(minus(m.formula), 611, 36, C.cyan, 25, 'right');
    for (let x = -4; x <= 4; x++) {
      line(X(x), 58, X(x), 344, x === 0 ? C.muted : C.grid, 2);
      text(minus(x), X(x), 367, C.muted, 20);
    }
    for (let y = -10; y <= 10; y += 2) {
      line(78, Y(y), 558, Y(y), y === 0 ? C.muted : C.grid, 2);
      text(minus(y), 68, Y(y) + 7, C.muted, 19, 'right');
    }
    text('x', 608, 208);
    text('y', 298, 60);
    ctx.save();
    ctx.beginPath();
    ctx.rect(78, 58, 480, 286);
    ctx.clip();
    line(X(-4), Y(m.intercept - 4 * m.slope), X(4), Y(m.intercept + 4 * m.slope), C.cyan, 4);
    ctx.setLineDash([7, 5]);
    line(X(0), Y(m.intercept), X(m.x), Y(m.intercept), C.gold, 3);
    line(X(m.x), Y(m.intercept), X(m.x), Y(m.y), C.gold, 3);
    ctx.restore();
    dot(X(0), Y(m.intercept), C.cyan, 10);
    dot(X(m.x), Y(m.y), C.gold, 8);
    text(`(${minus(m.x)}, ${minus(m.y)})`, X(m.x) + 16, Y(m.y) + (m.slope > 0 ? (m.y < -7 ? -14 : 28) : (m.y > 7 ? 28 : -12)), C.gold, 22, 'left');
  }

  // each fraction as a bar of equal pieces
  function bars() {
    const three = m.bars.length === 3;
    m.bars.forEach(([num, den], i) => {
      const y = 70 + i * (three ? 98 : 145);
      const h = three ? 52 : 80;
      const x = 123;
      const w = 469;
      text(`${num}/${den}`, 106, y + h / 2 + 9, C.gold, 26, 'right');
      for (let k = 0; k < den; k++) rect(x + k * w / den + 2, y, w / den - 4, h, k < num ? (i === 1 ? C.cyan : C.gold) : C.empty);
      text(`${Math.round(100 * num / den)}%`, x + w, y + h + 26, C.muted, 21, 'right');
    });
  }

  // a move along the number line
  function numberLine() {
    const X = (v) => 48 + (v + 10) * 27.2;
    const y = 205;
    line(48, y, 592, y, C.muted, 3);
    for (let v = -10; v <= 10; v++) {
      line(X(v), y - 9, X(v), y + 9, v === 0 ? C.gold : C.muted, v === 0 ? 3 : 1);
      if (v % 2 === 0) text(minus(v), X(v), y + 37, v === 0 ? C.gold : C.muted, 21);
    }
    const from = X(m.start);
    const to = X(m.end);
    line(from, y - 12, from, 114, C.cyan, 2);
    line(to, y - 12, to, 114, C.gold, 2);
    line(from, 114, to, 114, C.gold, 4);
    if (to !== from) { const d = Math.sign(to - from); poly([[to, 114], [to - d * 15, 104], [to - d * 15, 124]], C.gold); }
    dot(from, y, C.cyan, 11);
    dot(to, y, C.gold, 12);
    text(`${m.delta > 0 ? '+' : ''}${minus(m.delta)}`, 320, 86, C.gold, 34);
    text(`Start ${minus(m.start)}`, 160, 322, C.cyan, 27);
    text(`End ${minus(m.end)}`, 480, 322, C.gold, 27);
  }

  // unit squares in a rectangle, or in the half of it that is a right triangle
  function shape() {
    const unit = Math.min(440 / m.w, 212 / m.h);
    const w = m.w * unit;
    const h = m.h * unit;
    const x = (W - w) / 2;
    const y = 80 + (215 - h) / 2;
    rect(x, y, w, h, '#25262d');
    if (m.triangle) poly([[x, y + h], [x + w, y + h], [x, y]], C.fill);
    else rect(x, y, w, h, C.fill);
    for (let i = 0; i <= m.w; i++) line(x + i * unit, y, x + i * unit, y + h, C.cyan, 1);
    for (let j = 0; j <= m.h; j++) line(x, y + j * unit, x + w, y + j * unit, C.cyan, 1);
    if (m.triangle) {
      poly([[x + w, y], [x + w, y + h], [x, y]], 'rgba(14,15,19,.68)');
      line(x, y, x + w, y + h, C.gold, 3);
    }
    line(x, y + h, x + w, y + h, C.gold, 4);
    line(x, y, x, y + h, C.gold, 4);
    text(`${m.w} units`, x + w / 2, y + h + 31, C.gold, 24);
    text(m.h, x - 16, y + h / 2 + 8, C.gold, 24, 'right');
  }

  // what is in the bag, and the chance as a strip
  function tokens() {
    const total = m.gold + m.blue;
    const cols = Math.min(6, total);
    const rows = Math.ceil(total / cols);
    const gap = 56;
    for (let i = 0; i < total; i++) {
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, total - row * cols);
      dot(320 - (inRow - 1) * gap / 2 + (i % cols) * gap, 76 + row * gap, i < m.gold ? C.gold : C.cyan, 20);
    }
    const y = 76 + rows * gap + 22;
    rect(76, y, 488 * m.p, 22, C.gold);
    rect(76 + 488 * m.p, y, 488 * (1 - m.p), 22, C.cyan);
    text(`${m.gold} gold`, 78, y + 54, C.gold, 24, 'left');
    text(`${m.blue} blue`, 562, y + 54, C.cyan, 24, 'right');
    if (m.n) text(`Simulated: ${m.hits} gold out of ${m.n}`, 320, y + 85, C.muted, 22);
  }

  // a right triangle and its three sides
  function triangle() {
    const x = 96;
    const y = 298;
    const scale = Math.min(360 / m.adj, 218 / m.op);
    const xe = x + m.adj * scale;
    const yt = y - m.op * scale;
    poly([[x, y], [xe, y], [xe, yt]], '#1f444d');
    line(x, y, xe, y, C.cyan, 4);
    line(xe, y, xe, yt, C.gold, 4);
    line(x, y, xe, yt, C.violet, 4);
    line(xe - 14, y, xe - 14, y - 14, C.muted, 2);
    line(xe - 14, y - 14, xe, y - 14, C.muted, 2);
    ctx.beginPath();
    ctx.arc(x, y, 36, -m.angle * Math.PI / 180, 0);
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(`${m.angle}°`, x - 10, y + 7, C.gold, 25, 'right');
    text(`adj ${fmt(m.adj)}`, x + (xe - x) / 2, y + 35, C.cyan, 23);
    text(`opp ${fmt(m.op)}`, xe + 14, (y + yt) / 2, C.gold, 23, 'left');
    text(`hyp ${m.hyp}`, (x + xe) / 2 - 12, (y + yt) / 2 - 20, C.violet, 23, 'right');
  }

  // multiplying at every step against adding the same amount at every step
  function growth() {
    const left = 84;
    const right = 594;
    const top = 62;
    const bottom = 300;
    const n = Math.max(1, m.series.length - 1);
    const max = Math.max(...m.series, ...m.linear, 1);
    const min = Math.min(0, ...m.linear);
    const X = (i) => left + (right - left) * i / n;
    const Y = (v) => bottom - (bottom - top) * (v - min) / (max - min);
    for (let i = 0; i <= 4; i++) {
      const v = min + (max - min) * i / 4;
      line(left, Y(v), right, Y(v), C.grid, 1);
      text(minus(fmt(v)), left - 9, Y(v) + 6, C.muted, 18, 'right');
    }
    for (let i = 0; i <= n; i++) { line(X(i), top, X(i), bottom, C.grid, 1); text(i, X(i), 326, C.muted, 20); }
    const series = (values, color, dash) => {
      ctx.setLineDash(dash);
      values.forEach((v, i) => { if (i) line(X(i - 1), Y(values[i - 1]), X(i), Y(v), color, 3); });
      ctx.setLineDash([]);
      values.forEach((v, i) => dot(X(i), Y(v), color, 6));
    };
    series(m.linear, C.cyan, [9, 7]);
    series(m.series, C.gold, []);
    line(116, 354, 156, 354, C.gold, 4);
    dot(136, 354, C.gold, 6);
    text('Multiply', 168, 361, C.gold, 22, 'left');
    ctx.setLineDash([9, 7]);
    line(322, 354, 362, 354, C.cyan, 4);
    ctx.setLineDash([]);
    text('Add a fixed change', 374, 361, C.cyan, 22, 'left');
  }
}
