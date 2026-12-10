const {chromium}=require(process.env.OCEAN_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
 const page=await browser.newPage({viewport,reducedMotion:'reduce',acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto((process.env.OCEAN_BASE_URL||'http://127.0.0.1:8000')+'/science/oceans/cfd/');
 await page.waitForFunction(()=>window.__wakeStats()?.lines>0);let d=await page.evaluate(()=>window.__wakeStats());assert.equal(d.steps,0);assert.equal(d.nx,viewport.width===390?120:240);
 await page.locator('#step').click();await page.waitForFunction(()=>window.__wakeStats()?.steps===24);
 await page.locator('#inject').click();await page.waitForFunction(()=>window.__wakeStats()?.dyeMax>0);
 await page.locator('[data-field=vorticity]').click();assert.equal(await page.locator('#field-title').textContent(),'Signed vorticity');
 const startup=await page.evaluate(()=>window.__wakeStats());assert(startup.maxMach<.2&&startup.minR>.93&&startup.maxR<1.07,JSON.stringify(startup));
 await page.locator('#run').click();await page.waitForFunction(()=>window.__wakeStats()?.steps>=480);await page.locator('#run').click();
 await page.waitForFunction(()=>!window.__wakeStats().busy);d=await page.evaluate(()=>window.__wakeStats());assert(d.maxMach<.2&&d.minR>.97&&d.maxR<1.03,JSON.stringify(d));assert(!d.running);
 await page.screenshot({path:'ocean-cfd-vorticity-'+viewport.width+'.png',fullPage:true});
 await page.locator('[data-field=speed]').click();await page.locator('#flow').screenshot({path:'ocean-cfd-speed-'+viewport.width+'.png'});
 await page.locator('#filaments').uncheck();assert.equal((await page.evaluate(()=>window.__wakeStats())).lines,0);await page.locator('#filaments').check();
 await page.locator('#shape').selectOption('twin');await page.waitForFunction(()=>window.__wakeStats()?.steps===0&&window.__wakeStats()?.lines>0);
 await page.locator('#step').click();await page.waitForFunction(()=>window.__wakeStats()?.steps===24);
 const download=page.waitForEvent('download');await page.locator('#export').click();assert.match((await download).suggestedFilename(),/hive-cfd-24.json/);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);console.log('CFD browser',viewport.width,'passed',d);await page.close();
 }
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
