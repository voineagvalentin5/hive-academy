// Turning a page of the Academy site into something a panel can show: the page's own words, pictures and links, in order, as plain
// blocks. It reads a parsed document (DOMParser in the headset); nothing on the page runs, and only these properties of a node are used:
// nodeType, tagName, childNodes, getAttribute and textContent. That keeps it testable without a browser.
//
//   { t: 'h', level, text }                          a heading
//   { t: 'p', text, links: [{ text, href }] }        a paragraph (links are the ones inside it)
//   { t: 'eyebrow', text }                           the small label above a heading
//   { t: 'li', text, links, depth, mark }            a list item (mark is "•" or "1.")
//   { t: 'link', text, href }                        a link on its own
//   { t: 'links', links: [{ text, href }] }          a row of links with nothing said between them
//   { t: 'card', title, eyebrow, text, href }        a link that holds a heading and text: a lab, a lesson, a module
//   { t: 'img', src, alt, w, h }                     a picture (w and h when the page says its size)
//   { t: 'quote', text }                             a quotation
//   { t: 'pre', text }                               preformatted text
//   { t: 'table', head: [..], rows: [[..]] }         a table, as text
//   { t: 'rule' }                                    a divider
//
// Two more kinds are not on any page: the learning guides (guides.js) add rows of things to press, 'acts', and cards with an act.

const ELEMENT = 1;
const TEXT = 3;

// Never shown: scripts and styles, things that are controls of the page (the reader cannot press them), and the page's own navigation.
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'CANVAS', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT', 'SELECT',
  'TEXTAREA', 'BUTTON', 'FIELDSET', 'LEGEND', 'LABEL', 'OUTPUT', 'PROGRESS', 'METER', 'DATALIST', 'NAV', 'FOOTER', 'AUDIO', 'VIDEO', 'MAP', 'DIALOG', 'HEAD', 'META', 'LINK', 'TITLE']);
const INLINE = new Set(['A', 'SPAN', 'EM', 'STRONG', 'B', 'I', 'U', 'CODE', 'SMALL', 'SUP', 'SUB', 'MARK', 'ABBR', 'TIME', 'CITE', 'Q', 'BR',
  'WBR', 'KBD', 'S', 'DEL', 'INS', 'DFN', 'VAR', 'SAMP', 'BDI', 'BDO', 'DATA', 'RUBY', 'RT', 'RP']);
// Elements that keep their text apart from what is next to them even when the markup has no space between (a style may make a <span> a block).
const APART = new Set(['SPAN', 'DIV', 'P', 'LI', 'SECTION', 'ARTICLE', 'ASIDE', 'TD', 'TH', 'DT', 'DD', 'FIGCAPTION', 'SUMMARY']);
const LIVE = /(^|[-_])(status|loading|toast)$/; // what the site calls such lines: id="holo-status", class="loading"
const CONTROL = new Set(['LABEL', 'INPUT', 'SELECT', 'TEXTAREA', 'OUTPUT']);
const HEADING = /^H([1-6])$/;
const MAX_BLOCKS = 600;
const ICON = 96; // pixels wide on the page

const tag = (n) => (n.nodeType === ELEMENT ? String(n.tagName).toUpperCase() : '');
const attr = (n, name) => (n.nodeType === ELEMENT && n.getAttribute ? n.getAttribute(name) : null);
const classes = (n) => ` ${attr(n, 'class') ?? ''} `.replace(/\s+/g, ' ');
const hasClass = (n, name) => classes(n).includes(` ${name} `);
const kids = (n) => Array.from(n.childNodes ?? []);
// one space between words, and none before a full stop or a comma that stands after an element of its own ("Walk mode ." in the markup)
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/ ([.,;])(?=\s|$)/g, '$1').trim();
const GUIDE = 'hive-depth'; // where the page puts its learning guide: its script fills it in, and the HUD does that itself (guides.js)

