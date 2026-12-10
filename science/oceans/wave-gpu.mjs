// Independent WebGPU radix-2 FFT backend. Shared initial spectrum; no external runtime.
const initShader=`
struct Params { n:u32, bits:u32, time:f32, chop:f32 }
@group(0) @binding(0) var<storage,read> seed:array<vec4f>;
@group(0) @binding(1) var<storage,read_write> outputField:array<vec2f>;
@group(0) @binding(2) var<uniform> p:Params;
fn rev(x:u32)->u32 { return reverseBits(x) >> (32u-p.bits); }
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3u){
 let i=id.x; let n=p.n; let nn=n*n; if(i>=nn){return;}
 let x=i%n; let y=i/n; let j=((n-y)%n)*n+(n-x)%n;
 let a=seed[i];let b=seed[j];let k=length(a.zw);
 let phase=sqrt(9.81*k)*p.time;let c=cos(phase);let s=sin(phase);
 let z=vec2f((a.x+b.x)*c-(a.y+b.y)*s,(a.x-b.x)*s+(a.y-b.y)*c);
 let q=rev(y)*n+rev(x);
 outputField[q]=z;outputField[nn+q]=vec2f(0.0);outputField[2u*nn+q]=vec2f(0.0);
 if(k>0.0){let d=vec2f(z.y,-z.x)*p.chop/k;outputField[nn+q]=d*a.z;outputField[2u*nn+q]=d*a.w;}
}`;
const fftShader=`
struct Stage { n:u32, span:u32, axis:u32, unused:u32 }
@group(0) @binding(0) var<storage,read> src:array<vec2f>;
@group(0) @binding(1) var<storage,read_write> dst:array<vec2f>;
@group(0) @binding(2) var<uniform> p:Stage;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id:vec3u){
 let n=p.n;let nn=n*n;let i=id.x;if(i>=3u*nn){return;}
 let layer=i/nn;let q=i%nn;let x=q%n;let y=q/n;
 let pos=select(y,x,p.axis==0u);let otherCoord=select(x,y,p.axis==0u);
 let halfSpan=p.span/2u;let j=pos%halfSpan;let base=(pos/p.span)*p.span+j;
 let a=select(base*n+otherCoord,otherCoord*n+base,p.axis==0u)+layer*nn;
 let b=select((base+halfSpan)*n+otherCoord,otherCoord*n+base+halfSpan,p.axis==0u)+layer*nn;
 let angle=6.28318530718*f32(j)/f32(p.span);let w=vec2f(cos(angle),sin(angle));let z=src[b];
 let v=vec2f(z.x*w.x-z.y*w.y,z.x*w.y+z.y*w.x);
 dst[i]=select(src[a]+v,src[a]-v,(pos%p.span)>=halfSpan);
}`;
export function decodeWave(data,n){
 const nn=n*n,arrays=[new Float64Array(nn),new Float64Array(nn),new Float64Array(nn)];
 let maxImag=0,sum=0,mean=0;
 for(let f=0;f<3;f++)for(let i=0;i<nn;i++){const j=(f*nn+i)*2,x=data[j]/nn,y=data[j+1]/nn;if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('GPU produced nonfinite spectrum');arrays[f][i]=x;maxImag=Math.max(maxImag,Math.abs(y));if(!f){sum+=x*x;mean+=x}}
 return {height:arrays[0],dx:arrays[1],dy:arrays[2],maxImag,mean:mean/nn,rms:Math.sqrt(sum/nn)};
}
export function compareWave(a,b){
 let max=0,sq=0,count=0;for(const key of ['height','dx','dy']){if(a[key].length!==b[key].length)throw Error('grid size mismatch');for(let i=0;i<a[key].length;i++){let d=a[key][i]-b[key][i];max=Math.max(max,Math.abs(d));sq+=d*d;count++}}
 return {max,rms:Math.sqrt(sq/count)};
}
export async function createWaveGPU(n,deviceOverride=null){
 if(!Number.isInteger(n)||n<8||n>128||(n&(n-1)))throw Error('unsupported FFT grid');
 const adapter=deviceOverride?null:await globalThis.navigator?.gpu?.requestAdapter();if(!deviceOverride&&!adapter)throw Error('No WebGPU adapter');
 const device=deviceOverride||await adapter.requestDevice(),nn=n*n,bytes=nn*3*8,owned=!deviceOverride;
 const B=GPUBufferUsage,M=GPUMapMode,resources=[];
 let lost=false,disposed=false,busy=false;device.lost.then(()=>{lost=true});
 const buffer=(size,usage)=>{const b=device.createBuffer({size,usage});resources.push(b);return b};
 try{
 const seed=buffer(nn*16,B.STORAGE|B.COPY_DST),params=buffer(16,B.UNIFORM|B.COPY_DST),
 a=buffer(bytes,B.STORAGE|B.COPY_SRC),b=buffer(bytes,B.STORAGE|B.COPY_SRC),read=buffer(bytes,B.COPY_DST|B.MAP_READ);
 async function pipeline(code){const module=device.createShaderModule({code});const info=await module.getCompilationInfo();const errors=info.messages.filter(m=>m.type==='error');if(errors.length)throw Error(errors.map(m=>m.message).join('; '));return device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}})}
 const init=await pipeline(initShader),fft=await pipeline(fftShader);
 const bind=(p,x,y,u)=>device.createBindGroup({layout:p.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:x}},{binding:1,resource:{buffer:y}},{binding:2,resource:{buffer:u}}]});
 const first=bind(init,seed,a,params),passes=[];let src=a,dst=b;
 for(let axis=0;axis<2;axis++)for(let span=2;span<=n;span*=2){const u=buffer(16,B.UNIFORM|B.COPY_DST);device.queue.writeBuffer(u,0,new Uint32Array([n,span,axis,0]));passes.push(bind(fft,src,dst,u));[src,dst]=[dst,src]}
 function setSeed(data){if(busy||disposed||lost)throw Error('GPU backend unavailable or busy');if(data.length!==nn*4)throw Error('seed size mismatch');device.queue.writeBuffer(seed,0,data)}
 async function frame(t,chop=.7){
  if(busy||disposed||lost)throw Error('GPU backend unavailable or busy');busy=true;let mapped=false;
  try{
   const p=new ArrayBuffer(16),u=new Uint32Array(p),f=new Float32Array(p);u[0]=n;u[1]=Math.log2(n);f[2]=t;f[3]=chop;device.queue.writeBuffer(params,0,p);
   const enc=device.createCommandEncoder();
   function dispatch(pipeline,group,count){const pass=enc.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.dispatchWorkgroups(Math.ceil(count/64));pass.end()}
   dispatch(init,first,nn);for(const group of passes)dispatch(fft,group,3*nn);
   enc.copyBufferToBuffer(src,0,read,0,bytes);device.queue.submit([enc.finish()]);
   await read.mapAsync(M.READ);mapped=true;return decodeWave(new Float32Array(read.getMappedRange()),n);
  }finally{if(mapped)read.unmap();busy=false}
 }
 function dispose(){if(disposed)return;disposed=true;for(const b of resources)b.destroy();if(owned)device.destroy()}
 return {n,setSeed,frame,dispose};
 }catch(e){for(const b of resources)b.destroy();if(owned)device.destroy();throw e}
}
