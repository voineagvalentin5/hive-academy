import {sphericalReference} from './spherical-reference.mjs';
function sphericalChecks(sphericalReference){
 let assertions=0,maxResidual=0,maxFD=0,maxMass=0,maxNorm=0,maxKinetic=0;
 const check=(c,m)=>{assertions++;if(!c)throw Error(m)};
 for(const axis of [[0,0,1],[1,0,0],[1,2,3]])for(const U of [-20,0,20,38.6]){
  const m=sphericalReference({axis,U});let sum=0,kin=0;const n=24;
  for(let j=0;j<=n;j++){const z=-1+j*2/n,rad=Math.sqrt(Math.max(0,1-z*z));for(let i=0;i<2*n;i++){const q=2*Math.PI*i/(2*n),r=[rad*Math.cos(q),rad*Math.sin(q),z],a=m.at(r),res=Math.hypot(...a.residual);maxResidual=Math.max(maxResidual,res);check(res<1e-14,'gradient-wind balance');check(Math.abs(a.velocity.reduce((s,v,k)=>s+v*r[k],0))<1e-12,'tangent velocity');}}
  // Three-point Gauss-Legendre integration in z=sin(latitude), exact for these polynomial moments after longitude averaging.
  for(const [z,w] of [[-Math.sqrt(3/5),5/9],[0,8/9],[Math.sqrt(3/5),5/9]])for(let i=0;i<32;i++){const q=2*Math.PI*i/32,rad=Math.sqrt(1-z*z),a=m.at([rad*Math.cos(q),rad*Math.sin(q),z]);sum+=w*a.h/64;kin+=w*.5*a.h*a.velocity.reduce((s,v)=>s+v*v,0)/64;}
  const err=Math.abs(sum-m.meanDepth)/m.meanDepth,ke=Math.abs(kin-m.meanKinetic)/Math.max(1,Math.abs(m.meanKinetic));maxMass=Math.max(maxMass,err);maxKinetic=Math.max(maxKinetic,ke);check(err<1e-12,'mass quadrature');check(ke<1e-12,'kinetic integral');
  const r=[.6,.8,0],dt=1,p=m.rotate(r,dt),q=m.rotate(r,-dt),v=m.at(r).velocity;const fd=Math.hypot(...p.map((x,i)=>(x-q[i])*m.radius/(2*dt)-v[i]));maxFD=Math.max(maxFD,fd);check(fd<1e-7,'independent velocity derivative');const t=123456,back=m.rotate(m.rotate(r,t),-t),norm=Math.abs(Math.hypot(...back)-1);maxNorm=Math.max(maxNorm,norm);check(Math.hypot(...back.map((x,i)=>x-r[i]))<1e-12,'reversible trajectory');check(Math.abs(m.tracer(m.rotate(r,t),t,{center:r})-1)<1e-12,'tracer material invariance');if(U)check(Math.hypot(...m.rotate(r,m.period).map((x,i)=>x-r[i]))<1e-12,'one orbit return');
 }
 return {assertions,maxResidual,maxFD,maxMass,maxKinetic,maxNorm};
}
console.log(sphericalChecks(sphericalReference));
