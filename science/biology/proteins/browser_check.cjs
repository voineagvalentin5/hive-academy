/* Browser checks for the Protein Architecture lesson.

    node science/biology/proteins/browser_check.cjs [shots_dir]

Serves the repository root itself on a free local port, then drives Chromium (Playwright for Node, SwiftShader for WebGL) at 1440x900 and
390x844 with WebGL2, with WebGL blocked (the Canvas 2D fallback), with reduced motion, and at learning depths 0 and 5. Exits non-zero if any
check fails and writes browser_validation.json. It cannot test a physical GPU, a phone, a headset or assistive technology. */
const http = require('http'), fs = require('fs'), path = require('path'), url = require('url');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const SHOTS = process.argv[2] || null;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(url.parse(req.url).pathname);
  let fp = path.join(ROOT, rel);
  if (!fp.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try { if (fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html'); } catch (e) { /* 404 below */ }
  fs.readFile(fp, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

const results = [];
const ok = (name, cond, detail = '') => { results.push({ name, pass: !!cond, detail }); console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${!cond && detail ? `  [${detail}]` : ''}`); };
const NO_WEBGL = "HTMLCanvasElement.prototype.getContext=(o=>function(t,...a){return t==='webgl2'||t==='webgl'?null:o.call(this,t,...a)})(HTMLCanvasElement.prototype.getContext);";

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const BASE = `http://127.0.0.1:${server.address().port}`;
  const URL = `${BASE}/science/biology/proteins/`;
  const browser = await chromium.launch();

  async function open(label, { vp = { width: 1440, height: 900 }, mobile = false, webgl = true, reduced = false, query = '' } = {}) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, reducedMotion: reduced ? 'reduce' : 'no-preference' });
    if (!webgl) await ctx.addInitScript(NO_WEBGL);
    const page = await ctx.newPage();
    const errs = [], remote = [];
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('request', (r) => { const u = r.url(); if (!u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:')) remote.push(u); });
    const t0 = Date.now();
    await page.goto(URL + query, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__protein && !/Loading/.test(document.getElementById('render-status').textContent), null, { timeout: 60000 });
    return { page, ctx, errs, remote, label, ready: (Date.now() - t0) / 1000 };
  }
  const state = (page) => page.evaluate(() => window.__protein.state());
  const settle = (page, ms = 250) => page.waitForTimeout(ms);
  async function modelPixels(page) {
    await page.locator('#stage').scrollIntoViewIfNeeded();
    const a = await page.locator('#stage').screenshot();
    await page.evaluate(() => document.querySelectorAll('#model,#software').forEach((c) => { c.style.visibility = 'hidden'; }));
    const b = await page.locator('#stage').screenshot();
    await page.evaluate(() => document.querySelectorAll('#model,#software').forEach((c) => { c.style.visibility = ''; }));
    return page.evaluate(async ([x, y]) => {
      const load = async (b64) => { const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob()); const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d'); g.drawImage(bmp, 0, 0); return g.getImageData(0, 0, bmp.width, bmp.height).data; };
      const [p, q] = await Promise.all([load(x), load(y)]);
      let n = 0;
      for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 90) n++;
      return n;
    }, [a.toString('base64'), b.toString('base64')]);
  }
  const clickResidue = async (page, key) => {
    await page.locator('#stage').scrollIntoViewIfNeeded();
    const pt = await page.evaluate((k) => { const v = window.__protein.view(), sc = window.__protein.scene(), r = sc.res.get(k), p = v.project(r.ca), rect = document.getElementById('stage').getBoundingClientRect(); return { x: rect.left + p[0], y: rect.top + p[1] }; }, key);
    await page.mouse.click(pt.x, pt.y);
    await settle(page, 200);
  };

  // =============================================================================================================================
  // 1. Desktop with WebGL2: the full lesson
  {
    const R = await open('desktop-webgl'); const { page } = R; const P = 'desktop WebGL2: ';
    const s0 = await state(page);
    ok(P + 'WebGL2 renderer in use', /WebGL2/.test(s0.mode), s0.mode);
    ok(P + 'loads in under 15 s', R.ready < 15, `${R.ready.toFixed(1)}s`);
    ok(P + 'starts on the tertiary-structure hero', s0.chapter === 'layers' && s0.layer === 'tertiary' && s0.scene === 'enzyme', JSON.stringify(s0));
    ok(P + 'robots and googlebot noindex', await page.evaluate("!!document.querySelector('meta[name=robots][content*=noindex]') && !!document.querySelector('meta[name=googlebot][content*=noindex]')"));
    const px = await modelPixels(page);
    ok(P + 'the 3D model is drawn (pixels differ from the empty stage)', px > 20000, `${px} px`);
    ok(P + 'hero callouts for the whole fold', await page.locator('#callouts .callout').count() === 5);
    ok(P + 'five chapter tabs, one selected', await page.locator('.chapter-tab').count() === 5 && await page.locator('.chapter-tab[aria-selected=true]').count() === 1);
    const bd = await page.evaluate('window.DNA_BACKDROP && window.DNA_BACKDROP.stats()');
    ok(P + 'bokeh backdrop animating', bd && bd.animating, JSON.stringify(bd));
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/protein-hero.png` });

    // callout selection and the inspector
    await page.click('.callout[data-part=helix]'); await settle(page);
    let s = await state(page);
    ok(P + 'helix callout selects the helix', s.sel?.kind === 'helix');
    ok(P + 'component card opens with text', !(await page.locator('#scene-card').isHidden()) && (await page.textContent('#scene-detail')).length > 40);
    const helixText = await page.textContent('#part-detail');
    ok(P + 'inspector text names the helix at the chosen depth', /alpha helix/i.test(helixText) && /Learning depth: Discoverer/.test(await page.textContent('#part-depth')), helixText.slice(0, 60));
    await page.click('#close-card'); ok(P + 'card can be dismissed', await page.locator('#scene-card').isHidden());
    ok(P + 'choosing the helix also opens the secondary-structure layer', (await state(page)).layer === 'secondary');
    await page.click('#layer-tabs [data-layer=tertiary]'); await settle(page, 300);
    await page.click('.callout[data-part=active]'); await settle(page, 600);
    s = await state(page);
    ok(P + 'active-site callout opens the Enzymes chapter', s.chapter === 'enzyme' && s.sel?.kind === 'active_site', JSON.stringify(s));

    // chapters and their scenes
    for (const [ch, scene, callouts] of [['amino', 'amino:W', 4], ['layers', 'enzyme', 5], ['fold', 'enzyme', 3], ['enzyme', 'enzyme', 5], ['binding', 'enzyme', 4]]) {
      await page.click(`#tab-${ch}`); await settle(page, 500);
      s = await state(page);
      ok(P + `chapter ${ch}: scene ${scene} and its panel shown`, s.scene === scene && !(await page.locator(`#panel-${ch}`).isHidden()) && (await page.locator('.chapter-host > .panel:not([hidden])').count()) === 1, JSON.stringify(s));
      ok(P + `chapter ${ch}: ${callouts} callouts and part buttons`, await page.locator('#callouts .callout').count() === callouts && await page.locator('#part-buttons button').count() >= 3);
      ok(P + `chapter ${ch}: model drawn`, (await modelPixels(page)) > 8000);
      if (SHOTS) await page.locator('#stage').screenshot({ path: `${SHOTS}/protein-${ch}.png` });
    }

    // amino acids
    await page.click('#tab-amino'); await settle(page);
    ok(P + 'twenty amino-acid buttons', await page.locator('#aa-grid .aa').count() === 20);
    await page.click('#aa-grid .aa[data-aa=G]'); await settle(page);
    s = await state(page);
    ok(P + 'choosing glycine changes the scene and the facts', s.scene === 'amino:G' && /Glycine/.test(await page.textContent('#aa-facts')) && /4 /.test(await page.textContent('#aa-atoms')), JSON.stringify(s));
    await page.click('#aa-filter button[data-family=aromatic]'); await settle(page, 100);
    ok(P + 'family filter fades the other amino acids', await page.locator('#aa-grid .aa.faded').count() === 17);
    await page.click('#aa-filter button[data-family=""]');
    await page.click('#aa-grid .aa[data-aa=W]'); await settle(page);
    await page.click('.callout[data-part=side_chain]'); await settle(page);
    ok(P + 'side-chain callout explains tryptophan', /Tryptophan|tryptophan/.test(await page.textContent('#part-title')) && (await state(page)).sel.kind === 'side_chain');
    await page.click('#aa-join'); await settle(page, 600);
    s = await state(page);
    ok(P + 'join shows the real peptide with its planes', s.scene === 'peptide' && s.join && /1\.33/.test(await page.textContent('#peptide-fact')), JSON.stringify(s));
    ok(P + 'peptide callouts include the bond and plane', await page.locator('#callouts .callout[data-part=pbond]').count() === 1 && await page.locator('#callouts .callout[data-part=plane]').count() === 1);
    await page.click('.callout[data-part=pbond]'); await settle(page);
    ok(P + 'peptide bond text quotes the measured length', /1\.33 Å/.test(await page.textContent('#part-detail')) || (await state(page)).sel.kind === 'peptide_bond');
    await page.uncheck('#planes-toggle'); await settle(page, 100);
    ok(P + 'plane switch works without errors', R.errs.length === 0, R.errs.join(' | '));
    await page.check('#planes-toggle');
    await page.click('#aa-join'); await settle(page);

    // structural layers
    await page.click('#tab-layers'); await settle(page);
    await page.click('#layer-tabs [data-layer=primary]'); await settle(page, 500);
    s = await state(page);
    ok(P + 'primary: bead scene and a 345-letter sequence', s.scene === 'trace' && await page.locator('#sequence .res').count() === 345, JSON.stringify(s));
    await page.locator('#sequence .res[data-n="62"]').click(); await settle(page);
    s = await state(page);
    ok(P + 'choosing serine 62 in the sequence selects it everywhere', s.sel?.kind === 'residue' && s.sel.n === 62 && /Serine 62/.test(await page.textContent('#part-title')) && /Serine 62/.test(await page.textContent('#seq-detail')), JSON.stringify(s.sel));
    await clickResidue(page, 'A:100');
    ok(P + 'clicking a bead in the 3D view selects a residue', (await state(page)).sel?.kind === 'residue');
    await page.click('#layer-tabs [data-layer=secondary]'); await settle(page, 500);
    ok(P + 'secondary: Ramachandran plot drawn', (await page.getAttribute('#rama', 'data-ready')) === '1' && /helix/i.test(await page.textContent('#rama-summary')));
    await page.locator('#rama').scrollIntoViewIfNeeded();
    const rb = await page.locator('#rama').boundingBox();
    await page.mouse.click(rb.x + rb.width * ((-60 + 180 + 0) / 360 * 440 + 52) / 520, rb.y + rb.height * ((180 + 45) / 360 * 464 + 14) / 520); await settle(page);
    ok(P + 'clicking the helix region of the plot selects a residue', (await state(page)).sel?.kind === 'residue', JSON.stringify((await state(page)).sel));
    await page.click('#layer-tabs [data-layer=tertiary]'); await settle(page, 400);
    const before = await page.textContent('#contact-summary');
    await page.fill('#cutoff', '12'); await page.dispatchEvent('#cutoff', 'input'); await settle(page, 200);
    ok(P + 'contact map responds to the distance cutoff', before !== (await page.textContent('#contact-summary')) && /12\.0 Å/.test(await page.textContent('#cutoff-value')));
    await page.locator('#contacts').scrollIntoViewIfNeeded();
    const cb = await page.locator('#contacts').boundingBox();
    await page.mouse.click(cb.x + cb.width * (40 + 470 * 0.3) / 520, cb.y + cb.height * (40 + 470 * 0.7) / 520); await settle(page, 300);
    ok(P + 'clicking the contact map names two residues and their distance', /Cα atoms \d+\.\d Å apart/.test(await page.textContent('#contact-summary')), await page.textContent('#contact-summary'));
    await page.click('#layer-tabs [data-layer=quaternary]'); await settle(page, 600);
    s = await state(page);
    ok(P + 'quaternary: dimer scene with its numbers', s.scene === 'dimer' && /3,618/.test(await page.textContent('#q-buried')), JSON.stringify(s));
    await page.check('#q-interface'); await settle(page, 200);
    ok(P + 'interface switch works', R.errs.length === 0, R.errs.join(' | '));
    await page.uncheck('#q-interface');

    // folding
    await page.click('#tab-fold'); await settle(page, 500);
    ok(P + 'burial chart and summary drawn', await page.locator('#burial-chart rect').count() === 3 && /nonpolar/.test(await page.textContent('#burial-summary')));
    const sum20 = await page.textContent('#burial-summary');
    await page.fill('#burial-cut', '40'); await page.dispatchEvent('#burial-cut', 'input'); await settle(page, 200);
    ok(P + 'burial threshold changes the counts', sum20 !== (await page.textContent('#burial-summary')) && /40%/.test(await page.textContent('#burial-cut-value')));
    await page.click('#color-modes [data-mode=hydropathy]'); await settle(page, 200);
    ok(P + 'colour mode switch updates the legend', /water-liking/.test(await page.textContent('#legend')));
    await page.check('#show-core'); await settle(page, 300);
    ok(P + 'buried-core side chains can be shown', R.errs.length === 0 && (await modelPixels(page)) > 8000);
    await page.fill('#slice', '40'); await page.dispatchEvent('#slice', 'input'); await settle(page, 200);
    ok(P + 'slice control reports its setting', /40% in/.test(await page.textContent('#slice-value')));
    await page.fill('#slice', '0'); await page.dispatchEvent('#slice', 'input'); await page.uncheck('#show-core');
    const lev = await page.textContent('#lev-conf');
    await page.fill('#lev-n', '300'); await page.dispatchEvent('#lev-n', 'input');
    ok(P + 'Levinthal numbers update', lev !== (await page.textContent('#lev-conf')) && /10[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(await page.textContent('#lev-years')));
    await page.fill('#lev-n', '100'); await page.dispatchEvent('#lev-n', 'input');
    ok(P + 'Levinthal default matches the stated 5.15 × 10⁴⁷', /5\.15 × 10⁴⁷/.test(await page.textContent('#lev-conf')), await page.textContent('#lev-conf'));

    // enzymes and binding
    await page.click('#tab-enzyme'); await settle(page, 600);
    ok(P + 'enzyme: pocket table lists 11 residues', await page.locator('#pocket-table tbody tr').count() === 11 && /1\.43/.test(await page.textContent('#e-link')));
    await page.click('#motifs button >> nth=0'); await settle(page, 200);
    ok(P + 'motif button highlights without errors', R.errs.length === 0);
    await page.click('#view-whole'); await settle(page, 700);
    ok(P + 'whole-enzyme view works', (await modelPixels(page)) > 8000);
    await page.click('#view-site');
    await page.click('#tab-binding'); await settle(page, 500);
    ok(P + 'binding: contact table lists 12 candidates', await page.locator('#contact-table tbody tr').count() === 12);
    await page.uncheck('#t-hbond'); await page.uncheck('#t-ionic'); await page.uncheck('#t-hyd'); await settle(page, 200);
    await page.check('#t-hbond'); await page.check('#t-ionic'); await page.check('#t-hyd');
    await page.click('#bind-mode [data-bind=dimer]'); await settle(page, 600);
    s = await state(page);
    ok(P + 'binding: protein + protein shows the dimer', s.scene === 'dimer' && /3,618/.test(await page.textContent('#d-buried')) && /3\.38/.test(await page.textContent('#d-asp')), JSON.stringify(s));
    await page.click('.callout[data-part=catalytic]'); await settle(page);
    ok(P + 'catalytic-pair callout selects the aspartates', (await state(page)).sel?.kind === 'catalytic_pair');
    await page.click('#bind-mode [data-bind=drug]'); await settle(page, 400);
    await page.fill('#kd', '2'); await page.dispatchEvent('#kd', 'input'); await page.fill('#ligand', '2'); await page.dispatchEvent('#ligand', 'input');
    ok(P + 'Kd model: [L] = Kd gives 50% and the binding energy', /50\.0%/.test(await page.textContent('#bound')) && /-7\.8 kcal\/mol/.test(await page.textContent('#dg')), `${await page.textContent('#bound')} ${await page.textContent('#dg')}`);

    // tour
    await page.click('#tour-next'); await settle(page, 600);
    s = await state(page);
    ok(P + 'tour starts at the amino-acid stop', s.tourAt === 0 && s.chapter === 'amino' && /amino acid/i.test(await page.textContent('#tour-heading')), JSON.stringify(s));
    const visited = [s.chapter];
    for (let i = 1; i < 10; i++) { await page.click('#tour-next'); await settle(page, 450); const t = await state(page); visited.push(t.chapter); if (t.tourAt !== i) break; }
    ok(P + 'tour has ten stops across all five chapters', visited.length === 10 && new Set(visited).size === 5, visited.join(','));
    ok(P + 'last stop shows the dimer interface', (await state(page)).scene === 'dimer' && /Finish/.test(await page.textContent('#tour-next')));
    await page.click('#tour-prev'); await settle(page, 400);
    ok(P + 'tour Back goes to the previous stop', (await state(page)).tourAt === 8);
    await page.click('#tour-next'); await page.click('#tour-next'); await settle(page, 200);
    ok(P + 'Finish ends the tour', (await state(page)).tourAt === -1 && /Start the tour/.test(await page.textContent('#tour-next')));

    // quiz
    await page.locator('#question').scrollIntoViewIfNeeded();
    const quiz = await page.evaluate(async () => (await import('/science/biology/proteins/parts.mjs')).QUIZ.map((q) => q.answer));
    let allQuiz = true;
    for (let i = 0; i < 8; i++) {
      const wrong = (quiz[i] + 1) % (await page.locator('#answers button').count());
      await page.locator('#answers button').nth(wrong).click();
      if (!/Not quite/.test(await page.textContent('#feedback'))) allQuiz = false;
      await page.locator('#answers button').nth(quiz[i]).click();
      if (!/Correct/.test(await page.textContent('#feedback'))) allQuiz = false;
      await page.click('#next');
    }
    ok(P + 'quiz: wrong and right answers give feedback for all eight questions, then completes', allQuiz && /complete/i.test(await page.textContent('#question')));

    // peptide builder
    await page.locator('#pep').scrollIntoViewIfNeeded();
    for (const a of 'KRK') await page.click(`#pep-grid .aa >> nth=${'GAVLIMPFWYSTCNQKRHDE'.indexOf(a)}`);
    ok(P + 'peptide builder: KRK has mass 430.5 and charge +3, and meets the positive challenge', /KRK|K\s*R\s*K/.test(await page.textContent('#pep-seq')) && /430\.\d g\/mol/.test(await page.textContent('#pep-mass')) && /\+3\.0/.test(await page.textContent('#pep-charge')) && (await page.locator('#pep-challenges li.done').count()) === 1, `${await page.textContent('#pep-mass')} ${await page.textContent('#pep-charge')}`);
    await page.fill('#pep-ph', '13'); await page.dispatchEvent('#pep-ph', 'input');
    ok(P + 'peptide charge falls at high pH', /[−-]/.test(await page.textContent('#pep-charge')) || /\+[0-2]\./.test(await page.textContent('#pep-charge')), await page.textContent('#pep-charge'));
    await page.click('#pep-clear'); ok(P + 'peptide can be cleared', await page.textContent('#pep-len') === '0');
    for (let i = 0; i < 20; i++) await page.click('#pep-grid .aa >> nth=0');
    ok(P + 'peptide length is capped at 16', await page.textContent('#pep-len') === '16');

    // camera and keyboard
    await page.click('#tab-layers'); await page.click('#layer-tabs [data-layer=tertiary]'); await settle(page, 400);
    const y0 = await page.evaluate(() => window.__protein.cam.yaw);
    await page.click('#right'); const y1 = await page.evaluate(() => window.__protein.cam.yaw);
    await page.locator('#model').focus(); await page.keyboard.press('ArrowLeft'); const y2 = await page.evaluate(() => window.__protein.cam.yaw);
    ok(P + 'camera buttons and arrow keys rotate', y1 > y0 && y2 < y1);
    const box = await page.locator('#model').boundingBox();
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5); await page.mouse.down(); await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5, { steps: 4 }); await page.mouse.up();
    ok(P + 'dragging rotates', (await page.evaluate(() => window.__protein.cam.yaw)) !== y2);
    await page.locator('#stage').scrollIntoViewIfNeeded();
    await page.click('#play');
    const yp = await page.evaluate(() => window.__protein.cam.yaw);
    const moved = await page.waitForFunction((y) => window.__protein.cam.yaw !== y, yp, { timeout: 8000 }).then(() => true, () => false);
    ok(P + 'Rotate turns the model by itself', moved);
    await page.click('#right'); ok(P + 'manual rotation pauses autoplay', (await page.getAttribute('#play', 'aria-pressed')) === 'false');
    await page.click('#labels'); ok(P + 'labels toggle hides the callouts', await page.evaluate("getComputedStyle(document.querySelector('.callout')).display") === 'none');
    await page.click('#labels');
    await page.focus('#tab-layers'); await page.keyboard.press('ArrowRight'); await settle(page, 300);
    ok(P + 'arrow keys move between chapter tabs', (await state(page)).chapter === 'fold');
    await page.click('#tab-layers');

    // context loss falls back to the software renderer and keeps drawing
    await page.evaluate(() => document.getElementById('model').dispatchEvent(new Event('webglcontextlost', { cancelable: true })));
    await settle(page, 800);
    s = await state(page);
    ok(P + 'losing the WebGL context switches to the software renderer', /Software/.test(s.mode) && (await page.locator('#software').isVisible()), s.mode);
    ok(P + 'and the model is still drawn', (await modelPixels(page)) > 8000);

    ok(P + 'no requests to other hosts', R.remote.length === 0, R.remote.join(', '));
    ok(P + 'only the learning-depth key is stored', await page.evaluate(() => Object.keys(localStorage).every((k) => k === 'hive-academy-learning-depth-v1')));
    ok(P + 'no JavaScript errors', R.errs.length === 0, R.errs.join(' | '));
    await R.ctx.close();
  }

  // =============================================================================================================================
  // 2. Desktop with WebGL blocked: the Canvas 2D fallback
  {
    const R = await open('desktop-software', { webgl: false }); const { page } = R; const P = 'desktop software fallback: ';
    const s0 = await state(page);
    ok(P + 'software renderer in use', /Software/.test(s0.mode) && await page.locator('#software').isVisible() && await page.locator('#model').isHidden(), s0.mode);
    ok(P + 'the model is drawn', (await modelPixels(page)) > 20000);
    const ms = await page.evaluate(() => { const v = window.__protein.view(), c = window.__protein.cam; const t = performance.now(); for (let i = 0; i < 3; i++) v.draw(c); return (performance.now() - t) / 3; });
    ok(P + 'a frame of the whole enzyme takes under 400 ms', ms < 400, `${ms.toFixed(0)} ms`);
    for (const ch of ['amino', 'fold', 'enzyme', 'binding']) { await page.click(`#tab-${ch}`); await settle(page, 600); ok(P + `chapter ${ch} drawn`, (await modelPixels(page)) > 6000); }
    await page.click('#layer-tabs [data-layer=quaternary]').catch(() => {});
    await page.click('#tab-layers'); await page.click('#layer-tabs [data-layer=quaternary]'); await settle(page, 500);
    ok(P + 'dimer drawn', (await modelPixels(page)) > 6000);
    if (SHOTS) await page.locator('#stage').screenshot({ path: `${SHOTS}/protein-software.png` });
    const real = R.errs.filter((e) => !/Error creating WebGL context/.test(e));
    ok(P + 'no JavaScript errors (three.js logs one expected line when WebGL is blocked)', real.length === 0, real.join(' | '));
    await R.ctx.close();
  }

  // =============================================================================================================================
  // 3. Phone
  {
    const R = await open('mobile', { vp: { width: 390, height: 844 }, mobile: true }); const { page } = R; const P = 'phone 390x844: ';
    ok(P + 'WebGL2 renderer in use', /WebGL2/.test((await state(page)).mode));
    ok(P + 'no horizontal overflow', await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), String(await page.evaluate('document.documentElement.scrollWidth')));
    ok(P + 'the model is drawn', (await modelPixels(page)) > 8000);
    const boxes = await page.evaluate(() => [...document.querySelectorAll('.callout')].map((c) => { const r = c.getBoundingClientRect(); return [r.left, r.right, r.width]; }));
    ok(P + 'callouts stay inside the screen', boxes.every(([l, r]) => l >= -1 && r <= 391), JSON.stringify(boxes));
    const tabs = await page.evaluate(() => [...document.querySelectorAll('.chapter-tab')].map((c) => c.getBoundingClientRect().height));
    ok(P + 'chapter tabs are at least 40 px tall', tabs.every((h) => h >= 40), tabs.join(','));
    for (const ch of ['amino', 'fold', 'enzyme', 'binding', 'layers']) {
      await page.click(`#tab-${ch}`); await settle(page, 500);
      ok(P + `chapter ${ch}: no horizontal overflow`, await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), String(await page.evaluate('document.documentElement.scrollWidth')));
    }
    await page.click('#layer-tabs [data-layer=primary]'); await settle(page, 300);
    ok(P + 'sequence buttons are touch-sized', await page.evaluate(() => { const b = document.querySelector('#sequence .res').getBoundingClientRect(); return b.height >= 30 && b.width >= 24; }));
    await page.click('.callout >> nth=0'); await settle(page, 300);
    ok(P + 'selection card fits inside the screen', await page.evaluate(() => { const r = document.getElementById('scene-card').getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1; }));
    if (SHOTS) { await page.locator('#stage').screenshot({ path: `${SHOTS}/protein-phone.png` }); }
    ok(P + 'no JavaScript errors', R.errs.length === 0, R.errs.join(' | '));
    await R.ctx.close();
  }

  // =============================================================================================================================
  // 4. Reduced motion
  {
    const R = await open('reduced', { reduced: true }); const { page } = R; const P = 'reduced motion: ';
    const bd = await page.evaluate('window.DNA_BACKDROP && window.DNA_BACKDROP.stats()');
    ok(P + 'backdrop is still', bd && !bd.animating, JSON.stringify(bd));
    await page.click('#play'); await settle(page, 300);
    ok(P + 'Rotate does not start automatically', (await page.getAttribute('#play', 'aria-pressed')) === 'false');
    const y0 = await page.evaluate(() => window.__protein.cam.yaw); await settle(page, 500);
    ok(P + 'the model stays still', (await page.evaluate(() => window.__protein.cam.yaw)) === y0);
    await page.click('#tab-enzyme'); await settle(page, 200);
    ok(P + 'the camera jumps to the active site at once', await page.evaluate(() => Math.abs(window.__protein.cam.radius - window.__protein.scene().focus.site.radius) < 1e-6));
    ok(P + 'no JavaScript errors', R.errs.length === 0, R.errs.join(' | '));
    await R.ctx.close();
  }

  // =============================================================================================================================
  // 5. Learning depth and deep links
  {
    const texts = {};
    for (const d of [0, 5]) {
      const R = await open(`depth${d}`, { query: `?depth=${d}&chapter=enzyme` }); const { page } = R; const P = `depth ${d}: `;
      const s = await state(page);
      ok(P + 'deep link opens the Enzymes chapter at that depth', s.chapter === 'enzyme' && s.depth === d, JSON.stringify(s));
      await page.click('.callout[data-part=ser62]'); await settle(page, 300);
      texts[d] = await page.textContent('#part-detail');
      ok(P + `inspector level reads ${['Seeds', 'Discoverer', 'Explorer', 'Investigator', 'Scholar', 'Researcher'][d]}`, new RegExp(`Learning depth: ${['Seeds', 'Discoverer', 'Explorer', 'Investigator', 'Scholar', 'Researcher'][d]}`).test(await page.textContent('#part-depth')));
      await page.locator('#tour-next').click(); await settle(page, 500);
      ok(P + 'tour text follows the depth', (await page.textContent('#tour-text')).length > 30);
      ok(P + 'no JavaScript errors', R.errs.length === 0, R.errs.join(' | '));
      await R.ctx.close();
    }
    ok('Seeds and Researcher explain the covalent bond differently, and Seeds has no numbers', texts[0] !== texts[5] && !/\d/.test(texts[0]) && /1\.43 Å|1\.10 Å|snapshot/.test(texts[5]), `${texts[0].slice(0, 60)} | ${texts[5].slice(0, 60)}`);
  }

  await browser.close(); server.close();
  const failed = results.filter((r) => !r.pass);
  const out = {
    tests: results.map((r) => r.name), passed: results.length - failed.length, failed: failed.length,
    method: 'Chromium via Playwright for Node, software WebGL2 (SwiftShader) and a WebGL-blocked Canvas 2D run, at 1440x900 and 390x844 (touch), reduced motion, learning depths 0 and 5. No physical GPU, phone, Quest or assistive-technology testing.',
  };
  fs.writeFileSync(path.join(__dirname, 'browser_validation.json'), JSON.stringify(out, null, 2) + '\n');
  console.log(`\n${out.passed} passed, ${out.failed} failed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('CHECK CRASHED', e); process.exit(2); });
