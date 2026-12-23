// One line chart for the laboratories. It is drawn at the size it is shown, so its text never shrinks on a phone.
// The row under the title names every line and gives its latest value; pointing at the chart, or the arrow keys
// when it has the focus, shows the values at another place instead. No physics and no dependencies.
export const SERIES = { gold: '#cf8f33', cyan: '#1fa2bf', violet: '#8f7ff0', pale: '#c9cfd6' };
const INK = '#ece8e1', SOFT = '#b9b4ab', QUIET = '#9d988f', HAIR = 'rgba(255,255,255,.09)', AXIS = 'rgba(255,255,255,.24)', WELL = '#0e0f13';
const FONT = 'Inter,system-ui,sans-serif';

/** Round axis numbers (steps of 1, 2 or 5) that cover min to max. */
export function niceTicks(min, max, count = 4) {
  if (![min, max].every(Number.isFinite)) throw RangeError('Invalid axis');
  if (max - min < 1e-12 * Math.max(1, Math.abs(min), Math.abs(max))) { const pad = Math.max(Math.abs(max) * 0.05, 1e-6); min -= pad; max += pad; }
  const rough = (max - min) / count, power = 10 ** Math.floor(Math.log10(rough)), step = [1, 2, 5, 10].find((m) => m * power >= rough * 0.999) * power;
  const first = Math.floor(min / step + 1e-9), last = Math.ceil(max / step - 1e-9), digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return { min: first * step, max: last * step, step, digits, ticks: Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(digits + 2))) };
}
const number = (v, digits) => { const t = v.toFixed(Math.min(digits, 8)); return (Number(t) === 0 ? t.replace('-', '') : t).replace('-', '−'); };

/**
 * Turns an <svg> into a chart. draw({ title, unit, x: { min, max, step, format }, y: { min, max }, digits, series: [{ label, color, points: [[x, y], …] }] })
 * y.min and y.max only widen the range the data already covers. now: the x value to show while nobody points at the chart.
 * A series can carry end: 'Name', written beside the end of its line; names that would touch are moved apart.
 */
