import {createWake} from './wake-model.mjs';
let model,revision=0;
function send(){const d=model.diagnostics(),arrays=['u','v','rho','vorticity','dye','mask'];self.postMessage({type:'state',revision,nx:model.nx,ny:model.ny,...d},arrays.map(k=>d[k].buffer))}
self.onmessage=e=>{const m=e.data;try{if(m.type==='reset'){revision=m.revision;model=createWake(m.options);send()}else if(m.revision===revision&&model){if(m.type==='step'){model.step(m.count);model.scalar(m.count);send()}else if(m.type==='dye'){model.inject(m.x,m.y);send()}}}catch(err){self.postMessage({type:'error',revision,message:err.message})}};
