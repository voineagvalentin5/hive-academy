// Three-band GPU computation with a finite-depth CPU parity gate.
// WebGL still renders the shared readback arrays; no zero-copy claim.
import {createWaveGPU,compareWave} from './wave-gpu.mjs';
export async function createSpectralGPU(n){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter();if(!adapter)throw Error('WebGPU unavailable');
 const device=await adapter.requestDevice(),engines=[];let disposed=false,busy=false,seeded=null,parity=null;
 try{for(let i=0;i<3;i++)engines.push(await createWaveGPU(n,device));
 function seed(sea){if(seeded!==sea){sea.models.forEach((m,i)=>engines[i].setSeed(m.packedSeed()));seeded=sea}}
 async function frame(sea,t,depth){if(disposed||busy)throw Error('GPU busy or unavailable');busy=true;try{seed(sea);const frames=await Promise.all(engines.map(e=>e.frame(t,sea.chop,depth)));return {frames,rms:Math.hypot(...frames.map(f=>f.rms)),maxImag:Math.max(...frames.map(f=>f.maxImag))}}finally{busy=false}}
 async function verify(sea,depth){let max=0,rms=0;for(const t of [0,3,12]){const a=sea.frame(t),b=await frame(sea,t,depth);for(let i=0;i<3;i++){const c=compareWave(a.frames[i],b.frames[i]);max=Math.max(max,c.max);rms=Math.max(rms,c.rms)}if(b.maxImag>2e-4||max>2e-4)throw Error('GPU parity failed: '+max)}parity={max,rms,depth};return parity}
 function dispose(){if(disposed)return;disposed=true;engines.forEach(e=>e.dispose());device.destroy()}
 return {frame,verify,dispose,get parity(){return parity}};
 }catch(e){engines.forEach(e=>e.dispose());device.destroy();throw e}
}
