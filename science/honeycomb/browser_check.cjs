const { chromium } = require(process.env.HONEYCOMB_PLAYWRIGHT || '/tmp/hc-pw/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const outDir = process.env.HONEYCOMB_SHOTS || '/opt/cursor/artifacts';
fs.mkdirSync(outDir, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const results = [];
  try {
    for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 390, height: 844 }]) {
      const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
      const errors = [];
      const failed = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
      page.on('requestfailed', (req) => failed.push(req.url()));
      page.on('request', (req) => {
        const url = req.url();
        if (!url.startsWith('http://127.0.0.1:8000') && !url.startsWith('data:')) failed.push('external ' + url);
      });
      await page.goto('http://127.0.0.1:8000/science/honeycomb/', { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__honeycombStats && window.__honeycombStats().webgl && window.__honeycombStats().triangles > 0, {}, { timeout: 20000 });
      const stats = await page.evaluate(() => window.__honeycombStats());
      assert.ok(stats.triangles > 0, 'comb should draw triangles');
      assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex, nofollow');
      assert.equal(await page.locator('meta[name="googlebot"]').getAttribute('content'), 'noindex, nofollow');
      assert.equal(await page.locator('#hive-depth').getAttribute('data-lesson'), 'honeycomb');
      await page.waitForSelector('#hd-toggle', { timeout: 10000 });
      assert.match(await page.locator('#hive-depth').innerText(), /Learning depth|Open guide|Choose your learning depth/);
      assert.equal(await page.locator('#hd-toggle').innerText(), 'Open guide');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'no horizontal overflow');

      await page.locator('#tab-1').click();
      await page.locator('#reset-view').click();
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(250);
      const shot = path.join(outDir, `honeycomb-${viewport.width}x${viewport.height}.png`);
      await page.screenshot({ path: shot, fullPage: false });

      await page.locator('#toggle-xray').click({ force: true });
      assert.equal(await page.locator('#toggle-xray').getAttribute('aria-pressed'), 'true');
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('#toggle-xray').getAttribute('aria-pressed'), 'false');
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('#toggle-xray').getAttribute('aria-pressed'), 'true');

      const before = await page.locator('#orbit-readout').innerText();
      await page.locator('#scene').click({ position: { x: 24, y: 24 } });
      await page.keyboard.press('ArrowLeft');
      await page.waitForFunction((prev) => document.getElementById('orbit-readout').textContent !== prev, before, { timeout: 3000 });
      const after = await page.locator('#orbit-readout').innerText();
      assert.notEqual(before, after);

      for (const n of [2, 3, 4, 5, 1]) {
        await page.keyboard.press(String(n));
        assert.equal(await page.locator(`#tab-${n}`).getAttribute('aria-selected'), 'true');
      }
      await page.keyboard.press('m');
      assert.equal(await page.locator('#tab-3').getAttribute('aria-selected'), 'true');
      assert.equal(await page.locator('#proof').evaluate((el) => el.classList.contains('is-on')), true);

      await page.locator('#tab-5').click();
      await page.locator('#sim-play').click();
      await page.locator('#sim-temp').fill('36');
      await page.locator('[data-pack="square"]').click();
      await page.waitForFunction(() => /packing square/.test(document.getElementById('sim-status').textContent), {}, { timeout: 4000 });
      assert.match(await page.locator('#sim-status').innerText(), /packing square/);

      await page.locator('#tab-1').click();
      await page.locator('#play-form').click();
      await page.locator('#zoom-base').click();
      await page.screenshot({ path: path.join(outDir, `honeycomb-interact-${viewport.width}.png`), fullPage: false });
      assert.deepEqual(errors, [], 'console errors: ' + errors.join(' | '));
      assert.deepEqual(failed, [], 'failed/external requests: ' + failed.join(' | '));
      results.push({ viewport, stats, shot });
      await page.close();
    }

    const index = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await index.goto('http://127.0.0.1:8000/science/', { waitUntil: 'domcontentloaded' });
    assert.equal(await index.locator('a[href="/science/honeycomb/"]').count() > 0, true);
    await index.close();
    console.log(JSON.stringify(results, null, 2));
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
