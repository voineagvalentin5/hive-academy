import * as THREE from 'three';
import {skyReference} from './sky-reference.mjs';
import {pixelRatio,fitViewport,bindOrbit,orbitStep,createClock} from '../lab-core/runtime.mjs';
import {lineChart} from '../lab-core/line-chart.mjs';
import {mountEvidence} from '../lab-core/evidence.mjs';
const $=id=>document.getElementById(id),canvas=$('sky-view');let renderer=null;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:false});renderer.setPixelRatio(pixelRatio(devicePixelRatio||1,{cap:1.5}));renderer.outputColorSpace=THREE.SRGBColorSpace}
catch{canvas.style.display='none';const note=document.querySelector('.overlay');note.style.position='static';note.textContent='3D view unavailable. The explanation and charts still work.'}
// The calculated sky: brightness at 650, 550 and 450 nm. Rows crowd toward the horizon, where the color changes fastest,
// and only one side of the Sun is worked out because the other side is its mirror image.
const W=96,H=36,light=new Uint16Array(W*H*4),tex=new THREE.DataTexture(light,W,H,THREE.RGBAFormat,THREE.HalfFloatType),half=THREE.DataUtils.toHalfFloat;tex.wrapS=THREE.RepeatWrapping;tex.minFilter=tex.magFilter=THREE.LinearFilter;tex.colorSpace=THREE.NoColorSpace;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(64,1,.1,20),uniforms={map:{value:tex},uSun:{value:new THREE.Vector3(0,.4,1)},uThrough:{value:new THREE.Vector3(1,1,1)},uSea:{value:1},uTime:{value:0},uPixel:{value:.001}};
const mat=new THREE.ShaderMaterial({side:THREE.BackSide,uniforms,vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 dir;uniform sampler2D map;uniform vec3 uSun,uThrough;uniform float uSea,uTime,uPixel;
vec3 sky(vec3 d){float e=asin(clamp(d.y,0.,1.));return texture2D(map,vec2(fract(atan(d.x,d.z)/6.28318530718),sqrt(e/1.57079632679))).rgb;}
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float waves(vec2 p){float t=uTime;return .55*n(p*.55+vec2(.13,.31)*t)+.3*n(p*1.3-vec2(.27,.12)*t)+.15*n(p*3.1+vec2(.2,-.4)*t);}
// drawn: calm water that mirrors the calculated sky and breaks up the light of the Sun
vec3 sea(vec3 d){float far=1./max(-d.y,.004);vec2 p=d.xz*far*2.2;vec2 e=vec2(.05+.002*far,0.);float a=waves(p);vec2 s=vec2(waves(p+e.xy)-a,waves(p+e.yx)-a)/e.x*.16/(1.+.012*far);vec3 c=vec3(0.);float bright=0.,F=0.;
for(int i=0;i<5;i++){float k=(float(i)-2.)*.045;vec3 N=normalize(vec3(-s.x+k*d.x,1.,-s.y+k*d.z)),r=reflect(d,N);r.y=abs(r.y);r=normalize(r);float f=.02+.98*pow(1.-clamp(dot(-d,N),0.,1.),5.);c+=sky(r)*f;float o=acos(clamp(dot(r,uSun),-1.,1.));bright+=f*exp(-o*o*260.);}
vec3 water=vec3(.010,.030,.040)*(.18+uSun.y)*(uThrough+.15);return c/5.+water+uThrough*bright*.42;}
void main(){vec3 d=normalize(dir),c;if(d.y>=0.){c=sky(d);}else{c=mix(vec3(.0009,.0012,.0018)*exp(d.y*3.),sea(d),uSea);c=mix(sky(vec3(d.x,0.,d.z)),c,max(smoothstep(0.,.006,-d.y),1.-uSea));}
float o=acos(clamp(dot(d,uSun),-1.,1.));vec3 shine=vec3(0.);if(d.y>-.004){shine=uThrough*(.5*exp(-o*46.)+.05*exp(-o*11.));}
vec3 col=1.-exp(-8.*(c+shine));float disc=(1.-smoothstep(.0052,.0052+uPixel*1.6,o))*step(-.002,d.y);vec3 tint=uThrough/max(max(uThrough.r,max(uThrough.g,uThrough.b)),1e-6);col=mix(col,max(col,mix(tint,vec3(1.),.22*tint.b+.1)),disc);gl_FragColor=vec4(col,1.);
#include <colorspace_fragment>
gl_FragColor.rgb+=(h(gl_FragCoord.xy)-.5)/255.;}`});scene.add(new THREE.Mesh(new THREE.SphereGeometry(10,64,32),mat));
const RED='#e06a55',GREEN='#1f9e78',BLUE='#6f86f5',through=lineChart($('through-plot')),fade=lineChart($('fade-plot'));
let yaw=0,pitch=.22,stats=null,timer=null,seen=true,time=0;const still=matchMedia('(prefers-reduced-motion:reduce)');
function draw(){if(!renderer||!fitViewport(renderer,canvas,camera))return;camera.updateProjectionMatrix();uniforms.uPixel.value=camera.fov*Math.PI/180/canvas.height;uniforms.uTime.value=time;camera.lookAt(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));renderer.render(scene,camera)}
const clock=createClock({enabled:()=>seen&&!still.matches&&uniforms.uSea.value>0,minInterval:.045,step:dt=>{time+=dt*.7;draw()}});new IntersectionObserver(([e])=>{seen=e.isIntersecting;clock.sync()}).observe(canvas);still.addEventListener('change',()=>clock.sync());
function reset(){yaw=0;pitch=Math.max(.22,Number($('sun').value)*Math.PI/180-.42);draw()}
const percent=v=>v>=.995&&v<1?(100*v).toFixed(1)+'%':v>=.0995?(100*v).toFixed(0)+'%':v>=.00095?(100*v).toFixed(1)+'%':'less than 0.1%';
function words(z,sun,t){const from=z?'seen from '+z/1000+' km up':'seen from the sea';$('sky-title').textContent=(sun?'The Sun '+sun+'° above the horizon':'The Sun on the horizon')+', '+from;
 if(z>=30000)return 'Up here almost no air is left to scatter the light, so the sky is close to black even in full sunshine. '+percent(t[2])+' of the blue light and '+percent(t[0])+' of the red light arrive straight from the Sun.';
 if(sun<=8)return 'The light crosses so much air that '+percent(t[0])+' of the red and '+percent(t[2])+' of the blue arrive straight from the Sun. What is left looks yellow, orange or red.';
 return percent(t[0])+' of the red light arrives straight from the Sun, but only '+percent(t[2])+' of the blue. The rest is scattered by the air, and that scattered light is the blue sky.'}
function update(){const z=Number($('altitude').value)*1000,sun=Number($('sun').value),aod=Number($('aerosol').value),m=skyReference({z,sun,aod,n:32});$('altitude-out').textContent=z/1000+' km';$('sun-out').textContent=sun+'°';let peak=0;
 for(let j=0;j<H;j++)for(let i=0;i<W/2;i++){const c=m.sample(90*((j+.5)/H)**2,(i+.5)*360/W);for(const k of [4*(j*W+i),4*(j*W+W-1-i)]){for(let b=0;b<3;b++){peak=Math.max(peak,c[b]);light[k+b]=half(c[b])}light[k+3]=half(1)}}tex.needsUpdate=true;
 const e=sun*Math.PI/180;uniforms.uSun.value.set(0,Math.sin(e),Math.cos(e));uniforms.uThrough.value.set(...m.transmission);uniforms.uSea.value=Math.max(0,1-z/3000);$('story').textContent=words(z,sun,m.transmission);
 for(const b of document.querySelectorAll('[data-sky]'))b.setAttribute('aria-pressed',String(b.dataset.sky===[z/1000,sun,aod].join()));
 const heights=[0,1,2,3,4,5,6,8,10,12,14,16,18,20,23,26,30,35,40,45,50,55,60,65,70,75,80,85,90];if(!heights.includes(sun))heights.push(sun);heights.sort((a,b)=>a-b);const lines=heights.map(s=>[s,skyReference({z,sun:s,aod,n:32}).transmission]);
 through.draw({title:'Sunlight that comes straight through',unit:'%',digits:1,now:sun,x:{min:0,max:90,step:15,format:(v,here)=>here?'Sun '+v+'° up':v+'°'},y:{min:0,max:100},series:[['Red, 650 nm',RED,0,'Red'],['Green, 550 nm',GREEN,1,'Green'],['Blue, 450 nm',BLUE,2,'Blue']].map(([label,color,k,end])=>({label,color,end,points:lines.map(([s,t])=>[s,100*t[k]])}))});
 const climb=[0,2,4,6,8,10,12,15,18,21,24,27,30,35,40,45,50],here=Math.min(50,z/1000);if(!climb.includes(here))climb.push(here);climb.sort((a,b)=>a-b);const bright=climb.map(k=>[k,skyReference({z:k*1000,sun,aod,n:32}).sample(90,0)[1]]);
 fade.draw({title:'How bright the sky is straight up',unit:'%',digits:1,now:here,x:{min:0,max:50,step:10,format:(v,on)=>on?v+' km up':v+' km'},y:{min:0,max:100},series:[{label:'Compared with sea level',color:'#cf8f33',points:bright.map(([k,v])=>[k,100*v/bright[0][1]])}]});
 stats={z,sun,aod,transmission:m.transmission,peak,triangles:0};draw();stats.triangles=renderer?.info.render.triangles??0;clock.sync()}
for(const id of ['altitude','sun'])$(id).addEventListener('input',()=>{clearTimeout(timer);$(id+'-out').textContent=$(id).value+(id==='sun'?'°':' km');timer=setTimeout(update,120)});$('aerosol').addEventListener('change',()=>{clearTimeout(timer);update()});$('reset').onclick=reset;
for(const b of document.querySelectorAll('[data-sky]'))b.onclick=()=>{const [z,sun,aod]=b.dataset.sky.split(',');$('altitude').value=z;$('sun').value=sun;$('aerosol').value=[...$('aerosol').options].find(o=>+o.value===+aod).value;clearTimeout(timer);update();reset()};
bindOrbit(canvas,{move:(dx,dy)=>{({yaw,pitch}=orbitStep({yaw,pitch},dx,dy,{minPitch:0,maxPitch:1.48}));draw()},reset});new ResizeObserver(draw).observe(canvas);
mountEvidence($('evidence'),{schema:1,id:'sky-reference',title:'Spherical atmospheric optics',components:[{name:'Molecular scattering',kind:'numerical',description:'Spherical rays integrate the standard-atmosphere density profile using a visible-band Rayleigh optical-depth fit and normalized phase function.',limits:['Single scattering only; no ozone absorption, polarization, multiple scattering or atmospheric refraction.']},{name:'Aerosol scattering',kind:'illustrative',description:'Exponential 1.5 km aerosol scale height, Angstrom exponent 1.3 and Henyey–Greenstein phase function g=0.7.',limits:['Prescribed aerosol optical depth, not observed weather; assumes nonabsorbing particles.']},{name:'Sea, Sun disc and glow',kind:'illustrative',description:'Drawn around the calculated sky: still water that mirrors it, and a disc of the true apparent size in the calculated color of the direct light, with its brightness turned down to fit a screen.',limits:['No number is read from them. Above 3 km nothing is drawn below the horizon.']}],sources:[{label:'Bodhaine et al. (1999), On Rayleigh Optical Depth Calculations',url:'https://journals.ametsoc.org/view/journals/atot/16/11/1520-0426_1999_016_1854_orodc_2_0_co_2.xml'}]});update();window.__skyStats=()=>({...stats,yaw,pitch});
