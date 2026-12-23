import {sci} from '../../lab-core/format.mjs';
const $=id=>document.getElementById(id),canvas=$('flow'),ctx=canvas.getContext('2d',{alpha:false}),raster=document.createElement('canvas'),rc=raster.getContext('2d'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,small=matchMedia('(max-width:850px)').matches;
let worker=null,state=null,revision=0,busy=false,running=false,field='speed',frame=0,last=0,pendingDye=null,error='',lines=[];
const palettes={speed:[[10,18,46],[20,52,108],[30,98,164],[46,152,184],[126,204,184],[252,230,166]],vorticity:[[96,160,246],[40,80,146],[18,20,26],[142,78,40],[246,166,92]],pressure:[[96,160,246],[40,80,146],[18,20,26],[142,96,40],[250,208,124]],dye:[[12,14,20],[24,62,78],[40,136,146],[140,220,196],[250,240,200]]};
const domains={speed:[0,.09,'Velocity magnitude'],vorticity:[-.025,.025,'Signed vorticity'],pressure:[-.004,.004,'Kinematic pressure anomaly'],dye:[0,1,'Passive dye concentration']};
function color(q,p){const x=Math.max(0,Math.min(1,q))*(p.length-1),i=Math.min(p.length-2,Math.floor(x)),f=x-i;return p[i].map((a,k)=>Math.round(a+(p[i+1][k]-a)*f))}
function status(s){$('status').textContent=s}
function controls(){const ready=!!state&&!error;$('run').disabled=!ready;$('step').disabled=!ready||busy||running;$('inject').disabled=!ready;$('export').disabled=!ready;$('run').textContent=running?'Pause simulation':'Play simulation'}
function reset(){running=false;busy=true;state=null;error='';pendingDye=null;lines=[];revision++;controls();status('Initializing numerical field…');const [nx,ny]=$('grid').value.split(',').map(Number);try{if(!worker){worker=new Worker(new URL('./wake-worker.mjs',import.meta.url),{type:'module'});worker.onmessage=receive;worker.onerror=e=>{error=e.message||'Worker unavailable';busy=false;running=false;status(error);controls()}}worker.postMessage({type:'reset',revision,options:{nx,ny,re:Number($('re').value),shape:$('shape').value}})}catch(e){error=e.message;status(error);controls()}}
function send(type,extra={}){if(!worker||busy||!state)return;busy=true;worker.postMessage({type,revision,...extra});controls()}
function receive(e){const m=e.data;if(m.revision!==revision)return;busy=false;if(m.type==='error'){error=m.message;running=false;status('Stopped · '+error);controls();return}state=m;status(running?'Running, worked out live':state.steps?'Paused':'Ready');updateStats();makeLines();draw();controls();if(pendingDye){const p=pendingDye;pendingDye=null;send('dye',p)}}
function updateStats(){const d=state;$('steps').textContent=d.steps.toLocaleString();$('mach').textContent=d.maxMach.toFixed(3);$('density').textContent=d.minR.toFixed(4)+'–'+d.maxR.toFixed(4);$('divergence').textContent=sci(d.divRms);$('vort').textContent=sci(d.vortMax);$('tau').textContent=d.tau.toFixed(5);$('nu').textContent=d.nu.toFixed(4)+' lattice';$('resolution').textContent=d.nx+' × '+d.ny+' cells'}
function sample(x,y){const {nx,ny,mask,u,v}=state;if(x<0||x>=nx-1||y<0||y>=ny-1)return null;const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,k=j*nx+i,ids=[k,k+1,k+nx,k+nx+1],w=[(1-a)*(1-b),a*(1-b),(1-a)*b,a*b];if(ids.some((i,k)=>mask[i]&&w[k]>1e-6))return null;let xx=0,yy=0;for(let i=0;i<4;i++){xx+=u[ids[i]]*w[i];yy+=v[ids[i]]*w[i]}return [xx,yy]}
function makeLines(){lines=[];if(!state||!$('filaments').checked)return;const {nx,ny}=state,dx=small?7:5,dy=small?5:3.8;
 function dir(x,y){const q=sample(x,y);if(!q)return null;const m=Math.hypot(...q);return m>.001?[q[0]/m,q[1]/m,m]:null}
 for(let j=2;j<ny-2;j+=dy)for(let i=2;i<nx-2;i+=dx*2){const x=i+.7*Math.sin(i*1.7+j*.3),y=j+.6*Math.sin(j*2+i);const q=dir(x,y);if(!q)continue;const path=[[x,y]],step=.9;let a=x,b=y;
 for(let n=0;n<22;n++){const d=dir(a,b);if(!d)break;const h=dir(a+d[0]*step/2,b+d[1]*step/2);if(!h)break;const xx=a+h[0]*step,yy=b+h[1]*step;if(!dir(xx,yy))break;a=xx;b=yy;path.push([a,b])}
 if(path.length>4)lines.push({path,speed:q[2],phase:(i+j*7)%19});
 }}
function fit(){const b=canvas.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),w=Math.max(1,Math.round(b.width*dpr)),h=Math.max(1,Math.round(b.height*dpr));if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}return {w,h,dpr}}
function draw(){const {w,h,dpr}=fit();ctx.fillStyle='#0c0f15';ctx.fillRect(0,0,w,h);if(!state)return;
 const {nx,ny,u,v,mask,rho,vorticity,dye}=state,lo=domains[field][0],hi=domains[field][1],palette=palettes[field];
 if(raster.width!==nx||raster.height!==ny){raster.width=nx;raster.height=ny}
 const image=rc.createImageData(nx,ny);
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=y*nx+x,k=((ny-1-y)*nx+x)*4;let rgb;
 if(mask[i])rgb=[70,62,51];else{const q=field==='speed'?Math.hypot(u[i],v[i]):field==='pressure'?(rho[i]-1)/3:field==='vorticity'?vorticity[i]:dye[i];rgb=color((q-lo)/(hi-lo),palette);if(field!=='dye'&&$('dye-on').checked){const a=Math.min(.8,dye[i]);rgb=rgb.map((v,j)=>Math.round(v*(1-a)+[128,244,192][j]*a))}}
 image.data.set([...rgb,255],k)}
 rc.putImageData(image,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(raster,0,0,w,h);
 // Fine lines are drawn at a fixed physical pixel width, not blurred world-space ribbons.
 const sx=w/(nx-1),sy=h/(ny-1),ypos=y=>h-y*sy;
 if($('filaments').checked){ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=.65*dpr;
 for(const l of lines){const p=l.path,light=Math.min(1,l.speed/.075);ctx.strokeStyle=field==='vorticity'?'rgba(213,237,245,.34)':'rgba('+Math.round(130+100*light)+','+Math.round(204+38*light)+',239,'+(.40+light*.30)+')';ctx.beginPath();ctx.moveTo(p[0][0]*sx,ypos(p[0][1]));for(let i=1;i<p.length;i++)ctx.lineTo(p[i][0]*sx,ypos(p[i][1]));ctx.stroke();
 if(running&&!reduced){const k=1+Math.floor((frame*.65+l.phase)%(p.length-1));ctx.strokeStyle='rgba(249,246,222,.82)';ctx.lineWidth=.9*dpr;ctx.beginPath();ctx.moveTo(p[k-1][0]*sx,ypos(p[k-1][1]));ctx.lineTo(p[k][0]*sx,ypos(p[k][1]));ctx.stroke();ctx.lineWidth=.65*dpr}
 }}
 // Draw only actual numerical solid boundaries, with a fine coastal edge.
 ctx.fillStyle='#463e33';ctx.strokeStyle='#d8bf8e';ctx.lineWidth=1.1*dpr;ctx.beginPath();
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=y*nx+x;if(!mask[i])continue;const px=x*sx,py=ypos(y);ctx.fillRect(px-sx*.5,py-sy*.5,sx+.35,sy+.35);
 if(x===0||!mask[i-1]){ctx.moveTo(px-sx*.5,py-sy*.5);ctx.lineTo(px-sx*.5,py+sy*.5)}if(x===nx-1||!mask[i+1]){ctx.moveTo(px+sx*.5,py-sy*.5);ctx.lineTo(px+sx*.5,py+sy*.5)}if(y===0||!mask[i-nx]){ctx.moveTo(px-sx*.5,py+sy*.5);ctx.lineTo(px+sx*.5,py+sy*.5)}if(y===ny-1||!mask[i+nx]){ctx.moveTo(px-sx*.5,py-sy*.5);ctx.lineTo(px+sx*.5,py-sy*.5)}}
 ctx.stroke();frame++}
