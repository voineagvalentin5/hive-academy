// The wind archive: two days of NOAA reanalysis winds on the Earth. The colors and the lines are read from the archive's own grid;
// the spherical mesh is used only to count how much of the Earth the archive covers.
import * as THREE from '/tour/vendor/build/three.module.js';
import {handheld,globeSegments,researchEarth,sizeGlobe,queuedDraw} from './globe-render-budget.mjs';
import {historicalWind} from './historical-wind.mjs';
import {sphericalMesh} from './spherical-mesh.mjs';
import {streamlineField} from './streamline-field.mjs';
import {createWindLines,runWindLines,HEAD_SPEED} from './wind-lines.mjs';
import {pressureSection} from './pressure-section.mjs';
import {pressureShellLayout,pressureShellTexture} from './pressure-shells.mjs';
import {historicalThermodynamics,heightRadius} from './historical-thermodynamics.mjs';
import {hydrostaticColumn,hydrostaticSummary} from './hydrostatic-validation.mjs';
import {historicalHumidity,moistColumn,moistSummary} from './moist-thermodynamics.mjs';
import {atmosphere} from './standard-atmosphere.mjs';
import {LOW_HIGH,TWO_SIDED,rampColor,rampCss,rampGLSL} from '../lab-core/ramp.mjs';
import {sci,signed} from '../lab-core/format.mjs';
import {clamp} from '../lab-core/runtime.mjs';

const $=id=>document.getElementById(id),host=$('view'),canvas=$('globe'),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.01,100),group=new THREE.Group();scene.add(group);
const FAST=80,DEG=180/Math.PI,still=matchMedia('(prefers-reduced-motion: reduce)');
let renderer;try{renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:!handheld});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping}catch(e){$('status').textContent='The 3D globe needs WebGL. The slice and the numbers below still work.'}
const globe=researchEarth(THREE,group,()=>drawNext()),earth=globe.surface;globe.uniforms.dim.value=.9; // full daylight until there are winds to read on top of it
$('view-load').onclick=()=>$('load').click();

// ---------------------------------------------------------------- words and numbers
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const when=t=>{const d=new Date(t);return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}, ${d.toISOString().slice(11,16)} UTC`};
const side=(v,plus,minus,d)=>{const n=Math.abs(v).toFixed(d);return Number(n)===0?'0°':`${n}° ${v<0?minus:plus}`},latName=(v,d=0)=>side(v,'N','S',d),lonName=(v,d=0)=>side(v,'E','W',d),place=(lat,lon,d=0)=>`${latName(lat,d)}, ${lonName(lon,d)}`;
const whole=v=>Math.round(v).toLocaleString('en-US'),meters=v=>v===null||!Number.isFinite(v)?'No data':whole(v)+' m',num=(v,d,unit='')=>v===null||v===undefined||!Number.isFinite(v)?'No data':signed(v,d)+unit,tiny=(v,unit='')=>v===null||!Number.isFinite(v)?'No data':sci(v)+unit;
const COMPASS=['the north','the northeast','the east','the southeast','the south','the southwest','the west','the northwest'];
/** where this pressure usually is, from the US Standard Atmosphere; the real height changes from day to day */
function usualHeight(p){let a=0,b=86000;for(let i=0;i<50;i++){const m=(a+b)/2;if(atmosphere(m).p>p*100)a=m;else b=m}return a/1000}
const heightName=p=>`${p} hPa, about ${usualHeight(p).toFixed(1)} km up`;
function metrics(box,rows){box.replaceChildren(...rows.map(([name,value])=>{const d=document.createElement('div'),a=document.createElement('small'),b=document.createElement('strong');d.className='metric';a.textContent=name;b.textContent=value;d.append(a,b);return d}))}
function svgEl(name,attrs,content){const e=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(content!==undefined)e.textContent=content;return e}
function save(name,rows){const u=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}

// ---------------------------------------------------------------- the wind of one moment and one height, on the archive's grid
function windGrid(archive,t,level){
 const nx=Math.round(360/archive.dx),ny=Math.round(180/archive.dy)+1,u=new Float32Array(nx*ny).fill(NaN),v=u.slice(),texels=new Uint16Array(4*nx*ny),half=THREE.DataUtils.toHalfFloat,one=half(1);let peak=null;
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i,lat=Math.min(90,-90+j*archive.dy),lon=i*archive.dx,q=archive.sample(t,level,lat,lon);if(!q)continue;u[k]=q.u;v[k]=q.v;texels.set([half(q.u),half(q.v),one,one],4*k);if(!peak||q.speed>peak.speed)peak={speed:q.speed,lat,lon:lon>180?lon-360:lon}}
 /** wind at a direction from the center of the Earth, as a vector; zero where the archive has nothing */
 function velocity(r){const lat=Math.asin(clamp(r[2],-1,1)),lon=Math.atan2(r[1],r[0]),x=((lon*DEG+360)%360)/archive.dx,y=clamp((lat*DEG+90)/archive.dy,0,ny-1),i=Math.floor(x)%nx,n=(i+1)%nx,j=Math.min(ny-2,Math.floor(y)),a=x-Math.floor(x),b=y-j;
  const at=f=>(1-b)*((1-a)*f[j*nx+i]+a*f[j*nx+n])+b*((1-a)*f[(j+1)*nx+i]+a*f[(j+1)*nx+n]),e=at(u),k=at(v);if(!Number.isFinite(e+k))return [0,0,0];
  return [-e*Math.sin(lon)-k*Math.sin(lat)*Math.cos(lon),e*Math.cos(lon)-k*Math.sin(lat)*Math.sin(lon),k*Math.cos(lat)]}
 return {nx,ny,texels,peak,velocity};
}
const mesh=sphericalMesh(4),stream=streamlineField(mesh,{nearest:()=>0,sample:(frame,r)=>({cell:0,velocity:frame.wind.velocity(r)})}),pos=(r,k=1)=>[k*r[0],k*r[2],-k*r[1]];
// the shader interpolates the two parts of the wind between grid points, as the archive does, and then takes the speed
const flow={flow:{value:null},size:{value:new THREE.Vector2(1,1)}},overlay=new THREE.Mesh(new THREE.SphereGeometry(1.006,...globeSegments),new THREE.ShaderMaterial({uniforms:flow,transparent:true,depthWrite:false,vertexShader:'varying vec3 r;void main(){r=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform sampler2D flow;uniform vec2 size;varying vec3 r;
${rampGLSL('heat',LOW_HIGH)}
void main(){vec3 p=normalize(vec3(r.x,-r.z,r.y));vec2 at=vec2(atan(p.y,p.x)/6.28318530718,asin(clamp(p.z,-1.,1.))/3.14159265359+.5);
vec4 w=texture2D(flow,vec2(at.x+.5/size.x,(at.y*(size.y-1.)+.5)/size.y));float s=length(w.rg)/${FAST.toFixed(1)};gl_FragColor=vec4(heat(s),smoothstep(.97,1.,w.b)*smoothstep(.02,.4,s)*.88);}`}));overlay.renderOrder=2;overlay.visible=false;group.add(overlay);
function paintField(wind){flow.flow.value?.dispose();const x=new THREE.DataTexture(wind.texels,wind.nx,wind.ny,THREE.RGBAFormat,THREE.HalfFloatType);x.wrapS=THREE.RepeatWrapping;x.minFilter=x.magFilter=THREE.LinearFilter;x.needsUpdate=true;flow.flow.value=x;flow.size.value.set(wind.nx,wind.ny)}
const LINE_RADIUS=1.02,windLines=createWindLines(THREE,{radius:LINE_RADIUS}),lines=windLines.object;lines.visible=false;group.add(lines);
const transect=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xffd480,transparent:true,opacity:.95,depthWrite:false}));transect.renderOrder=6;group.add(transect);
const shells=new THREE.Group();group.add(shells);let shellCache=new Map(),shellTime=null,shellExtent=1.045;

