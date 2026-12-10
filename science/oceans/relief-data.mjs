// NOAA NCEI ETOPO 2022, 60 arc-second ice-surface source sampled every 120 cells (~2°).
// Direct source may be unavailable or CORS-blocked; no synthetic substitute.
export const source='https://oceanwatch.pifsc.noaa.gov/erddap/griddap/ETOPO_2022_v1_60s.csv?z%5B0%3A120%3A10680%5D%5B0%3A120%3A21480%5D';
export function parseRelief(csv){
 const lines=csv.trim().split(/\r?\n/),head=lines.shift().split(',').map(x=>x.trim().replace(/^"|"$/g,''));
 if(head.length!==3||head.join(',')!=='latitude,longitude,z')throw Error('Expected NOAA latitude,longitude,z CSV');
 const units=lines.shift().split(',').map(x=>x.trim());
 if(!/degree/.test(units[0])||!/degree/.test(units[1])||!/^m(eters?)?$/.test(units[2]))throw Error('Unexpected source units');
 const samples=[],keys=new Set();
 for(const line of lines){if(!line.trim())continue;const row=line.split(',');if(row.length!==3)throw Error('Invalid row');
 const [lat,lon,z]=row.map(x=>x.trim()===''?NaN:Number(x));
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat< -90||lat>90||lon<0||lon>=360)throw Error('Invalid coordinates');
 const key=lat+','+lon;if(keys.has(key))throw Error('Duplicate coordinates');keys.add(key);
 if(Number.isFinite(z)&&z>-12000&&z<10000)samples.push({lat,lon,z});
 }
 if(samples.length<4)throw Error('Insufficient valid source data');return samples;
}
export function nearest(samples,lat,lon){
 let best=null,dist=Infinity;for(const p of samples){const dx=((p.lon-lon+540)%360)-180,dy=p.lat-lat,d=dy*dy+(dx*Math.cos(lat*Math.PI/180))**2;if(d<dist){dist=d;best=p}}
 return best;
}
export function reliefColor(z){
 if(z>=0){const k=Math.min(1,z/4000);return [Math.round(96+90*k),Math.round(111+62*k),Math.round(83+55*k)]}
 const d=Math.min(1,-z/6500);return [Math.round(18-10*d),Math.round(110-91*d),Math.round(158-108*d)];
}
