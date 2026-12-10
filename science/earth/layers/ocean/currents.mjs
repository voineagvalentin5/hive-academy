// Ocean current paths and lesson text, moved into an importable module (the LAYER_CONTRACT §6 "CURRENTS export").
// Copied from the Ocean Dynamics Atlas, branch ocean-dynamics-atlas @ 7e46bd2 (PR #38): the CURRENTS table and
// WIDTHS from science/oceans/app.js, names and descriptions from the lessons in science/oceans/index.html.
// Waypoints are hand-drawn approximations in flow order ([lat, lon]); longitudes may run past ±180 so a path stays
// continuous. Widths are visual weights, not measured widths.
export const CURRENTS = [
  { id: 'gulf', view: [32, -62, 3.9], parts: [{ kind: 'warm', pts: [[23, -84], [26, -80], [31, -79], [36, -75], [40, -69], [43, -60], [46, -48]] }] },
  { id: 'drift', view: [52, -20, 3.9], parts: [{ kind: 'warm', pts: [[46, -48], [49, -37], [53, -26], [57, -16], [62, -7], [68, 2]] }] },
  { id: 'labrador', view: [52, -52, 3.9], parts: [{ kind: 'cold', pts: [[64, -62], [58, -58], [52, -54], [46, -51], [42, -53]] }] },
  { id: 'canary', view: [28, -20, 3.9], parts: [{ kind: 'cold', pts: [[44, -13], [38, -13], [31, -16], [24, -18], [17, -22]] }] },
  { id: 'brazil', view: [-22, -38, 3.9], parts: [{ kind: 'warm', pts: [[-7, -34], [-14, -37], [-22, -41], [-30, -48], [-37, -54]] }] },
  { id: 'benguela', view: [-24, 4, 3.9], parts: [{ kind: 'cold', pts: [[-36, 17], [-30, 14], [-23, 11], [-15, 7], [-9, 2]] }] },
  { id: 'agulhas', view: [-26, 36, 3.9], parts: [{ kind: 'warm', pts: [[-15, 41], [-22, 37], [-29, 32], [-34, 26], [-38, 20]] }] },
  { id: 'acc', view: [-50, 30, 4.6], parts: [{ kind: 'cold', closed: true, pts: [[-56, 0], [-59, 30], [-57, 60], [-60, 90], [-57, 120], [-61, 150], [-59, 180], [-61, -150], [-58, -120], [-57, -90], [-59, -60], [-56, -30]] }] },
  { id: 'humboldt', view: [-24, -88, 3.9], parts: [{ kind: 'cold', pts: [[-44, -76], [-36, -74], [-28, -72], [-18, -73], [-9, -80], [-3, -84]] }] },
  { id: 'equatorial', view: [12, 170, 4.6], parts: [{ kind: 'warm', pts: [[10, -110], [11, -135], [11, -160], [11, -185], [11, -210], [12, -230], [13, -238]] }] },
  { id: 'kuroshio', view: [28, 135, 3.9], parts: [{ kind: 'warm', pts: [[14, 125], [20, 124], [26, 128], [31, 133], [35, 139], [37, 145], [38, 152]] }] },
  { id: 'california', view: [36, -128, 3.9], parts: [{ kind: 'cold', pts: [[50, -130], [44, -128], [38, -125], [32, -120], [26, -114]] }] },
  { id: 'eac', view: [-30, 160, 3.9], parts: [{ kind: 'warm', pts: [[-16, 150], [-22, 154], [-28, 154], [-34, 152], [-40, 150]] }] },
  {"id":"atlantic-nec","view":[15,-38,4.4],"parts":[{"kind":"warm","pts":[[15,-22],[15,-32],[14,-43],[14,-53],[15,-61]]}]},
  {"id":"atlantic-sec","view":[-8,-18,4.5],"parts":[{"kind":"warm","pts":[[-10,4],[-9,-6],[-8,-17],[-8,-28],[-8,-34]]}]},
  {"id":"south-atlantic","view":[-39,-20,4.5],"parts":[{"kind":"cold","pts":[[-40,-52],[-41,-40],[-40,-25],[-39,-10],[-38,5],[-36,15]]}]},
  {"id":"north-pacific","view":[40,-170,4.7],"parts":[{"kind":"warm","pts":[[38,152],[39,167],[40,180],[42,195],[44,210],[46,225]]}]},
  {"id":"pacific-sec","view":[-9,-150,5],"parts":[{"kind":"warm","pts":[[-7,-86],[-8,-110],[-9,-137],[-10,-160],[-10,-185],[-12,-201],[-14,-205]]}]},
  {"id":"south-pacific","view":[-43,-150,5],"parts":[{"kind":"cold","pts":[[-44,177],[-44,195],[-43,215],[-42,240],[-41,260],[-42,280]]}]},
  {"id":"indian-sec","view":[-14,75,4.6],"parts":[{"kind":"warm","pts":[[-13,113],[-14,99],[-15,82],[-15,65],[-16,52]]}]},
  {"id":"south-indian","view":[-40,70,4.8],"parts":[{"kind":"cold","pts":[[-40,28],[-41,42],[-40,60],[-40,78],[-39,95],[-38,111]]}]},
  {"id":"west-australian","view":[-26,106,4.2],"parts":[{"kind":"cold","pts":[[-36,112],[-30,108],[-24,106],[-18,105],[-15,101]]}]},
  { id: 'conveyor', hidden: true, view: [8, -10, 5.2], parts: [
    { kind: 'deep', pts: [[62, -36], [48, -38], [30, -40], [8, -34], [-18, -24], [-40, -8], [-56, 12]] },
    { kind: 'deep', pts: [[-56, 12], [-60, 70], [-58, 120], [-58, 170], [-50, -170], [-30, -150], [-5, -140], [30, -150]] },
    { kind: 'warm', pts: [[30, -150], [15, -190], [-3, -232], [-12, -262], [-25, -290], [-35, -320], [-37, -345], [-30, -368], [-10, -378], [8, -390], [22, -405], [38, -412], [55, -396]] },
  ] },
];
export const WIDTHS = {gulf:.048,drift:.055,labrador:.037,canary:.048,brazil:.035,benguela:.047,agulhas:.044,acc:.073,humboldt:.052,equatorial:.065,kuroshio:.044,california:.048,eac:.040,conveyor:.042};
export const INFO = {
 "gulf": {
  "name": "Gulf Stream",
  "kind": "warm",
  "where": "Starts in the Gulf of Mexico and the Florida Straits, then flows north along the east coast of the United States and turns east across the North Atlantic.",
  "fact": "One of the strongest currents in the world ocean. It carries far more water than any river."
 },
 "drift": {
  "name": "North Atlantic Drift",
  "kind": "warm",
  "where": "The northeast end of the Gulf Stream system. It carries warm water toward northwestern Europe.",
  "fact": "It helps keep winters in parts of northwestern Europe milder than other places at the same latitude."
 },
 "labrador": {
  "name": "Labrador Current",
  "kind": "cold",
  "where": "Flows south from the Arctic along the coast of Labrador and Newfoundland, where it meets the Gulf Stream.",
  "fact": "It carries icebergs south into the busy shipping lanes of the North Atlantic."
 },
 "canary": {
  "name": "Canary Current",
  "kind": "cold",
  "where": "Flows south along the northwest coast of Africa, past Portugal, Morocco and the Canary Islands.",
  "fact": "Winds along this coast pull cold, nutrient-rich water up from below. This is called upwelling, and it feeds rich fishing waters."
 },
 "brazil": {
  "name": "Brazil Current",
  "kind": "warm",
  "where": "Flows south along the coast of Brazil, part of the South Atlantic gyre.",
  "fact": "It is the South Atlantic’s counterpart to the Gulf Stream, but it is much smaller."
 },
 "benguela": {
  "name": "Benguela Current",
  "kind": "cold",
  "where": "Flows north along the southwest coast of Africa, past Namibia, and then bends west.",
  "fact": "Like the Canary Current, it brings up cold, nutrient-rich water along the coast and supports fisheries. It also helps keep the Namib coast dry."
 },
 "agulhas": {
  "name": "Agulhas Current",
  "kind": "warm",
  "where": "Flows south along the southeast coast of Africa and turns back toward the Indian Ocean near the southern tip of the continent.",
  "fact": "It is one of the fastest and strongest currents in the world ocean. Some of its warm water leaks into the Atlantic as large swirls called rings."
 },
 "acc": {
  "name": "Antarctic Circumpolar Current",
  "kind": "cold",
  "where": "Flows eastward all the way around Antarctica. It links the Atlantic, Pacific and Indian oceans.",
  "fact": "It is the only current that circles the whole globe, and it carries more water than any other current. Nothing but open ocean stands in its way."
 },
 "humboldt": {
  "name": "Humboldt (Peru) Current",
  "kind": "cold",
  "where": "Flows north along the west coast of South America, from southern Chile toward Peru and Ecuador.",
  "fact": "Its upwelling makes one of the richest fishing areas in the world. In El Niño years the cold water weakens and warm water moves in."
 },
 "equatorial": {
  "name": "North Equatorial Current (Pacific)",
  "kind": "warm",
  "where": "Flows west across the tropical Pacific, around 10°N, pushed by the trade winds.",
  "fact": "It feeds the Kuroshio. Water flows west along the equator, and then it turns away from the equator when it reaches Asia."
 },
 "kuroshio": {
  "name": "Kuroshio Current",
  "kind": "warm",
  "where": "Flows north past the Philippines and Taiwan, then northeast along the coast of Japan. Its name means “black current.”",
  "fact": "It is the Pacific’s counterpart to the Gulf Stream, and it brings warm water to the seas around Japan."
 },
 "california": {
  "name": "California Current",
  "kind": "cold",
  "where": "Flows south along the west coast of North America, from British Columbia to Baja California.",
  "fact": "It keeps the summer water off California chilly, and it helps make the fog that rolls over the coast."
 },
 "eac": {
  "name": "East Australian Current",
  "kind": "warm",
  "where": "Flows south along the east coast of Australia, past the Great Barrier Reef.",
  "fact": "It carries tropical water, and young reef fish, farther south than they would otherwise go."
 },
 "atlantic-nec": {
  "name": "North Equatorial Current (Atlantic)",
  "kind": "warm",
  "where": "Flows west from the eastern tropical Atlantic toward the Caribbean.",
  "fact": "Connects the eastern subtropical Atlantic to the western boundary current system."
 },
 "atlantic-sec": {
  "name": "South Equatorial Current (Atlantic)",
  "kind": "warm",
  "where": "Flows west across the tropical South Atlantic toward Brazil.",
  "fact": "Part of the supply of water to the Brazil Current and other western Atlantic branches."
 },
 "south-atlantic": {
  "name": "South Atlantic Current",
  "kind": "cold",
  "where": "Flows east across the southern South Atlantic.",
  "fact": "Forms the southern limb of the South Atlantic subtropical gyre; its temperature varies."
 },
 "north-pacific": {
  "name": "North Pacific Current",
  "kind": "warm",
  "where": "Flows east across the midlatitude North Pacific from the Kuroshio extension toward North America.",
  "fact": "Feeds branches including the Alaska and California current systems."
 },
 "pacific-sec": {
  "name": "South Equatorial Current (Pacific)",
  "kind": "warm",
  "where": "Flows west across the tropical Pacific toward the western Pacific.",
  "fact": "Trade winds sustain this broad tropical current."
 },
 "south-pacific": {
  "name": "South Pacific Current",
  "kind": "cold",
  "where": "Flows east across the southern Pacific toward South America.",
  "fact": "Represents the southern return branch of the subtropical South Pacific circulation; temperatures vary."
 },
 "indian-sec": {
  "name": "South Equatorial Current (Indian Ocean)",
  "kind": "warm",
  "where": "Flows west across the tropical southern Indian Ocean toward Madagascar.",
  "fact": "Supplies branches of the western Indian Ocean circulation."
 },
 "south-indian": {
  "name": "South Indian Ocean Current",
  "kind": "cold",
  "where": "Flows east across the southern Indian Ocean.",
  "fact": "Represents the southern limb of the Indian Ocean subtropical gyre, with variable water temperatures."
 },
 "west-australian": {
  "name": "West Australian Current",
  "kind": "cold",
  "where": "Broad northward offshore circulation west of Australia.",
  "fact": "Distinct from the warm Leeuwin Current that flows poleward near the coast."
 },
 "conveyor": {
  "name": "Deep-ocean conveyor belt",
  "kind": "deep",
  "where": "A slow loop that links all the oceans. Cold, salty water sinks in the North Atlantic and flows south deep down. It travels east around Antarctica, rises in the Indian and Pacific oceans, and returns as warm surface water.",
  "fact": "Driven by buoyancy differences, winds and mixing; the conveyor is a simplified picture of a complex three-dimensional circulation. One trip around is thought to take hundreds of years, often given as about 1,000."
 }
};
