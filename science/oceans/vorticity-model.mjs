import {fft,ifft2} from './wave-spectrum.mjs';
// Nondimensional doubly periodic beta-plane. Discrete Laplacian inversion via FFT.
// Arakawa Jacobian conserves semidiscrete quadratic invariants; RK4 has finite time error.
export function vorticityModel(n=32,params={}){
 if(!Number.isInteger(n)||n<8||n>128||(n&(n-1)))throw Error('power-of-two grid required');
 const {beta=1,nu=.002,drag=.01,wind=.08,nonlinear=true,initial='eddies'}=params;
 if(![beta,nu,drag,wind].every(Number.isFinite)||nu<0||drag<0||Math.abs(beta)>4||nu>.1||drag>1||Math.abs(wind)>1)throw Error('invalid model parameters');
 const h=2*Math.PI/n,N=n*n,h2=h*h,idx=(x,y)=>((y+n)%n)*n+(x+n)%n;
 const z=new Float64Array(N),eigen=new Float64Array(N),force=new Float64Array(N);
 let time=0,steps=0,lastDt=0,lastCFL=0;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const p=idx(x,y),a=x*h,b=y*h;
 eigen[p]=-4*(Math.sin(Math.PI*x/n)**2+Math.sin(Math.PI*y/n)**2)/h2;
 force[p]=wind*Math.sin(2*b);
 z[p]=initial==='rest'?0:initial==='rossby'?Math.cos(2*a+b):initial==='jet'?2*Math.cos(3*b)+.15*Math.cos(4*a+b):1.4*Math.cos(2*a+b)+.85*Math.sin(a-3*b)+.65*Math.cos(3*a+2*b);
 }
 function invert(a){
 const re=a.slice(),im=new Float64Array(N),r=new Float64Array(n),s=new Float64Array(n);
 for(let y=0;y<n;y++){for(let x=0;x<n;x++){r[x]=re[y*n+x];s[x]=im[y*n+x]}fft(r,s);for(let x=0;x<n;x++){re[y*n+x]=r[x];im[y*n+x]=s[x]}}
 for(let x=0;x<n;x++){for(let y=0;y<n;y++){r[y]=re[y*n+x];s[y]=im[y*n+x]}fft(r,s);for(let y=0;y<n;y++){re[y*n+x]=r[y];im[y*n+x]=s[y]}}
 for(let p=0;p<N;p++){re[p]=p?re[p]/eigen[p]:0;im[p]=p?im[p]/eigen[p]:0}
 ifft2(re,im,n);return re;
 }
 function jacobian(a,b){
 const out=new Float64Array(N);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const p=idx(x,y),E=idx(x+1,y),W=idx(x-1,y),U=idx(x,y+1),D=idx(x,y-1),NE=idx(x+1,y+1),NW=idx(x-1,y+1),SE=idx(x+1,y-1),SW=idx(x-1,y-1);
 const j1=(a[E]-a[W])*(b[U]-b[D])-(a[U]-a[D])*(b[E]-b[W]);
 const j2=a[E]*(b[NE]-b[SE])-a[W]*(b[NW]-b[SW])-a[U]*(b[NE]-b[NW])+a[D]*(b[SE]-b[SW]);
 const j3=b[U]*(a[NE]-a[NW])-b[D]*(a[SE]-a[SW])-b[E]*(a[NE]-a[SE])+b[W]*(a[NW]-a[SW]);
 out[p]=(j1+j2+j3)/(12*h2);
 }return out;
 }
 function rhs(a){
 const psi=invert(a),j=nonlinear?jacobian(psi,a):null,out=new Float64Array(N);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const p=idx(x,y),E=idx(x+1,y),W=idx(x-1,y),U=idx(x,y+1),D=idx(x,y-1);
 out[p]=-(j?j[p]:0)-beta*(psi[E]-psi[W])/(2*h)+nu*(a[E]+a[W]+a[U]+a[D]-4*a[p])/h2-drag*a[p]+force[p];
 }return out;
 }
 function diagnostics(){
 const psi=invert(z),u=new Float64Array(N),v=new Float64Array(N);let energy=0,enstrophy=0,mean=0,maxSpeed=0,maxRate=0,residual=0;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const p=idx(x,y),E=idx(x+1,y),W=idx(x-1,y),U=idx(x,y+1),D=idx(x,y-1);
 u[p]=-(psi[U]-psi[D])/(2*h);v[p]=(psi[E]-psi[W])/(2*h);
 energy-=psi[p]*z[p]/(2*N);enstrophy+=z[p]*z[p]/(2*N);mean+=z[p]/N;
 maxSpeed=Math.max(maxSpeed,Math.hypot(u[p],v[p]));maxRate=Math.max(maxRate,(Math.abs(u[p])+Math.abs(v[p]))/h);
 residual=Math.max(residual,Math.abs((psi[E]+psi[W]+psi[U]+psi[D]-4*psi[p])/h2-z[p]));
 }return {psi,u,v,energy,enstrophy,mean,maxSpeed,maxRate,residual,time,steps,lastDt,lastCFL};
 }
 function step(request=.03){
 if(!Number.isFinite(request)||request<=0)throw Error('invalid time step');
 const d=diagnostics(),dt=Math.min(request,.05,.25/Math.max(1e-12,d.maxRate),.2*h2/Math.max(1e-12,nu),.25/Math.max(1e-12,Math.abs(beta)+drag));
 const add=(a,b,k)=>Float64Array.from(a,(v,i)=>v+k*b[i]);
 const a=rhs(z),b=rhs(add(z,a,dt/2)),c=rhs(add(z,b,dt/2)),e=rhs(add(z,c,dt));
 const next=Float64Array.from(z,(v,i)=>v+dt*(a[i]+2*b[i]+2*c[i]+e[i])/6);
 if(!next.every(Number.isFinite))throw Error('nonfinite vorticity; step rejected');
 z.set(next);time+=dt;steps++;lastDt=dt;lastCFL=dt*d.maxRate;return dt;
 }
 return {n,h,z,invert,jacobian,rhs,diagnostics,step};
}
