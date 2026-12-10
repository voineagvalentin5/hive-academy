import {regionalGrid} from './coupled-region.mjs';
import {makeGrid} from './velocity-grid.mjs';
import {unifiedOcean} from './unified-model.mjs';
const $=id=>document.getElementById(id),canvas=$('unified-map'),ctx=canvas.getContext('2d'),small=matchMedia('(max-width:700px)').matches;
let model,view=null,relief=null,velocity=null,reliefOrigin='',velocityOrigin='',usingData=false,selected=-1,playing=false,visible=true,raf=0,last=0;
const val=id=>Number($(id).value);
function sync(){$('unified-run').textContent=playing?'Pause model':'Run model';$('unified-run').setAttribute('aria-pressed',String(playing));if((!playing||!visible||document.hidden)&&raf){cancelAnimationFrame(raf);raf=0}if(playing&&visible&&!document.hidden&&!raf){last=0;raf=requestAnimationFrame(tick)}}
function sources(){$('unified-import').disabled=!relief;$('unified-inputs').textContent=(relief?'Relief: '+reliefOrigin:'No relief loaded')+' · '+(velocity?'Velocity: '+velocityOrigin+' · '+velocity.time:'No velocity loaded')}
function reset(data=usingData){
 playing=false;sync();try{
 const initial=$('unified-initial').value;if(initial==='snapshot'&&(!data||!velocity))throw Error('Import relief and velocity before selecting snapshot');
 const g=regionalGrid({nx:small?18:24,ny:small?12:16,region:$('unified-region').value,relief:data?relief:null,velocity:data?velocity:null});
 if(initial==='snapshot'&&!g.velocityEdges)throw Error('No valid velocity faces in region');
 const next=unifiedOcean(g,{initial,tracers:$('unified-tracers').value,rotation:val('unified-rotation'),windEast:val('unified-wind'),dragDays:val('unified-drag'),densityFeedback:val('unified-feedback'),restoreDays:val('unified-restore'),freshening:val('unified-fresh')});
 model=next;usingData=data;selected=g.cells.findIndex(c=>c.wet);view?.setGrid(g);
 $('unified-source').textContent=data?'Imported relief: '+reliefOrigin+(initial==='snapshot'?' · scaled initialization: '+velocityOrigin+' · '+velocity.time:' · analytic initialization'):'Synthetic basin · not geographic observations';
 $('unified-demo').setAttribute('aria-pressed',String(!data));$('unified-import').setAttribute('aria-pressed',String(data));$('unified-status').textContent='Ready';draw()
 }catch(e){$('unified-status').textContent='Cannot initialize: '+e.message}}
