// Rendering-only resource budget. Model mesh, field diagnostics and exports are unchanged.
export const handheld=matchMedia('(pointer: coarse)').matches||Math.min(innerWidth,innerHeight)<760;
export const globeSegments=handheld?[64,40]:[96,64];
export const imageQuality=handheld?'1k':'2k';
export function sizeGlobe(renderer,canvas,w,h){const ratio=Math.min(devicePixelRatio||1,handheld?1.15:1.5,Math.sqrt((handheld?520000:1800000)/(w*h)));if(Math.abs(renderer.getPixelRatio()-ratio)>1e-6)renderer.setPixelRatio(ratio);if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);}
export function queuedDraw(draw){let pending=false;return ()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;draw()})}}
