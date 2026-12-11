const {chromium}=require(process.env.OCEAN_PLAYWRIGHT||'playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){const p=await b.newPage({viewport,reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/shader|GL_INVALID|WebGLProgram/i.test(m.text()))errors.push(m.text())});
 await p.goto((process.env.OCEAN_BASE_URL||'http://127.0.0.1:8000')+'/science/oceans/immersive-ocean.html');await p.waitForFunction(()=>window.__expeditionStats()?.sourceReady&&window.__expeditionStats()?.drawCalls>0,{},{timeout:60000});
 let d=await p.evaluate(()=>window.__expeditionStats());assert.equal(d.depth,0);assert.equal(d.modes,12);assert(d.water&&d.meshVertices>12000);assert(Math.hypot(...d.vector)>0);assert.equal(d.time,0);
 await p.locator('#ocean-view').screenshot({path:'ocean-expedition-surface-'+viewport.width+'.png'});
 await p.locator('#couple').uncheck();d=await p.evaluate(()=>window.__expeditionStats());assert.equal(d.omega,d.sigma);await p.locator('#couple').check();assert.notEqual((await p.evaluate(()=>window.__expeditionStats())).omega,d.sigma);
 await p.locator('#dive').click();d=await p.evaluate(()=>window.__expeditionStats());assert.equal(d.depth,12);assert(d.water&&d.marine&&!d.bed);
 await p.locator('#ocean-view').screenshot({path:'ocean-expedition-underwater-'+viewport.width+'.png'});
 await p.locator('#water-depth').selectOption('30');await p.locator('#depth').evaluate(e=>{e.value='25';e.dispatchEvent(new Event('input',{bubbles:true}))});await p.locator('#lamp').check();d=await p.evaluate(()=>window.__expeditionStats());assert(d.bed&&d.depth===25);
 await p.locator('#ocean-view').focus();for(let i=0;i<7;i++)await p.keyboard.press('ArrowDown');
 await p.locator('#ocean-view').screenshot({path:'ocean-expedition-seabed-'+viewport.width+'.png'});
 await p.locator('#water-depth').selectOption('1000');await p.locator('#depth').evaluate(e=>{e.value='500';e.dispatchEvent(new Event('input',{bubbles:true}))});d=await p.evaluate(()=>window.__expeditionStats());assert(!d.water&&!d.bed&&d.depth===500);
 await p.locator('#surface').click();await p.locator('#station').selectOption('pacific');await p.waitForFunction(()=>window.__expeditionStats()?.station?.title==='Equatorial Pacific'&&window.__expeditionStats().sourceReady,{},{timeout:60000});
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);console.log('Immersive ocean',viewport.width,'passed',d);await p.close()
 }}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
