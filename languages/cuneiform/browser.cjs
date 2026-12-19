// Press a tablet, in a real browser: the whole lab from the first wedge to the last number, by mouse and by finger, then the keyboard,
// the lamp, a page with no WebGL, reduced motion, offline use and the links between the three pages.
//
// Run from the repository root with a static server on port 8000 (or set CUNEIFORM_BASE). See languages/cuneiform/README.md.
//   python3 -m http.server 8000 --bind 127.0.0.1 &
//   CUNEIFORM_PLAYWRIGHT=/path/to/node_modules/playwright node languages/cuneiform/browser.cjs
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require(process.env.CUNEIFORM_PLAYWRIGHT || 'playwright');

const base = process.env.CUNEIFORM_BASE || 'http://127.0.0.1:8000';
const LAB = '/languages/cuneiform/';
const DESKTOP = { viewport: { width: 1280, height: 900 } };
const PHONE = { viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

// --- plumbing ------------------------------------------------------------------------------------------------------------------------

async function open(browser, options = DESKTOP) {
  const context = await browser.newContext(options);
  // The site scrolls smoothly (styles.css). A test that scrolls to reach a button then waits for a scroll that keeps being interrupted,
  // so the check turns the animation off. People are not affected: the page itself is not changed.
  await context.addInitScript(() => {
    const add = () => {
      const style = document.createElement('style');
      style.textContent = 'html{scroll-behavior:auto!important}';
      document.documentElement.append(style);
    };
    if (document.documentElement) add(); else document.addEventListener('DOMContentLoaded', add);
  });
  const page = await context.newPage();
  const seen = { errors: [], foreign: [], failed: [] };
  page.on('pageerror', (e) => seen.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') seen.errors.push(m.text()); });
  page.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(`${base}/`)) seen.foreign.push(r.url()); });
  page.on('response', (r) => { if (r.status() >= 400) seen.failed.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  page.setDefaultTimeout(10000);
  return { context, page, seen };
}
const clean = (seen, what) => {
  assert.deepEqual(seen.errors, [], `${what}: console or page errors`);
  assert.deepEqual(seen.foreign, [], `${what}: requests that left the site`);
  assert.deepEqual(seen.failed, [], `${what}: failed requests`);
};
async function ready(page, query = '?debug') {
  await page.goto(base + LAB + query);
  await page.waitForFunction(() => window.__cu && document.getElementById('cu-step').textContent.startsWith('Step 1 of 8'));
}
async function fits(page, where) {
  const over = await page.evaluate(() => (document.documentElement.scrollWidth <= innerWidth + 1 ? null
    : [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 8).map((e) => `${e.tagName}#${e.id}.${e.className}`)));
  assert.equal(over, null, `${where}: the page is wider than the screen: ${JSON.stringify(over)}`);
}

const view = (page) => page.evaluate(() => window.__cu.session.view());
const wedges = (page) => page.evaluate(() => window.__cu.desk.wedges);
// textContent, not innerText: some labels are shown in capitals by the style sheet, and the words are what is being checked
const text = (page, id) => page.locator(`#${id}`).textContent().then((t) => t.trim());
const press = (page, touch, selector) => (touch ? page.locator(selector).tap() : page.locator(selector).click());

async function feedback(page, ok, pattern, where = '') {
  const cls = await page.locator('#cu-feedback').getAttribute('class');
  const said = await text(page, 'cu-feedback');
  assert.ok(cls.includes(ok ? 'is-ok' : 'is-no'), `${where} feedback should be ${ok ? 'right' : 'wrong'}: "${said}"`);
  assert.match(said, pattern, where);
}

/** Where a point of the clay face is on the screen, so a real mouse or finger can press it. */
async function screenOf(page, x, y) {
  await page.locator('#view canvas').scrollIntoViewIfNeeded();
  return page.evaluate(([x, y]) => {
    const { desk, camera, canvas } = window.__cu;
    desk.group.updateWorldMatrix(true, true);
    camera.updateMatrixWorld();
    const p = desk.tablet.group.localToWorld(desk.tablet.surfacePoint(x, y)).project(camera);
    const r = canvas.getBoundingClientRect();
    return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  }, [x, y]);
}

/** Choose a wedge, press it into the clay at (x, y) with the mouse or a finger, and see that it went in there. */
async function pressAt(page, touch, kind, x, y) {
  const before = (await wedges(page)).length;
  if ((await page.evaluate(() => window.__cu.desk.tool)) !== kind) await press(page, touch, `.cu-tool[data-kind="${kind}"]`);
  const at = await screenOf(page, x, y);
  if (touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
  const after = await wedges(page);
  assert.equal(after.length, before + 1, `a ${kind} wedge at ${x}, ${y} was not pressed in`);
  const w = after[after.length - 1];
  assert.equal(w.kind, kind);
  assert.ok(Math.hypot(w.x - x, w.y - y) < 0.35, `${kind} pressed at ${w.x}, ${w.y} and not at ${x}, ${y}`);
}

const engineCall = (page, fn, ...args) => page.evaluate(async ([name, args]) => (await import('/languages/cuneiform/engine.js'))[name](...args), [fn, args]);

/** How dark and bright the model's rows look on the screen: the spread of the light in the part of the clay where they are. */
const contrast = (page) => page.evaluate(async () => {
  const { renderer, scene, camera, desk, canvas } = window.__cu;
  desk.update(0);
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png'); // read in the same task as the drawing, while the picture is still there
  const img = new Image();
  img.src = url;
  await img.decode();
  desk.group.updateWorldMatrix(true, true);
  camera.updateMatrixWorld();
  const at = [[1.5, 2.2], [10.5, 2.2], [1.5, 4.4], [10.5, 4.4]].map(([x, y]) => {
    const p = desk.tablet.group.localToWorld(desk.tablet.surfacePoint(x, y)).project(camera);
    return { x: ((p.x + 1) / 2) * img.width, y: ((1 - p.y) / 2) * img.height };
  });
  const x0 = Math.floor(Math.min(...at.map((p) => p.x)));
  const y0 = Math.floor(Math.min(...at.map((p) => p.y)));
  const x1 = Math.ceil(Math.max(...at.map((p) => p.x)));
  const y1 = Math.ceil(Math.max(...at.map((p) => p.y)));
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
  let n = 0; let s = 0; let s2 = 0;
  for (let i = 0; i < d.length; i += 4) { const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; s += l; s2 += l * l; }
  const mean = s / n;
  return { mean, std: Math.sqrt(Math.max(0, s2 / n - mean * mean)) };
});

// --- a whole lab, task by task, with real input ----------------------------------------------------------------------------------------

async function solveTask(page, touch, firstOfKind) {
  const v = await view(page);
  const where = `step ${v.step + 1} (${v.stepId}) task ${v.task + 1}:`;
  const click = (selector) => press(page, touch, selector);
  assert.match(await text(page, 'cu-step'), new RegExp(`^Step ${v.step + 1} of 8 · ${v.stepTitle}`), where);
  assert.equal((await wedges(page)).length, 0, `${where} the clay should be smooth at the start of a task`);
  assert.equal(await text(page, 'cu-feedback'), '', `${where} no old feedback`);

  if (v.kind === 'press') {
    await pressAt(page, touch, 'vertical', 2.5, 4.5);
    await click('#cu-check');
    await feedback(page, false, /Still to press: .*horizontal.*diagonal.*corner/, where);
    assert.equal(await page.locator('#cu-hint').isVisible(), true, `${where} a miss shows the hint`);
    await pressAt(page, touch, 'horizontal', 4.8, 4.5);
    await pressAt(page, touch, 'diagonal', 7.0, 4.5);
    await pressAt(page, touch, 'corner', 9.2, 4.5);
    assert.match(await text(page, 'cu-count'), /4 wedges pressed in/, where);
    await click('#cu-check');
    await feedback(page, true, /All four/, where);
  } else if (v.kind === 'copy') {
    for (const w of v.model) await pressAt(page, touch, w.kind, w.x + v.offset.x, w.y + v.offset.y);
    if (v.task === 0) {
      await pressAt(page, touch, 'vertical', 10.4, 7.8); // one wedge too many
      await click('#cu-check');
      await feedback(page, false, /Too many wedges/, where);
      await click('#cu-undo');
    }
    await click('#cu-check');
    await feedback(page, true, /./, where);
  } else if (v.kind === 'read' || v.kind === 'hidden') {
    const answer = String(await page.evaluate(async () => (await import('/languages/cuneiform/engine.js')).readTablet(window.__cu.session.view().model).value));
    if (v.kind === 'hidden') {
      const lamp = await page.evaluate(() => window.__cu.desk.lampTarget);
      assert.equal(lamp.elevation, 78, `${where} a hidden number starts under a light from above`);
      assert.equal(await page.locator('#cu-el').inputValue(), '78', `${where} the slider shows the light`);
      if (firstOfKind) {
        const high = await contrast(page);
        await page.locator('#cu-az').fill('-135');
        await page.locator('#cu-el').fill('16');
        const low = await contrast(page);
        assert.ok(low.std > high.std * 2, `${where} a light from the side should show the number: spread ${high.std.toFixed(1)} overhead, ${low.std.toFixed(1)} from the side`);
        console.log(`  the light spread on the clay: ${high.std.toFixed(1)} overhead, ${low.std.toFixed(1)} from the side`);
      } else await page.locator('#cu-el').fill('16');
    }
    if (firstOfKind && v.kind === 'read') {
      const at = await screenOf(page, 6, 6.5); // pressing the clay while reading a number does nothing
      if (touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
      assert.equal((await wedges(page)).length, 0, `${where} nothing can be pressed while reading`);
      assert.equal(await page.locator('.cu-tool').first().isDisabled(), true, `${where} the wedge buttons rest while reading`);
    }
    const labels = await page.locator('#cu-answers button').allInnerTexts();
    assert.equal(labels.length, 4, `${where} four numbers to choose from`);
    assert.equal(new Set(labels).size, 4, `${where} no repeated choice`);
    assert.ok(labels.includes(answer), `${where} the right number (${answer}) is among ${labels}`);
    if (firstOfKind) {
      await click(`#cu-answers button:text-is("${labels.find((l) => l !== answer)}")`);
      await feedback(page, false, /Not quite/, where);
      assert.equal(await page.locator('#cu-hint').isVisible(), true, `${where} a miss shows the hint`);
    }
    await click(`#cu-answers button:text-is("${answer}")`);
    await feedback(page, true, /^Yes/, where);
  } else if (v.kind === 'write') {
    assert.equal(await page.locator('#cu-check').isDisabled(), true, `${where} Check waits for a wedge`);
    if (v.stepId === 'write-ones' && v.task === 0) {
      await pressAt(page, touch, 'corner', 6, 4.5);
      await click('#cu-check');
      await feedback(page, false, /That reads 10/, where);
      await click('#cu-undo');
    }
    for (const w of await engineCall(page, 'centredNumber', v.target, 4.2).then((l) => l.wedges)) await pressAt(page, touch, w.kind, w.x, w.y);
    await click('#cu-check');
    await feedback(page, true, /^Yes\./, where);
  } else assert.fail(`${where} an unknown kind of task: ${v.kind}`);

  assert.equal(await page.locator('#cu-next').isVisible(), true, `${where} Next appears when a task is solved`);
}

async function wholeLab(browser, name, options, touch) {
  const { page, seen } = await open(browser, options);
  await ready(page);
  await fits(page, `${name} at the start`);
  assert.equal(await page.locator('h1').count(), 1);
  const seed = await page.evaluate(() => window.__cu.session.seed);
  const titles = [];
  const seenKinds = new Set();
  try {
    for (let guard = 0; guard < 40; guard++) {
      const v = await view(page);
      if (v.done) break;
      if (v.task === 0) titles.push(v.stepTitle);
      const key = `${v.stepId}`;
      const first = !seenKinds.has(key);
      seenKinds.add(key);
      await solveTask(page, touch, first);
      await press(page, touch, '#cu-next');
    }
    await fits(page, `${name} at the end`);
    assert.equal(titles.length, 8, `${name}: eight steps`);
    assert.equal(await text(page, 'cu-step'), 'All done');
    assert.match(await text(page, 'cu-prompt'), /Every step is done/);
    assert.equal(await page.locator('#cu-next').innerText(), 'Start again');
    assert.equal(await page.locator('#cu-skip').isVisible(), false);
    await press(page, touch, '#cu-next');
    assert.match(await text(page, 'cu-step'), /^Step 1 of 8/);
    assert.equal((await wedges(page)).length, 0);
  } catch (e) { e.message += ` (${name}, session seed ${seed})`; throw e; }
  clean(seen, name);
  console.log(`Passed ${name}: ${titles.join(' → ')}`);
  await page.context().close();
}

async function skipping(browser) {
  const { page, seen } = await open(browser);
  await ready(page);
  let skips = 0;
  while (!(await view(page)).done && skips < 40) { await page.locator('#cu-skip').click(); skips++; }
  assert.equal(skips, 22, 'twenty-two tasks in all');
  assert.equal(await text(page, 'cu-step'), 'All done');
  clean(seen, 'skipping');
  console.log('Passed skipping through every task');
  await page.context().close();
}

// --- the keyboard, the lamp, and the rest ----------------------------------------------------------------------------------------------

async function keyboard(browser) {
  const { page, seen } = await open(browser);
  await ready(page);
  let reached = false;
  for (let i = 0; i < 30 && !reached; i++) { await page.keyboard.press('Tab'); reached = await page.evaluate(() => document.activeElement?.tagName === 'CANVAS'); }
  assert.ok(reached, 'the tablet can be reached with the Tab key');
  assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none'), true, 'the focused tablet shows an outline');
  await page.keyboard.press('4');
  assert.equal(await page.evaluate(() => window.__cu.desk.tool), 'corner');
  assert.equal(await page.locator('.cu-tool[data-kind="corner"]').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('.cu-tool[data-kind="vertical"]').getAttribute('aria-pressed'), 'false');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  let list = await wedges(page);
  assert.equal(list.length, 1);
  assert.equal(list[0].kind, 'corner');
  assert.ok(Math.hypot(list[0].x - 6.5, list[0].y - 4.5) < 0.3, `the first wedge is where the stylus was: ${list[0].x}, ${list[0].y}`);
  await page.keyboard.press('1');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press(' ');
  list = await wedges(page);
  assert.equal(list.length, 2);
  assert.equal(list[1].kind, 'vertical');
  assert.ok(Math.hypot(list[1].x - 6.5, list[1].y - 5.5) < 0.3, `a Shift-arrow moves the stylus a whole unit: ${list[1].x}, ${list[1].y}`);
  assert.match(await text(page, 'cu-count'), /2 wedges pressed in: 1 vertical wedge, 1 corner wedge/);
  await page.keyboard.press('Backspace');
  assert.equal((await wedges(page)).length, 1, 'Backspace takes the last wedge out');
  const lamp = await page.evaluate(() => window.__cu.desk.lampTarget);
  const words = await text(page, 'cu-lamp');
  await page.keyboard.press('d'); await page.keyboard.press('w');
  const moved = await page.evaluate(() => window.__cu.desk.lampTarget);
  assert.equal(Math.round(moved.azimuth - lamp.azimuth), 15, 'D swings the lamp');
  assert.equal(Math.round(moved.elevation - lamp.elevation), 6, 'W lifts the lamp');
  assert.equal(await page.locator('#cu-az').inputValue(), String(Math.round(moved.azimuth)), 'the slider follows the key');
  // the words name a side and a height, so a small nudge keeps them; a bigger swing and lift changes both
  for (const k of ['d', 'd', 'w', 'w', 'w']) await page.keyboard.press(k);
  assert.notEqual(await text(page, 'cu-lamp'), words, 'the words about the light follow the keys');
  assert.equal(await page.locator('#cu-el').inputValue(), String(Math.round(lamp.elevation + 24)), 'the slider follows the keys');
  // every control has a name a screen reader can say
  const unnamed = await page.evaluate(() => [...document.querySelectorAll('button, input, a[href], canvas[tabindex]')].filter((e) => {
    const name = (e.getAttribute('aria-label') || e.innerText || e.labels?.[0]?.innerText || '').trim();
    return !name;
  }).map((e) => e.outerHTML.slice(0, 80)));
  assert.deepEqual(unnamed, [], 'every control has a name');
  clean(seen, 'keyboard');
  console.log('Passed keyboard only');
  await page.context().close();
}

async function lamp(browser) {
  const { page, seen } = await open(browser);
  await ready(page);
  // zoom all the way out: the lamp is in the picture, so it can be grabbed
  await page.evaluate(() => {
    const { THREE, desk, camera, controls } = window.__cu;
    const to = new THREE.Vector3(...desk.views.wide.target);
    const dir = new THREE.Vector3(...desk.views.wide.eye).sub(to).normalize();
    controls.target.copy(to);
    camera.position.copy(to).addScaledVector(dir, controls.maxDistance - 0.05);
    controls.update();
  });
  await page.waitForTimeout(150);
  const spot = await page.evaluate(() => {
    const { desk, camera, canvas } = window.__cu;
    camera.updateMatrixWorld();
    const p = desk.lampSphere().centre.clone().project(camera);
    const r = canvas.getBoundingClientRect();
    return { ndc: [p.x, p.y], x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
  });
  assert.ok(Math.abs(spot.ndc[0]) < 0.9 && Math.abs(spot.ndc[1]) < 0.9, `the lamp is in the picture when zoomed out: ${spot.ndc}`);
  const before = await page.evaluate(() => ({ lamp: window.__cu.desk.lampTarget, cam: window.__cu.camera.position.toArray(), wedges: window.__cu.desk.wedges.length }));
  await page.mouse.move(spot.x, spot.y);
  await page.mouse.down();
  await page.mouse.move(spot.x + 80, spot.y, { steps: 8 });
  await page.mouse.up();
  const after = await page.evaluate(() => ({ lamp: window.__cu.desk.lampTarget, cam: window.__cu.camera.position.toArray(), wedges: window.__cu.desk.wedges.length }));
  const swing = ((after.lamp.azimuth - before.lamp.azimuth + 540) % 360) - 180;
  assert.ok(Math.abs(swing - 36) < 8, `dragging the lamp 80 pixels to the right swings it about 36 degrees: ${before.lamp.azimuth} to ${after.lamp.azimuth}`);
  assert.deepEqual(after.cam, before.cam, 'a drag that starts on the lamp does not turn the camera');
  assert.equal(after.wedges, before.wedges, 'a drag that starts on the lamp presses nothing');
  // a drag on the empty room does turn the camera, and presses nothing
  const r = await page.locator('#view canvas').boundingBox();
  await page.mouse.move(r.x + r.width - 40, r.y + r.height - 40);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width - 120, r.y + r.height - 40, { steps: 8 });
  await page.mouse.up();
  const turnedCam = await page.evaluate(() => ({ cam: window.__cu.camera.position.toArray(), wedges: window.__cu.desk.wedges.length }));
  assert.notDeepEqual(turnedCam.cam, after.cam, 'dragging the room turns the view');
  assert.equal(turnedCam.wedges, 0, 'turning the view presses nothing');
  // the sliders, the reset and the words
  await page.locator('#cu-az').fill('90');
  await page.locator('#cu-el').fill('60');
  assert.equal((await page.evaluate(() => window.__cu.desk.lampTarget)).azimuth, 90);
  assert.match(await text(page, 'cu-lamp'), /right/i);
  await page.locator('#cu-reset').click();
  assert.deepEqual(await page.evaluate(() => { const l = window.__cu.desk.lampTarget; return [l.azimuth, l.elevation]; }), [-135, 30], 'Reset the light puts the lamp back');
  assert.match(await text(page, 'cu-lamp'), /top left/i);
  clean(seen, 'lamp');
  console.log('Passed lamp: dragged, slid and reset');
  await page.context().close();
}

async function reducedMotion(browser) {
  const { page, seen } = await open(browser, { ...DESKTOP, reducedMotion: 'reduce' });
  await ready(page);
  assert.equal(await page.evaluate(() => window.__cu.controls.enableDamping), false, 'the camera does not glide');
  await page.locator('#view canvas').focus();
  await page.keyboard.press('d');
  const l = await page.evaluate(() => ({ now: window.__cu.desk.lampState.azimuth, want: window.__cu.desk.lampTarget.azimuth }));
  assert.equal(l.now, l.want, 'the lamp jumps to where it was sent, without easing');
  clean(seen, 'reduced motion');
  console.log('Passed reduced motion');
  await page.context().close();
}

async function noWebGL(browser) {
  const { page, seen } = await open(browser);
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return /webgl/i.test(type) ? null : get.call(this, type, ...rest); };
  });
  await page.goto(base + LAB);
  await page.locator('#nogl').waitFor({ state: 'visible' });
  assert.match(await text(page, 'nogl'), /needs WebGL/);
  assert.equal(await page.locator('#view canvas').count(), 0);
  assert.equal(await page.locator('.cu-more h2').isVisible(), true, 'the explanation is still there');
  await page.locator('.cu-grownups summary').click();
  assert.match(await page.locator('.cu-grownups').innerText(), /An Assyriologist has not yet checked/);
  assert.deepEqual(seen.errors.filter((e) => !/WebGL/i.test(e)), [], 'only the missing WebGL is reported');
  assert.deepEqual(seen.failed, []);
  console.log('Passed without WebGL');
  await page.context().close();
}

