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

test('Genetics page mounts the preview, keeps noindex, and drops the old three.js helix', () => {
  assert.match(genetics, /data-dna-preview/);
  assert.match(genetics, /id="model"/);
  assert.match(genetics, /id="bokeh"/);
  assert.match(genetics, /src="dna\/backdrop\.js"/);
  assert.match(genetics, /src="genetics\.mjs"/);
  assert.match(genetics, /<meta name="robots" content="noindex,nofollow">/);
  assert.match(genetics, /<meta name="googlebot" content="noindex,nofollow">/);
  assert.ok(!/googletagmanager|gtag\(|google-analytics|G-DW4D6JPPB4|plausible|umami|clarity|hotjar|segment\.io/i.test(genetics));
  assert.ok(!/<script[^>]+src="(https?:)?\/\//i.test(genetics));
  assert.ok(!/helix-view\.mjs|three\.module\.js|importmap/.test(genetics));
  assert.match(app, /import\('\.\/dna\/dna-preview\.js'\)/);
  assert.ok(!app.includes('helix-view.mjs'));
  assert.match(genetics, /href="\/science\/biology\/genetics\/dna\/"/);
  assert.match(preview, /href = '\/science\/biology\/genetics\/dna\/'/);
});

test('the lesson still has its own page and the same hashed model; the preview does not load lesson UI', () => {
  const lesson = text('index.html');
  assert.match(lesson, /id="tour-next"/);
  assert.match(lesson, /id="pairing"/);
  assert.ok(!genetics.includes('id="tour-next"') && !genetics.includes('id="pairing"') && !genetics.includes('id="question"'));
  assert.ok(!app.includes('extras.js'));
});

console.log(`${n} checks passed`);
