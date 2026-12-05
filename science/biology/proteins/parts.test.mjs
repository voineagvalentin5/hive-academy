// node science/biology/proteins/parts.test.mjs
// Wording, quiz and tour rules for the Protein Architecture lesson, tested without a browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { AMINO, ORDER } from './data/aminoacids.mjs';
import { enzyme } from './data/enzyme-1pwc.mjs';
import { derived } from './data/derived.mjs';
import * as P from './parts.mjs';
import * as C from './calc.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const ref = JSON.parse(readFileSync(join(here, 'tools', 'reference-values.json'), 'utf8'));
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('ok', name); };

const syllables = (w) => { w = w.toLowerCase().replace(/[^a-z]/g, ''); if (!w) return 0; if (w.length <= 3) return 1; w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, ''); const m = w.match(/[aeiouy]{1,2}/g); return Math.max(1, m ? m.length : 1); };
const words = (t) => t.split(/\s+/).filter((w) => /[A-Za-z]/.test(w));
const sentences = (t) => t.split(/(?<=[.!?])\s+/).filter(Boolean);
const grade = (t) => { const w = words(t), s = sentences(t); return 0.39 * (w.length / s.length) + 11.8 * (w.reduce((a, x) => a + syllables(x), 0) / w.length) - 15.59; };

const selections = [
  ...ORDER.flatMap((a) => ['amino', 'side_chain'].map((kind) => ({ kind, aa: a }))),
  ...P.KINDS.filter((k) => !['amino', 'side_chain', 'residue'].includes(k)).map((kind) => ({ kind })),
  { kind: 'residue', aa: 'S', n: 62, ss: 'loop', rsa: 0.1, phi: -75, psi: 150, chain: 'A' },
  { kind: 'residue', aa: 'D', n: 125, chain: 'B' },
  { kind: 'residue', aa: 'G', n: 200, ss: 'helix', rsa: 0.7, phi: 80, psi: 10, chain: 'A' },
];

