import {momentumModel,GRAVITY,RHO} from './momentum-model.mjs';
import {density as linearDensity} from './thermohaline-model.mjs';
import {potentialDensity,CP0,SA_REF,thermoSpec} from './seawater-thermo.mjs';
import {referenceProfile,hydrostaticColumns,pressureFace} from './hydrostatic-reference.mjs';
import {mixingParameters,columnMixing} from './vertical-mixing.mjs';
// Experimental weakly nonlinear extension of V16. Active hydrostatic density terms,
// variable layer face transports and reconstructed upwind velocity advection.
// Linear-reference mechanical energy is a diagnostic, not total nonlinear energy.
export function activeOcean(grid,options={}){
 const {jump=2,rotation=1,wind=.06,dragDays=5,shearDays=10,mixDays=180,initial='internal',amplitude=1,active=true,nonlinear=true,initialData=null,forcing=null,convection=false,pressureReference=null,mixingMode='legacy',mixingOptions={},eos='linear',referenceTracerKind=null}=options;
 if(![jump,rotation,wind,dragDays,shearDays,mixDays,amplitude].every(Number.isFinite)||jump<=0||jump>10||rotation<0||rotation>2||Math.abs(wind)>1||dragDays<0||dragDays>100||shearDays<0||mixDays<0||amplitude<0||amplitude>5||!['internal','surface','rest','uniform','data'].includes(initial))throw Error('invalid stratified parameters');
 if(!['linear','teos-sigma0'].includes(eos))throw Error('Invalid equation of state');
 const teos=eos==='teos-sigma0',density=teos?potentialDensity:linearDensity;
 if(teos&&(initial!=='data'||initialData?.tracerKind!=='CT_SA'))throw Error('TEOS mode requires explicitly normalized CT_SA initialization');
 if(!teos&&initialData?.tracerKind==='CT_SA')throw Error('CT_SA input requires TEOS mode');
 if(teos&&pressureReference&&referenceTracerKind!=='CT_SA_sigma0')throw Error('TEOS pressure reference requires CT_SA_sigma0 density provenance');
 if(!['legacy','richardson'].includes(mixingMode))throw Error('Invalid mixing mode');
 const mixingParams=mixingParameters(mixingOptions);
 const profile=pressureReference===null?null:referenceProfile(pressureReference);
 const N=grid.cells.length,E=grid.edges.length,gp=GRAVITY*jump/RHO,area=Float64Array.from(grid.cells,c=>c.wet?c.area:0),A=area.reduce((s,x)=>s+x,0);
 const H=[Float64Array.from(grid.cells,c=>c.wet?c.upper:0),Float64Array.from(grid.cells,c=>c.wet?c.deep:0)];
 const layers=H.map((h,l)=>momentumModel({...grid,cells:grid.cells.map((c,i)=>({...c,H:h[i]}))},{rotation,windEast:l||forcing?0:wind,windNorth:0,dragDays:l?dragDays:0}));
 const section=layers.map(m=>m.section),mass=layers.map(m=>m.mass),state0=Array.from({length:8},(_,i)=>new Float64Array(i===2||i===3?E:N));
 let state=state0,seconds=0,steps=0,lastDt=0,lastCFL=0,work=0,loss=0,activeWork=0,nonlinearWork=0,heatInput=0,saltInput=0;
 for(let i=0;i<N;i++)if(area[i]){
 const c=grid.cells[i],p=amplitude*Math.exp(-((c.i/Math.max(1,grid.nx-1)-.42)**2+(c.j/Math.max(1,grid.ny-1)-.5)**2)/.025);
 if(initial==='internal'){state[0][i]=-p;state[1][i]=p}else if(initial==='surface')state[0][i]=p;
 for(let l=0;l<2;l++){const h=H[l][i]+state[l][i],T=initial==='uniform'?10:l?4:25-20*Math.abs(c.lat)/90,S=initial==='uniform'?35:l?35:34.8;state[4+l][i]=h*T;state[6+l][i]=h*S}
 }
 if(initial==='data'){
 if(!initialData||!['T','S','u'].every(k=>Array.isArray(initialData[k])&&initialData[k].length===2))throw Error('Initial data required');
 for(let l=0;l<2;l++){if(initialData.T[l].length!==N||initialData.S[l].length!==N||initialData.u[l].length!==E)throw Error('Initial data shape mismatch');for(let i=0;i<N;i++)if(area[i]){const t=initialData.T[l][i],s=initialData.S[l][i];if(!Number.isFinite(t)||!Number.isFinite(s)||t< -5||t>45||s<=0||s>=50)throw Error('Invalid initial tracer');state[4+l][i]=H[l][i]*t;state[6+l][i]=H[l][i]*s}for(let k=0;k<E;k++){const v=initialData.u[l][k];if(!Number.isFinite(v)||Math.abs(v)>5)throw Error('Invalid initial velocity');state[2+l][k]=v}}
 }
 const V0=H.map((h,l)=>h.reduce((s,x,i)=>s+area[i]*(x+state[l][i]),0)),V=V0[0]+V0[1],sum=a=>a.reduce((s,x,i)=>s+area[i]*x,0);
 const heat0=(sum(state[4])+sum(state[5]))/V,salt0=(sum(state[6])+sum(state[7]))/V;
 const shear=shearDays?1/(shearDays*86400):0,mix=mixDays?1/(mixDays*86400):0;
 const dtBound=Math.min(...layers.map(m=>m.stableDt))*.5;
 let convectiveEvents=0;
 // Claude's conservative whole-column convective adjustment, only on accepted states.
 function adjust(s){let events=0;if(!convection)return events;for(let i=0;i<N;i++)if(area[i]){const a=H[0][i]+s[0][i],b=H[1][i]+s[1][i];if(density(s[4][i]/a,s[6][i]/a)-density(s[5][i]/b,s[7][i]/b)<=1e-10)continue;for(const [u,l] of [[4,5],[6,7]]){const total=s[u][i]+s[l][i];s[u][i]=a*total/(a+b);s[l][i]=total-s[u][i]}events++}return events}
 function fields(s){const h=[new Float64Array(N),new Float64Array(N)],T=h.map(a=>a.slice()),S=h.map(a=>a.slice()),rho=h.map(a=>a.slice());
 for(let l=0;l<2;l++)for(let i=0;i<N;i++)if(area[i]){const d=H[l][i]+s[l][i];if(!Number.isFinite(d)||Math.abs(s[l][i])>.15*H[l][i])throw Error('linear layer thickness limit');h[l][i]=d;T[l][i]=s[4+l][i]/d;S[l][i]=s[6+l][i]/d;if(!Number.isFinite(T[l][i])||!Number.isFinite(S[l][i])||T[l][i]<-5||T[l][i]>45||S[l][i]<=0||S[l][i]>=50)throw Error('tracer range exceeded');rho[l][i]=density(T[l][i],S[l][i])}
 const reduced=Float64Array.from(rho[0],(x,i)=>area[i]?(active?GRAVITY*(rho[1][i]-x)/RHO:gp):0);if(convection){for(let i=0;i<N;i++)if(reduced[i]<0)reduced[i]=0}else if(active&&reduced.some(x=>x< -1e-10))throw Error('Density inversion outside stable two-layer model; reset or reduce forcing');return {h,T,S,rho,reduced}}
 function energy(s){let e=0;for(let i=0;i<N;i++)e+=.5*area[i]*(GRAVITY*(s[0][i]+s[1][i])**2+gp*s[1][i]**2);for(let l=0;l<2;l++)for(let k=0;k<E;k++)e+=.5*mass[l][k]*s[2+l][k]**2;return e/A}
 const energy0=energy(state);fields(state);convectiveEvents+=adjust(state);fields(state);
 function rhs(s,time){
 const f=fields(s),columns=active&&profile?hydrostaticColumns(grid,f,profile):null,eta=Float64Array.from(s[0],(x,i)=>x+s[1][i]),b=layers.map((m,l)=>m.tendency(eta,s[2+l])),d=[b[0].dh,b[1].dh,b[0].dv,b[1].dv,...Array.from({length:4},()=>new Float64Array(N))],out=H.map(a=>new Float64Array(N));
 const mixing=mixingMode==='richardson'?columnMixing(grid,f,s.slice(2,4),mixingParams):null;
 const linearDH=[d[0].slice(),d[1].slice()];let loss=b[0].loss+b[1].loss,maxRate=0,activePower=0,nonlinearPower=0,externalWork=0,heat=0,salt=0;const atm=forcing?forcing.sample(time):null;
 const cx=new Uint16Array(N),cy=new Uint16Array(N),vel=H.map(()=>[new Float64Array(N),new Float64Array(N)]),adv=H.map(()=>[new Float64Array(N),new Float64Array(N)]);
 if(nonlinear){for(let k=0;k<E;k++){const e=grid.edges[k],count=e.axis?cy:cx;for(const i of [e.a,e.b]){count[i]++;for(let l=0;l<2;l++)vel[l][e.axis][i]+=s[2+l][k]}}for(let i=0;i<N;i++)for(let l=0;l<2;l++){if(cx[i])vel[l][0][i]/=cx[i];if(cy[i])vel[l][1][i]/=cy[i]}}
 for(let k=0;k<E;k++){const e=grid.edges[k],i=e.a,j=e.b;
 if(atm){const accel=atm[e.axis]/(RHO*Math.min(H[0][i],H[0][j]));d[2][k]+=accel;externalWork+=mass[0][k]*s[2][k]*accel/A;}
 const delta=(a)=>a[j]-a[i],avg=(a)=>(a[i]+a[j])/2,inv=1/e.distance;
 const lowerReference=-gp*delta(s[1])*inv;d[3][k]+=lowerReference;
 if(active){
  // Local layer-averaged Boussinesq hydrostatic density-gradient terms.
  // Interface slope uses anomaly relative to rest geometry (terrain-following approximation).
  const upper=columns?pressureFace(columns,i,j,0,GRAVITY,RHO,e.distance):-GRAVITY/RHO*.5*avg(f.h[0])*delta(f.rho[0])*inv;
  const lower=columns?pressureFace(columns,i,j,1,GRAVITY,RHO,e.distance)-lowerReference:-GRAVITY/RHO*(avg(f.h[0])*delta(f.rho[0])+.5*avg(f.h[1])*delta(f.rho[1]))*inv-avg(f.reduced)*delta(s[1])*inv-lowerReference;
  d[2][k]+=upper;d[3][k]+=lower;
  activePower+=(mass[0][k]*s[2][k]*upper+mass[1][k]*s[3][k]*lower)/A;
 }
 const rate=mixing?.[i]?Math.max(0,.5*(mixing[i].momentumRate+mixing[j].momentumRate)):shear;
 if(mixing)maxRate=Math.max(maxRate,rate);const kappa=rate*mass[0][k]*mass[1][k]/(mass[0][k]+mass[1][k]),du=s[2][k]-s[3][k];d[2][k]-=kappa*du/mass[0][k];d[3][k]+=kappa*du/mass[1][k];loss+=kappa*du*du/A;
 for(let l=0;l<2;l++){const q0=section[l][k]*s[2+l][k],q=nonlinear?e.width*Math.min(f.h[l][i],f.h[l][j])*s[2+l][k]:q0,donor=q>=0?i:j,receiver=q>=0?j:i;
 if(nonlinear){const dq=q-q0;d[l][i]-=dq/area[i];d[l][j]+=dq/area[j];
  // Advective velocity form: incoming upwind transport of velocity differences.
  for(let axis=0;axis<2;axis++)adv[l][axis][receiver]+=Math.abs(q)*(vel[l][axis][donor]-vel[l][axis][receiver])/(area[receiver]*f.h[l][receiver]);
 }
 out[l][donor]+=Math.abs(q)/(area[donor]*f.h[l][donor]);
 for(const [offset,field] of [[4,f.T],[6,f.S]]){const flux=q*field[l][donor];d[offset+l][i]-=flux/area[i];d[offset+l][j]+=flux/area[j]}}
 }
 for(let i=0;i<N;i++)if(area[i]){if(atm){const ht=atm[2]/(RHO*(teos?CP0:3990)),st=-(teos?SA_REF:35)*atm[3]/86400;d[4][i]+=ht;d[6][i]+=st;heat+=ht*area[i]/V;salt+=st*area[i]/V}const exchange=mixing?mixing[i].exchange:mix*Math.min(f.h[0][i],f.h[1][i]);for(const [offset,field] of [[4,f.T],[6,f.S]]){const flux=exchange*(field[1][i]-field[0][i]);d[offset][i]+=flux;d[offset+1][i]-=flux}for(let l=0;l<2;l++)maxRate=Math.max(maxRate,out[l][i]+(mixing?exchange*(1/f.h[0][i]+1/f.h[1][i]):exchange/f.h[l][i]))}
 if(nonlinear){
 for(let k=0;k<E;k++){const e=grid.edges[k];for(let l=0;l<2;l++){const a=.5*(adv[l][e.axis][e.a]+adv[l][e.axis][e.b]);d[2+l][k]+=a;nonlinearPower+=mass[l][k]*s[2+l][k]*a/A}}
 for(let i=0;i<N;i++)if(area[i])nonlinearPower+=area[i]*(GRAVITY*eta[i]*((d[0][i]-linearDH[0][i])+(d[1][i]-linearDH[1][i]))+gp*s[1][i]*(d[1][i]-linearDH[1][i]))/A;
 }
 return {d,work:b[0].work+b[1].work+externalWork,loss,maxRate,activePower,nonlinearPower,heat,salt};
 }
 const add=(s,a,dt)=>s.map((v,j)=>Float64Array.from(v,(x,i)=>x+dt*a.d[j][i]));
 function step(request=600){
 if(!Number.isFinite(request)||request<=0)throw Error('invalid step');
 if(forcing&&seconds>=forcing.duration-1e-8)throw Error('Forcing coverage ended');const a=rhs(state,seconds);let dt=Math.min(request,forcing?forcing.duration-seconds:Infinity,dtBound,900,.2/Math.max(1e-12,a.maxRate),.2/Math.max(1e-12,mixingMode==='legacy'?shear:0));let next,b,c,d,rate;
 for(let i=0;i<16;i++){b=rhs(add(state,a,dt/2),seconds+dt/2);c=rhs(add(state,b,dt/2),seconds+dt/2);d=rhs(add(state,c,dt),seconds+dt);rate=Math.max(a.maxRate,b.maxRate,c.maxRate,d.maxRate);if(dt*rate>.2){dt*=.5;continue}next=state.map((v,j)=>Float64Array.from(v,(x,k)=>x+dt*(a.d[j][k]+2*b.d[j][k]+2*c.d[j][k]+d.d[j][k])/6));break}
 if(!next)throw Error('CFL bound');fields(next);const events=adjust(next);fields(next);if(next[2].some(v=>!Number.isFinite(v)||Math.abs(v)>20)||next[3].some(v=>!Number.isFinite(v)||Math.abs(v)>20))throw Error('velocity limit');
 const integrate=k=>dt*(a[k]+2*b[k]+2*c[k]+d[k])/6;work+=integrate('work');loss+=integrate('loss');heatInput+=integrate('heat');saltInput+=integrate('salt');activeWork+=integrate('activePower');nonlinearWork+=integrate('nonlinearPower');state=next;convectiveEvents+=events;seconds+=dt;steps++;lastDt=dt;lastCFL=dt*rate;return dt;
 }
 function diagnostics(){
 const f=fields(state),eta=Float64Array.from(state[0],(x,i)=>x+state[1][i]),ux=H.map(a=>new Float64Array(N)),uy=H.map(a=>new Float64Array(N)),cx=new Uint16Array(N),cy=new Uint16Array(N);
 let peakShear=0,peakSpeed=0,maxInterface=0,maxEta=0;
 for(let k=0;k<E;k++){const e=grid.edges[k],v=e.axis===0?ux:uy,c=e.axis===0?cx:cy;for(const i of [e.a,e.b]){c[i]++;for(let l=0;l<2;l++)v[l][i]+=state[2+l][k]}peakShear=Math.max(peakShear,Math.abs(state[2][k]-state[3][k]))}
 for(let i=0;i<N;i++){for(let l=0;l<2;l++){if(cx[i])ux[l][i]/=cx[i];if(cy[i])uy[l][i]/=cy[i];peakSpeed=Math.max(peakSpeed,Math.hypot(ux[l][i],uy[l][i]))}maxInterface=Math.max(maxInterface,Math.abs(state[1][i]));maxEta=Math.max(maxEta,Math.abs(eta[i]))}
 const en=energy(state),mixing=mixingMode==='richardson'?columnMixing(grid,f,state.slice(2,4),mixingParams):null;
 const mixingStats=mixing?{maxK:Math.max(...mixing.filter(Boolean).map(c=>c.K)),maxNu:Math.max(...mixing.filter(Boolean).map(c=>c.nu)),minRi:mixing.reduce((v,c)=>c&&Number.isFinite(c.ri)?Math.min(v,c.ri):v,Infinity),enhancedColumns:mixing.filter(c=>c&&c.K>mixingParams.backgroundK+1e-12).length}:null;if(mixingStats&&!Number.isFinite(mixingStats.minRi))mixingStats.minRi=null;
 return {...f,eta,interface:state[1].slice(),u:state.slice(2,4).map(a=>a.slice()),ux,uy,seconds,steps,lastDt,lastCFL,dtBound,gp,peakShear,peakSpeed,maxInterface,maxEta,layerResidual:H.map((h,l)=>(sum(f.h[l])-V0[l])/V0[l]),heatInput,saltInput,heatResidual:(sum(state[4])+sum(state[5]))/V-heat0-heatInput,saltResidual:(sum(state[6])+sum(state[7]))/V-salt0-saltInput,energy:en,energy0,work,loss,activeWork,nonlinearWork,active,nonlinear,convection,convectiveEvents,mixingMode,mixingStats,eos,tracerKind:teos?'CT_SA':'legacy',thermodynamics:teos?thermoSpec:null,pressureMode:profile?'reference-anomaly':'legacy',energyResidual:en-energy0-work+loss-activeWork-nonlinearWork};
 }
 return {grid,step,diagnostics};
}
