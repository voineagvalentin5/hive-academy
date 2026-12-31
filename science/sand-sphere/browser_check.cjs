// Opens the lesson the way a visitor would. Run all of it, or one part: node browser_check.cjs layout|controls|sound|links
const { chromium } = require(process.env.SAND_PLAYWRIGHT || 'playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const base = process.env.SAND_BASE || 'http://127.0.0.1:8000', url = base + '/science/sand-sphere/';
const outDir = process.env.SAND_SHOTS || path.join(os.tmpdir(), 'sand-shots'); fs.mkdirSync(outDir, { recursive: true });
const only = process.argv[2], stats = (p) => p.evaluate(() => window.__sandStats());

async function open(browser, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['microphone'], ...options }), page = await context.newPage(), wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob):/.test(u)) wrong.push('outside request ' + u); });
  await page.goto(url, { waitUntil: 'load' }); await page.waitForFunction(() => window.__sandStats && window.__sandStats().webgl, null, { timeout: 20000 });
  return { page, wrong, close: async () => { assert.deepEqual(wrong, []); await context.close(); } };
}
const calm = (p) => p.waitForFunction(() => !window.__sandStats().solving, null, { timeout: 15000 });
const pattern = (p, id, n) => p.waitForFunction(([i, k]) => { const s = window.__sandStats(); return s.shape.id === i && s.clumps === k; }, [id, n], { timeout: 25000 });
const setRange = (p, sel, v) => p.$eval(sel, (el, x) => { el.value = String(x); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, v);
const hide = (p, on) => p.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); }, on);

