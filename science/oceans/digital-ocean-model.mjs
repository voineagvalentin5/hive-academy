// Visualization transforms only; never modify the solver state.
export function oceanGeometry(grid,d,{exaggeration=20,spacing=0,cut=1,mode='both'}={}){
 if(!Number.isFinite(exaggeration)||exaggeration<1||exaggeration>100||!Number.isFinite(spacing)||spacing<0||spacing>2||!Number.isFinite(cut)||cut<0||cut>1||!['both','upper','lower','terrain'].includes(mode))throw Error('Invalid visualization settings');
 const dx=8/grid.nx,dz=5.5/grid.ny,depthScale=2200,rows=[];
 for(let i=0;i<grid.cells.length;i++){const c=grid.cells[i],x=(c.i+.5-grid.nx/2)*dx,z=-(c.j+.5-grid.ny/2)*dz;
 const visible=(c.j+.5)/grid.ny<=cut;
 if(!c.wet){rows.push({i,x,z,wet:false,known:c.known,visible,bed:c.known?.09:0,dx,dz});continue}
 const bed=-c.H/depthScale,interfaceY=bed+(c.deep+exaggeration*d.interface[i])/depthScale,top=exaggeration*d.eta[i]/depthScale;
 // Exaggerated anomalies can cross the displayed boundaries. Clamp visual geometry only.
 const middle=Math.max(bed+.004,Math.min(top-.004,interfaceY)),upperBottom=middle+spacing,upperTop=Math.max(upperBottom+.004,top+spacing);
 const lowerBottom=bed,lowerTop=middle;
 rows.push({i,x,z,wet:true,known:true,visible,bed,dx,dz,rawInterface:interfaceY,rawTop:top,clamped:middle!==interfaceY,upper:{bottom:upperBottom,top:upperTop,visible:visible&&(mode==='both'||mode==='upper')},lower:{bottom:lowerBottom,top:lowerTop,visible:visible&&(mode==='both'||mode==='lower')}});
 }return rows;
}
export function fieldValue(d,i,l,field){
 const speed=Math.hypot(d.ux[l][i],d.uy[l][i]);
 const ranges={temperature:[d.T[l][i],-2,30,'°C'],salinity:[d.S[l][i],32,38,'g/kg'],density:[d.rho[l][i],1021,1030,'kg/m³'],speed:[speed,0,Math.max(.002,d.peakSpeed),'m/s'],interface:[d.interface[i],-Math.max(.01,d.maxInterface),Math.max(.01,d.maxInterface),'m']};
 const r=ranges[field];if(!r)throw Error('Unknown field');return {value:r[0],min:r[1],max:r[2],unit:r[3],fraction:Math.max(0,Math.min(1,(r[0]-r[1])/(r[2]-r[1])))};
}
// low to high; interface displacement has two sides, so it runs blue, gray, amber
const RAMP=[[16,34,84],[28,86,156],[40,148,180],[120,202,182],[250,226,158]],SIDES=[[74,140,226],[42,78,128],[50,54,62],[142,96,48],[240,178,92]];
export const fieldRamp=field=>field==='interface'?SIDES:RAMP;
export function fieldColor(fraction,field){const r=fieldRamp(field),x=Math.max(0,Math.min(1,fraction))*(r.length-1),i=Math.min(r.length-2,Math.floor(x));return r[i].map((v,k)=>Math.round(v+(r[i+1][k]-v)*(x-i)))}
export function cellReading(grid,d,i){
 const c=grid.cells[i];if(!c?.wet)return null;
 return {i,lat:c.lat,lon:c.lon,depth:d.h[0][i]+d.h[1][i],interfaceDepth:d.h[0][i],elevation:d.eta[i],interface:d.interface[i],reducedGravity:d.reduced[i],layers:[0,1].map(l=>({thickness:d.h[l][i],temperature:d.T[l][i],salinity:d.S[l][i],density:d.rho[l][i],east:d.ux[l][i],north:d.uy[l][i],speed:Math.hypot(d.ux[l][i],d.uy[l][i])}))};
}
