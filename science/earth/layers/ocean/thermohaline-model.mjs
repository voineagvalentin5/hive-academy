// Vendored unchanged from the Ocean Dynamics Atlas (science/oceans/thermohaline-model.mjs), branch ocean-dynamics-atlas @ 7e46bd2 (PR #38). See UPSTREAM.md.
// Four well-mixed boxes: low-latitude surface, high-latitude surface,
// high-latitude deep, low-latitude deep. Idealized Stommel-like overturning closure.
// Volumes in 10^15 m^3, time in Julian years, flow in Sv (10^6 m^3/s).
export const SV_YEAR=.0315576, VOLUMES=Object.freeze([10,5,30,45]);
export const RHO0=1025, ALPHA=.0002, BETA=.00076, SREF=35;
export const density=(T,S)=>RHO0*(1-ALPHA*(T-10)+BETA*(S-SREF));
const weighted=(a)=>a.reduce((s,x,i)=>s+x*VOLUMES[i],0);
export function thermohalineModel(options={}){
 const {strength=12,mixing=2,thermal=5,freshwater=.15,warmTarget=24,coldTarget=3,
 initialT=[22,5,4,6],initialS=[35.6,35,34.9,35.1]}=options;
 if(![strength,mixing,thermal,freshwater,warmTarget,coldTarget].every(Number.isFinite)||strength<0||strength>30||mixing<0||mixing>20||thermal<0||thermal>20||Math.abs(freshwater)>2||warmTarget< -2||warmTarget>35||coldTarget< -2||coldTarget>35)throw RangeError('unsupported parameters');
 if(initialT.length!==4||initialS.length!==4||!initialT.every(x=>Number.isFinite(x)&&x>=-2&&x<=40)||!initialS.every(x=>Number.isFinite(x)&&x>0&&x<50))throw RangeError('invalid initial state');
 const T=Float64Array.from(initialT),S=Float64Array.from(initialS);
 const heat0=weighted(T),salt0=weighted(S);let time=0,steps=0,heatInput=0,saltInput=0,lastDt=0;
 const flow=(t=T,s=S)=>strength*(density(t[1],s[1])-density(t[0],s[0]));
 function tendency(t,s){
  const q=flow(t,s),dT=new Float64Array(4),dS=new Float64Array(4);
  // Advective transport follows a closed ring, reversing the donor when q changes sign.
  const exchange=(a,b,r)=>{const k=r*SV_YEAR,ht=k*(t[b]-t[a]),st=k*(s[b]-s[a]);dT[a]+=ht;dT[b]-=ht;dS[a]+=st;dS[b]-=st};
  for(let i=0;i<4;i++){const j=(i+1)%4,donor=q>=0?i:j,receiver=q>=0?j:i,k=Math.abs(q)*SV_YEAR;dT[donor]-=k*t[donor];dT[receiver]+=k*t[donor];dS[donor]-=k*s[donor];dS[receiver]+=k*s[donor]}
  exchange(0,3,mixing);exchange(1,2,mixing);
  const h0=thermal?VOLUMES[0]*(warmTarget-t[0])/thermal:0,h1=thermal?VOLUMES[1]*(coldTarget-t[1])/thermal:0;
  dT[0]+=h0;dT[1]+=h1;
  // Virtual salt flux, equal and opposite: fixed volume, no explicit freshwater mass.
  const salt=freshwater*SV_YEAR*SREF;dS[0]+=salt;dS[1]-=salt;
  for(let i=0;i<4;i++){dT[i]/=VOLUMES[i];dS[i]/=VOLUMES[i]}
  return {dT,dS,q,heat:h0+h1,salt:0};
 }
 function step(request=.1){
  if(!Number.isFinite(request)||request<=0)throw RangeError('invalid step');
  const d=tendency(T,S),maxRate=(Math.abs(d.q)+mixing)*SV_YEAR/Math.min(...VOLUMES)+(thermal?1/thermal:0),dt=Math.min(request,.25,.2/Math.max(maxRate,1e-12));
  // SSP RK2 (Heun), same external flux quadrature for the budget.
  const midT=Float64Array.from(T,(x,i)=>x+dt*d.dT[i]),midS=Float64Array.from(S,(x,i)=>x+dt*d.dS[i]),e=tendency(midT,midS);
  const nextT=Float64Array.from(T,(x,i)=>x+dt*(d.dT[i]+e.dT[i])/2),nextS=Float64Array.from(S,(x,i)=>x+dt*(d.dS[i]+e.dS[i])/2);
  if(!nextT.every(x=>Number.isFinite(x)&&x>=-5&&x<=45)||!nextS.every(x=>Number.isFinite(x)&&x>0&&x<50))throw Error('state outside linear EOS teaching range; reduce forcing or reset');
  T.set(nextT);S.set(nextS);heatInput+=dt*(d.heat+e.heat)/2;saltInput+=dt*(d.salt+e.salt)/2;time+=dt;steps++;lastDt=dt;return dt;
 }
 function diagnostics(){
  const rho=Array.from(T,(x,i)=>density(x,S[i])),q=flow(),heat=weighted(T),salt=weighted(S);
  // Advective heat transport across the surface/deep latitude section (PW), fixed rho/cp.
  const heatTransport=q*1e6*RHO0*3990*(q>=0?T[0]-T[2]:T[1]-T[3])/1e15;
  return {T:Array.from(T),S:Array.from(S),rho,q,heatTransport,time,steps,lastDt,heat,salt,heatInput,saltInput,heatResidual:heat-heat0-heatInput,saltResidual:salt-salt0-saltInput,stratification:[rho[3]-rho[0],rho[2]-rho[1]]};
 }
 return {step,diagnostics,tendency};
}
