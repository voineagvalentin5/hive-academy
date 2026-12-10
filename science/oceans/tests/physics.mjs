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