test('every kind of part has six non-empty explanations, with every data value filled in', () => {
  for (const sel of selections) {
    const all = P.allDepths(sel);
    assert.equal(all.length, 6, `${sel.kind} ${sel.aa || ''}`);
    all.forEach((t, d) => {
      assert.ok(typeof t === 'string' && t.length > 20, `${sel.kind}/${d} is empty`);
      assert.ok(!/undefined|NaN|\[object|\$\{|\{[a-zA-Z]+\}|null/.test(t), `${sel.kind}/${P.LEVEL_NAMES[d]} has an unfilled value: ${t}`);
      assert.ok(!/\s{2,}/.test(t) && !/ [.,;]/.test(t), `${sel.kind}/${d} has stray spacing`);
    });
    assert.ok(P.title(sel).length > 2, `title of ${sel.kind}`);
  }
  assert.equal(P.KINDS.length, 26);
});
test('depth is clamped and an unknown kind gives nothing', () => {
  assert.equal(P.explain({ kind: 'helix' }, -3), P.allDepths({ kind: 'helix' })[0]);
  assert.equal(P.explain({ kind: 'helix' }, 99), P.allDepths({ kind: 'helix' })[5]);
  assert.equal(P.explain({ kind: 'nope' }, 1), '');
  assert.equal(P.explain(null, 1), '');
  assert.equal(P.title({ kind: 'nope' }), '');
});
test('Seeds uses no numbers, short sentences, and reads at an early grade; Discoverer stays simple too', () => {
  for (const sel of selections) {
    const [seeds, disc] = P.allDepths(sel);
    assert.ok(!/\d/.test(seeds), `Seeds has a digit: ${sel.kind} ${seeds}`);
    for (const s of sentences(seeds)) assert.ok(words(s).length <= 22, `Seeds sentence too long (${sel.kind}): ${s}`);
    assert.ok(grade(seeds) <= 8, `Seeds grade ${grade(seeds).toFixed(1)} for ${sel.kind}: ${seeds}`);
    assert.ok(grade(disc) <= 11, `Discoverer grade ${grade(disc).toFixed(1)} for ${sel.kind}: ${disc}`);
  }
});
test('the depths grow in detail: Researcher is never shorter than Seeds, and Researcher always names a limit of the picture or the number', () => {
  const limit = /\b(not|cannot|only|omitted|left out|inferred|conventions?|approximate|snapshot|model|assum|depends|crude|no |without|can't|rarely|measured|computed|assigned|agrees|average|differ)/i;
  for (const sel of selections) {
    const all = P.allDepths(sel);
    assert.ok(all[5].length >= all[0].length * 0.9, `${sel.kind}`);
    assert.ok(limit.test(all[5]), `Researcher text for ${sel.kind} states no limit: ${all[5]}`);
  }
});
test('Investigator text carries numbers taken from the data (and only numbers that match it)', () => {
  const inv = (sel) => P.allDepths(sel)[3];
  assert.match(inv({ kind: 'peptide_bond' }), new RegExp(`${P.V.cn} Å`));
  assert.match(inv({ kind: 'peptide_bond' }), /His200 and Pro201/);
  assert.match(inv({ kind: 'helix' }), new RegExp(`of the ${P.V.hN} helix residues`));
  assert.match(P.allDepths({ kind: 'helix' })[1], new RegExp(`${derived.enzyme.ss.helix} amino acids in helices`));
  assert.match(inv({ kind: 'core' }), new RegExp(`${P.V.buriedNP}% of the ${derived.enzyme.burial.nonpolar.n} nonpolar`));
  assert.match(inv({ kind: 'oxyanion' }), /2\.84 Å/); assert.match(inv({ kind: 'oxyanion' }), /2\.83 Å/);
  assert.match(inv({ kind: 'acyl_link' }), /1\.43 Å/);
  assert.match(inv({ kind: 'ionic' }), /2\.64 Å/);
  assert.match(inv({ kind: 'interface' }), new RegExp(`${P.V.ifaceTotal} Å²`));
  assert.match(inv({ kind: 'quaternary' }), /identical sequences/);
  assert.match(inv({ kind: 'active_site' }), /Gly61, Ser62, Phe120, Tyr159, Asn161, Trp233, Arg285, His298, Thr299, Gly300, Thr301/);
  assert.match(inv({ kind: 'primary' }), /SVTK at 62–65, YSN at 159–161 and HTG at 298–300/);
  assert.match(inv({ kind: 'kd' }), /1\.36 kcal\/mol/);
  assert.match(inv({ kind: 'folding' }), /5\.15 × 10⁴⁷/);
  assert.match(inv({ kind: 'folding' }), /3³⁴⁵ ≈/);
  assert.match(inv({ kind: 'hbond' }), /Thr299 OG1···O13 2\.42 Å; Arg285 NH2···O12 2\.64 Å; Ser62 OG···N4 2\.73 Å/);
});
test('numbers quoted by hand in the text agree with the independent reference values', () => {
  const quoted = P.allDepths({ kind: 'interface' })[5];
  assert.match(quoted, /3,626 Å²/);
  assert.ok(Math.abs(ref['1QBS'].buried - 3626) < 1, `Biopython buried area ${ref['1QBS'].buried}`);
  assert.ok(Math.abs(derived.dimer.buried / ref['1QBS'].buried - 1) < 0.005);
  assert.match(P.allDepths({ kind: 'core' })[5], /within 0\.2%/);
  assert.ok(Math.abs(derived.enzyme.sasaTotal / ref['1PWC'].sasaTotal - 1) < 0.002);
  assert.match(P.allDepths({ kind: 'ramachandran' })[5], /0\.001°/);
  assert.match(P.allDepths({ kind: 'alpha_carbon' })[5], /0\.001°/);
});
test('side-chain text changes with the amino acid: counts, class and pKa come from the table', () => {
  const g = P.allDepths({ kind: 'side_chain', aa: 'G' }), k = P.allDepths({ kind: 'side_chain', aa: 'K' });
  assert.match(g[0], /tiniest/); assert.doesNotMatch(k[0], /tiniest/);
  assert.match(k[3], /side-chain pKa 10\.53/); assert.match(g[3], /no ionizable group/);
  assert.match(k[1], /positively charged/); assert.match(P.allDepths({ kind: 'side_chain', aa: 'D' })[1], /negatively charged/);
  const counted = [...derived.enzyme.sequence].filter((a) => a === 'K').length;
  assert.match(k[3], new RegExp(`there are ${counted} Lysine residues|there are ${counted} Lysine`));
  const all = ORDER.map((a) => P.allDepths({ kind: 'amino', aa: a })[3]);
  assert.equal(new Set(all).size, 20);
});
test('a chosen residue is described from its facts (and tells buried from exposed)', () => {
  const buried = P.explain({ kind: 'residue', aa: 'S', n: 62, ss: 'loop', rsa: 0.1, phi: -75, psi: 150 }, 3);
  const open = P.explain({ kind: 'residue', aa: 'G', n: 200, ss: 'helix', rsa: 0.7, phi: 80, psi: 10 }, 3);
  assert.match(buried, /Residue 62: Serine \(SER, S\), in a loop/); assert.match(buried, /relative accessibility 10% \(buried/);
  assert.match(open, /exposed/); assert.match(open, /φ = 80\.0°/);
  assert.match(P.explain({ kind: 'residue', aa: 'D', n: 125 }, 4), /negative/);
});

test('quiz: eight questions, one right answer each, answers spread across positions, explanations present', () => {
  assert.equal(P.QUIZ.length, 8);
  const seen = new Set();
  for (const q of P.QUIZ) {
    assert.ok(q.q.endsWith('?') && q.options.length >= 3 && q.options.length <= 4);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length);
    assert.equal(new Set(q.options).size, q.options.length, 'options are distinct');
    assert.ok(q.why.length > 40);
    seen.add(q.answer);
  }
  assert.ok(seen.size >= 3, `answers sit at only ${seen.size} positions`);
  assert.equal(P.grade(P.QUIZ.map((q) => q.answer)), 8);
  assert.equal(P.grade([]), 0);
});
test('quiz answers agree with the data', () => {
  const q = (re) => P.QUIZ.find((x) => re.test(x.q));
  assert.match(q(/peptide bond/).options[q(/peptide bond/).answer], new RegExp(`${P.V.cn} Å`));
  assert.ok(derived.enzyme.peptide.meanCN > 1.30 && derived.enzyme.peptide.meanCN < 1.35);
  const buried = derived.enzyme.burial;
  assert.equal(q(/buried inside most/).options[q(/buried inside most/).answer], 'Nonpolar');
  assert.ok(buried.nonpolar.buried / buried.nonpolar.n > buried.polar.buried / buried.polar.n && buried.polar.buried / buried.polar.n > buried.charged.buried / buried.charged.n);
  assert.match(q(/covalent bond/).options[q(/covalent bond/).answer], /serine 62/);
  assert.equal(enzyme.link.residue, 62);
  assert.equal(q(/Kd = 5/).options[q(/Kd = 5/).answer], '50%');
  assert.match(q(/Levinthal/).options[q(/Levinthal/).answer], /random/);
  assert.equal(derived.dimer.identicalSequences, true);
});

test('tour: ten stops, each with a known chapter, a valid part and a heading, visiting all five chapters', () => {
  assert.equal(P.TOUR.length, 10);
  const chapters = new Set(['amino', 'layers', 'fold', 'enzyme', 'binding']);
  for (const stop of P.TOUR) {
    assert.ok(chapters.has(stop.chapter)); assert.ok(P.KINDS.includes(stop.sel.kind)); assert.ok(stop.heading.length > 3);
    assert.ok(P.explain(stop.sel, 1).length > 40);
  }
  assert.equal(new Set(P.TOUR.map((s) => s.chapter)).size, 5, 'the tour visits every chapter');
});

test('learning guide: the Protein Architecture entry has six depths, and the numbers it states match the data', () => {
  const guides = JSON.parse(readFileSync(join(here, '..', '..', '..', 'learning', 'academy.json'), 'utf8'));
  const g = guides.find((x) => x.id === 'protein-architecture');
  assert.ok(g); assert.equal(g.url, '/science/biology/proteins/'); assert.equal(g.levels.length, 6); assert.ok(g.vocabulary.length >= 8);
  assert.equal(new Set(guides.map((x) => x.id)).size, guides.length);
  for (const l of g.levels) assert.ok(l.explanation.length > 40 && l.quest.length > 20 && l.answer.length > 20);
  const lv = g.levels;
  assert.match(lv[3].explanation, new RegExp(`${P.V.cn} Å`)); assert.match(lv[3].explanation, new RegExp(`${P.V.buriedNP}% of nonpolar`)); assert.match(lv[3].explanation, new RegExp(`${P.V.buriedCharged}% of charged`));
  assert.match(lv[3].explanation, new RegExp(`${P.V.link} Å`)); assert.match(lv[3].explanation, new RegExp(`${P.V.pocketN} enzyme residues`));
  assert.match(lv[4].explanation, new RegExp(`${P.V.ifaceTotal} Å²`));
  const dg = C.bindingEnergy(2e-6);
  assert.match(lv[4].answer, new RegExp(`${dg.kcal.toFixed(1).replace('-', '−')} kcal/mol \\(${dg.kJ.toFixed(1).replace('-', '−')} kJ/mol\\)`));
  assert.equal(C.occupancy(2, 2), 0.5);
});

test('sources: https links only, no duplicates, and the paper cited for 1PWC is the one in the deposited file', () => {
  assert.ok(P.SOURCES.every((s) => s.url.startsWith('https://') && s.label.length > 10));
  assert.equal(new Set(P.SOURCES.map((s) => s.url)).size, P.SOURCES.length);
  assert.ok(P.SOURCES.some((s) => s.url.toLowerCase().includes(enzyme.doi.toLowerCase())));
});

test('V holds a number for everything the text interpolates', () => {
  for (const [k, v] of Object.entries(P.V)) assert.ok(v !== undefined && v !== null && !String(v).includes('NaN') && String(v).length > 0, `V.${k} = ${v}`);
  assert.equal(P.V.nRes, 345);
});

console.log(`\n${passed} wording checks passed`);
