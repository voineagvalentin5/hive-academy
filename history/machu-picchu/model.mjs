// Original educational schematic, no measured dimensions. Coordinates are local display units, Y up.
export function layout(){
 const a=[];let count=0;
 const box=(part,x,y,z,w,h,d,material='stone',yaw=0)=>a.push({name:part+'_'+(++count),part,position:[x,y,z],scale:[w,h,d],material,yaw});
 const wall=(part,x,z,w,d,y=4,h=2)=>{box(part,x,y+h/2,z,w,h,.55);box(part,x-w/2,y+h/2,z+d/2,.55,h,d);box(part,x+w/2,y+h/2,z+d/2,.55,h,d);box(part,x-w*.32,y+h/2,z+d,w*.36,h,.55);box(part,x+w*.32,y+h/2,z+d,w*.36,h,.55)};
 box('ridge',0,-4,0,74,8,90,'rock');box('ridge',0,-.6,0,65,1.2,80,'grass');
 // Long stepped agricultural sector, on southern side of this simplified plan.
 for(let i=0;i<7;i++){let z=21+i*5,y=3-i*.9;box('terraces',-6,y-.45,z,50-i*2,.9,4.9,'grass');box('terraces',-6,y-1.15,z+2.2,50-i*2,1.4,.8,'stone');}
 box('plaza',3,3.1,-5,15,.7,39,'grass');
 // Raised urban blocks on either side of the open plaza.
 for(let i=0;i<4;i++){let z=-23+i*9;box('residences',21,2,z,16,3.6,8,'rock');wall('residences',17,z-3.6,6.5,6.7,3.8,2.1);wall('residences',25,z-3.6,6.5,6.7,3.8,2.1);}
 box('sacred',-20,2.2,-15,19,4.4,16,'rock');wall('sacred',-23,-20,8,8,4.4,3);
 // Three window openings represented as four masonry piers and a lintel.
 for(let i=0;i<4;i++)box('sacred',-13.8+i*1.8,5.8,-18,.75,2.8,.7);
 box('sacred',-11.1,7.4,-18,6.1,.45,.8);
 for(let i=0;i<3;i++)box('intihuatana',-21,4+i*.9,-32,14-i*3,1.8,12-i*2,'stone');
 box('intihuatana',-21,7.6,-32,4,2,3.5,'stone');box('intihuatana',-21,9,-32,1.1,1.5,1.1,'stone');
 box('sun',-17,2,7,16,4,15,'rock');
 for(let i=0;i<13;i++){let t=-Math.PI*.7+i*Math.PI*1.4/12;if(i===5||i===9)continue;box('sun',-17+5*Math.cos(t),5.5,7+5*Math.sin(t),1.7,3,.8,'stone',-t-Math.PI/2);}
 box('sun',-17,4.25,7,4.5,.5,4,'rock');
 for(let i=0;i<4;i++){let y=3.6-i*.35,z=8+i*3;box('water',-5,y,z,2.9,.55,2.2,'stone');box('water',-5,y+.31,z,2.1,.12,1.3,'water');if(i<3)box('water',-5,y-.18,z+1.5,.55,.15,1.7,'water');}
 // Context silhouettes: no claim of survey or topographic accuracy.
 for(let i=0;i<8;i++){let w=42-i*4;box('ridge',-10,-2+i*3,-51,w,3.1,23-i*2,'mountain',.10*i);}
 for(let i=0;i<6;i++){let w=39-i*5;box('ridge',-38,-7+i*3,4,w,3.1,56-i*6,'mountain',-.15);}
 return a;
}
export const colors={stone:[.61,.57,.47],rock:[.33,.35,.29],grass:[.36,.50,.23],mountain:[.16,.30,.24],water:[.19,.68,.82]};
// Generate a valid glTF 2.0 asset from the same layout used by the orbit viewer.
export function makeGltf(items=layout()){
 const positions=[],normals=[],indices=[];
 const faces=[[[1,0,0],[[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5],[.5,-.5,.5]]],[[-1,0,0],[[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5],[-.5,-.5,-.5]]],[[0,1,0],[[-.5,.5,-.5],[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5]]],[[0,-1,0],[[-.5,-.5,.5],[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5]]],[[0,0,1],[[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5],[-.5,-.5,.5]]],[[0,0,-1],[[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5],[.5,-.5,-.5]]]];
 for(const [n,vs] of faces){let i=positions.length/3;for(const v of vs){positions.push(...v);normals.push(...n)}indices.push(i,i+1,i+2,i,i+2,i+3)}
 const bytes=new Uint8Array(positions.length*4+normals.length*4+indices.length*2),dv=new DataView(bytes.buffer);positions.forEach((v,i)=>dv.setFloat32(i*4,v,true));normals.forEach((v,i)=>dv.setFloat32(positions.length*4+i*4,v,true));indices.forEach((v,i)=>dv.setUint16((positions.length+normals.length)*4+i*2,v,true));
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';let b64='';for(let i=0;i<bytes.length;i+=3){let v=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0);b64+=alphabet[(v>>18)&63]+alphabet[(v>>12)&63]+(i+1<bytes.length?alphabet[(v>>6)&63]:'=')+(i+2<bytes.length?alphabet[v&63]:'=')}
 const mats=Object.keys(colors);
 return {asset:{version:'2.0',generator:'Hive Academy schematic model v1'},scene:0,scenes:[{nodes:items.map((_,i)=>i)}],nodes:items.map(o=>({name:o.name,mesh:mats.indexOf(o.material),translation:o.position,rotation:[0,Math.sin(o.yaw/2),0,Math.cos(o.yaw/2)],scale:o.scale})),meshes:mats.map((_,i)=>({primitives:[{attributes:{POSITION:0,NORMAL:1},indices:2,material:i}]})),materials:mats.map(k=>({name:k,pbrMetallicRoughness:{baseColorFactor:[...colors[k],1],metallicFactor:0,roughnessFactor:.92}})),buffers:[{byteLength:bytes.length,uri:'data:application/octet-stream;base64,'+b64}],bufferViews:[{buffer:0,byteOffset:0,byteLength:positions.length*4,target:34962},{buffer:0,byteOffset:positions.length*4,byteLength:normals.length*4,target:34962},{buffer:0,byteOffset:(positions.length+normals.length)*4,byteLength:indices.length*2,target:34963}],accessors:[{bufferView:0,componentType:5126,count:24,type:'VEC3',min:[-.5,-.5,-.5],max:[.5,.5,.5]},{bufferView:1,componentType:5126,count:24,type:'VEC3'},{bufferView:2,componentType:5123,count:36,type:'SCALAR',min:[0],max:[23]}]};
}
