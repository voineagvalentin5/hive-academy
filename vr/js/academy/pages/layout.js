// Laying out a page's blocks (blocks.js) in one column, for the reader to draw. Pure: how wide a piece of text is comes from the caller
// (a canvas in the headset, a stub in the tests), and so do the type sizes (`style`), so the same code serves any panel.
//
// layout(blocks, { width, measure, style }) -> { items, height }. Every item has y (from the top of the page), h, and a kind:
//   text   { lines, font, lh, color, indent, mark? }   headings, paragraphs, list items, quotes, preformatted text, eyebrows
//   link   { text, href }                              a link on its own: a button
//   card   { eyebrow, title, text, href | act }        a link with a heading and text (or, in a guide, something to press)
//   chips  { chips: [{ x, w, text, href | act }] }     a row of small buttons: the links of the paragraph above, or a guide's own (acts)
//   img    { src, alt }                                a picture (its room is reserved; the picture is drawn when it arrives)
//   table  { cols, rows: [{ cells: [lines], h, head }] }
//   rule

/** Wrap `text` to `maxWidth` by words (a word wider than the line is broken). measure(text) gives a width. */
export function wrapLines(text, maxWidth, measure, maxLines = Infinity) {
  const lines = [];
  let line = '';
  const push = (s) => { lines.push(s); };
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const trial = line ? `${line} ${word}` : word;
    if (measure(trial) <= maxWidth) { line = trial; continue; }
    if (line) push(line);
    line = word;
    while (measure(line) > maxWidth && line.length > 1) { // a word too long for a line
      let cut = line.length - 1;
      while (cut > 1 && measure(line.slice(0, cut)) > maxWidth) cut -= 1;
      push(line.slice(0, cut));
      line = line.slice(cut);
    }
  }
  if (line) push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > 1 && measure(`${last}…`) > maxWidth) last = last.slice(0, -1);
    kept[maxLines - 1] = `${last.replace(/[\s,.;:]+$/, '')}…`;
    return kept;
  }
  return lines;
}

const HEADING_KEYS = { 1: 'h1', 2: 'h2', 3: 'h3', 4: 'h4', 5: 'h4', 6: 'h4' };

