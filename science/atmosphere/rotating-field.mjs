// Linear rotating shallow-water equations, periodic square f-plane.
// Exact time evolution of each retained Fourier mode. Odd grids avoid Nyquist ambiguity.
export const G=9.80665,OMEGA=7.292115e-5;
function transform(a,n,sign){const b=new Float64Array(a.length),o=new Float64Array(a.length),cs=new Float64Array(n*n),sn=cs.slice();for(let k=0;k<n;k++)for(let j=0;j<n;j++){const q=sign*2*Math.PI*k*j/n;cs[k*n+j]=Math.cos(q);sn[k*n+j]=Math.sin(q)}
 for(let y=0;y<n;y++)for(let k=0;k<n;k++){let r=0,i=0;for(let x=0;x<n;x++){const p=2*(y*n+x),c=cs[k*n+x],s=sn[k*n+x];r+=a[p]*c-a[p+1]*s;i+=a[p]*s+a[p+1]*c}b[2*(y*n+k)]=r;b[2*(y*n+k)+1]=i}
 const scale=sign<0?1/(n*n):1;
 for(let x=0;x<n;x++)for(let k=0;k<n;k++){let r=0,i=0;for(let y=0;y<n;y++){const p=2*(y*n+x),c=cs[k*n+y],s=sn[k*n+y];r+=b[p]*c-b[p+1]*s;i+=b[p]*s+b[p+1]*c}o[2*(k*n+x)]=r*scale;o[2*(k*n+x)+1]=i*scale}return o}
export function rotatingField({n=41,length=1000000,H=100,latitude=45,initial}={}){
 if(!Number.isInteger(n)||n<9||n>65||n%2===0||![length,H,latitude].every(Number.isFinite)||length<1e5||length>4e6||H<10||H>1000||Math.abs(latitude)>90||typeof initial!=='function')throw RangeError('Invalid periodic field');
 const c=Math.sqrt(G*H),f=2*OMEGA*Math.sin(latitude*Math.PI/180),dx=length/n,nn=n*n,raw=Array.from({length:3},()=>new Float64Array(2*nn));let initialMax=0;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=initial(x*dx-length/2,y*dx-length/2);if(!a||![a.u,a.v,a.eta].every(Number.isFinite))throw Error('Invalid initial field');initialMax=Math.max(initialMax,Math.abs(a.eta/H),Math.hypot(a.u,a.v)/c);raw[0][2*(y*n+x)]=a.u;raw[1][2*(y*n+x)]=a.v;raw[2][2*(y*n+x)]=c*a.eta/H}
 if(initialMax>.1)throw RangeError('Initial perturbations exceed linear reference amplitude');
 const seed=raw.map(a=>transform(a,n,-1)),modes=Array.from({length:nn},(_,i)=>{const k=i%n,l=Math.floor(i/n),kx=2*Math.PI*(k<=n/2?k:k-n)/length,ky=2*Math.PI*(l<=n/2?l:l-n)/length;return {kx,ky,a:c*kx,b:c*ky,w:Math.hypot(f,c*kx,c*ky)}});
 // A(u,v,q)=(fv-i c kx q,-fu-i c ky q,-i c(kx u+ky v)), q=c eta/H.
 function apply(z,a,b){const [ur,ui,vr,vi,qr,qi]=z;return [f*vr+a*qi,f*vi-a*qr,-f*ur+b*qi,-f*ui-b*qr,a*ui+b*vi,-a*ur-b*vr]}
 function diagnostics(fields){let mean=0,energy=0,peak=0,peakSpeed=0;for(let i=0;i<nn;i++){const u=fields.u[i],v=fields.v[i],h=fields.eta[i];mean+=h;energy+=.5*H*(u*u+v*v)+.5*G*h*h;peak=Math.max(peak,Math.abs(h));peakSpeed=Math.max(peakSpeed,Math.hypot(u,v))}return {mean:mean/nn,energy:energy/nn,peak,peakSpeed}}
 function at(t){if(!Number.isFinite(t)||Math.abs(t)>172800)throw RangeError('Time outside ±48h');const out=seed.map(a=>a.slice());let pvError=0;
 for(let i=0;i<nn;i++){const {kx,ky,a,b,w}=modes[i],p=2*i;if(w===0)continue;const z=seed.flatMap(s=>[s[p],s[p+1]]),d=apply(z,a,b),dd=apply(d,a,b),s=Math.sin(w*t)/w,q=2*(Math.sin(w*t/2)/w)**2,zz=z.map((v,j)=>v+s*d[j]+q*dd[j]);for(let j=0;j<3;j++){out[j][p]=zz[2*j];out[j][p+1]=zz[2*j+1]}const dr=zz[0]-z[0],di=zz[1]-z[1],er=zz[2]-z[2],ei=zz[3]-z[3],hr=zz[4]-z[4],hi=zz[5]-z[5];pvError=Math.max(pvError,Math.hypot(-kx*ei+ky*di-f*hr/c,kx*er-ky*dr-f*hi/c))}
 const inv=out.map(a=>transform(a,n,1));let imaginary=0;for(const a of inv)for(let i=1;i<a.length;i+=2)imaginary=Math.max(imaginary,Math.abs(a[i]));
 const fields={u:Float64Array.from({length:nn},(_,i)=>inv[0][2*i]),v:Float64Array.from({length:nn},(_,i)=>inv[1][2*i]),eta:Float64Array.from({length:nn},(_,i)=>inv[2][2*i]*H/c)};return {...fields,t,...diagnostics(fields),pvError,imaginary}
 }
 return {at,n,length,H,c,f,dx,deformationRadius:f===0?null:c/Math.abs(f)};
}
export function gaussianInitial(length,width,amplitude){if(![length,width,amplitude].every(Number.isFinite)||width<=0||length<=0)throw RangeError('Invalid Gaussian');return (x,y)=>{let eta=0;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)eta+=amplitude*Math.exp(-((x+i*length)**2+(y+j*length)**2)/(2*width**2));return {eta,u:0,v:0}}}
