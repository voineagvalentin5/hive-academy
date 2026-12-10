// Vendored unchanged from the Ocean Dynamics Atlas (science/oceans/depth-model.mjs), branch ocean-dynamics-atlas @ c260a28 (PR #38, V12 stations). See UPSTREAM.md.
// Classroom water-column reference, not an observed CTD cast.
export const zones=[{name:'Sunlight · epipelagic',a:0,b:200,color:'#287dba'},{name:'Twilight · mesopelagic',a:200,b:1000,color:'#235281'},{name:'Midnight · bathypelagic',a:1000,b:4000,color:'#242f56'},{name:'Abyssal · abyssopelagic',a:4000,b:6000,color:'#171d39'},{name:'Hadal · trenches',a:6000,b:11000,color:'#111529'}];
export const profiles={tropical:[[0,27],[80,27],[200,19],[500,8],[1000,4],[3000,2],[6000,1.5],[11000,1.5]],temperate:[[0,16],[100,16],[300,10],[700,5],[1500,3],[4000,2],[11000,1.5]],polar:[[0,-1],[100,-1],[300,0],[800,1.5],[1500,2],[4000,1],[11000,1]]};
export function temperature(z,profile='tropical'){
 const p=profiles[profile];if(!p||!Number.isFinite(z)||z<0||z>11000)throw new RangeError('invalid depth or profile');
 for(let i=1;i<p.length;i++)if(z<=p[i][0]){const [a,t]=p[i-1],[b,u]=p[i];return t+(u-t)*(z-a)/(b-a)}return p.at(-1)[1]
}
export function pressure(z){return (101325+1025*9.80665*z)/1e6}
export function light(z,k=.045){return Math.exp(-k*z)}
export function zoneAt(z){return zones.find(q=>z>=q.a&&z<q.b)||zones.at(-1)}
