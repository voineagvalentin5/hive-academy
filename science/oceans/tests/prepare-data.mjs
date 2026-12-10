import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {requestProfiles,assembleInitial} from '../preprocess-data.mjs';
const [mode,reliefPath,requestPath,extra,outPath]=process.argv.slice(2);
const sha=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
if(!reliefPath||!requestPath)throw Error('Usage: prepare-data.mjs request relief.csv requests.json config.json OR assemble relief.csv requests.json profiles.json initial.csv');
const relief=fs.readFileSync(reliefPath,'utf8');
if(mode==='request'){const config=JSON.parse(fs.readFileSync(extra,'utf8'));const request=requestProfiles(relief,config);fs.writeFileSync(requestPath,JSON.stringify(request,null,2));console.log('Requested',request.requested,'profiles',request.wet,'wet cells',request.faces,'faces')}
else if(mode==='assemble'){
 const request=JSON.parse(fs.readFileSync(requestPath,'utf8')),profiles=JSON.parse(fs.readFileSync(extra,'utf8')),r=assembleInitial(relief,request,profiles);
 const manifest={schema:1,kind:'model-state preprocessing; not observations',region:request.region,nx:request.nx,ny:request.ny,source:profiles.source??null,time:profiles.time,hashes:{relief:sha(reliefPath),requests:sha(requestPath),profiles:sha(extra)},...r};delete manifest.csv;
 if(r.ok){fs.writeFileSync(outPath,r.csv);manifest.hashes.initial=sha(outPath)}else if(fs.existsSync(outPath))fs.unlinkSync(outPath);
 fs.writeFileSync(outPath+'.manifest.json',JSON.stringify(manifest,null,2));if(!r.ok)throw Error('Incomplete coverage: '+r.failed+' of '+r.requested+' profiles. Inspect manifest.');
 console.log('Prepared',r.requested,'profiles and verified all wet cells/faces');
}else throw Error('Unknown command');
