"""Build the Protein Architecture lesson's data modules from real wwPDB entries and amino-acid templates.

Reproducible, stdlib + numpy only (the independent reference check, reference_check.py, also needs biopython and freesasa).

    python build_data.py --prody <dir with pdb1ejg.pdb and 1pwc.pdb> --pdb2pqr <dir with 1QBS.pdb> \
                         --templates <dir with the 20 residue templates, ALA.pdb ... VAL.pdb> --out ../data

Where the files come from. The wwPDB (rcsb.org) was not reachable from the machine that built this, so the three entries are the
copies that open-source packages ship as test data, read as they are: crambin 1EJG and the R61 DD-peptidase 1PWC from ProDy 2.6.1
(prody/tests/datafiles/pdb1ejg.pdb and 1pwc.pdb, with their original header records), HIV-1 protease 1QBS from PDB2PQR 3.8.0
(tests/data/1QBS.pdb, which has no header or ligand records). The amino-acid templates are OpenMM pdbfixer 1.12.0's residue
templates (pdbfixer/templates/*.pdb, MIT licence). The SHA-256 of each source file is written into the data it produced, so a
reader with the wwPDB file can see whether it is the same text. wwPDB entries are in the public domain (CC0).

What it keeps. Heavy atoms only (hydrogens and waters are dropped), the first alternate conformation (' ' or 'A'), coordinates to
0.001 angstrom (as deposited). For 1PWC the deposited HELIX and SHEET records give each residue's secondary structure; the ligand (PNM, the opened
penicillin G) is kept whole with its bonds worked out from distances. Nothing is invented: a number in the lesson is either in
these files, computed from them by code that is tested, or marked as the lesson's own illustration.
"""
import argparse
import hashlib
import json
import math
import os
import re
import sys

import numpy as np

THREE = {'ALA': 'A', 'ARG': 'R', 'ASN': 'N', 'ASP': 'D', 'CYS': 'C', 'GLN': 'Q', 'GLU': 'E', 'GLY': 'G', 'HIS': 'H', 'ILE': 'I',
         'LEU': 'L', 'LYS': 'K', 'MET': 'M', 'PHE': 'F', 'PRO': 'P', 'SER': 'S', 'THR': 'T', 'TRP': 'W', 'TYR': 'Y', 'VAL': 'V'}
COVALENT = {'C': 0.76, 'N': 0.71, 'O': 0.66, 'S': 1.05}  # angstrom (Cordero et al. 2008), single-bond covalent radii

# The twenty standard amino acids. Class: the five groups of Nelson and Cox, Lehninger Principles of Biochemistry (8th ed., ch. 3).
# Hydropathy: Kyte and Doolittle, J Mol Biol 157:105-132 (1982). Residue mass: the average mass of the amino acid minus water
# (what a residue weighs inside a chain). Side-chain pKa: Nelson and Cox, table 3-1 (they shift in real proteins). Maximum
# accessible surface area of a residue in an extended Gly-X-Gly tripeptide: Tien et al., PLoS ONE 8:e80635 (2013), theoretical.
# Formula: the neutral free amino acid.
AMINO = {
    'A': ('Alanine', 'aliphatic', 1.8, 71.08, None, 129.0, 'C3H7NO2'),
    'R': ('Arginine', 'positive', -4.5, 156.19, 12.48, 274.0, 'C6H14N4O2'),
    'N': ('Asparagine', 'polar', -3.5, 114.10, None, 195.0, 'C4H8N2O3'),
    'D': ('Aspartate', 'negative', -3.5, 115.09, 3.65, 193.0, 'C4H7NO4'),
    'C': ('Cysteine', 'polar', 2.5, 103.14, 8.18, 167.0, 'C3H7NO2S'),
    'Q': ('Glutamine', 'polar', -3.5, 128.13, None, 225.0, 'C5H10N2O3'),
    'E': ('Glutamate', 'negative', -3.5, 129.12, 4.25, 223.0, 'C5H9NO4'),
    'G': ('Glycine', 'aliphatic', -0.4, 57.05, None, 104.0, 'C2H5NO2'),
    'H': ('Histidine', 'positive', -3.2, 137.14, 6.00, 224.0, 'C6H9N3O2'),
    'I': ('Isoleucine', 'aliphatic', 4.5, 113.16, None, 197.0, 'C6H13NO2'),
    'L': ('Leucine', 'aliphatic', 3.8, 113.16, None, 201.0, 'C6H13NO2'),
    'K': ('Lysine', 'positive', -3.9, 128.17, 10.53, 236.0, 'C6H14N2O2'),
    'M': ('Methionine', 'aliphatic', 1.9, 131.19, None, 224.0, 'C5H11NO2S'),
    'F': ('Phenylalanine', 'aromatic', 2.8, 147.18, None, 240.0, 'C9H11NO2'),
    'P': ('Proline', 'aliphatic', -1.6, 97.12, None, 159.0, 'C5H9NO2'),
    'S': ('Serine', 'polar', -0.8, 87.08, None, 155.0, 'C3H7NO3'),
    'T': ('Threonine', 'polar', -0.7, 101.10, None, 172.0, 'C4H9NO3'),
    'W': ('Tryptophan', 'aromatic', -0.9, 186.21, None, 285.0, 'C11H12N2O2'),
    'Y': ('Tyrosine', 'aromatic', -1.3, 163.18, 10.07, 263.0, 'C9H11NO3'),
    'V': ('Valine', 'aliphatic', 4.2, 99.13, None, 174.0, 'C5H11NO2'),
}
ORDER = 'GAVLIMPFWYSTCNQKRHDE'  # the five classes in the order Nelson and Cox list them


