// Independent D2Q9 BGK implementation; compare against pinned AeroJAX primitives.
// Open x boundaries: equilibrium inlet, zero-gradient outlet. Periodic transverse y.
// Halfway link bounce-back at islands. Lattice units dx=dt=1.
export const CX=[0,1,0,-1,0,1,-1,-1,1],CY=[0,0,1,0,-1,1,1,-1,-1],W=[4/9,1/9,1/9,1/9,1/9,1/36,1/36,1/36,1/36],OP=[0,3,4,1,2,7,8,5,6];
export function createWake({nx=240,ny=104,re=80,inlet=.04,shape='island',periodic=false,initial='flow'}={}){
 if(!Number.isInteger(nx)||!Number.isInteger(ny)||nx<32||ny<24||nx*ny>80000||!Number.isFinite(re)||re<10||re>150||inlet<.01||inlet>.045||!['island','twin','ridge','none'].includes(shape))throw Error('Unsupported experiment parameters');
 const n=nx*ny,D=ny*.30,r=D/2,nu=inlet*D/re,tau=.5+3*nu,omega=1/tau,mask=new Uint8Array(n),u=new Float64Array(n),v=new Float64Array(n),rho=new Float64Array(n),dye=new Float64Array(n),dyeNext=new Float64Array(n);
 let f=new Float64Array(9*n),next=new Float64Array(9*n),steps=0,mass0=0;
 const index=(x,y)=>y*nx+x,wrap=(x,n)=>(x+n)%n;
 function island(x,y,cx,cy,rx,ry){return ((x-cx)/rx)**2+((y-cy)/ry)**2<=1}
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){let solid=shape==='island'?island(x,y,nx*.26,ny*.49,r,r):shape==='twin'?island(x,y,nx*.25,ny*.32,r*.72,r*.72)||island(x,y,nx*.36,ny*.66,r*.72,r*.72):shape==='ridge'?island(x,y,nx*.27,ny*.49,r*.65,r*1.45):false;mask[index(x,y)]=solid?1:0}
 function eq(k,d,a,b){const z=CX[k]*a+CY[k]*b;return W[k]*d*(1+3*z+4.5*z*z-1.5*(a*a+b*b))}
 function macros(){let mass=0,max=0,minR=Infinity,maxR=-Infinity,energy=0,wet=0;for(let i=0;i<n;i++){if(mask[i]){u[i]=v[i]=rho[i]=0;continue}let a=0,b=0,d=0;for(let k=0;k<9;k++){const z=f[k*n+i];d+=z;a+=CX[k]*z;b+=CY[k]*z}if(!Number.isFinite(d)||d<.7||d>1.3)throw Error('Density stability gate');a/=d;b/=d;u[i]=a;v[i]=b;rho[i]=d;mass+=d;max=Math.max(max,Math.hypot(a,b));minR=Math.min(minR,d);maxR=Math.max(maxR,d);energy+=a*a+b*b;wet++}if(max>.20)throw Error('Low-Mach stability gate');return {mass,maxMach:max*Math.sqrt(3),maxSpeed:max,minR,maxR,energy:energy/(2*wet),wet}}
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=index(x,y);if(mask[i])continue;const a=initial==='shear'?inlet*Math.sin(2*Math.PI*y/ny):inlet,b=initial==='shear'?0:inlet*.012*Math.sin(2*Math.PI*x/nx)*Math.sin(2*Math.PI*y/ny);for(let k=0;k<9;k++)f[k*n+i]=eq(k,1,a,b)}
 mass0=macros().mass;
 // Precompute streaming destinations, including reflected links, to avoid boundary branching per step.
 const dest=new Int32Array(n*9).fill(-1);
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=index(x,y);if(mask[i])continue;for(let k=0;k<9;k++){let xx=x+CX[k],yy=wrap(y+CY[k],ny);if(periodic)xx=wrap(xx,nx);else if(xx<0||xx>=nx)continue;const j=index(xx,yy);dest[k*n+i]=mask[j]?OP[k]*n+i:k*n+j}}
 function step(count=1){if(!Number.isInteger(count)||count<1||count>256)throw Error('Invalid batch');for(let t=0;t<count;t++){
  next.fill(0);
  for(let i=0;i<n;i++){if(mask[i])continue;let a=0,b=0,d=0;for(let k=0;k<9;k++){const z=f[k*n+i];d+=z;a+=CX[k]*z;b+=CY[k]*z}a/=d;b/=d;const s=a*a+b*b;
   for(let k=0;k<9;k++){const j=dest[k*n+i];if(j<0)continue;const z=CX[k]*a+CY[k]*b,e=W[k]*d*(1+3*z+4.5*z*z-1.5*s);next[j]=f[k*n+i]+omega*(e-f[k*n+i])}
  }
  if(!periodic)for(let y=0;y<ny;y++){const l=index(0,y),r=index(nx-1,y);for(let k=0;k<9;k++){next[k*n+l]=eq(k,1,inlet,0);next[k*n+r]=next[k*n+r-1]}}
  [f,next]=[next,f];steps++;
 }
 return macros();
 }
 function sample(x,y){if(x<0||x>=nx-1||y<0||y>=ny-1)return null;const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,k=index(i,j),ids=[k,k+1,k+nx,k+nx+1],w=[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b];if(ids.some((k,i)=>mask[k]&&w[i]>1e-8))return null;return [ids.reduce((s,k,i)=>s+w[i]*u[k],0),ids.reduce((s,k,i)=>s+w[i]*v[k],0)]}
 function scalar(count=1){const dt=Math.min(24,count);for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){const i=index(x,y);if(mask[i]){dyeNext[i]=0;continue}const a=x-u[i]*dt,b=y-v[i]*dt,j=Math.floor(a),k=Math.floor(b);if(j<0||j>=nx-1||k<0||k>=ny-1){dyeNext[i]=0;continue}const q=index(j,k),xx=a-j,yy=b-k,ids=[q,q+1,q+nx,q+nx+1];dyeNext[i]=ids.some(i=>mask[i])?0:((1-yy)*((1-xx)*dye[q]+xx*dye[q+1])+yy*((1-xx)*dye[q+nx]+xx*dye[q+nx+1]))*.998}dye.set(dyeNext)}
 function inject(x,y){for(let j=Math.max(1,Math.floor(y-5));j<Math.min(ny-1,y+6);j++)for(let i=Math.max(1,Math.floor(x-5));i<Math.min(nx-1,x+6);i++){const k=index(i,j);if(!mask[k])dye[k]=Math.max(dye[k],Math.exp(-((i-x)**2+(j-y)**2)/12))}}
 function diagnostics(){const d=macros();let div=0,vort=0,count=0;const w=new Float32Array(n);for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){const i=index(x,y);if([i,i-1,i+1,i-nx,i+nx].some(i=>mask[i]))continue;const z=(v[i+1]-v[i-1]-u[i+nx]+u[i-nx])/2;w[i]=z;const d=(u[i+1]-u[i-1]+v[i+nx]-v[i-nx])/2;div+=d*d;vort=Math.max(vort,Math.abs(z));count++}return {...d,steps,re,nu,tau,D,inlet,massDrift:(d.mass-mass0)/mass0,divRms:Math.sqrt(div/Math.max(1,count)),vortMax:vort,u:Float32Array.from(u),v:Float32Array.from(v),rho:Float32Array.from(rho),vorticity:w,dye:Float32Array.from(dye),mask:mask.slice()}}
 return {nx,ny,D,nu,tau,step,scalar,inject,sample,diagnostics};
}
