import {LOW_HIGH,rampColor} from '../lab-core/ramp.mjs';
// Display radii are dimensionless log-pressure coordinates, NOT geometric altitude.
export function pressureShellLayout(levels,separation=.18){
 if(!Array.isArray(levels)||!levels.length||levels.length>20||!levels.every(p=>Number.isFinite(p)&&p>0)||new Set(levels).size!==levels.length||!Number.isFinite(separation)||separation<.04||separation>.32)throw RangeError('Invalid pressure shell configuration');
 const sorted=[...levels].sort((a,b)=>b-a),span=Math.log(sorted[0]/sorted.at(-1)),rows=sorted.map((p,i)=>({pressure:p,radius:1.025+(span?separation*Math.log(sorted[0]/p)/span:0),rank:i}));
 return rows;
}
export function pressureShellTexture(archive,time,level,{width=288,height=144}={}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<4||height<2||width*height>262144)throw RangeError('Invalid texture dimensions');
 const rgba=new Uint8Array(width*height*4);let valid=0,peak=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const lat=-90+(y+.5)*180/height,lon=-180+(x+.5)*360/width,q=archive.sample(time,level,lat,lon),i=4*(y*width+x);if(!q)continue;valid++;peak=Math.max(peak,q.speed);const a=Math.min(1,q.speed/80);rgba.set([...rampColor(LOW_HIGH,a),Math.round(36+210*Math.sqrt(a))],i)}
 return {rgba,width,height,valid,peak};
}
