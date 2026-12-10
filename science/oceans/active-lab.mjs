import {regionalGrid} from './coupled-region.mjs';
import {makeGrid} from './velocity-grid.mjs';
import {activeOcean} from './active-model.mjs';
const $=id=>document.getElementById(id),canvas=$('active-canvas'),ctx=canvas.getContext('2d'),small=matchMedia('(max-width:700px)').matches;
let model,configuration=null,modelOrigin='',relief=null,origin='',data=false,playing=false,visible=true,raf=0,last=0,row=0;
const val=id=>Number($(id).value);
function sync(){$('active-run').textContent=playing?'Pause model':'Run model';$('active-run').setAttribute('aria-pressed',String(playing));if((!playing||!visible||document.hidden)&&raf){cancelAnimationFrame(raf);raf=0}if(playing&&visible&&!document.hidden&&!raf){last=0;raf=requestAnimationFrame(tick)}}
function reset(use=data){playing=false;sync();try{const g=regionalGrid({nx:small?18:24,ny:small?12:16,region:$('active-region').value,relief:use?relief:null});
 const opts={active:$('active-feedback').checked,nonlinear:$('active-advection').checked,jump:val('active-jump'),rotation:val('active-rotation'),wind:val('active-wind'),dragDays:val('active-drag'),shearDays:val('active-shear'),mixDays:val('active-mix'),initial:$('active-initial').value};const next=activeOcean(g,opts);
 model=next;configuration=opts;modelOrigin=use?origin:'Synthetic teaching basin';data=use;row=Math.floor(g.ny/2);$('active-row').max=g.ny-1;$('active-row').value=row;$('active-row-out').textContent=row+1;
 $('active-source').textContent=use?'Imported relief: '+origin:'Synthetic basin · not geographic observations';$('active-import').setAttribute('aria-pressed',String(data));$('active-demo').setAttribute('aria-pressed',String(!data));$('active-status').textContent='Ready';draw()
 }catch(e){$('active-status').textContent='Cannot initialize: '+e.message}}
