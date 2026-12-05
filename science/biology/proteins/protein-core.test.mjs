import assert from 'node:assert/strict';
import {protein} from './protein-data.mjs';
import {distance,occupancy,contacts,extent,sequence,region} from './protein-core.mjs';
let n=0;function check(x){assert.ok(x);n++}
check(protein.residues.length===46);check(sequence()==='TTCCPSIVARSNFNVCRLPGTPEAICATYTGCIIIPGATCPGDYAN');
for(let i=0;i<45;i++){let d=distance(protein.residues[i].xyz,protein.residues[i+1].xyz);check(d>3.6&&d<4.1)}
for(let b of protein.bridges){check(protein.residues[b.a-1].aa==='C'&&protein.residues[b.b-1].aa==='C');check(Math.abs(distance(...b.sg)-2.03)<.06)}
check(region(7)==='helix');check(region(30)==='helix');check(region(32)==='sheet');check(region(46)==='loop');
for(let kd of [.1,.5,1,5,20]){check(occupancy(0,kd)===0);check(occupancy(kd,kd)===.5);for(let l of [.01,.1,1,5,10,100]){check(occupancy(l,kd)>=0&&occupancy(l,kd)<1);check(occupancy(l*2,kd)>occupancy(l,kd))}}
let previous=0;for(let c of [4,5,6,7,8,9,10,12]){let a=contacts(c);check(a.length>=previous);check(a.every(([i,j,d])=>j-i>=3&&d<=c));previous=a.length}check(extent()>20&&extent()<40);
assert.throws(()=>occupancy(1,0));assert.throws(()=>contacts(-1));console.log(n+2,'checks passed');
