// Genetics teaching core. Only short built-in fictional fragments are used in the UI.
const alphabet="TCAG", aa="FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG";
export function validateDNA(s){if(typeof s!=="string"||!/^[ACGT]+$/.test(s))throw new RangeError("Expected uppercase DNA bases A,C,G,T");return s}
export function complement(s){return [...validateDNA(s)].map(x=>({A:"T",T:"A",C:"G",G:"C"})[x]).join("")}
export function codingRNA(s){return validateDNA(s).replace(/T/g,"U")}
export function translateCoding(s){validateDNA(s);let start=s.indexOf("ATG");if(start<0)return {start:-1,stop:-1,codons:[],peptide:"",status:"no start codon"};let codons=[],peptide="",stop=-1;for(let i=start;i+2<s.length;i+=3){let c=s.slice(i,i+3),index=alphabet.indexOf(c[0])*16+alphabet.indexOf(c[1])*4+alphabet.indexOf(c[2]),a=aa[index];codons.push({codon:c.replace(/T/g,"U"),amino:a,index:i});if(a==="*"){stop=i;break}peptide+=a}return {start,stop,codons,peptide,status:stop>=0?"stop reached":"fragment ends before stop"}}
export function cross(p,q){if(!["AA","Aa","aa"].includes(p)||!["AA","Aa","aa"].includes(q))throw new RangeError("Choose AA, Aa or aa");let cells=[...p].flatMap(a=>[...q].map(b=>a===b?a+a:"Aa")),counts={AA:0,Aa:0,aa:0};for(let c of cells)counts[c]++;return {cells,counts,dominant:(counts.AA+counts.Aa)/4,recessive:counts.aa/4}}
export function helix(s){validateDNA(s);return [...s].map((base,i)=>({i,base,partner:complement(base),angle:i*2*Math.PI/10.5,z:i*.34,hydrogenBonds:base==="A"||base==="T"?2:3}))}