let section,thermo=null,thermoGeneration=0,archive,frame,t,level,selection,timer=null,yaw=-.36,pitch=.18,zoom=1,stats={loaded:false,coverage:0,segments:0},loadGeneration=0;
function render(){if(!renderer)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;sizeGlobe(renderer,canvas,w,h);camera.aspect=w/h;const half=Math.atan(Math.tan(Math.PI/10)*Math.min(1,camera.aspect));camera.position.set(0,0,1.12*shellExtent/Math.sin(half)*zoom);camera.updateProjectionMatrix();group.rotation.set(pitch,yaw,0);renderer.render(scene,camera)}
const drawNext=queuedDraw(render),syncLines=runWindLines({host,lines:[windLines],draw:render});
function pause(){clearInterval(timer);timer=null;$('play').textContent='Play';$('play').setAttribute('aria-pressed','false')}

// ---------------------------------------------------------------- the place that was clicked
function inspect(){
 if(!archive||!selection)return;const [lat,lon]=selection,q=archive.sample(t,level,lat,lon),h=thermo?.sample(t,level,lat,lon);
 metrics($('sample'),[['Where you clicked',place(lat,lon,1)],['Wind speed',q?`${q.speed.toFixed(1)} m/s, ${whole(q.speed*3.6)} km/h`:'No data'],['Blows toward',!q?'No data':q.heading===null?'Calm air':COMPASS[Math.round(q.heading/45)%8]]]);
 metrics($('thermo-sample'),h?[['Temperature',h.temperature===null?'No data':signed(h.temperature-273.15,1)+' °C'],['Geopotential height',h.height===null?'No data':whole(h.height)+' m'],['Dry potential temperature',num(h.potentialTemperature,1,' K')],['Dry density',num(h.density,3,' kg/m³')]]:[]);
}