/** True for an element the reader does not show. */
function skipped(n) {
  const t = tag(n);
  if (SKIP.has(t)) return true;
  if (attr(n, 'hidden') !== null) return true;
  if (attr(n, 'aria-hidden') === 'true') return true;
  if (attr(n, 'id') === GUIDE) return true;
  if (hasClass(n, 'sr-only') || hasClass(n, 'skip-link') || hasClass(n, 'visually-hidden')) return true;
  const role = attr(n, 'role');
  if (role === 'navigation' || role === 'banner' || role === 'contentinfo' || role === 'search') return true;
  // a line the page keeps changing ("Loading…", a score): what stands there before its script runs says nothing
  if (role === 'status' || role === 'alert' || role === 'log' || role === 'timer') return true;
  if ([attr(n, 'id'), ...(attr(n, 'class') ?? '').split(/\s+/)].some((name) => LIVE.test(name ?? ''))) return true;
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
  let linkEnd = -1; // where the last link's words end
  // A link and the thing right after it are two things, set apart by the page's style ("‹ Ancient Israel" and "Jerusalem" beside it).
  const addAll = (list) => list.forEach((c) => {
    if (text.length === linkEnd && c.nodeType === ELEMENT && !/^SU[BP]$/.test(tag(c))) text += ' ';
    add(c);
  });
  const add = (n) => {
    if (n.nodeType === TEXT) { text += n.textContent ?? n.nodeValue ?? ''; return; }
    if (n.nodeType !== ELEMENT || skipped(n)) return;
    const t = tag(n);
    if (t === 'BR' || t === 'WBR') { text += ' '; return; }
    if (t === 'IMG') { const alt = clean(attr(n, 'alt')); if (alt) text += ` ${alt} `; return; }
    const start = text.length;
    if (APART.has(t) || HEADING.test(t)) text += ' ';
    addAll(kids(n));
    if (APART.has(t) || HEADING.test(t)) text += ' ';
    if (t === 'A') {
      const href = absolute(attr(n, 'href'), base);
      const label = clean(text.slice(start));
      if (href && label) links.push({ text: label, href });
      linkEnd = text.length;
    }
  };
  addAll(nodes);
  return { text: clean(text), links };
}

