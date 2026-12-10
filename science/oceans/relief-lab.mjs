import {source,parseRelief,nearest,reliefColor} from './relief-data.mjs';
const $=id=>document.getElementById(id),canvas=$('relief-canvas'),ctx=canvas.getContext('2d');let samples=[];
function draw(){
 if(!ctx||!samples.length)return;
 const w=canvas.width,h=canvas.height,dx=w/180,dy=h/90;
 ctx.fillStyle='#142439';ctx.fillRect(0,0,w,h);
 for(const p of samples){const lon=((p.lon+180)%360)-180,x=(lon+180)/360*w,y=(90-p.lat)/180*h;ctx.fillStyle='rgb('+reliefColor(p.z).join(',')+')';ctx.fillRect(x-dx/2,y-dy/2,dx+1,dy+1)}
}
function install(csv,origin){
 const parsed=parseRelief(csv);
 samples=parsed;draw();$('relief-status').textContent=parsed.length.toLocaleString()+' valid samples · '+origin+' · coarse point-sampled map, not navigation data.';
 canvas.hidden=false;$('relief-inspect').textContent='Select the map to inspect the nearest valid elevation sample.';
 let state=null,err=null;
 document.dispatchEvent(new CustomEvent('ocean-relief-ready',{detail:{rows:parsed,origin,accept:s=>state=s,reject:e=>err=e}}));
 $('terrain-status').textContent=state?state.terrainCells.toLocaleString()+' complete grid cells mapped onto the 3D globe · '+origin+'. Vertical exaggeration is adjustable.': '2D map loaded; 3D terrain unavailable: '+(err?.message||'WebGL globe unavailable');
}
$('relief-load').addEventListener('click',async()=>{
 const b=$('relief-load');b.disabled=true;$('relief-status').textContent='Requesting NOAA ETOPO 2022 sampled relief…';
 try{const resp=await fetch(source,{signal:AbortSignal.timeout(20000)});if(!resp.ok)throw Error('HTTP '+resp.status);const csv=await resp.text();install(csv,'NOAA NCEI ETOPO 2022 (ERDDAP source)')}
 catch(e){$('relief-status').textContent='NOAA request unavailable. Download the source CSV and load it locally; no substitute data was generated.'}
 finally{b.disabled=false}
});
$('relief-file').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>5000000)throw Error('file too large');install(await f.text(),'user-supplied CSV; source not independently verified')}catch(err){$('relief-status').textContent='CSV not accepted: '+err.message}});
canvas.addEventListener('click',e=>{
 const r=canvas.getBoundingClientRect(),lon=(e.clientX-r.left)/r.width*360-180,lat=90-(e.clientY-r.top)/r.height*180,p=nearest(samples,lat,lon);
 if(p)$('relief-inspect').textContent='Nearest sample: '+p.lat.toFixed(2)+'° lat, '+(((p.lon+180)%360)-180).toFixed(2)+'° lon · '+(p.z<0?Math.round(-p.z).toLocaleString()+' m below reference surface':Math.round(p.z).toLocaleString()+' m above reference surface');
});
$('relief-download').href=source;
