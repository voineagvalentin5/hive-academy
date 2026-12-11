// Finite-depth linear gravity waves in a locally uniform horizontal current.
// One-way coupling only: no radiation-stress feedback or breaking closure.
export const G=9.80665;
export function intrinsic(k,H){if(!Number.isFinite(k)||k<=0||!Number.isFinite(H)||H<=0)throw Error('Invalid dispersion state');return Math.sqrt(G*k*Math.tanh(k*H))}
export function groupSpeed(k,H){const s=intrinsic(k,H),x=k*H;return .5*s/k*(1+(x>350?0:2*x/Math.sinh(2*x)))}
export function dispersion(k,H,U=0){return intrinsic(k,H)+k*U}
// Follow the incident, positive ground-group-speed branch. Negative current can block waves.
export function waveNumber(omega,H,U=0){
 if(![omega,H,U].every(Number.isFinite)||omega<=0||H<=0||Math.abs(U)>5)throw Error('Invalid wave inputs');
 let lo=1e-10,hi=Math.max(omega**2/G,omega/Math.sqrt(G*H),1e-6);
 if(U<0&&Math.sqrt(G*H)+U<=0)return null;
 for(let i=0;i<100;i++){
   if(groupSpeed(hi,H)+U<=0){let a=lo,b=hi;for(let j=0;j<64;j++){const m=(a+b)/2;if(groupSpeed(m,H)+U>0)a=m;else b=m}hi=(a+b)/2;if(dispersion(hi,H,U)<=omega)return null;break}
   if(dispersion(hi,H,U)>=omega)break;lo=hi;hi*=1.3;if(i===99)throw Error('Dispersion bracket failed')
 }
 for(let i=0;i<70;i++){const m=(lo+hi)/2;if(dispersion(m,H,U)<omega)lo=m;else hi=m}
 const k=(lo+hi)/2;return {k,sigma:intrinsic(k,H),cg:groupSpeed(k,H),groundCg:groupSpeed(k,H)+U,wavelength:2*Math.PI/k};
}
// Steady 1D action flux E/sigma*(cg+U), with fixed absolute frequency.
export function waveTransect(period,height,stations){
 if(!(period>0&&height>=0)||!Array.isArray(stations)||stations.length<1)throw Error('Invalid transect');
 const omega=2*Math.PI/period,initial=waveNumber(omega,stations[0].depth,stations[0].current);
 if(!initial)return stations.map(s=>({...s,blocked:true}));
 const flux=height**2*initial.groundCg/initial.sigma;let blocked=false;
 return stations.map(s=>{const q=blocked?null:waveNumber(omega,s.depth,s.current);if(!q||q.groundCg<=1e-8){blocked=true;return {...s,blocked:true}}const h=Math.sqrt(flux*q.sigma/q.groundCg);return {...s,...q,height:h,blocked:false,steepness:h/q.wavelength,actionFlux:h*h*q.groundCg/q.sigma}})
}
// Deterministic directional wave set for real-time rendering. Constant current is
// exact phase advection for linear modes; amplitudes are illustrative sea state.
export function seaModes({wind=10,depth=1000,east=0,north=0,direction=.5,count=12}={}){
 if(![wind,depth,east,north,direction].every(Number.isFinite)||wind<0||wind>25||depth<2||Math.hypot(east,north)>5||!Number.isInteger(count)||count<1||count>24)throw Error('Invalid sea state');
 return Array.from({length:count},(_,i)=>{const angle=direction+.64*Math.sin(i*2.39996),lambda=(5+65*(1-i/count)**2)*(Math.max(2,wind)/10),k=2*Math.PI/lambda,dx=Math.cos(angle),dz=-Math.sin(angle),a=wind===0?0:Math.min(.11/k,.38*(wind/10)**2/(1+i*.36)),sigma=intrinsic(k,depth),omega=sigma+k*(east*dx-north*dz);return {dx,dz,k,a,sigma,omega,phase:i*2.399963}});
}
export function surfaceAt(modes,x,z,t){let height=0,dx=0,dz=0;for(const m of modes){const q=m.k*(m.dx*x+m.dz*z)-m.omega*t+m.phase;height+=m.a*Math.sin(q);dx+=m.a*m.k*m.dx*Math.cos(q);dz+=m.a*m.k*m.dz*Math.cos(q)}return {height,dx,dz}}