// ---------------------------------------------------------------- the slice
const plotWidth=svg=>Math.max(290,Math.round(svg.clientWidth||720)),MODES={speed:'Wind speed',u:'Wind to the east or west',v:'Wind to the north or south',shear:'Change in the wind between two heights',logshear:'Change in the wind for each step in log-pressure'};
let slice=null;
function paintSection(){
 if(!archive)return;const orientation=$('section-orientation').value,coordinate=Number($('section-coordinate').value),mode=$('section-mode').value,polar=orientation==='meridional';section=pressureSection(archive,t,{orientation,coordinate});
 const shear=mode==='shear'||mode==='logshear',signedMode=mode==='u'||mode==='v',stops=signedMode?TWO_SIDED:LOW_HIGH,max=mode==='logshear'?160:FAST;
 const rows=shear?section.shear.map(x=>x.samples.map(q=>q?(mode==='logshear'?q.perLogPressure:q.magnitude):null)):section.rows.map(row=>row.map(q=>q?q[mode]:null)),labels=shear?section.shear.map(x=>[x.lower+' → '+x.upper]):section.levels.map(p=>[p+' hPa',usualHeight(p).toFixed(1)+' km']);
 const svg=$('section-plot'),W=plotWidth(svg),left=shear?92:74,right=16,top=14,bottom=34,dy=Math.max(15,Math.min(58,210/Math.max(1,rows.length))),H=Math.max(110,top+bottom+dy*rows.length),n=section.columns.length,dx=(W-left-right)/n;let missing=0;
 svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.replaceChildren();
 for(let i=0;i<rows.length;i++){const y=top+(rows.length-1-i)*dy,two=labels[i].length>1&&dy>32;
  svg.append(svgEl('text',{x:left-12,y:y+dy/2+(two?-2:4),fill:'#ece8e1','font-size':13,'text-anchor':'end'},labels[i][0]));if(two)svg.append(svgEl('text',{x:left-12,y:y+dy/2+15,fill:'#9d988f','font-size':12,'text-anchor':'end'},labels[i][1]));
  for(let j=0;j<n;j++){const v=rows[i][j];if(v===null)missing++;svg.append(svgEl('rect',{x:(left+j*dx).toFixed(2),y:(y+2).toFixed(2),width:(dx+.5).toFixed(2),height:Math.max(1,dy-4).toFixed(2),fill:v===null?'#3a3b40':`rgb(${rampColor(stops,signedMode?.5+v/(2*max):v/max).join(',')})`}))}}
 if(!rows.length)svg.append(svgEl('text',{x:W/2,y:H/2,fill:'#b9b4ab','text-anchor':'middle','font-size':14},'This needs at least two heights.'));
 for(const part of [0,.25,.5,.75,1]){const j=Math.round(part*(n-1)),x=left+(j+.5)*dx,name=polar?latName:lonName;svg.append(svgEl('line',{x1:x,x2:x,y1:top+rows.length*dy,y2:top+rows.length*dy+5,stroke:'rgba(255,255,255,.3)'}),svgEl('text',{x:part===0?left:part===1?W-right:x,y:H-11,fill:'#b9b4ab','font-size':12.5,'text-anchor':part===0?'start':part===1?'end':'middle'},name(section.columns[j])))}
 slice={W,left,dx,n};const cursor={y1:top-4,y2:top+rows.length*dy+4};svg.append(svgEl('line',{class:'section-cursor',...cursor,stroke:'#0e0f13','stroke-width':6,'stroke-opacity':.75}),svgEl('line',{class:'section-cursor',...cursor,stroke:'#ffd98c','stroke-width':2.5}));
 $('section-coordinate-name').textContent=polar?'Longitude':'Latitude';$('section-coordinate-label').textContent=(polar?lonName:latName)(coordinate,1);$('section-head').textContent=MODES[mode]+(polar?', from pole to pole along '+lonName(coordinate,1):', around the Earth at '+latName(coordinate,1));
 const [minus,plus]=mode==='u'?['to the west','to the east']:['to the south','to the north'];$('section-min').textContent=signedMode?`${max} m/s ${minus}`:'0 m/s';$('section-unit').textContent=signedMode?'0':'';$('section-max').textContent=signedMode?`${max} m/s ${plus}`:`${max} m/s or more`;$('section-legend').style.background=rampCss(stops);
 const pts=[];for(let i=0;i<=180;i++){const a=(polar?-90+i:coordinate)/DEG,b=(polar?coordinate:-180+2*i)/DEG;pts.push(...pos([Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a)],1.028))}transect.geometry.dispose();transect.geometry=new THREE.BufferGeometry();transect.geometry.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
 stats.section={orientation,coordinate,mode,levels:section.levels.length,columns:n,missing};readSection();render();
}
function readSection(){
 if(!section)return;const j=Number($('section-sample').value),mode=$('section-mode').value,shear=mode==='shear'||mode==='logshear',at=section.columns[j];$('section-sample-label').textContent=(section.orientation==='meridional'?latName:lonName)(at,1);
 for(const e of document.querySelectorAll('.section-cursor')){const x=slice.left+(j+.5)*slice.dx;e.setAttribute('x1',x);e.setAttribute('x2',x)}
 const text=v=>v===null?'No data':signed(v,2)+' m/s';metrics($('section-readout'),shear?section.shear.map(r=>{const q=r.samples[j];return [`${r.lower}→${r.upper} hPa: `,text(q?(mode==='logshear'?q.perLogPressure:q.magnitude):null)]}):section.levels.map((p,i)=>{const q=section.rows[i][j];return [p+' hPa: ',text(q?q[mode]:null)]}));
}
$('section-orientation').onchange=()=>{const a=$('section-coordinate');a.min=$('section-orientation').value==='meridional'?-180:-90;a.max=-Number(a.min);a.value=0;paintSection()};$('section-coordinate').oninput=paintSection;$('section-mode').onchange=paintSection;$('section-sample').oninput=readSection;
$('section-focus').onclick=()=>{if(!selection){$('section-head').textContent='Click the globe first, then cut through that place.';return}const a=$('section-coordinate'),v=selection[$('section-orientation').value==='meridional'?1:0];a.value=Math.round(v/2.5)*2.5;paintSection()};
for(const name of ['pointermove','pointerdown'])$('section-plot').addEventListener(name,e=>{if(!section)return;const b=e.currentTarget.getBoundingClientRect(),j=Math.floor(((e.clientX-b.left)*slice.W/b.width-slice.left)/slice.dx);$('section-sample').value=clamp(j,0,section.columns.length-1);readSection()});
$('section-export').onclick=()=>{if(!section)return;const rows=['utc,orientation,fixed_coordinate_deg,transect_coordinate_deg,pressure_hpa,upper_pressure_hpa,east_m_s,north_m_s,speed_m_s,du_m_s,dv_m_s,shear_m_s,shear_per_log_pressure'];for(let i=0;i<section.levels.length;i++)for(let j=0;j<section.columns.length;j++){const q=section.rows[i][j],d=section.shear[i]?.samples[j];rows.push([new Date(t).toISOString(),section.orientation,section.coordinate,section.columns[j],section.levels[i],section.shear[i]?.upper??'',q?.u??'',q?.v??'',q?.speed??'',d?.du??'',d?.dv??'',d?.magnitude??'',d?.perLogPressure??''].join(','))}save('hive-pressure-section.csv',rows)};

