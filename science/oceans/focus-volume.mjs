// Local depth-resolved irradiance field built from the same Snell-ray receiver
// calculation as the seabed. Each slice is normalized to flat-water irradiance.
import {traceCaustics} from './caustic-model.mjs';
export const focusDepths=Object.freeze([4,12,24,48]);
export function focusVolume({sample,sun,n=32,spacing=1.5,bedDepth=1000}){
 if(!Number.isFinite(bedDepth)||bedDepth<2)throw Error('Invalid water column');
 const depths=focusDepths.filter(z=>z<bedDepth);depths.push(Math.min(48,bedDepth));const unique=[...new Set(depths)];
 const slices=unique.map(depth=>traceCaustics({sample,depth,sun,n,spacing}));
 return {depths:unique,slices,n,extent:n*spacing,maxContrast:Math.max(...slices.map(s=>s.rmsContrast))};
}
// Linear interpolation of the flat-surface boundary and independent receiver
// planes. Smooth fade to a homogeneous field at 60 m or the patch edge.
export function sampleFocus(volume,x,z,depth){
 const {depths,slices,n,extent}=volume;if(![x,z,depth].every(Number.isFinite)||depth<0)throw Error('Invalid sample');
 const u=x/extent+.5,v=z/extent+.5;
 if(u<=0||v<=0||u>=1||v>=1||depth===0||depth>=60)return 1;
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
 const edge=smooth(Math.min(u,v,1-u,1-v)/.12);
 const read=i=>{if(i<0)return 1;const a=slices[i].field,xx=Math.max(0,Math.min(n-1,u*n-.5)),zz=Math.max(0,Math.min(n-1,v*n-.5)),j=Math.floor(xx),k=Math.floor(zz),j1=Math.min(j+1,n-1),k1=Math.min(k+1,n-1),f=xx-j,g=zz-k;return (a[k*n+j]*(1-f)+a[k*n+j1]*f)*(1-g)+(a[k1*n+j]*(1-f)+a[k1*n+j1]*f)*g};
 let i=depths.findIndex(d=>depth<=d),val;
 if(i<0){let last=depths.at(-1);val=1+(read(depths.length-1)-1)*Math.max(0,(60-depth)/(60-last))}
 else{const low=i?depths[i-1]:0,t=(depth-low)/(depths[i]-low);val=read(i-1)*(1-t)+read(i)*t}
 return 1+edge*(Math.min(5,Math.max(0,val))-1);
}
