export function ekman(lat,stress,bearing){
 const rad=Math.PI/180,f=2*7.292115e-5*Math.sin(lat*rad);
 if(Math.abs(lat)<5)return null;
 const east=stress*Math.sin(bearing*rad),north=stress*Math.cos(bearing*rad);
 return {f,east:north/(1025*f),north:-east/(1025*f)};
}
if(typeof document!=='undefined'){
 const $=id=>document.getElementById(id);
 const ids=['wind-lat','wind-stress','wind-dir','wind-coast'];
 function arrow(id,e,n){
   const mag=Math.hypot(e,n),el=$(id);
   el.style.display=mag<1e-10?'none':'';
   if(mag>1e-10){el.setAttribute('x2',150+65*e/mag);el.setAttribute('y2',120-65*n/mag)}
 }
 function update(){
   const lat=+$(ids[0]).value,stress=+$(ids[1]).value,dir=+$(ids[2]).value,coast=$(ids[3]).value;
   $(ids[0]+'-out').textContent=lat+'°';$(ids[1]+'-out').textContent=stress.toFixed(2)+' N/m²';$(ids[2]+'-out').textContent=dir+'°';
   const land=$('wind-land'),label=$('wind-land-label');
   land.style.display=label.style.display=coast==='none'?'none':'';
   land.setAttribute('x',coast==='west'?0:246);label.setAttribute('x',coast==='west'?27:273);
   arrow('wind-vector',stress*Math.sin(dir*Math.PI/180),stress*Math.cos(dir*Math.PI/180));
   const m=ekman(lat,stress,dir);
   if(!m){arrow('transport-vector',0,0);$('wind-result').textContent='Near equator: this steady Ekman model is not valid within 5° of the equator.';return}
   arrow('transport-vector',m.east,m.north);
   const flux=Math.hypot(m.east,m.north),offshore=coast==='east'?-m.east:m.east;
   const effect=coast==='none'?'Open ocean; no coastal inference.':Math.abs(offshore)<1e-8?'No cross-shore transport in this configuration.':offshore>0?'Offshore transport favors coastal upwelling.':'Onshore transport favors coastal downwelling.';
   $('wind-result').textContent='Transport: '+flux.toFixed(3)+' m²/s. '+effect;
   $('wind-diagram').setAttribute('aria-label',$('wind-result').textContent);
 }
 ids.forEach(id=>$(id).addEventListener('input',update));update();
}
