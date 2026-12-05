// Hive Academy · Protein Architecture · selection logic, wording at six learning depths, tour, quiz.
// No DOM and no network, so the page and `node science/biology/proteins/parts.test.mjs` use exactly the same rules.
// Every number in the text is read from the data (derived.mjs, the amino-acid table, the deposited coordinates) when this file loads, so a
// sentence cannot drift away from the structure it describes. Facts that are not computed here come from the lesson's sources (see SOURCES).
import { AMINO, ORDER } from './data/aminoacids.mjs';
import { enzyme } from './data/enzyme-1pwc.mjs';
import { derived } from './data/derived.mjs';
import * as C from './calc.mjs';

export const LEVEL_NAMES = ['Seeds', 'Discoverer', 'Explorer', 'Investigator', 'Scholar', 'Researcher'];
export const KINDS = ['amino', 'amino_group', 'alpha_carbon', 'carboxyl', 'side_chain', 'peptide_bond', 'primary', 'helix', 'sheet', 'loop', 'ramachandran', 'tertiary', 'quaternary', 'core', 'folding', 'active_site', 'acyl_link', 'oxyanion', 'ligand', 'hbond', 'ionic', 'hydrophobic_contact', 'interface', 'catalytic_pair', 'kd', 'residue'];

// ---------------------------------------------------------------------------------------------------------------------------------
const E = derived.enzyme, L = derived.ligand, M = derived.dimer;
const pct = (a, b) => Math.round((100 * a) / b);
const f = (x, d = 0) => x.toFixed(d);
const thousands = (x) => Math.round(x).toLocaleString('en-US');
const hb = (n, atom, lig) => L.hbonds.find((h) => h.n === n && h.atom === atom && h.ligAtom === lig).d;
const rama = E.rama;
const aaOf = new Map(enzyme.residues.map((r) => [r.n, r]));
const inAlpha = ([, phi, psi]) => phi > -110 && phi < -25 && psi > -90 && psi < 0;
const inBeta = ([, phi, psi]) => phi < -45 && (psi > 90 || psi < -170);
const plain = rama.filter(([n]) => !['G', 'P'].includes(aaOf.get(n).aa));
const helixRama = plain.filter(([n]) => aaOf.get(n).ss === 'helix'), sheetRama = plain.filter(([n]) => aaOf.get(n).ss === 'sheet');
const COUNT = Object.fromEntries(ORDER.map((a) => [a, 0])), BURIED_N = Object.fromEntries(ORDER.map((a) => [a, 0]));
[...E.sequence].forEach((a, i) => { COUNT[a]++; if (E.rsa[i] < derived.constants.buriedRsa) BURIED_N[a]++; });
const bz = E.burial;
const tenfold = C.tenfold();
const asp = Math.min(...M.asp25.map((x) => x.d));
const sortedH = [...L.hbonds].sort((a, b) => a.d - b.d);
const hyd = Object.fromEntries(L.hydrophobic.residues.map((r) => [r.n, r.pairs]));
const name3 = (code, n) => `${AMINO[code].three[0]}${AMINO[code].three.slice(1).toLowerCase()}${n}`;
const motif = (a, b) => [...Array(b - a + 1)].map((_, i) => aaOf.get(a + i).aa).join('');
export const V = {
  nRes: E.residues, nAtoms: E.heavyAtoms, helixN: E.ss.helix, sheetN: E.ss.sheet, loopN: E.ss.loop,
  helixPct: pct(E.ss.helix, E.residues), sheetPct: pct(E.ss.sheet, E.residues), loopPct: pct(E.ss.loop, E.residues),
  rg: f(E.rg, 1), contour: f(E.contour / 10), span: f(E.span / 10, 1), ratio: Math.round(E.contour / E.span), caCa: f(E.meanCaCa, 2),
  nPeptide: E.peptide.n, nTrans: E.peptide.nTrans, cn: f(E.peptide.meanCN, 2), cnSd: f(E.peptide.sdCN, 3), omega: f(E.peptide.meanTransOmega), omegaSd: f(E.peptide.sdTransOmega),
  planeOff: f(E.peptide.planeOffMean, 2), cisOmega: f(E.peptide.cis[0].omega, 1),
  npN: bz.nonpolar.n, polarN: bz.polar.n, chargedN: bz.charged.n,
  buriedNP: pct(bz.nonpolar.buried, bz.nonpolar.n), buriedPolar: pct(bz.polar.buried, bz.polar.n), buriedCharged: pct(bz.charged.buried, bz.charged.n),
  rsaNP: f(100 * bz.nonpolar.meanRsa), rsaPolar: f(100 * bz.polar.meanRsa), rsaCharged: f(100 * bz.charged.meanRsa),
  helixA: E.featured.helix.from, helixB: E.featured.helix.to, helixLen: E.featured.helix.len, loopA: E.featured.loop.from, loopB: E.featured.loop.to, loopLen: E.featured.loop.len,
  hN: helixRama.length, hPct: pct(helixRama.filter(inAlpha).length, helixRama.length), sN: sheetRama.length, sPct: pct(sheetRama.filter(inBeta).length, sheetRama.length), ramaN: rama.length,
  ligBuried: pct(L.buriedFraction * 1000, 1000), ligFree: f(L.sasaAlone), ligBound: f(L.sasaInComplex), nLig: L.atoms, pocketN: L.pocket.length, hbN: L.hbonds.length,
  pocket: L.pocket.map((x) => name3(x.aa, x.n)).join(', '),
  link: f(enzyme.link.distance, 2), oxy62: f(hb(62, 'N', 'O8'), 2), oxy301: f(hb(301, 'N', 'O8'), 2),
  arg: f(L.ionic[0].d, 2), arg2: f(L.ionic[1].d, 2), hydPairs: L.hydrophobic.pairs, f120: hyd[120], y159: hyd[159], w233: hyd[233],
  h1: `${name3(sortedH[0].aa, sortedH[0].n)} ${sortedH[0].atom}···${sortedH[0].ligAtom} ${f(sortedH[0].d, 2)} Å`, h2: `${name3(sortedH[1].aa, sortedH[1].n)} ${sortedH[1].atom}···${sortedH[1].ligAtom} ${f(sortedH[1].d, 2)} Å`, h3: `${name3(sortedH[2].aa, sortedH[2].n)} ${sortedH[2].atom}···${sortedH[2].ligAtom} ${f(sortedH[2].d, 2)} Å`,
  motif1: motif(62, 65), motif2: motif(159, 161), motif3: motif(298, 300),
  ifaceTotal: thousands(M.buried), perChain: thousands(M.buriedPerChain), fracPct: pct(M.fractionOfChain * 1000, 1000), pairs: M.contactPairs, ifaceA: M.contactResidues.A.length, ifaceB: M.contactResidues.B.length,
  dropA: M.interface.A.length, dropB: M.interface.B.length, asp: f(asp, 2), rmsd: f(M.caRmsdAB, 2), chainRes: M.residuesPerChain,
  tenfold: f(tenfold.kcal, 2), tenfoldKJ: f(tenfold.kJ, 1), dg1uM: f(C.bindingEnergy(1e-6).kcal, 1), dg1uMkJ: f(C.bindingEnergy(1e-6).kJ, 1),
  lev100: C.sci(C.levinthal(100).log10Conformations), levN: C.sci(C.levinthal(E.residues).log10Conformations), levYears: C.sci(C.levinthal(100).log10Years),
};