const parts = {
  async layout(browser) {
    for (const [width, height] of [[1920, 1080], [1280, 720], [820, 1180], [390, 844], [360, 640], [844, 390]]) {
      const name = `${width}x${height}`, { page, close } = await open(browser, { viewport: { width, height }, deviceScaleFactor: width < 500 ? 2 : 1, hasTouch: width < 900, reducedMotion: width === 360 ? 'reduce' : 'no-preference' });
      assert.equal(await page.getAttribute('meta[name="robots"]', 'content'), 'noindex, nofollow');
      await page.waitForSelector('#hive-depth button, #hive-depth summary', { timeout: 10000 });
      const top = await page.evaluate(() => { const box = (s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(), c = getComputedStyle(e); return { h: r.height, need: e.scrollHeight, shown: c.display !== 'none' && r.height > 0, clip: c.overflowY }; }; return { menu: box('.subnav'), guide: box('#hive-depth'), wide: document.documentElement.scrollWidth - innerWidth }; });
      assert.ok(top.menu.shown, `${name}: the lesson menu is missing`); assert.ok(top.guide.shown && (top.guide.clip !== 'hidden' || top.guide.h >= top.guide.need - 2), `${name}: the learning guide is cut off (${top.guide.h} of ${top.guide.need})`); assert.ok(top.wide <= 1, `${name}: ${top.wide}px too wide`);
      if (width <= 390) {
        const phone = await page.evaluate(() => {
          const box = (s) => document.querySelector(s).getBoundingClientRect();
          const title = box('h1'), depth = box('#hive-depth'), scene = box('#scene'), piano = box('#piano'), key = box('.ss-key');
          const overlap = !(title.bottom <= depth.top || title.top >= depth.bottom || title.right <= depth.left || title.left >= depth.right);
          return { overlap, titleBelow: title.top >= depth.bottom - 1, sceneOn: scene.top >= 0 && scene.bottom <= innerHeight + 1, pianoOn: piano.top >= 0 && key.bottom <= innerHeight + 1, keyH: key.height };
        });
        assert.equal(phone.overlap, false, `${name}: the title crowds the learning-depth picker`);
        assert.equal(phone.titleBelow, true, `${name}: the title should sit below the learning-depth picker`);
        assert.equal(phone.sceneOn && phone.pianoOn, true, `${name}: the ball and piano must share the screen`);
        assert.ok(phone.keyH >= 44, `${name}: piano keys need a comfortable tap height`);
      }
      await page.evaluate(() => { const v = document.getElementById('view'), bar = document.querySelector('.bc'), h = getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight + 8 : 4; scrollTo({ top: v.getBoundingClientRect().top + scrollY - h, behavior: 'instant' }); });
      await page.click('[data-preset="cube"]'); await calm(page); await page.waitForTimeout(500);
      const fit = await page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), v = r('#scene'), b = r('[data-preset="cube"]'); return { sphere: window.__sandStats().sphere.inside, view: v.top >= -1 && v.bottom <= innerHeight + 1, button: b.top >= 0 && b.bottom <= innerHeight + 1, clear: b.top >= v.bottom || b.left >= v.right, small: [...document.querySelectorAll('.ss-shell button, .ss-shell input')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < (e.type === 'checkbox' ? 22 : 43.5) && !e.classList.contains('ss-key')).length }; });
      assert.deepEqual(fit, { sphere: true, view: true, button: true, clear: true, small: 0 }, `${name}: sphere and buttons should be usable together`);
      await page.screenshot({ path: path.join(outDir, `sand-${name}.png`) }); await close(); console.log('layout', name, 'ok');
    }
  },
  async controls(browser) {
    const { page, close } = await open(browser); let s = await stats(page);
    assert.equal(s.shape.id, 'cloud'); assert.equal(await page.textContent('#freq-read'), 'silent'); assert.equal(await page.inputValue('#pitch'), await page.evaluate(() => String(Math.round(window.__sandStats().freq))), 'the slider and its label should agree at the start');
    const start = s.meanRadius; let keys = 0;
    for (const midi of await page.$$eval('.ss-key', (k) => k.map((e) => e.dataset.midi))) {
      await page.$eval(`.ss-key[data-midi="${midi}"]`, (k) => k.click()); s = await stats(page); keys++;
      assert.ok(s.on && s.heard && s.share > 0 && Math.abs(s.freq - 440 * 2 ** ((midi - 69) / 12)) < 0.01, `key ${midi} should drive the sand`); assert.equal(await page.getAttribute(`.ss-key[data-midi="${midi}"]`, 'aria-pressed'), 'true');
    }
    for (const midi of [76, 88]) { await page.$eval(`.ss-key[data-midi="${midi}"]`, (k) => k.click()); await calm(page); await page.waitForTimeout(3500); s = await stats(page); assert.ok(Math.abs(s.meanRadius - start) > 0.02, `key ${midi}: the sand did not react`); }
    console.log('controls: all', keys, 'keys drive the sand');
    await page.click('[data-preset="cube"]'); await pattern(page, 'cube', 12); await page.waitForFunction(() => document.getElementById('shape-count').textContent.includes('12 clumps'), null, { timeout: 15000 });
    await setRange(page, '#pitch', 1700); s = await stats(page); assert.equal(s.label, 'Mixed pattern', 'the label must follow the pitch'); assert.equal(await page.getAttribute('[data-preset="cube"]', 'aria-pressed'), 'false');
    await page.click('[data-preset="cube"]'); await pattern(page, 'cube', 12); s = await stats(page); assert.equal(s.layout, 'eight'); console.log('controls: cube, slide away, cube again ok');
    await page.click('[data-preset="ball"]'); await pattern(page, 'ball', 1); await page.click('[data-preset="hexagon"]'); await pattern(page, 'hexagon', 6); console.log('controls: a new shape does not depend on the last one');
    await page.click('#stop-tone'); await page.focus('[data-preset="square"]'); await page.keyboard.press('Space'); s = await stats(page); assert.equal(s.shape.id, 'square', 'Space should press the focused button'); assert.equal(s.heard, false, 'Space on a button must not play a tone');
    await page.focus('#gravity'); await page.keyboard.press('Space'); s = await stats(page); assert.ok(s.gravity && !s.heard); await page.waitForFunction(() => window.__sandStats().meanHeight < -0.9, null, { timeout: 15000 }); assert.match(s.says, /175 decibels/);
    await page.click('#mode-music'); s = await stats(page); assert.ok(!s.gravity, 'music mode must not keep gravity on unseen'); await page.click('#mode-notes'); s = await stats(page); assert.ok(s.gravity && s.shape.id === 'square', 'the notes come back as they were'); await page.click('#gravity');
    await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('Space'); s = await stats(page); assert.ok(s.heard, 'Space plays when nothing has the focus'); await page.keyboard.press('Space'); s = await stats(page); assert.ok(!s.heard && !s.on); await page.keyboard.press('8'); assert.equal((await stats(page)).shape.id, 'squares');
    await page.click('[data-preset="rings"]'); await calm(page); await page.waitForTimeout(3000); const level = await page.evaluate(() => window.__sandStats().sphere && window.__sandStats().up); assert.equal(level, 90); await setRange(page, '#spk-pitch', 0); s = await stats(page); assert.equal(s.shape.id, 'rings', 'moving one speaker turns the rings but keeps them rings');
    await page.click('#sound-map'); await page.click('#outline'); await calm(page); assert.ok(await page.isVisible('#map-key')); const view = await page.evaluate(() => { const c = document.getElementById('scene'); c.focus(); return window.__sandStats().ownView; }); assert.equal(view, false); await page.keyboard.press('ArrowLeft'); assert.equal((await stats(page)).ownView, true); await page.click('#reset-view'); assert.equal((await stats(page)).ownView, false);
    await page.click('#autoplay'); s = await stats(page); assert.equal(s.shape.id, 'ball'); await page.click('#release'); s = await stats(page); assert.equal(s.shape.id, 'cloud'); assert.equal(await page.getAttribute('#autoplay', 'aria-pressed'), 'false'); assert.equal(s.bad, 0); await close(); console.log('controls ok');
  },
  async sound(browser) {
    const { page, close } = await open(browser); await page.click('[data-preset="rings"]'); assert.equal((await stats(page)).tone, 'none', 'no sound before it is asked for'); await page.click('#play-tone'); await page.waitForFunction(() => window.__sandStats().tone === 'running');
    await hide(page, true); await page.waitForFunction(() => window.__sandStats().tone === 'suspended'); await hide(page, false); await page.waitForFunction(() => window.__sandStats().tone === 'running'); console.log('sound: the tone pauses with the tab and comes back');
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForFunction(() => !window.__sandStats().awake && window.__sandStats().tone === 'suspended'); await page.evaluate(() => scrollTo(0, 0)); await page.waitForFunction(() => window.__sandStats().awake);
    await page.click('#mode-music'); assert.equal((await stats(page)).heard, false, 'the tone stops when music starts');
    await page.click('#music-mic'); await page.waitForFunction(() => window.__sandStats().music.micLive); await page.click('#music-pause'); let s = await stats(page); assert.equal(s.music.micLive, false, 'Pause must turn the microphone off'); assert.match(await page.textContent('#listen-state'), /microphone is off/);
    await page.click('#music-play'); await page.waitForFunction(() => window.__sandStats().music.micLive); await hide(page, true); s = await stats(page); assert.equal(s.music.micLive, false, 'hiding the tab must turn the microphone off'); await hide(page, false); await page.waitForTimeout(300); assert.equal((await stats(page)).music.micLive, false, 'and it must not come back by itself');
    await page.click('#music-play'); await page.waitForFunction(() => window.__sandStats().music.micLive); await page.click('#mode-notes'); assert.equal((await stats(page)).music.micLive, false); await page.click('#mode-music'); console.log('sound: the microphone is only on while listening');
    await page.click('#music-demo'); await page.waitForFunction(() => window.__sandStats().shape.id === 'ball', null, { timeout: 15000 }); await page.waitForFunction(() => window.__sandStats().music.beat > 0.5, null, { timeout: 8000 }); await page.waitForFunction(() => window.__sandStats().shape.id === 'rings', null, { timeout: 15000 });
    await page.waitForFunction(() => window.__sandStats().music.time > 5.4, null, { timeout: 8000 });
    const burst = await page.evaluate(async () => {
      const rows = [];
      const start = performance.now();
      while (performance.now() - start < 1600) {
        const s = window.__sandStats();
        rows.push({ t: s.music.time, r: s.meanRadius, kick: s.music.demoKick });
        await new Promise((ok) => requestAnimationFrame(ok));
      }
      let rest = null, peak = 0, settled = 1, sawKick = false;
      for (let i = 1; i < rows.length; i++) {
        if (!sawKick && rows[i].kick > 0 && rows[i - 1].kick === 0) { sawKick = true; rest = rows[i - 1].r; }
        if (sawKick) { peak = Math.max(peak, rows[i].r); settled = rows[i].r; }
      }
      return { rest, peak, settled, sawKick, reduce: matchMedia('(prefers-reduced-motion: reduce)').matches };
    });
    assert.equal(burst.reduce, false, 'the kick burst check needs reduced motion off');
    assert.ok(burst.sawKick && burst.rest != null, 'the demo schedule must fire a kick');
    assert.ok(burst.peak > burst.rest + 0.06, `a kick should push the sand out, ${burst.rest} to ${burst.peak}`);
    assert.ok(burst.settled < burst.peak - 0.03, `the sand should settle after the kick, peak ${burst.peak} then ${burst.settled}`);
    console.log(`sound: a kick pushes the sand from ${burst.rest.toFixed(3)} to ${burst.peak.toFixed(3)}`);
    await page.click('#music-pause'); s = await stats(page); assert.equal(s.music.playing, false); await page.click('#music-play'); await page.waitForFunction(() => window.__sandStats().shape.id === 'cube', null, { timeout: 20000 });
    await page.click('[data-palette="dusk"]'); await page.click('[data-colorby="speed"]'); s = await stats(page); assert.equal(s.palette + s.colorBy, 'duskspeed'); await page.click('#music-stop'); s = await stats(page); assert.equal(s.shape.id, 'cloud'); assert.ok(await page.isDisabled('#music-play')); console.log('sound: the demo steps through the shapes');
    const rate = 22050, n = rate * 6, wav = Buffer.alloc(44 + n * 2); wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round(9000 * Math.sin(2 * Math.PI * 700.6 * i / rate)), 44 + i * 2);
    await page.setInputFiles('#music-file', { name: 'tone.wav', mimeType: 'audio/wav', buffer: wav }); await page.waitForFunction(() => window.__sandStats().shape.id === 'squares' || window.__sandStats().shape.id === 'rings', null, { timeout: 15000 }); s = await stats(page); assert.equal(s.shape.id, 'rings', 'a 701 Hz tone is nearest the 829 Hz shapes'); await close(); console.log('sound ok');
  },
  async links(browser) {
    const { page, close } = await open(browser); const seen = [];
    for (const href of await page.$$eval('main a[href^="/"], .subnav a', (a) => [...new Set(a.map((e) => e.getAttribute('href')))])) { const r = await page.request.get(base + href); assert.ok(r.ok(), href); seen.push(href); }
    for (const p of ['/science/', '/explore/', '/science/geology/', '/science/structures/', '/science/earth/', '/science/biology/']) { const html = await (await page.request.get(base + p)).text(); assert.ok(html.includes('/science/sand-sphere/'), `${p} does not list this lesson`); }
    assert.equal(await page.locator('.ss-table tbody tr').count(), 8); assert.ok(!(await page.content()).includes('0041-624X(62)'), 'the dead source is back');
    await close(); console.log('links ok:', seen.length);
  }
};

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  try { for (const [name, run] of Object.entries(parts)) if (!only || only === name) await run(browser); console.log('browser check passed'); } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
