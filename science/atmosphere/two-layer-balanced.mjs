// Arbitrary-state spectral audit and exact discrete geostrophic initialization.
export function balancedState(s,upper,lower){
 if(Math.abs(s.f)<1e-12)throw RangeError("Geostrophic balance requires nonzero rotation");
 const {n,dx,g,r,f}=s,a=new Float64Array(6*n);
 for(let i=0;i<n;i++){a[i]=upper((i+.5)*dx);a[n+i]=lower((i+.5)*dx);}
 if(!Array.from(a).every(Number.isFinite))throw RangeError("Nonfinite profile");
 for(let i=0;i<n;i++){const j=(i+1)%n,dh1=a[j]-a[i],dh2=a[n+j]-a[n+i];a[4*n+i]=g*(dh1+dh2)/(dx*f);a[5*n+i]=g*(r*dh1+dh2)/(dx*f);}
 return a;
}
export function linearPV(s,a){
 const {n,dx,H1,H2,f}=s,p=new Float64Array(2*n);
 for(let l=0;l<2;l++)for(let i=0;i<n;i++){const m=(i+n-1)%n,H=l===0?H1:H2;p[l*n+i]=(a[(4+l)*n+i]-a[(4+l)*n+m])/dx-f*a[l*n+i]/H;}
 return p;
}
export function spectralReference(s,initial){
 const {n,dx,g,H1,H2,r,f}=s;
 if(n>256||initial.length!==6*n||!Array.from(initial).every(Number.isFinite))throw RangeError("Spectral audit supports finite states up to 256 cells");
 const fast=s.externalSpeed**2,slow=s.internalSpeed**2,gap=fast-slow,terms=[];
 for(let m=0;m<=Math.floor(n/2);m++){
 const angle=2*Math.PI*m/n,co=Array.from({length:n},(_,i)=>Math.cos(angle*i)),si=Array.from({length:n},(_,i)=>Math.sin(angle*i)),scale=(m===0||2*m===n?1:2)/n,field=new Float64Array(6*n);
 for(let l=0;l<6;l++){let a=0,b=0;for(let i=0;i<n;i++){a+=initial[l*n+i]*co[i];b+=initial[l*n+i]*si[i];}for(let i=0;i<n;i++)field[l*n+i]=scale*(a*co[i]+b*si[i]);}
 for(const c2 of [slow,fast]){
 const other=c2===fast?slow:fast,den=c2-other,A=new Float64Array(6*n);
 for(let l=0;l<3;l++)for(let i=0;i<n;i++){const j=2*l*n+i,k=j+n,fac1=l===0?1:H1,fac2=l===0?1:H2,x=field[j]*fac1,y=field[k]*fac2;A[j]=((g*H1-other)*x+g*H1*y)/den/fac1;A[k]=(g*r*H2*x+(g*H2-other)*y)/den/fac2;}
 const B=s.tendency(A),C=s.tendency(B),kd=2*Math.sin(Math.PI*m/n)/dx,omega=Math.sqrt(f*f+c2*kd*kd);
 terms.push({A,B,C,omega});
 }}
 return t=>{if(!Number.isFinite(t))throw RangeError("Invalid reference time");const a=new Float64Array(6*n);for(const {A,B,C,omega} of terms){const x=omega*t,b=omega?Math.sin(x)/omega:t,c=omega?2*(Math.sin(x/2)/omega)**2:.5*t*t;for(let i=0;i<a.length;i++)a[i]+=A[i]+b*B[i]+c*C[i];}return a;};
}