const CLS = {
  aliphatic: { a: 'a nonpolar amino acid with a chain of carbon atoms', lead: 'oily and water-avoiding', does: 'packs against other nonpolar groups and avoids water' },
  aromatic: { a: 'an aromatic amino acid, with a flat ring in its side chain', lead: 'a flat ring, mostly oily', does: 'stacks against other rings and packs into the oily core; tyrosine and tryptophan can also hydrogen-bond' },
  polar: { a: 'a polar amino acid with no charge', lead: 'friendly to water but not charged', does: 'forms hydrogen bonds with water and with other groups' },
  positive: { a: 'an amino acid with a positive charge', lead: 'positively charged', does: 'attracts negative charges and sits at the surface in water' },
  negative: { a: 'an amino acid with a negative charge', lead: 'negatively charged', does: 'attracts positive charges and sits at the surface in water' },
};
const aa = (sel) => AMINO[sel?.aa] || AMINO.W;

// ---------------------------------------------------------------------------------------------------------------------------------
/* Six explanations for each kind of part, in the order Seeds, Discoverer, Explorer, Investigator, Scholar, Researcher.
   These are presentation choices, not grades. Seeds has no numbers; Researcher always says what the picture or the number cannot show. */
const T = {
  amino: (s) => { const t = aa(s), c = CLS[t.cls]; return [
    `This is ${t.name}. It is one of twenty tiny building blocks. Every protein is made of blocks like this one.`,
    `${t.name} is an amino acid. A protein is a long chain of amino acids, like beads on a string. Your body uses twenty different kinds, and ${t.name} is ${c.a}.`,
    `Every amino acid has the same core: an amino group, a central carbon (the alpha carbon), a carboxyl group, and a side chain that is different for each of the twenty kinds. ${t.name}'s side chain is ${c.lead}. Tap any part of the model to read about it.`,
    `${t.name} (${t.three}, ${t.code}): formula ${t.formula} for the free amino acid, ${t.atoms.length} heavy atoms in this model, mass ${t.mass} g/mol once it is part of a chain. In the ${V.nRes}-residue enzyme in this lesson it appears ${COUNT[t.code]} times (${f(100 * COUNT[t.code] / V.nRes, 1)}% of the chain).`,
    `The twenty standard amino acids are the ones named by the genetic code, and they are grouped by side chain: nonpolar aliphatic, aromatic, polar uncharged, positively charged and negatively charged. ${t.name} is in the ${t.cls} group. On the Kyte–Doolittle scale it scores ${t.hydropathy > 0 ? '+' : ''}${t.hydropathy}, where positive means it prefers to avoid water.`,
    `This picture shows heavy atoms only, in the geometry of a residue template, not a measured structure of the free amino acid. Hydrogens, charges and water are not drawn. Two more amino acids, selenocysteine and pyrrolysine, are used by some organisms, and cells chemically modify many side chains after the chain is made, so twenty is the standard set rather than the whole story.`,
  ]; },
  amino_group: () => [
    `The blue ball is a nitrogen atom. It holds on to the next amino acid in the chain.`,
    `This is the amino group. It contains nitrogen (N, drawn blue). It is one end of the amino acid's backbone, and it is where the amino acid joins the one before it in the chain.`,
    `Every amino acid has an amino group. When amino acids join, this nitrogen bonds to the carboxyl carbon of the one before it. The first amino acid of a protein keeps a free amino group: that end of the chain is called the N-terminus.`,
    `Only the nitrogen is drawn; hydrogens are not in the model. The free amino group has a pKa of ${C.TERMINI.amino} (Nelson & Cox), so at pH 7 it is ${f(100 / (1 + 10 ** (7 - C.TERMINI.amino)), 1)}% protonated, and the group carries a positive charge.`,
    `In a peptide bond the nitrogen lone pair is shared with the neighbouring carbonyl carbon (resonance), so the nitrogen stops acting as a base and the bond becomes flat. Only the N-terminus keeps a charged, free amino group; its pKa in real peptides is a little lower than the free amino acid value.`,
    `Whether the group carries two or three hydrogens cannot be read from a heavy-atom model, and X-ray structures rarely locate hydrogens. The charge state of a real amino group depends on its surroundings and can shift by units of pH.`,
  ],
  alpha_carbon: () => [
    `The middle atom is the alpha carbon. Everything else in the amino acid is fastened to it.`,
    `The alpha carbon (written Cα) sits in the middle of the amino acid. The amino group, the carboxyl group and the side chain are all attached to it.`,
    `Cα is the hub of the amino acid. Four different things are attached to it, so it is a mirror-image ("chiral") centre in every amino acid except glycine, whose side chain is only a hydrogen. Proteins are built from the L form.`,
    `Along a chain with trans peptide bonds, neighbouring Cα atoms are about 3.8 Å apart (${V.caCa} Å measured in this enzyme), so the Cα trace outlines the whole chain. The ribbons in this lesson run through the Cα atoms.`,
    `The chain can turn around Cα in two ways: the angle φ (phi) about the N–Cα bond and the angle ψ (psi) about the Cα–C bond. The peptide bond itself is rigid, so these two angles decide the shape of the backbone. Because other atoms get in the way, only some pairs (φ, ψ) are possible: that is the Ramachandran plot.`,
    `Glycine can reach more of the (φ, ψ) plot because it has no side chain, and proline's ring ties its nitrogen to its side chain and holds φ near −65°. Angles in this lesson are computed from the deposited coordinates (${V.ramaN} residues here) and agree with Biopython to better than 0.001°; they are as good as the coordinates, which are at 1.10 Å resolution.`,
  ],
  carboxyl: () => [
    `The red balls are oxygen atoms. This end of the amino acid joins the next one in the chain.`,
    `This is the carboxyl group: a carbon and oxygen atoms (oxygen is drawn red). It is the other end of the backbone. It joins the amino group of the next amino acid.`,
    `Every amino acid has a carboxyl group. To make a peptide bond, the carboxyl group of one amino acid and the amino group of the next lose a water molecule between them. The last amino acid of a chain keeps a free carboxyl group: the C-terminus. A protein chain has a direction, from the N-terminus to the C-terminus.`,
    `The free carboxyl group has a pKa of ${C.TERMINI.carboxyl} (Nelson & Cox), so at pH 7 it is almost completely ionized (−COO⁻). The model draws the carbon and one oxygen (the C=O), which is the form found inside a chain; the second oxygen of the free amino acid is replaced there by the nitrogen of the next residue.`,
    `Condensation: R–COOH + H₂N–R′ → R–CO–NH–R′ + H₂O. On the ribosome a growing chain is extended one amino acid at a time at its C-terminal end, so proteins are made N-terminus first.`,
    `Heavy atoms only: charge and protonation are not shown. In a real protein the carbonyl oxygens of the backbone point out from the chain and accept hydrogen bonds, which is how helices and sheets are held together; the model does not draw those hydrogens.`,
  ],
  side_chain: (s) => { const t = aa(s), c = CLS[t.cls], sideN = t.atoms.filter((a) => !['N', 'CA', 'C', 'O', 'OXT'].includes(a[0])).length; return [
    t.code === 'G' ? `Glycine's side chain is the tiniest of all: just one hydrogen, which is too small to draw.` : `The coloured part is the side chain. Every amino acid has a different one. That is what makes each amino acid special.`,
    `The side chain (also called the R group) is the part that is different in each of the twenty amino acids. ${t.name}'s side chain is ${c.lead}. Side chains decide how the protein folds and what it can do.`,
    `Side chains come in families. ${t.name} is ${c.a}: it ${c.does}. In a folded protein, nonpolar side chains tend to hide in the middle, away from water, while charged ones tend to stay on the surface.`,
    `${t.name}: ${sideN} side-chain heavy atoms, hydropathy ${t.hydropathy > 0 ? '+' : ''}${t.hydropathy} (Kyte–Doolittle), ${t.pKa == null ? 'no ionizable group in the usual pH range' : `side-chain pKa ${t.pKa}`}. In this enzyme there are ${COUNT[t.code]} ${t.name} residues, and ${BURIED_N[t.code]} of them are buried (relative accessibility under ${f(100 * derived.constants.buriedRsa)}%).`,
    `A side chain's chemistry sets what it can do: nonpolar groups pack by van der Waals contacts and the hydrophobic effect; polar groups accept and donate hydrogen bonds; charged groups form salt bridges and can be titrated by pH${t.pKa == null ? '' : ` (here with a pKa near ${t.pKa}, so it changes charge at pH values near that)`}. Cysteine can also form a covalent S–S bridge with another cysteine.`,
    `The classes are conventions, and borderline cases exist: histidine is only partly charged near neutral pH, tyrosine and tryptophan are partly polar, and glycine and proline are placed in the aliphatic group by Nelson & Cox although each is special. Relative accessibility uses the maximum areas of Tien and colleagues (2013), and the 20% "buried" line is a convention.`,
  ]; },
  peptide_bond: () => [
    `Two amino acids hold hands. The hand-hold is called a peptide bond.`,
    `A peptide bond joins the carboxyl group of one amino acid to the amino group of the next, and a water molecule is released. A long chain of these bonds is a protein's backbone.`,
    `The peptide bond is short and stiff, because it behaves partly like a double bond. That keeps the atoms around it in one flat piece, called the peptide plane, so the chain can only turn at the alpha carbons. The pale sheets in the picture are these planes.`,
    `Measured in this enzyme: ${V.nPeptide} peptide bonds, with a mean C–N length of ${V.cn} Å (spread ${V.cnSd} Å), clearly shorter than the roughly 1.46 Å of the single N–Cα bond next to it. ${V.nTrans} of them are trans with ω = ${V.omega}° ± ${V.omegaSd}°. One is cis, between His200 and Pro201 (ω = ${V.cisOmega}°). The five heavy atoms of each plane lie within ${V.planeOff} Å of a flat sheet on average.`,
    `Resonance between the carbonyl and the nitrogen lone pair gives the C–N bond partial double-bond character (a common estimate is about 40%), so rotation about it is hindered by roughly 80 kJ/mol. Trans is favoured because it keeps neighbouring side chains apart; before proline the difference is small, which is why cis bonds, like the one at Pro201, are found mainly before proline.`,
    `The numbers are computed from deposited heavy atoms. The hydrogen on the amide nitrogen is not in the model, so the "plane" here is made of five heavy atoms. ω scatters by a few degrees partly because of coordinate error and partly because of real strain. Partial double-bond character is a quantum-mechanical property that nothing here calculates.`,
  ],
  primary: () => [
    `A protein is a string of beads. The order of the beads is its first level.`,
    `The primary structure is the order of the amino acids, written as a string of letters. This enzyme's chain has ${V.nRes} amino acids. Change the order and you change the protein.`,
    `The order is set by a gene's DNA sequence. Each letter is one amino acid, and the chain has a direction, from its N-terminus (the start) to its C-terminus (the end). How the chain folds and what it does follow from this order, together with its surroundings.`,
    `This chain: ${V.nRes} residues (numbered 3 to 347 in the file; the first two are not in the model) and ${V.nAtoms.toLocaleString('en-US')} heavy atoms. Three short stretches in the active site, ${V.motif1} at 62–65, ${V.motif2} at 159–161 and ${V.motif3} at 298–300, match motifs shared by the family of penicillin-recognizing enzymes.`,
    `Anfinsen showed that ribonuclease refolds by itself in the test tube, so under the right conditions the sequence carries the information for the fold. Related sequences fold into related structures, which is how homology modelling and, more recently, deep-learning structure prediction work.`,
    `A sequence does not say everything: chaperones, chemical modification, bound partners and the cell's environment all matter, and some proteins are intrinsically disordered and have no single fold. The sequence here is that of the crystallized protein in the deposited file.`,
  ],
  helix: () => [
    `A helix is a spiral staircase made out of the chain.`,
    `In an alpha helix the chain twists into a spiral, like a coiled spring. This enzyme has ${V.helixN} amino acids in helices, which is ${V.helixPct}% of the chain.`,
    `A helix is held together by hydrogen bonds between each amino acid and the one four places further along the chain. It turns once every 3.6 amino acids and is right-handed. The side chains point outwards from the spiral.`,
    `Each amino acid adds 1.5 Å along the axis, so one turn is 3.6 × 1.5 = 5.4 Å tall. Backbone angles cluster near φ ≈ −60°, ψ ≈ −45°: ${V.hPct}% of the ${V.hN} helix residues (not counting Gly and Pro) fall in the helix window of the Ramachandran plot. The longest helix runs from residue ${V.helixA} to ${V.helixB} (${V.helixLen} residues).`,
    `Pauling, Corey and Branson proposed the alpha helix in 1951 from the geometry of the peptide plane, before any protein structure had been solved. Proline breaks helices, because it has no N–H to donate and its ring restricts φ, while glycine adds flexibility. A helix has a dipole, with a partial positive charge at its N-terminal end.`,
    `Helices here are those marked in the file's HELIX records. The wide flat band is a drawing choice (a real helix is a rod of atoms), the exact ends are conventions, and 3₁₀ and π helices are not told apart.`,
  ],
  sheet: () => [
    `A sheet is a folded paper fan. Straight pieces of the chain lie side by side.`,
    `In a beta sheet, stretched-out pieces of the chain called strands lie side by side, like the folds of a paper fan. This enzyme has ${V.sheetN} amino acids in sheets, which is ${V.sheetPct}% of the chain.`,
    `Neighbouring strands are held together by hydrogen bonds. They can run in the same direction (parallel) or in opposite directions (antiparallel). Side chains point alternately above and below the sheet. The arrowhead on each ribbon strand points toward the C-terminus.`,
    `A strand is nearly fully stretched, adding about 3.3 Å per amino acid, and its backbone angles cluster near φ ≈ −120°, ψ ≈ +130°: ${V.sPct}% of the ${V.sN} strand residues (not counting Gly and Pro) fall in the β window of the Ramachandran plot. The strand highlighted by the callout is a longer one far from the active site.`,
    `Sheets are usually twisted, not flat, and strands are joined by hairpins or crossovers. Pauling and Corey proposed the pleated sheet in 1951. Because edge strands have unsatisfied hydrogen-bond partners, they can stick to other strands, which is one route to amyloid aggregation.`,
    `Strand extents come from the file's SHEET records. The ribbon is drawn flat with an arrowhead, but real strands are pleated, and the picture is not a molecular surface.`,
  ],
  loop: () => [
    `A loop is a bendy part of the chain that links the spirals and the folds.`,
    `A loop, or turn, connects helices and strands. Loops are not messy: in a crystal, each one usually has one definite shape. This enzyme has ${V.loopN} amino acids in loops (${V.loopPct}%).`,
    `Loops often sit on the surface of the protein and often form binding sites, because they can be shaped to fit a partner. Some loops are held rigidly by their neighbours; others move.`,
    `The longest loop here runs from residue ${V.loopA} to ${V.loopB} (${V.loopLen} residues). Loop residues use many different (φ, ψ) pairs, so they fill the parts of the Ramachandran plot that helices and strands leave empty.`,
    `Insertions and deletions during evolution are more often found in loops than in the helices and strands that hold the core together, so loops often differ between related proteins.`,
    `"Loop" is the default label for anything not marked as helix or strand, so it includes turns, 3₁₀ helices, polyproline II and other motifs. Stretches too mobile to be seen in the crystal are missing from the model altogether (here, the residues before number 3).`,
  ],
  ramachandran: () => [
    `This picture shows which twists the chain likes.`,
    `Each dot is one amino acid. Where the dot sits tells you how the chain is bent at that point, using two angles named φ (phi) and ψ (psi). Helix dots gather in one patch, and sheet dots in another.`,
    `The Ramachandran plot (1963) puts φ across and ψ up. Most combinations are impossible because atoms would collide, so the dots fall in a few allowed regions. The two big ones are the alpha-helix region and the beta-strand region.`,
    `${V.ramaN} residues here have both angles. ${V.hPct}% of helix residues fall in the helix window and ${V.sPct}% of strand residues in the β window (glycine and proline left out). Glycine, with no side chain, spreads over more of the plot (triangles); proline's ring holds φ near −65° (squares).`,
    `The plot comes from hard-sphere calculations on the peptide (Ramachandran, Ramakrishnan and Sasisekharan, 1963). Today's validation tools use contour maps drawn from many high-quality structures. The rectangles shown here are approximate windows that this lesson uses, not those contours.`,
    `Dots outside the rectangles are not errors: loops, turns and the cis bond live there. The angles are computed from heavy atoms in the deposited file and agree with Biopython to better than 0.001°; they are only as good as the coordinates (1.10 Å resolution).`,
  ],
  tertiary: () => [
    `Tertiary means the whole chain folded up into one shape.`,
    `Tertiary structure is the full three-dimensional shape of one folded chain, with its helices, sheets and loops packed together. This chain has ${V.nRes} amino acids, yet it fits in a space only about ${V.span} nm across.`,
    `Many weak attractions together hold the shape: hydrogen bonds, charge pairs, tight packing of the oily side chains in the middle, and sometimes a covalent S–S bridge between two cysteines. The contact map shows which parts of the chain touch in space even though they are far apart in the sequence.`,
    `Size when folded: radius of gyration of the Cα atoms ${V.rg} Å, farthest Cα pair ${V.span} nm. Stretched out, the same chain would be about ${V.contour} nm long, which is ${V.ratio} times longer.`,
    `The folded state sits at the bottom of a free-energy landscape. The free energy that separates folded from unfolded is small, typically only some 20 to 60 kJ/mol, the difference of many large terms that nearly cancel; that is why proteins can be unfolded by modest changes in temperature, pH or chemistry.`,
    `A crystal structure averages over many molecules held in a lattice, usually cooled. Real proteins move: side chains rotate, loops flex and whole domains shift. The ribbon is one snapshot, not a movie, and some proteins have no single fold at all.`,
  ],
  quaternary: () => [
    `Some proteins work in teams. Two chains stick together and make one machine.`,
    `Quaternary structure means two or more folded chains joined together. HIV protease, shown here, is made of two identical chains that fit together.`,
    `Each chain is called a subunit. Subunits can be identical (a homodimer, like this one) or different, and they are held by the same weak attractions that fold a single chain. Haemoglobin, with four subunits, is another example.`,
    `Two chains of ${V.chainRes} amino acids each have identical sequences, and their Cα atoms match to ${V.rmsd} Å (RMSD) when laid on top of each other. When they join, ${V.ifaceTotal} Å² of surface is hidden: ${V.perChain} Å² per chain, ${V.fracPct}% of one chain's surface.`,
    `HIV-1 protease works only as a dimer. Each chain brings one catalytic aspartate (Asp25) to a shared active site, and the two ends of each chain weave into a four-stranded sheet at the interface: ${V.ifaceA} residues of chain A and ${V.ifaceB} of chain B are in contact.`,
    `This copy of the file has no header or ligand records, so what was bound, and how the crystal was grown, is not known here. Contacts at 4.0 Å or less are a geometric criterion, not a measure of binding energy, and secondary structure in this model is assigned from backbone angles alone.`,
  ],
  core: () => [
    `Some parts of a protein hate water. They hide in the middle, like a secret room.`,
    `Amino acids that avoid water are mostly found in the middle of the folded protein. Charged ones are mostly on the outside, touching the water. Fold the chain and the oily parts go inside.`,
    `This is the hydrophobic effect: water molecules are better off when oily groups clump together, so a chain folds with an oily core and a water-friendly surface. The core is also packed tightly, almost like a solid.`,
    `In this enzyme, ${V.buriedNP}% of the ${V.npN} nonpolar residues are buried (under ${f(100 * derived.constants.buriedRsa)}% of their area exposed), compared with ${V.buriedPolar}% of ${V.polarN} polar and ${V.buriedCharged}% of ${V.chargedN} charged residues. Average exposure: nonpolar ${V.rsaNP}%, polar ${V.rsaPolar}%, charged ${V.rsaCharged}%.`,
    `The hydrophobic effect is mainly entropic: ordered water around a nonpolar surface is set free when that surface is buried. Together with tight packing and hydrogen bonds it makes folding favourable. Buried polar and charged groups are costly unless they are paired up or hydrogen-bonded, which is why they are rarer in the core.`,
    `Relative accessibility is the solvent-accessible area of a residue divided by its maximum (Tien and colleagues, 2013); the area is computed by the Shrake–Rupley method (1.4 Å probe, 960 test points) and agrees with Biopython within 0.2%. The 20% line for "buried" is a convention: move the slider. These numbers describe one structure in a crystal.`,
  ],
  folding: () => [
    `A chain of beads folds up into a shape all by itself, usually very fast.`,
    `A new protein chain folds into its shape by itself, often in less than a second. The order of its amino acids tells it how.`,
    `A chain could curl up in an astronomically large number of ways, but it does not try them all. It falls quickly into partly folded shapes and then settles into the one with the lowest energy. Some proteins get help from helper proteins called chaperones.`,
    `Levinthal's count: if each of the ${V.nRes} residues could take 3 shapes, there would be 3${C.sup(V.nRes)} ≈ ${V.levN} conformations. Even checking 10¹³ per second, a 100-residue chain (${V.lev100} conformations) would need about ${V.levYears} years, yet real proteins fold in microseconds to minutes. Folded, this chain shrinks from ${V.contour} nm to about ${V.span} nm.`,
    `Anfinsen's experiments on ribonuclease (Nobel Prize 1972) showed that the unfolded chain returns to its native shape in the test tube, so the sequence holds the information. Levinthal's paradox is resolved because folding is guided: the energy landscape is funnel-shaped (Dill and Chan, 1997), so partly folded states are lower in energy than unfolded ones, and no random search happens.`,
    `This lesson shows an unfolded length and a folded structure; it contains no folding pathway, no energy function and no time. The counts use 3 states per residue and 10¹³ per second as round numbers: Levinthal's argument was a deliberately crude count. Misfolding, aggregation and proteins that need chaperones or partners are real and are left out.`,
  ],
  active_site: () => [
    `An enzyme has a little pocket. The right molecule fits inside, like a key in a lock.`,
    `An enzyme is a protein that speeds up a chemical reaction. The active site is the pocket where the action happens. Here, a medicine called penicillin G is stuck inside.`,
    `Only a few amino acids line the pocket, and each has a job: holding the molecule in place or helping the chemistry. ${V.pocketN} of them are within 4 Å of the medicine. The fold of the chain puts them in the right place, even though they are far apart in the sequence.`,
    `${V.pocketN} residues touch the ligand at 4.0 Å or less: ${V.pocket}. The enzyme hides ${V.ligBuried}% of the ligand's surface (${V.ligFree} Å² on its own, ${V.ligBound} Å² when bound).`,
    `R61 DD-peptidase (EC ${enzyme.ec}) belongs to the family of penicillin-recognizing enzymes. The serine of the S-x-x-K motif acts as a nucleophile. The enzyme normally cuts the D-alanyl-D-alanine end of bacterial cell-wall peptides; penicillin resembles that substrate and reacts instead (Tipper and Strominger, 1965).`,
    `A single crystal structure shows one state of the reaction, here a covalent acyl-enzyme. It does not show the other steps, the protonation states (hydrogens are not in the model) or the motion. Which residues count as "pocket" depends on the 4.0 Å cut-off.`,
  ],
  acyl_link: () => [
    `The medicine is stuck to the enzyme with a very strong bond. It is called a covalent bond.`,
    `Serine 62 of the enzyme holds on to the penicillin with a covalent bond, a strong link made by sharing electrons. It is much stronger than the weak attractions that normally hold molecules together.`,
    `This is penicillin's trick. The enzyme's own serine attacks the penicillin ring, the ring opens, and the two stay joined, so the enzyme is blocked. Enzymes like this one help bacteria build their cell walls, so blocking them stops the wall being built.`,
    `The bond is between the hydroxyl oxygen (OG) of Ser62 and the carbon C7 of the opened penicillin. In this 1.10 Å structure it is ${V.link} Å long. For comparison, a carbon–oxygen single bond is about 1.4 Å, while hydrogen bonds between N and O atoms are 2.6 to 3.2 Å.`,
    `Acylation: the serine oxygen attacks the carbonyl carbon of the strained β-lactam ring, making a tetrahedral intermediate that the oxyanion hole stabilizes. The ring's C–N bond then breaks, giving the acyl-enzyme this structure shows. Normally water would then hydrolyse the acyl-enzyme and free the enzyme; in many penicillin-binding proteins that step is very slow, so the enzyme stays blocked.`,
    `The file records which atoms are bonded, but at 1.10 Å electron density cannot show protons, so which groups are protonated during the steps is inferred from chemistry, not seen. This structure is a snapshot of one intermediate, not a movie of the reaction.`,
  ],
  oxyanion: () => [
    `Two little hands hold the medicine's oxygen in place.`,
    `The enzyme holds on to the medicine's oxygen atom with two N–H groups from its own backbone. This spot is called the oxyanion hole, and it helps the reaction along.`,
    `During the reaction the oxygen briefly picks up a negative charge. Two backbone N–H groups point at it and steady it. Backbone atoms are used, not side chains, so the hole is built into the fold itself.`,
    `The nitrogen of Ser62 is ${V.oxy62} Å from the oxygen O8 of the medicine, and the nitrogen of Thr301 is ${V.oxy301} Å away. Both are inside the 2.3 to 3.5 Å window that this lesson uses for a possible N–H···O hydrogen bond (a distance test only; hydrogens are not in the model).`,
    `Enzymes speed reactions by binding the transition state more tightly than the starting molecule (Pauling, 1946). The oxyanion hole binds the tetrahedral transition state, where the carbonyl oxygen carries a partial negative charge, better than the ground state, and so lowers the activation energy. Serine proteases have such holes too.`,
    `"Oxyanion hole" is inferred from geometry. The oxyanion exists fully only in the brief tetrahedral intermediate; here the oxygen is the carbonyl of the acyl-enzyme, so these N···O contacts are the ones that would also hold the intermediate. The directions of the N–H bonds are not measured.`,
  ],
  ligand: () => [
    `The gold molecule is a medicine. Its name is penicillin.`,
    `The gold molecule is penicillin G, an antibiotic, after it has reacted with the enzyme and its ring has opened. It has ${V.nLig} atoms, not counting hydrogens.`,
    `Penicillin has a strained four-membered ring that makes it reactive, and it resembles the end of the bacterial cell-wall building block (D-alanyl-D-alanine) that the enzyme normally handles. In this structure the ring has opened and the molecule is bonded to the enzyme.`,
    `${V.ligBuried}% of its surface is covered by the protein. It makes ${V.hbN} N···O contacts close enough for hydrogen bonds, one arginine–carboxylate charge pair at ${V.arg} Å, and ${V.hydPairs} carbon–carbon contacts with Phe120, Tyr159 and Trp233.`,
    `Penicillin G (benzylpenicillin) is a thiazolidine ring fused to a β-lactam, with a phenylacetyl side chain. After opening and acylation it is a penicilloyl group. The deposited entry is titled "Penicilloyl acyl enzyme complex of the Streptomyces R61 DD-peptidase with penicillin G".`,
    `Atom names and bonds come from the deposited file; bond orders are not drawn and the protonation state of the ligand is not specified. This is the covalent intermediate, so it tells us how the opened drug sits, not how tightly the free drug binds.`,
  ],
  hbond: () => [
    `Little dotted lines show where the medicine and the enzyme hold on to each other.`,
    `A hydrogen bond is a weak attraction between a nitrogen or oxygen atom and a hydrogen attached to another one. The dotted lines mark ${V.hbN} places where the enzyme and the medicine are close enough for one.`,
    `Hydrogen bonds are each weak, but there are many, and they point in particular directions, which is what gives binding its precision. Each line joins an N or O atom of the enzyme to an N or O atom of the medicine that is 2.3 to 3.5 Å away.`,
    `The three shortest: ${V.h1}; ${V.h2}; ${V.h3}. Hydrogen bonds between N and O atoms in proteins usually measure 2.6 to 3.2 Å.`,
    `A hydrogen bond has electrostatic and orbital contributions and typical strengths of a few to some tens of kJ/mol. In water, a new hydrogen bond has to replace bonds to water, so the net gain in binding energy is often modest, and the precision of fit matters more than the count.`,
    `This test uses distance only. It cannot tell donor from acceptor, counts pairs that cannot bond (two acceptors) and misses bonds a little farther apart. Hydrogen positions, angles and protonation states are not in the model.`,
  ],
  ionic: () => [
    `A plus and a minus pull toward each other, like two magnets.`,
    `Opposite charges attract. The enzyme's arginine 285 carries a positive charge and the medicine has a negatively charged carboxylate group. They sit right next to each other.`,
    `A pair of opposite charges like this is called a salt bridge. At neutral pH arginine is positive, and the carboxylate (COO⁻) of the medicine is negative. The attraction helps anchor the medicine in the pocket.`,
    `Arg285's NH2 nitrogen is ${V.arg} Å from the carboxylate oxygen O12, and its NE nitrogen is ${V.arg2} Å away. Oppositely charged groups within about 4 Å are usually counted as a salt bridge.`,
    `Coulomb attraction is strong in a vacuum but weakened in water (dielectric constant near 80), so a salt bridge at the surface often adds less than one expects. In a pocket where water is excluded it can contribute more.`,
    `The charges are assigned from chemistry (arginine positive, carboxylate negative); protonation is not seen in the model. Closeness in a crystal does not by itself measure how much the pair contributes to binding.`,
  ],
  hydrophobic_contact: () => [
    `The oily parts of the medicine sit against oily parts of the enzyme.`,
    `The medicine has an oily ring. It sits against the oily side chains of phenylalanine 120, tyrosine 159 and tryptophan 233.`,
    `Oily surfaces like to be next to each other and away from water. Packing the medicine's ring against the enzyme's oily side chains pushes water out of the pocket, and that helps binding.`,
    `${V.hydPairs} carbon–carbon pairs are within 4.0 Å between the medicine and nonpolar side chains: Phe120 ${V.f120}, Tyr159 ${V.y159} and Trp233 ${V.w233}.`,
    `The hydrophobic effect: hiding nonpolar surface from water is favourable, by roughly 25 cal/mol for every Å² of surface buried (Chothia, 1974). That is why large oily groups are common in drug pockets.`,
    `Counting carbon pairs under 4.0 Å is a crude stand-in for buried oily area. It leaves out dispersion forces and the rearrangement of water. Tyrosine counts as aromatic here, although it is partly polar.`,
  ],
  interface: () => [
    `The two chains touch along a big patch, like two puzzle pieces.`,
    `Where two chains meet is called the interface. HIV protease's two chains press together over a large area: ${V.ifaceTotal} Å² of surface is hidden when they join.`,
    `The interface is held by many contacts. The two ends of each chain weave into a shared four-stranded sheet, and side chains pack against each other. Without its partner, a large part of each chain's surface would be exposed to water.`,
    `${V.ifaceTotal} Å² is buried in total (${V.perChain} Å² per chain, ${V.fracPct}% of one chain's surface). ${V.pairs} heavy-atom pairs are within 4.0 Å; ${V.ifaceA} residues of chain A and ${V.ifaceB} of chain B touch the other chain.`,
    `Buried area is a standard measure of the size of an interface. Here it is the surface of chain A alone plus chain B alone, minus the surface of the dimer, computed by the Shrake–Rupley method with a 1.4 Å probe.`,
    `The area depends on the probe and radii (heavy atoms only here). It agrees with an independent calculation in Biopython (${V.ifaceTotal} against 3,626 Å²). Different definitions of "interface residue" give different lists: a loss of at least 1 Å² of accessible area marks ${V.dropA} residues per chain, a 4.0 Å contact marks ${V.ifaceA} and ${V.ifaceB}.`,
  ],
  catalytic_pair: () => [
    `Two special amino acids, one from each chain, sit side by side in the middle.`,
    `In the middle of the dimer sit two aspartic acids, number 25 of each chain, very close together. Together they make the enzyme's cutting tool.`,
    `HIV protease cuts other proteins. Each chain brings one aspartate (Asp25) to the shared active site, so the enzyme works only when the two chains are together.`,
    `The oxygens of the two carboxylates (Asp25 in chain A and Asp125, which is Asp25 of chain B, because chain B is numbered 101 to 199 in this file) come as close as ${V.asp} Å.`,
    `In the usual description of aspartic proteases, one aspartate is ionized and the other protonated, and together they activate a water molecule that attacks the peptide bond of the substrate.`,
    `Which aspartate is protonated, and where the water sits, cannot be read from a heavy-atom model. This copy of the file has no bound inhibitor or substrate, so the active site is shown empty.`,
  ],
  kd: () => [
    `Sometimes a molecule sticks to a protein, and sometimes it lets go. How sticky is it?`,
    `Kd is a number that says how sticky a protein is for a partner. A small Kd means very sticky: the partner binds even when there is only a little of it around.`,
    `When the amount of free partner equals Kd, half of the protein's binding sites are filled. Add more partner and more sites fill up, getting close to full but never quite reaching it.`,
    `Fraction bound θ = [L] / (Kd + [L]). At [L] = Kd, 50% of sites are bound; at 9 × Kd, 90%; at 99 × Kd, 99%. Each tenfold tighter Kd means a binding free energy ${V.tenfold} kcal/mol (${V.tenfoldKJ} kJ/mol) more negative at 25 °C.`,
    `The standard binding free energy is ΔG° = RT ln(Kd / 1 M). For Kd = 1 µM that is ${V.dg1uM} kcal/mol (${V.dg1uMkJ} kJ/mol). The model assumes one class of independent sites at equilibrium, with the free ligand concentration known. Real systems can show several sites or cooperativity.`,
    `Kd depends on temperature, pH and salt, and a measured value needs a method (for example calorimetry or surface plasmon resonance) and an uncertainty. The sliders are a generic model, not a measurement for the enzyme or ligand in the scene, and a structure alone cannot give a Kd.`,
  ],
};

