// A real-browser check of the Great Pyramids lesson: the stage, the gold pins, a hologram opened from a pin and from a tour
// stop, walk mode, and the phone layout. Run with the site served at PYRAMIDS_BASE_URL (default http://127.0.0.1:8000)
// and PYRAMIDS_PLAYWRIGHT pointing at an installed playwright package. Set PYRAMIDS_BEFORE_URL to also photograph the
// page as it was (the main branch served elsewhere). Screenshots are written as pyramids-*.png in the working directory.
const assert = require('assert');
const { chromium } = require(process.env.PYRAMIDS_PLAYWRIGHT || 'playwright');

const BASE = process.env.PYRAMIDS_BASE_URL || 'http://127.0.0.1:8000';
const BEFORE = process.env.PYRAMIDS_BEFORE_URL || '';
const PATH = '/history/great-pyramids/';

function watch(page, base) {
  const problems = [];
  const host = new URL(base).host;
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console error: ${m.text()}`); });
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (/^https?:$/.test(u.protocol) && u.host !== host) problems.push(`request to another host: ${u.host}`);
  });
  return problems;
}

async function ready(page) {
  await page.waitForSelector('#pano.is-ready', { timeout: 45000 });
  await page.waitForTimeout(800);
}

async function hologram(page) {
  await page.waitForSelector('#holo:not([hidden])', { timeout: 20000 });
  await page.waitForFunction(() => document.getElementById('holo-status').hidden, null, { timeout: 45000 });
  await page.waitForTimeout(1200);
}

// the field notes whose label starts under a drawn bullet (there should be none)
async function coveredNotes(page) {
  assert.ok(await page.locator('.studio .glance li strong').count() >= 6, 'the field notes are on the page');
  return page.evaluate(() => [...document.querySelectorAll('.studio .glance li')].filter((li) => {
    const bullet = getComputedStyle(li, '::before');
    if (bullet.content === 'none') return false;
    const label = document.createRange();
    label.selectNodeContents(li.querySelector('strong'));
    return label.getBoundingClientRect().left - li.getBoundingClientRect().left < parseFloat(bullet.left) + parseFloat(bullet.width);
  }).map((li) => li.querySelector('strong').textContent.trim()));
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const failures = [];
  const check = async (name, fn) => {
    try { await fn(); console.log(`ok   ${name}`); } catch (e) { failures.push(name); console.log(`FAIL ${name}\n     ${e.message.split('\n')[0]}`); }
  };

  // --- before: the page as it is on the main branch -------------------------------------------------------------
  if (BEFORE) {
    for (const [tag, opts] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
      await check(`before ${tag}`, async () => {
        const ctx = await browser.newContext(opts);
        const page = await ctx.newPage();
        await page.goto(BEFORE + PATH, { waitUntil: 'load' });
        await ready(page);
        await page.locator('#pano').scrollIntoViewIfNeeded();
        await page.screenshot({ path: `pyramids-before-${tag}.png` });
        await ctx.close();
      });
    }
  }

  // --- desktop ------------------------------------------------------------------------------------------------------
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const problems = watch(page, BASE);
    await page.goto(BASE + PATH, { waitUntil: 'load' });

    await check('desktop: the 360° view draws', () => ready(page));
    await check('desktop: the stage fills the screen with the notes beside the view', async () => {
      const box = await page.locator('#lesson-stage').boundingBox();
      assert.ok(box.height >= 850 && box.height <= 1000, `stage height ${box.height}`);
      const pano = await page.locator('#pano').boundingBox();
      const notes = await page.locator('.studio > .glass').boundingBox();
      assert.ok(pano.width > 900, `view width ${pano.width}`);
      assert.ok(notes.x >= pano.x + pano.width - 2, 'the notes sit to the right of the view');
    });
    await check('desktop: no bullet covers a label in the field notes', async () => {
      assert.deepStrictEqual(await coveredNotes(page), []);
    });
    await check('desktop: gold pins stand over the picture', async () => {
      await page.waitForSelector('#gz-pins:not([hidden])', { timeout: 10000 });
      const shown = await page.locator('.gz-pin:not([hidden])').count();
      assert.ok(shown >= 2, `${shown} pins on screen`);
    });
    await page.locator('#lesson-stage').scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'pyramids-after-desktop.png' });

    await check('desktop: a pin opens the hologram of its part', async () => {
      await page.locator('.gz-pin[data-pin="pyramid:khufu"]').click();
      await hologram(page);
      assert.strictEqual(await page.locator('[data-part="pyramid:khufu"]').getAttribute('aria-pressed'), 'true');
      assert.ok(await page.locator('.studio > .glass').isHidden(), 'the field notes give way to the hologram');
      assert.match(await page.locator('#holo-title').textContent(), /\S/);
      assert.match(await page.locator('#gz-now').textContent(), /Stop 2 of 9/);
    });
    await page.screenshot({ path: 'pyramids-after-desktop-hologram.png' });

    await check('desktop: Next stop moves to the next part', async () => {
      await page.locator('#gz-next').click();
      await page.waitForFunction(() => document.querySelector('[data-part="pyramid:khafre"]').getAttribute('aria-pressed') === 'true', null, { timeout: 10000 });
      await hologram(page);
    });
    await check('desktop: Labels hides and shows the pins', async () => {
      await page.locator('#gz-labels').click();
      assert.ok(await page.locator('#gz-pins').isHidden());
      await page.locator('#gz-labels').click();
      assert.ok(await page.locator('#gz-pins').isVisible());
    });
    await check('desktop: walk mode opens without the pins', async () => {
      await page.locator('.walkui [data-walk="walk"]').click();
      await page.waitForSelector('#pano.is-walk', { timeout: 10000 });
      await page.waitForSelector('#pano.is-walk canvas.walk__canvas', { timeout: 60000 });
      await page.waitForTimeout(8000);
      assert.ok(await page.locator('#gz-pins').isHidden(), 'pins hidden while walking');
      const pano = await page.locator('#pano').boundingBox();
      assert.ok(pano.height > 700, `walk view height ${pano.height}`);
    });
    const near = async (x, z, what) => {
      await page.waitForFunction(([x, z]) => window.__walk && Math.hypot(window.__walk.pos.x - x, window.__walk.pos.z - z) < 3, [x, z], { timeout: 10000 })
        .catch(async () => { throw new Error(`${what}: walker at ${JSON.stringify(await page.evaluate(() => window.__walk && window.__walk.pos))}`); });
    };
    await check('walk: a part chosen in the 360° view is where the walk starts', () => near(-120, 250, 'Khafre'));
    await page.screenshot({ path: 'pyramids-after-desktop-walk.png' });
    await check('walk: a tour stop button takes the walker to that part', async () => {
      await page.locator('[data-part="sphinx"]').click();
      await near(345, 395, 'Sphinx');
      await page.locator('[data-part="pyramid:menkaure"]').click();
      await near(-440, 690, 'Menkaure');
      await page.waitForTimeout(2500);
    });
    await page.screenshot({ path: 'pyramids-after-desktop-walk-menkaure.png' });
    await check('desktop: back to 360° puts the hologram back beside the view', async () => {
      await page.locator('.walkui [data-walk="pano"]').click();
      await page.waitForFunction(() => !document.getElementById('pano').classList.contains('is-walk'));
      assert.ok(await page.evaluate(() => document.getElementById('holo').parentElement.classList.contains('studio')));
    });
    await check('desktop: no errors and nothing loaded from another host', async () => {
      assert.deepStrictEqual(problems, []);
    });
    await ctx.close();
  }

  // --- phone --------------------------------------------------------------------------------------------------------
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const problems = watch(page, BASE);
    await page.goto(BASE + PATH, { waitUntil: 'load' });
    await check('phone: the 360° view draws', () => ready(page));
    await check('phone: the page does not scroll sideways', async () => {
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(over <= 1, `${over}px too wide`);
    });
    await check('phone: no bullet covers a label in the field notes', async () => {
      assert.deepStrictEqual(await coveredNotes(page), []);
    });
    await check('phone: the view buttons and tour stops are big enough to tap', async () => {
      for (const sel of ['.gz-nav .gz-btn:visible', '.gz-stops .chip', '#gz-prev', '#gz-next']) {
        const b = await page.locator(sel).first().boundingBox();
        assert.ok(b.height >= 40, `${sel} is ${b.height}px tall`);
      }
    });
    await page.locator('#lesson-stage').scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'pyramids-after-phone.png' });
    await check('phone: a tour stop opens the hologram under the view', async () => {
      await page.locator('[data-part="sphinx"]').tap();
      await hologram(page);
      const pano = await page.locator('#pano').boundingBox();
      const holo = await page.locator('#holo').boundingBox();
      assert.ok(holo.y >= pano.y + pano.height - 2, 'the hologram is under the view');
    });
    await page.screenshot({ path: 'pyramids-after-phone-hologram.png' });
    await check('phone: no errors and nothing loaded from another host', async () => {
      assert.deepStrictEqual(problems, []);
    });
    await ctx.close();
  }

  // --- no WebGL: the plain picture and the stops still work -----------------------------------------------------
  {
    const browser2 = await chromium.launch({ args: ['--disable-gpu', '--disable-webgl', '--disable-3d-apis'] });
    const ctx = await browser2.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.goto(BASE + PATH, { waitUntil: 'load' });
    await page.waitForTimeout(3000);
    await check('no WebGL: the poster shows and no pins float over it', async () => {
      assert.ok(await page.locator('#poster').isVisible());
      assert.ok(await page.locator('#gz-pins').isHidden());
    });
    await page.screenshot({ path: 'pyramids-after-nowebgl.png' });
    await browser2.close();
  }

  await browser.close();
  if (failures.length) { console.log(`\n${failures.length} check(s) failed`); process.exit(1); }
  console.log('\nall checks passed');
})().catch((e) => { console.error(e); process.exit(1); });
