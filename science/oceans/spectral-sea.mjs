// Shared Phillips FFT engine, independent of Three.js. World coordinates x=east,
// z=south. Uniform current advects periodic fields exactly via coordinate shift.
import {waveSpectrum} from './wave-spectrum.mjs';
import {bandWeight,horizonSag} from './ocean-mesh.mjs';
export const bands=Object.freeze([{tile:256,min:0,max:.30},{tile:64,min:.30,max:1.2},{tile:16,min:1.2,max:4.5}].map(Object.freeze));
export function spectralSea({n=64,wind=10,depth=1000,east=0,north=0,direction=.48,chop=.7}={}){
 if(![wind,depth,east,north,direction,chop].every(Number.isFinite)||wind<0||wind>25||depth<2||Math.hypot(east,north)>5||chop<0||chop>1)throw Error('Invalid spectral sea');
 const models=bands.map((b,i)=>waveSpectrum(n,b.tile,wind,-direction,42+i*91,{depth,kMin:b.min,kMax:b.max}));let count=0,peak=null;
 models.forEach((m,i)=>{const p=m.packedSeed();for(let j=0;j<p.length;j+=4){const amp=2*Math.hypot(p[j],p[j+1])/(n*n);if(!amp)continue;count++;const k=Math.hypot(p[j+2],p[j+3]),dx=-p[j+2]/k,dz=-p[j+3]/k,sigma=Math.sqrt(9.81*k*Math.tanh(k*depth)),omega=sigma+k*(east*dx-north*dz);if(!peak||amp>peak.a)peak={a:amp,k,dx,dz,sigma,omega,band:i}}});
 // At zero wind the period is undefined; UI must not claim a measured peak.
 function frame(t){if(!Number.isFinite(t))throw Error('Invalid spectral time');const frames=models.map(m=>m.frame(t,chop));return {frames,rms:Math.hypot(...frames.map(f=>f.rms)),maxImag:Math.max(...frames.map(f=>f.maxImag))}}
 function sample(f,x,z,t,{renderTaper=false,mesh=null}={}){let height=0,dx=0,dz=0;for(let b=0;b<bands.length;b++){const m=models[b],a=f.frames[b],wrap=v=>((v%n)+n)%n,xx=wrap((x-east*t)/m.tile*n),yy=wrap((z+north*t)/m.tile*n),i=Math.floor(xx),j=Math.floor(yy),u=xx-i,v=yy-j;
 const interp=p=>(p[j*n+i]*(1-u)+p[j*n+wrap(i+1)]*u)*(1-v)+(p[wrap(j+1)*n+i]*(1-u)+p[wrap(j+1)*n+wrap(i+1)]*u)*v;
 const smooth=(a,b,v)=>{const q=Math.max(0,Math.min(1,(v-a)/(b-a)));return q*q*(3-2*q)},d=Math.hypot(x,z),w=mesh?bandWeight(d,bands[b].max,mesh):renderTaper?(b===0?1:b===1?1-smooth(45,150,d):1-smooth(12,40,d)):1;height+=w*interp(a.height);dx+=w*interp(a.dx);dz+=w*interp(a.dy)}return {height:height-(mesh?horizonSag(Math.hypot(x,z)):0),dx,dz}}
 return {n,models,peak,count,frame,sample,east,north,chop};
}
