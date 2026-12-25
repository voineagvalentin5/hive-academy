const { chromium } = require(process.env.SAND_PLAYWRIGHT || '/tmp/sand-pw/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const outDir = process.env.SAND_SHOTS || '/opt/cursor/artifacts';
fs.mkdirSync(outDir, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const results = [];
  try {
    for (const viewport of [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }, { width: 390, height: 844 }]) {
      const page = await browser.newPage({ viewport, reducedMotion: viewport.width < 500 ? 'reduce' : 'no-preference' });
      const errors = [];
      const failed = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
      page.on('request', (req) => {
        const url = req.url();
        if (!url.startsWith('http://127.0.0.1:8000') && !url.startsWith('data:')) failed.push('external ' + url);
      });
      await page.goto('http://127.0.0.1:8000/science/sand-sphere/', { waitUntil: 'networkidle' });
      await page.waitForFunction(() => window.__sandStats && window.__sandStats().webgl, {}, { timeout: 20000 });
      assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex, nofollow');
      assert.equal(await page.locator('meta[name="googlebot"]').getAttribute('content'), 'noindex, nofollow');
      assert.equal(await page.locator('#hive-depth').getAttribute('data-lesson'), 'sand-sphere');
      await page.waitForSelector('#hd-toggle', { timeout: 10000 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, 'no horizontal overflow');

      await page.locator('#play-tone').click();
      assert.equal(await page.evaluate(() => window.__sandStats().playing), true);

      for (const id of ['cube', 'dodeca', 'shell', 'dipole', 'belt', 'tetra']) {
        await page.locator(`[data-preset="${id}"]`).click();
        await page.waitForTimeout(viewport.width < 500 ? 2500 : 4500);
        const stats = await page.evaluate(() => window.__sandStats());
        assert.equal(stats.preset, id);
        assert.equal(stats.nan, 0);
        assert.ok(stats.freq > 0);
      }

      await page.locator('[data-preset="cube"]').click();
      await page.waitForTimeout(viewport.width < 500 ? 3000 : 7000);
      await page.evaluate(() => window.scrollTo(0, 0));
      const shotName = viewport.width === 390 ? 'sand-cube-390x844.png' : `sand-cube-${viewport.width}x${viewport.height}.png`;
      await page.screenshot({ path: path.join(outDir, shotName), fullPage: false });

      if (viewport.width === 1920) {
        await page.locator('[data-preset="dodeca"]').click();
        await page.waitForTimeout(7000);
        await page.screenshot({ path: path.join(outDir, 'sand-dodeca-1920x1080.png'), fullPage: false });
        await page.locator('[data-preset="shell"]').click();
        await page.waitForTimeout(7000);
        await page.screenshot({ path: path.join(outDir, 'sand-sphere-1920x1080.png'), fullPage: false });
      }

      await page.locator('#mute-tone').click();
      assert.equal(await page.locator('#mute-tone').getAttribute('aria-pressed'), 'true');
      await page.locator('#stop-tone').click();
      await page.locator('#release').click();
      assert.equal(await page.evaluate(() => window.__sandStats().preset), 'cloud');
      await page.locator('#gravity').check();
      assert.equal(await page.evaluate(() => window.__sandStats().gravity), true);
      await page.locator('#gravity').uncheck();

      const stats = await page.evaluate(() => window.__sandStats());
      results.push({ viewport, fps: stats.fps, grains: stats.grains });
      assert.deepEqual(errors, [], 'console errors: ' + errors.join(' | '));
      assert.deepEqual(failed, [], 'failed/external requests: ' + failed.join(' | '));
      await page.close();
    }

    const index = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await index.goto('http://127.0.0.1:8000/science/', { waitUntil: 'networkidle' });
    assert.equal(await index.locator('a[href="/science/sand-sphere/"]').count() > 0, true);
    await index.goto('http://127.0.0.1:8000/explore/', { waitUntil: 'networkidle' });
    assert.equal(await index.locator('a[href="/science/sand-sphere/"]').count() > 0, true);
    assert.equal(await index.locator('a[href="https://codex-hive.com/music/honeycomb/"]').count() > 0, true);
    await index.close();
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(outDir, 'sand-browser-results.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
