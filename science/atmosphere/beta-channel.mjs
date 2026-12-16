// Rotating shallow water: periodic longitude, reflecting latitude walls, variable Coriolis.
// First-order or minmod-limited MUSCL Rusanov spatial fluxes, SSP RK2, exact split Coriolis rotation.
import {G,OMEGA} from './rotating-field.mjs';
export function betaChannel({n=41,length=1e6,H=100,latitude=45,betaScale=1,initial,cfl=.35,order=1}={}){
 if(!Number.isInteger(n)||n<16||n>160||![length,H,latitude,cfl,betaScale].every(Number.isFinite)||length<1e5||length>4e6||H<10||H>1000||Math.abs(latitude)>75||Math.abs(latitude)<20||betaScale<0||betaScale>1||cfl<=0||cfl>.45||![1,2].includes(order)||typeof initial!=='function')throw RangeError('Invalid nonlinear configuration');
 const nn=n*n,dx=length/n,f=2*OMEGA*Math.sin(latitude*Math.PI/180),c=Math.sqrt(G*H);
 const beta=betaScale*2*OMEGA*Math.cos(latitude*Math.PI/180)/6371000,fs=Float64Array.from({length:n},(_,j)=>f+beta*((j+.5)*dx-length/2));
 if(beta*length/(2*Math.abs(f))>.3)throw RangeError('Local beta-plane extent exceeded');
 let state=new Float64Array(nn*3),time=0,steps=0,lastCFL=0,sourceX=0,sourceY=0,wallY=0;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=initial((i+.5)*dx-length/2,(j+.5)*dx-length/2),h=H+a.eta;if(![h,a.u,a.v].every(Number.isFinite)||h<.25*H||h>2*H||Math.hypot(a.u,a.v)>c)throw Error('Invalid initial state');state.set([h,h*a.u,h*a.v],3*(j*n+i))}
 function totals(s){let mass=0,mx=0,my=0,energy=0,minH=Infinity,maxH=0,peakSpeed=0;for(let k=0;k<s.length;k+=3){const h=s[k],m=s[k+1],v=s[k+2];if(!(h>0)||![h,m,v].every(Number.isFinite))throw Error('Nonpositive or nonfinite state');mass+=h;mx+=m;my+=v;energy+=(m*m+v*v)/(2*h)+.5*G*(h-H)**2;minH=Math.min(minH,h);maxH=Math.max(maxH,h);peakSpeed=Math.max(peakSpeed,Math.hypot(m,v)/h)}return {mass:mass/nn,mx:mx/nn,my:my/nn,energy:energy/nn,minH,maxH,peakSpeed}}
 const initialTotals=totals(state);
 function rotate(s,dt){let sx=0,sy=0;for(let i=0;i<s.length;i+=3){const a=Math.cos(fs[Math.floor(i/(3*n))]*dt),b=Math.sin(fs[Math.floor(i/(3*n))]*dt),x=s[i+1],y=s[i+2];s[i+1]=a*x+b*y;s[i+2]=a*y-b*x;sx+=s[i+1]-x;sy+=s[i+2]-y}return [sx/nn,sy/nn]}
 function rate(s){let ax=0,ay=0;for(let i=0;i<s.length;i+=3){const h=s[i];if(!(h>0)||!Number.isFinite(s[i+1])||!Number.isFinite(s[i+2]))throw Error('Invalid layer state');const c=Math.sqrt(G*h);ax=Math.max(ax,Math.abs(s[i+1]/h)+c);ay=Math.max(ay,Math.abs(s[i+2]/h)+c)}return (ax+ay)/dx}
 function rhs(s){
 const d=new Float64Array(s.length),sx=new Float64Array(s.length),sy=new Float64Array(s.length);let wall=0,ax=0,ay=0;
 const mm=(a,b)=>a*b>0?Math.sign(a)*Math.min(Math.abs(a),Math.abs(b)):0;
 if(order===2)for(let j=0;j<n;j++)for(let i=0;i<n;i++){const p=3*(j*n+i),w=3*(j*n+(i+n-1)%n),e=3*(j*n+(i+1)%n);
 for(let k=0;k<3;k++){const q=s[p+k],south=j===0?(k===2?-q:q):s[p-3*n+k],north=j===n-1?(k===2?-q:q):s[p+3*n+k];sx[p+k]=mm(q-s[w+k],s[e+k]-q);sy[p+k]=mm(q-south,north-q)}}
 function face(p,sl,sign){return [s[p]+sign*.5*sl[p],s[p+1]+sign*.5*sl[p+1],s[p+2]+sign*.5*sl[p+2]]}
 function flux(a,b,axis){const [h,m,v]=a,[k,M,V]=b,va=(axis?v:m)/h,vb=(axis?V:M)/k,alpha=Math.max(Math.abs(va)+Math.sqrt(G*h),Math.abs(vb)+Math.sqrt(G*k)),pa=.5*G*h*h,pb=.5*G*k*k;
 if(axis)ay=Math.max(ay,alpha);else ax=Math.max(ax,alpha);
 const fa=[h*va,m*va+(axis?0:pa),v*va+(axis?pa:0)],fb=[k*vb,M*vb+(axis?0:pb),V*vb+(axis?pb:0)];
 return fa.map((x,i)=>.5*(x+fb[i]-alpha*(b[i]-a[i]))/dx)}
 function edge(p,q,axis){const sl=axis?sy:sx,F=flux(face(p,sl,1),face(q,sl,-1),axis);for(let k=0;k<3;k++){d[p+k]-=F[k];d[q+k]+=F[k]}}
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const p=3*(j*n+i);edge(p,3*(j*n+(i+1)%n),0);if(j+1<n)edge(p,p+3*n,1);
 if(j===0||j===n-1){const sign=j===0?1:-1,a=face(p,sy,-sign),ghost=[a[0],a[1],-a[2]],F=sign===1?flux(ghost,a,1):flux(a,ghost,1);const q=sign*F[2];d[p+2]+=q;wall+=q}}
 return {d,wall:wall/nn,rate:(ax+ay)/dx}
 }
 function advance(seconds){if(!Number.isFinite(seconds)||seconds<0||seconds>86400||time+seconds>604800)throw RangeError('Time outside integration range');const end=time+seconds;while(time<end-1e-8){let dt=Math.min(end-time,cfl/rate(state)),accepted=false;for(let trial=0;trial<16;trial++){const a=state.slice(),p=rotate(a,dt/2),r=rate(a);if(dt*r>cfl){dt*=.5;continue}const d=rhs(a);if(!Number.isFinite(d.rate)||dt*d.rate>cfl*(1+1e-12)){dt*=.5;continue}const b=a.map((v,i)=>v+dt*d.d[i]);if(b.some((v,i)=>!Number.isFinite(v)||(i%3===0&&v<=0))){dt*=.5;continue}const r2=rate(b);if(dt*r2>cfl){dt*=.5;continue}const e=rhs(b);if(!Number.isFinite(e.rate)||dt*e.rate>cfl*(1+1e-12)){dt*=.5;continue}const next=a.map((v,i)=>.5*(v+b[i]+dt*e.d[i])),q=rotate(next,dt/2);if(next.some((v,i)=>!Number.isFinite(v)||(i%3===0&&v<=0))){dt*=.5;continue}state=next;sourceX+=p[0]+q[0];sourceY+=p[1]+q[1];wallY+=dt*.5*(d.wall+e.wall);lastCFL=dt*Math.max(r,r2,d.rate,e.rate);time+=dt;steps++;accepted=true;break}if(!accepted)throw Error('Step rejected: positivity/CFL')}return diagnostics()}
 function diagnostics(){const a=totals(state),u=new Float64Array(nn),v=u.slice(),eta=u.slice();for(let i=0;i<nn;i++){const h=state[3*i];u[i]=state[3*i+1]/h;v[i]=state[3*i+2]/h;eta[i]=h-H}return {...a,u,v,eta,time,steps,lastCFL,massError:(a.mass-initialTotals.mass)/initialTotals.mass,momentumError:Math.hypot(a.mx-initialTotals.mx-sourceX,a.my-initialTotals.my-sourceY-wallY),sourceX,sourceY,wallY,energyChange:initialTotals.energy?a.energy/initialTotals.energy-1:0}}
 return {n,length,H,f,beta,c,dx,order,advance,diagnostics};
}
