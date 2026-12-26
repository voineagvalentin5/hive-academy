// Universal Learning in the HUD. Every lesson of the Academy site has a guide in six depths, from Seeds to Researcher: a few sentences, an
// example, a picture, the words of that stage, and something to go and find. The site shows it above the lesson (learning/depth.js there).
// The guides are data the site serves (learning/*.json), so the reader can say them too: this turns a guide, or the list of them all, into
// the reader's blocks (blocks.js). The depth you pick is kept where the site keeps it, on this device only; nothing is sent anywhere.
//
//   createGuideStore(fetch)                   the site's guides, read once for the whole session
//   createGuide({ lesson, store, ... })       one lesson's guide, or the list (lesson 'catalog'): blocks() to show, act(name) when pressed
//
// An 'acts' block is a row of things to press: { t: 'acts', items: [{ act, text, on?, color? }] }; a card may have an act instead of a link.

import { ACADEMY } from './router.js';

export const CATALOG = 'catalog'; // what /learning/ calls itself where a lesson gives its name
export const FILES = ['matter.json', 'academy.json', 'stories.json', 'phonics.json']; // as on the site: a later one wins over an earlier
export const DEPTHS = [
  { name: 'Seeds', verb: 'Notice', color: '#8dd8af' },
  { name: 'Discoverer', verb: 'Describe', color: '#75d8ed' },
  { name: 'Explorer', verb: 'Explain', color: '#93b9f1' },
  { name: 'Investigator', verb: 'Measure', color: '#c7a6ef' },
  { name: 'Scholar', verb: 'Calculate', color: '#e9c16e' },
  { name: 'Researcher', verb: 'Evaluate', color: '#efac77' },
];
export const DEPTH_KEY = 'hive-academy-learning-depth-v1';
const SUBJECTS = ['Science', 'Math', 'History', 'Literacy', 'Scripture', 'Research'];
/** The pages for small children: on the site they keep nothing once the browser is closed, and offer no links out from a picture. */
const forKids = (lesson) => lesson === 'phonics' || /^bible(-|$)/.test(lesson);

const words = (v) => (typeof v === 'string' ? v.trim() : '');
/** A guide the panel can show: a name, a title, an address and six depths with something to say in each. */
const usable = (g) => Boolean(g && words(g.id) && words(g.title) && words(g.url) && Array.isArray(g.levels) && g.levels.length === DEPTHS.length && g.levels.every((l) => words(l?.explanation)));

/** The site's guides: load() reads them the first time and then gives the same ones; after a failure the next load() tries again. */
export function createGuideStore(fetchImpl) {
  let all = null;
  return {
    load() {
      all ??= Promise.all(FILES.map(async (f) => {
        const res = await fetchImpl(new URL(`/learning/${f}`, ACADEMY).href, { credentials: 'omit' });
        if (!res.ok) throw new Error(`${f}: ${res.status}`);
        return res.json();
      })).then((parts) => [...new Map(parts.flat().filter(usable).map((g) => [g.id, g])).values()]).catch((err) => { all = null; throw err; });
      return all;
    },
  };
}

/** The first sentence or two: what a card says of a guide. */
export function opening(text, most = 190) {
  const [first, ...rest] = text.trim().split(/(?<=[.!?])\s+/); // a sentence ends where a space follows, so "8.6 m" is no end
  let out = first;
  for (const s of rest) {
    if (`${out} ${s}`.length > most) break;
    out += ` ${s}`;
  }
  return out;
}

const depthRow = (depth) => [
  { t: 'eyebrow', text: 'Learning depth' },
  { t: 'acts', items: DEPTHS.map((d, i) => ({ act: `depth:${i}`, text: d.name, on: i === depth, color: d.color })) },
];

/** One guide at one depth. `open` holds what has been opened: 'answer', 'grownups', 'sources'. */
export function guideBlocks(g, depth, open = new Set()) {
  const l = g.levels[depth];
  const kids = forKids(g.id);
  const out = [
    ...depthRow(depth),
    { t: 'eyebrow', text: [DEPTHS[depth].name, DEPTHS[depth].verb, g.subject].filter(Boolean).join(' · ') },
    { t: 'h', level: 2, text: words(l.title) || g.title },
    { t: 'p', text: l.explanation, links: [] },
  ];
  if (words(l.example)) out.push({ t: 'p', text: `For example: ${l.example}`, links: [] });
  const pic = l.image;
  if (words(pic?.src)) {
    // whose picture it is stands under it, as its licence asks
    const credit = [pic.credit, pic.license].filter(Boolean).join(' · ');
    const said = [words(pic.caption) || words(pic.alt), credit && `Image: ${credit}`].filter(Boolean).map((s) => s.replace(/\.$/, '')).join('. ');
    out.push({ t: 'img', src: new URL(pic.src, ACADEMY).href, alt: said, w: pic.w, h: pic.h });
  }
  if (Array.isArray(l.words) && l.words.length) {
    out.push({ t: 'h', level: 3, text: 'Words for this stage' });
    for (const [word, means] of l.words) out.push({ t: 'li', text: `${word}: ${means}`, links: [], depth: 0, mark: '•' });
  } else if (Array.isArray(g.vocabulary) && g.vocabulary.length) {
    out.push({ t: 'p', text: `Vocabulary: ${g.vocabulary.slice(0, Math.min(6, depth + 2)).join(', ')}.`, links: [] });
  }
  if (words(l.quest)) {
    out.push({ t: 'h', level: 3, text: 'Your quest' }, { t: 'p', text: l.quest, links: [] });
    if (words(l.answer)) out.push(open.has('answer') ? { t: 'quote', text: l.answer } : { t: 'acts', items: [{ act: 'open:answer', text: 'Reveal an explanation' }] });
  }
  const ways = [];
  if (depth > 0) ways.push({ act: `go:${depth - 1}`, text: '← Simpler explanation' });
  if (depth < DEPTHS.length - 1) ways.push({ act: `go:${depth + 1}`, text: 'Explore deeper →' });
  out.push({ t: 'acts', items: ways });

  // for grown-ups and for the careful reader: closed until asked for
  if (words(g.source)) out.push({ t: 'p', text: `Source context: ${g.source}`, links: [] });
  const sources = (Array.isArray(g.sources) ? g.sources : []).filter((s) => words(s?.label) && words(s?.url)).map((s) => ({ text: s.label, href: s.url }));
  if (words(pic?.link) && !kids) sources.push({ text: `The picture: ${pic.credit || 'its page'}`, href: pic.link });
  const closed = [];
  if (words(l.grownups) && !open.has('grownups')) closed.push({ act: 'open:grownups', text: 'For grown-ups: about this stage' });
  if (sources.length && !open.has('sources')) closed.push({ act: 'open:sources', text: kids ? 'For grown-ups: sources for this guide' : 'Sources for this guide' });
  if (closed.length) out.push({ t: 'acts', items: closed });
  if (words(l.grownups) && open.has('grownups')) out.push({ t: 'h', level: 3, text: 'For grown-ups: about this stage' }, { t: 'p', text: l.grownups, links: [] });
  if (sources.length && open.has('sources')) {
    out.push({ t: 'h', level: 3, text: 'Sources for this guide' });
    for (const s of sources) out.push({ t: 'link', ...s });
  }
  return out;
}