/* One chosen residue: the six depths are built from the facts about it. */
function residueText(sel) {
  const t = AMINO[sel.aa], c = CLS[t.cls];
  const where = sel.ss ? { helix: 'a helix', sheet: 'a strand of a sheet', loop: 'a loop' }[sel.ss] : 'the chain';
  const rsa = sel.rsa == null ? null : Math.round(100 * sel.rsa);
  const hasAngles = Number.isFinite(sel.phi) && Number.isFinite(sel.psi);
  return [
    `This bead of the chain is ${t.name}. It has a place in the line of amino acids.`,
    `Amino acid number ${sel.n} in the chain is ${t.name} (${t.three}). It sits in ${where}${rsa == null ? '' : rsa < 20 ? ', tucked inside the protein' : rsa > 50 ? ', out on the surface' : ''}.`,
    `${t.name} is ${c.a}: it ${c.does}. It is amino acid number ${sel.n}, in ${where}.${rsa == null ? '' : ` About ${rsa}% of its surface can be reached by water, so it is ${rsa < 20 ? 'mostly buried' : rsa > 50 ? 'mostly exposed' : 'partly buried'}.`}`,
    `Residue ${sel.n}: ${t.name} (${t.three}, ${t.code}), ${sel.ss ? `in ${where}, ` : ''}${rsa == null ? '' : `relative accessibility ${rsa}% (${rsa < derived.constants.buriedRsa * 100 ? 'buried' : 'exposed'} by the ${f(100 * derived.constants.buriedRsa)}% rule), `}${hasAngles ? `φ = ${f(sel.phi, 1)}°, ψ = ${f(sel.psi, 1)}°, ` : ''}hydropathy ${t.hydropathy > 0 ? '+' : ''}${t.hydropathy}.`,
    `${t.name} has the class "${t.cls}" in Nelson and Cox. ${hasAngles ? `Its backbone angles (φ ${f(sel.phi, 0)}°, ψ ${f(sel.psi, 0)}°) ${sel.phi > -110 && sel.phi < -25 && sel.psi > -90 && sel.psi < 0 ? 'lie in the alpha-helix region' : sel.phi < -45 && (sel.psi > 90 || sel.psi < -170) ? 'lie in the extended, beta-strand region' : 'lie outside the two big regions, as is common in loops and turns'} of the Ramachandran plot. ` : ''}Accessibility is the Shrake–Rupley area divided by the maximum for this amino acid (Tien et al., 2013).`,
    `One residue, one structure: φ, ψ and accessibility are computed from the deposited heavy atoms, and the 20% "buried" line is a convention. Side-chain conformations that the crystal did not fix may be uncertain, and the same residue can look different in another state of the protein.`,
  ];
}

