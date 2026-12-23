// Color scales the laboratories share, so that a color means the same thing on every page. Low to high: dark blue, teal, cream.
// Fields with two sides run blue, near-black, amber: the change of side is the dark middle.
export const LOW_HIGH=[[16,34,84],[28,86,156],[40,148,180],[120,202,182],[250,226,158]];
export const TWO_SIDED=[[96,160,246],[40,80,146],[24,27,34],[146,92,40],[246,178,94]];
/** a fraction from 0 to 1 as [red, green, blue], each 0 to 255; anything outside takes the color of the nearest end */
export function rampColor(stops,x){const p=Math.max(0,Math.min(1,x))*(stops.length-1),i=Math.min(stops.length-2,Math.floor(p));return stops[i].map((v,k)=>Math.round(v+(stops[i+1][k]-v)*(p-i)))}
/** the same scale as a CSS gradient, for a legend */
export const rampCss=stops=>`linear-gradient(90deg,${stops.map(c=>`rgb(${c.join(',')})`).join(',')})`;
/** the same scale as a shader function, vec3 name(float x) */
export function rampGLSL(name,stops){const v=c=>`vec3(${c.map(x=>(x/255).toFixed(4)).join(',')})`;return `vec3 ${name}(float x){x=clamp(x,0.,1.)*${(stops.length-1).toFixed(1)};vec3 c=${v(stops[0])};${stops.slice(1).map((s,i)=>`c=mix(c,${v(s)},clamp(x-${i.toFixed(1)},0.,1.));`).join('')}return c;}`}