function changeField(f){field=f;document.querySelectorAll('[data-field]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.field===f)));const [lo,hi,title]=domains[f];$('field-title').textContent=title;$('legend-low').textContent=lo;$('legend-high').textContent=hi+(f==='dye'?'':' lattice');$('gradient').style.background='linear-gradient(90deg,'+palettes[f].map(c=>'rgb('+c.join(',')+')').join(',')+')';draw()}
function inject(x,y){if(!state)return;if(busy){pendingDye={x,y};return}send('dye',{x,y})}
$('run').onclick=()=>{running=!running;status(running?'Running, worked out live':'Paused');controls()};$('step').onclick=()=>send('step',{count:24});$('reset').onclick=reset;
$('shape').onchange=$('grid').onchange=reset;$('re').oninput=e=>$('re-out').textContent=e.target.value;$('re').onchange=reset;$('rate').oninput=e=>$('rate-out').textContent=e.target.value;
$('filaments').onchange=()=>{makeLines();draw()};$('dye-on').onchange=draw;$('inject').onclick=()=>inject(state.nx*.12,state.ny*.47);
document.querySelectorAll('[data-field]').forEach(b=>b.onclick=()=>changeField(b.dataset.field));
canvas.addEventListener('pointerdown',e=>{if(!state)return;const b=canvas.getBoundingClientRect();inject((e.clientX-b.left)/b.width*(state.nx-1),(1-(e.clientY-b.top)/b.height)*(state.ny-1))});
canvas.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();if(state)inject(state.nx*.12,state.ny*.47)}});
$('export').onclick=()=>{if(!state)return;const d={schema:1,method:'independent D2Q9 BGK',units:'lattice',shape:$('shape').value,...state};for(const k of ['u','v','rho','vorticity','dye','mask'])d[k]=Array.from(d[k]);const url=URL.createObjectURL(new Blob([JSON.stringify(d)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='hive-cfd-'+state.steps+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
new ResizeObserver(draw).observe(canvas);if(small)$('grid').value='120,60';
// the wake needs a while to form, so it starts by itself unless motion is turned down; it waits while it is off the screen
let onScreen=true,opening=!reduced;new IntersectionObserver(([e])=>{onScreen=e.isIntersecting}).observe(canvas);
function tick(now){if(opening&&state&&!busy){opening=false;$('run').click()}if(running&&onScreen&&!document.hidden&&!busy&&now-last>65){last=now;send('step',{count:Number($('rate').value)})}requestAnimationFrame(tick)}
window.__wakeStats=()=>state?{steps:state.steps,nx:state.nx,ny:state.ny,field,lines:lines.length,running,busy,maxMach:state.maxMach,minR:state.minR,maxR:state.maxR,divRms:state.divRms,dyeMax:Math.max(...state.dye),error}:null;
reset();requestAnimationFrame(tick);
