import assert from 'node:assert/strict';
import {spectralSea,bands} from '../spectral-sea.mjs';
import {waveSpectrum} from '../wave-spectrum.mjs';
for(const n of [32,64]){
 const a=spectralSea({n,wind:10,depth:30}),b=spectralSea({n,wind:10,depth:30,east:.4,north:-.25}),c=spectralSea({n,wind:0,depth:30}),storm=spectralSea({n,wind:18,depth:30});
 assert(a.count>500&&a.peak&&a.peak.a>0);assert.equal(b.count,a.count);assert(Math.abs(b.peak.omega-b.peak.sigma-b.peak.k*(.4*b.peak.dx+.25*b.peak.dz))<1e-12);
 const t=13,fa=a.frame(t),fb=b.frame(t),fc=c.frame(t),fs=storm.frame(t);
 assert(fa.maxImag<1e-10&&fa.rms>0&&fs.rms>fa.rms);assert.equal(fc.rms,0);assert.equal(c.peak,null);
 for(const [x,z] of [[0,0],[24,-17],[255,65]]){const p=a.sample(fa,x-.4*t,z-.25*t,t),q=b.sample(fb,x,z,t);assert.deepEqual(p,q)}
 for(let k=0;k<bands.length;k++){const p=a.models[k].packedSeed(),band=bands[k];for(let i=0;i<p.length;i+=4)if(p[i]||p[i+1]){const m=Math.hypot(p[i+2],p[i+3]);assert(m>=band.min-1e-6&&m<band.max+1e-6)}}
 const deep=spectralSea({n,wind:10,depth:1000});assert(deep.peak.sigma>=a.peak.sigma);assert(a.frame(0).frames.some((f,i)=>f.height.some((v,j)=>v!==fa.frames[i].height[j])));
 console.log('Spectral sea',n,'active bins',a.count,'wind 10/18 m/s 4sigma',4*fa.rms,4*fs.rms,'imaginary residual',fa.maxImag);
}
const original=waveSpectrum(64,100,10,.4,42),explicit=waveSpectrum(64,100,10,.4,42,{depth:Infinity,kMin:0,kMax:Infinity});assert.deepEqual(original.packedSeed(),explicit.packedSeed());assert.deepEqual(original.frame(12),explicit.frame(12));
