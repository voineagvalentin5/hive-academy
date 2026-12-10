// CPU emulation of the GPU dispatch indexing, independently checked against reference FFT.
import assert from 'node:assert/strict';
import {waveSpectrum} from '../wave-spectrum.mjs';
import {decodeWave,compareWave} from '../wave-gpu.mjs';
function emulate(model,t,chop){
 const n=model.n,nn=n*n,seed=model.packedSeed(),bits=Math.log2(n);
 let a=new Float32Array(nn*6),b=new Float32Array(nn*6);
 const rev=i=>{let r=0;for(let k=0;k<bits;k++){r=(r<<1)|(i&1);i>>=1}return r};
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const i=y*n+x,j=((n-y)%n)*n+(n-x)%n,q=rev(y)*n+rev(x),k=Math.hypot(seed[i*4+2],seed[i*4+3]),phase=Math.sqrt(9.81*k)*t,c=Math.cos(phase),s=Math.sin(phase);
 const re=(seed[i*4]+seed[j*4])*c-(seed[i*4+1]+seed[j*4+1])*s,im=(seed[i*4]-seed[j*4])*s+(seed[i*4+1]-seed[j*4+1])*c;
 a[q*2]=re;a[q*2+1]=im;if(k){for(let f=1;f<=2;f++){const d=chop*seed[i*4+f+1]/k;a[(f*nn+q)*2]=im*d;a[(f*nn+q)*2+1]=-re*d}}
 }
 for(let axis=0;axis<2;axis++)for(let span=2;span<=n;span*=2){
 const half=span/2;
 for(let layer=0;layer<3;layer++)for(let q=0;q<nn;q++){
 const x=q%n,y=Math.floor(q/n),pos=axis===0?x:y,fixed=axis===0?y:x,j=pos%half,base=Math.floor(pos/span)*span+j;
 const i0=layer*nn+(axis===0?fixed*n+base:base*n+fixed),i1=layer*nn+(axis===0?fixed*n+base+half:(base+half)*n+fixed);
 const angle=2*Math.PI*j/span,c=Math.cos(angle),s=Math.sin(angle),re=a[i1*2]*c-a[i1*2+1]*s,im=a[i1*2]*s+a[i1*2+1]*c,sign=pos%span>=half?-1:1,i=layer*nn+q;
 b[i*2]=a[i0*2]+sign*re;b[i*2+1]=a[i0*2+1]+sign*im;
 }[a,b]=[b,a]
 }
 return decodeWave(a,n);
}
let max=0,cases=0;
for(const n of [8,32,64,128])for(const wind of [0,10,20])for(const t of [0,12,120])for(const chop of [0,.7,1.5]){
 const model=waveSpectrum(n,100,wind,.4,42),a=model.frame(t,chop),b=emulate(model,t,chop),d=compareWave(a,b);max=Math.max(max,d.max);cases++;assert(d.max<2e-4);assert(b.maxImag<2e-4);assert(Math.abs(a.rms-b.rms)<2e-4);
}
console.log('GPU dispatch indexing emulation:',cases,'cases, worst absolute error',max,'m (not actual GPU execution)');
