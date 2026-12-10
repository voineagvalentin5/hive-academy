// Vendored unchanged from the Ocean Dynamics Atlas (science/oceans/immersion-model.mjs), branch ocean-dynamics-atlas @ c260a28 (PR #38, V12 stations). See UPSTREAM.md.
import {temperature,pressure,light,zoneAt} from './depth-model.mjs';
export const stations=Object.freeze([
 {id:'surface',name:'Surface observation',depth:0,description:'Observe wind-generated spectral waves at sea level.'},
 {id:'sunlight',name:'Sunlight zone',depth:40,description:'Observe light attenuation and suspended particles.'},
 {id:'twilight',name:'Twilight zone',depth:500,description:'Sunlight is extremely weak in this reference water column.'},
 {id:'midnight',name:'Midnight zone',depth:2000,description:'Inspect pressure and temperature in deep water.'},
 {id:'abyss',name:'Abyssal plain',depth:4500,description:'Explore a conceptual deep-ocean seabed.'},
 {id:'trench',name:'Hadal trench',depth:8000,description:'Inspect a conceptual trench at extreme pressure.'}
]);
export function stationPhysics(index,profile='tropical',k=.045){
 const station=stations[index];if(!station)throw RangeError('Unknown ocean station');
 return {...station,zone:zoneAt(station.depth).name,temperature:temperature(station.depth,profile),pressure:pressure(station.depth),irradiance:light(station.depth,k)};
}
export function seabedHeight(x,z,trench=false){
 const ripple=.22*Math.sin(x*.32)*Math.cos(z*.26)+.13*Math.sin(x*.65+z*.31);
 return trench?ripple+3.3*(1-Math.exp(-((x*x)/35))):ripple;
}
