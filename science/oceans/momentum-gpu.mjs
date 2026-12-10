import {momentumModel,GRAVITY,OMEGA,RHO} from './momentum-model.mjs';
// Sparse linear barotropic operator on the same wet-face graph as V14.
export function linearOperator(grid,opts={}){
 const {rotation=1,dragDays=5,windEast=.06,windNorth=0}=opts,base=momentumModel(grid,opts),N=grid.cells.length,E=grid.edges.length,n=N+E,rows=Array.from({length:n},()=>new Map()),bias=new Float32Array(n),inc=Array.from({length:N},()=>[]);
 const add=(i,j,x)=>rows[i].set(j,(rows[i].get(j)||0)+x);
 for(let k=0;k<E;k++){const e=grid.edges[k],i=e.a,j=e.b,H=Math.min(grid.cells[i].H,grid.cells[j].H),p=N+k,q=base.section[k];
 add(i,p,-q/base.area[i]);add(j,p,q/base.area[j]);add(p,i,GRAVITY/e.distance);add(p,j,-GRAVITY/e.distance);add(p,p,dragDays?-1/(dragDays*86400):0);bias[p]=(e.axis?windNorth:windEast)/(RHO*H);inc[i].push(k);inc[j].push(k)}
 for(let i=0;i<N;i++){const f=rotation*2*OMEGA*Math.sin(grid.cells[i].lat*Math.PI/180)*.25;for(const a of inc[i].filter(k=>!grid.edges[k].axis))for(const b of inc[i].filter(k=>grid.edges[k].axis)){add(N+a,N+b,f*Math.sqrt(base.mass[b]/base.mass[a]));add(N+b,N+a,-f*Math.sqrt(base.mass[a]/base.mass[b]))}}
 const offset=[0],indices=[],values=[];for(const row of rows){for(const [j,x] of row){if(x){indices.push(j);values.push(x)}}offset.push(indices.length)}
 const d=base.diagnostics();return {n,N,E,offset:new Uint32Array(offset),indices:new Uint32Array(indices),values:new Float32Array(values),bias,initial:new Float32Array([...d.eta,...d.u]),dt:base.stableDt};
}
export function applyOperator(op,state){const out=new Float64Array(op.n);for(let i=0;i<op.n;i++){let v=op.bias[i];for(let k=op.offset[i];k<op.offset[i+1];k++)v+=op.values[k]*state[op.indices[k]];out[i]=v}return out}
const shader=`
struct P { n:u32, stage:u32, dt:f32, pad:f32 }
@group(0) @binding(0) var<storage,read> offsets:array<u32>;
@group(0) @binding(1) var<storage,read> indices:array<u32>;
@group(0) @binding(2) var<storage,read> values:array<f32>;
@group(0) @binding(3) var<storage,read> bias:array<f32>;
@group(0) @binding(4) var<storage,read> state:array<f32>;
@group(0) @binding(5) var<storage,read> prev:array<f32>;
@group(0) @binding(6) var<storage,read_write> result:array<f32>;
@group(0) @binding(7) var<uniform> p:P;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3u){
 let i=id.x;if(i>=p.n){return;} var v=bias[i];var factor=0.0;
 if(p.stage==1u||p.stage==2u){factor=0.5*p.dt;}if(p.stage==3u){factor=p.dt;}
 for(var k=offsets[i];k<offsets[i+1u];k++){let j=indices[k];v+=values[k]*(state[j]+factor*prev[j]);}result[i]=v;
}`;
const combine=`
struct P { n:u32, stage:u32, dt:f32, pad:f32 }
@group(0) @binding(0) var<storage,read_write> state:array<f32>;
@group(0) @binding(1) var<storage,read> k1:array<f32>;
@group(0) @binding(2) var<storage,read> k2:array<f32>;
@group(0) @binding(3) var<storage,read> k3:array<f32>;
@group(0) @binding(4) var<storage,read> k4:array<f32>;
@group(0) @binding(5) var<uniform> p:P;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3u){let i=id.x;if(i<p.n){state[i]+=p.dt*(k1[i]+2.0*k2[i]+2.0*k3[i]+k4[i])/6.0;}}
`;
export async function createMomentumGPU(grid,opts={}){
 const op=linearOperator(grid,opts),adapter=await globalThis.navigator?.gpu?.requestAdapter();if(!adapter)throw Error('No WebGPU adapter');const device=await adapter.requestDevice(),B=GPUBufferUsage,M=GPUMapMode,all=[];
 let disposed=false,busy=false,lost=false,seconds=0;device.lost.then(()=>lost=true);
 function buffer(bytes,usage,data){const b=device.createBuffer({size:Math.max(4,bytes),usage});all.push(b);if(data?.byteLength)device.queue.writeBuffer(b,0,data);return b}
 function storage(data){return buffer(data.byteLength,B.STORAGE|B.COPY_DST,data)}
 function uniform(stage,dt){const a=new ArrayBuffer(16),u=new Uint32Array(a),f=new Float32Array(a);u[0]=op.n;u[1]=stage;f[2]=dt;return a}
 try{
 const off=storage(op.offset),ind=storage(op.indices),val=storage(op.values),bias=storage(op.bias),state=buffer(op.initial.byteLength,B.STORAGE|B.COPY_DST|B.COPY_SRC,op.initial),ks=Array.from({length:4},()=>buffer(op.initial.byteLength,B.STORAGE)),zero=storage(new Float32Array(op.n)),params=Array.from({length:4},()=>buffer(16,B.UNIFORM|B.COPY_DST)),read=buffer(op.initial.byteLength,B.COPY_DST|B.MAP_READ);
 async function compile(code){const module=device.createShaderModule({code});const errors=(await module.getCompilationInfo()).messages.filter(x=>x.type==='error');if(errors.length)throw Error(errors.map(x=>x.message).join('; '));return device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}})}
 const rhs=await compile(shader),finish=await compile(combine),bind=(p,bs)=>device.createBindGroup({layout:p.getBindGroupLayout(0),entries:bs.map((buffer,binding)=>({binding,resource:{buffer}}))});
 const stages=ks.map((k,i)=>bind(rhs,[off,ind,val,bias,state,i?ks[i-1]:zero,k,params[i]])),final=bind(finish,[state,...ks,params[0]]);
 async function stepBatch(dt,count=1){if(disposed||busy||lost)throw Error('GPU unavailable or busy');if(!Number.isFinite(dt)||dt<=0||dt>Math.min(op.dt,1800)||!Number.isInteger(count)||count<1||count>256)throw Error('Invalid GPU time step or batch');busy=true;let mapped=false;try{
 for(let i=0;i<4;i++)device.queue.writeBuffer(params[i],0,uniform(i,dt));
 const enc=device.createCommandEncoder(),dispatch=(p,g)=>{const pass=enc.beginComputePass();pass.setPipeline(p);pass.setBindGroup(0,g);pass.dispatchWorkgroups(Math.ceil(op.n/64));pass.end()};
 for(let j=0;j<count;j++){for(const g of stages)dispatch(rhs,g);dispatch(finish,final)}enc.copyBufferToBuffer(state,0,read,0,op.initial.byteLength);device.queue.submit([enc.finish()]);await read.mapAsync(M.READ);mapped=true;const a=new Float32Array(read.getMappedRange()).slice();if(a.some(x=>!Number.isFinite(x)))throw Error('Nonfinite GPU state');seconds+=dt*count;return {eta:a.slice(0,op.N),u:a.slice(op.N),seconds};
 }finally{if(mapped)read.unmap();busy=false}}
 return {op,stepBatch,dispose(){if(disposed)return;disposed=true;for(const b of all)b.destroy();device.destroy()}};
 }catch(e){for(const b of all)b.destroy();device.destroy();throw e}
}
