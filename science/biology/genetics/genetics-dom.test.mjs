import fs from 'node:fs';
import assert from 'node:assert/strict';
const load=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
const html=load('dna/index.html'),app=load('dna/genetics-lab.mjs'),redirect=load('index.html'),core=load('genetics-core.mjs');
class E{constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.style={};this.attrs={};this.textContent='';this.hidden=false;this.checked=false;this.value='';this.listeners={}}append(...c){this.children.push(...c)}replaceChildren(...c){this.children=c}setAttribute(k,v){this.attrs[k]=String(v)}addEventListener(k,v){this.listeners[k]=v}}
const nodes={};for(let m of html.matchAll(/<([a-z][\w-]*)\b([^>]*\bid="([^"]+)"[^>]*)>/gi)){let e=nodes[m[3]]=new E(m[1]);e.value=m[2].match(/\bvalue="([^"]*)"/)?.[1]||'';e.checked=/\bchecked\b/.test(m[2]);e.hidden=/\bhidden\b/.test(m[2])}
nodes.p1.value=nodes.p2.value='Aa';nodes.mutbase.value='C';
const document={getElementById:id=>nodes[id],createElement:tag=>new E(tag),createElementNS:(ns,tag)=>new E(tag),createTextNode:t=>({textContent:t}),querySelectorAll:q=>q==='[data-pair]'?nodes.pairs.children:[]};
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
const code=core.replace(/^export /gm,'')+'\n'+app.replace(/^import .*;\s*$/gm,'').replace("await import('./dna/dna-preview.js')","await Promise.reject(new Error('simulated WebGL unavailable'))");
await new AsyncFunction('document','console',code)(document,{warn:()=>{}});
let count=0;function ck(v){assert.ok(v);count++}
ck(!nodes['code-mode'].hidden&&!nodes['inherit-mode'].hidden);nodes.mutpos.value='6';nodes.mutbase.value='C';nodes.mutate.onclick();ck(nodes['mutation-result'].textContent.includes('Same translated fragment'));nodes['reset-seq'].onclick();ck(nodes['mutation-result'].textContent==='Example reset.');nodes.p1.value='Aa';nodes.p2.value='aa';nodes.p2.onchange();ck(nodes['inherit-note'].textContent.includes('Aa 50%')&&nodes['inherit-note'].textContent.includes('aa 50%'));nodes['reset-cross'].onclick();ck(nodes['inherit-note'].textContent.includes('Aa 50%')&&nodes['inherit-note'].textContent.includes('aa 25%'));ck(nodes.punnett.children.length===9);
ck(html.includes('id="genetic-information"')&&html.includes('id="inheritance"')&&html.includes('src="genetics-lab.mjs"'));
ck(redirect.includes('location.replace')&&redirect.includes('rel="canonical"')&&redirect.includes('dna/#genetic-information'));
ck(!html.includes('helix-view.mjs')&&!html.includes('three.module.js')&&!html.includes('importmap'));
const view=load('dna/dna-view.js');
ck(view.includes("DNA_ASSET = '/science/biology/genetics/dna/model.glb.gz.b64'"));
ck(fs.existsSync(new URL('dna/model.glb.gz.b64',import.meta.url)));
ck(!fs.existsSync(new URL('model.glb.gz.b64',import.meta.url)));
console.log(count+' simulated DOM checks passed (cinematic preview forced unavailable; not real-browser validation).');