// Repeatable, periodic micro-normal texture in tangent space. This is an optical
// detail texture, not additional resolved gravity waves or a measured sea state.
import * as THREE from 'three';
export function waterNormals(size=256){
 if(!Number.isInteger(size)||size<32||size>512)throw Error('Invalid normal texture size');
 let seed=7941;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const modes=Array.from({length:24},(_,i)=>{const a=rand()*2*Math.PI,f=3+i*1.25;return {x:Math.round(Math.cos(a)*f),y:Math.round(Math.sin(a)*f),phase:rand()*2*Math.PI,amp:.115/(1+i*.11)}});
 const data=new Uint8Array(size*size*4);for(let y=0;y<size;y++)for(let x=0;x<size;x++){let sx=0,sy=0;for(const m of modes){const q=2*Math.PI*(m.x*x+m.y*y)/size+m.phase,d=m.amp*Math.cos(q)/Math.hypot(m.x,m.y);sx+=d*m.x;sy+=d*m.y}const inv=1/Math.hypot(sx,sy,1),k=4*(y*size+x);data[k]=Math.round(127.5*(1-sx*inv));data[k+1]=Math.round(127.5*(1-sy*inv));data[k+2]=Math.round(127.5*(1+inv));data[k+3]=255}
 const tex=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.colorSpace=THREE.NoColorSpace;tex.needsUpdate=true;return tex;
}
