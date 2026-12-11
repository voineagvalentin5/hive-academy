import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createWake} from './wake-model.mjs';
const a=createWake({nx:96,ny:48,re:40,shape:'none',periodic:true,initial:'shear'}),d0=a.diagnostics();
for(let i=0;i<10;i++)a.step(20);const d=a.diagnostics(),exact=Math.exp(-a.nu*(2*Math.PI/48)**2*200),error=Math.abs(Math.sqrt(d.energy/d0.energy)-exact);
assert(Math.abs(d.massDrift)<1e-12);assert(error<.003);assert(d.maxMach<.1);
const b=createWake({nx:120,ny:60,re:80});for(let i=0;i<20;i++)b.step(25);const w=b.diagnostics();
assert(w.maxMach<.2);assert(w.minR>.97&&w.maxR<1.03);assert(w.vortMax>.005);assert(w.divRms<.001);assert(w.u.every((x,i)=>!w.mask[i]||x===0));b.inject(20,30);b.scalar(12);assert(b.diagnostics().dye.some(x=>x>0));assert(b.diagnostics().dye.every(x=>x>=0&&x<=1));
console.log('Independent CFD: shear decay error',error,'mass residual',d.massDrift,'wake Mach',w.maxMach,'divergence',w.divRms);
if(process.argv[2]){
 const ref=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));assert.equal(ref.upstream,'9e4fa16d5faa7b711ed546be19afad5806562430');
 for(const c of ref.cases){const m=createWake(c);for(let left=c.steps;left>0;){const n=Math.min(left,25);m.step(n);left-=n}const v=m.diagnostics();const errors={};
 for(const field of ['u','v','rho']){errors[field]=Math.max(...v[field].map((x,i)=>Math.abs(x-c[field][i])));assert(errors[field]<2e-6,JSON.stringify(errors))}
 console.log('AeroJAX actual numerical parity',c.shape,c.steps,JSON.stringify(errors))}
}
