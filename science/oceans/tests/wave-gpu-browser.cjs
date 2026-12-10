// Required software WebGPU test. Do not silently pass an unavailable adapter.
const {chromium}=require(process.env.OCEAN_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-features=Vulkan','--disable-vulkan-surface']});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 await page.goto((process.env.OCEAN_BASE_URL||'http://127.0.0.1:8000')+'/science/oceans/?wavegpu=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__oceanWaveStats&&!window.__oceanWaveStats().requested,{},{timeout:45000});
 const state=await page.evaluate(()=>({stats:window.__oceanWaveStats(),status:document.querySelector('#wave-status').textContent}));
 console.log('WebGPU runtime:',state);
 assert.equal(state.stats.backend,'gpu',state.status);
 assert(state.stats.parity.max<2e-4);
 const result=await page.evaluate(async()=>{
 const {waveSpectrum}=await import('/science/oceans/wave-spectrum.mjs'),{createWaveGPU,compareWave}=await import('/science/oceans/wave-gpu.mjs');
 let worst=0,cases=0;
 for(const n of [32,64,128]){
 const gpu=await createWaveGPU(n);
 try{for(const wind of [0,10,20]){const m=waveSpectrum(n,100,wind,.4);gpu.setSeed(m.packedSeed());for(const t of [0,12,120]){const a=m.frame(t,1.5),b=await gpu.frame(t,1.5),c=compareWave(a,b);if(!Number.isFinite(c.max)||b.maxImag>2e-4)throw Error('GPU invalid field');worst=Math.max(worst,c.max);cases++}}}finally{gpu.dispose()}
 }return {worst,cases};
 });
 assert.equal(result.cases,27);assert(result.worst<2e-4);console.log('Actual GPU dispatch parity:',result);
 await page.locator('#wave-gpu-toggle').click();assert.equal((await page.evaluate(()=>window.__oceanWaveStats())).backend,'cpu');
 await page.locator('#wave-gpu-toggle').click();assert.equal((await page.evaluate(()=>window.__oceanWaveStats())).backend,'gpu');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
