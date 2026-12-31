// Educational cross-section. The opening is prescribed, not a wind or miracle solver.
// Units: metres and seconds; h = water depth, q = depth-integrated discharge.
export const G=9.81, LENGTH=240, N=160, DX=LENGTH/N, BASE=8;
export const xAt=i=>-LENGTH/2+(i+.5)*DX;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function opening(part) {
  if(!Number.isFinite(part)) throw Error('Invalid opening');
  part=clamp(part,0,1);
  const h=new Float64Array(N),q=new Float64Array(N),w=new Float64Array(N);
  let removed=0,weight=0;
  for(let i=0;i<N;i++){
    const d=Math.abs(xAt(i)), edge=14*part;
    const gap=part===0?0:clamp((edge+DX-d)/DX,0,1)*Math.min(1,part*1.5);
    h[i]=BASE*(1-gap); removed+=BASE-h[i];
    w[i]=d>edge+DX?Math.exp(-(d-edge-DX)/5):0; weight+=w[i];
  }
  for(let i=0;i<N;i++) h[i]+=removed*w[i]/weight;
  return {h,q,time:0};
}
export function volume(s){return s.h.reduce((sum,h)=>sum+h,0)*DX}
export function dryWidth(s){let cells=0;for(let i=N/2-1;i>=0&&s.h[i]<.02;i--)cells++;for(let i=N/2;i<N&&s.h[i]<.02;i++)cells++;return cells*DX}
export function maxDepth(s){return Math.max(...s.h)}
const speed=(h,q)=>h>1e-9?Math.abs(q/h)+Math.sqrt(G*h):0;
function flux(hl,ql,hr,qr){
  const a=Math.max(speed(hl,ql),speed(hr,qr));
  const fl=hl>1e-9?ql*ql/hl+.5*G*hl*hl:0;
  const fr=hr>1e-9?qr*qr/hr+.5*G*hr*hr:0;
  return [.5*(ql+qr-a*(hr-hl)),.5*(fl+fr-a*(qr-ql))];
}
export function advance(s,seconds) {
  if(!Number.isFinite(seconds)||seconds<0||seconds>1)throw Error('Step outside [0,1] s');
  let remaining=seconds;
  while(remaining>1e-10) {
    let a=0;
    for(let i=0;i<N;i++)a=Math.max(a,speed(s.h[i],s.q[i]));
    const dt=Math.min(remaining,.35*DX/Math.max(a,.001));
    const h=new Float64Array(N),q=new Float64Array(N);
    let left=flux(s.h[0],-s.q[0],s.h[0],s.q[0]);
    for(let i=0;i<N;i++){
      const j=Math.min(i+1,N-1);
      const right=flux(s.h[i],s.q[i],s.h[j],i===N-1?-s.q[j]:s.q[j]);
      h[i]=s.h[i]-dt/DX*(right[0]-left[0]);
      q[i]=s.q[i]-dt/DX*(right[1]-left[1]);
      if(h[i]<-1e-9||!Number.isFinite(h[i])||!Number.isFinite(q[i]))throw Error('Nonphysical return');
      if(h[i]<0)h[i]=0;
      if(h[i]<1e-9)q[i]=0;
      left=right;
    }
    s={h,q,time:s.time+dt};remaining-=dt;
  }
  return s;
}
export function depthAt(s,x){
  const u=clamp((x+LENGTH/2)/DX-.5,0,N-1),i=Math.floor(u),j=Math.min(N-1,i+1);
  return s.h[i]+(s.h[j]-s.h[i])*(u-i);
}
