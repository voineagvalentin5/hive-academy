import {vorticityModel} from './vorticity-model.mjs';
const $=id=>document.getElementById(id),canvas=$('vorticity-canvas'),ctx=canvas.getContext('2d');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,n=matchMedia('(max-width:700px)').matches?32:64;
const map=document.createElement('canvas');map.width=map.height=n;const mc=map.getContext('2d');
let model,initial,playing=false,raf=0,visible=true,mode='vorticity',particles=[],history=[],lastDraw=0;
const value=id=>Number($(id).value);
function reset(){
 playing=false;sync();model=vorticityModel(n,{beta:value('vort-beta'),nu:value('vort-viscosity'),drag:value('vort-drag'),wind:value('vort-wind'),nonlinear:$('vort-nonlinear').checked,initial:$('vort-initial').value});initial=model.diagnostics();
 particles=Array.from({length:220},(_,i)=>({x:((i*.61803398875)%1)*2*Math.PI,y:((i*.41421356237)%1)*2*Math.PI}));history=[];draw();
}
function sync(){$('vort-play').textContent=playing?'Pause':'Run simulation';$('vort-play').setAttribute('aria-pressed',String(playing));if(!playing&&raf){cancelAnimationFrame(raf);raf=0}if(playing&&visible&&!document.hidden&&!raf)raf=requestAnimationFrame(tick)}
const wrap=x=>((x%(2*Math.PI))+2*Math.PI)%(2*Math.PI);
function interpolate(a,x,y){let i=wrap(x)/model.h,j=wrap(y)/model.h,ix=Math.floor(i),iy=Math.floor(j),f=i-ix,g=j-iy,ix1=(ix+1)%n,iy1=(iy+1)%n;return a[iy*n+ix]*(1-f)*(1-g)+a[iy*n+ix1]*f*(1-g)+a[iy1*n+ix]*(1-f)*g+a[iy1*n+ix1]*f*g}
function advance(){
 const dt=model.step(.03),d=model.diagnostics();
 for(const p of particles){const u=interpolate(d.u,p.x,p.y),v=interpolate(d.v,p.x,p.y);p.x=wrap(p.x+dt*interpolate(d.u,p.x+dt*u/2,p.y+dt*v/2));p.y=wrap(p.y+dt*interpolate(d.v,p.x+dt*u/2,p.y+dt*v/2))}
 return d;
}
function draw(d=model.diagnostics()){
 if(!ctx||!mc)return;
 const w=canvas.clientWidth||600,h=canvas.clientHeight||400,dpr=Math.min(devicePixelRatio||1,2);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#101b29';ctx.fillRect(0,0,w,h);
 const side=Math.min(w-44,h-38),ox=(w-side)/2,oy=(h-side)/2;
 const field=mode==='streamfunction'?d.psi:mode==='speed'?Float64Array.from(d.u,(u,i)=>Math.hypot(u,d.v[i])):model.z;
 const scale=Math.max(.0001,...field.map(Math.abs));const pixels=mc.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){let p=(y*n+x),a=field[p]/scale,k=((n-y-1)*n+x)*4,m=Math.abs(a);const c=a<0?[45,157,232]:[247,155,74];pixels.data[k]=18+(c[0]-18)*m;pixels.data[k+1]=29+(c[1]-29)*m;pixels.data[k+2]=43+(c[2]-43)*m;pixels.data[k+3]=255}
 mc.putImageData(pixels,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(map,ox,oy,side,side);ctx.strokeStyle='#71889c';ctx.strokeRect(ox,oy,side,side);
 ctx.save();ctx.beginPath();ctx.rect(ox,oy,side,side);ctx.clip();ctx.fillStyle='rgba(231,245,255,.8)';
 for(const p of particles){const x=ox+p.x/(2*Math.PI)*side,y=oy+side-p.y/(2*Math.PI)*side;ctx.fillRect(x-1,y-1,2,2)}
 for(let y=2;y<n;y+=Math.max(4,n/8))for(let x=2;x<n;x+=Math.max(4,n/8)){const i=y*n+x,u=d.u[i],v=d.v[i],m=Math.hypot(u,v);if(m<1e-8)continue;const a=ox+x/n*side,b=oy+side-y/n*side,len=3+10*Math.min(1,m/Math.max(d.maxSpeed,1e-8)),dx=u/m*len,dy=-v/m*len;ctx.strokeStyle='rgba(226,239,255,.72)';ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(a+dx,b+dy);ctx.lineTo(a+dx*.6-dy*.3,b+dy*.6+dx*.3);ctx.moveTo(a+dx,b+dy);ctx.lineTo(a+dx*.6+dy*.3,b+dy*.6-dx*.3);ctx.stroke()}
 ctx.restore();ctx.fillStyle='#b5c7d9';ctx.font='11px sans-serif';ctx.fillText('Periodic beta-plane · '+mode+' · max |field| '+scale.toFixed(3),8,14);ctx.fillText('x → east / y ↑ north · nondimensional domain 2π × 2π',8,h-6);
 $('vort-time').textContent=d.time.toFixed(2);$('vort-steps').textContent=String(d.steps);$('vort-cfl').textContent=d.lastCFL.toFixed(3);$('vort-energy').textContent=d.energy.toExponential(3);$('vort-enstrophy').textContent=d.enstrophy.toExponential(3);$('vort-residual').textContent=d.residual.toExponential(2);
 $('vort-drift').textContent=initial.energy>0?((d.energy/initial.energy-1)*100).toFixed(5)+'%':'—';
 $('vort-status').textContent='Grid '+n+' × '+n+' · '+(playing?'running':'paused')+' · Δt '+d.lastDt.toFixed(4);
}
function tick(now){raf=0;if(!playing||!visible||document.hidden)return;try{if(now-lastDraw>66){lastDraw=now;draw(advance())}raf=requestAnimationFrame(tick)}catch(e){playing=false;sync();$('vort-status').textContent='Solver halted: '+e.message}}
$('vort-play').onclick=()=>{playing=!playing;sync();draw()};$('vort-step').onclick=()=>{playing=false;sync();draw(advance())};$('vort-reset').onclick=reset;
$('vort-view').onchange=e=>{mode=e.target.value;draw()};
for(const id of ['vort-beta','vort-viscosity','vort-drag','vort-wind'])$(id).oninput=()=>{$(id+'-out').textContent=$(id).value;reset()};
$('vort-nonlinear').onchange=reset;$('vort-initial').onchange=reset;
document.querySelectorAll('[data-vort-preset]').forEach(b=>b.onclick=()=>{const presets={rossby:[1,0,0,0,'rossby'],inviscid:[0,0,0,0,'eddies'],forced:[1,.002,.01,.08,'jet'],rest:[1,.002,.01,.08,'rest']},p=presets[b.dataset.vortPreset];['vort-beta','vort-viscosity','vort-drag','vort-wind'].forEach((id,i)=>{$(id).value=p[i];$(id+'-out').textContent=p[i]});$('vort-initial').value=p[4];$('vort-nonlinear').checked=true;reset()});
new ResizeObserver(()=>draw()).observe(canvas);
if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(!visible&&raf){cancelAnimationFrame(raf);raf=0}else sync()}).observe(canvas);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0}else sync()});
reset();
