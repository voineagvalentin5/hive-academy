// Rendering-only resource budget. Model mesh, field diagnostics and exports are unchanged.
import {createEarth} from '../lab-core/earth.mjs';
export const handheld=matchMedia('(pointer: coarse)').matches||Math.min(innerWidth,innerHeight)<760;
export const globeSegments=handheld?[64,40]:[96,64];
/** The Academy's shared Earth under a data layer. A picture of the surface only, a little dim so that the data stands out. */
export function researchEarth(THREE,group,draw,onFail=()=>{}){const earth=createEarth(THREE,{detail:handheld?'low':'high',glint:.35,fill:.36,limb:.7,glow:.85,onChange:()=>{if(earth.failed)onFail();draw()}});earth.uniforms.dim.value=.6;earth.setSun(new THREE.Vector3(-3,4,6));group.add(earth.surface,earth.halo);return earth}
export function sizeGlobe(renderer,canvas,w,h){const ratio=Math.min(devicePixelRatio||1,handheld?1.15:1.5,Math.sqrt((handheld?520000:1800000)/(w*h)));if(Math.abs(renderer.getPixelRatio()-ratio)>1e-6)renderer.setPixelRatio(ratio);if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);}
export function queuedDraw(draw){let pending=false;return ()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;draw()})}}
