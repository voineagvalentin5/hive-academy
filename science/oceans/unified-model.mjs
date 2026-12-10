import {momentumModel,GRAVITY,RHO} from './momentum-model.mjs';
import {density} from './thermohaline-model.mjs';
// Shared RK4 stages for linear free-surface momentum and conservative depth-mean tracers.
// Tracer inventories per cell area: (H+eta)*T and (H+eta)*S.
export function unifiedOcean(grid,options={}){
 const {densityFeedback=.1,restoreDays=0,freshening=0,tracers='gradient',...momentum}=options;
 if(![densityFeedback,restoreDays,freshening].every(Number.isFinite)||densityFeedback<0||densityFeedback>1||restoreDays<0||freshening<0||freshening>2||!['uniform','gradient'].includes(tracers))throw Error('invalid tracer parameters');
 const base=momentumModel(grid,momentum),initial=base.diagnostics(),N=grid.cells.length,E=grid.edges.length,area=base.area,section=base.section,mass=base.mass;
 const totalArea=area.reduce((s,x)=>s+x,0),H=Float64Array.from(grid.cells,c=>c.wet?c.H:0);
 const target=Float64Array.from(grid.cells,c=>27-28*Math.abs(c.lat)/90);
 let state=[initial.eta,initial.u,new Float64Array(N),new Float64Array(N)],seconds=0,steps=0,lastDt=0,lastCFL=0,heatInput=0,saltInput=0,windWork=0,dragLoss=0,densityWork=0;
 for(let i=0;i<N;i++)if(area[i]){const h=H[i]+state[0][i];state[2][i]=h*(tracers==='uniform'?10:target[i]);state[3][i]=h*(tracers==='uniform'?35:35.8-1.1*Math.abs(grid.cells[i].lat)/90)}
 const volume0=area.reduce((s,x,i)=>s+x*(H[i]+state[0][i]),0);
 const total=a=>a.reduce((s,x,i)=>s+x*area[i],0)/volume0;
 const heat0=total(state[2]),salt0=total(state[3]),energy0=initial.energy;
 function fields(a){
  const [eta,u,heat,salt]=a,T=new Float64Array(N),S=new Float64Array(N),rho=new Float64Array(N),depth=new Float64Array(N);
  for(let i=0;i<N;i++)if(area[i]){
   const h=H[i]+eta[i];if(!Number.isFinite(h)||h<.9*H[i]||h>1.1*H[i])throw Error('linear free-surface limit');
   depth[i]=h;T[i]=heat[i]/h;S[i]=salt[i]/h;
   if(!Number.isFinite(T[i])||!Number.isFinite(S[i])||T[i]<-5||T[i]>45||S[i]<=0||S[i]>=50)throw Error('reference tracer range exceeded');
   rho[i]=density(T[i],S[i]);
  }return {T,S,rho,depth};
 }
 function rhs(a){
  const [eta,u]=a,{T,S,rho,depth}=fields(a),b=base.tendency(eta,u),dh=new Float64Array(N),ds=new Float64Array(N),out=new Float64Array(N);
  let heat=0,salt=0,buoyancy=0,maxRate=0;
  for(let k=0;k<E;k++){const e=grid.edges[k],i=e.a,j=e.b,q=section[k]*u[k],donor=q>=0?i:j;
   const ht=q*T[donor],st=q*S[donor];dh[i]-=ht/area[i];dh[j]+=ht/area[j];ds[i]-=st/area[i];ds[j]+=st/area[j];out[donor]+=Math.abs(q)/(area[donor]*depth[donor]);
   // Approximate depth-averaged hydrostatic horizontal density-gradient acceleration.
   const accel=-densityFeedback*GRAVITY*Math.min(H[i],H[j])*(rho[j]-rho[i])/(2*RHO*e.distance);
   b.dv[k]+=accel;buoyancy+=mass[k]*u[k]*accel/totalArea;
  }
  for(let i=0;i<N;i++)if(area[i]){
   const h=restoreDays?depth[i]*(target[i]-T[i])/(restoreDays*86400):0;
   const s=-depth[i]*freshening/(365*86400)*Math.max(0,(Math.abs(grid.cells[i].lat)-30)/60);
   dh[i]+=h;ds[i]+=s;heat+=h*area[i]/volume0;salt+=s*area[i]/volume0;
   maxRate=Math.max(maxRate,out[i]+(restoreDays?1/(restoreDays*86400):0));
  }
  return {d:[b.dh,b.dv,dh,ds],heat,salt,buoyancy,work:b.work,loss:b.loss,maxRate};
 }
 const add=(a,b,k)=>a.map((v,j)=>Float64Array.from(v,(x,i)=>x+k*b.d[j][i]));
 function step(request=600){
  if(!Number.isFinite(request)||request<=0)throw Error('invalid step');
  const a=rhs(state);let dt=Math.min(request,base.stableDt,900,.2/Math.max(1e-12,a.maxRate)),b,c,d,next,rate;
  for(let tries=0;tries<16;tries++){
   b=rhs(add(state,a,dt/2));c=rhs(add(state,b,dt/2));d=rhs(add(state,c,dt));
   rate=Math.max(a.maxRate,b.maxRate,c.maxRate,d.maxRate);
   if(dt*rate>.2){dt*=.5;continue}
   next=state.map((v,j)=>Float64Array.from(v,(x,i)=>x+dt*(a.d[j][i]+2*b.d[j][i]+2*c.d[j][i]+d.d[j][i])/6));break;
  }
  if(!next)throw Error('tracer CFL bound not satisfied');
  fields(next);if(next[1].some(v=>!Number.isFinite(v)||Math.abs(v)>20))throw Error('momentum validity limit');
  const integrate=k=>dt*(a[k]+2*b[k]+2*c[k]+d[k])/6;
  heatInput+=integrate('heat');saltInput+=integrate('salt');densityWork+=integrate('buoyancy');windWork+=integrate('work');dragLoss+=integrate('loss');state=next;seconds+=dt;steps++;lastDt=dt;lastCFL=dt*rate;return dt;
 }
 function diagnostics(){
  const [eta,u,heat,salt]=state,{T,S,rho,depth}=fields(state),ux=new Float64Array(N),uy=new Float64Array(N),cx=new Uint16Array(N),cy=new Uint16Array(N);
  let energy=0,peakSpeed=0,maxEta=0,volume=0,peakSv=0;
  for(let k=0;k<E;k++){const e=grid.edges[k],v=e.axis===0?ux:uy,c=e.axis===0?cx:cy;for(const i of [e.a,e.b]){v[i]+=u[k];c[i]++}energy+=.5*mass[k]*u[k]**2/totalArea;peakSv=Math.max(peakSv,Math.abs(section[k]*u[k])/1e6)}
  for(let i=0;i<N;i++){if(cx[i])ux[i]/=cx[i];if(cy[i])uy[i]/=cy[i];peakSpeed=Math.max(peakSpeed,Math.hypot(ux[i],uy[i]));maxEta=Math.max(maxEta,Math.abs(eta[i]));energy+=.5*GRAVITY*area[i]*eta[i]**2/totalArea;volume+=area[i]*depth[i]}
  return {eta:eta.slice(),u:u.slice(),ux,uy,T,S,rho,depth,seconds,steps,lastDt,lastCFL,peakSpeed,peakSv,maxEta,volumeResidual:(volume-volume0)/volume0,heatResidual:total(heat)-heat0-heatInput,saltResidual:total(salt)-salt0-saltInput,heatInput,saltInput,energy,windWork,dragLoss,densityWork,energyResidual:energy-energy0-windWork+dragLoss-densityWork};
 }
 return {grid,step,diagnostics};
}