export function lineChart(svg, { height = 236 } = {}) {
  let spec = null, hover = null, at = null, geometry = null;
  const ruler = document.createElement('canvas').getContext('2d');
  const wide = (text, weight = 400, size = 13) => { ruler.font = `${weight} ${size}px ${FONT}`; return ruler.measureText(text).width; };
  const add = (name, attrs, text, to = svg) => { const o = document.createElementNS('http://www.w3.org/2000/svg', name); for (const k in attrs) o.setAttribute(k, attrs[k]); if (text !== undefined) o.textContent = text; to.append(o); return o; };
  svg.style.fontFamily = FONT; svg.style.fontVariantNumeric = 'tabular-nums'; svg.style.touchAction = 'pan-y'; svg.tabIndex = 0;

  function paint() {
    const W = Math.round(svg.clientWidth); if (!spec || !W) return;
    at = hover ?? (spec.now === undefined ? null : nearest(spec.now));
    const { title, unit = '', x, y = {}, series } = spec, tidy = (v) => number(v, spec.digits ?? 1) + (unit ? ` ${unit}` : '');
    const values = series.flatMap((s) => s.points.map((p) => p[1])).filter(Number.isFinite), short = height < 190;
    const axis = niceTicks(Math.min(...values, y.min ?? Infinity), Math.max(...values, y.max ?? -Infinity), short ? 3 : 4);
    svg.setAttribute('viewBox', `0 0 ${W} ${height}`); svg.replaceChildren();
    add('text', { x: 14, y: 24, fill: INK, 'font-size': 14, 'font-weight': 600 }, title);
    // names and values: beside the title where there is room, otherwise below it
    const place = at === null ? null : series[0].points[at]?.[0], rows = series.map((s) => ({ s, value: tidy((at === null ? s.points.at(-1) : s.points[at] ?? s.points.at(-1))[1]) }));
    const size = rows.map((r) => 22 + wide(`${r.s.label} `) + wide(r.value, 600)), total = size.reduce((a, b) => a + b + 18, -18), beside = 14 + wide(title, 600, 14) + 26 + total <= W - 14;
    let gx = beside ? W - 14 - total : 14, gy = beside ? 24 : 47;
    rows.forEach((r, i) => {
      if (gx > 14 && gx + size[i] > W - 8) { gx = 14; gy += 21; }
      add('line', { x1: gx, x2: gx + 15, y1: gy - 4.5, y2: gy - 4.5, stroke: r.s.color, 'stroke-width': 3, 'stroke-linecap': 'round' });
      const t = add('text', { x: gx + 22, y: gy, 'font-size': 13, fill: SOFT }, `${r.s.label} `); add('tspan', { fill: INK, 'font-weight': 600 }, r.value, t); gx += size[i] + 18;
    });
    const left = 14 + Math.max(...axis.ticks.map((v) => wide(number(v, axis.digits), 400, 12))) + 9, named = series.filter((s) => s.end), right = W - 18 - (named.length ? Math.max(...named.map((s) => wide(s.end, 600, 12))) + 8 : 0), top = gy + 22, bottom = height - 32;
    const X = (v) => left + (right - left) * (v - x.min) / (x.max - x.min), Y = (v) => bottom - (bottom - top) * (v - axis.min) / (axis.max - axis.min);
    axis.ticks.forEach((v, i) => { add('line', { x1: left, x2: right, y1: Y(v), y2: Y(v), stroke: i ? HAIR : AXIS }); add('text', { x: left - 9, y: Y(v) + 4, fill: QUIET, 'font-size': 12, 'text-anchor': 'end' }, number(v, axis.digits)); });
    const pill = place === null || place === undefined ? null : (() => { const text = x.format(place, true), half = wide(text, 600, 12) / 2 + 6; return { text, half, cx: Math.max(left + half, Math.min(right - half + 6, X(place))) }; })();
    const marks = []; for (let v = x.min; v <= x.max + x.step * 1e-6; v += x.step) marks.push(v);
    const every = marks.length > 2 && (right - left) / (marks.length - 1) < Math.max(...marks.map((v) => wide(x.format(v), 400, 12))) + 10 ? 2 : 1;
    marks.forEach((v, i) => i % every || pill && Math.abs(X(v) - pill.cx) < pill.half + wide(x.format(v), 400, 12) / 2 + 4 ? null : add('text', { x: X(v), y: bottom + 20, fill: QUIET, 'font-size': 12, 'text-anchor': i === marks.length - 1 && X(v) > W - 34 ? 'end' : 'middle' }, x.format(v)));
    if (place !== null && place !== undefined) add('line', { x1: X(place), x2: X(place), y1: top, y2: bottom, stroke: 'rgba(255,255,255,.4)' });
    for (const s of series) add('polyline', { points: s.points.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' '), fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
    for (const s of series) { const p = at === null ? (spec.ends === false ? null : s.points.at(-1)) : s.points[at]; if (p) add('circle', { cx: X(p[0]), cy: Y(p[1]), r: 4.5, fill: s.color, stroke: WELL, 'stroke-width': 2 }); }
    if (pill) { add('rect', { x: pill.cx - pill.half, y: bottom + 6, width: pill.half * 2, height: 20, rx: 5, fill: '#2a2b31' }); add('text', { x: pill.cx, y: bottom + 20, fill: INK, 'font-size': 12, 'font-weight': 600, 'text-anchor': 'middle' }, pill.text); }
    const names = named.map((s) => ({ s, from: Y(s.points.at(-1)[1]), y: Y(s.points.at(-1)[1]) })).sort((a, b) => a.y - b.y);
    names.forEach((n, i) => { if (i) n.y = Math.max(n.y, names[i - 1].y + 16); }); const over = names.length ? names.at(-1).y - (bottom - 4) : 0; if (over > 0) names.at(-1).y -= over; for (let i = names.length - 2; i >= 0; i--) names[i].y = Math.min(names[i].y, names[i + 1].y - 16);
    for (const n of names) { add('path', { d: `M${right + 2} ${n.from}L${right + 11} ${n.y}`, stroke: n.s.color, 'stroke-width': 1.5, fill: 'none' }); add('text', { x: right + 14, y: n.y + 4, fill: INK, 'font-size': 12, 'font-weight': 600 }, n.s.end); }
    geometry = { left, right, x };
    svg.setAttribute('aria-label', `${title}${place === null || place === undefined ? '' : ` at ${x.format(place, true)}`}: ${rows.map((r) => `${r.s.label} ${r.value}`).join(', ')}`);
  }
  const nearest = (v) => { let best = 0; spec.series[0].points.forEach((p, i, all) => { if (Math.abs(p[0] - v) < Math.abs(all[best][0] - v)) best = i; }); return best; };
  const point = (event) => { if (!geometry || spec.series[0].points.length < 2) return; const box = svg.getBoundingClientRect(), { left, right, x } = geometry, px = (event.clientX - box.left) * svg.clientWidth / box.width; const next = nearest(x.min + (x.max - x.min) * Math.max(0, Math.min(1, (px - left) / (right - left)))); if (next !== hover) { hover = next; paint(); } };
  const leave = () => { if (hover !== null) { hover = null; paint(); } };
  svg.addEventListener('pointermove', point); svg.addEventListener('pointerdown', point); svg.addEventListener('pointerleave', leave); svg.addEventListener('blur', leave);
  svg.addEventListener('keydown', (event) => { const last = (spec?.series[0].points.length ?? 0) - 1, step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]; if (event.key === 'Escape') leave(); if (!step || last < 1) return; event.preventDefault(); hover = Math.max(0, Math.min(last, (at ?? (step > 0 ? -1 : last + 1)) + step * Math.max(1, Math.round(last / 60)))); paint(); });
  let width = 0; new ResizeObserver(() => { if (svg.clientWidth !== width) { width = svg.clientWidth; paint(); } }).observe(svg);
  return { draw(next) { spec = next; if (hover !== null && hover > next.series[0].points.length - 1) hover = null; paint(); } };
}
