// R6 common-depth fixed z levels, partial bottom cells. Free surface changes only
// top-layer volume; vertical volume flux diagnosed from discrete continuity.
// Retain a separate reference solver rather than changing the two-layer equations.
import {GRAVITY,RHO,OMEGA} from './momentum-model.mjs';
import {density as linearDensity} from './thermohaline-model.mjs';
import {potentialDensity,CP0,SA_REF} from './seawater-thermo.mjs';
import {bulkMix,mixingParameters} from './vertical-mixing.mjs';
import {referenceProfile} from './hydrostatic-reference.mjs';
export const DEFAULT_DEPTHS=Object.freeze([0,10,30,60,100,200,350,600,1000,1500,2200,3200,4500,6000,8000,11000]);
export function verticalGrid(grid,depths=DEFAULT_DEPTHS,{minBottom=2}={}){
 if(!Array.isArray(depths)||depths.length<3||depths.length>65||depths[0]!==0||!depths.every((z,k)=>Number.isFinite(z)&&(!k||z>depths[k-1]))||!Number.isFinite(minBottom)||minBottom<=0)throw Error('Invalid vertical grid');
 const L=depths.length-1,N=grid.cells.length,E=grid.edges.length,h=new Float64Array(L*N),face=new Float64Array(L*E),levels=new Uint16Array(N),area=Float64Array.from(grid.cells,c=>c.wet?c.area:0);
 // Thin partial cells are explicitly rejected rather than silently removing water or moving depth interfaces.
 for(let i=0;i<N;i++)if(area[i]){const H=grid.cells[i].H;if(H>depths[L])throw Error('Depth grid does not cover seabed');for(let k=0;k<L;k++){const v=Math.max(0,Math.min(H,depths[k+1])-depths[k]);if(v>0&&v<minBottom)throw Error('Thin partial bottom cell; select compatible depth interfaces');h[k*N+i]=v;if(v>0)levels[i]=k+1}}
 for(let k=0;k<L;k++)for(let e=0;e<E;e++){const {a,b,width}=grid.edges[e];face[k*E+e]=width*Math.min(h[k*N+a],h[k*N+b])}
 return {grid,depths:[...depths],L,N,E,h,face,levels,area};
}
// Stable block merging (pool adjacent violators): conserve layer inventories,
// re-evaluate nonlinear density after each merge, including previously merged blocks.
export function convectiveColumn(h,T,S,eos=potentialDensity,tol=1e-10){
 const blocks=[];let merges=0;for(let k=0;k<h.length;k++){const v=h[k];if(!(v>0))throw Error('Invalid convective thickness');blocks.push({lo:k,hi:k,v,t:v*T[k],s:v*S[k],rho:eos(T[k],S[k])});
 while(blocks.length>1&&blocks.at(-2).rho>blocks.at(-1).rho+tol){const b=blocks.pop(),a=blocks.pop(),q={lo:a.lo,hi:b.hi,v:a.v+b.v,t:a.t+b.t,s:a.s+b.s};q.rho=eos(q.t/q.v,q.s/q.v);blocks.push(q);merges++}}
 const t=T.slice(),s=S.slice();for(const b of blocks)if(b.hi>b.lo)for(let k=b.lo;k<=b.hi;k++){t[k]=b.t/b.v;s[k]=b.s/b.v}
 return {T:t,S:s,merges,blocks:blocks.map(b=>[b.lo,b.hi])};
}
export function multilayerOcean(grid,{depths=DEFAULT_DEPTHS,minBottom=2,initialData=null,eos='linear',rotation=1,windEast=0,windNorth=0,dragDays=5,convection=true,mixing=false,mixingOptions={},forcing=null,pressureReference=null,referenceTracerKind=null}={}){
 const z=verticalGrid(grid,depths,{minBottom}),{L,N,E,h,face,levels,area}=z,n=L*N,m=L*E;
 if(!['linear','teos-sigma0'].includes(eos)||![rotation,windEast,windNorth,dragDays].every(Number.isFinite)||rotation<0||rotation>2||dragDays<0||Math.abs(windEast)>1||Math.abs(windNorth)>1)throw Error('Invalid multilayer options');
 const teos=eos==='teos-sigma0',density=teos?potentialDensity:linearDensity,p=mixingParameters(mixingOptions),profile=pressureReference?referenceProfile(pressureReference):null;
 if(teos&&profile&&referenceTracerKind!=='CT_SA_sigma0')throw Error('Require CT_SA_sigma0 reference provenance');
 if(initialData&&initialData.tracerKind!==(teos?'CT_SA':'legacy'))throw Error('Incorrect multilayer tracer convention');
 if(teos&&!initialData)throw Error('TEOS multilayer requires CT_SA initialization');
 if(initialData&&(!['T','S'].every(k=>initialData[k]?.length===n)||initialData.u?.length!==m||initialData.eta&&initialData.eta.length!==N))throw Error('Invalid multilayer initialization shape');
 let state=[new Float64Array(N),new Float64Array(m),new Float64Array(n),new Float64Array(n)],seconds=0,steps=0,events=0,lastDt=0,heatInput=0,saltInput=0;
 if(initialData?.eta)state[0].set(initialData.eta);
 const mass=Float64Array.from(face,(a,k)=>a*grid.edges[k%E].distance),inc=Array.from({length:N},()=>[]);
 for(let e=0;e<E;e++){const q=grid.edges[e];inc[q.a].push(e);inc[q.b].push(e)}
 const pairs=[],waveRow=new Float64Array(N),rotRow=new Float64Array(m);
 for(let k=0;k<L;k++)for(let e=0;e<E;e++)if(face[k*E+e]){const q=grid.edges[e],a=face[k*E+e];waveRow[q.a]+=GRAVITY*a/(area[q.a]*q.distance);waveRow[q.b]+=GRAVITY*a/(area[q.b]*q.distance)}
 for(let k=0;k<L;k++)for(let i=0;i<N;i++)if(area[i]){const f=rotation*2*OMEGA*Math.sin(grid.cells[i].lat*Math.PI/180)*.25;for(const e of inc[i])if(grid.edges[e].axis===0&&mass[k*E+e])for(const g of inc[i])if(grid.edges[g].axis===1&&mass[k*E+g]){const a=k*E+e,b=k*E+g,ab=f*Math.sqrt(mass[b]/mass[a]),ba=-f*Math.sqrt(mass[a]/mass[b]);pairs.push({a,b,ab,ba});rotRow[a]+=Math.abs(ab);rotRow[b]+=Math.abs(ba)}}
 const drag=dragDays?1/(dragDays*86400):0,dtBound=.25/Math.max(1e-12,Math.sqrt(2*Math.max(...waveRow))+rotRow.reduce((a,b)=>Math.max(a,b),0)+drag);
 const thickness=(s,k,i)=>h[k*N+i]+(k===0&&area[i]?s[0][i]:0);
 for(let k=0;k<L;k++)for(let i=0;i<N;i++){const j=k*N+i;if(!h[j])continue;const v=thickness(state,k,i),T=initialData?initialData.T[j]:10,S=initialData?initialData.S[j]:35;state[2][j]=v*T;state[3][j]=v*S}
 if(initialData)for(let j=0;j<m;j++){if(!Number.isFinite(initialData.u[j])||Math.abs(initialData.u[j])>5||!face[j]&&initialData.u[j]!==0)throw Error('Invalid wet/dry face initialization');state[1][j]=initialData.u[j]}
 function fields(s){const T=new Float64Array(n),S=T.slice(),rho=T.slice(),v=T.slice();for(let i=0;i<N;i++){if(!area[i]){if(s[0][i]!==0)throw Error('Dry surface anomaly');continue}if(!Number.isFinite(s[0][i])||Math.abs(s[0][i])>.2*h[i])throw Error('Surface displacement exceeds top-layer validity bound');for(let k=0;k<levels[i];k++){const j=k*N+i;v[j]=thickness(s,k,i);T[j]=s[2][j]/v[j];S[j]=s[3][j]/v[j];if(!Number.isFinite(T[j])||!Number.isFinite(S[j])||T[j]<-5||T[j]>45||S[j]<=0||S[j]>=50)throw Error('Tracer range');rho[j]=density(T[j],S[j])}}return {T,S,rho,v}}
 function adjust(s){if(!convection)return 0;const f=fields(s);let count=0;for(let i=0;i<N;i++)if(area[i]){const ids=Array.from({length:levels[i]},(_,k)=>k*N+i),c=convectiveColumn(ids.map(j=>f.v[j]),ids.map(j=>f.T[j]),ids.map(j=>f.S[j]),density);count+=c.merges;if(c.merges)ids.forEach((j,k)=>{s[2][j]=f.v[j]*c.T[k];s[3][j]=f.v[j]*c.S[k]})}return count}
 function total(a){let sum=0;for(let k=0;k<L;k++)for(let i=0;i<N;i++)sum+=area[i]*a[k*N+i];return sum}
 const V0=total(fields(state).v),T0=total(state[2]),S0=total(state[3]);events+=adjust(state);
 function rhs(s,time){const f=fields(s),d=s.map(a=>new Float64Array(a.length)),div=new Float64Array(n),out=new Float64Array(n),pressure=new Float64Array(n),anomaly=new Float64Array(n);let heat=0,salt=0,rate=0;
 const atm=forcing?forcing.sample(time):[windEast,windNorth,0,0];
 // Integrate density anomaly from common z interfaces; compare at midpoint of
 // actual common wet face. Partial bottom thickness never changes shared depth.
 for(let i=0;i<N;i++)if(area[i]){let p0=(f.rho[i]-RHO)*s[0][i];for(let k=0;k<levels[i];k++){const j=k*N+i,top=z.depths[k],bottom=top+h[j];anomaly[j]=f.rho[j]-(profile?profile.mean(k===0?-s[0][i]:top,bottom):RHO);pressure[j]=p0;p0+=anomaly[j]*h[j]}}
 for(let k=0;k<L;k++)for(let e=0;e<E;e++){const j=k*E+e;if(!face[j])continue;const q=grid.edges[e],a=k*N+q.a,b=k*N+q.b,depth=Math.min(h[a],h[b])*.5,pa=pressure[a]+anomaly[a]*depth,pb=pressure[b]+anomaly[b]*depth;
 d[1][j]=-GRAVITY*(s[0][q.b]-s[0][q.a]+(pb-pa)/RHO)/q.distance;
 if(k===0)d[1][j]+=atm[q.axis]/(RHO*Math.min(f.v[a],f.v[b]));
 if(k===Math.min(levels[q.a],levels[q.b])-1)d[1][j]-=drag*s[1][j];
 const transport=q.width*Math.min(f.v[a],f.v[b])*s[1][j];div[a]+=transport/area[q.a];div[b]-=transport/area[q.b];const donor=transport>=0?a:b;
 out[donor]+=Math.abs(transport)/area[transport>=0?q.a:q.b];
 for(const [off,tr] of [[2,f.T],[3,f.S]]){const F=transport*tr[donor];d[off][a]-=F/area[q.a];d[off][b]+=F/area[q.b]}
 }
 for(const q of pairs){d[1][q.a]+=q.ab*s[1][q.b];d[1][q.b]+=q.ba*s[1][q.a]}
 // Bottom-up upward flux W, with impermeable bottom. Interior volumes fixed.
 for(let i=0;i<N;i++)if(area[i]){let W=0;for(let k=levels[i]-1;k>0;k--){const j=k*N+i,a=j-N;W-=div[j];const donor=W>=0?j:a;out[donor]+=Math.abs(W);for(const [off,tr] of [[2,f.T],[3,f.S]]){const F=W*tr[donor];d[off][a]+=F;d[off][j]-=F}}
 d[0][i]=W-div[i];const ht=atm[2]/(RHO*(teos?CP0:3990)),st=-(teos?SA_REF:35)*atm[3]/86400;d[2][i]+=ht;d[3][i]+=st;heat+=area[i]*ht;salt+=area[i]*st;
 }
 if(mixing){for(let i=0;i<N;i++)if(area[i])for(let k=0;k<levels[i]-1;k++){const a=k*N+i,b=a+N;let du=0,dv=0,cx=0,cy=0;for(const e of inc[i])if(face[(k+1)*E+e]){const x=s[1][k*E+e]-s[1][(k+1)*E+e];if(grid.edges[e].axis){dv+=x;cy++}else{du+=x;cx++}}
 const mix=bulkMix(f.v[a],f.v[b],f.rho[a],f.rho[b],cx?du/cx:0,cy?dv/cy:0,p);out[a]+=mix.exchange;out[b]+=mix.exchange;for(const [off,tr] of [[2,f.T],[3,f.S]]){const F=mix.exchange*(tr[b]-tr[a]);d[off][a]+=F;d[off][b]-=F}}}
 for(let j=0;j<n;j++)if(h[j])rate=Math.max(rate,out[j]/f.v[j]);return {d,rate,heat,salt}}
 const add=(s,a,t)=>s.map((v,j)=>Float64Array.from(v,(x,i)=>x+t*a.d[j][i]));
 function step(request=600){if(!Number.isFinite(request)||request<=0)throw Error('Invalid step');if(forcing&&seconds>=forcing.duration-1e-8)throw Error('Forcing coverage ended');const a=rhs(state,seconds);let dt=Math.min(request,dtBound,900,forcing?forcing.duration-seconds:Infinity,.15/Math.max(a.rate,1e-12));let next,b,c,d;
 for(let tries=0;tries<16;tries++){try{b=rhs(add(state,a,dt/2),seconds+dt/2);c=rhs(add(state,b,dt/2),seconds+dt/2);d=rhs(add(state,c,dt),seconds+dt);if(dt*Math.max(a.rate,b.rate,c.rate,d.rate)>.15){dt*=.5;continue}next=state.map((v,j)=>Float64Array.from(v,(x,i)=>x+dt*(a.d[j][i]+2*b.d[j][i]+2*c.d[j][i]+d.d[j][i])/6));fields(next);if(next[1].some(x=>!Number.isFinite(x)||Math.abs(x)>20))throw Error('Velocity bound');break}catch(e){next=null;dt*=.5;if(tries===15)throw e}}
 if(!next)throw Error('Multilayer CFL bound');const count=adjust(next);fields(next);state=next;events+=count;heatInput+=dt*(a.heat+2*b.heat+2*c.heat+d.heat)/6;saltInput+=dt*(a.salt+2*b.salt+2*c.salt+d.salt)/6;seconds+=dt;steps++;lastDt=dt;return dt}
 function diagnostics(){const f=fields(state),max=a=>a.reduce((v,x)=>Math.max(v,Math.abs(x)),0);return {...f,eta:state[0].slice(),u:state[1].slice(),seconds,steps,lastDt,dtBound,L,N,E,eos,pressureMode:profile?'reference-anomaly':'common-z',convectiveMerges:events,peakFaceSpeed:max(state[1]),maxEta:max(state[0]),volumeResidual:(total(f.v)-V0)/V0,heatResidual:(total(state[2])-T0-heatInput)/V0,saltResidual:(total(state[3])-S0-saltInput)/V0,heatInput:heatInput/V0,saltInput:saltInput/V0}}
 return {geometry:z,step,diagnostics};
}