// ---------------------------------------------------------------------------------------------------------------------------------
const isSel = (sel) => sel && typeof sel === 'object' && KINDS.includes(sel.kind);
/** The six explanations of a selection, or [] if the kind is unknown. */
export function allDepths(sel) {
  if (!isSel(sel)) return [];
  return sel.kind === 'residue' ? residueText(sel) : T[sel.kind](sel);
}
export function explain(sel, depth = 1) {
  const d = Math.max(0, Math.min(5, depth | 0));
  const texts = allDepths(sel);
  return texts.length ? texts[d] : '';
}
const clsName = { aliphatic: 'nonpolar', aromatic: 'aromatic', polar: 'polar', positive: 'positively charged', negative: 'negatively charged' };
export function title(sel) {
  if (!isSel(sel)) return '';
  const t = aa(sel);
  switch (sel.kind) {
    case 'amino': return `${t.name} (${t.three})`;
    case 'amino_group': return 'Amino group';
    case 'alpha_carbon': return 'Alpha carbon (Cα)';
    case 'carboxyl': return 'Carboxyl group';
    case 'side_chain': return `Side chain · ${t.name} (${clsName[t.cls]})`;
    case 'peptide_bond': return 'Peptide bond and plane';
    case 'primary': return 'Primary structure · the sequence';
    case 'helix': return 'Alpha helix';
    case 'sheet': return 'Beta sheet';
    case 'loop': return 'Loops and turns';
    case 'ramachandran': return 'The Ramachandran plot';
    case 'tertiary': return 'Tertiary structure · the fold';
    case 'quaternary': return 'Quaternary structure · two chains';
    case 'core': return 'The oily core';
    case 'folding': return 'How a chain folds';
    case 'active_site': return 'Active site';
    case 'acyl_link': return 'Covalent bond to serine 62';
    case 'oxyanion': return 'Oxyanion hole';
    case 'ligand': return 'Bound penicillin G';
    case 'hbond': return 'Hydrogen bonds';
    case 'ionic': return 'Charge pair (salt bridge)';
    case 'hydrophobic_contact': return 'Oily contacts';
    case 'interface': return 'The dimer interface';
    case 'catalytic_pair': return 'Catalytic aspartates';
    case 'kd': return 'Dissociation constant (Kd)';
    case 'residue': return `${AMINO[sel.aa].name} ${sel.n}`;
    default: return '';
  }
}
/** A compact string for a selection, for the address bar or for tests. */
export const key = (sel) => (isSel(sel) ? [sel.kind, sel.aa ?? '', sel.n ?? '', sel.chain ?? ''].join(':') : '');

