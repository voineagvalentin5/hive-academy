import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const text = (p) => readFileSync(join(here, p), 'utf8');
const load = (p) => import('data:text/javascript;base64,' + Buffer.from(text(p)).toString('base64'));
const { PASSAGES } = await load('passages.js');
const { STOPS, CLOSE, OPENING } = await load('stops.js');

const src = text('kjv-passages.txt');
const books = {
  gen: 'Genesis', exod: 'Exodus', ruth: 'Ruth', '1sam': '1 Samuel', prov: 'Proverbs',
  song: 'Song of Solomon', jer: 'Jeremiah', john: 'John', acts: 'Acts', rev: 'Revelation',
  num: 'Numbers', deut: 'Deuteronomy', josh: 'Joshua', isa: 'Isaiah', hos: 'Hosea',
  '1cor': '1 Corinthians', '1tim': '1 Timothy'
};

function parseFile(text) {
  const out = {};
  let book = null;
  let chap = null;
  for (const raw of text.split(/\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('## ')) {
      const parts = line.slice(3).split(/\s+/);
      book = books[parts[0]];
      chap = parts[1];
      if (!book) throw new Error('unknown book ' + parts[0]);
      continue;
    }
    const m = line.match(/^(\d+):(\d+)\s+(.*)$/);
    if (!m) throw new Error('bad line ' + line);
    if (m[1] !== chap) throw new Error('chapter mismatch ' + line);
    out[`${book} ${m[1]}:${m[2]}`] = m[3];
  }
  return out;
}

const FILE = parseFile(src);
let failed = 0;
function check(ok, msg) {
  if (!ok) {
    failed++;
    console.error('FAIL', msg);
  }
}

for (const [ref, verse] of Object.entries(FILE)) {
  check(PASSAGES[ref] && PASSAGES[ref].text === verse, 'passages.js matches file for ' + ref);
}
check(Object.keys(PASSAGES).length === Object.keys(FILE).length, 'same verse count');

function checkQuote(q, where) {
  check(q && q.ref && q.text, where + ' has ref and text');
  const verse = FILE[q.ref];
  check(!!verse, where + ' reference exists: ' + q.ref);
  check(verse === q.text, where + ' quote matches ' + q.ref + '\n  got:  ' + q.text + '\n  file: ' + verse);
}

for (const stop of STOPS) {
  if (stop.kind === 'panel') {
    check(!stop.steps && !stop.changed, stop.id + ' panel has no steps');
  } else {
    check(stop.id && stop.steps && stop.changed, stop.id + ' has steps and a changed step');
    check(stop.steps[stop.changed], stop.id + ' changed step exists');
  }
  for (const q of stop.textSays || []) checkQuote(q, stop.id);
  for (const label of stop.passages || []) {
    const [book, chap] = [label.replace(/ \d+$/, ''), label.match(/ (\d+)$/)[1]];
    const hits = Object.keys(FILE).filter((k) => k.startsWith(book + ' ' + chap + ':'));
    check(hits.length > 0, stop.id + ' passage group ' + label);
  }
}
for (const q of CLOSE.quotes) checkQuote(q, 'close');

const blob = JSON.stringify({ STOPS, CLOSE, OPENING, });
check(!/hasid/i.test(blob), 'does not say hasid');
check(!/\bstudio\b/i.test(blob), 'does not say studio');
check(!/Gobles/i.test(blob), 'does not say Gobles');
check(!/immoral/i.test(blob), 'does not call anyone immoral');
check(!/God finds her/i.test(blob), 'does not use the brief paraphrase for Hagar');
check(!/tiktok/i.test(blob), 'does not mention TikTok');
check(STOPS.find((s) => s.id === 'hagar').textSays.some((q) => q.ref === 'Genesis 16:7' && q.text.includes('the angel of the LORD found her')), 'Hagar uses the text words');
check(STOPS.find((s) => s.id === 'samaritan').interpretation.some((l) => /John never says/.test(l)), 'John 4 betrothal is labelled interpretation');

const stopsText = text('stops.js');
const curly = [...stopsText.matchAll(/“([^”]+)”/g)].map((m) => m[1]);
const labels = new Set(['What the text says', 'A comparison you can check', 'Interpretation', 'kindness', 'type-scene']);
for (const frag of curly) {
  if (labels.has(frag)) continue;
  const hit = Object.values(FILE).some((verse) => verse.includes(frag));
  check(hit, 'quoted fragment is in the KJV file: ' + frag);
}

const academy = readFileSync(join(here, '../../learning/academy.json'), 'utf8');
const guideQuotes = [...academy.matchAll(/"((?:And |In the |Art thou |Genesis 16:7 says: \\")?[^"]{20,})"/g)];
for (const m of academy.matchAll(/"([^"]+)"/g)) {
  const s = m[1];
  if (s.startsWith('And the angel of the LORD found her') || s.startsWith('And he said, O LORD God of my master Abraham') || s.startsWith('Art thou greater than our father Jacob')) {
    check(Object.values(FILE).some((verse) => verse === s || verse.includes(s.replace(/\.$/, '')) || s.includes(verse)), 'academy quote in KJV: ' + s.slice(0, 60));
  }
}

if (failed) {
  console.error(failed + ' checks failed');
  process.exit(1);
}
console.log('quotes.test.mjs: all checks passed (' + Object.keys(FILE).length + ' verses, ' + curly.length + ' quoted fragments)');
