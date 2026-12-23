// The Discovery Hub in VR, in a real browser: in from the home page, the start card and its feedback link, the preview, a page of the site,
// a walk through a lesson and the way home; the start card and the preview on a phone; and, in an emulated Quest 3 with a controller, a
// page and a walk in one VR session that never ends.
//
//   VR_PLAYWRIGHT=/path/to/node_modules/playwright VR_IWER=/path/to/node_modules/iwer node vr/browser.cjs
//
// The page is opened at its real address, because that is where the HUD reads this site's pages from. Every request is answered from this
// checkout, so no server is needed and nothing leaves the machine. What the HUD itself can do is checked at length where it is made (README.md).
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.VR_PLAYWRIGHT || 'playwright');

const SITE = path.resolve(__dirname, '..');
const HOME = 'https://academy.codex-hive.com/';
const HUD = `${HOME}vr/?debug`; // with ?debug the page shows the test its insides (window.__academy); without it, it does not
const PHONE = { viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const SLOW = 90000; // the first frames, on a machine that draws in software
const TYPES = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css', json: 'application/json',
  svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', glb: 'model/gltf-binary', wasm: 'application/wasm', woff2: 'font/woff2',
};
const iwer = () => fs.readFileSync(path.join(process.env.VR_IWER || path.dirname(require.resolve('iwer/package.json')), 'build', 'iwer.js'), 'utf8');

// --- plumbing ------------------------------------------------------------------------------------------------------------------------

function fileFor(pathname) {
  let file = path.resolve(SITE, `.${decodeURIComponent(pathname)}`);
  if (file !== SITE && !file.startsWith(SITE + path.sep)) return null;
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  return fs.existsSync(file) ? file : null;
}

/** A page in a browser of its own, the site answered from this checkout, and a list of whatever goes wrong in it. */
async function open({ headset = false, ...options } = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  const seen = { errors: [], missing: [], elsewhere: [] };
  await context.route(/^https?:\/\//, (route) => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(HOME).origin) {
      const file = fileFor(url.pathname);
      if (file) return route.fulfill({ status: 200, headers: { 'content-type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream' }, body: fs.readFileSync(file) });
      seen.missing.push(url.pathname);
      return route.fulfill({ status: 404, body: 'not found' });
    }
    seen.elsewhere.push(url.origin);
    return route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: 'not found' });
  });
  if (headset) await context.addInitScript({ content: `${iwer()}\n;(() => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); window.__quest = d; })();` });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => seen.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) seen.errors.push(m.text()); });
  return { browser, page, seen };
}
function clean(seen, what) {
  assert.deepEqual(seen.errors, [], `${what}: page or console errors`);
  assert.deepEqual(seen.missing, [], `${what}: files that are not there`);
  assert.deepEqual([...new Set(seen.elsewhere)].filter((o) => o !== 'https://codex-hive.com'), [], `${what}: requests that left the site (the list of apps, on codex-hive.com, is the only one)`);
}

const started = (page) => page.waitForSelector('#btn-preview:not([disabled])', { timeout: SLOW });
const onScreen = (page, selector) => page.locator(selector).first().evaluate((el) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5;
});
async function reachable(page, selector) {
  await page.locator(selector).first().scrollIntoViewIfNeeded();
  assert.ok(await onScreen(page, selector), `${selector} can be brought onto the screen`);
}
/** The HUD draws itself: thousands of triangles in the last frame, not an empty canvas. */
const drawn = (page) => page.waitForFunction(() => window.__academy.renderer.info.render.triangles > 5000, null, { timeout: SLOW });
/** The panel shows the page of this site at that address, read and laid out: it has the page's headline and some of its links. */
const reads = (page, address) => page.waitForFunction((a) => {
  const { modules, stage } = window.__academy;
  const p = modules.pages.current;
  return modules.current === 'page' && p?.url?.pathname === a && p.view?.title && stage.regionList().length > 3;
}, address, { timeout: SLOW });
const scene = (page, state) => page.waitForFunction((s) => window.__academy.scenes.status().state === s, state, { timeout: SLOW });
/** A button on the HUD's panel: the middle of it, in the panel's own pixels. */
async function button(page, id) {
  await page.waitForFunction((x) => window.__academy.stage.regionList().some((r) => r.id === x), id);
  return page.evaluate((x) => { const r = window.__academy.stage.regionList().find((q) => q.id === x); return [r.x + r.w / 2, r.y + r.h / 2]; }, id);
}
/** Press it the way this page is used: with the mouse, a finger, or the controller's trigger. */
async function press(page, id, how) {
  const at = await button(page, id);
  if (how === 'controller') {
    await page.evaluate(([x, y]) => {
      const { THREE, stage, scenes } = window.__academy;
      const g = stage.mesh.geometry.parameters;
      const up = new THREE.Vector3(0, 1, 0);
      const w = { x: 0, y: 0, z: 0, yaw: 0, ...scenes.walker }; // in a walk, the room has moved through the scene with the walker
      const inRoom = (v) => stage.mesh.localToWorld(v).sub(new THREE.Vector3(w.x, w.y, w.z)).applyAxisAngle(up, -w.yaw);
      const target = inRoom(new THREE.Vector3((x / stage.W - 0.5) * g.width, (0.5 - y / stage.H) * g.height, 0));
      const hand = inRoom(new THREE.Vector3(0.18, -0.42, 0.8));
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(hand, target, up));
      const c = window.__quest.controllers.right;
      c.position.set(hand.x, hand.y, hand.z);
      c.quaternion.set(q.x, q.y, q.z, q.w);
    }, at);
    for (const value of [0, 1, 0]) { // let the pointer arrive, press, let go
      await page.evaluate((v) => window.__quest.controllers.right.updateButtonValue('trigger', v), value);
      await page.waitForTimeout(250);
    }
    return;
  }
  const p = await page.evaluate(([x, y]) => {
    const { THREE, stage, camera } = window.__academy;
    const g = stage.mesh.geometry.parameters;
    const v = stage.mesh.localToWorld(new THREE.Vector3((x / stage.W - 0.5) * g.width, (0.5 - y / stage.H) * g.height, 0)).project(camera);
    return [(v.x / 2 + 0.5) * innerWidth, (0.5 - v.y / 2) * innerHeight];
  }, at);
  if (how === 'finger') await page.touchscreen.tap(...p); else await page.mouse.click(...p);
  await page.waitForTimeout(200);
}

