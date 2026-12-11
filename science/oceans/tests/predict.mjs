// node science/oceans/tests/predict.mjs experiment.json report.json
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {regionalGrid} from '../coupled-region.mjs';
import {makeGrid} from '../velocity-grid.mjs';
import {parseRelief} from '../relief-data.mjs';
import {parseInitial,prepareInitial} from '../initial-data.mjs';
import {parseForcing,forcingSeries} from '../forcing-data.mjs';
import {activeOcean} from '../active-model.mjs';
import {captureSnapshot,parseBenchmark,benchmark} from '../benchmark-model.mjs';
import {pairedSkill} from '../validation-skill.mjs';
const [configPath,out]=process.argv.slice(2);if(!configPath||!out)throw Error('Usage: predict.mjs experiment.json report.json');
const config=JSON.parse(fs.readFileSync(configPath,'utf8')),hashes={};
function read(name){const b=fs.readFileSync(path.resolve(path.dirname(configPath),config[name]));hashes[name]=createHash('sha256').update(b).digest('hex');return b.toString('utf8')}
if(!config.source||!config.initialSource||!config.reliefSource||!config.forcingSource||(config.kind!=='synthetic'&&!config.heldOut)||!['synthetic','observation','estimate'].includes(config.kind)||!Number.isFinite(config.hours)||config.hours<=0||config.hours>168)throw Error('Require independent provenance and a 0–168 h forecast interval');
const grid=regionalGrid({nx:config.nx??24,ny:config.ny??16,region:config.region??'atlantic',relief:makeGrid(parseRelief(read('relief')),['z'])});
const initial=prepareInitial(grid,parseInitial(read('initial'))),forcing=forcingSeries(parseForcing(read('forcing')),initial.time);
if(config.hours*3600>forcing.duration)throw Error('Forcing shorter than requested run');
const rows=parseBenchmark(read('validation'));if(rows.some(r=>r.ms<=Date.parse(initial.time)))throw Error('Validation timestamps must follow initialization');
if(config.eos==='teos-sigma0'&&rows.some(r=>Number.isFinite(r.T)||Number.isFinite(r.S))&&config.validationTracerKind!=='CT_SA')throw Error('TEOS tracer scoring requires explicit CT_SA validation data, converted before layer averaging');
if(config.eos!=='teos-sigma0'&&config.validationTracerKind==='CT_SA')throw Error('CT_SA validation requires TEOS mode');
const opts={initial:'data',initialData:initial,forcing,convection:config.convection===true,pressureReference:config.pressureReference??null,mixingMode:config.mixingMode??'legacy',mixingOptions:config.mixingOptions??{},eos:config.eos??'linear',referenceTracerKind:config.referenceTracerKind??null},model=activeOcean(grid,opts),metadata={source:'imported',origin:config.reliefSource,start:initial.time,options:{initialSource:config.initialSource,forcingSource:config.forcingSource,hashes,model:'V17+V20+V21+recovery',convection:opts.convection,pressureReference:opts.pressureReference,mixingMode:opts.mixingMode,mixingOptions:opts.mixingOptions,eos:opts.eos,tracerKind:initial.tracerKind,referenceTracerKind:opts.referenceTracerKind,validationTracerKind:config.validationTracerKind??'legacy',nx:grid.nx,ny:grid.ny}};
// Persistence must retain raw initialized tracers, not the convectively adjusted initial state.
const baselineModel=opts.convection?activeOcean(grid,{...opts,active:false,convection:false,pressureReference:null}):model;
const baseline=captureSnapshot(grid,baselineModel.diagnostics(),metadata);let left=config.hours*3600;while(left>1e-7)left-=model.step(left);
const d=model.diagnostics(),snapshot=captureSnapshot(grid,d,metadata),result=benchmark(snapshot,rows,{kind:config.kind,source:config.source,heldOut:!!config.heldOut,toleranceHours:config.toleranceHours??3,baseline});
const skill=['velocity','temperature','salinity'].map(field=>pairedSkill(result.matched,field));
fs.writeFileSync(out,JSON.stringify({schema:2,config,hashes,baseline,snapshot,result,skill,budgets:{volume:d.layerResidual,heat:d.heatResidual,salt:d.saltResidual,convectiveEvents:d.convectiveEvents,pressureMode:d.pressureMode,mixingMode:d.mixingMode,mixingStats:d.mixingStats,eos:d.eos,thermodynamics:d.thermodynamics}},null,2));
console.log('Matched',result.metrics.n,'of',result.total,'samples. Output:',out);
