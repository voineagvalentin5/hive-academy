import * as THREE from 'three';
import {waveSpectrum} from './wave-spectrum.mjs';
import {createWaveGPU,compareWave} from './wave-gpu.mjs';
const $=id=>document.getElementById(id),canvas=$('wave-canvas'),small=matchMedia('(max-width:700px)').matches,n=small?32:64;
let renderer,scene,camera,mesh,model,playing=false,raf=0,last=0,t=0,gpu=null,gpuBusy=false,generation=0,seeded=-1,backend='cpu',visible=true,requested=false,parity=null,frameMs=0;
function setup(){
 renderer=new THREE.WebGLRenderer({canvas,antialias:!small});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
 renderer.setClearColor(0x8cabbc);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 scene=new THREE.Scene();scene.fog=new THREE.Fog(0x8cabbc,100,230);
 camera=new THREE.PerspectiveCamera(42,1,.1,400);camera.position.set(83,42,95);camera.lookAt(0,0,0);
 scene.add(new THREE.HemisphereLight(0xd5eaff,0x15364b,2.1));const sun=new THREE.DirectionalLight(0xffeed1,3.2);sun.position.set(-35,50,-40);scene.add(sun);
 const g=new THREE.PlaneGeometry(100,100,n,n);g.rotateX(-Math.PI/2);
 const colors=new Float32Array((n+1)*(n+1)*3);g.setAttribute('color',new THREE.BufferAttribute(colors,3));
 mesh=new THREE.Mesh(g,new THREE.MeshPhongMaterial({vertexColors:true,specular:0xb6e2ff,shininess:95,side:THREE.DoubleSide}));scene.add(mesh);
 new ResizeObserver(()=>draw()).observe(canvas);reset();
}
function reset(){model=waveSpectrum(n,100,+$('wave-wind').value,+$('wave-direction').value*Math.PI/180);generation++;t=0;draw()}
function renderFrame(f,time){
 if(!renderer||!model)return;const w=canvas.clientWidth||600,h=canvas.clientHeight||360;
 if(renderer.getSize(new THREE.Vector2()).x!==w||renderer.getSize(new THREE.Vector2()).y!==h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
 const g=mesh.geometry,p=g.attributes.position,c=g.attributes.color,step=100/n;
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
 const a=(j%n)*n+i%n,k=j*(n+1)+i,left=(j%n)*n+(i+n-1)%n,right=(j%n)*n+(i+1)%n,up=((j+n-1)%n)*n+i%n,down=((j+1)%n)*n+i%n;
 const xx=1+(f.dx[right]-f.dx[left])/(2*step),yy=1+(f.dy[down]-f.dy[up])/(2*step),xy=(f.dx[down]-f.dx[up])/(2*step),yx=(f.dy[right]-f.dy[left])/(2*step),J=xx*yy-xy*yx;
 const foam=Math.max(0,Math.min(1,(.65-J)*2));p.setXYZ(k,-50+i*step+f.dx[a],f.height[a],-50+j*step+f.dy[a]);c.setXYZ(k,.018+.78*foam,.19+.65*foam,.29+.61*foam)
 }
 p.needsUpdate=c.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();renderer.render(scene,camera);
 $('wave-height').textContent=(4*f.rms).toFixed(2)+' m';$('wave-time').textContent=time.toFixed(1)+' s';$('wave-grid').textContent=n+' × '+n;$('wave-compute').textContent=frameMs.toFixed(1)+' ms';
}
function cpuDraw(){const begin=performance.now(),f=model.frame(t,+$('wave-chop').value);frameMs=performance.now()-begin;renderFrame(f,t)}
function draw(){
 if(!renderer||!model)return;
 if(backend!=='gpu'||!gpu){cpuDraw();return}
 if(gpuBusy)return;
 const g=generation,time=t,chop=+$('wave-chop').value,begin=performance.now();gpuBusy=true;
 (async()=>{try{if(seeded!==g){gpu.setSeed(model.packedSeed());seeded=g}const f=await gpu.frame(time,chop);frameMs=performance.now()-begin;if(g===generation&&backend==='gpu')renderFrame(f,time)}
 catch(e){fallback(e.message)}
 finally{gpuBusy=false;if(g!==generation&&backend==='gpu')draw()}})();
}
function fallback(reason){backend='cpu';if(gpu){gpu.dispose();gpu=null}seeded=-1;$('wave-gpu-toggle').textContent='Try WebGPU';$('wave-backend').textContent='CPU FFT';$('wave-status').textContent='CPU fallback · '+reason;cpuDraw()}
async function enableGPU(){
 if(requested||gpuBusy)return;requested=true;$('wave-gpu-toggle').disabled=true;$('wave-status').textContent='Checking WebGPU and comparing against CPU reference…';
 let candidate=null;
 try{
 candidate=await createWaveGPU(n);
 const reference=waveSpectrum(n,100,10,.4,42);candidate.setSeed(reference.packedSeed());
 let max=0,rms=0;for(const time of [0,12]){const a=reference.frame(time,.7),b=await candidate.frame(time,.7),c=compareWave(a,b);max=Math.max(max,c.max);rms=Math.max(rms,c.rms);if(c.max>2e-4||b.maxImag>2e-4)throw Error('CPU/GPU parity threshold exceeded at t='+time+' s; max='+c.max.toExponential(4)+' m, RMS='+c.rms.toExponential(4)+' m, imaginary='+b.maxImag.toExponential(4)+', GPU RMS='+b.rms.toExponential(4)+', CPU RMS='+a.rms.toExponential(4))}
 parity={max,rms};gpu=candidate;candidate=null;seeded=-1;backend='gpu';
 $('wave-backend').textContent='WebGPU FFT';$('wave-parity').textContent=max.toExponential(2)+' m';$('wave-status').textContent='GPU spectral computation validated against CPU · Three.js WebGL surface · readback included in compute time';draw();
 }catch(e){candidate?.dispose();fallback(e.message)}
 finally{requested=false;$('wave-gpu-toggle').disabled=false;$('wave-gpu-toggle').textContent=backend==='gpu'?'Use CPU':'Try WebGPU'}
}
function tick(now){raf=0;if(!playing||document.hidden||!visible)return;if(!gpuBusy){t+=Math.min(.05,last?(now-last)/1000:0);last=now;draw()}raf=requestAnimationFrame(tick)}
function sync(){$('wave-play').textContent=playing?'Pause waves':'Play waves';if((!playing||!visible||document.hidden)&&raf){cancelAnimationFrame(raf);raf=0}if(playing&&visible&&!raf&&!document.hidden){last=0;raf=requestAnimationFrame(tick)}}
try{
 setup();$('wave-play').onclick=()=>{playing=!playing;sync()};
 $('wave-gpu-toggle').onclick=()=>{if(backend==='gpu'){backend='cpu';$('wave-backend').textContent='CPU FFT';$('wave-status').textContent='CPU reference backend selected';$('wave-gpu-toggle').textContent='Try WebGPU';cpuDraw()}else if(gpu){backend='gpu';$('wave-backend').textContent='WebGPU FFT';$('wave-status').textContent='Validated WebGPU backend selected';$('wave-gpu-toggle').textContent='Use CPU';draw()}else enableGPU()};
 for(const id of ['wave-wind','wave-direction','wave-chop'])$(id).oninput=()=>{$(id+'-out').textContent=$(id).value;reset()};
 document.addEventListener('visibilitychange',sync);if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync()}).observe(canvas);
 $('wave-status').textContent='CPU spectral FFT · Three.js surface rendering';
 window.__oceanWaveStats=()=>({backend,parity,frameMs,n,gpuBusy,requested});
 if(new URLSearchParams(location.search).get('wavegpu')==='1')enableGPU();
}catch(e){$('wave-status').textContent='WebGL wave view unavailable; the upstream WebTide demo and equations remain available.';$('wave-play').disabled=true;$('wave-gpu-toggle').disabled=true;console.warn(e)}