/* ----- guided tour: ten stops across the five chapters ----- */
export const TOUR = [
  { chapter: 'amino', view: { aa: 'W' }, sel: { kind: 'amino', aa: 'W' }, heading: 'An amino acid' },
  { chapter: 'amino', view: { aa: 'W' }, sel: { kind: 'side_chain', aa: 'W' }, heading: 'What makes each one different' },
  { chapter: 'amino', view: { join: true }, sel: { kind: 'peptide_bond' }, heading: 'Joining two' },
  { chapter: 'layers', view: { layer: 'secondary' }, sel: { kind: 'helix' }, heading: 'A spiral: the alpha helix' },
  { chapter: 'layers', view: { layer: 'secondary' }, sel: { kind: 'sheet' }, heading: 'A fan: the beta sheet' },
  { chapter: 'fold', view: { mode: 'burial' }, sel: { kind: 'core' }, heading: 'Folding hides the oily parts' },
  { chapter: 'enzyme', view: { site: true }, sel: { kind: 'active_site' }, heading: 'The pocket' },
  { chapter: 'enzyme', view: { site: true }, sel: { kind: 'acyl_link' }, heading: 'A covalent catch' },
  { chapter: 'binding', view: { bind: 'drug' }, sel: { kind: 'hbond' }, heading: 'Weak contacts that hold on' },
  { chapter: 'binding', view: { bind: 'dimer' }, sel: { kind: 'interface' }, heading: 'Two chains, one enzyme' },
];

