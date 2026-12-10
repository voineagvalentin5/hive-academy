import {thermohalineModel} from './thermohaline-model.mjs';
const $=id=>document.getElementById(id),canvas=$('thermo-canvas'),ctx=canvas.getContext('2d');
let model,playing=false,raf=0,visible=true,last=0,phase=0,history=[];
const input=id=>Number($(id).value);
function sync(){ $('thermo-run').textContent=playing?'Pause circulation':'Run circulation';$('thermo-run').setAttribute('aria-pressed',String(playing));if((!playing||!visible||document.hidden)&&raf){cancelAnimationFrame(raf);raf=0}if(playing&&visible&&!document.hidden&&!raf){last=0;raf=requestAnimationFrame(tick)}}
function reset(){
 playing=false;sync();phase=0;history=[];
 const preset=$('thermo-initial').value;
 const options={strength:input('thermo-strength'),mixing:input('thermo-mix'),thermal:input('thermo-thermal'),freshwater:input('thermo-fresh'),warmTarget:input('thermo-warm'),coldTarget:input('thermo-cold')};
 if(preset==='reversed'){options.initialT=[15,10,4,6];options.initialS=[36.5,33,34.9,35.1]}
 if(preset==='uniform'){options.initialT=[10,10,10,10];options.initialS=[35,35,35,35]}
 model=thermohalineModel(options);draw();
}
function advance(years){let remaining=years;while(remaining>1e-9)remaining-=model.step(Math.min(.1,remaining));const d=model.diagnostics();history.push([d.time,d.q]);if(history.length>400)history.shift();return d}
function draw(d=model.diagnostics()){
 if(!ctx)return;
 const w=canvas.clientWidth||640,h=canvas.clientHeight||390,dpr=Math.min(devicePixelRatio||1,2);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#0c1828';ctx.fillRect(0,0,w,h);
 const margin=14,gap=Math.max(26,w*.10),bw=(w-margin*2-gap)/2,bh=Math.min(96,(h-142)/2),y1=42,y2=y1+bh+54;
 const boxes=[[margin,y1],[w-margin-bw,y1],[w-margin-bw,y2],[margin,y2]];
 const names=['Low-lat. surface','High-lat. surface','High-lat. deep','Low-lat. deep'];
 const color=i=>{const a=Math.max(0,Math.min(1,(d.T[i]+2)/32));return 'rgb('+Math.round(30+195*a)+','+Math.round(87+32*a)+','+Math.round(155-92*a)+')'};
 const centers=boxes.map(([x,y])=>[x+bw/2,y+bh/2]);
 ctx.lineCap='round';ctx.strokeStyle='rgba(125,203,238,.55)';ctx.lineWidth=2+Math.min(12,Math.abs(d.q)/5);
 for(let i=0;i<4;i++){const j=(i+1)%4,[x,y]=centers[i],[u,v]=centers[j];ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
 if(Math.abs(d.q)>.01){const f=((phase+ i*.23)%1+1)%1,a=d.q>0?f:1-f,px=x+(u-x)*a,py=y+(v-y)*a;ctx.fillStyle='#f4dfaf';ctx.beginPath();ctx.arc(px,py,4,0,2*Math.PI);ctx.fill();
 const ax=(x+u)/2,ay=(y+v)/2,theta=Math.atan2(v-y,u-x)+(d.q<0?Math.PI:0);ctx.fillStyle='#dcecf6';ctx.beginPath();ctx.moveTo(ax+8*Math.cos(theta),ay+8*Math.sin(theta));ctx.lineTo(ax+5*Math.cos(theta+2.4),ay+5*Math.sin(theta+2.4));ctx.lineTo(ax+5*Math.cos(theta-2.4),ay+5*Math.sin(theta-2.4));ctx.closePath();ctx.fill()}}
 for(let i=0;i<4;i++){const [x,y]=boxes[i];ctx.fillStyle=color(i);ctx.fillRect(x,y,bw,bh);ctx.strokeStyle='#7d9ab4';ctx.lineWidth=1;ctx.strokeRect(x,y,bw,bh);ctx.fillStyle='#fff';ctx.font='bold 11px sans-serif';ctx.fillText(names[i],x+7,y+17,bw-14);ctx.font='12px sans-serif';ctx.fillText(d.T[i].toFixed(1)+' °C  ·  '+d.S[i].toFixed(2)+' g/kg',x+7,y+36,bw-14);ctx.font='11px sans-serif';ctx.fillText('ρ '+d.rho[i].toFixed(2)+' kg/m³',x+7,y+53,bw-14)}
 ctx.fillStyle='#adc4d8';ctx.font='11px sans-serif';ctx.fillText('Four well-mixed boxes · fixed volumes · schematic positions',margin,17,w-28);
 const py=h-78,ph=50,pw=w-2*margin,max=Math.max(5,Math.abs(d.q),...history.map(p=>Math.abs(p[1])));
 ctx.strokeStyle='#49647b';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(margin,py+ph/2);ctx.lineTo(w-margin,py+ph/2);ctx.stroke();
 if(history.length>1){const a=history[0][0],b=history.at(-1)[0];ctx.strokeStyle='#efc47f';ctx.lineWidth=1.6;ctx.beginPath();history.forEach(([t,q],i)=>{const x=margin+(t-a)/Math.max(b-a,1e-9)*pw,y=py+ph/2-q/max*ph/2;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke()}
 ctx.fillStyle='#adc4d8';ctx.fillText('Overturning history · ±'+max.toFixed(0)+' Sv',margin,py-5);
 $('thermo-flow').textContent=d.q.toFixed(2)+' Sv';$('thermo-direction').textContent=Math.abs(d.q)<.01?'Near zero':d.q>0?'High-latitude sinking':'Reversed loop';
 $('thermo-time').textContent=d.time.toFixed(1)+' yr';$('thermo-heat').textContent=d.heatTransport.toFixed(3)+' PW';$('thermo-density').textContent=(d.rho[1]-d.rho[0]).toFixed(3)+' kg/m³';
 $('thermo-heat-budget').textContent=d.heatResidual.toExponential(2);$('thermo-salt-budget').textContent=d.saltResidual.toExponential(2);
 $('thermo-stratification').textContent=d.stratification.map(x=>x.toFixed(2)).join(' / ')+' kg/m³';
 $('thermo-status').textContent=(playing?'Running':'Paused')+' · '+d.steps+' steps · '+(d.stratification.some(x=>x<0)?'Unstable column density contrast; mixing is prescribed, not convective.':'Stable or neutral column density contrast.');
}
function tick(now){raf=0;if(!playing||!visible||document.hidden)return;try{if(!last||now-last>=80){last=now;const d=advance(.5);phase=(phase+.025*Math.sign(d.q)*Math.min(3,Math.abs(d.q)/10))%1;draw(d)}raf=requestAnimationFrame(tick)}catch(e){playing=false;sync();$('thermo-status').textContent='Solver halted: '+e.message}}
$('thermo-run').onclick=()=>{playing=!playing;sync();draw()};$('thermo-step').onclick=()=>{playing=false;sync();try{draw(advance(1))}catch(e){$('thermo-status').textContent=e.message}};$('thermo-reset').onclick=reset;
for(const id of ['thermo-strength','thermo-mix','thermo-thermal','thermo-fresh','thermo-warm','thermo-cold'])$(id).oninput=()=>{$(id+'-out').textContent=$(id).value;reset()};
$('thermo-initial').onchange=reset;
document.querySelectorAll('[data-thermo-preset]').forEach(b=>b.onclick=()=>{const presets={baseline:[12,2,5,.15,24,3,'normal'],fresh:[12,2,5,1.5,24,3,'normal'],closed:[12,2,0,0,24,3,'normal'],reversed:[12,2,0,0,24,3,'reversed']},p=presets[b.dataset.thermoPreset];['thermo-strength','thermo-mix','thermo-thermal','thermo-fresh','thermo-warm','thermo-cold'].forEach((id,i)=>{$(id).value=p[i];$(id+'-out').textContent=p[i]});$('thermo-initial').value=p[6];reset()});
new ResizeObserver(()=>draw()).observe(canvas);
if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()}).observe(canvas);
document.addEventListener('visibilitychange',sync);reset();
