const assert=require('node:assert/strict');
const {chromium}=require(process.env.OCEAN_PLAYWRIGHT||'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const base=process.env.RED_SEA_BASE||'http://127.0.0.1:8000';
  for(const viewport of [{width:1280,height:820},{width:390,height:844},{width:820,height:1180}]){
   const page=await browser.newPage({viewport,deviceScaleFactor:1,hasTouch:viewport.width<1000,reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader error|validate_status/i.test(m.text()))errors.push(m.text())});
   await page.goto(base+'/history/red-sea/');
   await page.waitForFunction(()=>document.querySelector('#rs-mode').textContent.includes('3D model'),{},{timeout:30000});
   assert.equal(await page.locator('#rs-canvas').isVisible(),true);
   await page.locator('[data-chapter="3"]').click();
   await page.waitForFunction(()=>parseFloat(document.querySelector('#rs-dry').textContent)>=24);
   assert.equal(await page.locator('#rs-walk').isEnabled(),true);
   await page.locator('#rs-walk').click();
   assert.equal(await page.locator('#rs-forward').isVisible(),true);
   await page.locator('#rs-forward').click();await page.locator('#rs-forward').click();
   await page.locator('[data-light="dawn"]').click();
   await page.locator('#rs-stage').screenshot({path:'red-sea-'+viewport.width+'.png'});
   if(viewport.width===1280&&process.env.RED_SEA_COVER){
     await page.locator('[data-view="aerial"]').click();await page.locator('[data-light="dawn"]').click();await page.locator('#rs-expand').click();
     await page.addStyleTag({content:'.rs-stagebar,.rs-caption{visibility:hidden!important}'});
     await page.locator('#rs-canvas').screenshot({path:process.env.RED_SEA_COVER});
     await page.keyboard.press('Escape');
   }
   await page.locator('#rs-release').click();await page.waitForFunction(()=>parseFloat(document.querySelector('#rs-dry').textContent)<18,{},{timeout:20000});
   assert.equal(await page.locator('#rs-walk').isEnabled(),false);
   await page.locator('#rs-reset').click();
   assert.equal(await page.locator('#rs-dry').textContent(),'0.0 m');
   assert.equal(await page.locator('#rs-reading-ref').textContent(),'Exodus 14:13–14');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'viewport overflow');
   assert.deepEqual(errors,[]);await page.close();console.log('Crossing passed at '+viewport.width+'px');
  }
  const fallback=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await fallback.route('**/crossing-world.mjs',r=>r.abort());
  await fallback.goto(base+'/history/red-sea/');
  await fallback.waitForFunction(()=>document.querySelector('#rs-mode').textContent.includes('live profile'));
  await fallback.locator('[data-chapter="3"]').click();assert.ok(parseFloat(await fallback.locator('#rs-dry').textContent())>=24);
  assert.equal(await fallback.locator('#rs-poster').isVisible(),true);assert.ok(await fallback.locator('#rs-poster').evaluate(img=>img.complete&&img.naturalWidth>0));assert.equal(await fallback.locator('#rs-walk').isEnabled(),false);
  console.log('Blocked-WebGL-module fallback passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
