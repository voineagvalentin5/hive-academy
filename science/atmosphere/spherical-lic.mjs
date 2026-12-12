// Frozen-field spherical line-integral convolution. Rendering detail is not physical resolution.
export function sphericalLIC(mesh,sampler,{width=256,height=128,steps=7,arc=.018}={}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<32||height<16||width>512||height>256||!Number.isInteger(steps)||steps<1||steps>16||!Number.isFinite(arc)||arc<=0||arc>.05)throw RangeError('Invalid LIC configuration');
 const tau=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),unit=r=>{const d=Math.hypot(...r);return r.map(x=>x/d)},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 function direction(x,y){const p=(y+.5)*Math.PI/height-Math.PI/2,l=(x+.5)*tau/width-Math.PI,c=Math.cos(p);return [c*Math.cos(l),c*Math.sin(l),Math.sin(p)]}
 const dirs=Array.from({length:width*height},(_,i)=>direction(i%width,Math.floor(i/width)));
 function hash(x,y,z){let h=Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791);h=Math.imul(h^(h>>>16),0x45d9f3b);h=Math.imul(h^(h>>>16),0x45d9f3b);return ((h^(h>>>16))>>>0)/4294967295}
 function noise(r){const p=r.map(x=>x*82),i=p.map(Math.floor),t=p.map((x,k)=>{const f=x-i[k];return f*f*(3-2*f)});let s=0;for(let z=0;z<2;z++)for(let y=0;y<2;y++)for(let x=0;x<2;x++)s+=hash(i[0]+x,i[1]+y,i[2]+z)*(x?t[0]:1-t[0])*(y?t[1]:1-t[1])*(z?t[2]:1-t[2]);return s}
 function raster(frame){const v=new Float32Array(dirs.length*3);for(let y=0;y<height;y++){let hint;for(let x=0;x<width;x++){const i=y*width+x,q=sampler.sample(frame,dirs[i],hint);hint=q.cell;v.set(q.velocity,3*i)}}return v}
 function sample(v,r){const xx=(Math.atan2(r[1],r[0])/tau+.5)*width-.5,yy=clamp((Math.asin(clamp(r[2],-1,1))/Math.PI+.5)*height-.5,0,height-1),x=Math.floor(xx),y=Math.floor(yy),a=xx-x,b=yy-y,ix=k=>((k%width)+width)%width,iy=Math.min(height-1,y+1),i00=3*(y*width+ix(x)),i10=3*(y*width+ix(x+1)),i01=3*(iy*width+ix(x)),i11=3*(iy*width+ix(x+1)),q=[0,1,2].map(k=>(1-b)*((1-a)*v[i00+k]+a*v[i10+k])+b*((1-a)*v[i01+k]+a*v[i11+k])),d=dot(q,r);return q.map((x,k)=>x-d*r[k])}
 function texture(frame,{minSpeed=.001,speedScale=1}={}){
 if(!Number.isFinite(minSpeed)||minSpeed<0||!Number.isFinite(speedScale)||speedScale<=0)throw RangeError('Invalid LIC speed scale');
 const v=raster(frame),rgba=new Uint8Array(dirs.length*4),intensity=new Float32Array(dirs.length);let active=0;
 for(let i=0;i<dirs.length;i++){const r=dirs[i],speed=Math.hypot(...v.subarray(3*i,3*i+3));let sum=noise(r),weight=1;
 if(speed>minSpeed){active++;for(const sign of [-1,1]){let p=r;for(let j=1;j<=steps;j++){const a=sample(v,p),sa=Math.hypot(...a);if(sa<=minSpeed)break;const mid=unit(p.map((x,k)=>x+sign*.5*arc*a[k]/sa)),b=sample(v,mid),sb=Math.hypot(...b);if(sb<=minSpeed)break;p=unit(p.map((x,k)=>x+sign*arc*b[k]/sb));const w=.5*(1+Math.cos(Math.PI*j/(steps+1)));sum+=w*noise(p);weight+=w}}}
 const l=sum/weight;intensity[i]=l;const contrast=clamp((l-.5)*3.6+.5,0,1),alpha=speed>minSpeed?Math.min(1,Math.sqrt(speed/speedScale))*Math.pow(contrast,1.6):0;rgba.set([Math.round(95+145*contrast),Math.round(155+90*contrast),255,Math.round(180*alpha)],4*i)}
 return {width,height,rgba,intensity,active};
 }
 return {texture,noise,direction};
}
