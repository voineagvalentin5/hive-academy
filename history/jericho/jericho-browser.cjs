const assert=require('node:assert/strict');const {chromium}=require(process.env.OCEAN_PLAYWRIGHT||'playwright');
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const base=process.env.JERICHO_BASE||'http://127.0.0.1:8000';
 for(const vp of (process.env.JERICHO_FALLBACK_ONLY?[]:[{width:1280,height:800},{width:390,height:844},{width:820,height:1180},{width:320,height:700}])){
  const p=await browser.newPage({viewport:vp,deviceScaleFactor:1,hasTouch:vp.width<1000,reducedMotion:'reduce'});const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader error|validate_status/i.test(m.text()))errors.push(m.text())});
  await p.goto(base+'/history/jericho/');await p.waitForFunction(()=>document.querySelector('#jr-mode').textContent.includes('3D model'),{},{timeout:30000});
  assert.equal(await p.locator('#jr-canvas').isVisible(),true);await p.waitForFunction(()=>!document.querySelector('#hive-depth').textContent.includes('Loading six learning depths'));
  if(vp.width===390){
   // Hold camera fixed so a changing counter or a camera orbit cannot pass this check.
   const canvas=p.locator('#jr-canvas');
   await canvas.focus();await p.keyboard.press('ArrowRight');
   const frame=async()=>canvas.evaluate(c=>{const gl=c.getContext('webgl2');return new Promise(resolve=>{requestAnimationFrame(()=>{c.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}));c.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}));const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);resolve(Array.from(pixels))})})});
   const start=await frame();
   await p.locator('#jr-laps').evaluate(el=>{el.value='0.25';el.dispatchEvent(new Event('input'))});
   const later=await frame();
   assert.ok(start.filter((v,i)=>Math.abs(v-later[i])>12).length>25,'Marchers must move in a fixed camera render');
   await p.locator('#jr-watch').click();
   await p.waitForFunction(()=>Number(document.querySelector('#jr-laps').value)>.27);
   await p.locator('#jr-watch').click();
   assert.equal(await p.locator('#jr-watch').innerText(),'Resume march');
   await p.locator('#jr-reset').click();
  }
  if(vp.width===1280&&process.env.JERICHO_COVER){await p.locator('#jr-expand').click();await p.addStyleTag({content:'.jr-stagebar,.jr-caption{visibility:hidden!important}'});await p.locator('#jr-canvas').screenshot({path:process.env.JERICHO_COVER});await p.keyboard.press('Escape');}
  await p.locator('[data-day="7"]').click();assert.equal(await p.locator('#jr-laps').getAttribute('max'),'7');await p.locator('#jr-play').click();assert.equal(await p.locator('#jr-count').getAttribute('aria-label'),'13 of 13 circuits completed');
  await p.locator('[data-view="ground"]').click();assert.equal(await p.locator('#jr-forward').isVisible(),true);await p.locator('#jr-forward').click();await p.locator('#jr-stage').screenshot({path:'jericho-ground-'+vp.width+'.png'});
  await p.locator('[data-view="inspect"]').click();await p.locator('[data-part="brick"]').click();assert.match(await p.locator('#jr-part-text').textContent(),/Mudbrick/);await p.locator('#jr-stage').screenshot({path:'jericho-holo-'+vp.width+'.png'});
  await p.locator('#jr-after').click();assert.match(await p.locator('#jr-status').textContent(),/fallen/);assert.equal(await p.locator('#jr-after').getAttribute('aria-pressed'),'true');
  await p.locator('#jr-reset').click();assert.equal(await p.locator('#jr-count').getAttribute('aria-label'),'0 of 13 circuits completed');assert.equal(await p.locator('#jr-before').getAttribute('aria-pressed'),'true');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'viewport overflow '+vp.width);assert.deepEqual(errors,[]);await p.close();console.log('Jericho passed at '+vp.width+'px');
 }
 if(!process.env.JERICHO_COVER){const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});await p.route('**/jericho-world.mjs*',r=>r.abort());await p.goto(base+'/history/jericho/');await p.waitForFunction(()=>document.querySelector('#jr-mode').textContent.includes('Static illustration'));assert.ok(await p.locator('#jr-poster').evaluate(x=>x.complete&&x.naturalWidth>0));await p.locator('[data-day="7"]').click();await p.locator('#jr-play').click();assert.equal(await p.locator('#jr-count').getAttribute('aria-label'),'13 of 13 circuits completed');console.log('Blocked-renderer fallback passed')}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
