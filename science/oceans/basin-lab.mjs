import {basin} from './basin-model.mjs';
const $=id=>document.getElementById(id),canvas=$('basin-canvas'),ctx=canvas.getContext('2d');
let model,raf=0,playing=false,field;
function reset(){model=basin(49,+$('basin-friction').value,+$('basin-beta').value,+$('basin-wind').value);field=model.field();draw()}
function draw(){
 const p=field,n=model.n,w=canvas.width,h=canvas.height,s=Math.min(w,h)-24,x=(w-s)/2,y=(h-s)/2;
 ctx.fillStyle='#0e1827';ctx.fillRect(0,0,w,h);
 let maxPsi=Math.max(1e-10,...model.psi);
 for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){let v=Math.max(0,Math.min(1,model.psi[j*n+i]/maxPsi));ctx.fillStyle='rgb('+Math.round(16+25*v)+','+Math.round(42+85*v)+','+Math.round(71+110*v)+')';ctx.fillRect(x+i*s/(n-1),y+s-(j+1)*s/(n-1),s/(n-1)+.5,s/(n-1)+.5)}
 ctx.strokeStyle='#d5b37c';ctx.lineWidth=2;ctx.strokeRect(x,y,s,s);
 for(let j=2;j<n-1;j+=3)for(let i=1;i<n-1;i+=3){let k=j*n+i,u=p.u[k],v=p.v[k],m=Math.hypot(u,v);if(m<1e-8)continue;let len=4+17*Math.sqrt(m/Math.max(p.max,1e-9)),dx=u/m*len,dy=-v/m*len,px=x+i*s/(n-1),py=y+s-j*s/(n-1);ctx.strokeStyle='#b8efff';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+dx,py+dy);ctx.lineTo(px+dx*.65-dy*.22,py+dy*.65+dx*.22);ctx.moveTo(px+dx,py+dy);ctx.lineTo(px+dx*.65+dy*.22,py+dy*.65-dx*.22);ctx.stroke()}
 $('basin-residual').textContent=Number.isFinite(p.residual)?p.residual.toExponential(2):'Not started';$('basin-iterations').textContent=String(p.iterations);$('basin-ratio').textContent=p.east>1e-8?(p.west/p.east).toFixed(2)+'×':'—';
 $('basin-status').textContent=p.residual<1e-5?'Converged to discrete steady balance.':p.iterations?'Relaxing toward steady balance; iteration count is not ocean time.':'Ready to solve.';
}
function tick(){raf=0;if(!playing)return;model.sweep(30);field=model.field();draw();if(field.residual<1e-5||field.iterations>=20000){playing=false;sync()}else raf=requestAnimationFrame(tick)}
function sync(){$('basin-run').textContent=playing?'Pause solver':'Solve basin';if(playing&&!raf)raf=requestAnimationFrame(tick);if(!playing&&raf){cancelAnimationFrame(raf);raf=0}}
$('basin-run').onclick=()=>{playing=!playing;sync()};$('basin-reset').onclick=()=>{playing=false;sync();reset()};
for(const id of ['basin-beta','basin-friction','basin-wind'])$(id).oninput=()=>{playing=false;sync();reset();$(id+'-out').textContent=$(id).value};
reset();sync();
