import {protein} from './protein-data.mjs';
export const names={A:'Alanine',R:'Arginine',N:'Asparagine',D:'Aspartate',C:'Cysteine',E:'Glutamate',Q:'Glutamine',G:'Glycine',H:'Histidine',I:'Isoleucine',L:'Leucine',K:'Lysine',M:'Methionine',F:'Phenylalanine',P:'Proline',S:'Serine',T:'Threonine',W:'Tryptophan',Y:'Tyrosine',V:'Valine'};
export function distance(a,b){return Math.hypot(...a.map((x,i)=>x-b[i]))}
export function occupancy(l,kd){if(!Number.isFinite(l)||!Number.isFinite(kd)||l<0||kd<=0)throw new RangeError('Expected free ligand >= 0 and Kd > 0');return l/(l+kd)}
export function contacts(cutoff){if(!Number.isFinite(cutoff)||cutoff<=0)throw new RangeError('Invalid distance cutoff');let out=[];for(let i=0;i<protein.residues.length;i++)for(let j=i+3;j<protein.residues.length;j++){let d=distance(protein.residues[i].xyz,protein.residues[j].xyz);if(d<=cutoff)out.push([i+1,j+1,d])}return out}
export function extent(){let max=0;for(let a of protein.residues)for(let b of protein.residues)max=Math.max(max,distance(a.xyz,b.xyz));return max}
export function sequence(){return protein.residues.map(r=>r.aa).join('')}
export function region(n){return protein.residues[n-1]?.kind||null}
