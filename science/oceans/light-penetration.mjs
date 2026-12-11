import * as THREE from 'three';
import {opticalCoefficients,transmission} from './underwater-optics.mjs';
import {spectralSea} from './spectral-sea.mjs';
import {traceCaustics} from './caustic-model.mjs';
// Controlled optical tank: fixed vertical walls, spectral height, no horizontal
// displacement at the container boundary. Depth readout is relative to mean sea level.
const $=id=>document.getElementById(id),canvas=$('light-view'),small=matchMedia('(max-width:760px)').matches;
const renderer=new THREE.WebGLRenderer({canvas,antialias:!small,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,small?1.25:1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.setClearColor(0x07111c);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.1,1000),target=new THREE.Vector3(0,-30,0);
const W=62,H=66,D=42,scale=H/120,centers=[-18,0,18],colors=[0xff504b,0x45ff9b,0x4da9ff],names=['RED','GREEN','BLUE'],nx=81,nz=57;
let yaw=.55,pitch=.32,depth=30,clarity=.035,time=0,lastWave=-1,lastFocus=-1,frameCount=0,causticUpdates=0,causticContrast=0,edgeError=0,drag=null,raf=0;
const sea=spectralSea({n:64,wind:8,depth:120,chop:0});
const heightData=new Float32Array(nx*nz),heightMap=new THREE.DataTexture(heightData,nx,nz,THREE.RedFormat,THREE.FloatType);heightMap.minFilter=heightMap.magFilter=THREE.LinearFilter;heightMap.needsUpdate=true;
const focusN=48,focusData=new Float32Array(focusN*focusN).fill(1),focusMap=new THREE.DataTexture(focusData,focusN,focusN,THREE.RedFormat,THREE.FloatType);focusMap.minFilter=focusMap.magFilter=THREE.LinearFilter;focusMap.needsUpdate=true;
const U={extinction:{value:new THREE.Vector3()},clarityScale:{value:1},surfaceTint:{value:new THREE.Color()},deepTint:{value:new THREE.Color()},heightMap:{value:heightMap},focusMap:{value:focusMap},depth:{value:depth},time:{value:0},focusStrength:{value:1},beamT:{value:new THREE.Vector3()}};
const worldVertex=`varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`;
const optics=`
uniform vec3 extinction,surfaceTint,deepTint,beamT;uniform float clarityScale,depth,time,focusStrength;uniform sampler2D heightMap,focusMap;
float heightAt(vec2 p){vec2 uv=clamp(p/vec2(62.,42.)+.5,vec2(0.),vec2(1.));return texture2D(heightMap,(uv*vec2(80.,56.)+.5)/vec2(81.,57.)).r;}
float beamWidth(float z){return .82+z*(.017+.008*clarityScale);}
vec3 beams(vec2 p,float z){float w=beamWidth(z);vec3 r=vec3(dot(p-vec2(-18.,0.),p-vec2(-18.,0.)),dot(p,p),dot(p-vec2(18.,0.),p-vec2(18.,0.)));return exp(-r/(w*w))*exp(-extinction*z);}
float focusAt(vec2 p){vec2 uv=p/vec2(72.)+.5;float e=smoothstep(0.,.1,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));return mix(1.,clamp(texture2D(focusMap,clamp(uv,0.,1.)).r,0.,4.),e);}
`;
const volume=new THREE.Mesh(new THREE.BoxGeometry(W,H+3,D),new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,depthWrite:false,uniforms:U,vertexShader:worldVertex,fragmentShader:`
varying vec3 wp;${optics}
void main(){vec3 ro=cameraPosition,rd=normalize(wp-ro);vec3 lo=vec3(-31.,-66.,-21.),hi=vec3(31.,3.,21.);vec3 inv=1./rd;vec3 a=(lo-ro)*inv,b=(hi-ro)*inv;vec3 mn=min(a,b),mx=max(a,b);float t0=max(0.,max(mn.x,max(mn.y,mn.z))),t1=min(mx.x,min(mx.y,mx.z));if(t1<=t0)discard;
float ds=(t1-t0)/float(${small?48:80});vec3 C=vec3(0.);float A=0.;
for(int i=0;i<${small?48:80};i++){vec3 p=ro+rd*(t0+(float(i)+.5)*ds);if(p.y>heightAt(p.xz))continue;float z=max(0.,-p.y/.55);vec3 T=exp(-extinction*z);float l=exp(-extinction.b*z*.64);float density=.009+.0028*clarityScale;
vec3 water=mix(deepTint,surfaceTint,l);float broad=exp(-pow((p.x+12.+z*.13)/6.,2.))+.6*exp(-pow((p.x-12.+z*.16)/9.,2.));water+=surfaceTint*broad*T.b*.22;
vec3 beam=beams(p.xz,z)*(.20+.035*min(clarityScale,3.));float alpha=1.-exp(-density*ds);C+=(1.-A)*(water*alpha+beam*ds);A+=(1.-A)*alpha;}
gl_FragColor=vec4(C/max(A,.001),A);
#include <colorspace_fragment>
}`}));volume.position.y=-31.5;volume.renderOrder=2;scene.add(volume);
const geo=new THREE.PlaneGeometry(W,D,nx-1,nz-1);geo.rotateX(-Math.PI/2);const pos=geo.attributes.position;
const surface=new THREE.Mesh(geo,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:worldVertex,fragmentShader:`
varying vec3 wp;${optics}
void main(){vec2 p=wp.xz;float h=.35;vec3 N=normalize(vec3(-(heightAt(p+vec2(h,0.))-heightAt(p-vec2(h,0.)))/(2.*h),1.,-(heightAt(p+vec2(0.,h))-heightAt(p-vec2(0.,h)))/(2.*h)));vec3 V=normalize(cameraPosition-wp);float F=.02+.98*pow(1.-abs(dot(N,V)),5.);vec3 R=reflect(-V,N);float spec=pow(max(0.,dot(R,normalize(vec3(-.5,.8,.3)))),24.);float ripple=pow(.5+.5*sin(p.x*3.1+p.y*1.9+heightAt(p)*8.),10.);vec3 entry=beams(p,0.);vec3 col=surfaceTint*.85+vec3(.27,.52,.65)*F+vec3(.7,.85,.93)*(spec*1.4+ripple*.10)+entry*1.35;gl_FragColor=vec4(col,clamp(.35+.60*F+.28*max(entry.r,max(entry.g,entry.b)),0.,.96));
#include <colorspace_fragment>
}`}));surface.renderOrder=4;scene.add(surface);
// Open cutaway walls are provided by the raymarch boundary; the rim follows
// exactly the height samples used by the surface and volume clipping.
const rimCoords=[];for(let i=0;i<nx;i++)rimCoords.push([-W/2+i*W/(nx-1),-D/2]);for(let j=1;j<nz;j++)rimCoords.push([W/2,-D/2+j*D/(nz-1)]);for(let i=nx-2;i>=0;i--)rimCoords.push([-W/2+i*W/(nx-1),D/2]);for(let j=nz-2;j>=0;j--)rimCoords.push([-W/2,-D/2+j*D/(nz-1)]);
const rimGeo=new THREE.BufferGeometry();rimGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(rimCoords.length*3),3));const rim=new THREE.Line(rimGeo,new THREE.LineBasicMaterial({color:0x8dc7db,transparent:true,opacity:.72,depthTest:false}));rim.renderOrder=7;scene.add(rim);
const wallLines=new THREE.BufferGeometry();wallLines.setAttribute('position',new THREE.BufferAttribute(new Float32Array(8*3),3));const wallEdges=new THREE.LineSegments(wallLines,new THREE.LineBasicMaterial({color:0x46748d,transparent:true,opacity:.38,depthTest:false}));wallEdges.renderOrder=6;scene.add(wallEdges);
const bottom=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-31,-66,-21],[31,-66,-21],[31,-66,21],[-31,-66,21]].map(a=>new THREE.Vector3(...a))),new THREE.LineBasicMaterial({color:0x41627a,transparent:true,opacity:.35,depthTest:false}));bottom.renderOrder=6;scene.add(bottom);
function label(text,color='#a6c6d7',size=36){const c=document.createElement('canvas');c.width=256;c.height=64;const x=c.getContext('2d');x.font='500 '+size+'px system-ui';x.textAlign='center';x.textBaseline='middle';x.fillStyle=color;x.fillText(text,128,32);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false}));s.scale.set(17,4.25,1);s.renderOrder=9;return s}
for(let d=0;d<=120;d+=10){const y=-d*scale,len=d%30===0?3:1.4;const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-W/2-len,y,D/2),new THREE.Vector3(-W/2,y,D/2)]),new THREE.LineBasicMaterial({color:0x8ab5c9,transparent:true,opacity:.6,depthTest:false}));line.renderOrder=7;scene.add(line);if(d%30===0){const l=label(d+' m');l.position.set(-41,y,21);scene.add(l)}}
const slice=new THREE.Group();scene.add(slice);
const plane=new THREE.Mesh(new THREE.PlaneGeometry(W,D),new THREE.ShaderMaterial({uniforms:U,side:THREE.DoubleSide,transparent:true,depthWrite:false,depthTest:false,vertexShader:worldVertex,fragmentShader:`
varying vec3 wp;${optics}
void main(){vec3 beam=beams(wp.xz,depth);float focal=max(0.,focusAt(wp.xz)-1.);float pattern=focal*focusStrength*exp(-extinction.b*depth);vec3 pool=beam*2.4;vec3 col=vec3(.045,.18,.24)+vec3(.16,.40,.48)*pattern*2.8+pool;float a=.14+min(.55,pattern*.75+max(pool.r,max(pool.g,pool.b))*.75);gl_FragColor=vec4(col,a);
#include <colorspace_fragment>
}`}));plane.rotation.x=-Math.PI/2;plane.renderOrder=5;slice.add(plane);
const gridPts=[];for(let x=-W/2;x<=W/2;x+=W/12)gridPts.push(x,0,-D/2,x,0,D/2);for(let z=-D/2;z<=D/2+.01;z+=D/10)gridPts.push(-W/2,0,z,W/2,0,z);const gridGeo=new THREE.BufferGeometry();gridGeo.setAttribute('position',new THREE.Float32BufferAttribute(gridPts,3));const grid=new THREE.LineSegments(gridGeo,new THREE.LineBasicMaterial({color:0x80b9d0,transparent:true,opacity:.25,depthTest:false}));grid.renderOrder=6;slice.add(grid);
const edge=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(W,D)),new THREE.LineBasicMaterial({color:0xa1d8eb,transparent:true,opacity:.75,depthTest:false}));edge.rotation.x=-Math.PI/2;edge.renderOrder=7;slice.add(edge);
const sliceLabel=label('30 m','#c6ebff');sliceLabel.position.set(40,0,21);slice.add(sliceLabel);
const glows=centers.map((x,i)=>{const l=label(names[i],'#'+colors[i].toString(16),32);l.position.set(x,8,0);scene.add(l);const rod=new THREE.Mesh(new THREE.CylinderGeometry(.10,.10,5,10),new THREE.MeshBasicMaterial({color:colors[i]}));rod.position.set(x,4.3,0);scene.add(rod);const g=new THREE.Mesh(new THREE.PlaneGeometry(7,7),new THREE.ShaderMaterial({uniforms:{tint:{value:new THREE.Color(colors[i])}},transparent:true,depthWrite:false,depthTest:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,vertexShader:`varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 v;uniform vec3 tint;void main(){float r=dot(v,v);gl_FragColor=vec4(tint,exp(-r*55.)*.95);}`}));g.rotation.x=-Math.PI/2;g.renderOrder=8;g.position.x=x;scene.add(g);return g});
let seed=71;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};const count=small?360:800,particles=new Float32Array(count*3),rank=new Float32Array(count);for(let i=0;i<count;i++){particles.set([(rand()-.5)*(W-2),-rand()*(H-1),(rand()-.5)*(D-2)],3*i);rank[i]=rand()}const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(particles,3));pg.setAttribute('rank',new THREE.BufferAttribute(rank,1));
const snow=new THREE.Points(pg,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,depthTest:false,vertexShader:`
attribute float rank;varying vec3 p;varying float a;uniform float time,clarityScale;void main(){p=position+vec3(.32*sin(time*.35+position.y),0.,.24*cos(time*.4+position.x));a=step(rank,min(1.,.24*clarityScale));vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(120./max(1.,-v.z),.6,2.3);}
`,fragmentShader:`varying vec3 p;varying float a;${optics}
void main(){if(p.y>heightAt(p.xz)||abs(p.x)>31.||abs(p.z)>21.)discard;float z=max(0.,-p.y/.55);vec3 T=exp(-extinction*z);float f=1.-smoothstep(.1,.5,length(gl_PointCoord-.5));vec3 col=vec3(.28,.48,.57)*T.b+beams(p.xz,z)*.8;gl_FragColor=vec4(col,f*a*.42);
#include <colorspace_fragment>
}`}));snow.renderOrder=3;scene.add(snow);
function refreshWave(t){const f=sea.frame(t);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i,x=-W/2+i*W/(nx-1),z=-D/2+j*D/(nz-1);const y=sea.sample(f,x,z,t).height*scale;heightData[k]=y;pos.setXYZ(k,x,y,z)}pos.needsUpdate=true;heightMap.needsUpdate=true;
 const rp=rimGeo.attributes.position;edgeError=0;for(let i=0;i<rimCoords.length;i++){const [x,z]=rimCoords[i],ix=Math.round((x+W/2)/W*(nx-1)),iz=Math.round((z+D/2)/D*(nz-1)),y=heightData[iz*nx+ix];rp.setXYZ(i,x,y,z);edgeError=Math.max(edgeError,Math.abs(y-pos.getY(iz*nx+ix)))}rp.needsUpdate=true;rimGeo.computeBoundingSphere();
 const wp=wallLines.attributes.position;[[-31,-21],[31,-21],[31,21],[-31,21]].forEach(([x,z],i)=>{const y=heightData[(z<0?0:nz-1)*nx+(x<0?0:nx-1)];wp.setXYZ(i*2,x,-H,z);wp.setXYZ(i*2+1,x,y,z)});wp.needsUpdate=true;wallLines.computeBoundingSphere();
 glows.forEach((g,i)=>{g.position.y=sea.sample(f,centers[i],0,t).height*scale+.05});
 if(lastFocus<0||t-lastFocus>=.6){refreshFocus(f,t)}lastWave=t;frameCount++}
