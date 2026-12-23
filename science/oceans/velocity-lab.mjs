import {oscarSource,parseVelocity} from './velocity-grid.mjs';
import {decodeSnapshot,decodeBandedSnapshot} from './snapshot-data.mjs';
import {velocityTimeline} from './velocity-timeline.mjs';
const $=id=>document.getElementById(id);
function install(csv,origin){
 return installGrid(parseVelocity(csv),origin);
}
function installGrid(grid,origin,focus=false){
 let result=null,error=null;
 document.dispatchEvent(new CustomEvent('ocean-velocity-ready',{detail:{grid,origin,focus,accept:s=>result=s,reject:e=>error=e}}));
 if(error||!result)throw error||Error('3D globe unavailable');
 $('velocity-status').textContent=origin+' · snapshot '+grid.time+' · '+grid.nx+' × '+grid.ny+' grid · '+grid.wet.length.toLocaleString()+' valid velocity samples'+(grid.depth===null?'':' · source depth coordinate '+grid.depth+' m')+'. Frozen field, not a forecast.';
}
$('velocity-load').addEventListener('click',async()=>{
 const b=$('velocity-load');b.disabled=true;$('velocity-status').textContent='Requesting historical OSCAR snapshot from NOAA…';
 try{const res=await fetch(oscarSource,{signal:AbortSignal.timeout(25000)});if(!res.ok)throw Error('HTTP '+res.status);install(await res.text(),'ESR OSCAR legacy product via NOAA ERDDAP')}
 catch(e){$('velocity-status').textContent='Source request or validation failed: '+e.message+'. Use the source CSV download or import another supported snapshot. Existing globe mode is retained when possible.'}
 finally{b.disabled=false}
});
$('velocity-file').addEventListener('change',async e=>{
 const file=e.target.files[0];if(!file)return;
 try{if(file.size>40000000)throw Error('CSV exceeds 40 MB');install(await file.text(),'User-imported data (provenance not independently verified)')}
 catch(err){$('velocity-status').textContent='CSV not accepted: '+err.message}
});
$('velocity-download').href=oscarSource;

