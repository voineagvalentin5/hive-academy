// Photographs the scene of every lesson for its card, without buttons, labels or page around it.
//   node tools/cards/shoot.cjs            all cards
//   node tools/cards/shoot.cjs geology    only cards whose file name contains "geology"
// Needs a static server on the repository root (CARDS_BASE, default http://127.0.0.1:8000) and Playwright with Chromium.
// What to photograph is listed in cards.json:
//   file, page   where the picture goes and the lesson it shows
//   guide        name of the learning guide whose Explorer picture (/learning/img/<guide>/L2.webp, 720 x 450) is the same view
//   scene        the element that fills the picture; it keeps its background, and only its canvas is shown, so buttons and labels disappear
//   show         other parts of the scene to keep, or "all"
//   css, run     extra style, and JavaScript for the page before the picture (the helpers in STEPS below are available as card.…)
//   width        width of the page in pixels (1280 when left out); a smaller number makes everything in the picture larger
//   drag, wheel  [x, y] pixels to turn the view by, and wheel steps to zoom by (negative comes closer); wait and settle in milliseconds; motion true keeps the animation on
const { chromium } = require(process.env.CARDS_PLAYWRIGHT || 'playwright'), fs = require('node:fs'), path = require('node:path');
const BASE = process.env.CARDS_BASE || 'http://127.0.0.1:8000', ROOT = path.join(__dirname, '../..'), OUT = process.env.CARDS_OUT || ROOT, W = 800, H = 500, WORKERS = Number(process.env.CARDS_WORKERS || 4);
const only = process.argv.slice(2), list = JSON.parse(fs.readFileSync(process.env.CARDS_LIST || path.join(__dirname, 'cards.json'), 'utf8')).filter((c) => !only.length || only.some((o) => c.file.includes(o)));
const each = (list, tail) => list.split(',').map((x) => x.trim() + tail).join(',');
const frame = ({ scene, show = 'canvas', css = '' }) => {
  const seen = show === 'all' ? each(scene, ' *') : show.split(',').map((x) => each(scene, ' ' + x.trim()) + ',' + each(scene, ' ' + x.trim() + ' *')).join(',');
  return `html,body{overflow:hidden!important;background:#0b0c10!important}body *{visibility:hidden!important}${scene},${seen}{visibility:visible!important}
${scene}{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;outline:0!important;box-shadow:none!important;aspect-ratio:auto!important;transform:none!important;z-index:2147483000!important}
${show === 'canvas' ? each(scene, ' canvas') + '{outline:0!important;border:0!important;box-shadow:none!important;width:100%!important;height:100%!important;min-height:0!important;max-height:none!important}' : ''}${css}`;
};
const STEPS = `window.card={
  wait:(ms)=>new Promise((r)=>setTimeout(r,ms)),
  click:async(selector,text)=>{const b=[...document.querySelectorAll(selector)].find((e)=>!text||e.textContent.includes(text));if(!b)throw Error('nothing to click: '+selector+' '+(text||''));b.click();await card.wait(300)},
  set:async(selector,value)=>{const e=document.querySelector(selector);e.value=value;for(const n of ['input','change'])e.dispatchEvent(new Event(n,{bubbles:true}));await card.wait(300)},
  tryRound:async(n)=>{document.querySelectorAll('#rounds button')[n-1].click();await card.wait(300);const r=document.querySelector('#coach input[type=radio]');r.click();r.dispatchEvent(new Event('change',{bubbles:true}));await card.click('#coach .btn-lab--gold')},
  solve:async(n)=>{await card.tryRound(n);const task=document.querySelector('.math-task').textContent;for(const c of document.querySelectorAll('.math-control')){const name=c.querySelector('span').textContent.toLowerCase(),goal=Number(task.slice(task.indexOf(name+' to ')+name.length+4).match(/-?[0-9.]+/)[0]),[less,more]=c.querySelectorAll('button'),value=()=>Number(c.querySelector('output').textContent.replace('−','-'));for(let i=0;i<90&&value()!==goal;i++)(value()<goal?more:less).click();if(value()!==goal)throw Error('could not set '+name)}}
};`;
async function shoot(browser, card) {
  const width = card.width || 1280, height = Math.round(width * H / W);
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1600 / width, reducedMotion: card.motion ? 'no-preference' : 'reduce' }), page = await context.newPage(), errors = []; await page.addInitScript(STEPS);
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(BASE + card.page, { timeout: 30000 }); await page.waitForTimeout(card.wait || 3500);
    await page.addStyleTag({ content: frame(card) }); await page.evaluate((scene) => { for (let e = document.querySelector(scene).parentElement; e; e = e.parentElement) for (const [k, v] of [['transform', 'none'], ['filter', 'none'], ['backdrop-filter', 'none'], ['perspective', 'none'], ['contain', 'none'], ['will-change', 'auto'], ['clip-path', 'none'], ['overflow', 'visible']]) e.style.setProperty(k, v, 'important'); dispatchEvent(new Event('resize')); scrollTo(0, 0); }, card.scene);
    if (card.run) await page.evaluate('(async()=>{' + card.run + '})()');
    if (card.drag) { await page.waitForTimeout(400); await page.mouse.move(width / 2, height / 2); await page.mouse.down(); await page.mouse.move(width / 2 + card.drag[0], height / 2 + card.drag[1], { steps: 12 }); await page.mouse.up(); for (let i = 0; i < Math.abs(card.wheel || 0); i++) { await page.mouse.wheel(0, Math.sign(card.wheel) * 120); await page.waitForTimeout(60); } await page.mouse.move(2, 2); }
    await page.waitForTimeout(card.settle || 1800);
    const png = (await page.screenshot()).toString('base64');
    const scaled = (W, H) => page.evaluate(async ({ png, W, H }) => { const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, W, H); return c.toDataURL('image/webp', .86).split(',')[1]; }, { png, W, H });
    const save = (name, webp) => { const file = path.join(OUT, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(webp, 'base64')); return webp; };
    const webp = save(card.file, await scaled(W, H)); if (card.guide) save(`learning/img/${card.guide}/L2.webp`, await scaled(720, 450));
    console.log(card.file, Math.round(webp.length * .75 / 1024) + ' KB', errors.length ? 'PAGE ERRORS ' + errors.join(' | ') : '');
  } catch (e) { console.log(card.file, 'FAILED', e.message.split('\n')[0]); process.exitCode = 1; }
  await context.close();
}
(async () => { const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), queue = [...list]; await Promise.all(Array.from({ length: Math.min(WORKERS, queue.length) }, async () => { while (queue.length) await shoot(browser, queue.shift()); })); await browser.close(); })();
