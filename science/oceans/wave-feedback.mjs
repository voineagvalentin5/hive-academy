// Reduced periodic 1-D wave-action / radiation-stress shallow-water laboratory.
// Small-amplitude, slowly varying, unidirectional waves; not a coastal forecast.
// Conservative fluxes for depth, depth-integrated transport, wave action and crests.
import {G,intrinsic,groupSpeed} from './wave-current.mjs';
export function waveFeedback({n=128,length=4000,depth=30,period=8,height=1.5,current=.3,feedback=true,packet=.6,currentVariation=.12}={}){
 if(!Number.isInteger(n)||n<32||n>1024||![length,depth,period,height,current,packet,currentVariation].every(Number.isFinite)||length<1000||depth<5||depth>100||period<3||period>20||height<0||height>3||Math.abs(current)+Math.abs(currentVariation)>1.5||packet<0||packet>.9)throw Error('Invalid reduced wave-current configuration');
 const dx=length/n,rho=1025,omega=2*Math.PI/period;
 let a=1e-8,b=2;for(let i=0;i<70;i++){const k=(a+b)/2;if(intrinsic(k,depth)<omega)a=k;else b=k}
 const k0=(a+b)/2,A0=G*height*height/(8*omega);
 let state=new Float64Array(n*4),time=0,steps=0;for(let i=0;i<n;i++){const x=2*Math.PI*(i+.5)/n;state.set([depth,depth*(current+currentVariation*Math.cos(x)),A0*(1+packet*Math.cos(x-.8)),k0],4*i)}
 const totals=s=>{const q=[0,0,0,0];for(let i=0;i<n;i++)for(let j=0;j<4;j++)q[j]+=s[4*i+j]*dx;return q};
 const initial=totals(state);
 function cell(s,i){const [h,m,A,k]=s.subarray(4*i,4*i+4),u=m/h;if(!(h>2&&A>=0&&k>0&&Math.abs(u)<3))throw Error('Reduced wave-current state outside validity range');const sigma=intrinsic(k,h),cg=groupSpeed(k,h),E=A*sigma,S=E*(2*cg*k/sigma-.5),H=Math.sqrt(8*E/G);if(H*k/2>.22||cg+u<=0)throw Error('Steep or blocked wave outside reference regime');
 return {h,u,A,k,sigma,cg,E,S,H,flux:[m,m*u+.5*G*h*h+(feedback?S:0),(u+cg)*A,sigma+k*u],speed:Math.abs(u)+Math.sqrt(G*h)+cg}}
 function rhs(s){const q=Array.from({length:n},(_,i)=>cell(s,i)),f=new Float64Array(n*4),d=f.slice();for(let i=0;i<n;i++){const j=(i+1)%n,c=Math.max(q[i].speed,q[j].speed);for(let k=0;k<4;k++)f[4*i+k]=.5*(q[i].flux[k]+q[j].flux[k]-c*(s[4*j+k]-s[4*i+k]))}for(let i=0;i<n;i++)for(let k=0;k<4;k++)d[4*i+k]=(f[4*((i+n-1)%n)+k]-f[4*i+k])/dx;return {d,maxSpeed:Math.max(...q.map(c=>c.speed))}}
 function advance(seconds){if(!Number.isFinite(seconds)||seconds<0||seconds>600)throw Error('Invalid integration interval');const end=time+seconds;while(time<end-1e-9){const r=rhs(state),dt=Math.min(end-time,.18*dx/r.maxSpeed),first=state.map((v,i)=>v+dt*r.d[i]),r2=rhs(first);if(dt*r2.maxSpeed/dx>.22)throw Error('CFL bound exceeded');const next=state.map((v,i)=>.5*(v+first[i]+dt*r2.d[i]));for(let i=0;i<n;i++)cell(next,i);state=next;time+=dt;steps++}return diagnostics()}
 function diagnostics(){const q=Array.from({length:n},(_,i)=>cell(state,i)),now=totals(state);return {time,steps,x:q.map((_,i)=>(i+.5)*dx),surface:q.map(v=>v.h-depth),current:q.map(v=>v.u),height:q.map(v=>v.H),stress:q.map(v=>rho*v.S),wavelength:q.map(v=>2*Math.PI/v.k),residual:now.map((v,i)=>(v-initial[i])/Math.max(1,Math.abs(initial[i]))),feedback,depth}}
 return {advance,diagnostics};
}
