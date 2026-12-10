import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {initialHeader} from '../initial-data.mjs';
import {forcingHeader} from '../forcing-data.mjs';
import {template} from '../benchmark-model.mjs';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ocean-predict-'));
try{
 const start='2024-01-01T00:00:00Z',end='2024-01-01T01:00:00Z',lat=[0,20,40,60,80],lon=[260,280,300,320,340,0,20];
 const write=(name,rows)=>fs.writeFileSync(path.join(dir,name),rows.join('\n'));
 write('relief.csv',['latitude,longitude,z','degrees_north,degrees_east,m',...lat.flatMap(a=>lon.map(b=>[a,b,-3000].join(',')))]);
 write('initial.csv',[initialHeader,...[0,1].flatMap(l=>lat.flatMap(a=>lon.map(b=>[start,a,b,l,l?4:20,l?35.2:34.8,l?.02:.1,0].join(','))))]);
 write('forcing.csv',[forcingHeader,start+',0,0,100,0.001',end+',0.1,0.02,200,0.002']);
 write('validation.csv',[template,'fixture-a,'+end+',30,-60,15,0.1,0,20,34.8','fixture-b,'+end+',40,-40,500,0.02,0,4,35.2']);
 const config={kind:'synthetic',source:'Manufactured test',initialSource:'Manufactured test',reliefSource:'Manufactured test',forcingSource:'Manufactured test',heldOut:false,nx:12,ny:8,hours:1,relief:'relief.csv',initial:'initial.csv',forcing:'forcing.csv',validation:'validation.csv',toleranceHours:0};
 const cfg=path.join(dir,'experiment.json'),out=path.join(dir,'report.json');fs.writeFileSync(cfg,JSON.stringify(config));
 execFileSync(process.execPath,[new URL('./predict.mjs',import.meta.url).pathname,cfg,out],{stdio:'inherit'});
 const r=JSON.parse(fs.readFileSync(out,'utf8'));assert.equal(r.result.kind,'synthetic');assert.equal(r.result.metrics.n,2);assert.equal(r.result.persistence.model.n,2);assert.equal(Object.keys(r.hashes).length,4);assert(Math.abs(r.budgets.heat)<1e-10);assert(Math.abs(r.budgets.salt)<1e-10);assert(r.budgets.volume.every(x=>Math.abs(x)<1e-12));
 console.log('V22 offline prediction fixture: 7 assertions passed; not real-ocean skill');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
