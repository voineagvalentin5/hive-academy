/* node science/biology/genetics/dna/dna-preview.test.mjs
   The Genetics Laboratory preview reuses the DNA lesson's cinematic viewer and model, without a second GLB. */
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const text = (p) => readFileSync(join(here, p), 'utf8');
const view = text('dna-view.js'), preview = text('dna-preview.js');
const genetics = text('../index.html'), app = text('../genetics.mjs');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };

test('shared viewer exports the lesson asset path and does not bundle a second model', () => {
  assert.match(view, /export async function createDnaView/);
  assert.match(view, /export const DNA_ASSET = '\/science\/biology\/genetics\/dna\/model\.glb\.gz\.b64'/);
  assert.match(view, /export const DNA_SHA = '56e7eaae704a8548aaedf4e6bfa9bb5f8bcc864a2b5161708569fe508b578c9f'/);
  assert.match(preview, /from '\.\/dna-view\.js'/);
  assert.match(preview, /mode: 'preview'/);
  assert.ok(existsSync(join(here, 'model.glb.gz.b64')));
  assert.ok(!existsSync(join(here, '../model.glb.gz.b64')));
});

test('preview mode autorotates slowly, stays still under reduced motion, and pauses off-screen', () => {
  assert.match(view, /prefers-reduced-motion: reduce/);
  assert.match(view, /IntersectionObserver/);
  assert.match(view, /visibilitychange/);
  assert.match(view, /Math\.PI \/ 12000/); // ~24 s per turn
  assert.match(view, /mode === 'preview'/);
});

test('old Genetics Laboratory URL is a static redirect to the merged lesson, keeps noindex, and the lesson holds the lab', () => {
  assert.match(genetics, /location\.replace/);
  assert.match(genetics, /<link rel="canonical" href="https:\/\/academy\.codex-hive\.com\/science\/biology\/genetics\/dna\/">/);
  assert.match(genetics, /<noscript><meta http-equiv="refresh" content="0; url=dna\/#genetic-information"><\/noscript>/);
  assert.match(genetics, /<meta name="robots" content="noindex,nofollow">/);
  assert.match(genetics, /<meta name="googlebot" content="noindex,nofollow">/);
  assert.ok(!/googletagmanager|gtag\(|google-analytics|G-DW4D6JPPB4|plausible|umami|clarity|hotjar|segment\.io/i.test(genetics));
  assert.ok(!/<script[^>]+src="(https?:)?\/\//i.test(genetics));
  assert.ok(!/helix-view\.mjs|three\.module\.js|importmap/.test(genetics));
  const lesson = text('index.html');
  for (const id of ['id="genetics"', 'id="genetic-information"', 'id="inheritance"', 'id="punnett"', 'id="mutate"']) assert.ok(lesson.includes(id), id);
  assert.match(lesson, /src="genetics-lab\.mjs"/);
});

test('the lesson keeps its own page and the same hashed model; the folded lab does not load lesson UI', () => {
  const lesson = text('index.html');
  assert.match(lesson, /id="tour-next"/);
  assert.match(lesson, /id="pairing"/);
  const lab = text('genetics-lab.mjs');
  assert.ok(!lab.includes('extras.js') && !lab.includes('dna-preview'));
});

console.log(`${n} checks passed`);
