"""Independent reference values for the lesson's geometry, from Biopython and freesasa.

The lesson's numbers are computed in JavaScript (analysis.mjs). This script recomputes the same quantities with two
established libraries on the same atoms and writes reference-values.json, which analysis.test.mjs compares against.

    python reference_check.py --prody <dir> --pdb2pqr <dir> --data ../data --out reference-values.json

Needs biopython and freesasa (pip install biopython freesasa). The atoms are the ones tools/build_data.py kept: heavy atoms,
the first alternate conformation, protein chain only.
"""
import argparse
import json
import math
import os
import re
import tempfile

import freesasa
from Bio.PDB import PDBParser, PPBuilder, Superimposer
from Bio.PDB.SASA import ShrakeRupley
from Bio.PDB.vectors import calc_dihedral

MAX_ASA = {'A': 129, 'R': 274, 'N': 195, 'D': 193, 'C': 167, 'Q': 225, 'E': 223, 'G': 104, 'H': 224, 'I': 197, 'L': 201, 'K': 236,
           'M': 224, 'F': 240, 'P': 159, 'S': 155, 'T': 172, 'W': 285, 'Y': 263, 'V': 174}  # Tien et al. 2013
THREE = {'ALA': 'A', 'ARG': 'R', 'ASN': 'N', 'ASP': 'D', 'CYS': 'C', 'GLN': 'Q', 'GLU': 'E', 'GLY': 'G', 'HIS': 'H', 'ILE': 'I',
         'LEU': 'L', 'LYS': 'K', 'MET': 'M', 'PHE': 'F', 'PRO': 'P', 'SER': 'S', 'THR': 'T', 'TRP': 'W', 'TYR': 'Y', 'VAL': 'V'}


def module_json(path, name):
    text = open(path, encoding='utf-8').read()
    i = text.index('export const %s = ' % name) + len('export const %s = ' % name)
    return json.loads(text[i:text.rindex(';')])


def filtered(path, out, chains=None):
    """Protein ATOM records only, no hydrogens, the first alternate conformation of each residue."""
    first = {}
    keep = []
    for l in open(path):
        if not l.startswith('ATOM'):
            continue
        el = (l[76:78].strip() or l[12:14].strip()).upper()
        if el == 'H' or (chains and l[21] not in chains):
            continue
        alt = l[16]
        if alt != ' ':
            first.setdefault((l[21], l[22:26]), alt)
            if first[(l[21], l[22:26])] != alt:
                continue
        keep.append(l[:16] + ' ' + l[17:])
    open(out, 'w').write(''.join(keep) + 'END\n')


def angles(structure):
    out = []
    for pp in PPBuilder().build_peptides(structure):
        phipsi = pp.get_phi_psi_list()
        for i, res in enumerate(pp):
            out.append((res.id[1], phipsi[i][0], phipsi[i][1]))
    return out


def sasa_per_residue(structure, points=960):
    sr = ShrakeRupley(probe_radius=1.4, n_points=points)
    sr.compute(structure, level='R')
    return {(r.get_parent().id, r.id[1]): r.sasa for r in structure.get_residues()}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--prody', required=True)
    ap.add_argument('--pdb2pqr', required=True)
    ap.add_argument('--data', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    ref = {}
    tmp = tempfile.mkdtemp()
    parser = PDBParser(QUIET=True)

    # 1PWC
    f = os.path.join(tmp, '1pwc.pdb')
    filtered(os.path.join(a.prody, '1pwc.pdb'), f, 'A')
    s = parser.get_structure('1pwc', f)
    ang = angles(s)
    areas = sasa_per_residue(s)
    rsa = {n: areas[('A', n)] / MAX_ASA[THREE[next(r for r in s.get_residues() if r.id[1] == n).get_resname()]] for n in [x[0] for x in ang]}
    chain = s[0]['A']
    omegas = []
    cn = []
    res = [r for r in chain]
    for r, q in zip(res, res[1:]):
        if q.id[1] - r.id[1] == 1:
            omegas.append((r.id[1], math.degrees(calc_dihedral(r['CA'].get_vector(), r['C'].get_vector(), q['N'].get_vector(), q['CA'].get_vector()))))
            cn.append(r['C'] - q['N'])
    ca = [r['CA'].coord for r in res]
    ref['1PWC'] = dict(
        atoms=sum(1 for _ in s.get_atoms()),
        phiPsi=[[n, None if p is None else math.degrees(p), None if q is None else math.degrees(q)] for n, p, q in ang],
        omega=[[n, w] for n, w in omegas], cnMean=sum(cn) / len(cn),
        sasaTotal=sum(areas.values()), rsa={str(n): v for n, v in rsa.items()},
        rg=math.sqrt(sum(sum((c[i] - sum(x[i] for x in ca) / len(ca)) ** 2 for i in range(3)) for c in ca) / len(ca)),
        freesasaTotalProtOr=freesasa.calc(freesasa.Structure(f)).totalArea(),
    )

    # 1QBS: each chain alone, then the dimer
    f = os.path.join(tmp, '1qbs.pdb')
    filtered(os.path.join(a.pdb2pqr, '1QBS.pdb'), f)
    s = parser.get_structure('1qbs', f)
    both = sum(sasa_per_residue(s).values())
    alone = 0.0
    for ch in 'AB':
        fc = os.path.join(tmp, '1qbs_%s.pdb' % ch)
        filtered(os.path.join(a.pdb2pqr, '1QBS.pdb'), fc, ch)
        alone += sum(sasa_per_residue(parser.get_structure(ch, fc)).values())
    ref['1QBS'] = dict(sasaDimer=both, sasaSeparate=alone, buried=alone - both)

    # crambin: the lesson's 1CRN C-alpha atoms against 1EJG
    draft = module_json(os.path.join(a.data, '..', 'protein-data.mjs'), 'protein')
    ejg = module_json(os.path.join(a.data, 'crambin-1ejg.mjs'), 'crambin1EJG')
    import numpy as np
    from Bio.PDB.Atom import Atom
    P = np.array([r['xyz'] for r in draft['residues']])
    Q = np.array(ejg['ca'])
    sup = Superimposer()
    sup.set_atoms([Atom('CA', p, 0, 1, ' ', ' CA ', i, 'C') for i, p in enumerate(P)], [Atom('CA', q, 0, 1, ' ', ' CA ', i, 'C') for i, q in enumerate(Q)])
    ref['crambin'] = dict(rmsdCA=float(sup.rms), n=len(P))
    json.dump(ref, open(a.out, 'w'), indent=1, default=float)
    print('wrote', a.out)
    for k, v in ref.items():
        print(k, {kk: (round(vv, 3) if isinstance(vv, float) else vv) for kk, vv in v.items() if not isinstance(vv, (list, dict))})


if __name__ == '__main__':
    main()
