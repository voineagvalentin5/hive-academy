// Run with the repository served at OCEAN_BASE_URL and Playwright installed.
const { chromium }=require(process.env.OCEAN_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
 const page=await browser.newPage({viewport,reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto((process.env.OCEAN_BASE_URL||'http://127.0.0.1:8000')+'/science/oceans/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof window.__oceanStats==='function',{},{timeout:30000});
 await page.waitForFunction(()=>window.__oceanStats().calls>0);
 const initial=await page.evaluate(()=>window.__oceanStats());
 assert.equal(initial.bands,25);assert(initial.tracers>0);
 await page.locator('[data-current="gulf"].chip').click();
 assert.equal((await page.evaluate(()=>window.__oceanStats())).current,'gulf');
 await page.locator('#atlas-isolate').click();
 assert((await page.evaluate(()=>window.__oceanStats())).tracers<initial.tracers);
 await page.locator('[data-ocean-layer="all"]').click();
 await page.locator('#atlas-cutaway').click();
 assert.equal(await page.locator('#atlas-cutaway').getAttribute('aria-pressed'),'true');
 await page.locator('#atlas-tracers').click();
 assert.equal((await page.evaluate(()=>window.__oceanStats())).tracers,0);
 await page.locator('[data-water-depth="4000"]').click();
 assert.match(await page.locator('#water-pressure').textContent(),/40\./);
 await page.locator('[data-eddy-preset="vortex"]').click();
 await page.locator('#eddy-step').click();
 assert.match(await page.locator('#eddy-clock').textContent(),/0\.3/);
 await page.locator('#relief-file').setInputFiles({name:'test-fixture.csv',mimeType:'text/csv',buffer:Buffer.from('latitude,longitude,z\ndegrees_north,degrees_east,m\n-2,0,-4000\n-2,358,-3000\n0,0,150\n0,358,-500')});
 await page.waitForFunction(()=>document.querySelector('#relief-status').textContent.includes('4 valid samples'));
 assert.equal(await page.locator('#relief-canvas').isVisible(),true);
 await page.waitForFunction(()=>window.__oceanStats().data.terrainLoaded);
 assert.equal((await page.evaluate(()=>window.__oceanStats())).terrainMode,true);
 await page.locator('#atlas-terrain').click();
 assert.equal((await page.evaluate(()=>window.__oceanStats())).terrainMode,false);
 const velocityFixture=['time,depth,latitude,longitude,u,v','UTC,m,degrees_north,degrees_east,meter/sec,meter/sec',...[-60,-30,0,30,60].flatMap(lat=>[0,60,120,180,240,300].map(lon=>`2014-09-26T00:00:00Z,15,${lat},${lon},0.5,0.2`))].join('\n');
 await page.locator('#velocity-file').setInputFiles({name:'synthetic-test-velocity.csv',mimeType:'text/csv',buffer:Buffer.from(velocityFixture)});
 await page.waitForFunction(()=>window.__oceanStats().dataMode==='velocity');
 assert((await page.evaluate(()=>window.__oceanStats())).data.active>0);
 assert.match(await page.locator('#velocity-status').textContent(),/User-imported data/);
 assert.equal(await page.locator('#data-legend').isVisible(),true);
 await page.locator('#schematic-mode').click();
 assert.equal((await page.evaluate(()=>window.__oceanStats())).dataMode,'schematic');
 await page.locator('#basin-run').click();
 await page.waitForFunction(()=>Number(document.querySelector('#basin-iterations').textContent)>0);
 await page.locator('#basin-reset').click();
 assert.equal(await page.locator('#basin-iterations').textContent(),'0');
 await page.waitForFunction(()=>document.querySelector('#wave-grid').textContent.includes('×'));
 await page.locator('#wave-play').click();
 await page.waitForFunction(()=>parseFloat(document.querySelector('#wave-time').textContent)>0);
 await page.locator('#wave-play').click();
 assert.deepEqual(errors,[]);
 await page.screenshot({path:'ocean-'+viewport.width+'.png',fullPage:true});
 await page.close();
 console.log('PASS',viewport.width,viewport.height,initial);
 }
 const fallback=await browser.newPage();
 await fallback.goto((process.env.OCEAN_BASE_URL||'http://127.0.0.1:8000')+'/science/oceans/?nowebgl=1');
 await fallback.waitForFunction(()=>document.body.classList.contains('no-webgl'));
 assert.equal(await fallback.locator('#fallback').getAttribute('open'),'');
 await fallback.close();
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