export function layout(blocks, { width, measure, style }) {
  const items = [];
  let y = 0;
  let prev = null; // the kind of the last thing laid out, for the space between things
  const gap = (n) => { if (items.length) y += n; };
  const text = (kind, key, str, { indent = 0, mark = null, maxLines = Infinity, w = width } = {}) => {
    const s = style[key];
    const lines = wrapLines(str, w - indent, (t) => measure(t, s.font), maxLines);
    const h = lines.length * s.lh;
    items.push({ kind: 'text', key, y, h, x: indent, w: w - indent, lines, font: s.font, lh: s.lh, color: s.color, mark, spacing: s.spacing ?? 0 });
    y += h;
  };
  // small buttons in rows, as many to a row as fit
  const buttons = (list, s, indent = 0) => {
    const rows = [];
    let row = { chips: [], x: indent };
    for (const b of list) {
      const w = Math.min(width - indent, measure(b.text, s.font) + s.padX * 2);
      if (row.x + w > width && row.chips.length) { rows.push(row); row = { chips: [], x: indent }; }
      row.chips.push({ ...b, x: row.x, w });
      row.x += w + 12;
    }
    rows.push(row);
    y += 8;
    rows.forEach((r, i) => {
      items.push({ kind: 'chips', y, h: s.h, chips: r.chips, font: s.font, padX: s.padX });
      y += s.h + (i < rows.length - 1 ? 10 : 0);
    });
  };
  const chips = (links, indent = 0, s = style.chip, { most = 8, long = 38 } = {}) => {
    const seen = new Set();
    const list = links.filter((l) => !seen.has(l.href) && seen.add(l.href)).slice(0, most);
    // one arrow each: forward, or back when the page's own says so ("‹ Ancient Israel")
    const label = (t) => {
      const said = t.replace(/^[←→‹›«»]\s*|\s*[→›»↗]$/g, '');
      return `${/^[←‹«]/.test(t) ? '←' : '→'} ${said.length > long ? `${said.slice(0, long - 1)}…` : said}`;
    };
    if (list.length) buttons(list.map((l) => ({ text: label(l.text), href: l.href })), s, indent);
  };

  for (const b of blocks) {
    switch (b.t) {
      case 'h': {
        const key = HEADING_KEYS[b.level] ?? 'h4';
        gap(prev === 'eyebrow' ? 4 : style.gapHeading[key] ?? 28);
        text('text', key, b.text);
        y += 8;
        break;
      }
      case 'eyebrow':
        gap(prev === 'h' ? 6 : 28);
        text('text', 'eyebrow', b.text.toUpperCase(), { maxLines: 2 });
        break;
      case 'p':
        gap(prev === 'h' ? 0 : 6);
        text('text', 'p', b.text);
        if (b.links.length) chips(b.links);
        y += 14;
        break;
      case 'links':
        gap(prev === 'eyebrow' ? 0 : 4);
        chips(b.links, 0, style.act, { most: 24, long: 60 }); // these are all there is here, so all of them, by their whole names
        y += 16;
        break;
      case 'acts':
        gap(prev === 'eyebrow' || prev === 'acts' ? 0 : 4);
        buttons(b.items, style.act);
        y += 16;
        break;
      case 'li':
        gap(0);
        text('text', 'li', b.text, { indent: 44 + b.depth * 36, mark: b.mark });
        if (b.links.length) chips(b.links, 44 + b.depth * 36);
        y += 8;
        break;
      case 'quote':
        gap(8);
        text('text', 'quote', b.text, { indent: 40 });
        y += 14;
        break;
      case 'pre':
        gap(8);
        text('text', 'pre', b.text, { maxLines: 14 });
        y += 14;
        break;
      case 'link': {
        gap(prev === 'link' ? 12 : 10);
        const s = style.link;
        const lines = wrapLines(b.text, width - s.padX * 2 - 60, (t) => measure(t, s.font), 2);
        const h = Math.max(s.h, lines.length * s.lh + 28);
        items.push({ kind: 'link', y, h, text: lines.join(' '), lines, href: b.href, font: s.font, lh: s.lh });
        y += h;
        break;
      }
      case 'card': {
        gap(prev === 'card' ? 18 : 12);
        const s = style.card;
        const inner = width - s.pad * 2 - 56;
        const eyebrow = b.eyebrow ? wrapLines(b.eyebrow.toUpperCase(), inner, (t) => measure(t, s.eyebrowFont), 1) : [];
        const title = wrapLines(b.title, inner, (t) => measure(t, s.titleFont), 2);
        const body = b.text ? wrapLines(b.text, inner, (t) => measure(t, s.textFont), 3) : [];
        const h = s.pad * 2 + eyebrow.length * s.eyebrowLh + title.length * s.titleLh + body.length * s.textLh + (body.length ? 6 : 0);
        items.push({ kind: 'card', y, h, eyebrow, title, body, href: b.href, act: b.act, style: s });
        y += h;
        break;
      }
      case 'img': {
        gap(14);
        const s = style.img;
        // its own shape when the page says it, else a room of the usual shape
        const h = Math.round(Math.min(s.maxH, Math.max(s.minH, width * (b.w > 0 && b.h > 0 ? b.h / b.w : s.ratio))));
        items.push({ kind: 'img', y, h, src: b.src, alt: b.alt });
        y += h;
        if (b.alt) {
          y += 8;
          text('text', 'caption', b.alt, { maxLines: 2 });
        }
        y += 14;
        break;
      }
      case 'table': {
        gap(14);
        const s = style.table;
        const cols = Math.max(b.head.length, ...b.rows.map((r) => r.length), 1);
        const colW = (width - (cols - 1) * s.gap) / cols;
        const rowsIn = [...(b.head.length ? [{ cells: b.head, head: true }] : []), ...b.rows.map((cells) => ({ cells, head: false }))].slice(0, 40);
        const rows = rowsIn.map((r) => {
          const font = r.head ? s.headFont : s.font;
          const cells = Array.from({ length: cols }, (_, i) => wrapLines(r.cells[i] ?? '', colW - s.pad * 2, (t) => measure(t, font), 6));
          return { head: r.head, cells, h: Math.max(...cells.map((c) => c.length), 1) * s.lh + s.pad * 2 };
        });
        const th = rows.reduce((n, r) => n + r.h, 0);
        items.push({ kind: 'table', y, h: th, cols, colW, gap: s.gap, rows, style: s });
        y += th + 14;
        break;
      }
      case 'rule':
        gap(18);
        items.push({ kind: 'rule', y, h: 2 });
        y += 20;
        break;
      default: break;
    }
    prev = b.t === 'eyebrow' ? 'eyebrow' : b.t === 'h' ? 'h' : b.t;
  }
  return { items, height: y };
}