def sha256(path):
    return hashlib.sha256(open(path, 'rb').read()).hexdigest()


def parse(path):
    atoms = []
    for l in open(path):
        if l.startswith(('ATOM', 'HETATM')):
            atoms.append(dict(rec=l[:6].strip(), name=l[12:16].strip(), alt=l[16], res=l[17:20].strip(), chain=l[21], resi=int(l[22:26]),
                              x=float(l[30:38]), y=float(l[38:46]), z=float(l[46:54]), occ=float(l[54:60] or 1.0),
                              el=(l[76:78].strip() or l[12:14].strip()).upper()))
    return atoms


def first_conformer(atoms):
    """Keep the first alternate conformation of every residue: atoms with no altloc, and those with the residue's first altloc letter."""
    first = {}
    out = []
    for a in atoms:
        if a['alt'] != ' ':
            first.setdefault((a['chain'], a['resi']), a['alt'])
            if first[(a['chain'], a['resi'])] != a['alt']:
                continue
        out.append(a)
    return out


def records(path, tags):
    return [l.rstrip('\n') for l in open(path) if l.startswith(tags)]


def ss_ranges(path):
    """Residue number -> 'helix' or 'sheet' from the deposited HELIX and SHEET records (chain A)."""
    kind = {}
    for l in records(path, ('HELIX',)):
        if l[19] == 'A':
            for n in range(int(l[21:25]), int(l[33:37]) + 1):
                kind[n] = 'helix'
    for l in records(path, ('SHEET',)):
        if l[21] == 'A':
            for n in range(int(l[22:26]), int(l[33:37]) + 1):
                kind[n] = 'sheet'
    return kind


def bonds_by_distance(atoms, slack=0.45):
    out = []
    for i in range(len(atoms)):
        for j in range(i + 1, len(atoms)):
            a, b = atoms[i], atoms[j]
            d = math.dist(a[2:5], b[2:5])
            if d < COVALENT.get(a[1], .8) + COVALENT.get(b[1], .8) + slack:
                out.append([i, j])
    return out


def r2(x):
    return round(float(x), 3)  # as deposited: 0.001 angstrom


def js(obj):
    return json.dumps(obj, separators=(',', ':'), ensure_ascii=False)


def header(path):
    """The header facts of a deposited file, taken from its own records (empty where the copy has none)."""
    h = {}
    L = open(path).read().splitlines()
    pick = lambda tag, a, b: ' '.join(l[a:b].strip() for l in L if l.startswith(tag))
    h['title'] = pick('TITLE', 10, 80)
    h['deposited'] = next((l[50:59].strip() for l in L if l.startswith('HEADER')), '')
    h['authors'] = pick('AUTHOR', 10, 80).replace(' ,', ',')
    h['journal'] = re.sub(r'\s+', ' ', ' '.join(l[19:].strip() for l in L if l.startswith('JRNL        REF')))
    h['doi'] = next((l[19:].strip() for l in L if l.startswith('JRNL        DOI')), '')
    h['pmid'] = next((l[19:].strip() for l in L if l.startswith('JRNL        PMID')), '')
    res = next((l for l in L if l.startswith('REMARK   2 RESOLUTION')), '')
    m = re.search(r'([0-9.]+) ANGSTROMS', res)
    h['resolution'] = float(m.group(1)) if m else None
    return h