function refreshFocus(f=sea.frame(time),t=time){const d=Math.max(1,Math.min(60,depth)),r=traceCaustics({sample:(x,z)=>sea.sample(f,x,z,t),depth:d,sun:[.3,Math.sqrt(.75),.4],n:focusN,spacing:1.5});focusData.set(r.field);focusMap.needsUpdate=true;U.focusStrength.value=depth===0?0:depth>60?Math.max(0,(100-depth)/40):1;causticContrast=r.rmsContrast;lastFocus=t;causticUpdates++}
function draw(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w/h<.85?45:36;camera.updateProjectionMatrix();const r=w/h<.85?177:143;camera.position.set(r*Math.sin(yaw)*Math.cos(pitch),-30+r*Math.sin(pitch),r*Math.cos(yaw)*Math.cos(pitch));camera.lookAt(target);U.time.value=time;renderer.render(scene,camera)}
function update(){depth=Number($('depth').value);clarity=Number($('clarity').value);const c=opticalCoefficients(clarity),T=transmission(depth,c);U.extinction.value.fromArray(c.extinction);U.beamT.value.fromArray(T);U.clarityScale.value=clarity/.035;U.depth.value=depth;U.surfaceTint.value.set(clarity===.035?0x207eab:clarity===.075?0x258e89:0x747e3f);U.deepTint.value.set(0x061427);slice.position.y=-depth*scale;const replacement=label(depth+' m','#c6ebff');sliceLabel.material.map.dispose();sliceLabel.material.map=replacement.material.map;replacement.material.dispose();$('depth-out').textContent=depth+' m';$('metrics').innerHTML=T.map((v,i)=>'<div class="metric"><small>'+names[i]+' TRANSMISSION</small><strong style="color:#'+colors[i].toString(16)+'">'+(v*100).toPrecision(3)+'%</strong><div class="bar"><i style="width:'+v*100+'%;background:#'+colors[i].toString(16)+'"></i></div></div>').join('');refreshFocus();draw()}
let previous=0;function loop(now){raf=0;if(! $('motion').checked||document.hidden)return;if(!previous)previous=now;const dt=Math.min(.12,(now-previous)/1000);if(dt>=.08){time+=dt;previous=now;refreshWave(time);draw()}raf=requestAnimationFrame(loop)}
function sync(){cancelAnimationFrame(raf);raf=0;previous=0;if($('motion').checked&&!document.hidden)raf=requestAnimationFrame(loop)}
$('depth').oninput=update;$('clarity').onchange=update;$('motion').checked=!matchMedia('(prefers-reduced-motion:reduce)').matches;$('motion').onchange=sync;$('reset').onclick=()=>{yaw=.55;pitch=.32;draw()};canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};canvas.onpointermove=e=>{if(!drag)return;yaw-=(e.clientX-drag[0])*.008;pitch=Math.max(.08,Math.min(.9,pitch+(e.clientY-drag[1])*.006));drag=[e.clientX,e.clientY];draw()};canvas.onpointerup=canvas.onpointercancel=()=>drag=null;new ResizeObserver(draw).observe(canvas);document.addEventListener('visibilitychange',sync);refreshWave(0);update();sync();window.__lightStats=()=>({depth,clarity,transmission:transmission(depth,opticalCoefficients(clarity)),triangles:renderer.info.render.triangles,webgl:renderer.isWebGLRenderer,yaw,pitch,time,frameCount,edgeError,causticUpdates,causticContrast,particles:count,particleFraction:Math.min(1,.24*clarity/.035),version:3});