/** The welcome, then the Hub, then a page of the site and a walk through a lesson: the same steps with the mouse and in the headset. */
async function visit(page, how) {
  for (const id of ['brief-next', 'brief-next', 'brief-next']) await press(page, id, how);
  await press(page, 'hub-site', how);
  await reads(page, '/');
  await page.evaluate(() => window.__academy.modules.pages.open('/languages/'));
  await reads(page, '/languages/');
  await page.evaluate(() => {
    const { state, modules } = window.__academy;
    state.focus('history');
    modules.open('archives');
    modules.view.archives.lesson = 'history-pontdugard';
    modules.repaint();
  });
  await press(page, 'ar-walk', how);
  await scene(page, 'on');
  const spots = await page.evaluate(() => window.__academy.scenes.status().spots.length);
  assert.ok(spots >= 1, 'a walk stands you in the lesson’s model, with places to go');
  await press(page, 'sc-leave', how);
  await scene(page, 'off');
}

// --- the three visits ------------------------------------------------------------------------------------------------------------------

async function onAComputer() {
  const { browser, page, seen } = await open();
  await page.goto(HOME);
  await page.getByRole('link', { name: 'Discovery Hub in VR' }).click();
  await page.waitForURL(`${HOME}vr/`);
  for (const list of Object.values(seen)) list.length = 0; // from here on it is this page that counts, not the home page
  await started(page);
  assert.equal(await page.evaluate(() => typeof window.__academy), 'undefined');
  await page.goto(HUD);
  await started(page);
  assert.match(await page.locator('#status-line').innerText(), /No headset found|no WebXR/);
  assert.ok(await page.locator('#btn-vr').isDisabled(), 'Enter VR waits for a headset');

  // feedback: the dialog opens, and what is typed goes into it and not to the HUD, which listens for keys
  await page.locator('.foot .feedback').click();
  const box = page.locator('textarea').first();
  await box.click();
  await page.keyboard.type('hr');
  assert.equal(await box.inputValue(), 'hr');
  await page.keyboard.press('Escape');
  await box.waitFor({ state: 'hidden' });

  await page.locator('#btn-preview').click();
  await drawn(page);
  await visit(page, 'mouse');
  await page.locator('#exit-preview').click();
  clean(seen, 'on a computer');
  await page.locator('.foot a', { hasText: 'Hive Academy' }).click();
  await page.waitForURL(HOME);
  await browser.close();
  console.log('ok   on a computer: in from the home page, feedback, preview, a page, a walk, and home again');
}

async function onAPhone() {
  const { browser, page, seen } = await open(PHONE);
  await page.goto(HUD);
  await started(page);
  for (const part of ['.brand', '#btn-preview', '.foot a', '.foot .feedback']) await reachable(page, part);
  await page.locator('#btn-preview').tap();
  await drawn(page);
  assert.ok(await onScreen(page, '#exit-preview') && await onScreen(page, '#help'), 'Back and the help line are on the screen');
  assert.match(await page.locator('#help').innerText(), /^Tap to choose/);
  await press(page, 'brief-next', 'finger');
  await button(page, 'brief-back'); // the second page of the welcome has a way back, the first has not
  await page.locator('#exit-preview').tap();
  await reachable(page, '.brand');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'nothing is wider than the screen');
  clean(seen, 'on a phone');
  await browser.close();
  console.log('ok   on a phone: the whole start card, the preview by finger, and back');
}

async function inAHeadset() {
  const { browser, page, seen } = await open({ headset: true, viewport: { width: 1000, height: 700 } });
  await page.goto(HUD);
  await page.waitForSelector('#btn-vr:not([disabled])', { timeout: SLOW });
  await started(page);
  await page.locator('#btn-vr').click();
  await page.waitForFunction(() => window.__academy.renderer.xr.isPresenting, null, { timeout: SLOW });
  await page.evaluate(() => window.__academy.renderer.xr.getSession().addEventListener('end', () => { window.__ended = true; }));
  await drawn(page);
  await visit(page, 'controller');
  assert.ok(await page.evaluate(() => window.__academy.renderer.xr.isPresenting && !window.__ended), 'the VR session never ended');
  await page.evaluate(() => window.__academy.renderer.xr.getSession().end());
  await page.waitForFunction(() => !document.getElementById('overlay').classList.contains('hidden'));
  clean(seen, 'in an emulated headset');
  await browser.close();
  console.log('ok   in an emulated Quest 3: Enter VR, a page and a walk with the controller, in one session');
}

const visits = { computer: onAComputer, phone: onAPhone, headset: inAHeadset };
const chosen = process.argv.slice(2);
Promise.all((chosen.length ? chosen : Object.keys(visits)).map((name) => visits[name]())).then(
  () => console.log('all checks passed'),
  (error) => { console.error(error); process.exit(1); },
);