// ---------------------------------------------------------------- every height as a layer
function clearShells(){for(const o of [...shells.children]){shells.remove(o);o.geometry.dispose();o.material.dispose()}for(const o of shellCache.values())o.texture.dispose();shellCache.clear();shellTime=null}
function scalarTexture(p,field){const width=handheld?144:288,height=width/2,rgba=new Uint8Array(width*height*4);let valid=0,peak=-Infinity;for(let y=0;y<height;y++)for(let x=0;x<width;x++){const q=thermo.sample(t,p,-90+(y+.5)*180/height,-180+(x+.5)*360/width)?.[field];if(q===null||!Number.isFinite(q))continue;valid++;peak=Math.max(peak,q);rgba.set([...rampColor(LOW_HIGH,field==='temperature'?(q-190)/120:q/12000),220],4*(y*width+x))}return {width,height,rgba,valid,peak:valid?peak:null}}
function shellGeometry(row,heightMode){const g=new THREE.SphereGeometry(row.radius,...globeSegments);if(!heightMode)return {geometry:g,extent:row.radius};const a=g.getAttribute('position');let extent=0;for(let i=0;i<a.count;i++){const v=new THREE.Vector3(a.getX(i),a.getY(i),a.getZ(i)).normalize(),z=thermo.sample(t,row.pressure,Math.asin(clamp(v.y,-1,1))*DEG,Math.atan2(-v.z,v.x)*DEG)?.height;if(z===null||!Number.isFinite(z)){g.dispose();return null}const r=heightRadius(z,100);extent=Math.max(extent,r);a.setXYZ(i,v.x*r,v.y*r,v.z*r)}a.needsUpdate=true;g.computeBoundingSphere();return {geometry:g,extent}}
function shellData(p){if(shellTime!==t){for(const o of shellCache.values())o.texture.dispose();shellCache.clear();shellTime=t}const field=$('shell-field').value,key=p+'|'+field;if(!shellCache.has(key)){const q=field==='wind'?pressureShellTexture(archive,t,p,handheld||archive.levels.length>6?{width:144,height:72}:{}):scalarTexture(p,field),texture=new THREE.DataTexture(q.rgba,q.width,q.height,THREE.RGBAFormat);texture.wrapS=THREE.RepeatWrapping;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;shellCache.set(key,{...q,texture})}return shellCache.get(key)}
const FIELDS={wind:{name:'Wind speed',low:'0 m/s',high:'80 m/s or more',top:v=>'up to '+v.toFixed(1)+' m/s'},temperature:{name:'Air temperature',low:'−83 °C',high:'37 °C or more',top:v=>'up to '+signed(v-273.15,1)+' °C'},height:{name:'Geopotential height',low:'0 m',high:'12,000 m or more',top:v=>'up to '+whole(v)+' m'}};
function paintShells(){
 if(!archive)return;for(const o of [...shells.children]){shells.remove(o);o.geometry.dispose();o.material.dispose()}
 const mode=$('shell-mode').value,separation=Number($('shell-spacing').value),opacity=Number($('shell-opacity').value);overlay.visible=mode==='surface';if(mode==='surface'){$('shell-field').value='wind';$('shell-geometry').value='pressure'}
 const heightMode=!!thermo&&$('shell-geometry').value==='height',field=$('shell-field').value,layout=pressureShellLayout(archive.levels,separation),chosen=mode==='surface'?[]:mode==='isolate'?layout.filter(r=>r.pressure===level):layout;
 lines.visible=mode==='surface'||(!heightMode&&mode==='isolate');lines.scale.setScalar(mode==='isolate'?(layout.find(r=>r.pressure===level).radius+.01)/LINE_RADIUS:1);shellExtent=1.045;
 const info=[];let missingGeometry=0;for(const row of chosen){const shape=shellGeometry(row,heightMode);if(!shape){missingGeometry++;continue}shellExtent=Math.max(shellExtent,shape.extent+.025);const q=shellData(row.pressure),cut=mode==='cutaway'?1.01-.95*(row.rank+1)/layout.length:2,material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.FrontSide,uniforms:{flow:{value:q.texture},alpha:{value:opacity*(mode==='stack'?.55:1)},cut:{value:cut}},vertexShader:'varying vec3 r;void main(){r=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform sampler2D flow;uniform float alpha;uniform float cut;varying vec3 r;void main(){vec3 p=normalize(vec3(r.x,-r.z,r.y));if(p.x>cut)discard;vec2 uv=vec2(atan(p.y,p.x)/6.28318530718+.5,asin(clamp(p.z,-1.,1.))/3.14159265359+.5);vec4 c=texture2D(flow,uv);float edge=1.-smoothstep(0.,.025,abs(p.x-cut));gl_FragColor=vec4(mix(c.rgb,vec3(.98,.79,.43),edge*.85),max(c.a*alpha,edge*.85));}'});const o=new THREE.Mesh(shape.geometry,material);o.renderOrder=3+row.rank/100;shells.add(o);info.push({pressure:row.pressure,radius:shape.extent,valid:q.valid,peak:q.peak})}
 const f=FIELDS[field];$('globe-low').textContent=f.low;$('globe-field').textContent=f.name;$('globe-high').textContent=f.high;$('globe-legend').style.background=rampCss(LOW_HIGH);$('shell-spacing').disabled=heightMode&&mode!=='surface';$('shell-spacing-label').textContent=heightMode&&mode!=='surface'?'Set by the real height':Math.round(separation*100)+'% of the Earth’s radius';$('shell-opacity-label').textContent=Math.round(opacity*100)+'%';
 $('shell-readout').textContent=mode==='surface'?'':info.map(q=>q.pressure+' hPa: '+(q.peak===null?'no data':f.top(q.peak))).join('. ')+'.'+(missingGeometry?' '+missingGeometry+' hidden because heights are missing.':'');$('shell-cut-focus').disabled=mode!=='cutaway';
 const what=field==='wind'?'Wind':f.name;$('hud').textContent=mode==='stack'?`${what} at ${info.length} heights, lifted apart`:mode==='cutaway'?`${what} at ${info.length} heights, cut open`:`${what} at ${heightName(level)}`;tellStory(mode);
 stats.shells={mode,separation,opacity,count:info.length,extent:shellExtent,levels:info,geometry:mode!=='surface'&&heightMode?'height':'pressure',field,missingGeometry};syncLines();render();
}
function tellStory(mode){
 const peak=frame.wind.peak,times=Math.round(HEAD_SPEED*6371/FAST)*1000;if(!peak){$('story').textContent='The archive has no wind for this height and time.';return}
 $('story').textContent=mode==='stack'||mode==='cutaway'?'The lowest height is closest to the Earth and the highest is outside. The gaps are far larger than in real life.':`The fastest wind here blows at ${peak.speed.toFixed(0)} m/s (${whole(peak.speed*3.6)} km/h), near ${place(peak.lat,peak.lon)}.`+(!lines.visible||!stats.segments?'':still.matches?' The lines follow the way the air was moving.':` The bright heads run the way the air was moving, about ${whole(times)} times faster than the real wind.`);
}
$('shell-mode').onchange=()=>{paintShells();if($('shell-mode').value==='cutaway')$('shell-cut-focus').click()};$('shell-spacing').oninput=paintShells;$('shell-opacity').oninput=paintShells;$('shell-cut-focus').onclick=()=>{yaw=-Math.PI/2;pitch=.12;zoom=1;render()};
for(const id of ['shell-field','shell-geometry'])$(id).onchange=()=>{if($('shell-mode').value==='surface')$('shell-mode').value='isolate';paintShells()};