def build_amino(templates, out):
    ref = None
    table = {}
    for one in ORDER:
        three = next(k for k, v in THREE.items() if v == one)
        path = os.path.join(templates, three + '.pdb')
        atoms = [[a['name'], a['el'][0], a['x'], a['y'], a['z']] for a in parse(path)]
        xyz = np.array([a[2:5] for a in atoms])
        names = [a[0] for a in atoms]
        # put every residue in the same frame: N, CA and C on the frame of the first template (glycine)
        P = np.array([xyz[names.index(n)] for n in ('N', 'CA', 'C')])
        if ref is None:
            ref = P.copy()
            ref_c = ref.mean(0)
        Pc = P - P.mean(0)
        H = Pc.T @ (ref - ref_c)
        U, S, Vt = np.linalg.svd(H)
        d = np.sign(np.linalg.det(Vt.T @ U.T))
        R = Vt.T @ np.diag([1, 1, d]) @ U.T
        ca = xyz[names.index('CA')]
        moved = (R @ (xyz - P.mean(0)).T).T + ref_c
        moved -= (R @ (ca - P.mean(0))) + ref_c  # CA at the origin
        rows = [[a[0], a[1], r2(p[0]), r2(p[1]), r2(p[2])] for a, p in zip(atoms, moved)]
        name, cls, kd, mass, pka, maxasa, formula = AMINO[one]
        backbone = [i for i, n in enumerate(names) if n in ('N', 'CA', 'C', 'O')]
        table[one] = dict(code=one, three=three, name=name, cls=cls, hydropathy=kd, mass=mass, pKa=pka, maxASA=maxasa, formula=formula,
                          atoms=rows, bonds=bonds_by_distance(rows), backbone=backbone)
    text = ('// The twenty standard amino acids as residues: heavy atoms of the OpenMM pdbfixer 1.12.0 residue templates (MIT licence), all put in\n'
            '// the frame of the backbone N, CA, C with CA at the origin, with textbook properties (references in tools/build_data.py).\n'
            '// Generated by tools/build_data.py. Coordinates in angstroms; bonds are inferred from distances.\n'
            'export const ORDER = ' + js(list(ORDER)) + ';\n'
            'export const AMINO = ' + js(table) + ';\n')
    open(os.path.join(out, 'aminoacids.mjs'), 'w', encoding='utf-8').write(text)
    return table


def residues_of(atoms, chain, kind=None):
    res = {}
    for a in atoms:
        if a['rec'] == 'ATOM' and a['chain'] == chain:
            res.setdefault(a['resi'], dict(n=a['resi'], aa=THREE[a['res']], atoms=[]))['atoms'].append([a['name'], r2(a['x']), r2(a['y']), r2(a['z'])])
    out = []
    for n in sorted(res):
        r = res[n]
        r['ca'] = next(x[1:] for x in r['atoms'] if x[0] == 'CA')
        if kind is not None:
            r['ss'] = kind.get(n, 'loop')
        out.append(r)
    return out


def build_enzyme(prody, out):
    path = os.path.join(prody, '1pwc.pdb')
    atoms = first_conformer(parse(path))
    kind = ss_ranges(path)
    res = residues_of(atoms, 'A', kind)
    lig = [a for a in atoms if a['rec'] == 'HETATM' and a['res'] == 'PNM']
    rows = [[a['name'], a['el'][0], r2(a['x']), r2(a['y']), r2(a['z'])] for a in lig]
    # the SITE records list residues in groups of 11 columns: three-letter name, chain, number (columns 19 onward)
    site = []
    for l in records(path, ('SITE',)):
        body = l[18:]
        for k in range(4):
            part = body[k * 11:(k + 1) * 11]
            if len(part) >= 9 and part[:3].strip() in THREE:
                site.append(int(part[5:9]))
    link = next(l for l in records(path, ('LINK',)))
    h = header(path)
    data = dict(id='1PWC', source=dict(file='prody-2.6.1/prody/tests/datafiles/1pwc.pdb', sha256=sha256(path)), **h,
                name='D-alanyl-D-alanine carboxypeptidase (R61 DD-peptidase)', ec='3.4.16.4', organism='Streptomyces sp. R61', chain='A',
                residueRange=[res[0]['n'], res[-1]['n']], residues=res,
                ligand=dict(id='PNM', name='penicillin G, opened (covalently bound)', atoms=rows, bonds=bonds_by_distance(rows)),
                link=dict(residue=int(link[22:26]), atom=link[12:16].strip(), ligandAtom=link[42:46].strip(), distance=float(link[73:78])),
                site=sorted(set(site)))
    text = ('// R61 DD-peptidase with penicillin G, wwPDB 1PWC (1.10 A): heavy atoms of chain A and the covalently bound ligand.\n'
            '// Source: the copy of 1pwc.pdb that ProDy 2.6.1 ships as test data (original header records); see tools/build_data.py.\n'
            '// Residue atoms are [name, x, y, z] in angstroms; ss is from the deposited HELIX and SHEET records. Waters are left out.\n'
            'export const enzyme = ' + js(data) + ';\n')
    open(os.path.join(out, 'enzyme-1pwc.mjs'), 'w', encoding='utf-8').write(text)
    return data