/* ----- knowledge check ----- */
export const QUIZ = [
  { q: 'Which part is the same in all twenty standard amino acids?',
    options: ['The side chain', 'The backbone atoms: amino group, alpha carbon and carboxyl group', 'The number of atoms', 'The colour'], answer: 1,
    why: 'Every amino acid shares the same backbone core. Only the side chain differs, and that is what makes the twenty kinds different.' },
  { q: `In the real enzyme, how long is a peptide bond (C–N), compared with a normal C–N single bond of about 1.46 Å?`,
    options: ['About 2.5 Å: longer', `About ${V.cn} Å: shorter, because it is partly a double bond`, 'About 1.46 Å: the same', 'About 0.5 Å: much shorter'], answer: 1,
    why: `The ${V.nPeptide} peptide bonds measured here average ${V.cn} Å. The partial double-bond character keeps the bond short, stiff and flat.` },
  { q: 'Which level of protein structure is the order of the amino acids along the chain?',
    options: ['Quaternary structure', 'Tertiary structure', 'Secondary structure', 'Primary structure'], answer: 3,
    why: 'Primary structure is the sequence. Secondary structure is local shape (helices and sheets), tertiary is the fold of one chain, and quaternary is how chains join.' },
  { q: 'The HIV protease in this lesson is made of two identical chains. Which level of structure is that?',
    options: ['Quaternary structure', 'Primary structure', 'Tertiary structure', 'A disulfide bridge'], answer: 0,
    why: 'Two or more folded chains joined together make quaternary structure. Here the two chains also share one active site.' },
  { q: 'In the real enzyme, which kind of amino acid is buried inside most often?',
    options: ['Charged', 'Polar, uncharged', 'Nonpolar', 'All are equally buried'], answer: 2,
    why: `${V.buriedNP}% of the nonpolar residues are buried, against ${V.buriedPolar}% of the polar and ${V.buriedCharged}% of the charged ones. Oily side chains avoid water, so they end up in the core.` },
  { q: 'Which atom of the enzyme forms the covalent bond with the opened penicillin?',
    options: ['The backbone nitrogen of glycine 61', 'The hydroxyl oxygen of serine 62', 'The side chain of arginine 285', 'The ring of tryptophan 233'], answer: 1,
    why: `Ser62's hydroxyl oxygen (OG) is ${V.link} Å from the carbon C7 of the opened penicillin, a covalent bond. The other groups hold the medicine by weaker contacts.` },
  { q: 'A protein has Kd = 5 µM. When free ligand is also 5 µM, what fraction of its binding sites is occupied?',
    options: ['25%', '75%', '100%', '50%'], answer: 3,
    why: 'θ = [L] / (Kd + [L]) = 5 / (5 + 5) = 0.5. When free ligand equals Kd, half the sites are filled.' },
  { q: 'What does Levinthal\'s paradox point out?',
    options: ['Proteins never fold', 'Checking every possible shape at random would take far longer than a protein takes to fold', 'Amino acids cannot join', 'Water is needed to read DNA'], answer: 1,
    why: `With 3 shapes per residue, a ${V.nRes}-residue chain has about ${V.levN} conformations. Real proteins fold in microseconds to minutes, so folding must be guided, not a random search.` },
];
export function grade(answers) { let right = 0; QUIZ.forEach((item, i) => { if (answers[i] === item.answer) right++; }); return right; }