// ---------------------------------------------------------------- thickness of the layers
let hydro=null,hydroGlobal=null;const hydroIds=['hydro-lat','hydro-lon','hydro-focus','hydro-global','hydro-export'];
function note(box,text){const p=document.createElement('p');p.className='fine';p.textContent=text;box.replaceChildren(p)}
function card(title,entries,remark){const box=document.createElement('div'),h=document.createElement('h3'),grid=document.createElement('div');box.className='hydro-card';h.textContent=title;grid.className='hydro-values';for(const [k,v] of entries){const e=document.createElement('div'),l=document.createElement('small'),b=document.createElement('strong');l.textContent=k;b.textContent=v;e.append(l,b);grid.append(e)}box.append(h,grid);if(remark){const p=document.createElement('p');p.textContent=remark;box.append(p)}return box}
function emptyHydro(){const svg=$('hydro-plot'),W=plotWidth(svg);svg.setAttribute('viewBox',`0 0 ${W} 150`);svg.replaceChildren(svgEl('text',{x:W/2,y:80,'text-anchor':'middle',fill:'#b9b4ab','font-size':14},'Load temperature and height to compare.'))}
function clearHydro(){hydro=null;hydroGlobal=null;for(const id of hydroIds)$(id).disabled=true;$('hydro-readout').replaceChildren();$('hydro-summary').replaceChildren();$('hydro-head').textContent='Thickness of each layer';emptyHydro()}
function paintHydro(){
 if(!thermo||!archive)return;for(const id of hydroIds)$(id).disabled=false;const lat=Number($('hydro-lat').value),lon=Number($('hydro-lon').value);hydro=hydrostaticColumn(thermo,archive,t,lat,lon);$('hydro-lat-label').textContent=latName(lat,1);$('hydro-lon-label').textContent=lonName(lon,1);$('hydro-head').textContent='Thickness of each layer of air at '+place(lat,lon,1);
 const svg=$('hydro-plot'),rows=hydro.layers,W=plotWidth(svg),left=112,right=70,dy=58,top=16,H=top*2+dy*rows.length-14,max=Math.max(1,...rows.flatMap(q=>[q.observedThickness??0,q.dryPredictedThickness??0]));svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.replaceChildren();
 rows.forEach((q,i)=>{const y=top+i*dy;svg.append(svgEl('text',{x:left-12,y:y+26,fill:'#ece8e1','font-size':13,'text-anchor':'end'},`${q.lower} → ${q.upper} hPa`));[[q.observedThickness,'#1fa2bf'],[q.dryPredictedThickness,'#cf8f33']].forEach(([v,color],j)=>{if(v===null||v<0)return;const w=Math.max(2,(W-left-right)*v/max),b=y+j*21;svg.append(svgEl('path',{d:`M${left} ${b}h${w-4}a4 4 0 0 1 4 4v10a4 4 0 0 1 -4 4h${4-w}z`,fill:color}),svgEl('text',{x:left+w+9,y:b+13.5,fill:'#ece8e1','font-size':13},whole(v)+' m'))})});
 $('hydro-readout').replaceChildren(...rows.map(q=>card(`${q.lower} → ${q.upper} hPa`,[['In the archive',meters(q.observedThickness)],['From temperature, dry',meters(q.dryPredictedThickness)],['Difference',num(q.residual,1,' m')],['N², how firmly layered',tiny(q.N2,' s⁻²')],['Bulk Richardson number',num(q.richardson,1)],['Layering',q.stability]],'The difference includes the water vapor and the wide steps between heights.')));
 if(hydroGlobal&&hydroGlobal.time!==t){hydroGlobal=null;note($('hydro-summary'),'The time has changed. Check all places again for this moment.')}stats.hydro={lat,lon,layers:rows,global:hydroGlobal};
}
const showPlace=()=>{paintHydro();paintHumidity()};for(const id of ['hydro-lat','hydro-lon'])$(id).oninput=showPlace;
$('hydro-focus').onclick=()=>{if(!selection){$('hydro-head').textContent='Click the globe first, then use that place.';return}$('hydro-lat').value=Math.round(selection[0]/2.5)*2.5;$('hydro-lon').value=Math.round(selection[1]/2.5)*2.5;showPlace()};
$('hydro-global').onclick=()=>{if(!thermo)return;const rows=hydrostaticSummary(thermo,archive,t),share=v=>num(v===null?null:100*v,1,'%');hydroGlobal={time:t,rows};$('hydro-summary').replaceChildren(...rows.map(q=>card(`${q.lower} → ${q.upper} hPa, whole Earth`,[['Places checked',whole(q.count)],['Missing, not valid',`${q.missing}, ${q.invalid}`],['Average difference',num(q.meanBias,1,' m')],['Typical size (RMSE)',num(q.rmse,1,' m')],['Stable area',share(q.stableFraction)],['Unstable area',share(q.unstableFraction)]],'One place every 5°, weighted by area.')));stats.hydro.global=hydroGlobal};
$('hydro-export').onclick=()=>{if(!hydro)return;const fields=['lower','upper','observedThickness','dryPredictedThickness','residual','relativeResidual','meanTemperature','thetaGradient','N2','shearSquared','richardson','stability'],rows=['utc,latitude_deg,longitude_deg,'+fields.join(',')];for(const q of hydro.layers)rows.push([new Date(t).toISOString(),hydro.lat,hydro.lon,...fields.map(k=>q[k]??'')].join(','));save('hive-hydrostatic-column.csv',rows)};

