// Turning a page of the Academy site into something a panel can show: the page's own words, pictures and links, in order, as plain
// blocks. It reads a parsed document (DOMParser in the headset); nothing on the page runs, and only these properties of a node are used:
// nodeType, tagName, childNodes, getAttribute and textContent. That keeps it testable without a browser.
//
//   { t: 'h', level, text }                          a heading
//   { t: 'p', text, links: [{ text, href }] }        a paragraph (links are the ones inside it)
//   { t: 'eyebrow', text }                           the small label above a heading
//   { t: 'li', text, links, depth, mark }            a list item (mark is "•" or "1.")
//   { t: 'link', text, href }                        a link on its own
//   { t: 'card', title, eyebrow, text, href }        a link that holds a heading and text: a lab, a lesson, a module
//   { t: 'img', src, alt }                           a picture
//   { t: 'quote', text }                             a quotation
//   { t: 'pre', text }                               preformatted text
//   { t: 'table', head: [..], rows: [[..]] }         a table, as text
//   { t: 'rule' }                                    a divider

const ELEMENT = 1;
const TEXT = 3;

// Never shown: scripts and styles, things that are controls of the page (the reader cannot press them), and the page's own navigation.
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'CANVAS', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT', 'SELECT',
  'TEXTAREA', 'BUTTON', 'NAV', 'FOOTER', 'AUDIO', 'VIDEO', 'MAP', 'DIALOG', 'HEAD', 'META', 'LINK', 'TITLE']);
const INLINE = new Set(['A', 'SPAN', 'EM', 'STRONG', 'B', 'I', 'U', 'CODE', 'SMALL', 'SUP', 'SUB', 'MARK', 'ABBR', 'TIME', 'CITE', 'Q', 'BR',
  'WBR', 'LABEL', 'KBD', 'S', 'DEL', 'INS', 'DFN', 'VAR', 'SAMP', 'BDI', 'BDO', 'DATA', 'RUBY', 'RT', 'RP']);
// Elements that keep their text apart from what is next to them even when the markup has no space between (a style may make a <span> a block).
const APART = new Set(['SPAN', 'LABEL', 'DIV', 'P', 'LI', 'SECTION', 'ARTICLE', 'ASIDE', 'TD', 'TH', 'DT', 'DD', 'FIGCAPTION', 'SUMMARY']);
const HEADING = /^H([1-6])$/;
const MAX_BLOCKS = 600;

const tag = (n) => (n.nodeType === ELEMENT ? String(n.tagName).toUpperCase() : '');
const attr = (n, name) => (n.nodeType === ELEMENT && n.getAttribute ? n.getAttribute(name) : null);
const classes = (n) => ` ${attr(n, 'class') ?? ''} `.replace(/\s+/g, ' ');
const hasClass = (n, name) => classes(n).includes(` ${name} `);
const kids = (n) => Array.from(n.childNodes ?? []);
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** True for an element the reader does not show. */
function skipped(n) {
  const t = tag(n);
  if (SKIP.has(t)) return true;
  if (attr(n, 'hidden') !== null) return true;
  if (attr(n, 'aria-hidden') === 'true') return true;
  if (hasClass(n, 'sr-only') || hasClass(n, 'skip-link') || hasClass(n, 'visually-hidden')) return true;
  const role = attr(n, 'role');
  if (role === 'navigation' || role === 'banner' || role === 'contentinfo' || role === 'search') return true;
  return false;
}

function absolute(href, base) {
  if (!href) return null;
  const h = String(href).trim();
  if (!h || h.startsWith('#') || /^(javascript|mailto|tel|data|blob):/i.test(h)) return null;
  try { return new URL(h, base).href; } catch { return null; }
}

/** The text of some nodes, with the links inside them. */
function inline(nodes, base) {
  let text = '';
  const links = [];
  const add = (n) => {
    if (n.nodeType === TEXT) { text += n.textContent ?? n.nodeValue ?? ''; return; }
    if (n.nodeType !== ELEMENT || skipped(n)) return;
    const t = tag(n);
    if (t === 'BR' || t === 'WBR') { text += ' '; return; }
    if (t === 'IMG') { const alt = clean(attr(n, 'alt')); if (alt) text += ` ${alt} `; return; }
    const start = text.length;
    if (APART.has(t) || HEADING.test(t)) text += ' ';
    kids(n).forEach(add);
    if (APART.has(t) || HEADING.test(t)) text += ' ';
    if (t === 'A') {
      const href = absolute(attr(n, 'href'), base);
      const label = clean(text.slice(start));
      if (href && label) links.push({ text: label, href });
    }
  };
  nodes.forEach(add);
  return { text: clean(text), links };
}

