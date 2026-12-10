import {velocity,rk4,hash} from './flow-model.mjs';
const $=id=>document.getElementById(id);
const canvas=$('eddy-canvas'),ctx=canvas.getContext('2d');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let playing=!reduced,elapsed=0,raf=0,last=0,acc=0,visible=true,particles=[];
const N=280,halfX=160,halfY=100,dt=.25;
const params=()=>({jet:+$('eddy-jet').value,omega:+$('eddy-spin').value,radius:+$('eddy-radius').value});
function reset(){
 elapsed=0;acc=0;particles=Array.from({length:N},(_,i)=>({x:(hash(i*2+51)*2-1)*halfX,y:(hash(i*2+52)*2-1)*halfY,trail:[]}));
 draw();metrics();
}
function metrics(){
 const p=params();$('eddy-jet-out').textContent=p.jet.toFixed(2)+' km/h';
 $('eddy-spin-out').textContent=p.omega.toFixed(3)+' rad/h';
 $('eddy-radius-out').textContent=p.radius+' km';
 $('eddy-clock').textContent=elapsed.toFixed(1)+' model hours';
 const speed=Math.abs(p.omega)*p.radius/Math.sqrt(2)*Math.exp(-.5);
 $('eddy-speed').textContent=speed.toFixed(2)+' km/h';
 $('eddy-direction').textContent=p.omega>0?'Counterclockwise':p.omega<0?'Clockwise':'No vortex';
}
function draw(){
 if(!ctx)return;
 const w=canvas.clientWidth||600,h=canvas.clientHeight||375,dpr=Math.min(2,devicePixelRatio||1);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 ctx.setTransform(dpr,0,0,dpr,0,0);
 const scale=Math.min(w/(halfX*2),h/(halfY*2)),X=x=>w/2+x*scale,Y=y=>h/2-y*scale;
 ctx.fillStyle='#101c2e';ctx.fillRect(0,0,w,h);
 ctx.save();ctx.beginPath();ctx.rect(X(-halfX),Y(halfY),2*halfX*scale,2*halfY*scale);ctx.clip();
 const p=params();
 ctx.strokeStyle='#526d88';ctx.lineWidth=.7;ctx.setLineDash([3,5]);
 for(let x=-150;x<=150;x+=50){ctx.beginPath();ctx.moveTo(X(x),Y(-halfY));ctx.lineTo(X(x),Y(halfY));ctx.stroke()}
 for(let y=-100;y<=100;y+=50){ctx.beginPath();ctx.moveTo(X(-halfX),Y(y));ctx.lineTo(X(halfX),Y(y));ctx.stroke()}
 ctx.setLineDash([]);ctx.strokeStyle='#6888af';ctx.beginPath();ctx.arc(X(0),Y(0),p.radius*scale,0,2*Math.PI);ctx.stroke();
 for(let y=-80;y<=80;y+=40)for(let x=-140;x<=140;x+=40){
 const [u,v]=velocity(x,y,p),m=Math.hypot(u,v);if(m<1e-8)continue;
 const len=Math.min(17,4+m*2),dx=u/m*len,dy=-v/m*len,px=X(x),py=Y(y);
 ctx.strokeStyle='#7088a5';ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+dx,py+dy);ctx.lineTo(px+dx*.7-dy*.2,py+dy*.7+dx*.2);ctx.moveTo(px+dx,py+dy);ctx.lineTo(px+dx*.7+dy*.2,py+dy*.7-dx*.2);ctx.stroke();
 }
 for(const q of particles){
 const warm=q.x*q.x+q.y*q.y<p.radius*p.radius;
 ctx.strokeStyle=warm?'rgba(238,181,104,.65)':'rgba(89,192,244,.55)';ctx.lineWidth=1.25;ctx.beginPath();
 q.trail.forEach(([x,y],i)=>i?ctx.lineTo(X(x),Y(y)):ctx.moveTo(X(x),Y(y)));ctx.lineTo(X(q.x),Y(q.y));ctx.stroke();
 ctx.fillStyle=warm?'#ffe0a5':'#a8e4ff';ctx.fillRect(X(q.x)-1,Y(q.y)-1,2,2);
 }
 ctx.restore();ctx.fillStyle='#c1d0df';ctx.font='11px sans-serif';ctx.fillText('320 × 200 km model domain',8,15);
}
function advance(){
 const p=params();
 for(const q of particles){
 q.trail.push([q.x,q.y]);if(q.trail.length>12)q.trail.shift();
 [q.x,q.y]=rk4(q.x,q.y,dt,p);
 if(Math.abs(q.x)>halfX||Math.abs(q.y)>halfY){q.x=((q.x+halfX)%(2*halfX)+2*halfX)%(2*halfX)-halfX;q.y=((q.y+halfY)%(2*halfY)+2*halfY)%(2*halfY)-halfY;q.trail=[]}
 }
 elapsed+=dt;
}
function schedule(){if(!raf&&playing&&visible&&!document.hidden){last=0;raf=requestAnimationFrame(loop)}}
function loop(t){
 raf=0;if(!playing||!visible||document.hidden)return;
 acc+=Math.min(.1,last?(t-last)/1000:0)*8;last=t;
 while(acc>=dt){advance();acc-=dt}
 draw();metrics();raf=requestAnimationFrame(loop);
}
function sync(){ $('eddy-play').textContent=playing?'Pause':'Play';$('eddy-play').setAttribute('aria-pressed',String(playing));if(playing)schedule();else if(raf){cancelAnimationFrame(raf);raf=0}}
$('eddy-play').addEventListener('click',()=>{playing=!playing;sync()});
$('eddy-step').addEventListener('click',()=>{playing=false;sync();advance();draw();metrics()});
$('eddy-reset').addEventListener('click',reset);
for(const id of ['eddy-jet','eddy-spin','eddy-radius'])$(id).addEventListener('input',()=>{reset()});
const presets={vortex:[0,.04,60],jet:[3,0,60],interaction:[2,.06,60],clockwise:[2,-.06,60]};
document.querySelectorAll('[data-eddy-preset]').forEach(b=>b.addEventListener('click',()=>{const a=presets[b.dataset.eddyPreset];['eddy-jet','eddy-spin','eddy-radius'].forEach((id,i)=>$(id).value=a[i]);reset()}));
new ResizeObserver(draw).observe(canvas);
if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)schedule();else if(raf){cancelAnimationFrame(raf);raf=0}}).observe(canvas);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0}else schedule()});
reset();sync();
