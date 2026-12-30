// Short-time Fourier masks. Square-root Hann, 50% overlap. Masks sum to unity.
const N=2048,H=N/2,win=Float64Array.from({length:N},(_,i)=>Math.sin(Math.PI*i/N))
function fft(x,y,sign){
 for(let i=1,j=0;i<N;i++){
  let b=H;while(j&b){j^=b;b>>=1}j^=b
  if(i<j){let t=x[i];x[i]=x[j];x[j]=t;t=y[i];y[i]=y[j];y[j]=t}
 }
 for(let k=1;k<N;k*=2){
  const c=Math.cos(Math.PI/k),s=sign*Math.sin(Math.PI/k)
  for(let i=0;i<N;i+=2*k){
   let a=1,b=0
   for(let j=i;j<i+k;j++){
    const u=a*x[j+k]-b*y[j+k],v=a*y[j+k]+b*x[j+k]
    x[j+k]=x[j]-u;y[j+k]=y[j]-v;x[j]+=u;y[j]+=v
    const t=a*c-b*s;b=a*s+b*c;a=t
   }
  }
 }
}
onmessage=({data:{input,rate}})=>{
 const len=input[0].length,arr=()=>new Float64Array(N),buf=input.map(()=>[arr(),arr()]),prev=arr(),m=Array.from({length:5},arr),x=arr(),y=arr()
 const out=m.map(()=>input.map(()=>new Float32Array(len)))
 for(let t=-H;t<len;t+=H){
  if(t%(H*64)===0)postMessage({progress:t/len})
  buf.forEach(([r,i],ch)=>{i.fill(0);for(let j=0;j<N;j++)r[j]=(input[ch][t+j]||0)*win[j];fft(r,i,-1)})
  const [l,a]=buf[0],[r,b]=buf[1]||buf[0]
  for(let j=0;j<N;j++){
   const f=Math.min(j,N-j)*rate/N,p=l[j]**2+a[j]**2+r[j]**2+b[j]**2+1e-18
   const mag=Math.sqrt(p),center=((l[j]+r[j])**2+(a[j]+b[j])**2)/(2*p)
   let rest=1
   rest-=m[2][j]=1/(1+(f/155)**6)
   rest-=m[1][j]=rest*Math.max(0,1-1.35*prev[j]/mag)
   prev[j]=prev[j]*.82+mag*.18
   rest-=m[4][j]=rest*(1-center)
   rest-=m[0][j]=rest/(1+(f/3000)**4)
   m[3][j]=rest
  }
  buf.forEach(([u,v],ch)=>m.forEach((mask,k)=>{
   for(let j=0;j<N;j++){x[j]=u[j]*mask[j];y[j]=v[j]*mask[j]}
   fft(x,y,1)
   const dst=out[k][ch]
   for(let j=Math.max(0,-t);j<Math.min(N,len-t);j++)dst[t+j]+=x[j]*win[j]/N
  }))
 }
 postMessage({out},out.flat().map(x=>x.buffer))
}