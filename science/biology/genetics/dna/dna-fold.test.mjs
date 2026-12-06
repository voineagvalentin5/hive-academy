/* node science/biology/genetics/dna/dna-fold.test.mjs

   Checks the lesson extras folded into the Life Atlas DNA lesson (parts.js, extras.js, backdrop.js and the dna.js
   hooks) against the lesson's own model asset (model.glb.gz.b64, decompressed here with node:zlib): every mesh maps
   to a part, the letters on the bases spell the sequence and its partner, the hydrogen-bond rows match A–T = 2 and
   G–C = 3. Then the wording at all six depths, the pairing activity, the six-question quiz and the tour, and that the
   Life Atlas pages fetch nothing from another host, carry no analytics and keep robots + googlebot noindex.
   Browser behaviour (rendering, picking, legend, backdrop, layout) is covered by browser_check.py. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const text = (p) => readFileSync(join(here, p), 'utf8');
const P = await import('data:text/javascript;base64,' + Buffer.from(text('parts.js')).toString('base64'));
const KIT = { sequence: 'ATGGCTTGGTTCGGATAA', complement: 'TACCGAACCAAGCCTATT' };
const glb = gunzipSync(Buffer.from(text('model.glb.gz.b64').replace(/\s/g, ''), 'base64'));
const gltf = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'));
const meshNames = gltf.nodes.filter((n) => n.mesh !== undefined).map((n) => n.name);
const html = text('index.html'), dnaJs = text('dna.js');

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };

test('the sequence and its partner match the kit (and dna.js)', () => {
  assert.equal(P.SEQ, KIT.sequence);
  assert.equal(P.COMPLEMENT, KIT.complement);
  assert.equal(P.PAIRS, 18);
  for (let i = 0; i < P.SEQ.length; i++) assert.equal(P.PAIR[P.SEQ[i]], P.COMPLEMENT[i]);
});

test('every one of the 742 meshes belongs to a pickable part', () => {
  assert.equal(meshNames.length, 742);
  const missing = meshNames.filter((m) => !P.groupOf(m));
  assert.deepEqual(missing, []);
  const groups = new Set(meshNames.map(P.groupOf));
  // 36 sugars + 34 phosphates + 34 links + 36 bases + 36 base links + 44 bond rows
  assert.equal(groups.size, 36 + 34 + 34 + 36 + 36 + 44);
  assert.equal(P.groupOf('nonsense'), null);
  assert.equal(P.groupOf('DNA_Spin'), null);
});

test('the letters on the bases spell both strands', () => {
  for (const m of meshNames) {
    const r = /^(?:Base|Letter)_([01])_(\d\d)_([ATGC])/.exec(m);
    if (!r) continue;
    assert.equal(P.baseAt(+r[1], +r[2]), r[3], m);
  }
  assert.equal(meshNames.filter((m) => m.startsWith('Base_')).length, 36);
});

test('hydrogen bond rows: 2 for A–T, 3 for G–C, 44 in all, four dots per row', () => {
  const rows = new Map();
  for (const m of meshNames) { const r = /^HBond_(\d\d)_(\d)_(\d)$/.exec(m); if (r) { const k = `${+r[1]}:${+r[2]}`; rows.set(k, (rows.get(k) || 0) + 1); } }
  assert.equal(rows.size, 44);
  for (const c of rows.values()) assert.equal(c, 4);
  for (let p = 1; p <= P.PAIRS; p++) {
    const count = [...rows.keys()].filter((k) => k.startsWith(p + ':')).length;
    assert.equal(count, P.bondsFor(P.SEQ[p - 1]), `pair ${p}`);
  }
  assert.equal(P.bondsFor('A'), 2); assert.equal(P.bondsFor('T'), 2); assert.equal(P.bondsFor('G'), 3); assert.equal(P.bondsFor('C'), 3);
});

test('nucleotides take the phosphate on the 5′ side; none at each 5′ end', () => {
  assert.equal(P.nucleotidePhosphate(0, 1), null);
  assert.equal(P.nucleotidePhosphate(0, 2), 1);
  assert.equal(P.nucleotidePhosphate(1, 18), null);
  assert.equal(P.nucleotidePhosphate(1, 7), 7);
  const groups = new Set(meshNames.map(P.groupOf));
  for (const s of [0, 1]) for (let p = 1; p <= 18; p++) for (const g of P.groupsFor({ kind: 'nucleotide', strand: s, pair: p })) assert.ok(groups.has(g), g);
});

test('every clickable part round-trips to a selection and a title', () => {
  for (const g of new Set(meshNames.map(P.groupOf))) {
    const sel = P.selectionFor(g);
    assert.ok(sel, g);
    assert.ok(P.title(sel).length > 3, g);
    assert.deepEqual(P.parse(P.key(sel)), sel);
  }
  assert.equal(P.parse('nope'), null);
  assert.equal(P.parse('base:0:19'), null);
  assert.equal(P.key(null), '');
});

test('wording: six depths for every kind, no placeholders left, sources named', () => {
  const sels = [{ kind: 'helix' }, { kind: 'sugar', strand: 0, pair: 8 }, { kind: 'phosphate', strand: 1, pair: 3 }, { kind: 'link', strand: 0, pair: 2 },
    { kind: 'glyco', strand: 1, pair: 4 }, { kind: 'hydrogen_bonds', pair: 1 }, { kind: 'base_pair', pair: 3 }, { kind: 'nucleotide', strand: 1, pair: 7 }];
  for (const b of 'ATGC') sels.push({ kind: 'base', strand: 0, pair: P.SEQ.indexOf(b) + 1 });
  for (const kind of Object.keys(P.TEXT)) assert.equal(P.TEXT[kind].length, 6, kind);
  for (const s of sels) for (let d = 0; d < 6; d++) {
    const t = P.explain(s, d);
    assert.ok(t.length > 20, `${s.kind} ${d}`);
    assert.ok(!/[{}]/.test(t), `placeholder left in ${s.kind} depth ${d}: ${t}`);
  }
  assert.match(P.explain({ kind: 'base', strand: 0, pair: 1 }, 3), /Adenine is a purine/);
  assert.match(P.explain({ kind: 'base', strand: 1, pair: 1 }, 3), /Thymine is a pyrimidine/);
  assert.match(P.explain({ kind: 'hydrogen_bonds', pair: 3 }, 3), /G–C pair, so it has 3 rows/);
  assert.match(P.explain({ kind: 'hydrogen_bonds', pair: 3 }, 1), /each row of four dots is one bond/);
  assert.equal(P.SOURCES.length, 2);
});

test('the numbers quoted in the wording add up', () => {
  const at = [...P.SEQ].filter((b) => b === 'A' || b === 'T').length;
  const gc = P.PAIRS - at;
  assert.equal(at, 10); assert.equal(gc, 8);
  assert.equal(at * 2 + gc * 3, 44);
  assert.equal(((P.PAIRS - 1) * 0.34).toFixed(2), '5.78');
  assert.ok(html.includes('5.78 nm'));
  assert.equal((18 / 10.5).toFixed(2), '1.71');
});

test('base-pairing activity: right, wrong and nonsense answers', () => {
  assert.ok(P.check(1, 'T').ok);           // A → T
  assert.ok(P.check(1, 't').ok);
  assert.ok(!P.check(1, 'A').ok);
  assert.ok(!P.check(1, 'X').ok);
  assert.ok(!P.check(1, '').ok);
  assert.equal(P.check(3, 'C').bonds, 3);  // G → C, three bonds
  assert.equal(P.check(1, 'T').bonds, 2);
  assert.match(P.check(3, 'A').message, /G pairs with C/);
  for (const seg of P.SEGMENTS) for (let p = seg.from; p <= seg.to; p++) assert.ok(P.check(p, P.COMPLEMENT[p - 1]).ok);
  assert.equal(P.segmentBonds(P.SEGMENTS[0]), 15);
  assert.equal(P.SEGMENTS.reduce((a, s) => a + P.segmentBonds(s), 0), 44);
  assert.deepEqual(P.SEGMENTS.map((s) => [s.from, s.to]), [[1, 6], [7, 12], [13, 18]]);
});

test('quiz: 5–6 questions, one right answer each, explanations present', () => {
  assert.ok(P.QUIZ.length >= 5 && P.QUIZ.length <= 6);
  for (const q of P.QUIZ) {
    assert.ok(q.options.length >= 3 && q.answer >= 0 && q.answer < q.options.length);
    assert.equal(new Set(q.options).size, q.options.length);
    assert.ok(q.why.length > 10);
  }
  assert.equal(P.grade(P.QUIZ.map((q) => q.answer)), P.QUIZ.length);
  assert.equal(P.grade([]), 0);
  // the 5′-ATGC-3′ question agrees with the pairing rule
  const q = P.QUIZ.find((x) => x.q.includes('ATGC'));
  assert.equal(q.options[q.answer], `3′-${[...'ATGC'].map((b) => P.PAIR[b]).join('')}-5′`);
});

test('tour: 4–6 stops that select real parts', () => {
  assert.ok(P.TOUR.length >= 4 && P.TOUR.length <= 6);
  const groups = new Set(meshNames.map(P.groupOf));
  for (const s of P.TOUR) for (const g of P.groupsFor(s.sel)) assert.ok(g === '*' || groups.has(g), g);
});

test('legend filter picks every base of a kind', () => {
  assert.equal(P.baseFilterGroups(new Set(['A'])).length, 10);   // 4 A on strand 1 + 6 A opposite T
  assert.equal(P.baseFilterGroups(new Set(['G', 'C'])).length, 16);
  assert.equal(P.baseFilterGroups(new Set()).length, 0);
});

test('the model asset is the kit GLB, unchanged', () => {
  assert.equal(glb.length, 686560);
  assert.equal(createHash('sha256').update(glb).digest('hex'), '56e7eaae704a8548aaedf4e6bfa9bb5f8bcc864a2b5161708569fe508b578c9f');
  assert.equal(meshNames.length, 742);
});

test('dna.js: sequence agrees, six-question quiz matches parts.js, hooks for the extras exist', () => {
  assert.ok(dnaJs.includes("'" + KIT.sequence + "'") || dnaJs.includes('"' + KIT.sequence + '"'));
  const m = /const questions=(\[.*?\]);/.exec(dnaJs);
  assert.ok(m, 'questions array');
  const qs = JSON.parse(m[1]);
  assert.equal(qs.length, 6);
  qs.forEach(([q, opts, ans, why], i) => {
    assert.equal(q, P.QUIZ[i].q); assert.deepEqual(opts, P.QUIZ[i].options); assert.equal(ans, P.QUIZ[i].answer); assert.equal(why, P.QUIZ[i].why);
  });
  for (const hook of ['window.__dnaShow=', 'window.__dnaBases=', 'window.__dnaView=', "new CustomEvent('dna:part'", "new CustomEvent('dna:bases'", 'uniform int uBase0', 'uniform int uBase1', "'uBase0','uBase1'", 'window.DNA_BACKDROP']) assert.ok(dnaJs.includes(hook), hook);
  // the software fallback highlights bases too (selected letter, its partner, and their hydrogen bonds)
  assert.ok(dnaJs.includes('HIVE_HIGHLIGHT_V2') || dnaJs.includes('pairHit=p>0&&(baseSel.has(SEQ[p-1])||baseSel.has(COMP[SEQ[p-1]]))'));
  assert.ok(dnaJs.includes('baseSel.size&&(role===3||role===4)&&pairHit'));
});

test('Labels can show the five callouts on a phone-width stage', () => {
  const css = text('dna.css');
  assert.ok(!css.includes('.callout,#leaders{display:none!important}'));
  assert.ok(!dnaJs.includes('if(!labels||w<701||!initialized)return'));
  assert.ok(dnaJs.includes('if(!labels||!initialized)return'));
  assert.match(css, /\.stage\.no-labels \.callout,\.stage\.no-labels #leaders\{display:none\}/);
  assert.match(html, /id="labels"/);
  assert.equal((html.match(/class="callout[^"]*"/g) || []).length, 5);
});

test('legend toggles, tour and builder are wired in the page', () => {
  assert.equal((html.match(/class="legend-btn" data-base="[ATGC]"/g) || []).length, 4);
  for (const id of ['tour-prev', 'tour-next', 'tour-step', 'tour-heading', 'tour-text', 'pairing', 'builder-cols', 'pair-feedback', 'pair-reset', 'part-detail', 'part-depth', 'scene-detail', 'legend-note']) assert.ok(html.includes(`id="${id}"`), id);
  assert.equal((html.match(/class="pick" data-pick="[ATGC]"/g) || []).length, 4);
  assert.equal((html.match(/class="seg" data-seg="[012]"/g) || []).length, 3);
  // order matters: backdrop → extras (module, deferred) → dna.js, so the extras hear dna.js's first dna:part event
  const a = html.indexOf('src="backdrop.js"'), b = html.indexOf('src="extras.js"'), c = html.indexOf('src="dna.js"');
  assert.ok(a > 0 && a < b && b < c);
  assert.match(html, /<script type="module" src="extras.js"><\/script>/);
  assert.match(html, /id="hive-depth" class="hive-depth" data-lesson="dna-double-helix"/);
  for (const phrase of ['not atomistic', 'one hydrogen bond', 'presentation']) assert.ok(html.toLowerCase().includes(phrase.toLowerCase()), phrase);
});

test('backdrop: procedural only, reduced motion is still, particle and DPR caps', () => {
  const src = text('backdrop.js');
  assert.ok(!/drawImage\(\s*(new Image|img)/.test(src) && !/\.png|\.jpe?g|\.webp|url\(/i.test(src), 'no image assets');
  assert.ok(src.includes("prefers-reduced-motion: reduce"));
  assert.match(src, /nB = small \? (\d+) : (\d+)/);
  const [, nbS, nbD] = /nB = small \? (\d+) : (\d+)/.exec(src), [, ndS, ndD] = /nD = small \? (\d+) : (\d+)/.exec(src);
  assert.ok(+nbS <= +nbD / 2 + 2 && +nbD <= 100 && +ndS <= +ndD / 2 + 2 && +ndD <= 300);
  assert.match(src, /dpr = small \? 1 : 0\.8;/);
  assert.match(src, /now - lastFrame >= 40/);
  assert.ok(/OculusBrowser/.test(src), 'Quest gets the small budget');
  assert.ok(src.includes('visibilitychange') && src.includes('IntersectionObserver'), 'pauses when hidden or off-screen');
});

test('Life Atlas pages: robots + googlebot noindex, no analytics, nothing from another host', () => {
  const pages = { dna: html, genetics: text('../index.html'), biology: text('../../index.html'), science: text('../../../index.html') };
  for (const [name, page] of Object.entries(pages)) {
    assert.match(page, /<meta name="robots" content="noindex, ?nofollow">/, name);
    assert.match(page, /<meta name="googlebot" content="noindex, ?nofollow">/, name);
    assert.ok(!/googletagmanager|gtag\(|google-analytics|G-DW4D6JPPB4|plausible|umami|clarity|hotjar|segment\.io/i.test(page), `${name} carries no tracker`);
    assert.ok(!/<script[^>]+src="(https?:)?\/\//i.test(page), `${name} loads no script from another host`);
    assert.ok(!/<link[^>]+rel="(stylesheet|modulepreload|preload)"[^>]+href="(https?:)?\/\//i.test(page), `${name} loads no style from another host`);
  }
  for (const js of ['dna.js', 'extras.js', 'parts.js', 'backdrop.js']) {
    const src = text(js);
    assert.ok(!/from\s+['"]https?:/.test(src) && !/import\(\s*['"]https?:/.test(src), `${js} imports nothing remote`);
    assert.ok(!/fetch\(\s*['"]https?:/.test(src), `${js} fetches nothing remote`);
    assert.ok(!/gtag|google-analytics/i.test(src), `${js} has no analytics`);
  }
  assert.match(text('extras.js'), /^import \* as P from '\.\/parts\.js';$/m);
});

test('the learning guide for this lesson has six depths', () => {
  const guides = JSON.parse(text('../../../../learning/academy.json'));
  const g = guides.find((x) => x.id === 'dna-double-helix');
  assert.ok(g);
  assert.equal(g.url, '/science/biology/genetics/dna/');
  assert.equal(g.levels.length, 6);
  assert.equal(new Set(guides.map((x) => x.id)).size, guides.length);
});

console.log(`${n} checks passed`);
