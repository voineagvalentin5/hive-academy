// Historical OSCAR 1/3 degree, 5-day composite from ESR via NOAA ERDDAP.
// Subset avoids repeated 20..420 longitude overlap. Timestamp verified from returned CSV.
export const oscarSource='https://coastwatch.pfeg.noaa.gov/erddap/griddap/jplOscar.csv?u%5Blast%5D%5B0%5D%5B0:6:480%5D%5B0:6:1074%5D,v%5Blast%5D%5B0%5D%5B0:6:480%5D%5B0:6:1074%5D';
export const EARTH_RADIUS=6371000;
const DEG=Math.PI/180,wrap=x=>((x%360)+360)%360,round=x=>Math.round(x*1e5)/1e5;
export function makeGrid(rows,keys){
 const lat=[...new Set(rows.map(p=>round(p.lat)))].sort((a,b)=>a-b);let lon=[...new Set(rows.map(p=>round(wrap(p.lon))))].sort((a,b)=>a-b);
 if(lat.length<2||lon.length<2||lat.length*lon.length>2e6)throw Error('Unsupported grid shape');
 // Rotate a regional longitude grid across the seam if its largest gap is internal.
 const gaps=lon.map((x,i)=>(i===lon.length-1?lon[0]+360:lon[i+1])-x);
 let gap=-Infinity,smallest=Infinity,cut=0;for(let i=0;i<gaps.length;i++){if(gaps[i]>gap){gap=gaps[i];cut=i}smallest=Math.min(smallest,gaps[i])}
 if(gap>smallest*1.5&&cut<lon.length-1)lon=lon.slice(cut+1).concat(lon.slice(0,cut+1).map(x=>x+360));
 const unwrap=x=>{const w=round(wrap(x));return w<lon[0]-1e-5?w+360:w};
 const dy=(lat.at(-1)-lat[0])/(lat.length-1),dx=(lon.at(-1)-lon[0])/(lon.length-1);
 if(!(dx>0&&dx<=180&&dy>0&&dy<=90))throw Error('Unsupported grid spacing');
 if(lat.some((x,i)=>Math.abs(x-lat[0]-i*dy)>1e-3)||lon.some((x,i)=>Math.abs(x-lon[0]-i*dx)>1e-3))throw Error('Grid must have regular coordinate spacing');
 const periodic=Math.abs(dx*lon.length-360)<.005, nx=lon.length,ny=lat.length,arrays=keys.map(()=>new Float64Array(nx*ny).fill(NaN)),seen=new Set();
 for(const p of rows){const i=Math.round((unwrap(p.lon)-lon[0])/dx),j=Math.round((round(p.lat)-lat[0])/dy),k=j*nx+i;if(seen.has(k))throw Error('Duplicate grid cell');seen.add(k);keys.forEach((name,a)=>arrays[a][k]=p[name]);}
 function sample(la,lo){
   if(!Number.isFinite(la)||!Number.isFinite(lo))return null;
   let east=(wrap(lo)-lon[0]+360)%360;
   // Claude's edge fix: snap rounded lattice coordinates before domain rejection.
   if(360-east<1.1e-5)east-=360;
   let x=east/dx,y=(la-lat[0])/dy;
   if(Math.abs(x-Math.round(x))*dx<1.1e-5)x=Math.round(x);if(Math.abs(y-Math.round(y))*dy<1.1e-5)y=Math.round(y);
   if(periodic)x=((x%nx)+nx)%nx;else if(x< -1e-8||x>nx-1+1e-8)return null;
   if(y< -1e-8||y>ny-1+1e-8)return null;
   x=Math.max(0,periodic?x:Math.min(nx-1,x));y=Math.max(0,Math.min(ny-1,y));
   // Coordinates are normalized to five decimal places; snap exact lattice samples.
   if(periodic)x%=nx;
   const i=Math.floor(x),j=Math.min(ny-2,Math.floor(y)),i1=periodic?(i+1)%nx:Math.min(nx-1,i+1),f=x-i,g=y-j;
   const idx=[j*nx+i,j*nx+i1,(j+1)*nx+i,(j+1)*nx+i1];
   const weights=[(1-f)*(1-g),f*(1-g),(1-f)*g,f*g];
   // Strict interpolation: all corners with nonzero weight must be finite.
   if(arrays.some(a=>idx.some((k,t)=>weights[t]>0&&!Number.isFinite(a[k]))))return null;
   return arrays.map(a=>idx.reduce((s,k,t)=>weights[t]>0?s+a[k]*weights[t]:s,0));
 }
 return {lat,lon,nx,ny,dx,dy,periodic,arrays,sample};
}
export function parseVelocity(csv){
 const lines=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/),split=s=>s.split(',').map(x=>x.trim().replace(/^"|"$/g,''));
 const header=split(lines.shift()||''),units=split(lines.shift()||'');
 const required=['time','latitude','longitude','u','v'];if(required.some(k=>!header.includes(k))||header.length!==new Set(header).size)throw Error('Expected time, latitude, longitude, u, v CSV (optional depth)');
 const col=k=>header.indexOf(k),unit=k=>units[col(k)]||'';
 if(!/degrees?_north/i.test(unit('latitude'))||!/degrees?_east/i.test(unit('longitude'))||!['u','v'].every(k=>/^(m\/s|m s-1|m s\^-1|meters?\/sec|meters?\/second)$/i.test(unit(k))))throw Error('Expected degree coordinates and m/s velocities');
 let time=null,depth=null;const rows=[];
 const number=x=>x===''||x===undefined?NaN:Number(x);
 for(const l of lines){if(!l.trim())continue;const a=split(l);if(a.length!==header.length)throw Error('Malformed row');const t=a[col('time')];if(!Number.isFinite(Date.parse(t)))throw Error('Invalid timestamp');if(time!==null&&time!==t)throw Error('Import one snapshot at a time');time=t;
 const d=col('depth')>=0?number(a[col('depth')]):null;if(d!==null&&!Number.isFinite(d))throw Error('Invalid depth');if(rows.length&&d!==depth)throw Error('Import one depth at a time');depth=d;
 const lat=number(a[col('latitude')]),lon=number(a[col('longitude')]);if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>720)throw Error('Invalid coordinate');
 let u=number(a[col('u')]),v=number(a[col('v')]);if(!Number.isFinite(u)||!Number.isFinite(v)||Math.abs(u)>15||Math.abs(v)>15)u=v=NaN;
 rows.push({lat,lon,u,v});}
 const wet=rows.filter(p=>Number.isFinite(p.u)&&Number.isFinite(p.v));if(wet.length<4)throw Error('Insufficient valid velocity cells');
 const grid=makeGrid(rows,['u','v']);return {...grid,time,depth,wet};
}
export function advect(grid,lat,lon,seconds){
 if(!Number.isFinite(seconds)||seconds<0||seconds>1800)return null;
 const rate=(a,b)=>{if(Math.abs(a)>85)return null;const v=grid.sample(a,b);if(!v)return null;return [v[1]/EARTH_RADIUS/DEG,v[0]/(EARTH_RADIUS*Math.cos(a*DEG))/DEG]};
 const a=rate(lat,lon);if(!a)return null;
 const b=rate(lat+a[0]*seconds/2,lon+a[1]*seconds/2);if(!b)return null;
 const nextLat=lat+b[0]*seconds,nextLon=wrap(lon+b[1]*seconds);
 if(!rate(nextLat,nextLon))return null;return {lat:nextLat,lon:nextLon,speed:Math.hypot(...grid.sample(nextLat,nextLon))};
}
