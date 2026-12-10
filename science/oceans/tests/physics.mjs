import assert from 'node:assert/strict';
import {basin} from '../basin-model.mjs';
import {fft,waveSpectrum} from '../wave-spectrum.mjs';
let a=basin(49,.035,1,1),b=basin(49,.035,0,1);
for(let i=0;i<300;i++){a.sweep(20);b.sweep(20);if(a.field().residual<1e-6&&b.field().residual<1e-6)break}
let A=a.field(),B=b.field();assert(A.residual<1e-5);assert(B.residual<1e-5);assert(A.west/A.east>2);assert(Math.abs(B.west-B.east)<1e-4);assert.equal(basin(33,.035,1,0).field().max,0);
for(const n of [8,32,64]){
 const re=Float64Array.from({length:n},(_,i)=>Math.sin(i)),im=new Float64Array(n),copy=re.slice();fft(re,im);fft(re,im,true);
 assert(re.every((x,i)=>Math.abs(x-copy[i])<1e-10));assert(im.every(x=>Math.abs(x)<1e-10));
 for(const t of [0,1,12,120]){const f=waveSpectrum(n,100,10,.4).frame(t);assert(f.maxImag<1e-9);assert(Math.abs(f.mean)<1e-9);assert(f.rms>0);assert(f.dx.every(Number.isFinite));assert(f.dy.every(Number.isFinite))}
 assert.equal(waveSpectrum(n,100,0).frame(1).rms,0)
}
console.log('Numerical models passed',A.residual,A.west/A.east);

import {parseVelocity,makeGrid,advect,EARTH_RADIUS} from '../velocity-grid.mjs';
const csv=['time,depth,latitude,longitude,u,v','UTC,m,degrees_north,degrees_east,meter/sec,meter/sec',...[-2,0,2].flatMap(lat=>[0,90,180,270].map(lon=>`2014-09-26T00:00:00Z,15,${lat},${lon},1,0`))].join('\n');
const vg=parseVelocity(csv),point=advect(vg,0,359.999,1000);
assert(vg.periodic);assert.equal(vg.sample(0,359)[0],1);assert.equal(vg.sample(0,-1)[0],1);
assert(point.lon<.02);assert(Math.abs((point.lon+360-359.999)*Math.PI/180*EARTH_RADIUS-1000)<1e-5);
assert.equal(advect(vg,5,0,1000),null);assert.equal(advect(vg,0,0,1801),null);
const masked=parseVelocity(csv.replace('0,90,1,0','0,90,NaN,NaN'));assert.equal(masked.sample(-1,45),null);
assert.throws(()=>parseVelocity(csv.replace('meter/sec,meter/sec','knots,knots')));
assert.throws(()=>parseVelocity(csv+'\n2014-09-27T00:00:00Z,15,2,270,1,0'));
assert.throws(()=>parseVelocity(csv+'\n2014-09-26T00:00:00Z,15,2,270,1,0'));
const rg=makeGrid([-2,0].flatMap(lat=>[358,0].map(lon=>({lat,lon,z:lon===358?-4000:-3000}))),['z']);
assert.equal(rg.sample(-1,359)[0],-3500);assert.equal(rg.sample(-1,-1)[0],-3500);assert.equal(rg.sample(-1,180),null);
console.log('Velocity snapshot and relief grid regressions passed (synthetic fixtures only)');
