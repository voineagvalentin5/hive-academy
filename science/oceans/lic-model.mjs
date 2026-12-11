// Deterministic line-integral convolution over a frozen vector field.
// The texture exposes interpolated orientation, not additional measured spatial resolution.
export function makeLIC(g,{width=512,height=512,steps=14,seed=627}={}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<16||height<16||width*height>1048576||!Number.isInteger(steps)||steps<2||steps>24)throw Error('Invalid LIC size');
 const {nx,ny,dx,dy,periodic,lat0,lon0,u,v}=g;
 if(nx<2||ny<2||u.length!==nx*ny||v.length!==nx*ny)throw Error('Invalid LIC field');
 const spanX=dx*(periodic?nx:nx-1),spanY=dy*(ny-1),size=width*height,dirX=new Float32Array(size),dirY=new Float32Array(size),valid=new Uint8Array(size),noise=new Float32Array(size);
 const mod=(x,n)=>((x%n)+n)%n;let rng=seed>>>0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const k=y*width+x; rng=(Math.imul(rng,1664525)+1013904223)>>>0;noise[k]=rng/4294967296;
  const la=lat0+(y+.5)/height*spanY,ix=(x+.5)/width*(periodic?nx:nx-1),iy=(y+.5)/height*(ny-1);
  if(Math.abs(la)>85)continue;
  const i=Math.floor(ix),j=Math.min(ny-2,Math.floor(iy)),i1=periodic?(i+1)%nx:Math.min(nx-1,i+1),a=ix-i,b=iy-j;
  const p=j*nx+i,q=j*nx+i1,r=p+nx,s=q+nx;
  if(![u[p],u[q],u[r],u[s],v[p],v[q],v[r],v[s]].every(Number.isFinite))continue;
  const xx=((1-b)*((1-a)*u[p]+a*u[q])+b*((1-a)*u[r]+a*u[s]))/Math.cos(la*Math.PI/180)*width/spanX;
  const yy=((1-b)*((1-a)*v[p]+a*v[q])+b*((1-a)*v[r]+a*v[s]))*height/spanY;
  const m=Math.hypot(xx,yy);if(m<.002)continue;valid[k]=1;dirX[k]=xx/m;dirY[k]=yy/m;
 }
 const tex=new Uint8Array(size*4);let wet=0,mean=0;
 function idx(x,y){if(y<0||y>=height||(!periodic&&(x<0||x>=width)))return -1;return y*width+(periodic?mod(x,width):x)}
 function cell(x,y){return idx(Math.floor(x+.5),Math.floor(y+.5))}
 function sample(x,y){const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,p=idx(i,j),q=idx(i+1,j),r=idx(i,j+1),s=idx(i+1,j+1);
  if(p<0||q<0||r<0||s<0||!valid[p]||!valid[q]||!valid[r]||!valid[s])return -1;
  return (1-b)*((1-a)*noise[p]+a*noise[q])+b*((1-a)*noise[r]+a*noise[s]);
 }
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const k=y*width+x;if(!valid[k])continue;
  let total=noise[k],weights=1;
  for(const sign of [-1,1]){
   let px=x,py=y;
   for(let n=1;n<=steps;n++){
    const a=cell(px,py);if(a<0||!valid[a])break;
    const h=cell(px+sign*.6*dirX[a],py+sign*.6*dirY[a]);if(h<0||!valid[h])break;
    px+=sign*1.2*dirX[h];py+=sign*1.2*dirY[h];const b=cell(px,py);if(b<0||!valid[b])break;
    const value=sample(px,py);if(value<0)break;const weight=.5+.5*Math.cos(n/(steps+1)*Math.PI);total+=value*weight;weights+=weight;
   }
  }
  const value=total/weights,contrast=Math.max(-1,Math.min(1,(value-.5)*4.8)),i=k*4;
  const light=contrast>=0;tex[i]=light?203:5;tex[i+1]=light?231:18;tex[i+2]=light?244:37;tex[i+3]=Math.round(Math.min(.42,Math.abs(contrast)*.46)*255);
  wet++;mean+=value;
 }
 return {tex,width,height,wet,mean:wet?mean/wet:0};
}
