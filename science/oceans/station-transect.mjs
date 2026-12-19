// Great-circle historical surface-current transect; interpolated samples, not additional observations.
export function stationTransect(grid,lat,lon,bearing,halfKm){
 if(![lat,lon,bearing,halfKm].every(Number.isFinite)||Math.abs(lat)>80||halfKm<25||halfKm>500||!(grid.dx>0&&grid.dy>0))throw Error('Invalid transect');
 const R=6371000,d=Math.PI/180,a=lat*d,l=lon*d,theta=bearing*d,points=[];
 for(let i=0;i<=40;i++){
  const km=halfKm*(i-20)/20,arc=km*1000/R;
  const phi=Math.asin(Math.max(-1,Math.min(1,Math.sin(a)*Math.cos(arc)+Math.cos(a)*Math.sin(arc)*Math.cos(theta))));
  const lambda=l+Math.atan2(Math.sin(theta)*Math.sin(arc)*Math.cos(a),Math.cos(arc)-Math.sin(a)*Math.sin(phi));
  const y=phi/d,x=((lambda/d+540)%360)-180,v=grid.sample(y,x);
  // Direction of the great circle at this sample; tangent pointing toward positive distances.
  const base=[Math.cos(a)*Math.cos(l),Math.cos(a)*Math.sin(l),Math.sin(a)];
  const tangent=[-Math.sin(l)*Math.sin(theta)-Math.sin(a)*Math.cos(l)*Math.cos(theta),Math.cos(l)*Math.sin(theta)-Math.sin(a)*Math.sin(l)*Math.cos(theta),Math.cos(a)*Math.cos(theta)];
  const t=base.map((z,j)=>-z*Math.sin(arc)+tangent[j]*Math.cos(arc));
  const east=[-Math.sin(lambda),Math.cos(lambda),0],north=[-Math.sin(phi)*Math.cos(lambda),-Math.sin(phi)*Math.sin(lambda),Math.cos(phi)];
  const dot=(u,w)=>u.reduce((sum,z,j)=>sum+z*w[j],0),te=dot(t,east),tn=dot(t,north);
  const valid=v&&v.length>=2&&v.slice(0,2).every(Number.isFinite);
  points.push({km,lat:y,lon:x,u:valid?v[0]:null,v:valid?v[1]:null,speed:valid?Math.hypot(v[0],v[1]):null,along:valid?v[0]*te+v[1]*tn:null,across:valid?v[0]*tn-v[1]*te:null});
 }
 return {points,valid:points.filter(p=>p.speed!==null).length,nativeSpacingKm:{north:R*grid.dy*d/1000,east:R*grid.dx*d*Math.cos(a)/1000}};
}
