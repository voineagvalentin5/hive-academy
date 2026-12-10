import {oscarSource,parseVelocity} from './velocity-grid.mjs';
import {decodeSnapshot} from './snapshot-data.mjs';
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

const historical=$('velocity-historical');if(historical)historical.addEventListener('click',async()=>{historical.disabled=true;$('velocity-status').textContent='Loading bundled historical surface-current snapshot…';try{const res=await fetch('./data/north-atlantic-2015.json',{signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error('HTTP '+res.status);const p=await res.json();installGrid(decodeSnapshot(p),p.source+' · North Atlantic · 0.2° resampling',true);$('velocity-status').textContent+=' Source SHA-256: '+p.sourceSha256.slice(0,12)+'…';}catch(e){$('velocity-status').textContent='Bundled historical snapshot unavailable: '+e.message+'. Existing globe retained.'}finally{historical.disabled=false}});
