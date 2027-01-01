// The Discovery Hub in VR is a copy, exported from the CombOS repository (see README.md). These tests hold it to what was exported, and to
// what every page of this site has to do.   node --test vr/vr.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const VR = dirname(fileURLToPath(import.meta.url));
const SITE = dirname(VR);
const OURS = ['README.md', 'browser.cjs', 'build.json', 'vr.test.mjs']; // what belongs to this repository, and the list itself
const build = JSON.parse(readFileSync(join(VR, 'build.json'), 'utf8'));
const html = readFileSync(join(VR, 'index.html'), 'utf8');
const files = (dir = '') => readdirSync(join(VR, dir), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? files(posix.join(dir, e.name)) : [posix.join(dir, e.name)]));

test('every exported file is here, as it was exported', () => {
  assert.equal(build.source, 'CombOS');
  assert.match(build.commit, /^[0-9a-f]{40}$/);
  assert.ok(Object.keys(build.files).length > 80);
  const wrong = Object.entries(build.files).filter(([path, hash]) => !existsSync(join(VR, path)) || createHash('sha256').update(readFileSync(join(VR, path))).digest('hex') !== hash);
  assert.deepEqual(wrong.map(([path]) => path), [], 'changed or lost here: change it in CombOS and export it again (README.md)');
});

test('and nothing else is', () => {
  assert.deepEqual(files().filter((f) => !(f in build.files) && !OURS.includes(f)), []);
});

test('the page keeps this site’s rules: not indexed, no trackers, a way home and a way to give feedback', () => {
  assert.match(html, /<meta name="robots" content="noindex, nofollow" \/>/);
  assert.doesNotMatch(html, /googletagmanager|gtag\(|google-analytics|G-DW4D6JPPB4/);
  assert.match(html, /<a href="\/">← Hive Academy<\/a>/);
  assert.match(html, /<button type="button" class="feedback" data-hfb-open aria-haspopup="dialog">Give us your feedback<\/button>/);
  assert.match(html, /<script src="\/feedback\.js" data-hfb="none" defer><\/script>/);
  assert.ok(existsSync(join(SITE, 'feedback.js')));
});

test('no script in it speaks to a tracker', () => {
  const scripts = Object.keys(build.files).filter((f) => f.endsWith('.js'));
  assert.deepEqual(scripts.filter((f) => /googletagmanager|google-analytics|sendBeacon\(/.test(readFileSync(join(VR, f), 'utf8'))), []);
});

test('it is a page that can be loaded: the files its page names exist, and it is not too big', () => {
  const named = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"|url\(['"]?(\.?\/?[^'")]+)['"]?\)/g)].map((m) => m[1] ?? m[2]).filter((f) => !/^(data:|#)/.test(f));
  const map = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  assert.ok(named.length > 0);
  for (const f of [...named, map.three]) assert.ok(existsSync(join(VR, f)), f);
  const bytes = Object.keys(build.files).reduce((n, f) => n + statSync(join(VR, f)).size, 0);
  assert.ok(bytes < 60 * 1024 * 1024, `${(bytes / 1048576).toFixed(1)} MB`);
});

test('the lesson models that its walks read from this site are still where it looks for them', () => {
  const lessons = 'js/academy/scenes/vendor/history';
  const walks = readdirSync(join(VR, lessons));
  assert.ok(walks.length >= 5);
  for (const lesson of walks) {
    const world = readFileSync(join(VR, lessons, lesson, 'world.js'), 'utf8');
    if (/^export function district\(/m.test(world)) { // built in code (Uruk, Daniel): there is no model to read, only the page it leads to
      assert.ok(existsSync(join(SITE, 'history', lesson, 'index.html')), `/history/${lesson}/: moved? Then the HUD needs a new export (README.md)`);
      continue;
    }
    const model = world.match(/model: \{ glb: '([^']+)', info: '([^']+)' \}/);
    assert.ok(model, `${lesson}: its world.js names a model`);
    for (const f of ['', ...model.slice(1)]) assert.ok(existsSync(join(SITE, 'history', lesson, f)), `/history/${lesson}/${f}: moved? Then the HUD needs a new export (README.md)`);
  }
});

test('the home page leads to it', () => {
  assert.match(readFileSync(join(SITE, 'index.html'), 'utf8'), /<a [^>]*href="\/vr\/"[^>]*>/);
});
