const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const groups={
 life:['biology/index.html','biology/genetics/index.html','biology/genetics/dna/index.html','biology/proteins/index.html','biology/metabolism/index.html','biology/development/index.html'],
 earth:['atmosphere/index.html','atmosphere/sky-lab.html','atmosphere/cloud-lab.html','atmosphere/wind-lab.html','atmosphere/circulation-lab.html','atmosphere/nonlinear-lab.html','atmosphere/rossby-lab.html','geology/index.html','aqueduct/index.html'],
 ocean:['oceans/index.html','oceans/depth-observatory.html','oceans/immersive-ocean.html','oceans/cfd/index.html','oceans/light-penetration.html','oceans/wave-feedback.html','oceans/digital-ocean.html'],
 matter:['index.html','matter/index.html','matter/periodic/index.html','matter/atomic/Quantum_Atomic_Explorer.html','matter/molecular/Molecular_Atlas.html','matter/materials/index.html','matter/thermodynamics/index.html','matter/mechanics/index.html','matter/electromagnetism/index.html','matter/optics/index.html','matter/optics/prism.html','matter/nuclear/Nuclear_Atlas.html','matter/particle/Particle_Atlas.html','matter/quantum-fields/index.html','matter/research/HL3_Explorer.html']
};
async function run(){
 const group=process.argv[2];assert.ok(groups[group],'Unknown group');
 const out=path.resolve('visual-audit',group);fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const results=[];
 try{
  for(const size of [{name:'desktop',width:1440,height:1000},{name:'mobile',width:390,height:844}]){
   const context=await browser.newContext({viewport:{width:size.width,height:size.height},deviceScaleFactor:1,reducedMotion:'reduce',isMobile:size.name==='mobile',hasTouch:size.name==='mobile'});
   for(const file of groups[group]){
    const page=await context.newPage(),errors=[],failures=[];page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>failures.push({url:r.url(),reason:r.failure()?.errorText}));
    const result={file,viewport:size.name,errors,failures};results.push(result);
    try{
     const local=fs.readFileSync(path.join('science',file),'utf8');
     assert.equal((local.match(/data-hive-lab="/g)||[]).length,1,'Page opt-in count');
     assert.equal((local.match(/href="\/science\/lab-standard\.css\?v=1"/g)||[]).length,1,'Stylesheet link count');
     const url='http://127.0.0.1:8765/science/'+file;
     const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});assert.ok(response?.ok(),'Page HTTP failure');
     await page.waitForFunction(()=>getComputedStyle(document.body).getPropertyValue('--lab-radius').trim()==='16px',null,{timeout:15000});
     await page.evaluate(()=>document.fonts.ready);
     // Give asynchronous scene initialization an opportunity; capture readiness separately.
     await page.waitForTimeout(1800);
     result.metrics=await page.evaluate(()=>({title:document.title,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,bodyOptIn:document.body.dataset.hiveLab,canvasCount:document.querySelectorAll('canvas').length,visibleCanvasCount:[...document.querySelectorAll('canvas')].filter(c=>c.getBoundingClientRect().width>0&&c.getBoundingClientRect().height>0).length,panelCount:document.querySelectorAll('.panel,.life-panel,.obs-panel,.graphpanel,.workspace').length}));
     result.overflow=result.metrics.scrollWidth>size.width+2;
     await page.screenshot({path:path.join(out,file.replace(/[^a-zA-Z0-9]+/g,'-')+'-'+size.name+'.png'),timeout:30000,animations:'disabled'});
     result.stylesheetPassed=true;
    }catch(e){result.stylesheetPassed=false;result.error=String(e)}
    finally{await page.close()}
   }
   await context.close();
  }
 }finally{await browser.close();fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(results,null,2))}
 const failed=results.filter(x=>!x.stylesheetPassed),overflow=results.filter(x=>x.overflow),errors=results.filter(x=>x.errors.length);
 console.log(JSON.stringify({group,captures:results.length,failed:failed.map(x=>[x.file,x.viewport,x.error]),overflow:overflow.map(x=>[x.file,x.viewport]),runtimeErrors:errors.map(x=>[x.file,x.viewport,x.errors])},null,2));
 assert.equal(failed.length,0,'One or more presentation smoke checks failed');
}
run().catch(e=>{console.error(e);process.exitCode=1});
