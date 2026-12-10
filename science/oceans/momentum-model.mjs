// Linear rotating barotropic shallow water on V13 geographic cells and wet faces.
// Elevation at cell centers; normal velocities at internal faces; closed boundaries.
export const GRAVITY=9.80665, OMEGA=7.292115e-5, RHO=1025;
export function momentumModel(grid,options={}){
 const {rotation=1,dragDays=5,windEast=.06,windNorth=0,initial='rest',amplitude=.2,velocityScale=.15}=options;
 if(![rotation,dragDays,windEast,windNorth,amplitude,velocityScale].every(Number.isFinite)||rotation<0||rotation>2||dragDays<0||dragDays>100||Math.abs(windEast)>1||Math.abs(windNorth)>1||Math.abs(amplitude)>2||velocityScale<0||velocityScale>1||!['rest','pulse','snapshot','uniform'].includes(initial))throw Error('invalid momentum parameters');
 const N=grid.cells.length,E=grid.edges.length,eta=new Float64Array(N),u=new Float64Array(E),area=Float64Array.from(grid.cells,c=>c.wet?c.area:0),section=new Float64Array(E),mass=new Float64Array(E),wind=new Float64Array(E),inc=Array.from({length:N},()=>[]),pairs=[],waveRow=new Float64Array(N),rotRow=new Float64Array(E);
 const r=dragDays?1/(dragDays*86400):0;
 for(let k=0;k<E;k++){const e=grid.edges[k],a=grid.cells[e.a],b=grid.cells[e.b],H=Math.min(a.H,b.H);
 if(!a.wet||!b.wet||!(e.width>0&&e.distance>0&&a.area>0&&b.area>0&&H>0))throw Error('invalid wet face');
 section[k]=e.width*H;mass[k]=section[k]*e.distance;wind[k]=(e.axis===0?windEast:windNorth)/(RHO*H);
 inc[e.a].push(k);inc[e.b].push(k);waveRow[e.a]+=GRAVITY*section[k]/(e.distance*a.area);waveRow[e.b]+=GRAVITY*section[k]/(e.distance*b.area);
 if(initial==='snapshot'&&Number.isFinite(e.observed))u[k]=velocityScale*e.observed;
 }
 // Skew-adjoint interpolation of Coriolis in the face-mass metric.
 for(let i=0;i<N;i++){const c=grid.cells[i],f=rotation*2*OMEGA*Math.sin(c.lat*Math.PI/180);
 const east=inc[i].filter(k=>grid.edges[k].axis===0),north=inc[i].filter(k=>grid.edges[k].axis===1);
 for(const a of east)for(const b of north){const w=f*.25,ab=w*Math.sqrt(mass[b]/mass[a]),ba=-w*Math.sqrt(mass[a]/mass[b]);pairs.push({a,b,ab,ba});rotRow[a]+=Math.abs(ab);rotRow[b]+=Math.abs(ba)}
 if(c.wet)eta[i]=initial==='uniform'?amplitude:initial==='pulse'?amplitude*Math.exp(-((c.i/(grid.nx-1)-.42)**2+(c.j/(grid.ny-1)-.5)**2)/.025):0;
 }
 const totalArea=area.reduce((s,x)=>s+x,0);if(!totalArea||!E)throw Error('empty basin');
 const waveBound=Math.sqrt(2*Math.max(...waveRow)),rotationBound=Math.max(...rotRow),stableDt=.3/Math.max(1e-12,waveBound+rotationBound+r);
 let seconds=0,steps=0,lastDt=0,windWork=0,dragLoss=0;
 const volume=h=>h.reduce((s,x,i)=>s+x*area[i],0)/totalArea;
 function energy(h,v){let pe=0,ke=0;for(let i=0;i<N;i++)pe+=.5*GRAVITY*area[i]*h[i]**2;for(let i=0;i<E;i++)ke+=.5*mass[i]*v[i]**2;return (pe+ke)/totalArea}
 const volume0=volume(eta),energy0=energy(eta,u);
 function tendency(h,v){
 const dh=new Float64Array(N),dv=new Float64Array(E);let work=0,loss=0;
 for(let k=0;k<E;k++){const e=grid.edges[k],q=section[k]*v[k];dh[e.a]-=q/area[e.a];dh[e.b]+=q/area[e.b];
 dv[k]=-GRAVITY*(h[e.b]-h[e.a])/e.distance+wind[k]-r*v[k];
 work+=mass[k]*v[k]*wind[k]/totalArea;loss+=mass[k]*r*v[k]*v[k]/totalArea;}
 for(const p of pairs){dv[p.a]+=p.ab*v[p.b];dv[p.b]+=p.ba*v[p.a]}
 return {dh,dv,work,loss};
 }
 const add=(a,b,k)=>Float64Array.from(a,(x,i)=>x+k*b[i]);
 function step(request=600){
 if(!Number.isFinite(request)||request<=0)throw Error('invalid step');
 const dt=Math.min(request,stableDt,1800),a=tendency(eta,u),b=tendency(add(eta,a.dh,dt/2),add(u,a.dv,dt/2)),c=tendency(add(eta,b.dh,dt/2),add(u,b.dv,dt/2)),d=tendency(add(eta,c.dh,dt),add(u,c.dv,dt));
 const nh=Float64Array.from(eta,(x,i)=>x+dt*(a.dh[i]+2*b.dh[i]+2*c.dh[i]+d.dh[i])/6),nv=Float64Array.from(u,(x,i)=>x+dt*(a.dv[i]+2*b.dv[i]+2*c.dv[i]+d.dv[i])/6);
 if(nh.some((x,i)=>!Number.isFinite(x)||(area[i]&&Math.abs(x)>.1*grid.cells[i].H))||nv.some(x=>!Number.isFinite(x)||Math.abs(x)>20))throw Error('linear validity limit exceeded; step rejected');
 eta.set(nh);u.set(nv);windWork+=dt*(a.work+2*b.work+2*c.work+d.work)/6;dragLoss+=dt*(a.loss+2*b.loss+2*c.loss+d.loss)/6;seconds+=dt;steps++;lastDt=dt;return dt;
 }
 function diagnostics(){
 const e=energy(eta,u),ux=new Float64Array(N),uy=new Float64Array(N),cx=new Uint16Array(N),cy=new Uint16Array(N);
 let peakSv=0,peakSpeed=0,maxEta=0;
 for(let k=0;k<E;k++){const f=grid.edges[k],a=f.axis===0?ux:uy,c=f.axis===0?cx:cy;for(const i of [f.a,f.b]){a[i]+=u[k];c[i]++}peakSv=Math.max(peakSv,Math.abs(section[k]*u[k])/1e6)}
 for(let i=0;i<N;i++){if(cx[i])ux[i]/=cx[i];if(cy[i])uy[i]/=cy[i];peakSpeed=Math.max(peakSpeed,Math.hypot(ux[i],uy[i]));maxEta=Math.max(maxEta,Math.abs(eta[i]))}
 return {eta:eta.slice(),u:u.slice(),ux,uy,seconds,steps,lastDt,stableDt,peakSpeed,peakSv,maxEta,meanEta:volume(eta),massResidual:volume(eta)-volume0,energy:e,energy0,windWork,dragLoss,energyResidual:e-energy0-windWork+dragLoss};
 }
 return {grid,step,diagnostics,tendency,section,mass,area,stableDt};
}
