import {regionalGrid,coupledRegion,REGIONS} from './coupled-region.mjs';
import {makeGrid} from './velocity-grid.mjs';
const $=id=>document.getElementById(id),canvas=$('coupled-canvas'),ctx=canvas.getContext('2d');
const mobile=matchMedia('(max-width:700px)').matches,nx=mobile?18:24,ny=mobile?12:16;
let relief=null,velocity=null,reliefOrigin='',velocityOrigin='',usingData=false,model,selected=-1,playing=false,visible=true,raf=0,last=0,rects=[];
const val=id=>Number($(id).value);
function sync(){
 $('coupled-run').textContent=playing?'Pause model':'Run model';$('coupled-run').setAttribute('aria-pressed',String(playing));
 if((!playing||!visible||document.hidden)&&raf){cancelAnimationFrame(raf);raf=0}
 if(playing&&visible&&!document.hidden&&!raf){last=0;raf=requestAnimationFrame(tick)}
}
function sources(){
 $('coupled-use-data').disabled=!relief;
 $('coupled-inputs').textContent=(relief?'Relief ready: '+reliefOrigin:'No relief grid loaded')+' · '+(velocity?'Velocity ready: '+velocityOrigin+' · '+velocity.time:'No velocity snapshot loaded');
}
function reset(useData=usingData){
 playing=false;sync();
 try{
 const grid=regionalGrid({nx,ny,region:$('coupled-region').value,relief:useData?relief:null,velocity:useData&&$('coupled-use-velocity').checked?velocity:null});
 const next=coupledRegion(grid,{coupling:val('coupled-density'),velocityScale:val('coupled-velocity-scale'),mixingDays:val('coupled-mixing'),restorationDays:val('coupled-restore'),freshening:val('coupled-fresh'),initial:$('coupled-initial').value});
 model=next;usingData=useData;selected=grid.cells.findIndex(c=>c.wet);
 $('coupled-source').textContent=useData?'Source-sampled relief: '+reliefOrigin+(grid.sourceVelocity?' · frozen velocity: '+velocityOrigin+' · '+velocity.time:' · density closure only'):'Synthetic teaching basin · not a real coastline or observed field';
 $('coupled-status').textContent='Ready';$('coupled-use-data').setAttribute('aria-pressed',String(usingData));$('coupled-demo').setAttribute('aria-pressed',String(!usingData));draw();
 }catch(e){$('coupled-status').textContent='Cannot build region: '+e.message+'. Previous model retained.'}
}
function draw(){
 if(!model||!ctx)return;const d=model.diagnostics(),g=model.grid,N=g.cells.length,w=canvas.clientWidth||750,h=canvas.clientHeight||470,dpr=Math.min(devicePixelRatio||1,2);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#101b29';ctx.fillRect(0,0,w,h);
 const stacked=w<570,margin=28,gap=32,mw=stacked?w-2*margin:(w-2*margin-gap)/2,mh=stacked?(h-94-gap)/2:h-94;
 rects=[{x:margin,y:38,w:mw,h:mh},{x:stacked?margin:margin+mw+gap,y:stacked?38+mh+gap:38,w:mw,h:mh}];
 const field=$('coupled-field').value,range=field==='temperature'?[0,30]:field==='salinity'?[32,37]:field==='density'?[1021,1030]:[0,6000];
 function cellColor(c,i,l){
 if(!c.wet)return c.known?'#504d46':'#222631';const k=i+l*N,v=field==='temperature'?d.T[k]:field==='salinity'?d.S[k]:field==='density'?d.rho[k]:c.H,a=Math.max(0,Math.min(1,(v-range[0])/(range[1]-range[0])));
 return 'rgb('+Math.round(23+210*a)+','+Math.round(78+65*a)+','+Math.round(160-102*a)+')';
 }
 for(let l=0;l<2;l++){
 const r=rects[l],cw=r.w/g.nx,ch=r.h/g.ny;
 ctx.fillStyle='#c7d9e6';ctx.font='bold 12px sans-serif';ctx.fillText(l?'DEEP RETURN LAYER':'UPPER OCEAN LAYER',r.x,r.y-10);
 for(let i=0;i<N;i++){const c=g.cells[i],x=r.x+c.i*cw,y=r.y+(g.ny-1-c.j)*ch;ctx.fillStyle=cellColor(c,i,l);ctx.fillRect(x,y,cw+.35,ch+.35)}
 ctx.strokeStyle='#526c83';ctx.strokeRect(r.x,r.y,r.w,r.h);
 const stride=Math.max(1,Math.ceil(g.nx/16)),peak=Math.max(d.maxSv,1e-8)*86400*1e6;
 for(let k=0;k<g.edges.length;k++){const e=g.edges[k],a=g.cells[e.a],b=g.cells[e.b],q=d.q[k]*(l?-1:1);if(Math.abs(q)<peak*.035||(a.i+a.j)%stride)continue;
 const x=r.x+(a.i+b.i+1)*cw/2,y=r.y+(g.ny-(a.j+b.j+1)/2)*ch,sg=Math.sign(q),length=Math.min(cw,ch)*(.28+.5*Math.sqrt(Math.abs(q)/peak)),dx=e.axis===0?length*sg:0,dy=e.axis===1?-length*sg:0;
 ctx.strokeStyle='rgba(235,246,255,.82)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-dx/2,y-dy/2);ctx.lineTo(x+dx/2,y+dy/2);ctx.lineTo(x+dx*.1-dy*.3,y+dy*.1+dx*.3);ctx.moveTo(x+dx/2,y+dy/2);ctx.lineTo(x+dx*.1+dy*.3,y+dy*.1-dx*.3);ctx.stroke()
 }
 if(selected>=0){const c=g.cells[selected];ctx.strokeStyle='#ffe0a1';ctx.lineWidth=2;ctx.strokeRect(r.x+c.i*cw,r.y+(g.ny-1-c.j)*ch,cw,ch)}
 if(usingData){ctx.fillStyle='#a7bbcc';ctx.font='10px sans-serif';ctx.fillText(g.b.west+'°',r.x,r.y+r.h+12);ctx.fillText(g.b.east+'°',r.x+r.w-28,r.y+r.h+12)}
 }
 const lg=ctx.createLinearGradient(margin,0,w-margin,0);lg.addColorStop(0,'#174ea0');lg.addColorStop(1,'#e98f3a');ctx.fillStyle=lg;ctx.fillRect(margin,h-30,w-2*margin,6);ctx.fillStyle='#b5c8da';ctx.font='10px sans-serif';ctx.fillText(String(range[0]),margin,h-10);ctx.fillText(String(range[1]),w-margin-30,h-10);
 $('coupled-time').textContent=d.time.toFixed(1)+' d';$('coupled-wet').textContent=g.wet+' / '+N;$('coupled-coverage').textContent=g.velocityEdges+' / '+g.edges.length;
 $('coupled-transport').textContent=d.maxSv.toFixed(3)+' Sv';$('coupled-vertical').textContent=d.maxVerticalSv.toFixed(3)+' Sv';$('coupled-cfl').textContent=d.lastCFL.toFixed(4);
 $('coupled-heat').textContent=d.heatResidual.toExponential(2);$('coupled-salt').textContent=d.saltResidual.toExponential(2);$('coupled-volume').textContent=d.maxImbalance.toExponential(2)+' /d';
 if(selected>=0){const c=g.cells[selected];$('coupled-inspect').textContent=c.wet?(usingData?c.lat.toFixed(2)+'° latitude, '+c.lon.toFixed(2)+'° longitude':'Teaching cell '+(c.i+1)+', '+(c.j+1))+' · '+Math.round(c.H)+' m total depth · upper '+d.T[selected].toFixed(2)+' °C / '+d.S[selected].toFixed(3)+' g/kg · deep '+d.T[N+selected].toFixed(2)+' °C / '+d.S[N+selected].toFixed(3)+' g/kg · vertical return '+(d.vertical[selected]/86400/1e6).toFixed(3)+' Sv (positive upward)':c.known?'Land or shallower than 50 m: excluded':'No source coverage: excluded'}
}
function advance(days){let rest=days;while(rest>1e-8)rest-=model.step(rest)}
function tick(now){raf=0;if(!playing||!visible||document.hidden)return;try{if(!last||now-last>=100){last=now;advance(2);draw();$('coupled-status').textContent='Running coupled transport'}raf=requestAnimationFrame(tick)}catch(e){playing=false;sync();$('coupled-status').textContent='Solver halted: '+e.message}}
document.addEventListener('ocean-relief-ready',e=>{try{relief=makeGrid(e.detail.rows,['z']);reliefOrigin=e.detail.origin;sources()}catch(err){$('coupled-inputs').textContent='Relief cannot be used by coupled model: '+err.message}});
document.addEventListener('ocean-velocity-ready',e=>{velocity=e.detail.grid;velocityOrigin=e.detail.origin;sources()});
$('coupled-demo').onclick=()=>reset(false);$('coupled-use-data').onclick=()=>reset(true);$('coupled-reset').onclick=()=>reset();
$('coupled-run').onclick=()=>{playing=!playing;sync();$('coupled-status').textContent=playing?'Running coupled transport':'Paused'};
$('coupled-step').onclick=()=>{playing=false;sync();try{advance(10);draw();$('coupled-status').textContent='Advanced ten model days'}catch(e){$('coupled-status').textContent=e.message}};
$('coupled-field').onchange=draw;
for(const id of ['coupled-region','coupled-initial','coupled-use-velocity'])$(id).onchange=()=>reset();
for(const id of ['coupled-density','coupled-velocity-scale','coupled-mixing','coupled-restore','coupled-fresh'])$(id).oninput=()=>{$(id+'-out').textContent=$(id).value;reset()};
canvas.addEventListener('click',e=>{const b=canvas.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;for(const r of rects){if(x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h){const i=Math.floor((x-r.x)/r.w*model.grid.nx),j=model.grid.ny-1-Math.floor((y-r.y)/r.h*model.grid.ny);selected=j*model.grid.nx+i;draw();break}}});
canvas.addEventListener('keydown',e=>{const g=model.grid,delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:g.nx,ArrowDown:-g.nx}[e.key];if(!delta)return;e.preventDefault();selected=Math.max(0,Math.min(g.cells.length-1,selected+delta));draw()});
new ResizeObserver(()=>draw()).observe(canvas);
if('IntersectionObserver'in window)new IntersectionObserver(e=>{visible=e[0].isIntersecting;sync()}).observe(canvas);
document.addEventListener('visibilitychange',sync);
window.__oceanCoupledStats=()=>{const d=model.diagnostics();return {source:usingData?'imported':'synthetic',wet:model.grid.wet,edges:model.grid.edges.length,velocityEdges:model.grid.velocityEdges,time:d.time,heatResidual:d.heatResidual,saltResidual:d.saltResidual,maxImbalance:d.maxImbalance}};
sources();reset(false);
