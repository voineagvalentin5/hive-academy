// Conservative nonlinear rotating shallow water, periodic local f-plane.
// First-order Rusanov spatial fluxes, SSP RK2, exact split Coriolis rotation.
import {G,OMEGA} from './rotating-field.mjs';
export function nonlinearField({n=41,length=1e6,H=100,latitude=45,initial,cfl=.35}={}){
 if(!Number.isInteger(n)||n<16||n>160||![length,H,latitude,cfl].every(Number.isFinite)||length<1e5||length>4e6||H<10||H>1000||Math.abs(latitude)>90||cfl<=0||cfl>.45||typeof initial!=='function')throw RangeError('Invalid nonlinear configuration');
 const nn=n*n,dx=length/n,f=2*OMEGA*Math.sin(latitude*Math.PI/180),c=Math.sqrt(G*H);
 let state=new Float64Array(nn*3),time=0,steps=0,lastCFL=0;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=initial(i*dx-length/2,j*dx-length/2),h=H+a.eta;if(![h,a.u,a.v].every(Number.isFinite)||h<.25*H||h>2*H||Math.hypot(a.u,a.v)>c)throw Error('Invalid initial state');state.set([h,h*a.u,h*a.v],3*(j*n+i))}
 function totals(s){let mass=0,mx=0,my=0,energy=0,minH=Infinity,maxH=0,peakSpeed=0;for(let k=0;k<s.length;k+=3){const h=s[k],m=s[k+1],v=s[k+2];if(!(h>0)||![h,m,v].every(Number.isFinite))throw Error('Nonpositive or nonfinite state');mass+=h;mx+=m;my+=v;energy+=(m*m+v*v)/(2*h)+.5*G*(h-H)**2;minH=Math.min(minH,h);maxH=Math.max(maxH,h);peakSpeed=Math.max(peakSpeed,Math.hypot(m,v)/h)}return {mass:mass/nn,mx:mx/nn,my:my/nn,energy:energy/nn,minH,maxH,peakSpeed}}
 const initialTotals=totals(state);
 function rotate(s,dt){const a=Math.cos(f*dt),b=Math.sin(f*dt);for(let i=0;i<s.length;i+=3){const x=s[i+1],y=s[i+2];s[i+1]=a*x+b*y;s[i+2]=a*y-b*x}return s}
 function rate(s){let ax=0,ay=0;for(let i=0;i<s.length;i+=3){const h=s[i];if(!(h>0)||!Number.isFinite(s[i+1])||!Number.isFinite(s[i+2]))throw Error('Invalid layer state');const c=Math.sqrt(G*h);ax=Math.max(ax,Math.abs(s[i+1]/h)+c);ay=Math.max(ay,Math.abs(s[i+2]/h)+c)}return (ax+ay)/dx}
 function rhs(s){const d=new Float64Array(s.length);function edge(a,b,axis){const h=s[a],k=s[b],u=s[a+1]/h,v=s[a+2]/h,U=s[b+1]/k,V=s[b+2]/k,va=axis?v:u,vb=axis?V:U,alpha=Math.max(Math.abs(va)+Math.sqrt(G*h),Math.abs(vb)+Math.sqrt(G*k)),pa=.5*G*h*h,pb=.5*G*k*k;
 const fa=[h*va,s[a+1]*va+(axis?0:pa),s[a+2]*va+(axis?pa:0)],fb=[k*vb,s[b+1]*vb+(axis?0:pb),s[b+2]*vb+(axis?pb:0)];
 for(let i=0;i<3;i++){const q=.5*(fa[i]+fb[i]-alpha*(s[b+i]-s[a+i]))/dx;d[a+i]-=q;d[b+i]+=q}}
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=3*(j*n+i);edge(a,3*(j*n+(i+1)%n),0);edge(a,3*(((j+1)%n)*n+i),1)}return d}
 function advance(seconds){if(!Number.isFinite(seconds)||seconds<0||seconds>43200||time+seconds>172800)throw RangeError('Time outside integration range');const end=time+seconds;while(time<end-1e-8){let dt=Math.min(end-time,cfl/rate(state)),accepted=false;for(let trial=0;trial<16;trial++){const a=rotate(state.slice(),dt/2),r=rate(a);if(dt*r>cfl){dt*=.5;continue}const d=rhs(a),b=a.map((v,i)=>v+dt*d[i]);if(b.some((v,i)=>!Number.isFinite(v)||(i%3===0&&v<=0))){dt*=.5;continue}const r2=rate(b);if(dt*r2>cfl){dt*=.5;continue}const e=rhs(b),next=rotate(a.map((v,i)=>.5*(v+b[i]+dt*e[i])),dt/2);if(next.some((v,i)=>!Number.isFinite(v)||(i%3===0&&v<=0))){dt*=.5;continue}state=next;lastCFL=dt*Math.max(r,r2);time+=dt;steps++;accepted=true;break}if(!accepted)throw Error('Step rejected: positivity/CFL')}return diagnostics()}
 function diagnostics(){const a=totals(state),u=new Float64Array(nn),v=u.slice(),eta=u.slice();for(let i=0;i<nn;i++){const h=state[3*i];u[i]=state[3*i+1]/h;v[i]=state[3*i+2]/h;eta[i]=h-H}const co=Math.cos(f*time),si=Math.sin(f*time),mx=co*initialTotals.mx+si*initialTotals.my,my=co*initialTotals.my-si*initialTotals.mx;return {...a,u,v,eta,time,steps,lastCFL,massError:(a.mass-initialTotals.mass)/initialTotals.mass,momentumError:Math.hypot(a.mx-mx,a.my-my),energyChange:initialTotals.energy?a.energy/initialTotals.energy-1:0}}
 return {n,length,H,f,c,dx,advance,diagnostics};
}
