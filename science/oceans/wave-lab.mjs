import * as THREE from 'three';
import {waveSpectrum} from './wave-spectrum.mjs';
const $=id=>document.getElementById(id),canvas=$('wave-canvas'),small=matchMedia('(max-width:700px)').matches,n=small?32:64;
let renderer,scene,camera,mesh,model,playing=false,raf=0,last=0,t=0;
function setup(){
 renderer=new THREE.WebGLRenderer({canvas,antialias:!small});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
 renderer.setClearColor(0x8cabbc);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 scene=new THREE.Scene();scene.fog=new THREE.Fog(0x8cabbc,100,230);
 camera=new THREE.PerspectiveCamera(42,1,.1,400);camera.position.set(83,42,95);camera.lookAt(0,0,0);
 scene.add(new THREE.HemisphereLight(0xd5eaff,0x15364b,2.1));const sun=new THREE.DirectionalLight(0xffeed1,3.2);sun.position.set(-35,50,-40);scene.add(sun);
 const g=new THREE.PlaneGeometry(100,100,n,n);g.rotateX(-Math.PI/2);
 const colors=new Float32Array((n+1)*(n+1)*3);g.setAttribute('color',new THREE.BufferAttribute(colors,3));
 mesh=new THREE.Mesh(g,new THREE.MeshPhongMaterial({vertexColors:true,specular:0xb6e2ff,shininess:95,side:THREE.DoubleSide}));scene.add(mesh);
 new ResizeObserver(draw).observe(canvas);reset();
}
function reset(){model=waveSpectrum(n,100,+$('wave-wind').value,+$('wave-direction').value*Math.PI/180);t=0;draw()}
function draw(){
 if(!renderer||!model)return;const w=canvas.clientWidth||600,h=canvas.clientHeight||360;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
 const f=model.frame(t,+$('wave-chop').value),g=mesh.geometry,p=g.attributes.position,c=g.attributes.color,step=100/n;
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
 const a=(j%n)*n+i%n,k=j*(n+1)+i,left=(j%n)*n+(i+n-1)%n,right=(j%n)*n+(i+1)%n,up=((j+n-1)%n)*n+i%n,down=((j+1)%n)*n+i%n;
 const xx=1+(f.dx[right]-f.dx[left])/(2*step),yy=1+(f.dy[down]-f.dy[up])/(2*step),xy=(f.dx[down]-f.dx[up])/(2*step),yx=(f.dy[right]-f.dy[left])/(2*step),J=xx*yy-xy*yx;
 const foam=Math.max(0,Math.min(1,(.65-J)*2));p.setXYZ(k,-50+i*step+f.dx[a],f.height[a],-50+j*step+f.dy[a]);c.setXYZ(k,.018+.78*foam,.19+.65*foam,.29+.61*foam)
 }
 p.needsUpdate=c.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();renderer.render(scene,camera);
 $('wave-height').textContent=(4*f.rms).toFixed(2)+' m';$('wave-time').textContent=t.toFixed(1)+' s';$('wave-grid').textContent=n+' × '+n;
}
function tick(now){raf=0;if(!playing||document.hidden)return;t+=Math.min(.05,last?(now-last)/1000:0);last=now;draw();raf=requestAnimationFrame(tick)}
function sync(){$('wave-play').textContent=playing?'Pause waves':'Play waves';if(!playing&&raf){cancelAnimationFrame(raf);raf=0}if(playing&&!raf&&!document.hidden){last=0;raf=requestAnimationFrame(tick)}}
try{setup();$('wave-play').onclick=()=>{playing=!playing;sync()};for(const id of ['wave-wind','wave-direction','wave-chop'])$(id).oninput=()=>{$(id+'-out').textContent=$(id).value;reset()};document.addEventListener('visibilitychange',sync);$('wave-status').textContent='CPU spectral FFT · Three.js surface rendering';}catch(e){$('wave-status').textContent='WebGL wave view unavailable; the upstream WebTide demo and equations remain available.';$('wave-play').disabled=true;console.warn(e)}
