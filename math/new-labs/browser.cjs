// Run from a checkout served by a static local server. See math/new-labs/README.md.
const assert=require('node:assert/strict');
const {chromium,webkit}=require(process.env.MATH_PLAYWRIGHT||'playwright');
const {labs}=require('./engine.js');
const base='http://127.0.0.1:8000';
async function exercise(type,width){
 const browser=await type.launch();
 try{
 const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<600,reducedMotion:'reduce'});
 const page=await context.newPage();
 const errors=[],foreign=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base+'/'))foreign.push(r.url());});
 page.setDefaultTimeout(9000);
 const btn=name=>page.getByRole('button',{name,exact:true});
 const fit=async()=>{
   const overflow=await page.evaluate(()=>{
     if(document.documentElement.scrollWidth<=innerWidth+1)return null;
     return [...document.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>[e.tagName,e.id,e.className,e.getBoundingClientRect().right]).slice(0,15);
   });
   assert.equal(overflow,null,page.url()+' overflow at '+width+' '+JSON.stringify(overflow));
 };
 const activate=async el=>width<600?el.tap():el.press('Enter');
 const thumbnails=async selector=>page.locator(selector).evaluateAll(async cards=>Promise.all(cards.map(async card=>{
   const img=card.querySelector('img');
   img.loading='eager';await img.decode();
   if(!img.naturalWidth||!img.clientWidth)throw Error('Missing image for '+card.pathname);
   return [card.pathname,img.getAttribute('src')];
 })));
 await page.goto(base+'/explore/');
 const exploreCards=await thumbnails('#math .lab-card');
 await page.goto(base+'/math/');
 const mathCards=await thumbnails('.lab-card');
 assert.deepEqual(exploreCards.filter(([route])=>route.startsWith('/math/')),mathCards);
 assert.equal(exploreCards.length,13);
 assert.deepEqual(exploreCards[12],['/music/honeycomb/','/assets/cards/note-comb.webp']);
 assert.equal(new Set(mathCards.map(pair=>pair[1])).size,12);

 assert.equal(await page.locator('.lab-card').count(),12);
 await fit();
 if(type===chromium)await page.evaluate(async()=>{await navigator.serviceWorker.ready});
 await page.goto(base+'/math/algebra/');
 await fit();
 const section=await thumbnails('.lab-card');
 assert.deepEqual(section,mathCards.filter(([route])=>['/math/expressions/','/math/balance/','/math/graphs/','/math/linear/','/math/growth/'].includes(route)));
 for(const [id,lab] of Object.entries(labs)){
  await page.goto(base+'/math/'+id+'/');
  await page.locator('#hd-toggle').waitFor();
  await page.locator('.hp-bar').waitFor();
  await fit();
  await activate(page.locator('#hd-toggle'));await fit();
  await page.locator('.hd-guide').waitFor();
  for(let i=0;i<6;i++){
   await activate(page.locator('.hd-levels-full [data-hd-level="'+i+'"]'));
   await page.locator('.hd-guide[data-depth="'+i+'"]').waitFor();await fit();
  }
  await activate(page.locator('#hd-toggle'));await fit();
  for(const [i,r] of lab.rounds.entries()){
   console.log(type.name(),width,id,r.id);
   assert.equal(await page.locator('.choices legend').textContent(),r.question);
   const select=async key=>{
    const el=page.locator('.choices input[value="'+key+'"]');
    if(width<600)await el.tap();else await el.press('Space');
   };
   await select((r.correct+1)%3);await activate(btn('Try the model'));
   await activate(btn('Check model'));
   assert.equal(await btn('Say why').getAttribute('aria-disabled'),'true');
   for(const c of r.controls){
    for(let j=0;j<Math.abs(c.target-c.start)/c.step;j++)await activate(btn((c.target>c.start?'More ':'Less ')+c.label));
   }
   if(r.mode==='sample')await activate(btn('Repeat random sample'));
   await activate(btn('Check model'));await fit();
   assert.equal(await btn('Say why').getAttribute('aria-disabled'),'false');
   const summary=await page.locator('.math-summary').textContent();
   assert.ok(await page.locator('canvas').evaluate(canvas=>canvas.toDataURL().length>5000));
   await activate(btn('Say why'));assert.equal(await page.locator('.math-summary').textContent(),summary);
   await select('slip1');await activate(btn('Check my answer'));await page.locator('.fb--try').waitFor();
   await select('why');await activate(btn('Check my answer'));await fit();
   assert.equal(await page.locator('.rounds .is-done').count(),i+1);
   if(i<2)await activate(btn('Next round →'));
  }
 }
 await page.goto(base+'/math/');assert.equal(await page.locator('.lab-card .progress:not([hidden])').count(),8);
 if(type===chromium){
   await context.setOffline(true);
   for(const id of Object.keys(labs)){
    await page.goto(base+'/math/'+id+'/?depth=3');
    await page.locator('#hd-toggle').waitFor();
    await activate(page.locator('#hd-toggle'));await page.locator('.hd-guide[data-depth="3"]').waitFor();
    await page.locator('.math-summary').waitFor();assert.equal(await page.locator('.rounds .is-done').count(),3);
    await activate(page.locator('#reset'));assert.equal(await page.locator('.rounds .is-done').count(),0);
   }
 }
 assert.deepEqual(errors,[]);assert.deepEqual(foreign,[]);
 console.log('Passed',type.name(),width);
 }finally{await browser.close();}
}
(async()=>{await exercise(chromium,320);await exercise(chromium,1366);await exercise(webkit,390);})().catch(e=>{console.error(e);process.exitCode=1});
