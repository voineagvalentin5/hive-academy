// Independent Tessendorf-style spectral synthesis; CPU FFT, no Babylon dependency.
export function fft(re,im,inverse=false){
 const n=re.length;if(n<2||(n&(n-1))||im.length!==n)throw Error('power-of-two FFT required');
 for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let len=2;len<=n;len*=2){const angle=(inverse?2:-2)*Math.PI/len,wr=Math.cos(angle),wi=Math.sin(angle);
 for(let i=0;i<n;i+=len){let r=1,s=0;for(let j=0;j<len/2;j++){const a=i+j,b=a+len/2,x=re[b]*r-im[b]*s,y=re[b]*s+im[b]*r;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y;const nr=r*wr-s*wi;s=r*wi+s*wr;r=nr}}}
 if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}
}
export function ifft2(re,im,n){
 const a=new Float64Array(n),b=new Float64Array(n);
 for(let y=0;y<n;y++){for(let x=0;x<n;x++){a[x]=re[y*n+x];b[x]=im[y*n+x]}fft(a,b,true);for(let x=0;x<n;x++){re[y*n+x]=a[x];im[y*n+x]=b[x]}}
 for(let x=0;x<n;x++){for(let y=0;y<n;y++){a[y]=re[y*n+x];b[y]=im[y*n+x]}fft(a,b,true);for(let y=0;y<n;y++){re[y*n+x]=a[y];im[y*n+x]=b[y]}}
}
export function waveSpectrum(n=64,tile=100,wind=10,direction=0,seed=42,{depth=Infinity,kMin=0,kMax=Infinity}={}){
 if(!Number.isInteger(n)||n<8||n>128||(n&(n-1))||!(tile>0)||wind<0)throw RangeError('invalid wave parameters');
 if(!(depth>0)||!(kMin>=0)||!(kMax>kMin))throw RangeError('invalid spectral band');
 const g=9.81,L=wind*wind/g,dk=2*Math.PI/tile,wx=Math.cos(direction),wy=Math.sin(direction);
 const ar=new Float64Array(n*n),ai=new Float64Array(n*n),omega=new Float64Array(n*n),kx=new Float64Array(n*n),ky=new Float64Array(n*n),mag=new Float64Array(n*n);
 let rng=seed>>>0;function random(){rng=(Math.imul(1664525,rng)+1013904223)>>>0;return (rng+.5)/4294967296}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const i=y*n+x,a=(x<n/2?x:x-n)*dk,b=(y<n/2?y:y-n)*dk,k=Math.hypot(a,b);
 kx[i]=a;ky[i]=b;mag[i]=k;omega[i]=Math.sqrt(g*k*(k?Math.tanh(k*depth):1));
 if(!k||!wind||x===n/2||y===n/2)continue;
 const dot=(a*wx+b*wy)/k,P=.0008*Math.exp(-1/((k*L)**2))/(k**4)*dot*dot*Math.exp(-((k*.12)**2));
 const amp=Math.sqrt(P/2)*dk*n*n,rad=Math.sqrt(-2*Math.log(random())),ph=2*Math.PI*random();if(k>=kMin&&k<kMax){ar[i]=amp*rad*Math.cos(ph);ai[i]=amp*rad*Math.sin(ph)}
 }
 function frame(t,chop=.7){
 const re=new Float64Array(n*n),im=new Float64Array(n*n),xr=new Float64Array(n*n),xi=new Float64Array(n*n),yr=new Float64Array(n*n),yi=new Float64Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const i=y*n+x,j=((n-y)%n)*n+(n-x)%n,c=Math.cos(omega[i]*t),s=Math.sin(omega[i]*t);
 re[i]=(ar[i]+ar[j])*c-(ai[i]+ai[j])*s;im[i]=(ar[i]-ar[j])*s+(ai[i]-ai[j])*c;
 const k=mag[i];if(k){const a=chop*kx[i]/k,b=chop*ky[i]/k;xr[i]=im[i]*a;xi[i]=-re[i]*a;yr[i]=im[i]*b;yi[i]=-re[i]*b}
 }
 ifft2(re,im,n);ifft2(xr,xi,n);ifft2(yr,yi,n);
 let maxImag=0,sum=0,mean=0;for(let i=0;i<re.length;i++){maxImag=Math.max(maxImag,Math.abs(im[i]),Math.abs(xi[i]),Math.abs(yi[i]));sum+=re[i]**2;mean+=re[i]}
 return {height:re,dx:xr,dy:yr,maxImag,mean:mean/re.length,rms:Math.sqrt(sum/re.length)};
 }
 // Packed initial conditions shared by CPU and GPU backends; copy to protect the reference state.
 function packedSeed(){const out=new Float32Array(n*n*4);for(let i=0;i<n*n;i++){out[i*4]=ar[i];out[i*4+1]=ai[i];out[i*4+2]=kx[i];out[i*4+3]=ky[i]}return out}
 return {n,tile,frame,packedSeed};
}
