// Reproduce the frozen, reduced-domain Claude archive comparisons without editing model files.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {regionalGrid} from '../coupled-region.mjs';
import {makeGrid} from '../velocity-grid.mjs';
import {parseRelief} from '../relief-data.mjs';
import {parseInitial,prepareInitial} from '../initial-data.mjs';
import {parseForcing,forcingSeries} from '../forcing-data.mjs';
import {activeOcean} from '../active-model.mjs';
import {captureSnapshot,parseBenchmark,benchmark} from '../benchmark-model.mjs';
const [root,out]=process.argv.slice(2);if(!root||!out)throw Error('Usage: node tests/replay-mixing.mjs /path/to/ocean_realdata_test/results report.json');
const dates=['2026-01-05','2026-02-01','2026-03-01'],hours=[24,48,72,96,120],modes=[['legacy',{}],['noTracerMix',{mixDays:0}],['richardson',{mixingMode:'richardson'}]],hashes={},runs=[],groups={};
function read(file){const b=fs.readFileSync(path.join(root,file));hashes[file]=createHash('sha256').update(b).digest('hex');return b.toString('utf8')}
const grid=regionalGrid({region:'atlantic',nx:24,ny:16,relief:makeGrid(parseRelief(read('relief_deep500.csv')),['z'])});
function score(name,lead,date,rows){for(const r of rows){if(!r.prior)continue;const o=r.obs,src=o.id.split('-')[0];for(const field of ['velocity','T','S']){
 if(field==='velocity'&&(!Number.isFinite(o.u)||!Number.isFinite(o.v)))continue;if(field!=='velocity'&&!Number.isFinite(o[field]))continue;
 const err=m=>field==='velocity'?(m.u-o.u)**2+(m.v-o.v)**2:(m[field]-o[field])**2;
 for(const group of ['all',date,String(lead)+'h']){const k=[name,src,field,group].join('|'),v=groups[k]??(groups[k]={n:0,m:0,b:0});v.n++;v.m+=err(r.model);v.b+=err(r.prior)}
 }}}
for(const date of dates){const initial=prepareInitial(grid,parseInitial(read(date+'/initial.csv'))),forcing=forcingSeries(parseForcing(read(date+'/forcing.csv')),initial.time),rows=parseBenchmark(read(date+'/validation.csv'));
 for(const [name,change] of modes)for(const lead of hours){let model;try{const opts={initial:'data',initialData:initial,forcing,active:false,...change};model=activeOcean(grid,opts);const meta={source:'imported',origin:'Claude archive reduced ETOPO mask >=500m',start:initial.time,options:{mode:name,nx:24,ny:16,active:false}};const baseline=captureSnapshot(grid,model.diagnostics(),meta);let left=lead*3600;while(left>1e-7)left-=model.step(left);const d=model.diagnostics(),snapshot=captureSnapshot(grid,d,meta),result=benchmark(snapshot,rows,{kind:'observation',source:'Claude archived NOAA OSMC and Argo processed samples',heldOut:true,toleranceHours:12,baseline});score(name,lead,date,result.matched);runs.push({date,lead,mode:name,matched:result.metrics.n,seconds:d.seconds,heat:d.heatResidual,salt:d.saltResidual,mixing:d.mixingStats})}catch(e){runs.push({date,lead,mode:name,error:e.message,seconds:model?.diagnostics().seconds??0})}}
}
const complete=runs.every(r=>!r.error),scores=Object.entries(groups).map(([key,v])=>({key,n:v.n,rmse:Math.sqrt(v.m/v.n),persistence:Math.sqrt(v.b/v.n),skill:v.b>0?1-v.m/v.b:null}));
fs.writeFileSync(out,JSON.stringify({classification:'development replay; reduced-depth mask, density pressure disabled; not independent validation',complete,hashes,grid:{wet:grid.wet,nx:grid.nx,ny:grid.ny},runs,scores},null,2));console.log('Completed',runs.filter(r=>!r.error).length,'of',runs.length,'runs; output',out);if(!complete)process.exitCode=1;
