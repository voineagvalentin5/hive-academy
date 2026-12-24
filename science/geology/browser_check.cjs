// node science/geology/browser_check.cjs [outdir]   (serve the repo root on PORT, default 8780)
// Clicks through the whole lesson: every layer in the scene, chips, keys, hash links, plate mode, phone layout, no-3D fallback.
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const base = `http://localhost:${process.env.PORT || 8780}/science/geology/`, out = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), errors = [];
  const open = async (o, hash = '') => {
    const p = await (await b.newContext({ reducedMotion: 'reduce', ...o })).newPage();
    p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await p.goto(base + hash); await p.waitForFunction(() => window.__geologyStats && window.__geologyStats().ready && window.__geologyStats().opened === 1); await p.waitForTimeout(400); return p;
  };
  const layer = (p) => p.evaluate(() => window.__geologyStats().layer);
  const desk = async () => {
    const p = await open({ viewport: { width: 1366, height: 1000 } }); if (out) await p.locator('.globe').screenshot({ path: `${out}/over.png` });
    // the label of each layer points at that layer: click where its line ends
    const names = await p.$$eval('.tag', (e) => e.map((x) => x.dataset.for)); assert.equal(names.length, 6);
    for (const id of names) {
      await p.keyboard.press('Escape'); await p.click('#reset'); await p.waitForTimeout(250);
      const at = await p.$eval(`.leaders circle[data-for="${id}"]`, (c) => { const r = c.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      await p.mouse.click(...at); await p.waitForTimeout(250); assert.equal(await layer(p), id, `clicking the ${id} dot`);
      assert.equal(await p.getAttribute(`.chip[data-layer="${id}"]`, 'aria-pressed'), 'true');
    }
    await p.keyboard.press('Escape'); assert.equal(await layer(p), null);
    await p.locator('#scene').focus(); await p.keyboard.press('3'); assert.equal(await layer(p), 'upper'); await p.keyboard.press('ArrowRight'); assert.equal(await layer(p), 'lower');
    // turning stops while the opening is still in view
    const box = await p.locator('#scene').boundingBox(), y = box.y + box.height * 0.8;
    for (const way of [1, -1]) { for (let i = 0; i < 4; i++) { await p.mouse.move(box.x + box.width / 2 - way * 300, y); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2 + way * 300, y, { steps: 6 }); await p.mouse.up(); } await p.waitForTimeout(300);
      const turn = await p.evaluate(() => window.__geologyStats().turn); assert.ok(Math.abs(turn) <= 0.501 && Math.abs(turn) > 0.45, `turn ${turn}`); if (out) await p.locator('.globe').screenshot({ path: `${out}/turn${way}.png` }); }
  };
  const plates = async () => {
    const p = await open({ viewport: { width: 1366, height: 1000 } }); await p.click('#plates'); await p.waitForFunction(() => window.__geologyStats().plates && window.__geologyStats().opened === 0);
    assert.equal(await p.getAttribute('#inside', 'aria-pressed'), 'false'); assert.ok(await p.$$eval('.plate-tag', (e) => e.filter((x) => !x.hidden).length) >= 3);
    for (const k of ['convergent', 'transform', 'divergent']) { await p.click(`#kinds [data-boundary="${k}"]`); await p.waitForTimeout(500); assert.equal(await p.getAttribute(`.boundary-button[data-boundary="${k}"]`, 'aria-pressed'), 'true'); assert.equal(await p.evaluate(() => window.__geologyStats().boundary), k); if (out) await p.locator('.globe').screenshot({ path: `${out}/${k}.png` }); }
    await p.click('#inside'); await p.waitForFunction(() => window.__geologyStats().opened === 1); assert.ok(await p.isVisible('.chips'));
  };
  const small = async () => {
    const p = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, '#outer'); assert.equal(await layer(p), 'outer');
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    assert.deepEqual(await p.$$eval('.chip, .tools .btn, .modes button, .stagetools button', (e) => e.filter((x) => { const r = x.getBoundingClientRect(); return r.height && (r.height < 38 || r.width < 40); }).map((x) => x.textContent || x.id)), []);
    if (out) await p.screenshot({ path: `${out}/phone.png`, fullPage: true });
  };
  const plain = async () => {
    const p = await (await b.newContext()).newPage(); await p.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; }); await p.goto(base); await p.waitForSelector('#fallback:not([hidden])');
    assert.ok(await p.isHidden('#scene')); await p.click('.chip[data-layer="inner"]'); assert.match(await p.textContent('#card-title'), /inner core/i);
  };
  const done = await Promise.allSettled([desk(), plates(), small(), plain()]); await b.close();
  for (const d of done) if (d.status === 'rejected') throw d.reason;
  assert.deepEqual(errors, []); console.log('geology browser check passed');
})().catch((e) => { console.error(e); process.exit(1); });
