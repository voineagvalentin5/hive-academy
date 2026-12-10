import {momentumModel,GRAVITY} from './momentum-model.mjs';
// Continuous standing wave in a closed rectangular constant-depth channel.
// Face velocity sin(kx), initial eta=0; no wind, rotation or drag.
export function channelGrid(n,{length=1e6,depth=1000,width=1e5,velocity=.1}={}){
 if(!Number.isInteger(n)||n<4||n>256)throw Error('invalid channel resolution');
 const dx=length/n,cells=Array.from({length:n},(_,i)=>({i,j:0,lat:0,lon:i,wet:true,known:true,H:depth,upper:200,deep:depth-200,area:dx*width})),edges=Array.from({length:n-1},(_,i)=>({a:i,b:i+1,axis:0,width,distance:dx,observed:velocity*Math.sin(Math.PI*(i+1)/n)}));
 return {nx:n,ny:1,cells,edges,length,depth,velocity};
}
export function channelBenchmark(n,time=1000){
 const grid=channelGrid(n),m=momentumModel(grid,{rotation:0,dragDays:0,windEast:0,initial:'snapshot',velocityScale:1}),k=Math.PI/grid.length,w=k*Math.sqrt(GRAVITY*grid.depth);
 let left=time;while(left>1e-7)left-=m.step(Math.min(left,20));const d=m.diagnostics(),sinc=Math.sin(k*grid.length/n/2)/(k*grid.length/n/2);
 // Exact cell-averaged eta from continuity.
 const errors=Array.from(d.eta,(x,i)=>x+grid.depth*grid.velocity*k/w*Math.sin(w*time)*Math.cos(k*(i+.5)*grid.length/n)*sinc);
 return {n,time,rmse:Math.sqrt(errors.reduce((s,x)=>s+x*x,0)/n),massResidual:d.massResidual,energyResidual:d.energyResidual};
}
export function spatialStudy(){const rows=[16,32,64,128].map(n=>channelBenchmark(n));return rows.map((r,i)=>({...r,order:i?Math.log2(rows[i-1].rmse/r.rmse):null}))}
