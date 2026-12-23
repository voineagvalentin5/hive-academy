// Words and small pieces of page the globe laboratories share: places, directions, readings and file downloads.
const side=(v,plus,minus,d)=>{const n=Math.abs(v).toFixed(d);return Number(n)===0?'0°':`${n}° ${v<0?minus:plus}`};
export const latName=(v,d=0)=>side(v,'N','S',d),lonName=(v,d=0)=>side(v,'E','W',d),placeName=(lat,lon,d=0)=>`${latName(lat,d)}, ${lonName(lon,d)}`;
export const whole=v=>Math.round(v).toLocaleString('en-US');
const COMPASS=['the north','the northeast','the east','the southeast','the south','the southwest','the west','the northwest'];
/** heading in degrees from north, or null when the air is calm */
export const towards=heading=>heading===null?'Calm air':COMPASS[Math.round(heading/45)%8];
/** fills a .readouts box with [name, value] pairs */
export function metrics(box,rows){box.replaceChildren(...rows.map(([name,value])=>{const d=document.createElement('div'),a=document.createElement('small'),b=document.createElement('strong');d.className='metric';a.textContent=name;b.textContent=value;d.append(a,b);return d}))}
/** fills a list of checks with [name, value] pairs, one per line */
export function checks(box,rows){box.replaceChildren(...rows.map(([name,value])=>{const d=document.createElement('div'),a=document.createElement('span'),b=document.createElement('b');d.className='check-row';a.textContent=name;b.textContent=value;d.append(a,b);return d}))}
export function saveCsv(name,rows){const u=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
