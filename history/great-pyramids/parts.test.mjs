/* node history/great-pyramids/parts.test.mjs

   Checks the selection logic and wording in parts.js against the model's own numbers in model/giza-parts.json, that the
   files the lesson names exist, and that the scripts and the lesson page fetch nothing from another host and carry no
   analytics. The browser behaviour (picking, the hologram, the layout) is not covered here: it needs a browser. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const text = (p) => readFileSync(join(here, p), 'utf8');
// parts.js is a browser module with a .js name: load it from its text, so this runs whatever the package type is
const P = await import('data:text/javascript;base64,' + Buffer.from(text('parts.js')).toString('base64'));
const info = JSON.parse(text('model/giza-parts.json'));

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };

const upTo = (k) => Array.from({ length: k }, (_, i) => i + 1);
const PYRAMIDS = ['khufu', 'khafre', 'menkaure'].map((id) => ({ kind: 'pyramid', id }));
const ALL = [
  { kind: 'plateau' }, ...PYRAMIDS,
  { kind: 'queens' }, ...upTo(6).map((n) => ({ kind: 'queen', n })),
  { kind: 'sphinx' },
  { kind: 'temples' }, ...upTo(4).map((n) => ({ kind: 'temple', n })),
  { kind: 'fields' }, ...upTo(2).map((n) => ({ kind: 'field', n })),
  { kind: 'inside' },
];

test('a selection round-trips through its key, and a bad key is nothing', () => {
  const keys = new Set();
  for (const s of ALL) {
    assert.deepEqual(P.parse(P.key(s)), s);
    assert.ok(P.same(s, P.parse(P.key(s))));
    keys.add(P.key(s));
  }
  assert.equal(keys.size, ALL.length, 'every selection has its own key');
  assert.equal(P.key(null), '');
  for (const bad of ['', 'nonsense', 'pyramid:giza', 'pyramid', 'queen:0', 'queen:7', 'queen:x', 'queen:1.5', 'temple:5', 'field:3']) {
    assert.equal(P.parse(bad), null, `"${bad}"`);
  }
  assert.ok(!P.same({ kind: 'queen', n: 1 }, { kind: 'queens' }));
});

test('the ID map code stands for a monument', () => {
  assert.equal(P.fromCode(0, 0, 0), null);                                           // not a monument: the sky, the desert
  assert.deepEqual(P.fromCode(1, 1, 0), { kind: 'pyramid', id: 'khufu' });
  assert.deepEqual(P.fromCode(2, 2, 0), { kind: 'pyramid', id: 'khafre' });          // the casing that is left is still Khafre's pyramid
  assert.deepEqual(P.fromCode(3, 1, 0), { kind: 'pyramid', id: 'menkaure' });
  assert.deepEqual(P.fromCode(4, 1, 3), { kind: 'queen', n: 3 });
  assert.deepEqual(P.fromCode(4, 1, 0), { kind: 'queens' });
  assert.deepEqual(P.fromCode(5, 2, 0), { kind: 'sphinx' });                         // the head is part of the Sphinx
  assert.deepEqual(P.fromCode(6, 1, 2), { kind: 'temple', n: 2 });
  assert.deepEqual(P.fromCode(7, 1, 1), { kind: 'field', n: 1 });
  assert.equal(P.fromCode(8, 1, 0), null);
});

test('what a selection lights up in the picture: its code, with 0 for "any"', () => {
  assert.deepEqual(P.codeOf(null), { r: 0, g: 0, b: 0 });
  assert.deepEqual(P.codeOf({ kind: 'plateau' }), { r: 0, g: 0, b: 0 });             // the whole picture is the plateau: nothing is singled out
  assert.deepEqual(P.codeOf({ kind: 'inside' }), { r: 1, g: 0, b: 0 });              // the inside of the Great Pyramid lights up the pyramid
  assert.deepEqual(P.codeOf({ kind: 'queen', n: 5 }), { r: 4, g: 0, b: 5 });
  assert.deepEqual(P.codeOf({ kind: 'queens' }), { r: 4, g: 0, b: 0 });
  for (const s of ALL.filter((x) => x.kind !== 'plateau' && x.kind !== 'inside')) {  // everything else comes back as itself from the code it lights
    const c = P.codeOf(s);
    assert.deepEqual(P.fromCode(c.r, 1, c.b), s, P.key(s));
  }
});

test('the codes the viewer trusts are the ones the ID map holds, and noise is not one of them', () => {
  const good = [[0, 0, 0], [1, 1, 0], [1, 2, 0], [2, 1, 0], [2, 2, 0], [3, 1, 0], [3, 2, 0], [4, 1, 1], [4, 1, 6], [5, 1, 0], [5, 2, 0], [6, 1, 1], [6, 1, 4], [7, 1, 1], [7, 1, 2]];
  for (const c of good) assert.ok(P.isCode(...c), c.join());
  for (const c of [[0, 0, 1], [1, 0, 0], [3, 0, 0], [4, 1, 0], [4, 1, 7], [4, 2, 1], [5, 1, 1], [6, 1, 5], [7, 1, 3], [8, 1, 0], [1, 3, 0], [0, 1, 0]]) assert.ok(!P.isCode(...c), c.join());
  for (const c of good) { const s = P.fromCode(...c); assert.ok(c[0] === 0 ? s === null : s !== null, c.join()); }   // everything the map can hold means something
});

test('the names', () => {
  const names = ALL.map((s) => P.label(s));
  assert.ok(names.every((t) => t && !/undefined|NaN/.test(t)));
  assert.equal(new Set(names).size, ALL.length, 'every selection has its own name');
  assert.equal(P.label({ kind: 'pyramid', id: 'khufu' }), 'Great Pyramid (Khufu)');
  assert.equal(P.label({ kind: 'queen', n: 4 }), 'Small pyramid G3-a');
  assert.equal(P.label({ kind: 'temple', n: 1 }), 'Khafre’s causeway');
  assert.equal(P.label(null), '');
});

test('the model file agrees with the published figures', () => {
  const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a}, expected ${b}`);
  const want = { khufu: [230.34, 230.34, 146.6, 138.5, 51.84], khafre: [215.25, 215.25, 143.5, 136.4, 53.13], menkaure: [104.6, 102.2, 65.5, 61.0, 51.34] };
  for (const [id, [sx, sy, h, hn, slope]] of Object.entries(want)) {
    const p = info.pyramids[id];
    near(p.sx, sx, 0.005, `${id} base`); near(p.sy, sy, 0.005, `${id} base`);
    near(p.h, h, 0.005, `${id} height`); near(p.h_now, hn, 0.005, `${id} height now`);
    near(p.slope, slope, 0.1, `${id} slope`);
    assert.ok(Number.isInteger(p.courses) && p.courses > 50, `${id} courses`);
    assert.equal(p.c.length, 3);
  }
  assert.equal(info.queens.length, 6);
  assert.deepEqual(info.queens.slice(0, 3).map((q) => q.side), [49.5, 50, 46.25], 'the three beside the Great Pyramid, as published');
  assert.deepEqual(info.queens.slice(0, 3).map((q) => q.h), [30.25, 30, 29.6]);
  assert.ok(info.queens.every((q) => q.h_now < q.h && q.side > 20));
  assert.deepEqual([info.sphinx.length, info.sphinx.width, info.sphinx.height], [73, 19, 20]);
  near(info.sphinx.front[0] - info.sphinx.back[0], 73, 0.01, 'the Sphinx is as long as the figure says');
  // the distances are worked out from the monuments' own places
  const d = (a, b) => Math.hypot(a.c[0] - b.c[0], a.c[2] - b.c[2]);
  near(info.layout.khufu_khafre, d(info.pyramids.khufu, info.pyramids.khafre), 0.1, 'Khufu to Khafre');
  near(info.layout.khafre_menkaure, d(info.pyramids.khafre, info.pyramids.menkaure), 0.1, 'Khafre to Menkaure');
  near(info.layout.khufu_sphinx, Math.hypot(info.sphinx.head[0], info.sphinx.head[2]) + 0, 60, 'Khufu to the Sphinx is of that order');
  // the causeway, the model's own length, is shorter than the published 494 m and the text says so
  assert.ok(info.causeway.length > 440 && info.causeway.length < 494);
  // inside the Great Pyramid
  const I = info.interior.parts;
  near(I.kings.len, 10.45, 0.005, 'the King’s Chamber'); near(I.gallery.len, 47, 0.5, 'the Grand Gallery');
  near(I.descending.len, 58.5, 0.5, 'the descending passage'); near(I.queens.len, 5.7, 0.05, 'the Queen’s Chamber');
  near(I.subterranean.len, 14, 0.05, 'the unfinished chamber'); near(I.void.len, 30, 0.5, 'the void found in 2017');
  assert.equal(info.interior.cutX, 0);
  assert.equal(info.interior.height, info.pyramids.khufu.h);
});

const LESSON = 'history';
const FACT_KINDS = new Set(['published', 'model']);

test('every part has a title, a lead and tagged facts', () => {
  for (const s of ALL) {
    const d = P.describe(s, info, LESSON, true);
    assert.equal(d.title, P.label(s));
    assert.ok(d.lead.length > 20, `${P.key(s)} has a lead`);
    assert.ok(d.facts.length >= 2, `${P.key(s)} has facts`);
    assert.ok(d.facts.some((f) => f.kind === 'model'), `${P.key(s)} says what the model chose`);
    for (const f of d.facts) {
      assert.ok(FACT_KINDS.has(f.kind), `${P.key(s)}: a fact says whether it is published or the model's`);
      assert.ok(f.text && !/undefined|NaN|null/.test(f.text), `${P.key(s)}: ${f.text}`);
    }
    assert.equal(d.hidden, false);
  }
  assert.equal(P.describe(null, info, LESSON), null);
});

test('a part out of sight is marked, nothing else changes', () => {
  const s = { kind: 'queen', n: 6 };
  const seen = P.describe(s, info, LESSON, true);
  const hid = P.describe(s, info, LESSON, false);
  assert.equal(seen.hidden, false);
  assert.equal(hid.hidden, true);
  assert.deepEqual({ ...hid, hidden: false }, seen);
});

test('the facts that matter come from the figures, and say where they come from', () => {
  const facts = (s) => P.describe(s, info, LESSON).facts;
  const k = facts({ kind: 'pyramid', id: 'khufu' });
  assert.ok(k.some((f) => f.kind === 'published' && /^Height 146\.6 m when built, about 138\.5 m now/.test(f.text)));
  assert.ok(k.some((f) => f.kind === 'model' && /200 courses/.test(f.text)), 'the course count is the model’s own and comes from the file');
  assert.ok(facts({ kind: 'pyramid', id: 'khafre' }).some((f) => f.kind === 'published' && /143\.5 m/.test(f.text) && /136\.4 m/.test(f.text)));
  const m = facts({ kind: 'pyramid', id: 'menkaure' });
  assert.ok(m.some((f) => f.kind === 'published' && /65\.5 m/.test(f.text)) && m.some((f) => /sources differ/.test(f.text)));
  const sph = facts({ kind: 'sphinx' });
  assert.deepEqual(sph.filter((f) => f.kind === 'published').slice(0, 3).map((f) => f.text), ['About 73 m long', 'About 20 m high', 'About 19 m wide at the haunches']);
  const g1 = facts({ kind: 'queen', n: 1 });
  assert.ok(g1.some((f) => f.kind === 'published' && /49\.5 m/.test(f.text) && /30\.25 m/.test(f.text)));
  assert.ok(facts({ kind: 'queen', n: 5 }).every((f) => f.kind === 'model' || !/\d+(\.\d+)? m/.test(f.text)), 'the small pyramids by Menkaure’s have no published size here');
  // the model's causeway is shorter than the published one, and the panel says so, with the model's own number
  const c = facts({ kind: 'temple', n: 1 });
  assert.ok(c.some((f) => f.kind === 'published' && /494 m/.test(f.text)));
  assert.ok(c.some((f) => f.kind === 'model' && new RegExp(`${Math.round(info.causeway.length)} m`).test(f.text) && /shorter/.test(f.text)));
  const inside = facts({ kind: 'inside' });
  for (const w of ['King’s Chamber', 'Grand Gallery', 'Queen’s Chamber', 'descends', '2017']) assert.ok(inside.some((f) => f.text.includes(w) || (w === 'descends' && /descend/.test(f.text))), w);
  assert.ok(inside.some((f) => f.kind === 'model'), 'where the rooms sit in the model is approximate');
});

test('the description still works while the model file has not loaded', () => {
  for (const s of ALL) {
    const d = P.describe(s, null, LESSON);
    assert.equal(d.title, P.label(s));
    assert.ok(d.lead.length > 20 && d.facts.length >= 2, P.key(s));
    assert.ok(d.facts.every((f) => !/undefined|NaN|null/.test(f.text)), P.key(s));
  }
});

test('the stepper goes round the pyramids, and through a group of parts', () => {
  assert.equal(P.nav(null), null);
  for (const s of [{ kind: 'plateau' }, { kind: 'sphinx' }, { kind: 'inside' }]) assert.equal(P.nav(s), null, P.key(s));
  const k = P.nav({ kind: 'pyramid', id: 'khufu' });
  assert.equal(k.text, 'Pyramid 1 of 3');
  assert.deepEqual([k.prev, k.next, k.up], [{ kind: 'pyramid', id: 'menkaure' }, { kind: 'pyramid', id: 'khafre' }, null]);
  assert.deepEqual(P.nav({ kind: 'pyramid', id: 'menkaure' }).next, { kind: 'pyramid', id: 'khufu' });
  const qs = P.nav({ kind: 'queens' });
  assert.equal(qs.text, '6 in all');
  assert.deepEqual([qs.prev, qs.next, qs.up], [{ kind: 'queen', n: 6 }, { kind: 'queen', n: 1 }, null]);
  const q = P.nav({ kind: 'queen', n: 6 });
  assert.equal(q.text, '6 of 6');
  assert.deepEqual([q.prev, q.next, q.up], [{ kind: 'queen', n: 5 }, { kind: 'queen', n: 1 }, { kind: 'queens' }]);
  assert.deepEqual(P.nav({ kind: 'temple', n: 1 }).prev, { kind: 'temple', n: 4 });
  assert.deepEqual(P.nav({ kind: 'temples' }).up, null);
  assert.deepEqual(P.nav({ kind: 'field', n: 2 }), { text: '2 of 2', prev: { kind: 'field', n: 1 }, next: { kind: 'field', n: 1 }, up: { kind: 'fields' } });
  // every step lands on a selection that exists
  for (const s of ALL) {
    const v = P.nav(s);
    if (!v) continue;
    for (const t of [v.prev, v.next, v.up].filter(Boolean)) assert.ok(ALL.some((x) => P.same(x, t)), `${P.key(s)} steps to ${P.key(t)}`);
  }
});

test('which chip shows as pressed, and which as the parent of what is selected', () => {
  const khufu = { kind: 'pyramid', id: 'khufu' }, queens = { kind: 'queens' }, q2 = { kind: 'queen', n: 2 };
  assert.ok(P.chipOn(khufu, khufu) && !P.chipOn(khufu, P.parse('pyramid:khafre')) && !P.chipOn(khufu, null));
  assert.ok(P.chipOn(queens, queens) && !P.chipOn(queens, q2));
  assert.ok(P.chipParent(queens, q2) && !P.chipParent(queens, queens) && !P.chipParent({ kind: 'temples' }, q2));
  assert.ok(P.chipParent({ kind: 'temples' }, { kind: 'temple', n: 3 }) && P.chipParent({ kind: 'fields' }, { kind: 'field', n: 1 }));
  assert.ok(P.foot().length > 40 && P.FOOT === P.foot());
});

test('the files the lesson names are there', () => {
  const world = text('world.js');
  const files = [...world.matchAll(/file: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(files.sort(), ['giza-morning', 'giza-sunset']);
  for (const f of files) for (const size of [640, 1280, 3072, 6144]) assert.ok(existsSync(join(here, `img/${f}-${size}.webp`)), `img/${f}-${size}.webp`);
  for (const size of [3072, 6144]) assert.ok(existsSync(join(here, `img/giza-ids-${size}.png`)), `img/giza-ids-${size}.png`);
  for (const f of ['model/giza-parts.glb', 'model/giza-parts.json']) assert.ok(existsSync(join(here, f)), f);
  const page = text('index.html');
  for (const m of page.matchAll(/(?:src|href)="((?:img|model)\/[^"]+)"/g)) assert.ok(existsSync(join(here, m[1])), m[1]);
  for (const m of page.matchAll(/(\bimg\/[\w-]+\.webp) \d+w/g)) assert.ok(existsSync(join(here, m[1])), m[1]);
  // the chips the page offers all name a selection the lesson knows
  for (const m of page.matchAll(/data-part="([^"]+)"/g)) assert.ok(P.parse(m[1]), `chip ${m[1]}`);
  for (const s of ALL.filter((x) => !['queen', 'temple', 'field'].includes(x.kind))) assert.ok(page.includes(`data-part="${P.key(s)}"`), `the page has a chip for ${P.key(s)}`);
});

test('the scripts fetch nothing from another host, and the lesson page carries no analytics', () => {
  for (const f of ['parts.js', 'world.js', 'holo-shapes.js']) {
    assert.ok(!/https?:\/\//.test(text(f)), `${f} has no web address in it`);
    assert.ok(!/gtag|googletagmanager|google-analytics/i.test(text(f)), `${f} has no analytics`);
  }
  const page = text('index.html');
  assert.ok(!/gtag|googletagmanager|google-analytics/i.test(page), 'the page has no analytics');
  assert.ok(/<meta name="robots" content="noindex/.test(page), 'the page asks not to be indexed');
  // a web address may appear only as a link in the list of sources and in the table: never as something the page loads
  assert.ok(!/<(?:img|script|iframe|source|video|audio|embed|object)\b[^>]*\b(?:src|srcset|data)="https?:/i.test(page), 'nothing is loaded from another host');
  assert.ok(!/<link\b[^>]*\bhref="https?:/i.test(page), 'no stylesheet or icon from another host');
  assert.ok(!/@import|url\(\s*["']?https?:/i.test(page), 'no CSS fetches anything from another host');
  assert.ok(/<html[^>]*data-world="\/history\/great-pyramids\/world\.js"/.test(page), 'the page names its world');
});

console.log(`\n${n} groups passed`);
