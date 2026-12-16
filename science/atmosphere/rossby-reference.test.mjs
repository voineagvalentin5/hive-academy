import {rossbyReference} from './rossby-reference.mjs';
function validateRossby(rossbyReference){
 let count=0,maxEnergy=0,maxEnstrophy=0,maxPDE=0,maxFD=0;
 function check(condition,msg){count++;if(!condition)throw Error(msg);}
 for(const latitude of [-65,-45,-25,25,45,65])for(const H of [25,100,250])for(const betaScale of [0,1]){
  const a=rossbyReference({latitude,H,betaScale,modes:[{m:1,n:0,amplitude:1e4},{m:2,n:-1,amplitude:2e4,phase:.8},{m:0,n:3,amplitude:5000}]});
  for(const t of [0,86400,432000]){
   const z=a.grid(t,31),e=Math.abs(z.energy/a.exactEnergy-1),p=Math.abs(z.enstrophy/a.exactEnstrophy-1);maxEnergy=Math.max(maxEnergy,e);maxEnstrophy=Math.max(maxEnstrophy,p);maxPDE=Math.max(maxPDE,z.pdeResidual);
   check(e<1e-12,'Energy');check(p<1e-12,'Enstrophy');check(Math.abs(z.meanPV)<1e-15,'Mean PV');check(z.pdeResidual<1e-18,'PDE');
   const x=12345,y=-23456,dt=10,dx=10,qt=(a.point(x,y,t+dt).q-a.point(x,y,t-dt).q)/(2*dt),px=(a.point(x+dx,y,t).psi-a.point(x-dx,y,t).psi)/(2*dx);const fd=Math.abs(qt+a.beta*px);maxFD=Math.max(maxFD,fd);check(fd<1e-17,'Independent centered differences');
  }
  check(a.waves[0].omega<=0,'Westward phase');check(a.waves[2].omega===0,'Zonally symmetric stationary mode');
  if(betaScale===0)check(a.point(123,456,0).psi===a.point(123,456,9999).psi,'f-plane stationary');
 }
 const a=rossbyReference({modes:[{m:1,n:1,amplitude:1e4}]});const w=a.waves[0],t=86400;
 check(Math.abs(a.point(w.omega*t/w.k,0,t).psi-1e4)<1e-9,'Crest translation');
 const omega=(k,l)=>-a.beta*k/(k*k+l*l+a.D),eps=1e-10;
 check(Math.abs((omega(w.k+eps,w.l)-omega(w.k-eps,w.l))/(2*eps)-w.groupX)<1e-7,'Zonal group velocity');
 check(Math.abs((omega(w.k,w.l+eps)-omega(w.k,w.l-eps))/(2*eps)-w.groupY)<1e-7,'Meridional group velocity');
 let rejected=false;try{rossbyReference({latitude:0})}catch{rejected=true}check(rejected,'Equator rejected');
 rejected=false;try{rossbyReference({modes:[{m:12,n:0,amplitude:1}]}).grid(0,21)}catch{rejected=true}check(rejected,'Aliasing rejected');
 return {assertions:count,maxEnergy,maxEnstrophy,maxPDE,maxFD};
}
console.log('Rossby reference:',validateRossby(rossbyReference));