/** Every guide of the site as cards, by subject, each with what it says at the chosen depth. */
export function catalogBlocks(guides, depth, subject = '') {
  const known = [...new Set([...SUBJECTS, ...guides.map((g) => g.subject)])].filter((s) => s && guides.some((g) => g.subject === s));
  const out = [
    { t: 'h', level: 1, text: 'One universe. Every learner.' },
    { t: 'p', text: 'Six levels of understanding. Every subject is open at every level: there are no age or grade limits.', links: [] },
    ...depthRow(depth),
    { t: 'eyebrow', text: 'Subject' },
    { t: 'acts', items: ['', ...known].map((s) => ({ act: `subject:${s}`, text: s || 'All subjects', on: s === subject })) },
  ];
  for (const s of known.filter((k) => !subject || k === subject)) {
    const list = guides.filter((g) => g.subject === s);
    out.push({ t: 'h', level: 2, text: s });
    for (const g of list) out.push({ t: 'card', title: g.title, eyebrow: words(g.levels[depth].title), text: opening(g.levels[depth].explanation), act: `guide:${g.id}` });
  }
  return out;
}

/**
 * The guide of one page. `lesson` is the name the page gives (data-lesson on the site), or 'catalog' for the list of them all.
 * changed() is called when there is something new to show; open(guide) when a card of the list is chosen.
 */
export function createGuide({ lesson, store, changed, open, stores = () => ({ local: globalThis.localStorage, session: globalThis.sessionStorage }) }) {
  const kept = () => { try { const s = stores(); return forKids(lesson) ? s.session : s.local; } catch { return null; /* storage is blocked */ } };
  let guides = null;
  let failed = false;
  let subject = '';
  let shown = new Set();
  let depth = 1; // as on the site
  try { const v = kept()?.getItem(DEPTH_KEY); if (/^[0-5]$/.test(v ?? '')) depth = Number(v); } catch { /* it stays at the site's own start */ }

  const guide = () => guides?.find((g) => g.id === lesson) ?? null;
  function load() {
    failed = false;
    store.load().then((all) => { guides = all; }, () => { failed = true; }).then(changed);
  }
  function setDepth(d) {
    depth = Math.max(0, Math.min(DEPTHS.length - 1, d));
    shown = new Set(); // the answer of the last depth is not the answer of this one
    try { kept()?.setItem(DEPTH_KEY, String(depth)); } catch { /* it lasts as long as the page */ }
  }
  load();

  return {
    get depth() { return depth; },
    get ready() { return guides !== null; },
    get title() { return lesson === CATALOG ? '' : guide()?.title ?? ''; },
    blocks() {
      if (failed) return [{ t: 'p', text: 'The learning guide could not be read. Is the headset online?', links: [] }, { t: 'acts', items: [{ act: 'retry', text: 'Try again' }] }];
      if (!guides) return [{ t: 'p', text: 'Opening the learning guide…', links: [] }];
      if (lesson === CATALOG) return catalogBlocks(guides, depth, subject);
      const g = guide();
      return g ? guideBlocks(g, depth, shown) : [];
    },
    /** Something was pressed. Returns 'top' when the page should go back to its beginning. */
    act(name) {
      const [what, arg = ''] = [name.slice(0, name.indexOf(':') >>> 0), name.includes(':') ? name.slice(name.indexOf(':') + 1) : ''];
      let where = null;
      if (what === 'depth') setDepth(Number(arg));
      else if (what === 'go') { setDepth(Number(arg)); where = 'top'; } else if (what === 'open') shown.add(arg);
      else if (what === 'subject') subject = arg;
      else if (what === 'guide') { const g = guides?.find((x) => x.id === arg); if (g) open(g); return null; } else if (what === 'retry') load();
      changed();
      return where;
    },
  };
}
