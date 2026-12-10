const {chromium}=require(process.env.OCEAN_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true,args:['--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-features=Vulkan','--disable-vulkan-surface']});
try{const page=await browser.newPage();await page.goto((process.env.OCEAN_BASE_URL||'http://127.0.0.1:8001')+'/science/oceans/digital-ocean.html');
const results=await page.evaluate(async()=>{const {regionalGrid}=await import('./coupled-region.mjs'),{momentumModel}=await import('./momentum-model.mjs'),{createMomentumGPU}=await import('./momentum-gpu.mjs');const rows=[];
for(const [nx,ny] of [[24,16],[64,48],[96,64]]){const g=regionalGrid({nx,ny}),opts={initial:'pulse',windEast:.06,windNorth:.02},cpu=momentumModel(g,opts),gpu=await createMomentumGPU(g,opts);try{const dt=Math.min(60,gpu.op.dt),count=40,t=performance.now(),b=await gpu.stepBatch(dt,count),gpuMs=performance.now()-t,t0=performance.now();for(let i=0;i<count;i++)cpu.step(dt);const cpuMs=performance.now()-t0,a=cpu.diagnostics(),max=(x,y)=>Math.max(...x.map((v,i)=>Math.abs(v-y[i])));rows.push({nx,ny,n:gpu.op.n,etaError:max(a.eta,b.eta),velocityError:max(a.u,b.u),gpuMs,cpuMs})}finally{gpu.dispose()}}return rows});
for(const r of results){assert(r.etaError<2e-5,JSON.stringify(r));assert(r.velocityError<2e-6,JSON.stringify(r))}console.log('Actual V23 GPU parity:',JSON.stringify(results));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
