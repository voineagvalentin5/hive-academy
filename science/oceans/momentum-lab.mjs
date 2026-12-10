import {regionalGrid} from './coupled-region.mjs';
import {momentumModel} from './momentum-model.mjs';
import {makeGrid} from './velocity-grid.mjs';
const $=id=>document.getElementById(id),canvas=$('momentum-canvas'),ctx=canvas.getContext('2d'),small=matchMedia('(max-width:700px)').matches;
let model,relief=null,velocity=null,reliefOrigin='',velocityOrigin='',usingData=false,selected=-1,playing=false,visible=true,raf=0,last=0,rect=null;
const val=id=>Number($(id).value);
function sync(){
 $('momentum-run').textContent=playing?'Pause momentum':'Run momentum';$('momentum-run').setAttribute('aria-pressed',String(playing));
 if((!playing||!visible||document.hidden)&&raf){cancelAnimationFrame(raf);raf=0}
 if(playing&&visible&&!document.hidden&&!raf){last=0;raf=requestAnimationFrame(tick)}
}
function sources(){
 $('momentum-import').disabled=!relief;$('momentum-inputs').textContent=(relief?'Relief: '+reliefOrigin:'No relief loaded')+' · '+(velocity?'Velocity: '+velocityOrigin+' · '+velocity.time:'No velocity loaded');
}
function reset(data=usingData){
 playing=false;sync();
 try{
 const initial=$('momentum-initial').value;
 if(initial==='snapshot'&&(!data||!velocity))throw Error('Load relief and a velocity snapshot, then choose data mode');
 const g=regionalGrid({nx:small?18:24,ny:small?12:16,region:$('momentum-region').value,relief:data?relief:null,velocity:data?velocity:null});
 if(initial==='snapshot'&&!g.velocityEdges)throw Error('No valid velocity faces in selected region');
 model=momentumModel(g,{rotation:val('momentum-rotation'),dragDays:val('momentum-drag'),windEast:val('momentum-east'),windNorth:val('momentum-north'),initial,amplitude:val('momentum-amplitude')});
 usingData=data;selected=g.cells.findIndex(c=>c.wet);
 $('momentum-source').textContent=data?'Imported relief: '+reliefOrigin+(initial==='snapshot'?' · scaled velocity initialization: '+velocityOrigin+' · '+velocity.time:' · analytic initial state'):'Synthetic teaching basin; not a real coastline';
 $('momentum-import').setAttribute('aria-pressed',String(data));$('momentum-demo').setAttribute('aria-pressed',String(!data));$('momentum-status').textContent='Ready';draw();
 }catch(e){$('momentum-status').textContent='Cannot initialize: '+e.message+'; previous model retained.'}
}
function draw(){
 if(!model||!ctx)return;const g=model.grid,d=model.diagnostics(),w=canvas.clientWidth||700,h=canvas.clientHeight||460,dpr=Math.min(devicePixelRatio||1,2);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#101b29';ctx.fillRect(0,0,w,h);
 const margin=24,top=35,rw=w-2*margin,rh=h-98,cw=rw/g.nx,ch=rh/g.ny;rect={x:margin,y:top,w:rw,h:rh};
 const field=$('momentum-field').value,scale=field==='elevation'?Math.max(.02,d.maxEta):field==='speed'?Math.max(.02,d.peakSpeed):6000;
 for(let i=0;i<g.cells.length;i++){const c=g.cells[i],x=margin+c.i*cw,y=top+(g.ny-1-c.j)*ch;
 if(!c.wet)ctx.fillStyle=c.known?'#504d46':'#222631';
 else{const z=field==='elevation'?d.eta[i]:field==='speed'?Math.hypot(d.ux[i],d.uy[i]):c.H,a=Math.min(1,Math.abs(z)/scale);const cold=z<0?[36,119,229]:[238,143,64];ctx.fillStyle='rgb('+Math.round(27+(cold[0]-27)*a)+','+Math.round(51+(cold[1]-51)*a)+','+Math.round(77+(cold[2]-77)*a)+')'}
 ctx.fillRect(x,y,cw+.4,ch+.4);
 if(c.wet&&d.peakSpeed>1e-8){const u=d.ux[i],v=d.uy[i],s=Math.hypot(u,v);if(s<d.peakSpeed*.035)continue;const len=Math.min(cw,ch)*.8*Math.sqrt(s/d.peakSpeed),dx=u/s*len,dy=-v/s*len,px=x+cw/2,py=y+ch/2;
 ctx.strokeStyle='#e5f4ff';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(px-dx/2,py-dy/2);ctx.lineTo(px+dx/2,py+dy/2);ctx.lineTo(px+dx*.1-dy*.27,py+dy*.1+dx*.27);ctx.moveTo(px+dx/2,py+dy/2);ctx.lineTo(px+dx*.1+dy*.27,py+dy*.1-dx*.27);ctx.stroke()}
 }
 ctx.strokeStyle='#58728b';ctx.strokeRect(margin,top,rw,rh);if(selected>=0){const c=g.cells[selected];ctx.strokeStyle='#ffe0a1';ctx.lineWidth=2;ctx.strokeRect(margin+c.i*cw,top+(g.ny-1-c.j)*ch,cw,ch)}
 ctx.fillStyle='#cad9e5';ctx.font='bold 12px sans-serif';ctx.fillText('FREE SURFACE · '+field.toUpperCase(),margin,20);
 const grad=ctx.createLinearGradient(margin,0,w-margin,0);grad.addColorStop(0,field==='elevation'?'#2477e5':'#1b334d');if(field==='elevation')grad.addColorStop(.5,'#1b334d');grad.addColorStop(1,'#ee8f40');ctx.fillStyle=grad;ctx.fillRect(margin,h-32,rw,6);
 ctx.fillStyle='#a9c0d5';ctx.font='11px sans-serif';ctx.fillText((field==='elevation'?'-':'')+(field==='elevation'?scale.toFixed(3):'0'),margin,h-12);ctx.fillText(scale.toFixed(field==='depth'?0:3)+(field==='speed'?' m/s':' m'),w-margin-75,h-12);
 $('momentum-time').textContent=(d.seconds/3600).toFixed(2)+' h';$('momentum-speed').textContent=d.peakSpeed.toFixed(4)+' m/s';$('momentum-height').textContent=d.maxEta.toFixed(4)+' m';$('momentum-transport').textContent=d.peakSv.toFixed(3)+' Sv';$('momentum-dt').textContent=d.lastDt.toFixed(1)+' / '+d.stableDt.toFixed(1)+' s';
 $('momentum-mass').textContent=d.massResidual.toExponential(2)+' m';$('momentum-energy').textContent=(d.energy*1025).toExponential(3)+' J/m²';$('momentum-budget').textContent=(d.energyResidual*1025).toExponential(2)+' J/m²';
 $('momentum-work').textContent=(d.windWork*1025).toExponential(2)+' J/m²';$('momentum-loss').textContent=(d.dragLoss*1025).toExponential(2)+' J/m²';
 if(selected>=0){const c=g.cells[selected];$('momentum-inspect').textContent=c.wet?(usingData?c.lat.toFixed(2)+'°, '+c.lon.toFixed(2)+'°':'Teaching cell '+(c.i+1)+', '+(c.j+1))+' · depth '+c.H.toFixed(0)+' m · sea level '+d.eta[selected].toFixed(4)+' m · velocity '+d.ux[selected].toFixed(4)+' east, '+d.uy[selected].toFixed(4)+' north (m/s)':c.known?'Solid or shallow excluded cell':'No relief coverage'}
}
function advance(seconds){let remaining=seconds,steps=0;while(remaining>1e-7){remaining-=model.step(remaining);if(++steps>20000)throw Error('step budget exceeded')}}
function tick(now){raf=0;if(!playing||!visible||document.hidden)return;try{if(!last||now-last>=100){last=now;advance(600);draw()}raf=requestAnimationFrame(tick)}catch(e){playing=false;sync();$('momentum-status').textContent='Solver stopped: '+e.message}}
document.addEventListener('ocean-relief-ready',e=>{try{relief=makeGrid(e.detail.rows,['z']);reliefOrigin=e.detail.origin;sources()}catch(err){$('momentum-inputs').textContent=err.message}});
document.addEventListener('ocean-velocity-ready',e=>{velocity=e.detail.grid;velocityOrigin=e.detail.origin;sources()});
$('momentum-demo').onclick=()=>{if($('momentum-initial').value==='snapshot')$('momentum-initial').value='rest';reset(false)};
$('momentum-import').onclick=()=>reset(true);$('momentum-reset').onclick=()=>reset();
$('momentum-run').onclick=()=>{playing=!playing;sync();$('momentum-status').textContent=playing?'Running momentum equations':'Paused'};
$('momentum-step').onclick=()=>{playing=false;sync();try{advance(3600);draw();$('momentum-status').textContent='Advanced one model hour'}catch(e){$('momentum-status').textContent=e.message}};
$('momentum-field').onchange=draw;
for(const id of ['momentum-region','momentum-initial'])$(id).onchange=()=>reset();
for(const id of ['momentum-rotation','momentum-drag','momentum-east','momentum-north','momentum-amplitude'])$(id).oninput=()=>{$(id+'-out').textContent=$(id).value;reset()};
canvas.addEventListener('click',e=>{if(!rect)return;const b=canvas.getBoundingClientRect(),x=e.clientX-b.left-rect.x,y=e.clientY-b.top-rect.y,g=model.grid;if(x>=0&&x<rect.w&&y>=0&&y<rect.h){selected=(g.ny-1-Math.floor(y/rect.h*g.ny))*g.nx+Math.floor(x/rect.w*g.nx);draw()}});
canvas.addEventListener('keydown',e=>{const g=model.grid,delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:g.nx,ArrowDown:-g.nx}[e.key];if(!delta)return;e.stopPropagation();e.preventDefault();selected=Math.max(0,Math.min(g.cells.length-1,selected+delta));draw()});
new ResizeObserver(()=>draw()).observe(canvas);if('IntersectionObserver'in window)new IntersectionObserver(e=>{visible=e[0].isIntersecting;sync()}).observe(canvas);document.addEventListener('visibilitychange',sync);
window.__oceanMomentumStats=()=>{const d=model.diagnostics();return {source:usingData?'imported':'synthetic',seconds:d.seconds,peakSpeed:d.peakSpeed,maxEta:d.maxEta,massResidual:d.massResidual,energyResidual:d.energyResidual,wet:model.grid.wet,faces:model.grid.edges.length}};
sources();reset(false);
