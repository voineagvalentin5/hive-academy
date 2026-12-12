// Pressure-coordinate section: no geometric altitude or vertical velocity inferred.
export function pressureSection(archive,time,{orientation="meridional",coordinate=0,samples=73}={}){
 if(!["meridional","zonal"].includes(orientation)||!Number.isFinite(coordinate)||(orientation==="zonal"&&Math.abs(coordinate)>90)||!Number.isInteger(samples)||samples<2||samples>361)throw RangeError("Invalid pressure section");
 const levels=[...archive.levels].sort((a,b)=>b-a),columns=Array.from({length:samples},(_,i)=>orientation==="meridional"?-90+180*i/(samples-1):-180+360*i/(samples-1));
 const rows=levels.map(p=>columns.map(x=>archive.sample(time,p,orientation==="meridional"?x:coordinate,orientation==="meridional"?coordinate:x)));
 const shear=levels.slice(1).map((p,i)=>({lower:levels[i],upper:p,deltaLogPressure:Math.log(levels[i]/p),samples:columns.map((_,j)=>{const a=rows[i][j],b=rows[i+1][j];if(!a||!b)return null;const du=b.u-a.u,dv=b.v-a.v;return {du,dv,magnitude:Math.hypot(du,dv),perLogPressure:Math.hypot(du,dv)/Math.log(levels[i]/p)}})}));
 return {orientation,coordinate,columns,levels,rows,shear,time};
}