def build_dimer(pdb2pqr, out):
    path = os.path.join(pdb2pqr, '1QBS.pdb')
    atoms = first_conformer(parse(path))
    chains = {}
    for ch in sorted({a['chain'] for a in atoms}):
        chains[ch] = residues_of(atoms, ch)
    data = dict(id='1QBS', source=dict(file='pdb2pqr-3.8.0/tests/data/1QBS.pdb', sha256=sha256(path)),
                name='HIV-1 protease', chains=chains,
                note='This copy has no header, resolution or ligand records, so only the sequence and the coordinates are used.')
    text = ('// HIV-1 protease homodimer, wwPDB 1QBS: heavy atoms of both chains (99 residues each; chain B is numbered 101 to 199).\n'
            '// Source: the copy of 1QBS.pdb that PDB2PQR 3.8.0 ships as test data, which has no header or ligand records; see tools/build_data.py.\n'
            'export const dimer = ' + js(data) + ';\n')
    open(os.path.join(out, 'hivpr-1qbs.mjs'), 'w', encoding='utf-8').write(text)
    return data


def build_crambin(prody, out):
    path = os.path.join(prody, 'pdb1ejg.pdb')
    atoms = [a for a in first_conformer(parse(path)) if a['el'] != 'H']
    # microheterogeneity: residues 22 (Pro or Ser) and 25 (Leu or Ile) have two residue names in this entry
    ca = {}
    for a in atoms:
        if a['name'] == 'CA' and a['rec'] == 'ATOM':
            ca[a['resi']] = [r2(a['x']), r2(a['y']), r2(a['z'])]
    seq = ''
    for n in range(1, 47):
        names = {a['res'] for a in atoms if a['resi'] == n and a['rec'] == 'ATOM'}
        seq += THREE[sorted(names)[0]]
    h = header(path)
    data = dict(id='1EJG', source=dict(file='prody-2.6.1/prody/tests/datafiles/pdb1ejg.pdb', sha256=sha256(path)), **h, sequenceFirstConformer=seq,
                ca=[ca[n] for n in range(1, 47)])
    text = ('// Crambin at 0.54 A, wwPDB 1EJG: the C-alpha atoms (first alternate conformation), kept to check the lesson\'s 1CRN coordinates\n'
            '// against a second, independent crystal structure of the same protein. Source: ProDy 2.6.1 test data; see tools/build_data.py.\n'
            'export const crambin1EJG = ' + js(data) + ';\n')
    open(os.path.join(out, 'crambin-1ejg.mjs'), 'w', encoding='utf-8').write(text)
    return data


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--prody', required=True)
    ap.add_argument('--pdb2pqr', required=True)
    ap.add_argument('--templates', required=True)
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    aa = build_amino(a.templates, a.out)
    en = build_enzyme(a.prody, a.out)
    di = build_dimer(a.pdb2pqr, a.out)
    cr = build_crambin(a.prody, a.out)
    print('amino acids:', len(aa), '| 1PWC residues:', len(en['residues']), 'atoms:', sum(len(r['atoms']) for r in en['residues']), 'ligand atoms:', len(en['ligand']['atoms']),
          '| site:', en['site'], '| link:', en['link'])
    print('1QBS chains:', {k: len(v) for k, v in di['chains'].items()}, '| 1EJG CA:', len(cr['ca']), cr['sequenceFirstConformer'])
    for f in sorted(os.listdir(a.out)):
        print('  %-24s %7.1f KB' % (f, os.path.getsize(os.path.join(a.out, f)) / 1024))


if __name__ == '__main__':
    sys.exit(main())