// ---------------------------------------------------------------- water vapor
let humidity=null,humidityGeneration=0,humidityGlobal=null;
function clearHumidity(){humidity=null;humidityGeneration++;humidityGlobal=null;for(const id of ['humidity-load','humidity-file','humidity-global'])$(id).disabled=true;$('humidity-status').textContent='Load the winds, then temperature and height, first.';$('humidity-readout').replaceChildren();$('humidity-summary').replaceChildren()}
function paintHumidity(){
 if(!thermo||!humidity)return;const q=moistColumn(thermo,archive,humidity,t,Number($('hydro-lat').value),Number($('hydro-lon').value));
 $('humidity-readout').replaceChildren(...q.samples.map(s=>card(s.pressure+' hPa',[['Water vapor',num(s.q===null?null:s.q*1000,2,' g in each kg')],['Virtual temperature',num(s.Tv,1,' K')],['Virtual potential temperature',num(s.virtualTheta,1,' K')],['Density of the moist air',num(s.moistDensity,3,' kg/m³')]],s.q===null?'The archive has no humidity at this height.':'')),...q.layers.map(d=>card(`${d.lower} → ${d.upper} hPa`,[['Dry estimate',meters(d.dryPredictedThickness)],['Moist estimate',meters(d.moistPredictedThickness)],['Added by the water vapor',num(d.correction,1,' m')],['Difference that is left',num(d.moistResidual,1,' m')],['Virtual N²',tiny(d.virtualN2,' s⁻²')],['Virtual bulk Richardson',num(d.virtualRi,1)]],d.moistResidual===null?'Humidity or thickness is missing for this layer.':'Uses the average virtual temperature of the two ends.')));
 if(humidityGlobal&&humidityGlobal.time!==t){humidityGlobal=null;note($('humidity-summary'),'The time has changed. Compare all places again for this moment.')}stats.humidity={levels:humidity.levels,layers:q.layers,samples:q.samples,global:humidityGlobal};
}
function acceptHumidity(data){humidity=historicalHumidity(data,archive);humidityGlobal=null;$('humidity-global').disabled=false;$('humidity-status').textContent='Loaded '+humidity.source.name+' specific humidity at '+humidity.levels.join(' and ')+' hPa.';$('humidity-summary').replaceChildren();paintHumidity()}
$('humidity-global').onclick=()=>{if(!humidity)return;const rows=moistSummary(thermo,archive,humidity,t);humidityGlobal={time:t,rows};$('humidity-summary').replaceChildren(...rows.map(d=>card(`${d.lower} → ${d.upper} hPa, whole Earth`,[['Places compared',whole(d.count)],['Missing or not valid',whole(d.missing)],['Dry RMSE',num(d.dryRMSE,1,' m')],['Moist RMSE',num(d.moistRMSE,1,' m')],['Average moist difference',num(d.moistBias,1,' m')],['Average change',num(d.meanCorrection,1,' m')]],'Both estimates use the same places. Adding the water vapor can bring them closer to the archive, or not.')));stats.humidity.global=humidityGlobal};