async function bundled(button,file,label,focus){
 if(button.disabled)return false;button.disabled=true;$('velocity-status').textContent='Loading bundled historical current snapshot…';
 try{const res=await fetch('./data/'+file,{signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error('HTTP '+res.status);const p=await res.json();installGrid(decodeSnapshot(p),p.source+' · '+label,focus);$('velocity-status').textContent+=' Source SHA-256: '+p.sourceSha256.slice(0,12)+'…';return true}
 catch(e){$('velocity-status').textContent='Bundled historical snapshot unavailable: '+e.message+'. Existing globe retained.';return false}finally{button.disabled=false}
}
const historical=$('velocity-historical'),global=$('velocity-global');
historical?.addEventListener('click',()=>bundled(historical,'north-atlantic-2015.json','North Atlantic · 0.2° resampling',true));
global?.addEventListener('click',()=>bundled(global,'global-2015.json','Global · 1° resampling · 80°S–80°N','world'));

const timelineButton=$('velocity-timeline'),timelineControls=$('timeline-controls'),hours=$('timeline-hours'),play=$('timeline-play'),step=$('timeline-step');
let series=null,playing=false,timer=null,elapsed=0,loadId=0;
function pause(){playing=false;clearTimeout(timer);timer=null;play.textContent='Play historical flow';play.setAttribute('aria-pressed','false')}
function clearTimeline(){pause();series=null;timelineControls.hidden=true}
document.addEventListener('ocean-timeline-cleared',clearTimeline);
document.addEventListener('ocean-timeline-pause',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
for(const id of ['velocity-global','velocity-historical','velocity-load','velocity-file','velocity-hd','velocity-qd'])$(id).addEventListener(id==='velocity-file'?'change':'click',()=>{loadId++;pause()},{capture:true});
function event(name,detail){let result,error;document.dispatchEvent(new CustomEvent(name,{detail:{...detail,accept:s=>result=s,reject:e=>error=e}}));if(error||!result)throw error||Error('3D globe unavailable');return result}
function updateTimeline(s,transport){elapsed=s.timelineSeconds;hours.value=String(elapsed/3600);$('timeline-date').textContent=new Date(s.time).toISOString().slice(0,16).replace('T',' ')+' UTC';$('timeline-status').textContent=(elapsed%86400===0?'Source snapshot':'Interpolated field')+' · '+s.active+' tracked particles · '+(transport?'Forward integration':'New tracer cohort');step.disabled=elapsed>=series.duration;play.disabled=step.disabled;if(step.disabled)pause()}
function seek(t,transport){if(!series)return false;try{const s=event('ocean-timeline-seek',{seconds:t,transport});updateTimeline(s,transport);return true}catch(e){pause();$('timeline-status').textContent='Timeline stopped: '+e.message;return false}}
function cycle(){if(!playing||!series)return;if(!seek(Math.min(series.duration,elapsed+21600),true))return;if(playing)timer=setTimeout(cycle,1600)}
timelineButton.onclick=async()=>{const id=++loadId;pause();timelineButton.disabled=true;$('velocity-status').textContent='Loading three historical HYCOM fields…';
 try{const files=['global-2015.json','global-2015-01-03.json','global-2015-01-04.json'];const grids=await Promise.all(files.map(async file=>{const r=await fetch('./data/'+file,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('HTTP '+r.status+' for '+file);return decodeSnapshot(await r.json())}));if(id!==loadId)return;const next=velocityTimeline(grids),s=event('ocean-timeline-ready',{series:next,origin:'HYCOM GOFS 3.1 · January 2–4, 2015'});series=next;timelineControls.hidden=false;hours.max=String(series.duration/3600);updateTimeline(s,false);$('velocity-status').textContent='HYCOM historical reanalysis · 3 daily surface fields · 1° grid · 48 hours. No forecast or extrapolation.'}
 catch(e){if(id===loadId)$('velocity-status').textContent='Historical timeline unavailable: '+e.message}finally{timelineButton.disabled=false}};
hours.onchange=()=>{pause();seek(Number(hours.value)*3600,false)};
step.onclick=()=>{pause();if(series)seek(Math.min(series.duration,elapsed+21600),true)};
play.onclick=()=>{if(playing){pause();return}if(!series||elapsed>=series.duration)return;playing=true;play.textContent='Pause historical flow';play.setAttribute('aria-pressed','true');cycle()};

function detail(idName,manifestName,label){const hd=$(idName);
hd.onclick=async()=>{const id=loadId;hd.disabled=true;$('velocity-status').textContent='Loading detailed HYCOM field and checking source bands…';
 try{const load=async file=>{const r=await fetch('./data/'+file,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('HTTP '+r.status+' for '+file);return r.json()};const m=await load(manifestName),grid=await decodeBandedSnapshot(m,load);if(id!==loadId)return;installGrid(grid,m.source+' · '+label+' · 80°S–80°N','world');$('velocity-status').textContent+=' All packed latitude checksums verified. Source SHA-256: '+m.sourceSha256.slice(0,12)+'…'}
 catch(e){if(id===loadId)$('velocity-status').textContent='Global detail unavailable: '+e.message+'. Existing field retained when possible.'}finally{hd.disabled=false}};

}
detail('velocity-hd','global-hd-manifest.json','Global detail · 0.5° resampling');
detail('velocity-qd','global-qd-manifest.json','Global ultra detail · 0.25° resampling');

// Reopen a station's exact archived field after an immersive expedition. No remote data.
async function restoreExpedition(){
 const q=new URLSearchParams(location.search);if(q.get('return')!=='expedition')return;
 const lat=Number(q.get('lat')),lon=Number(q.get('lon')),res=Number(q.get('resolution')),t=Date.parse(q.get('time')),start=Date.UTC(2015,0,2);
 if(!q.has('lat')||!q.has('lon')||!Number.isFinite(lat)||Math.abs(lat)>80||!Number.isFinite(lon)||Math.abs(lon)>360||![.2,.25,.5,1].includes(res)||!Number.isFinite(t)||t<start||t>start+172800000||(res!==1&&t!==start)){ $('velocity-status').textContent='Invalid archived expedition station.';return }
 const id=++loadId;pause();$('velocity-status').textContent='Restoring archived expedition station…';
 const load=async file=>{const r=await fetch('./data/'+file,{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
 try{
  let grid;
  if(res===.2)grid=decodeSnapshot(await load('north-atlantic-2015.json'));
  else if(res===.25||res===.5)grid=await decodeBandedSnapshot(await load(res===.25?'global-qd-manifest.json':'global-hd-manifest.json'),load);
  else if(t===start)grid=decodeSnapshot(await load('global-2015.json'));
  else{const files=['global-2015.json','global-2015-01-03.json','global-2015-01-04.json'];const frames=await Promise.all(files.map(async f=>decodeSnapshot(await load(f))));const next=velocityTimeline(frames);grid=next.frame(t/1000-next.start)}
  if(id!==loadId)return;
  if(!grid.sample(lat,lon))throw Error('Station has no valid source velocity');
  installGrid(grid,'Restored HYCOM expedition · frozen field',false);
  event('ocean-station-restore',{lat,lon});
  $('velocity-status').textContent+=' · selected station restored; tracer history reset.';
 }catch(e){if(id===loadId)$('velocity-status').textContent='Expedition restoration unavailable: '+e.message}
}
async function loadDefaultVelocity(){
 const q=new URLSearchParams(location.search);
 if(q.get('nowebgl')==='1'||document.body.classList.contains('no-webgl')){document.dispatchEvent(new Event('ocean-default-velocity-failed'));return}
 const startHash=location.hash;
 if(q.get('return')==='expedition'){
  await restoreExpedition();
  if(window.__oceanStats?.().dataMode==='velocity')return;
 }
 const ok=await bundled(global,'global-2015.json','Global · 1° resampling · 80°S–80°N','world');
 if(!ok){document.dispatchEvent(new Event('ocean-default-velocity-failed'));return}
 if(startHash){
  history.replaceState(null,'',location.pathname+location.search+startHash);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
 }
}
loadDefaultVelocity();