async function offline(browser) {
  const { page, context, seen } = await open(browser);
  await ready(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  for (const file of ['/languages/cuneiform/engine.js', '/languages/cuneiform/desk.js', '/science/matter/optics/vendor/three-0.160.0/three.module.min.js']) {
    await page.waitForFunction(async (u) => Boolean(await caches.match(u)), file, { timeout: 15000 });
  }
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => window.__cu && document.getElementById('cu-step').textContent.startsWith('Step 1 of 8'));
  await pressAt(page, false, 'vertical', 6, 4.5);
  assert.equal((await wedges(page)).length, 1, 'a wedge can be pressed with no network');
  await context.setOffline(false);
  assert.deepEqual(seen.foreign, [], 'nothing left the site');
  console.log('Passed offline: the lab loads from this device and plays');
  await page.context().close();
}

async function links(browser) {
  const { page, seen } = await open(browser);
  // The home page is fetched, not opened: it carries the site's own analytics tag, and this check lets nothing leave the site.
  const home = await (await page.request.get(`${base}/`)).text();
  const card = home.match(/<a class="nh-card" href="\/languages\/">[\s\S]*?<\/a>/);
  assert.ok(card, 'the home page has the Languages card');
  assert.match(card[0], /<h3>Languages<\/h3>/);
  assert.equal((await page.request.get(base + card[0].match(/src="([^"]+)"/)[1])).status(), 200, 'the card emblem loads');
  for (const path of ['/languages/', LAB]) {
    assert.equal((await page.goto(base + path)).status(), 200);
    assert.equal(await page.locator('h1').count(), 1, `${path} has one h1`);
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
    const refs = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href], img[src], link[href], script[src]')]
      .map((e) => (e.href || e.src).split('#')[0]).filter((u) => u.startsWith(location.origin)))]);
    for (const u of refs) assert.equal((await page.request.get(u)).status(), 200, `${path} points at ${u}`);
  }
  assert.ok(await page.locator('a[href="/languages/"]').count() > 0, 'the lab links back to Languages');
  await page.goto(`${base}/languages/`);
  assert.ok(await page.locator('a[href="/languages/cuneiform/"]').count() > 0, 'Languages links to the lab');
  assert.ok(await page.locator('.lab-card img').first().evaluate(async (img) => { img.loading = 'eager'; await img.decode(); return img.naturalWidth > 0; }), 'the lab card picture loads');
  await fits(page, 'the Languages page');
  await page.goto(base + LAB);
  assert.equal(await page.evaluate(() => typeof window.__cu), 'undefined', 'the test hook is only there with ?debug');
  await fits(page, 'the lab page');
  clean(seen, 'links');
  console.log('Passed links between the home page, Languages and the lab');
  await page.context().close();
}

(async () => {
  const browser = await chromium.launch();
  try {
    await links(browser);
    await wholeLab(browser, 'desktop, mouse', DESKTOP, false);
    await wholeLab(browser, 'phone, touch', PHONE, true);
    await skipping(browser);
    await keyboard(browser);
    await lamp(browser);
    await reducedMotion(browser);
    await noWebGL(browser);
    await offline(browser);
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
