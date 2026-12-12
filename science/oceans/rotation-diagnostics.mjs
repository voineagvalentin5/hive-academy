// Local horizontal covariant velocity gradient. OW is a kinematic diagnostic, not an eddy detector.
// Units: strain, vorticity, divergence and swirling strength s^-1; OW s^-2.
export function rotationDiagnostics(grid,lat,lon){
 const R=6371000,rad=Math.PI/180;
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)+grid.dy>85||!(grid.dx>0&&grid.dy>0))return null;
 const c=grid.sample(lat,lon),n=grid.sample(lat+grid.dy,lon),s=grid.sample(lat-grid.dy,lon),e=grid.sample(lat,lon+grid.dx),w=grid.sample(lat,lon-grid.dx);
 if(![c,n,s,e,w].every(v=>v&&v.length>=2&&v.slice(0,2).every(Number.isFinite)))return null;
 const cos=Math.cos(lat*rad),tan=Math.tan(lat*rad),dx=2*R*cos*grid.dx*rad,dy=2*R*grid.dy*rad;
 // Covariant gradient in the local east/north orthonormal basis.
 const a=(e[0]-w[0])/dx-c[1]*tan/R,b=(n[0]-s[0])/dy,d=(e[1]-w[1])/dx+c[0]*tan/R,f=(n[1]-s[1])/dy;
 const normal=a-f,shear=b+d,vorticity=d-b,divergence=a+f;
 const strain=Math.hypot(normal,shear),ow=normal*normal+shear*shear-vorticity*vorticity;
 return {strain,vorticity,divergence,ow,swirl:Math.sqrt(Math.max(0,-ow))/2};
}
