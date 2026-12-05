// Chromosome counting by joined centromere units; C is haploid DNA content.
// Fictional diploid model, ideal segregation, no mutation or nondisjunction.
export const stages={
mitosis:[
['G1','Cell grows; unreplicated chromosomes are dispersed as chromatin.','g1'],
['S phase complete','Each chromosome now has two sister chromatids. DNA doubles, chromosome number does not.','s'],
['Prophase','Chromatin condenses and the spindle begins to form.','pro'],
['Prometaphase','The nuclear envelope breaks down; spindle microtubules attach to kinetochores.','pro'],
['Metaphase','Duplicated chromosomes align individually at the metaphase plate.','meta'],
['Anaphase','Sister chromatids separate and become daughter chromosomes. Count per undivided cell temporarily doubles.','ana'],
['Telophase','Two daughter nuclei form; chromosome counts per nucleus return to the starting diploid number.','telo'],
['Cytokinesis','Two diploid cells separate. Each receives one copy of every original chromosome.','done']],
meiosis:[
['G1','A diploid precursor has two homologs per chromosome pair.','g1'],
['S phase complete','One round of DNA replication produces sister chromatids.','s'],
['Prophase I','Homologs pair; nonsister chromatids can exchange segments.','pair'],
['Metaphase I','Homologous pairs align; each pair can orient independently.','pairmeta'],
['Anaphase I','Homologs separate while sister chromatids remain joined.','ana1'],
['Telophase I / cytokinesis','Two haploid cells form with duplicated chromosomes. No new S phase follows.','done1'],
['Prophase II','New spindles form in the two haploid cells.','done1'],
['Metaphase II','Duplicated chromosomes align individually in each cell.','meta2'],
['Anaphase II','Sister chromatids separate in each of the two cells.','ana2'],
['Telophase II / cytokinesis','Four haploid products form in this symmetric teaching model.','done2']]
};
export function division(mode,step,n,orientation=0,crossover=false){
 if(!stages[mode]||!Number.isInteger(step)||step<0||step>=stages[mode].length||!Number.isInteger(n)||n<1||n>4||!Number.isInteger(orientation)||orientation<0||orientation>=2**n)throw RangeError('Invalid division parameters');
 const phase=stages[mode][step][2],rep=phase!=='g1',me=mode==='meiosis';
 const chrom=(pair,origin,sister,joined)=>({pair,origin,sister,joined,recombined:me&&crossover&&step>=2&&pair===0&&sister===1});
 const originals=Array.from({length:n},(_,pair)=>[0,1].map(origin=>({pair,origin}))).flat();
 const units=(items,duplicated)=>items.map(({pair,origin})=>duplicated?[chrom(pair,origin,0,true),chrom(pair,origin,1,true)]:[chrom(pair,origin,0,false)]);
 const split=(items,sister)=>items.map(({pair,origin})=>[chrom(pair,origin,sister,false)]);
 const left=originals.filter(({pair,origin})=>origin===((orientation>>pair)&1)),right=originals.filter(o=>!left.includes(o));
 let cells=[],nuclei=1;
 if(!rep)cells=[{groups:[units(originals,false)],sets:2}];
 else if(!me&&['ana','telo'].includes(phase)){cells=[{groups:[split(originals,0),split(originals,1)],sets:null}];nuclei=phase==='telo'?2:0}
 else if(!me&&phase==='done')cells=[0,1].map(s=>({groups:[split(originals,s)],sets:2}));
 else if(me&&phase==='ana1'){cells=[{groups:[units(left,true),units(right,true)],sets:null}];nuclei=0}
 else if(me&&['done1','meta2'].includes(phase))cells=[left,right].map(v=>({groups:[units(v,true)],sets:1}));
 else if(me&&phase==='ana2'){cells=[left,right].map(v=>({groups:[split(v,0),split(v,1)],sets:null}));nuclei=0}
 else if(me&&phase==='done2')cells=[left,right].flatMap(v=>[0,1].map(s=>({groups:[split(v,s)],sets:1})));
 else cells=[{groups:[units(originals,true)],sets:2}];
 const counts=cells.map(c=>{const u=c.groups.flat();return {chromosomes:u.length,dna:u.reduce((a,v)=>a+v.length,0),C:u.reduce((a,v)=>a+v.length,0)/n,sets:c.sets}});
 return {mode,phase,cells,counts,nucleiPerCell:nuclei,totalDNA:counts.reduce((a,c)=>a+c.dna,0),totalChromosomes:counts.reduce((a,c)=>a+c.chromosomes,0)};
}
export function replication(round){if(!Number.isInteger(round)||round<0||round>12)throw RangeError('Round 0–12');let duplexes=2**round,original=2;return {duplexes,strands:duplexes*2,original,newStrands:duplexes*2-original,hybrid:round===0?0:2,allOriginal:round===0?1:0,allNew:round===0?0:duplexes-2,originalFraction:1/duplexes}}
export function assortment(n){if(!Number.isInteger(n)||n<1||n>23)throw RangeError('n 1–23');return 2**n}