/* ----- sources ----- */
export const SOURCES = [
  { label: `RCSB Protein Data Bank entry 1PWC (${enzyme.name}, ${enzyme.resolution} Å)`, url: 'https://www.rcsb.org/structure/1PWC' },
  { label: 'Deposited paper for 1PWC: J. Mol. Biol. 345, 521 (2005), DOI 10.1016/j.jmb.2004.10.076', url: 'https://doi.org/10.1016/j.jmb.2004.10.076' },
  { label: 'RCSB PDB entry 1QBS (HIV-1 protease)', url: 'https://www.rcsb.org/structure/1QBS' },
  { label: 'RCSB PDB entries 1CRN and 1EJG (crambin)', url: 'https://www.rcsb.org/structure/1EJG' },
  { label: 'Kyte & Doolittle (1982), a simple method for displaying the hydropathic character of a protein', url: 'https://doi.org/10.1016/0022-2836(82)90515-0' },
  { label: 'Shrake & Rupley (1973), environment and exposure to solvent of protein atoms', url: 'https://doi.org/10.1016/0022-2836(73)90011-9' },
  { label: 'Tien et al. (2013), maximum allowed solvent accessibilities of residues in proteins', url: 'https://doi.org/10.1371/journal.pone.0080635' },
  { label: 'Anfinsen (1973), principles that govern the folding of protein chains', url: 'https://doi.org/10.1126/science.181.4096.223' },
  { label: 'Ramachandran, Ramakrishnan & Sasisekharan (1963), stereochemistry of polypeptide chain configurations', url: 'https://doi.org/10.1016/S0022-2836(63)80023-6' },
  { label: 'Pauling, Corey & Branson (1951), the structure of proteins: two hydrogen-bonded helical configurations', url: 'https://doi.org/10.1073/pnas.37.4.205' },
  { label: 'OpenStax, Biology 2e, 3.4 Proteins', url: 'https://openstax.org/books/biology-2e/pages/3-4-proteins' },
];
export const SOURCE_NOTES = 'Also used, without a link: Nelson & Cox, Lehninger Principles of Biochemistry (amino-acid classes and pKa values); Engh & Huber (1991) for ideal bond lengths; Levinthal (1969), "How to fold graciously"; Dill & Chan (1997), Nature Structural Biology 4, 10; Chothia (1974), Nature 248, 338; Tipper & Strominger (1965), PNAS 54, 1133; Pauling (1946), Chemical & Engineering News 24, 1375.';
