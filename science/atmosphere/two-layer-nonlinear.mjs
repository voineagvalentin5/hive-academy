// Nonlinear vector-invariant periodic collocated research reference. Smooth flows only.
export function twoLayerNonlinear({nx=32,ny=32,Lx=2e6,Ly=2e6,H1=4000,H2=4000,r=.8,g=9.80665,f=1e-4,initial}={}){
 if(![nx,ny].every(Number.isInteger)||nx<8||ny<8||nx>128||ny>128||![Lx,Ly,H1,H2,r,g,f].every(Number.isFinite)||Math.min(Lx,Ly,H1,H2,g)<=0||r<=0||r>=1)throw RangeError("Invalid nonlinear configuration");
 const N=nx*ny,dx=Lx/nx,dy=Ly/ny,area=dx*dy,E=new Int32Array(N),W=E.slice(),U=E.slice(),D=E.slice();
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=y*nx+x;E[i]=y*nx+(x+1)%nx;W[i]=y*nx+(x+nx-1)%nx;U[i]=((y+1)%ny)*nx+x;D[i]=((y+ny-1)%ny)*nx+x;}
 const state=new Float64Array(6*N);
 for(let i=0;i<N;i++){const q=initial?initial((i%nx+.5)*dx,(Math.floor(i/nx)+.5)*dy):[0,0,0,0,0,0];if(!q||q.length!==6||!Array.from(q).every(Number.isFinite))throw RangeError("Invalid initial field");for(let j=0;j<6;j++)state[j*N+i]=q[j];}
 const F=new Float64Array(6*N),Q=new Float64Array(2*N),K1=state.slice(),K2=state.slice(),K3=state.slice(),K4=state.slice(),tmp=state.slice(),trial=state.slice();
 function depth(a,l,i){return (l?H2:H1)+a[l*N+i]}
 function check(a){for(let i=0;i<N;i++)for(let l=0;l<2;l++)if(!(depth(a,l,i)>.05*(l?H2:H1))||!Number.isFinite(a[(2+l)*N+i])||!Number.isFinite(a[(4+l)*N+i]))throw RangeError("Nonpositive or nonfinite layer state");}
 check(state);
 function tendency(a,b=new Float64Array(6*N)){check(a);
 for(let l=0;l<2;l++)for(let i=0;i<N;i++){const h=depth(a,l,i),u=a[(2+l)*N+i],v=a[(4+l)*N+i],o=l*N,p=(2+l)*N,q=(4+l)*N;F[p+i]=h*u;F[q+i]=h*v;F[o+i]=.5*(u*u+v*v)+g*((l?r:1)*a[i]+a[N+i]);Q[o+i]=(f+(a[q+E[i]]-a[q+W[i]])/(2*dx)-(a[p+U[i]]-a[p+D[i]])/(2*dy))/h;}
 for(let l=0;l<2;l++)for(let i=0;i<N;i++){const o=l*N,p=(2+l)*N,q=(4+l)*N;b[o+i]=-(F[p+E[i]]-F[p+W[i]])/(2*dx)-(F[q+U[i]]-F[q+D[i]])/(2*dy);b[p+i]=Q[o+i]*F[q+i]-(F[o+E[i]]-F[o+W[i]])/(2*dx);b[q+i]=-Q[o+i]*F[p+i]-(F[o+U[i]]-F[o+D[i]])/(2*dy);}
 return b;}
 function energy(a){let s=0;for(let i=0;i<N;i++)s+=.5*area*(r*depth(a,0,i)*(a[2*N+i]**2+a[4*N+i]**2)+depth(a,1,i)*(a[3*N+i]**2+a[5*N+i]**2)+g*(r*a[i]**2+2*r*a[i]*a[N+i]+a[N+i]**2));return s;}
 function energyRate(a){const b=tendency(a);let s=0;for(let l=0;l<2;l++)for(let i=0;i<N;i++){const o=l*N,p=(2+l)*N,q=(4+l)*N;s+=(l?1:r)*area*(F[o+i]*b[o+i]+F[p+i]*b[p+i]+F[q+i]*b[q+i]);}return s;}
 const e0=energy(state);let time=0,steps=0,rejections=0;
 function limit(a){let speed=0;for(let i=0;i<N;i++)speed=Math.max(speed,Math.sqrt(g*(depth(a,0,i)+depth(a,1,i)))+Math.hypot(a[2*N+i],a[4*N+i])+Math.hypot(a[3*N+i],a[5*N+i]));return .25/(Math.abs(f)+speed*Math.hypot(1/dx,1/dy));}
 function diagnostics(){let minDepth=[Infinity,Infinity],meanThicknessAnomaly=[0,0],maxSpeed=0;for(let i=0;i<N;i++)for(let l=0;l<2;l++){minDepth[l]=Math.min(minDepth[l],depth(state,l,i));meanThicknessAnomaly[l]+=state[l*N+i]/N;maxSpeed=Math.max(maxSpeed,Math.hypot(state[(2+l)*N+i],state[(4+l)*N+i]));}return {time,steps,rejections,minDepth,meanThicknessAnomaly,maxSpeed,energy:energy(state),energyDrift:e0?energy(state)/e0-1:0,state:state.slice()};}
 function advance(seconds,{dt=Infinity}={}){if(!Number.isFinite(seconds)||seconds<0||seconds>86400||!(dt>0))throw RangeError("Invalid advance");const target=time+seconds;let count=0;while(time<target){if(++count>100000)throw Error("Step budget exhausted");let h=Math.min(dt,limit(state),target-time);for(let retry=0;;retry++){try{tendency(state,K1);for(let i=0;i<state.length;i++)tmp[i]=state[i]+h*.5*K1[i];tendency(tmp,K2);for(let i=0;i<state.length;i++)tmp[i]=state[i]+h*.5*K2[i];tendency(tmp,K3);for(let i=0;i<state.length;i++)tmp[i]=state[i]+h*K3[i];tendency(tmp,K4);for(let i=0;i<state.length;i++)trial[i]=state[i]+h*(K1[i]+2*K2[i]+2*K3[i]+K4[i])/6;check(trial);break;}catch(e){if(retry>=10)throw e;h*=.5;rejections++;}}state.set(trial);time+=h;steps++;}return diagnostics();}
 return {nx,ny,N,dx,dy,tendency,energy,energyRate,diagnostics,advance};
}
