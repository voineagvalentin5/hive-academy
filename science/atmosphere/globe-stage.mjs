// The stage the model globes share: camera, turning, zooming, and finding the place that was clicked. Display only.
import {handheld,sizeGlobe,queuedDraw} from './globe-render-budget.mjs';
import {clamp} from '../lab-core/runtime.mjs';
/** Model directions r=[x,y,z] (z through the North Pole) sit in the scene at [x, z, −y]. */
export const toScene=(r,k=1)=>[k*r[0],k*r[2],-k*r[1]];
export function createGlobeStage(THREE,{host,canvas,extent=1.06,fill=1.12,yaw=0,pitch=.1,onPick=()=>{},onFail=()=>{}}){
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.01,100),group=new THREE.Group(),at={yaw,pitch,zoom:1,extent};scene.add(group);let renderer=null;
 try{renderer=new THREE.WebGLRenderer({canvas,antialias:!handheld,alpha:true});renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping}catch(e){onFail(e)}
 function render(){if(!renderer)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;sizeGlobe(renderer,canvas,w,h);camera.aspect=w/h;const half=Math.atan(Math.tan(Math.PI/10)*Math.min(1,camera.aspect));camera.position.set(0,0,fill*at.extent/Math.sin(half)*at.zoom);camera.updateProjectionMatrix();group.rotation.set(at.pitch,at.yaw,0);renderer.render(scene,camera)}
 const drawNext=queuedDraw(render),turn=(x,y)=>{at.yaw+=x;at.pitch=clamp(at.pitch+y,-1.5,1.5)};
 function view(yaw,pitch){Object.assign(at,{yaw,pitch,zoom:1});render()}
 function zoom(by){at.zoom=clamp(at.zoom+by,.72,1.9);render()}
 function pick(e){if(!renderer)return;const b=canvas.getBoundingClientRect(),ray=new THREE.Raycaster();scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);ray.setFromCamera(new THREE.Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height),camera);
  const hit=ray.ray.intersectSphere(new THREE.Sphere(group.getWorldPosition(new THREE.Vector3()),1),new THREE.Vector3());if(!hit)return;const v=group.worldToLocal(hit).normalize();onPick([v.x,-v.z,v.y])}
 let last=null,first=null;
 canvas.addEventListener('pointerdown',e=>{last=[e.clientX,e.clientY];first=last.slice();canvas.setPointerCapture(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(!last)return;turn((e.clientX-last[0])*.008,(e.clientY-last[1])*.008);last=[e.clientX,e.clientY];drawNext()});
 canvas.addEventListener('pointerup',e=>{if(first&&Math.hypot(e.clientX-first[0],e.clientY-first[1])<5)pick(e);last=first=null});
 canvas.addEventListener('pointercancel',()=>{last=first=null});
 canvas.addEventListener('keydown',e=>{const d={ArrowRight:[.15,0],ArrowLeft:[-.15,0],ArrowDown:[0,.15],ArrowUp:[0,-.15]}[e.key];if(!d)return;e.preventDefault();turn(...d);render()});
 new ResizeObserver(drawNext).observe(host);
 return {group,camera,at,render,drawNext,view,zoom,webgl:!!renderer};
}
