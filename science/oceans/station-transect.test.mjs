import assert from 'node:assert/strict';
import {stationTransect} from './station-transect.mjs';
let n=0;function eq(a,b,t=1e-9){assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=t);n++}
const g={dx:1,dy:1,sample:()=>[2,1]};
let q=stationTransect(g,0,179,90,500);eq(q.valid,41);eq(q.points[20].lon,179);eq(q.points[20].lat,0);eq(q.points[20].along,2);eq(q.points[20].across,-1);eq(q.points[40].along,2);assert.ok(q.points[40].lon<0);n++;
q=stationTransect(g,0,0,0,100);eq(q.points[20].along,1);eq(q.points[20].across,2);eq(q.points[0].km,-100);eq(q.points[40].km,100);
q=stationTransect({...g,sample:(a,b)=>b>0?null:[2,1]},0,0,90,100);eq(q.valid,21);assert.equal(q.points[40].speed,null);n++;
console.log('Station transect: '+n+' assertions passed');
