// Frozen-frame normalized arc-length integration; streamlines are not particle trajectories.
export function streamlineField(mesh,sampler){
 const unit=r=>{const d=Math.hypot(...r);return r.map(x=>x/d)},dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 function trace(frame,seed,{step=.014,steps=28,minSpeed=.001,direction=1}={}){
 if(!Number.isFinite(step)||step<=0||step>.05||!Number.isInteger(steps)||steps<1||steps>128||!Number.isFinite(minSpeed)||minSpeed<0||![1,-1].includes(direction))throw RangeError('Invalid streamline parameters');
 let r=unit(seed),hint=sampler.nearest(r);const points=[{r,speed:Math.hypot(...sampler.sample(frame,r,hint).velocity)}];
 for(let i=0;i<steps;i++){const a=sampler.sample(frame,r,hint),speed=Math.hypot(...a.velocity);if(speed<=minSpeed)break;const d=a.velocity.map(x=>direction*x/speed),mid=unit(r.map((x,k)=>x+.5*step*d[k])),b=sampler.sample(frame,mid,a.cell),s=Math.hypot(...b.velocity);if(s<=minSpeed)break;const t=b.velocity.map(x=>direction*x/s),next=unit(r.map((x,k)=>x+step*t[k]));if(dot(r,next)>1-1e-14)break;r=next;hint=b.cell;points.push({r,speed:Math.hypot(...sampler.sample(frame,r,hint).velocity)});}
 return points;
 }
 function seeds(count=180){return Array.from({length:count},(_,i)=>{const z=1-2*(i+.5)/count,a=i*2.399963229728653;return [Math.sqrt(1-z*z)*Math.cos(a),Math.sqrt(1-z*z)*Math.sin(a),z]})}
 return {trace,seeds};
}