/** The best picture address for an <img> or <picture>: a webp source when there is one, else the img. */
function pictureSrc(n, base) {
  let img = n;
  let webp = null;
  let other = null;
  if (tag(n) === 'PICTURE') {
    for (const c of kids(n)) {
      if (tag(c) === 'IMG') { img = c; continue; }
      if (tag(c) !== 'SOURCE') continue;
      const type = attr(c, 'type') ?? '';
      const set = attr(c, 'srcset');
      if (!set) continue;
      if (/webp/i.test(type)) webp = webp ?? set;
      else if (!/avif/i.test(type)) other = other ?? set;
    }
  }
  const first = (set) => (set ?? '').split(',')[0]?.trim().split(/\s+/)[0];
  const src = absolute(first(webp) || attr(img, 'src') || first(attr(img, 'srcset')) || first(other), base);
  // alt="" says the picture is decoration (the Academy's badges and backdrops): it is left out. No alt at all is a picture to show.
  return { src, alt: clean(attr(img, 'alt')), decorative: attr(img, 'alt') === '' };
}

const firstOf = (n, pred) => {
  for (const c of kids(n)) {
    if (c.nodeType !== ELEMENT || skipped(c)) continue;
    if (pred(c)) return c;
    const deep = firstOf(c, pred);
    if (deep) return deep;
  }
  return null;
};
const textOf = (n) => inline(kids(n), '').text;

/** The small label a card or a section has above its title: "eyebrow", or a card's own path ("Math › Equations · Lesson 7 of 12"). */
const isEyebrow = (n) => /(^|\s|__)(eyebrow|path)(\s|$)/.test(attr(n, 'class') ?? '');

/** A link that holds its own heading and text is a card: a lab, a lesson or a module of the site. */
function asCard(a, base) {
  const href = absolute(attr(a, 'href'), base);
  if (!href) return null;
  const heading = firstOf(a, (c) => HEADING.test(tag(c)));
  if (!heading) return null;
  const eyebrow = firstOf(a, (c) => isEyebrow(c) && textOf(c).length > 0);
  const body = firstOf(a, (c) => tag(c) === 'P' && !isEyebrow(c) && !hasClass(c, 'progress') && textOf(c).length > 0);
  return {
    t: 'card',
    title: textOf(heading),
    eyebrow: eyebrow ? textOf(eyebrow) : '',
    text: body ? textOf(body) : '',
    href,
  };
}

function tableOf(n) {
  const rows = [];
  const walkRows = (node) => {
    for (const c of kids(node)) {
      if (c.nodeType !== ELEMENT || skipped(c)) continue;
      const t = tag(c);
      if (t === 'TR') rows.push({ head: kids(c).some((x) => tag(x) === 'TH') && !kids(c).some((x) => tag(x) === 'TD'), cells: kids(c).filter((x) => tag(x) === 'TH' || tag(x) === 'TD').map(textOf) });
      else if (t === 'THEAD' || t === 'TBODY' || t === 'TFOOT') walkRows(c);
    }
  };
  walkRows(n);
  const headRow = rows.find((r) => r.head);
  const body = rows.filter((r) => r !== headRow && r.cells.some(Boolean)).map((r) => r.cells);
  if (!body.length && !headRow) return null;
  return { t: 'table', head: headRow ? headRow.cells : [], rows: body };
}