// ---------------------------------------------------------------- one moment
function paint(){
 if(!archive)return;t=archive.times[0]+Number($('time').value)*3600000;level=Number($('level').value);frame=archive.project(mesh,t,level);frame.wind=windGrid(archive,t,level);const count=frame.valid.reduce((s,x)=>s+x,0);paintField(frame.wind);
 const traces=$('lines').checked&&count===mesh.cells.length?stream.seeds(handheld?200:460).map(seed=>stream.trace(frame,seed,{minSpeed:.4,steps:Math.round(12+26*Math.min(1,Math.hypot(...frame.wind.velocity(seed))/45))})):[],segments=windLines.set(traces,FAST);
 $('stamp').textContent=$('time-label').textContent=when(t);stats={loaded:true,coverage:count,segments,time:t,level,maxSpeed:frame.maxSpeed};inspect();paintSection();paintShells();paintHydro();paintHumidity();render();
}
function load(data){
 const next=historicalWind(data);pause();clearShells();thermoGeneration++;thermo=null;clearHydro();clearHumidity();$('shell-field').value='wind';$('shell-geometry').value='pressure';$('shell-field').disabled=$('shell-geometry').disabled=true;$('thermo-status').textContent='Not loaded. The file is 3.8 MB.';$('thermo-sample').replaceChildren();archive=next;globe.uniforms.dim.value=.62;$('view-load').hidden=true;$('globe-legend').hidden=$('globe-labels').hidden=false;selection=null;
 const hint=document.createElement('div');hint.className='metric';hint.textContent='Click the globe to read the wind at any place.';$('sample').replaceChildren(hint);
 $('level').replaceChildren(...next.levels.map(v=>{const o=document.createElement('option');o.value=v;o.textContent=heightName(v);return o}));if(next.levels.includes(500))$('level').value='500';$('time').max=(next.times.at(-1)-next.times[0])/3600000;$('time').value=0;
 for(const id of ['level','time','play','step','section-orientation','section-coordinate','section-mode','section-sample','section-focus','section-export','shell-mode','shell-spacing','shell-opacity','thermo-load','thermo-file'])$(id).disabled=false;
 $('status').textContent=`Loaded ${next.source.name}: a value every ${next.dx}° at ${next.times.length} times.`;paint();
}
function acceptThermo(data){const next=historicalThermodynamics(data,archive);clearShells();clearHydro();clearHumidity();thermo=next;$('humidity-load').disabled=$('humidity-file').disabled=false;$('humidity-status').textContent='Not loaded. The file is 1.6 MB.';$('shell-field').disabled=$('shell-geometry').disabled=false;$('thermo-status').textContent='Loaded '+next.source.name+' temperature and height, on the same grid as the winds.';paint()}