function select(i){if(model.grid.cells[i]?.wet){selected=i;draw()}}
function draw(){
 if(!model)return;const g=model.grid,d=model.diagnostics(),field=$('unified-field').value,w=canvas.clientWidth||640,h=canvas.clientHeight||360,dp=Math.min(devicePixelRatio||1,2);
 if(ctx){
 if(canvas.width!==Math.round(w*dp)||canvas.height!==Math.round(h*dp)){canvas.width=Math.round(w*dp);canvas.height=Math.round(h*dp)}
 ctx.setTransform(dp,0,0,dp,0,0);ctx.fillStyle='#101b29';ctx.fillRect(0,0,w,h);const cw=w/g.nx,ch=h/g.ny;
 for(let i=0;i<g.cells.length;i++){const c=g.cells[i],x=c.i*cw,y=(g.ny-1-c.j)*ch;
 const z=field==='temperature'?(d.T[i]+2)/32:field==='salinity'?(d.S[i]-32)/6:field==='density'?(d.rho[i]-1021)/9:field==='speed'?Math.hypot(d.ux[i],d.uy[i])/Math.max(.02,d.peakSpeed):field==='depth'?c.H/6000:.5+d.eta[i]/(2*Math.max(.02,d.maxEta)),a=Math.max(0,Math.min(1,z));
 ctx.fillStyle=c.wet?'rgb('+Math.round(20+195*a)+','+Math.round(70+65*a)+','+Math.round(160-110*a)+')':c.known?'#776b54':'#242631';ctx.fillRect(x,y,cw+.4,ch+.4);
 const s=Math.hypot(d.ux[i],d.uy[i]);if(c.wet&&s>Math.max(1e-8,.035*d.peakSpeed)){const l=Math.min(cw,ch)*.8*Math.sqrt(s/Math.max(.02,d.peakSpeed)),dx=d.ux[i]/s*l,dy=-d.uy[i]/s*l,px=x+cw/2,py=y+ch/2;ctx.strokeStyle='#ebf4ff';ctx.beginPath();ctx.moveTo(px-dx/2,py-dy/2);ctx.lineTo(px+dx/2,py+dy/2);ctx.lineTo(px+dx*.1-dy*.25,py+dy*.1+dx*.25);ctx.moveTo(px+dx/2,py+dy/2);ctx.lineTo(px+dx*.1+dy*.25,py+dy*.1-dx*.25);ctx.stroke()}
 if(i===selected){ctx.strokeStyle='#ffd58c';ctx.lineWidth=2;ctx.strokeRect(x,y,cw,ch);ctx.lineWidth=1}
 }}
 view?.update(d,field,selected);
 $('unified-range').textContent=({temperature:'−2 to 30 °C',salinity:'32 to 38 g/kg',density:'1021 to 1030 kg/m³',speed:'0 to '+Math.max(.02,d.peakSpeed).toFixed(3)+' m/s',elevation:'±'+Math.max(.02,d.maxEta).toFixed(3)+' m',depth:'0 to 6000 m'})[field];
 $('unified-time').textContent=(d.seconds/3600).toFixed(2)+' h';$('unified-speed').textContent=d.peakSpeed.toFixed(4)+' m/s';$('unified-height').textContent=d.maxEta.toFixed(4)+' m';$('unified-volume').textContent=d.volumeResidual.toExponential(2);$('unified-heat').textContent=d.heatResidual.toExponential(2)+' °C';$('unified-salt').textContent=d.saltResidual.toExponential(2)+' g/kg';$('unified-work').textContent=(d.densityWork*1025).toExponential(2)+' J/m²';$('unified-energy').textContent=(d.energyResidual*1025).toExponential(2)+' J/m²';$('unified-cfl').textContent=d.lastCFL.toFixed(5);
 if(selected>=0){const c=g.cells[selected];$('unified-inspect').textContent=(usingData?c.lat.toFixed(2)+'°, '+c.lon.toFixed(2)+'°':'Teaching cell '+(c.i+1)+', '+(c.j+1))+' · '+d.depth[selected].toFixed(1)+' m water column · '+d.T[selected].toFixed(3)+' °C · '+d.S[selected].toFixed(3)+' g/kg · '+d.rho[selected].toFixed(3)+' kg/m³ · '+d.eta[selected].toFixed(4)+' m elevation'}
}
function advance(seconds){let left=seconds,count=0;while(left>1e-7){left-=model.step(left);if(++count>20000)throw Error('step budget exceeded')}}
function tick(now){raf=0;if(!playing||!visible||document.hidden)return;try{if(!last||now-last>100){last=now;advance(600);draw()}raf=requestAnimationFrame(tick)}catch(e){playing=false;sync();$('unified-status').textContent='Solver halted: '+e.message}}
document.addEventListener('ocean-relief-ready',e=>{try{relief=makeGrid(e.detail.rows,['z']);reliefOrigin=e.detail.origin;sources()}catch(err){$('unified-inputs').textContent=err.message}});
document.addEventListener('ocean-velocity-ready',e=>{velocity=e.detail.grid;velocityOrigin=e.detail.origin;sources()});
$('unified-demo').onclick=()=>{if($('unified-initial').value==='snapshot')$('unified-initial').value='rest';reset(false)};
$('unified-import').onclick=()=>reset(true);$('unified-reset').onclick=()=>reset();
$('unified-run').onclick=()=>{playing=!playing;sync();$('unified-status').textContent=playing?'Running shared physical state':'Paused'};
$('unified-step').onclick=()=>{playing=false;sync();try{advance(3600);draw();$('unified-status').textContent='Advanced one shared model hour'}catch(e){$('unified-status').textContent=e.message}};
for(const id of ['unified-region','unified-initial','unified-tracers'])$(id).onchange=()=>reset();
for(const id of ['unified-rotation','unified-wind','unified-drag','unified-feedback','unified-restore','unified-fresh'])$(id).oninput=()=>{$(id+'-out').textContent=$(id).value;reset()};
$('unified-field').onchange=draw;
canvas.addEventListener('click',e=>{const r=canvas.getBoundingClientRect(),g=model.grid;select((g.ny-1-Math.floor((e.clientY-r.top)/r.height*g.ny))*g.nx+Math.floor((e.clientX-r.left)/r.width*g.nx))});
canvas.addEventListener('keydown',e=>{const g=model.grid,dir={ArrowLeft:-1,ArrowRight:1,ArrowUp:g.nx,ArrowDown:-g.nx}[e.key];if(!dir)return;e.preventDefault();for(let i=selected+dir;i>=0&&i<g.cells.length;i+=dir){if(g.cells[i].wet){select(i);break}}});
$('unified-3d').onclick=async()=>{const b=$('unified-3d');b.disabled=true;try{
 if(!view){const {unifiedView}=await import('./unified-view.mjs');$('unified-scene').hidden=false;view=unifiedView($('unified-three'),select);view.setGrid(model.grid);draw();b.textContent='Reset 3D camera';if(navigator.xr&&await navigator.xr.isSessionSupported('immersive-vr'))$('unified-xr').disabled=false}
 else view.reset()
 }catch(e){$('unified-scene').hidden=true;$('unified-status').textContent='3D unavailable: '+e.message}finally{b.disabled=false}};
$('unified-xr').onclick=async()=>{try{playing=false;sync();await view.enterXR();$('unified-status').textContent='VR tabletop: trigger cycles inspected cells. Exit using headset controls.'}catch(e){$('unified-status').textContent='VR unavailable: '+e.message}};
new ResizeObserver(draw).observe(canvas);if('IntersectionObserver'in window)new IntersectionObserver(e=>{visible=e.some(x=>x.isIntersecting);sync()}).observe(canvas);
document.addEventListener('visibilitychange',sync);
window.__oceanUnifiedStats=()=>{const d=model.diagnostics();return {source:usingData?'imported':'synthetic',seconds:d.seconds,peakSpeed:d.peakSpeed,heatResidual:d.heatResidual,saltResidual:d.saltResidual,volumeResidual:d.volumeResidual,wet:model.grid.wet,view:view?.stats()||null}};
sources();reset(false);