function draw(){if(!model||!ctx)return;const d=model.diagnostics(),g=model.grid,w=canvas.clientWidth||700,h=canvas.clientHeight||530,dp=Math.min(devicePixelRatio||1,2);
 if(canvas.width!==Math.round(w*dp)||canvas.height!==Math.round(h*dp)){canvas.width=Math.round(w*dp);canvas.height=Math.round(h*dp)}
 ctx.setTransform(dp,0,0,dp,0,0);ctx.fillStyle='#101b29';ctx.fillRect(0,0,w,h);
 const margin=18,gap=16,mw=(w-2*margin-gap)/2,mh=h*.46,top=32,cw=mw/g.nx,ch=mh/g.ny,field=$('active-field').value;
 const scale=field==='velocity'?Math.max(.001,d.peakSpeed):field==='interface'?Math.max(.01,d.maxInterface):30;
 for(let l=0;l<2;l++){const ox=margin+l*(mw+gap);ctx.font='bold 11px sans-serif';ctx.fillStyle='#d4e5f0';ctx.fillText(l?'LOWER LAYER':'UPPER LAYER',ox,20);
 for(let i=0;i<g.cells.length;i++){const c=g.cells[i],x=ox+c.i*cw,y=top+(g.ny-1-c.j)*ch;let a=field==='temperature'?d.T[l][i]/30:field==='salinity'?(d.S[l][i]-32)/6:field==='density'?(d.rho[l][i]-1021)/9:field==='interface'?.5+d.interface[i]/(2*scale):Math.hypot(d.ux[l][i],d.uy[l][i])/scale;a=Math.max(0,Math.min(1,a));
 ctx.fillStyle=c.wet?'rgb('+Math.round(20+210*a)+','+Math.round(65+70*a)+','+Math.round(165-110*a)+')':c.known?'#625748':'#252936';ctx.fillRect(x,y,cw+.3,ch+.3);
 const s=Math.hypot(d.ux[l][i],d.uy[l][i]);if(c.wet&&s>Math.max(1e-8,.05*d.peakSpeed)){const len=Math.min(cw,ch)*.8*Math.sqrt(s/Math.max(.001,d.peakSpeed)),dx=d.ux[l][i]/s*len,dy=-d.uy[l][i]/s*len,px=x+cw/2,py=y+ch/2;ctx.strokeStyle='#f1f7ff';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px-dx/2,py-dy/2);ctx.lineTo(px+dx/2,py+dy/2);ctx.lineTo(px+dx*.1-dy*.25,py+dy*.1+dx*.25);ctx.stroke()}
 }ctx.strokeStyle='#e4c17e';ctx.strokeRect(ox,top+(g.ny-1-row)*ch,mw,ch)}
 const sy=top+mh+48,sh=h-sy-26,dx=(w-2*margin)/g.nx,maxH=Math.max(1,...g.cells.filter(c=>c.j===row).map(c=>c.H));
 ctx.fillStyle='#b8cbda';ctx.font='11px sans-serif';ctx.fillText('SECTION '+(row+1)+' · true rest-depth proportions; interface anomaly ×20',margin,sy-24);
 for(let i=0;i<g.nx;i++){const k=row*g.nx+i,c=g.cells[k],x=margin+i*dx;if(!c.wet){ctx.fillStyle=c.known?'#625748':'#252936';ctx.fillRect(x,sy,dx,sh);continue}
 const surface=sy-d.eta[k]*20/maxH*sh,bottom=sy+c.H/maxH*sh,interfaceY=Math.max(surface+1,Math.min(bottom-1,sy+(c.upper-d.interface[k]*20)/maxH*sh));
 ctx.fillStyle='#ad7945';ctx.fillRect(x,surface,dx,interfaceY-surface);ctx.fillStyle='#265a85';ctx.fillRect(x,interfaceY,dx,bottom-interfaceY);ctx.fillStyle='#625748';ctx.fillRect(x,bottom,dx,sy+sh-bottom);ctx.strokeStyle='#f0c981';ctx.beginPath();ctx.moveTo(x,interfaceY);ctx.lineTo(x+dx,interfaceY);ctx.stroke()}
 ctx.fillStyle='#b8cbda';ctx.fillText('0 m',margin,sy-5);ctx.fillText(maxH.toFixed(0)+' m',margin,sy+sh+13);
 $('active-time').textContent=(d.seconds/3600).toFixed(2)+' h';$('active-interface').textContent=d.maxInterface.toFixed(4)+' m';$('active-surface').textContent=d.maxEta.toFixed(4)+' m';$('active-speed').textContent=d.peakSpeed.toFixed(4)+' m/s';$('active-diff').textContent=d.peakShear.toFixed(4)+' m/s';const rg=Array.from(d.reduced).filter((x,i)=>g.cells[i].wet);$('active-gp').textContent=Math.min(...rg).toFixed(5)+' – '+Math.max(...rg).toFixed(5)+' m/s²';$('active-work').textContent=(1025*d.activeWork).toExponential(2)+' J/m²';$('active-nonlinear-work').textContent=(1025*d.nonlinearWork).toExponential(2)+' J/m²';$('active-volume').textContent=d.layerResidual.map(x=>x.toExponential(2)).join(' / ');$('active-heat').textContent=d.heatResidual.toExponential(2)+' °C';$('active-salt').textContent=d.saltResidual.toExponential(2)+' g/kg';$('active-energy').textContent=(1025*d.energyResidual).toExponential(2)+' J/m²';
}
function advance(seconds){let count=0;while(seconds>1e-7){seconds-=model.step(seconds);if(++count>20000)throw Error('step budget exceeded')}}
function tick(now){raf=0;if(!playing||!visible||document.hidden)return;try{if(!last||now-last>100){last=now;advance(600);draw()}raf=requestAnimationFrame(tick)}catch(e){playing=false;sync();$('active-status').textContent='Solver stopped: '+e.message}}
document.addEventListener('ocean-relief-ready',e=>{try{relief=makeGrid(e.detail.rows,['z']);origin=e.detail.origin;$('active-import').disabled=false}catch(e){$('active-status').textContent=e.message}});
$('active-demo').onclick=()=>reset(false);$('active-import').onclick=()=>reset(true);$('active-reset').onclick=()=>reset();$('active-run').onclick=()=>{playing=!playing;sync()};$('active-step').onclick=()=>{playing=false;sync();try{advance(3600);draw()}catch(e){$('active-status').textContent=e.message}};
for(const id of ['active-region','active-initial','active-feedback','active-advection'])$(id).onchange=()=>reset();
for(const id of ['active-jump','active-rotation','active-wind','active-drag','active-shear','active-mix'])$(id).oninput=()=>{$(id+'-out').textContent=$(id).value;reset()};
$('active-field').onchange=draw;$('active-row').oninput=()=>{row=val('active-row');$('active-row-out').textContent=row+1;draw()};
new ResizeObserver(draw).observe(canvas);if('IntersectionObserver'in window)new IntersectionObserver(e=>{visible=e[0].isIntersecting;sync()}).observe(canvas);document.addEventListener('visibilitychange',sync);
document.addEventListener('ocean-benchmark-capture',e=>{try{if(!model)throw Error('Active model unavailable');playing=false;sync();e.detail.accept(model.grid,model.diagnostics(),{source:data?'imported':'synthetic',origin:modelOrigin,options:configuration})}catch(err){e.detail.reject(err)}});
window.__oceanActiveStats=()=>{const d=model.diagnostics();return {source:data?'imported':'synthetic',seconds:d.seconds,peakShear:d.peakShear,layerResidual:d.layerResidual,heatResidual:d.heatResidual,saltResidual:d.saltResidual,wet:model.grid.wet,active:d.active,nonlinear:d.nonlinear,activeWork:d.activeWork,nonlinearWork:d.nonlinearWork,peakSpeed:d.peakSpeed}};
reset(false);