// ---------------------------------------------------------------- files
async function fetchJson(url){const r=await fetch(url);if(!r.ok)throw Error('The archive could not be loaded. Nothing is shown in its place.');return r.json()}
async function readJson(input){const f=input.files[0];if(!f)return null;if(f.size>60e6)throw Error('The file is larger than 60 MB.');return JSON.parse(await f.text())}
function fromFile(input,status,generation,accept,prefix=''){return async()=>{const g=generation.next();try{const d=await input();if(d&&generation.is(g))accept(d)}catch(e){if(generation.is(g))$(status).textContent=prefix+e.message}}}
const loads={next:()=>++loadGeneration,is:g=>g===loadGeneration},thermos={next:()=>++thermoGeneration,is:g=>g===thermoGeneration},humidities={next:()=>++humidityGeneration,is:g=>g===humidityGeneration},rejected='This file was not used: ';
$('load').onclick=()=>{$('status').textContent='Loading the winds…';$('view-load').textContent='Loading the winds…';return fromFile(()=>fetchJson('./historical-wind-2015.json'),'status',loads,load)().finally(()=>{$('view-load').textContent='Load the 2015 winds'})};$('file').onchange=fromFile(()=>readJson($('file')),'status',loads,load,rejected);
$('thermo-load').onclick=()=>{$('thermo-status').textContent='Loading…';return fromFile(()=>fetchJson('./historical-thermodynamics-2015.json'),'thermo-status',thermos,acceptThermo)()};$('thermo-file').onchange=fromFile(()=>readJson($('thermo-file')),'thermo-status',thermos,acceptThermo,rejected);
$('humidity-load').onclick=()=>{$('humidity-status').textContent='Loading…';return fromFile(()=>fetchJson('./historical-humidity-2015.json'),'humidity-status',humidities,acceptHumidity)()};$('humidity-file').onchange=fromFile(()=>readJson($('humidity-file')),'humidity-status',humidities,acceptHumidity,rejected);

// ---------------------------------------------------------------- controls
function step(n=1){if(!archive)return;const next=Math.min(Number($('time').max),Number($('time').value)+n);$('time').value=next;paint();if(next===Number($('time').max))pause()}
$('step').onclick=()=>step(6);$('play').onclick=()=>{if(timer){pause();return}if(Number($('time').value)>=Number($('time').max))$('time').value=0;$('play').textContent='Pause';$('play').setAttribute('aria-pressed','true');timer=setInterval(()=>step(1),400)};$('time').oninput=()=>{pause();paint()};$('level').onchange=()=>{pause();paint()};$('lines').onchange=paint;
$('fit').onclick=()=>{yaw=-.36;pitch=.18;zoom=1;render()};$('zoom').onclick=()=>{zoom=Math.max(.72,zoom-.1);render()};
let drag,origin;canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];origin=drag.slice();canvas.setPointerCapture(e.pointerId)};canvas.onpointermove=e=>{if(!drag)return;yaw+=(e.clientX-drag[0])*.008;pitch=clamp(pitch+(e.clientY-drag[1])*.008,-1.5,1.5);drag=[e.clientX,e.clientY];drawNext()};canvas.onpointercancel=()=>{drag=origin=null};
canvas.onpointerup=e=>{if(origin&&archive&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])<5){const b=canvas.getBoundingClientRect(),ray=new THREE.Raycaster();scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);ray.setFromCamera(new THREE.Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height),camera);const hit=ray.intersectObject(earth)[0];if(hit){const r=group.worldToLocal(hit.point.clone()).normalize();selection=[Math.asin(r.y)*DEG,Math.atan2(-r.z,r.x)*DEG];inspect()}}drag=origin=null};
canvas.onkeydown=e=>{const d={ArrowRight:[.15,0],ArrowLeft:[-.15,0],ArrowDown:[0,.15],ArrowUp:[0,-.15]}[e.key];if(!d)return;e.preventDefault();yaw+=d[0];pitch=clamp(pitch+d[1],-1.5,1.5);render()};
new ResizeObserver(drawNext).observe(host);let plotSize=0;new ResizeObserver(()=>{const w=$('section-plot').clientWidth;if(w===plotSize)return;plotSize=w;paintSection();if(hydro)paintHydro();else emptyHydro()}).observe($('section-plot'));
$('section-plot').setAttribute('viewBox','0 0 720 150');window.__historicalStats=()=>({...stats,webgl:!!renderer,cameraDistance:camera.position.z,aspect:camera.aspect});render();
