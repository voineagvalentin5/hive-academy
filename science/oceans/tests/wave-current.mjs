import assert from 'node:assert/strict';
import {G,intrinsic,groupSpeed,dispersion,waveNumber,waveTransect,seaModes,surfaceAt} from '../wave-current.mjs';
const k=.12,H=400,omega=intrinsic(k,H);assert(Math.abs(omega-Math.sqrt(G*k))<1e-12);assert(Math.abs(groupSpeed(k,H)-omega/(2*k))<1e-12);
for(const U of [-.7,0,.7]){const q=waveNumber(omega,H,U);assert(q&&q.groundCg>0);assert(Math.abs(dispersion(q.k,H,U)-omega)<1e-12)}
assert(waveNumber(omega,H,-.7).k>k);assert(waveNumber(omega,H,.7).k<k);assert.equal(waveNumber(2,1000,-3),null);
const r=waveTransect(8,1,[{depth:100,current:0},{depth:25,current:-.3},{depth:10,current:-.5}]);assert(r.every(x=>!x.blocked));assert(r.every(x=>Math.abs(x.actionFlux-r[0].actionFlux)<1e-12));
const a=seaModes({east:0,north:0}),b=seaModes({east:.7,north:-.3}),t=21,x=31,z=-20;const p=surfaceAt(a,x-.7*t,z-.3*t,t),q=surfaceAt(b,x,z,t);assert(Math.abs(p.height-q.height)<1e-12);assert(Math.abs(p.dx-q.dx)<1e-12);assert(seaModes({wind:0}).every(m=>m.a===0));console.log('Wave-current finite-depth dispersion, blocking, action flux and phase advection verified',r.map(x=>x.wavelength));
