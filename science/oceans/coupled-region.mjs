import {density} from './thermohaline-model.mjs';
import {EARTH_RADIUS} from './velocity-grid.mjs';
const D=Math.PI/180,DAY=86400;
export const REGIONS={atlantic:{west:-80,east:0,south:10,north:65},pacific:{west:140,east:220,south:5,north:60},indian:{west:25,east:115,south:-45,north:15},validation:{west:-60,east:-50,south:30,north:40}};
export function regionalGrid({nx=24,ny=16,region='atlantic',relief=null,velocity=null}={}){
 const b=REGIONS[region];if(!b||!Number.isInteger(nx)||!Number.isInteger(ny)||nx<3||ny<3||nx*ny>10000)throw Error('invalid regional grid');
 const dx=(b.east-b.west)/nx,dy=(b.north-b.south)/ny,cells=[],edges=[];
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
 const x=(i+.5)/nx,y=(j+.5)/ny,lat=b.south+(j+.5)*dy,lon=b.west+(i+.5)*dx;
 // The default basin is deliberately synthetic, not a geographic coastline.
 const synthetic=(x<.12+.07*Math.sin(5*y)||x>.9-.05*Math.cos(7*y)||((x-.56)**2+(y-.54)**2)<.023)?200:-800-3200*Math.sin(Math.PI*x)*Math.sin(Math.PI*y);
 const z=relief?relief.sample(lat,lon)?.[0]:synthetic,wet=Number.isFinite(z)&&z<=-50,H=wet?-z:0,upper=wet?Math.min(200,H/2):0,deep=H-upper;
 const area=EARTH_RADIUS**2*dx*D*(Math.sin((lat+dy/2)*D)-Math.sin((lat-dy/2)*D));
 cells.push({i,j,lat,lon,wet,H,upper,deep,area,known:Number.isFinite(z)});
 }
 function edge(a,b,axis){
 const A=cells[a],B=cells[b];if(!A.wet||!B.wet)return;
 const lat=(A.lat+B.lat)/2,lon=(A.lon+B.lon)/2,width=EARTH_RADIUS*D*(axis===0?dy:dx*Math.cos(lat*D)),distance=EARTH_RADIUS*D*(axis===0?dx*Math.cos(lat*D):dy);
 const sample=velocity?.sample(lat,lon),observed=sample?.[axis];
 edges.push({a,b,axis,width,distance,section:width*Math.min(A.upper,B.upper),observed:Number.isFinite(observed)?observed:null});
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*nx+i;if(i+1<nx)edge(a,a+1,0);if(j+1<ny)edge(a,a+nx,1)}
 const wet=cells.filter(c=>c.wet).length;if(wet<4||!edges.length)throw Error('Insufficient connected wet cells in selected region');
 return {nx,ny,region,b,cells,edges,wet,sourceRelief:!!relief,sourceVelocity:!!velocity,velocityEdges:edges.filter(e=>e.observed!==null).length};
}
export function coupledRegion(grid,options={}){
 const {coupling=.025,velocityScale=.15,mixingDays=180,restorationDays=90,freshening=0,initial='gradient'}=options;
 if(![coupling,velocityScale,mixingDays,restorationDays,freshening].every(Number.isFinite)||coupling<0||coupling>.2||velocityScale<0||velocityScale>1||mixingDays<0||restorationDays<0||freshening<0||freshening>2||!['gradient','uniform'].includes(initial))throw Error('invalid coupled parameters');
 const N=grid.cells.length,L=2*N,V=new Float64Array(L),T=new Float64Array(L),S=new Float64Array(L),target=new Float64Array(N);
 for(let i=0;i<N;i++){const c=grid.cells[i];if(!c.wet)continue;V[i]=c.area*c.upper;V[N+i]=c.area*c.deep;
 const f=Math.abs(c.lat)/90;target[i]=27-28*f;T[i]=initial==='uniform'?10:target[i];T[N+i]=initial==='uniform'?10:3+2*(1-f);S[i]=initial==='uniform'?35:35.8-1.1*f;S[N+i]=35}
 const totalV=V.reduce((s,x)=>s+x,0),weighted=a=>a.reduce((s,x,i)=>s+x*V[i]/totalV,0),h0=weighted(T),s0=weighted(S);
 let time=0,steps=0,heatInput=0,saltInput=0,lastDt=0,lastCFL=0;
 function tendency(t,s){
 const dT=new Float64Array(L),dS=new Float64Array(L),net=new Float64Array(L),out=new Float64Array(L),q=new Float64Array(grid.edges.length),vertical=new Float64Array(N),mix=new Float64Array(N),rho=Float64Array.from(t,(x,i)=>V[i]?density(x,s[i]):NaN);
 let heat=0,salt=0,maxRate=0,maxImbalance=0;
 function transport(a,b,rate){if(rate<0){[a,b]=[b,a];rate=-rate}if(!rate)return;net[a]-=rate;net[b]+=rate;out[a]+=rate;const h=rate*t[a],z=rate*s[a];dT[a]-=h;dT[b]+=h;dS[a]-=z;dS[b]+=z}
 function exchange(a,b,rate){if(!rate)return;out[a]+=rate;out[b]+=rate;const h=rate*(t[b]-t[a]),z=rate*(s[b]-s[a]);dT[a]+=h;dT[b]-=h;dS[a]+=z;dS[b]-=z}
 for(let k=0;k<grid.edges.length;k++){const e=grid.edges[k],a=e.a,b=e.b;
 const driven=coupling*(rho[b]-rho[a])*100000/e.distance,external=e.observed===null?0:velocityScale*e.observed;
 q[k]=(driven+external)*e.section*DAY;transport(a,b,q[k]);transport(N+a,N+b,-q[k]);}
 for(let i=0;i<N;i++){if(!V[i])continue;
 // Fixed layer volume: close horizontal upper divergence with vertical return.
 vertical[i]=-net[i];transport(N+i,i,vertical[i]);
 const unstable=rho[i]>rho[N+i],rate=mixingDays?Math.min(V[i],V[N+i])/mixingDays*(unstable?5:1):0;mix[i]=rate;exchange(i,N+i,rate);
 const h=restorationDays?V[i]*(target[i]-t[i])/restorationDays:0;
 // Virtual salt removal, strongest toward high absolute latitude; no volume addition.
 const z=-V[i]*freshening/365*Math.max(0,(Math.abs(grid.cells[i].lat)-30)/60);
 dT[i]+=h;dS[i]+=z;heat+=h/totalV;salt+=z/totalV;
 if(restorationDays)out[i]+=V[i]/restorationDays;
 }
 for(let i=0;i<L;i++)if(V[i]){maxImbalance=Math.max(maxImbalance,Math.abs(net[i])/V[i]);maxRate=Math.max(maxRate,out[i]/V[i]);dT[i]/=V[i];dS[i]/=V[i]}
 return {dT,dS,q,vertical,mix,rho,heat,salt,maxRate,maxImbalance};
 }
 function step(request=1){
 if(!Number.isFinite(request)||request<=0)throw Error('invalid time step');
 const a=tendency(T,S);let dt=Math.min(request,2,.35/Math.max(a.maxRate,1e-12)),b,mt,ms;
 for(let tries=0;tries<16;tries++){mt=Float64Array.from(T,(x,i)=>x+dt*a.dT[i]);ms=Float64Array.from(S,(x,i)=>x+dt*a.dS[i]);b=tendency(mt,ms);if(dt*b.maxRate<=.35+1e-12)break;dt*=.5;b=null}
 if(!b)throw Error('unable to satisfy stage CFL');
 const nt=Float64Array.from(T,(x,i)=>x+dt*(a.dT[i]+b.dT[i])/2),ns=Float64Array.from(S,(x,i)=>x+dt*(a.dS[i]+b.dS[i])/2);
 if(nt.some((x,i)=>V[i]&&(!Number.isFinite(x)||x< -5||x>45))||ns.some((x,i)=>V[i]&&(!Number.isFinite(x)||x<=0||x>=50)))throw Error('state outside reference EOS range; reduce forcing');
 T.set(nt);S.set(ns);heatInput+=dt*(a.heat+b.heat)/2;saltInput+=dt*(a.salt+b.salt)/2;time+=dt;steps++;lastDt=dt;lastCFL=dt*Math.max(a.maxRate,b.maxRate);return dt;
 }
 function diagnostics(){
 const d=tendency(T,S),heat=weighted(T),salt=weighted(S);let maxSv=0,maxVerticalSv=0;
 for(const q of d.q)maxSv=Math.max(maxSv,Math.abs(q)/DAY/1e6);for(const q of d.vertical)maxVerticalSv=Math.max(maxVerticalSv,Math.abs(q)/DAY/1e6);
 return {...d,T:T.slice(),S:S.slice(),V:V.slice(),time,steps,lastDt,lastCFL,heat,salt,heatResidual:heat-h0-heatInput,saltResidual:salt-s0-saltInput,maxSv,maxVerticalSv};
 }
 return {step,diagnostics,grid};
}
