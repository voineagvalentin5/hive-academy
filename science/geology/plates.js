// Plate tectonics mode. The boundary lines are mapped data, shared with the Earth Atlas: Bird, P. (2003), PB2002,
// GeoJSON by Hugo Ahlenius, Nordpil (/science/earth/data/plates.json, ODC-BY 1.0, credited on the page).
// The seven boundary classes in that data are grouped into the three kinds this lesson teaches.
export const BOUNDARY_TYPE = { OSR: 'divergent', CRB: 'divergent', SUB: 'convergent', OCB: 'convergent', CCB: 'convergent', OTF: 'transform', CTF: 'transform' };

export const PLATE_LABELS = [
  ['Pacific', 8, -150], ['North American', 47, -100],
  ['South American', -22, -47], ['Eurasian', 48, 75],
  ['African', 4, 15], ['Antarctic', -70, 35],
  ['Australian', -28, 128], ['Indian', 8, 78],
  ['Nazca', -22, -94], ['Arabian', 24, 46],
  ['Philippine Sea', 19, 134],
];

export const BOUNDARY_COLORS = { divergent: 0x64d9df, convergent: 0xffa06b, transform: 0xd4a5ff };
export const EXAMPLE_VIEWS = {
  divergent: { theta: 30 * Math.PI / 180, phi: 1.3 },
  convergent: { theta: 77 * Math.PI / 180, phi: 1.85 },
  transform: { theta: 120 * Math.PI / 180, phi: 0.98 },
};
