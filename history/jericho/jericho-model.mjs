// Scripture counting and pedagogical model geometry, separate from rendering.
// A 36 x 27 metre ellipse (semi-axes) is an invented city outline, not a survey.
export const A=36,B=27,SEGMENTS=64,WALL_HEIGHT=8,HUMAN_HEIGHT=1.7;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const ringPoint=(angle,r=1)=>({x:A*r*Math.cos(angle),z:B*r*Math.sin(angle)});
export function perimeter(segments=SEGMENTS){if(!Number.isInteger(segments)||segments<3)throw RangeError('segments');let total=0;for(let i=0;i<segments;i++){const p=ringPoint(i*2*Math.PI/segments),q=ringPoint((i+1)*2*Math.PI/segments);total+=Math.hypot(q.x-p.x,q.z-p.z)}return total}
export function chapterCount(day){if(!Number.isInteger(day)||day<1||day>7)throw RangeError('day 1–7');return {day,today:day===7?7:1,before:day-1,total:day===7?13:day}}
export function countProgress(day,fraction){const d=chapterCount(day);if(!Number.isFinite(fraction))throw RangeError('fraction');return d.before+Math.floor(d.today*clamp(fraction,0,1)+1e-9)}
export function wallPose(progress,delay=0){if(!Number.isFinite(progress)||!Number.isFinite(delay))throw RangeError('pose');const x=clamp((progress-delay)/(1-delay),0,1),e=x*x*(3-2*x);return {e,vertical:1-e}}