/** "<strong>Press</strong><span>A scribe…</span>" is a name and what it says: the page's style sets them apart, and here a colon does. */
function named(nodes) {
  const some = nodes.filter((n) => n.nodeType === ELEMENT || (n.textContent ?? n.nodeValue ?? '').trim());
  const [name, next] = some;
  if (!next || !['STRONG', 'B'].includes(tag(name)) || !['SPAN', 'P', 'DIV'].includes(tag(next)) || /[:.!?]\s*$/.test(textOf(name))) return nodes;
  const at = nodes.indexOf(name) + 1;
  return [...nodes.slice(0, at), { nodeType: TEXT, textContent: ': ' }, ...nodes.slice(at)];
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
  const size = ['width', 'height'].map((k) => Number(attr(img, k)) || 0);
  const shape = size[0] && size[1] ? { w: size[0], h: size[1] } : {};
  // alt="" says the picture is decoration (the Academy's badges and backdrops): it is left out, and so is an icon, by its size on the page.
  // No alt at all is a picture to show.
  return { src, alt: clean(attr(img, 'alt')), shape, decorative: attr(img, 'alt') === '' || (size[0] > 0 && size[0] <= ICON) };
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
  if (!heading) return asSmallCard(a, href);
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

/** The same without a heading: <small>ASTRONOMY</small><b>Hive Astra →</b><span>Continue from ...</span>. Null when it is a link in words. */
function asSmallCard(a, href) {
  const parts = kids(a).filter((c) => c.nodeType === ELEMENT && !skipped(c) && textOf(c));
  const at = parts.findIndex((c) => tag(c) === 'B' || tag(c) === 'STRONG');
  if (at < 0 || at === parts.length - 1) return null;
  return { t: 'card', title: textOf(parts[at]).replace(/\s*[→›]$/, ''), eyebrow: parts.slice(0, at).map(textOf).join(' · '), text: parts.slice(at + 1).map(textOf).join(' '), href };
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

/** True when there is nothing but links in these nodes, with at most a dot or a bar between them. */
function onlyLinks(nodes) {
  let some = false;
  const only = (list) => list.every((n) => {
    if (n.nodeType === TEXT) return /^[\s·•|/,–—-]*$/.test(n.textContent ?? n.nodeValue ?? '');
    if (n.nodeType !== ELEMENT || skipped(n) || tag(n) === 'BR') return true;
    if (tag(n) === 'A') { some = true; return true; }
    return kids(n).length > 0 && INLINE.has(tag(n)) && only(kids(n));
  });
  return only(nodes) && some;
}

/** Blocks for everything under `root`. */
function blocksOf(root, base, out) {
  let run = []; // inline nodes waiting to become a paragraph
  // A run of text and inline things becomes a paragraph; one that is only a link is a link, and one of nothing but links a row of them.
  const paragraph = (nodes) => {
    const { text, links } = inline(nodes, base);
    if (!/[\p{L}\p{N}]/u.test(text)) return; // a dot or an arrow left over from something that is not shown
    if (text.length < 40 && /[^\s.!?…]\s?—$/u.test(text)) return; // a readout the page's script has not filled in yet: "Mass —"
    if (onlyLinks(nodes)) { // a link to a place on the same page leads nowhere in here, and is left out
      if (links.length > 1) out.push({ t: 'links', links });
      else if (links.length) out.push({ t: 'link', text: links[0].text, href: links[0].href });
    } else out.push({ t: 'p', text, links });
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
      const card = asCard(n, base);
      if (card) { flush(); out.push(card); return; }
      if (firstOf(n, (c) => HEADING.test(tag(c)) || tag(c) === 'P' || tag(c) === 'DIV')) flush();
      run.push(n);
      return;
    }
    if (INLINE.has(t)) { run.push(n); return; }

    flush();
    if (t === 'HEADER' && !firstOf(n, (c) => HEADING.test(tag(c)) || tag(c) === 'P')) {
      // the bar over an app, with its name and its buttons: only where it leads is worth showing
      const { links } = inline(kids(n), base);
      if (links.length) out.push({ t: 'links', links });
      return;
    }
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
          const { text, links } = inline(named(lead), base);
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
        const { src, alt, shape, decorative } = pictureSrc(n, base);
        if (src && !decorative) out.push({ t: 'img', src, alt, ...shape });
        return;
      }
      case 'FIGURE': {
        const pic = firstOf(n, (c) => tag(c) === 'IMG' || tag(c) === 'PICTURE');
        const cap = firstOf(n, (c) => tag(c) === 'FIGCAPTION');
        if (pic) {
          const { src, alt, shape, decorative } = pictureSrc(pic, base);
          if (src && !(decorative && !cap)) out.push({ t: 'img', src, alt: cap ? textOf(cap) : alt, ...shape });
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
      default: {
        // a control of the page with its label and its value ("Wavelength (nm)", "550"): the reader has no controls, so neither says anything
        const control = kids(n).some((c) => CONTROL.has(tag(c)));
        kids(n).forEach((c) => { if (!control || tag(c) === 'A' || (c.nodeType === ELEMENT && !INLINE.has(tag(c)))) walk(c, depth); });
        flush();
      }
    }
  };
  walk(root);
  flush();
  return out;
}

/**
 * The reader's view of a page: its title, description and blocks, and the name of its learning guide when it has one.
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
  const metaEl = search(top, (c) => tag(c) === 'META' && attr(c, 'name') === 'description');
  const guide = search(top, (c) => attr(c, 'id') === GUIDE);
  const cleaned = rawTitle.replace(/\s*[|·•–—-]\s*((Hive )?Academy|Codex Hive Labs).*$/i, '').trim();
  // the page's own heading, unless that is only the lab's name over the page
  const first = out.find((b) => b.t === 'h' && b.level === 1 && !(cleaned && /^codex hive labs\W*$/i.test(b.text)));
  return {
    title: first?.text || cleaned || rawTitle || new URL(base).hostname,
    description: metaEl ? clean(attr(metaEl, 'content')) : '',
    guide: (guide && attr(guide, 'data-lesson')) || null,
    blocks: out,
  };
}
