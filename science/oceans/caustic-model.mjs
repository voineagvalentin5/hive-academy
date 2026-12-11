// Geometric-optics caustic reference on a horizontal receiver. x east, z south.
// Padded local source patch, flux splatting with bilinear weights; no periodic
// wrapping of the receiver, terrain self-shadowing or multiple scattering.
export function refractRay(sun,n,ior=1.333){
 const c=sun[0]*n[0]+sun[1]*n[1]+sun[2]*n[2];if(c<=0)return null;
 const e=1/ior,k=1-e*e*(1-c*c);if(k<0)return null;
 const f=e*c-Math.sqrt(k),ray=[-e*sun[0]+f*n[0],-e*sun[1]+f*n[1],-e*sun[2]+f*n[2]];
 const r0=((ior-1)/(ior+1))**2;
 return {ray,transmission:1-r0-(1-r0)*(1-c)**5};
}
export function traceCaustics({sample,depth,sun,n=64,spacing=1,pad=null}){
 if(typeof sample!=='function'||!Number.isInteger(n)||n<16||n>128||!Number.isFinite(depth)||depth<=0||depth>60||!Number.isFinite(spacing)||spacing<.25||spacing>2||!Array.isArray(sun)||sun.length!==3||!sun.every(Number.isFinite)||sun[1]<.1||Math.abs(Math.hypot(...sun)-1)>1e-6)throw Error('Invalid caustic geometry');
 const flat=refractRay(sun,[0,1,0]),shiftX=flat.ray[0]*depth/-flat.ray[1],shiftZ=flat.ray[2]*depth/-flat.ray[1];
 const extra=pad===null?Math.ceil((depth*1.25+5)/spacing):pad;if(!Number.isInteger(extra)||extra<1||extra>256)throw Error('Invalid caustic padding');
 const side=n+2*extra+2,half=(n-1)*spacing/2,originX=-half-shiftX-(extra+1)*spacing,originZ=-half-shiftZ-(extra+1)*spacing;
 const X=new Float64Array(side*side),Y=X.slice(),Z=X.slice(),out=new Float64Array(n*n);
 for(let j=0;j<side;j++)for(let i=0;i<side;i++){const x=originX+i*spacing,z=originZ+j*spacing,v=sample(x,z),k=j*side+i;X[k]=x+v.dx;Y[k]=v.height;Z[k]=z+v.dz;if(![X[k],Y[k],Z[k]].every(Number.isFinite))throw Error('Nonfinite wave sample')}
 let deposited=0,accepted=0,rejected=0;
 for(let j=1;j<side-1;j++)for(let i=1;i<side-1;i++){const k=j*side+i,l=k-1,r=k+1,a=k-side,b=k+side,d=2*spacing;
 const tx=[(X[r]-X[l])/d,(Y[r]-Y[l])/d,(Z[r]-Z[l])/d],tz=[(X[b]-X[a])/d,(Y[b]-Y[a])/d,(Z[b]-Z[a])/d];
 const N=[tz[1]*tx[2]-tz[2]*tx[1],tz[2]*tx[0]-tz[0]*tx[2],tz[0]*tx[1]-tz[1]*tx[0]],area=Math.hypot(...N);
 if(!(N[1]>0&&area>1e-8&&Y[k]+depth>0)){rejected++;continue}
 const normal=N.map(v=>v/area),q=refractRay(sun,normal);
 if(!q||q.ray[1]>=-.05){rejected++;continue}accepted++;
 const flight=(depth+Y[k])/-q.ray[1],u=(X[k]+q.ray[0]*flight+half)/spacing,v=(Z[k]+q.ray[2]*flight+half)/spacing;
 if(u<=-1||v<=-1||u>=n||v>=n)continue;
 const ix=Math.floor(u),iz=Math.floor(v),fx=u-ix,fz=v-iz,flux=area*(sun[0]*normal[0]+sun[1]*normal[1]+sun[2]*normal[2])*q.transmission/(sun[1]*flat.transmission);
 for(let dz=0;dz<=1;dz++)for(let dx=0;dx<=1;dx++){const x=ix+dx,z=iz+dz;if(x<0||x>=n||z<0||z>=n)continue;const w=flux*(dx?fx:1-fx)*(dz?fz:1-fz);out[z*n+x]+=w;deposited+=w}
 }
 // One separable tent smoothing pass, with clamped edges, to control ray sampling aliasing.
 const temp=out.slice(),field=new Float32Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=y*n+x;temp[k]=.25*out[y*n+Math.max(0,x-1)]+.5*out[k]+.25*out[y*n+Math.min(n-1,x+1)]}
 let sum=0,sum2=0,max=0,min=Infinity;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=y*n+x,v=.25*temp[Math.max(0,y-1)*n+x]+.5*temp[k]+.25*temp[Math.min(n-1,y+1)*n+x];field[k]=v;sum+=v;sum2+=v*v;max=Math.max(max,v);min=Math.min(min,v)}
 const mean=sum/(n*n);return {field,n,spacing,extent:n*spacing,mean,rmsContrast:Math.sqrt(Math.max(0,sum2/(n*n)-mean*mean)),min,max,accepted,rejected,deposited};
}
