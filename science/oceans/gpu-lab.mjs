import {regionalGrid} from './coupled-region.mjs';
import {momentumModel} from './momentum-model.mjs';
import {createMomentumGPU} from './momentum-gpu.mjs';
export async function runGpuBenchmark(nx,ny){
 const grid=regionalGrid({nx,ny}),opts={initial:'pulse',windEast:.06,windNorth:.02},cpu=momentumModel(grid,opts);let gpu;
 try{gpu=await createMomentumGPU(grid,opts);const dt=Math.min(60,gpu.op.dt),count=40,t=performance.now(),result=await gpu.stepBatch(dt,count),gpuMs=performance.now()-t,t0=performance.now();for(let i=0;i<count;i++)cpu.step(dt);const cpuMs=performance.now()-t0,a=cpu.diagnostics(),max=(x,y)=>Math.max(...x.map((v,i)=>Math.abs(v-y[i]))),etaError=max(a.eta,result.eta),velocityError=max(a.u,result.u);
 if(etaError>=2e-5||velocityError>=2e-6)throw Error('GPU parity threshold exceeded: '+etaError+' m, '+velocityError+' m/s');
 return {backend:'WebGPU',nx,ny,unknowns:gpu.op.n,seconds:result.seconds,etaError,velocityError,gpuMs,cpuMs};
 }catch(e){return {backend:'CPU fallback',nx,ny,reason:e.message}}finally{gpu?.dispose()}
}
