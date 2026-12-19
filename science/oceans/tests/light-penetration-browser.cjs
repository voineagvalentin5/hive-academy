const {chromium}=require(process.env.OCEAN_PLAYWRIGHT||'playwright'),assert=require('node:assert/strict'),path=require('node:path');
// Optical Volume ("Light beneath the surface") browser regression.
// Run with a static server on :8000 (or set OCEAN_BASE) from the repo root; screenshots go to OCEAN_SHOTS (default: cwd).
const BASE=process.env.OCEAN_BASE||'http://127.0.0.1:8000',URL=BASE+'/science/oceans/light-penetration.html',OUT=process.env.OCEAN_SHOTS||'.';
const shot=n=>path.join(OUT,'light-penetration-'+n+'.png');
const launch=()=>chromium.launch({headless:true,executablePath:process.env.OCEAN_CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl']});
const watch=(p,allow=[])=>{const w={errors:[],external:[],requests:[]};p.on('pageerror',e=>w.errors.push('pageerror: '+e.message));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){const t=m.text();if(!allow.some(a=>a.test(t)))w.errors.push('console.'+m.type()+': '+t)}});p.on('request',r=>{const u=r.url();w.requests.push(u);if(/^https?:/i.test(u)&&!u.startsWith(BASE))w.external.push(u)});return w};
const mode=p=>p.evaluate(()=>window.__opticalVolume.mode());
const still=p=>p.evaluate(()=>{const i=document.querySelector('.vp-still'),c=getComputedStyle(i);return{opacity:+c.opacity,visibility:c.visibility,loaded:i.querySelector('img').complete&&i.querySelector('img').naturalWidth>0,src:i.querySelector('img').currentSrc}});
const noOverflow=p=>p.evaluate(()=>{const bad=[];document.querySelectorAll('body *').forEach(e=>{const s=getComputedStyle(e);if((s.overflowY==='auto'||s.overflowY==='scroll')&&e.scrollHeight>e.clientHeight+1)bad.push(e.tagName+'#'+e.id)});return{h:document.documentElement.scrollWidth-innerWidth,bad}});
const readout=p=>p.evaluate(()=>({depth:document.getElementById('depth-value').textContent.trim(),red:document.getElementById('red-val').textContent.trim(),green:document.getElementById('green-val').textContent.trim(),blue:document.getElementById('blue-val').textContent.trim(),bars:['red','green','blue'].map(c=>document.getElementById(c+'-bar').style.width),badge:document.getElementById('clarity-badge').textContent.trim()}));
(async()=>{const b=await launch();try{
 for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const w0=viewport.width;
  // ---- 1. normal run: loading state shows the still, then live 3D, controls drive DOM and uniforms
  {const p=await b.newPage({viewport,reducedMotion:'reduce'}),w=watch(p);
   await p.route('**/vendor/three-0.128.0/three.min.js',async r=>{await new Promise(x=>setTimeout(x,1200));r.continue()});
   await p.goto(URL,{waitUntil:'commit'});await p.waitForSelector('#viewport-container');
   const early=await p.evaluate(()=>document.getElementById('viewport-container').dataset.mode);assert.equal(early,'loading','still must show while three.js loads');
   await p.waitForFunction(()=>window.__opticalVolume&&window.__opticalVolume.mode()!=='loading'||0,null,{timeout:30000}).catch(()=>{});
   await p.waitForFunction(()=>document.getElementById('viewport-container').dataset.mode==='live',null,{timeout:60000});
   await p.waitForTimeout(900);const s0=await still(p);assert.equal(s0.visibility,'hidden');assert.equal(s0.opacity,0);
   assert.match(s0.src,/optical-volume-still-(wide|tall)\.webp$/);assert.equal(/tall/.test(s0.src),w0<=760);
   let r=await readout(p);assert.deepEqual([r.depth,r.red,r.green,r.blue,r.badge],['60 m','3.69e-8%','0.238%','1.44%','COASTAL OPTICS']);
   await p.screenshot({path:shot('live-initial-'+w0),fullPage:true});
   // depth slider 0..120
   const sl=p.locator('#depth-slider');assert.equal(await sl.getAttribute('min'),'0');assert.equal(await sl.getAttribute('max'),'120');
   await sl.evaluate(e=>{e.value='0';e.dispatchEvent(new Event('input',{bubbles:true}))});r=await readout(p);assert.deepEqual([r.depth,r.red,r.green,r.blue],['0 m','100%','100%','100%']);
   await sl.evaluate(e=>{e.value='120';e.dispatchEvent(new Event('input',{bubbles:true}))});r=await readout(p);assert.equal(r.depth,'120 m');assert(parseFloat(r.red)<parseFloat(r.blue)||/e-/.test(r.red));
   await sl.evaluate(e=>{e.value='30';e.dispatchEvent(new Event('input',{bubbles:true}))});
   await p.waitForFunction(()=>Math.abs(window.__opticalVolume.three().sliceDepth-30)<0.2,null,{timeout:15000});
   const d30=await p.evaluate(()=>window.__opticalVolume.three());assert(Math.abs(d30.sliceDepth-30)<0.2);assert(Math.abs(d30.sliceY-(2.6-30/120*5.2))<0.02);
   // clarity presets move the optical coefficients used by the shaders
   const K={open:[0.28,0.048,0.019],coastal:[0.362,0.1007,0.0707],turbid:[0.52,0.185,0.24]},tr={};
   for(const key of ['open','turbid','coastal']){await p.locator('#clarity-select').selectOption(key);await p.waitForFunction(([k])=>{const u=window.__opticalVolume.three().uK;return u.every((v,i)=>Math.abs(v-k[i])<0.003)},[K[key]],{timeout:15000});
    r=await readout(p);tr[key]=r;const z=30;const exp=K[key].map(k=>Math.exp(-k*z)*100);assert(Math.abs(parseFloat(r.blue)-exp[2])/exp[2]<0.01,key+' blue '+r.blue+' vs '+exp[2]);assert(Math.abs(parseFloat(r.green)-exp[1])/exp[1]<0.01);}
   assert.notEqual(tr.open.blue,tr.turbid.blue);assert.equal(tr.turbid.badge,'TURBID / ESTUARINE OPTICS');assert.equal(tr.open.badge,'OPEN OCEAN OPTICS');
   // orbit, zoom, keyboard, reset
   const box=await p.locator('#viewport-container').boundingBox();const o0=await p.evaluate(()=>window.__opticalVolume.three());
   await p.mouse.move(box.x+box.width*.5,box.y+box.height*.5);await p.mouse.down();await p.mouse.move(box.x+box.width*.65,box.y+box.height*.6,{steps:5});await p.mouse.up();
   await p.mouse.wheel(0,300);await p.waitForTimeout(150);const o1=await p.evaluate(()=>window.__opticalVolume.three());assert.notEqual(o1.theta,o0.theta);assert.notEqual(o1.radius,o0.radius);
   await p.locator('#viewport-container').focus();await p.keyboard.press('ArrowLeft');const o2=await p.evaluate(()=>window.__opticalVolume.three());assert.notEqual(o2.theta,o1.theta);
   await p.locator('#reset-view-btn').click();const o3=await p.evaluate(()=>window.__opticalVolume.three());assert.equal(o3.theta,-0.52);assert.equal(o3.phi,1.18);assert.equal(o3.radius,o3.defaultRadius);assert(o3.defaultRadius>=16);
   const ov=await noOverflow(p);assert(ov.h<=1,'horizontal overflow '+ov.h);assert.deepEqual(ov.bad,[]);
   await p.screenshot({path:shot('live-'+w0),fullPage:true});
   assert.deepEqual(w.errors,[],'errors');assert.deepEqual(w.external,[],'external requests');
   assert(w.requests.some(u=>u.endsWith('/vendor/three-0.128.0/three.min.js')));assert(w.requests.some(u=>/light-penetration\.css$/.test(u)));
   console.log('live',w0,'passed; requests',w.requests.length);await p.close()}
  // ---- 2. WebGL unavailable: still stays, controls still work, no errors
  {const p=await b.newPage({viewport,reducedMotion:'reduce'}),w=watch(p);
   await p.addInitScript(()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(/webgl/i.test(t))return null;return g.call(this,t,...a)}});
   await p.goto(URL);await p.waitForFunction(()=>document.getElementById('viewport-container').dataset.mode==='fallback');await p.waitForTimeout(800);
   const s=await still(p);assert.equal(s.opacity,1);assert.equal(s.visibility,'visible');assert(s.loaded);assert.equal(await p.locator('#viewport-container canvas').count(),0);
   assert(await p.locator('#viewport-note').isVisible());
   await p.locator('#depth-slider').evaluate(e=>{e.value='90';e.dispatchEvent(new Event('input',{bubbles:true}))});await p.locator('#clarity-select').selectOption('open');
   const r=await readout(p);assert.equal(r.depth,'90 m');assert.equal(r.badge,'OPEN OCEAN OPTICS');assert.equal(r.blue,(Math.exp(-0.019*90)*100).toFixed(1)+'%');
   const ov=await noOverflow(p);assert(ov.h<=1);assert.deepEqual(ov.bad,[]);await p.screenshot({path:shot('fallback-still-'+w0),fullPage:true});
   assert.deepEqual(w.errors,[]);assert.deepEqual(w.external,[]);console.log('no-webgl',w0,'passed');await p.close()}
 }
 // ---- 3. three.js script cannot load: still stays
 {const p=await b.newPage({viewport:{width:1280,height:800}}),w=watch(p,[/Failed to load resource/i]);await p.route('**/three.min.js',r=>r.abort());await p.goto(URL);
  await p.waitForFunction(()=>document.getElementById('viewport-container').dataset.mode==='fallback');const s=await still(p);assert.equal(s.opacity,1);
  await p.locator('#depth-slider').evaluate(e=>{e.value='45';e.dispatchEvent(new Event('input',{bubbles:true}))});assert.equal((await readout(p)).depth,'45 m');
  assert(!w.errors.some(e=>e.startsWith('pageerror')),w.errors.join('|'));console.log('three-missing passed');await p.close()}
 // ---- 4. WebGL context lost after live: back to still, then restored
 {const p=await b.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'}),w=watch(p);await p.goto(URL);await p.waitForFunction(()=>document.getElementById('viewport-container').dataset.mode==='live',null,{timeout:60000});
  await p.evaluate(()=>{const c=document.querySelector('#viewport-container canvas'),g=c.getContext('webgl2')||c.getContext('webgl');window.__ext=g.getExtension('WEBGL_lose_context');window.__ext.loseContext()});
  await p.waitForFunction(()=>document.getElementById('viewport-container').dataset.mode==='fallback',null,{timeout:10000});await p.waitForTimeout(800);const s=await still(p);assert.equal(s.opacity,1);assert.equal(s.visibility,'visible');await p.screenshot({path:shot('context-lost-1280')});
  await p.evaluate(()=>window.__ext.restoreContext());await p.waitForFunction(()=>document.getElementById('viewport-container').dataset.mode==='live',null,{timeout:30000});
  assert.deepEqual(w.errors.filter(e=>!/CONTEXT_LOST|context lost/i.test(e)),[]);console.log('context-lost passed');await p.close()}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
