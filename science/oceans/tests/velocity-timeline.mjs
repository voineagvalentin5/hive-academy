import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeGrid,EARTH_RADIUS} from '../velocity-grid.mjs';
import {velocityTimeline} from '../velocity-timeline.mjs';
import {decodeSnapshot} from '../snapshot-data.mjs';
function fixture(u,time,mask=false){const rows=[-1,0,1].flatMap(lat=>[0,1,2].map(lon=>({lat,lon,u:mask&&lon===2?NaN:u,v:mask&&lon===2?NaN:0})));return {...makeGrid(rows,['u','v']),wet:rows.filter(r=>Number.isFinite(r.u)),time,depth:0,provenance:{source:'fixture'}}}
const a=fixture(1,'2015-01-02T00:00:00Z'),b=fixture(3,'2015-01-02T01:00:00Z',true),s=velocityTimeline([a,b]);
assert.equal(s.duration,3600);assert.deepEqual(s.sample(0,1,1800),[2,0]);assert.deepEqual(s.frame(1800).sample(0,1),[2,0]);assert.equal(s.sample(0,1.5,1800),null);assert.deepEqual(s.sample(0,1.5,0),[1,0]);assert.throws(()=>s.frame(3601));assert.throws(()=>velocityTimeline([b,a]));
let p={lat:0,lon:.2};for(let t=0;t<3600;t+=900)p=s.advect(p.lat,p.lon,t,900);
const expected=.2+7200/EARTH_RADIUS*180/Math.PI;assert(Math.abs(p.lon-expected)<1e-10);assert.equal(s.advect(0,.2,3500,200),null);
const frames=['global-2015.json','global-2015-01-03.json','global-2015-01-04.json'].map(f=>decodeSnapshot(JSON.parse(fs.readFileSync(new URL('../data/'+f,import.meta.url),'utf8'))));
const r=velocityTimeline(frames);assert.equal(r.duration,172800);assert(frames.every(f=>f.wet.length===38097));assert.equal(new Set(frames.map(f=>f.provenance.sourceSha256)).size,3);
let changes=0,max=0;for(let k=0;k<frames[0].arrays[0].length;k++){const d=Math.hypot(frames[2].arrays[0][k]-frames[0].arrays[0][k],frames[2].arrays[1][k]-frames[0].arrays[1][k]);if(Number.isFinite(d)&&d>0){changes++;max=Math.max(max,d)}}assert(changes>30000);assert(max>0.01);
const mid=r.frame(43200),v=r.sample(0,180,43200);assert(v&&mid.sample(0,180).every((x,k)=>Math.abs(x-v[k])<1e-12));assert.deepEqual(r.sample(0,-180,43200),v);
console.log('Timeline actual source samples changed Jan 2–4',changes,'max vector change m/s',max,'analytic transport error deg',Math.abs(p.lon-expected));
