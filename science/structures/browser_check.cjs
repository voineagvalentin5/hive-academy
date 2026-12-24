// node science/structures/browser_check.cjs [outdir]   (serve the repo root on PORT, default 8780)
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const base = `http://localhost:${process.env.PORT || 8780}/science/structures/`, out = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [], open = async (o) => { const p = await (await b.newContext(o)).newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); p.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`)); await p.goto(base); await p.waitForFunction(() => document.querySelectorAll('#rows tr').length === 4); await p.waitForTimeout(1500); return p; };
  const snap = async (p, n) => out && p.screenshot({ path: `${out}/${n}.png` });
  const set = (p, id, v) => p.locator(id).evaluate((e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
  const p = await open({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce' });
  assert.ok(await p.isHidden('#fallback')); await snap(p, 'desk'); await set(p, '#push', 55); await p.waitForTimeout(600); await snap(p, 'press'); assert.match(await p.textContent('#say'), /Hexagon.*gave way/);
  await p.click('[data-load=slide]'); await p.click('#go'); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(600); await snap(p, 'slide'); assert.match(await p.textContent('#say'), /tri-comb held/);
  await p.click('[data-load=tubes]'); await set(p, '#rho', 3); await p.waitForTimeout(400); await p.click('[data-material=wax]'); await set(p, '#push', 100); await p.waitForTimeout(600); await snap(p, 'tubes'); assert.match(await p.textContent('#say'), /hexagon held/);
  await p.focus('#scene'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Home');
  if (out) { await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } scrollTo(0, 0); }); await p.screenshot({ path: `${out}/full.png`, fullPage: true }); }
  const m = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await m.tap('#go'); await m.waitForTimeout(2500); await m.tap('#go'); assert.ok(+(await m.inputValue('#push')) > 5); await snap(m, 'phone');
  assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll'); if (out) await m.screenshot({ path: `${out}/phone-full.png`, fullPage: true });
  assert.deepEqual(await m.$$eval('.ss-controls button, .ss-range input', (e) => e.filter((x) => x.getBoundingClientRect().height < 44).map((x) => x.id || x.textContent)), []);
  const n = await (await b.newContext()).newPage(); await n.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; }); await n.goto(base); await n.waitForSelector('#fallback:not([hidden])'); await n.click('#go'); assert.ok(await n.textContent('#say'));
  assert.deepEqual(errors, []); await b.close(); console.log('structures browser check passed');
})().catch((e) => { console.error(e); process.exit(1); });
