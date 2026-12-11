// Exact linear quasi-geostrophic beta-plane modal reference. SI units.
export function rossbyReference({latitude=45,H=100,length=1e6,betaScale=1,modes=[{m:1,n:0,amplitude:1e5,phase:0}]}={}){
 const G=9.80665,Omega=7.292115e-5,R=6371000;
 if(![latitude,H,length,betaScale].every(Number.isFinite)||Math.abs(latitude)<20||Math.abs(latitude)>75||H<10||H>1000||length<1e5||length>2e6||betaScale<0||betaScale>1||!Array.isArray(modes)||!modes.length||modes.length>24)throw RangeError('Invalid midlatitude beta-plane configuration');
 const f=2*Omega*Math.sin(latitude*Math.PI/180),beta=betaScale*2*Omega*Math.cos(latitude*Math.PI/180)/R,Ld=Math.sqrt(G*H)/Math.abs(f),D=1/(Ld*Ld),seen=new Set();
 const waves=modes.map(({m,n,amplitude,phase=0})=>{
  if(!Number.isInteger(m)||!Number.isInteger(n)||m<0||m>12||Math.abs(n)>12||(m===0&&n<=0)||![amplitude,phase].every(Number.isFinite)||Math.abs(amplitude)>1e7||seen.has(`${m},${n}`))throw RangeError('Invalid or duplicate mode');
  seen.add(`${m},${n}`);const k=2*Math.PI*m/length,l=2*Math.PI*n/length,K=k*k+l*l+D,omega=-beta*k/K;
  return {m,n,k,l,amplitude,phase,K,omega,phaseSpeed:-beta/K,groupX:beta*(k*k-l*l-D)/(K*K),groupY:2*beta*k*l/(K*K)};
 });
 const maxRo=waves.reduce((s,w)=>s+Math.abs(w.amplitude)*(w.k*w.k+w.l*w.l)/Math.abs(f),0);
 const maxVariation=beta*length/(2*Math.abs(f));
 function point(x,y,t){if(![x,y,t].every(Number.isFinite)||Math.abs(t)>365*86400)throw RangeError('Invalid point/time');
  let psi=0,u=0,v=0,q=0,eta=0,qt=0,psix=0;
  for(const w of waves){const a=w.k*x+w.l*y-w.omega*t+w.phase,p=w.amplitude*Math.cos(a),s=w.amplitude*Math.sin(a);psi+=p;u+=w.l*s;v-=w.k*s;q-=w.K*p;qt-=w.K*w.omega*s;psix-=w.k*s;}
  eta=f*psi/G;return {psi,u,v,q,eta,qt,psix};
 }
 function grid(t,n=41){if(!Number.isInteger(n)||n<2*Math.max(...waves.map(w=>Math.max(w.m,Math.abs(w.n))))+1||n>160)throw RangeError('Grid would alias modes or exceeds limit');
  const psi=new Float64Array(n*n),u=psi.slice(),v=psi.slice(),q=psi.slice(),eta=psi.slice();let energy=0,enstrophy=0,mean=0,pdeResidual=0;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const z=point(i*length/n-length/2,j*length/n-length/2,t),p=j*n+i;psi[p]=z.psi;u[p]=z.u;v[p]=z.v;q[p]=z.q;eta[p]=z.eta;energy+=(z.u*z.u+z.v*z.v+D*z.psi*z.psi)/2;enstrophy+=z.q*z.q/2;mean+=z.q;pdeResidual=Math.max(pdeResidual,Math.abs(z.qt+beta*z.psix));}
  return {psi,u,v,q,eta,energy:energy/(n*n),enstrophy:enstrophy/(n*n),meanPV:mean/(n*n),pdeResidual,n,t};
 }
 const exactEnergy=waves.reduce((s,w)=>s+w.K*w.amplitude*w.amplitude/4,0),exactEnstrophy=waves.reduce((s,w)=>s+w.K*w.K*w.amplitude*w.amplitude/4,0);
 return {latitude,H,length,f,beta,Ld,D,waves,point,grid,exactEnergy,exactEnstrophy,maxRo,maxVariation};
}