/** Blocks for everything under `root`. */
function blocksOf(root, base, out) {
  let run = []; // inline nodes waiting to become a paragraph
  // A run of text and inline things becomes a paragraph; one that is only a link is a link.
  const paragraph = (nodes) => {
    const { text, links } = inline(nodes, base);
    if (!text) return;
    if (links.length === 1 && links[0].text === text) out.push({ t: 'link', text, href: links[0].href });
    else out.push({ t: 'p', text, links });
  };
  const flush = () => {
    if (!run.length) return;
    const nodes = run;
    run = [];
    paragraph(nodes);
  };
  const walk = (n, depth = 0) => {
    if (out.length >= MAX_BLOCKS) return;
    if (n.nodeType === TEXT) { run.push(n); return; }
    if (n.nodeType !== ELEMENT) return;
    if (skipped(n)) return;
    const t = tag(n);
    const heading = HEADING.exec(t);
    if (heading) { flush(); const text = textOf(n); if (text) out.push({ t: 'h', level: Number(heading[1]), text }); return; }

    if (t === 'A') {
      const block = firstOf(n, (c) => HEADING.test(tag(c)) || tag(c) === 'P' || tag(c) === 'DIV');
      if (block) { flush(); const card = asCard(n, base); if (card) { out.push(card); return; } }
      run.push(n);
      return;
    }
    if (INLINE.has(t)) { run.push(n); return; }

    flush();
    switch (t) {
      case 'P': {
        if (hasClass(n, 'eyebrow')) { const text = textOf(n); if (text) out.push({ t: 'eyebrow', text }); return; }
        paragraph(kids(n));
        return;
      }
      case 'UL': case 'OL': {
        let i = 0;
        for (const li of kids(n)) {
          if (tag(li) !== 'LI' || skipped(li)) continue;
          i += 1;
          // An item with a heading in it is a piece of the page and not a line of text: the site lays its lesson cards out as lists.
          if (firstOf(li, (c) => HEADING.test(tag(c)))) { kids(li).forEach((c) => walk(c, depth)); flush(); continue; }
          const mark = t === 'OL' ? `${i}.` : '•';
          // An item that is only a link is a link; one with other things inside is a list item (its own sub-lists follow it).
          const lead = kids(li).filter((c) => !['UL', 'OL'].includes(tag(c)));
          const { text, links } = inline(lead, base);
          const sub = kids(li).filter((c) => ['UL', 'OL'].includes(tag(c)));
          if (links.length === 1 && links[0].text === text && !sub.length) out.push({ t: 'link', text, href: links[0].href });
          else if (text) out.push({ t: 'li', text, links, depth, mark });
          sub.forEach((s) => walk(s, depth + 1));
        }
        return;
      }
      case 'BLOCKQUOTE': {
        const { text } = inline(kids(n), base);
        if (text) out.push({ t: 'quote', text });
        return;
      }
      case 'PRE': {
        const text = String(n.textContent ?? '').replace(/\s+$/g, '').slice(0, 2000);
        if (text.trim()) out.push({ t: 'pre', text });
        return;
      }
      case 'HR': out.push({ t: 'rule' }); return;
      case 'IMG': case 'PICTURE': {
        const { src, alt, decorative } = pictureSrc(n, base);
        if (src && !decorative) out.push({ t: 'img', src, alt });
        return;
      }
      case 'FIGURE': {
        const pic = firstOf(n, (c) => tag(c) === 'IMG' || tag(c) === 'PICTURE');
        const cap = firstOf(n, (c) => tag(c) === 'FIGCAPTION');
        if (pic) {
          const { src, alt, decorative } = pictureSrc(pic, base);
          if (src && !(decorative && !cap)) out.push({ t: 'img', src, alt: cap ? textOf(cap) : alt });
        }
        return;
      }
      case 'TABLE': { const table = tableOf(n); if (table) out.push(table); return; }
      case 'DETAILS': {
        const summary = kids(n).find((c) => tag(c) === 'SUMMARY');
        if (summary) { const text = textOf(summary); if (text) out.push({ t: 'h', level: 3, text }); }
        kids(n).filter((c) => c !== summary).forEach((c) => walk(c, depth));
        flush();
        return;
      }
      default:
        kids(n).forEach((c) => walk(c, depth));
        flush();
    }
  };
  walk(root);
  flush();
  return out;
}

/**
 * The reader's view of a page: its title, description and blocks.
 * `doc` is a parsed document (or anything shaped like one: documentElement and a way to find <main>/<body>); `base` is its address.
 */
export function blocksFromDocument(doc, base) {
  const top = doc.documentElement ?? doc;
  const find = (name) => firstOf(top, (c) => tag(c) === name) ?? null;
  // The head is not shown, but its title and description are read.
  const search = (n, pred) => {
    for (const c of kids(n)) {
      if (c.nodeType !== ELEMENT) continue;
      if (pred(c)) return c;
      const deep = search(c, pred);
      if (deep) return deep;
    }
    return null;
  };
  const titleEl = search(top, (c) => tag(c) === 'TITLE');
  const rawTitle = clean(doc.title ?? '') || clean(titleEl?.textContent ?? '');
  const root = find('MAIN') ?? doc.body ?? find('BODY') ?? top;
  const out = [];
  if (root) blocksOf(root, base, out);
  const first = out.find((b) => b.t === 'h' && b.level === 1);
  const metaEl = search(top, (c) => tag(c) === 'META' && attr(c, 'name') === 'description');
  const cleaned = rawTitle.replace(/\s*[|·–—-]\s*(Hive )?Academy.*$/i, '').trim();
  return {
    title: first?.text || cleaned || rawTitle || new URL(base).hostname,
    description: metaEl ? clean(attr(metaEl, 'content')) : '',
    blocks: out,
  };
}
