// Hive Academy content: subjects, lessons, places, the timeline, words,
// quests and the Codex Hive apps. Plain data, so the Academy can grow
// without touching the HUD. Dates marked "c." are approximate; everything
// else is meant to be checkable.

export const BRAND = {
  org: 'Codex Hive Labs',
  academy: 'Hive Academy',
  hub: 'The Discovery Hub',
};

// The Codex Hive apps, as listed for the classroom boards (apps.json on the
// classroom branch). An empty url means it isn't out yet.
export const APPS = {
  astra: { id: 'astra', name: 'Hive Astra', subtitle: 'Live solar system, signals and missions', url: 'https://astra.codex-hive.com/' },
  ero: { id: 'ero', name: 'ERO', subtitle: 'Earth Resonance Observatory: live space weather', url: 'https://ero.codex-hive.com/' },
  rosetta: { id: 'rosetta', name: 'Rosetta Logos', subtitle: 'Preliminary', url: 'https://academy.codex-hive.com/modules/rosetta-logos/' },
  scribe: { id: 'scribe', name: 'Hive Scribe', subtitle: 'Interlinear Bible, 73-book canon', url: 'https://scribe.codex-hive.com/' },
  babble: { id: 'babble', name: 'Hive-Babble', subtitle: 'Windows app: translates the text on your screen', url: 'https://babble.codex-hive.com/', platform: 'windows' },
};

// The places the HUD can float in (the "World" setting). The Hub is the stars
// and honeycomb floor built into the page; the others are 360-degree views
// of a place, drawn behind the HUD in VR and in the preview (never in passthrough).
export const WORLDS = [
  { id: 'hub', name: 'Discovery Hub', short: 'Hub', card: 'Discovery Hub', blurb: 'The stars and the honeycomb floor.' },
  { id: 'aqua-romana', name: 'Aqua Romana valley', short: 'Aqua Romana', blurb: 'An illustrated Roman aqueduct valley at golden hour: a composite, not a real place.' },
  { id: 'pont-du-gard', name: 'Pont du Gard (France)', short: 'Pont du Gard', lights: ['sunset', 'golden'], blurb: 'The real Roman aqueduct bridge over the Gardon, built from its published dimensions. It has a lesson in History and one in Science.' },
  // The places of the History lessons on the Academy site. Each is a Blender scene built from published figures
  // (blender/<scene>/SOURCES.md says which figures are published and which the model chose); the pictures are the site's own.
  { id: 'giza', name: 'The Giza plateau (Egypt)', short: 'Giza', lights: ['morning', 'sunset'], blurb: 'The three great pyramids and the Sphinx on the Giza plateau, built from their published sizes. It has a lesson in History.' },
  { id: 'solomons-temple', name: 'Solomon’s Temple (Jerusalem)', short: 'Solomon’s Temple', lights: ['morning', 'evening'], blurb: 'The temple the Books of Kings and Chronicles say Solomon built on its hill, with its bronze pillars and bronze Sea: a model, since nothing of it has been found. It has a lesson in History.' },
  // The Tabernacle has four places to stand, one world each: the lookout over the camp, the court near the tent, and the two rooms of the tent.
  { id: 'tabernacle-camp', name: 'The Tabernacle: the camp', short: 'Tabernacle: camp', lights: ['morning', 'evening'], blurb: 'The tent of worship and the camp of Israel round it, seen from a lookout, as the Book of Exodus describes them: a model, since nothing of it has been found. It has a lesson in History.' },
  { id: 'tabernacle-court', name: 'The Tabernacle: the court', short: 'Tabernacle: court', lights: ['morning', 'evening'], blurb: 'In the court of the Tabernacle, a few metres from the door of the tent.' },
  { id: 'tabernacle-holy', name: 'The Tabernacle: the Holy Place', short: 'Holy Place', blurb: 'Inside the tent, in the first room: the table with twelve loaves, the golden lampstand and the altar of incense, and the veil ahead. Where the text is silent the model chose, and the light is a soft stand-in for lamplight.' },
  { id: 'tabernacle-most', name: 'The Tabernacle: the Most Holy Place', short: 'Most Holy Place', blurb: 'Inside the tent, behind the veil: the ark of the covenant with its mercy seat and two golden cherubim. Where the text is silent the model chose, and the light is a soft stand-in for lamplight.' },
  { id: 'machu-picchu', name: 'Machu Picchu (Peru)', short: 'Machu Picchu', lights: ['morning', 'sunset'], blurb: 'The Inca town on its saddle above the Urubamba River. The mountains are real ground from elevation data; the town is a reconstruction from published figures. It has a lesson in History.' },
];
export const worldById = (id) => WORLDS.find((w) => w.id === id) ?? null;

// The light a world is seen in (the "Light" setting). A world with a `lights` list
// has one picture for each, and the first is its default; the others have one light.
export const LIGHTS = [
  { id: 'sunset', name: 'Sunset', blurb: 'The sun a few degrees above the horizon.' },
  { id: 'golden', name: 'Golden hour', blurb: 'The sun twelve degrees up.' },
  { id: 'morning', name: 'Morning', blurb: 'The sun up in the morning.' },
  { id: 'evening', name: 'Evening', blurb: 'The sun low in the evening.' },
];
export const lightById = (id) => LIGHTS.find((l) => l.id === id) ?? null;
// The lights a world can be seen in (none to choose between for a world with one picture).
export const lightsOf = (worldId) => worldById(worldId)?.lights ?? [];
// The light a world is shown in when `wanted` is chosen: that one if the world has it, else the world's first.
export const lightFor = (worldId, wanted) => {
  const lights = lightsOf(worldId);
  return lights.includes(wanted) ? wanted : lights[0] ?? null;
};

// The navigation panel, top to bottom, as the HUD model draws it.
export const NAV = [
  { id: 'hub', label: 'Hub', title: 'The Discovery Hub', subtitle: 'Your progress, the welcome briefing and settings' },
  { id: 'quests', label: 'Quests', title: 'Quests', subtitle: 'Choose what to work on next' },
  { id: 'archives', label: 'Archives', title: 'Archives', subtitle: 'Lessons of the Academy' },
  { id: 'atlas', label: 'Atlas', title: 'Atlas', subtitle: 'The places of discovery' },
  { id: 'astra', label: 'Astra', title: 'Astra', subtitle: 'Hive Astra and tonight’s sky', app: 'astra' },
  { id: 'sense', label: 'Hive Sense', title: 'Hive Sense', subtitle: 'The honeycomb laid over your world' },
  { id: 'rosetta', label: 'Rosetta Logos', title: 'Rosetta Logos', subtitle: 'The Word in many tongues', app: 'rosetta' },
  { id: 'forge', label: 'Hive Forge', title: 'Hive Forge', subtitle: 'Build as the bees build' },
  { id: 'ero', label: 'ERO', title: 'ERO', subtitle: 'Earth Resonance Observatory', app: 'ero' },
  { id: 'chronos', label: 'Hive Chronos', title: 'Hive Chronos', subtitle: 'The timeline of discovery' },
];

export const PLACES = {
  uruk: { name: 'Uruk', region: 'Mesopotamia, Iraq', lat: 31.32, lon: 45.64 },
  babylon: { name: 'Babylon', region: 'Mesopotamia, Iraq', lat: 32.54, lon: 44.42 },
  giza: { name: 'Giza', region: 'Egypt', lat: 29.98, lon: 31.13 },
  mainz: { name: 'Mainz', region: 'Germany', lat: 49.99, lon: 8.27 },
  jerusalem: { name: 'Jerusalem', region: 'Holy Land', lat: 31.78, lon: 35.23 },
  trent: { name: 'Trent', region: 'Italy', lat: 46.07, lon: 11.12 },
  bethlehem: { name: 'Bethlehem', region: 'Holy Land', lat: 31.70, lon: 35.21 },
  qumran: { name: 'Qumran', region: 'Dead Sea', lat: 31.74, lon: 35.46 },
  alexandria: { name: 'Alexandria', region: 'Egypt', lat: 31.20, lon: 29.92 },
  syracuse: { name: 'Syracuse', region: 'Sicily', lat: 37.08, lon: 15.29 },
  bhinmal: { name: 'Bhinmal', region: 'Rajasthan, India', lat: 25.00, lon: 72.27 },
  pisa: { name: 'Pisa', region: 'Italy', lat: 43.72, lon: 10.40 },
  padua: { name: 'Padua', region: 'Italy', lat: 45.41, lon: 11.88 },
  cambridge: { name: 'Cambridge', region: 'England', lat: 52.21, lon: 0.12 },
  london: { name: 'London', region: 'England', lat: 51.51, lon: -0.13 },
  byblos: { name: 'Byblos', region: 'Lebanon', lat: 34.12, lon: 35.65 },
  rashid: { name: 'Rashid (Rosetta)', region: 'Nile Delta, Egypt', lat: 31.40, lon: 30.42 },
  paris: { name: 'Paris', region: 'France', lat: 48.86, lon: 2.35 },
  brno: { name: 'Brno', region: 'Moravia, Czechia', lat: 49.19, lon: 16.61 },
  frombork: { name: 'Frombork', region: 'Poland', lat: 54.36, lon: 19.68 },
  leuven: { name: 'Leuven', region: 'Belgium', lat: 50.88, lon: 4.70 },
  canaveral: { name: 'Cape Canaveral', region: 'Florida, USA', lat: 28.61, lon: -80.60 },
  pontdugard: { name: 'Pont du Gard', region: 'Gard, France', lat: 43.95, lon: 4.54 },
  machupicchu: { name: 'Machu Picchu', region: 'Cusco Region, Peru', lat: -13.16, lon: -72.55 },
};

// The first six in the order of the design's subject bar, left to right;
// Astronomy lives with Hive Astra (its lessons open from there).
export const SUBJECTS = [
  { id: 'history', name: 'History', home: 'uruk', blurb: 'How people have lived, built and remembered, from the first writing to the printing press.' },
  { id: 'scripture', name: 'Scripture', home: 'jerusalem', blurb: 'The books of the Bible, how they were gathered, copied and carried into every language.' },
  { id: 'science', name: 'Science', home: 'padua', blurb: 'Asking nature careful questions: water that runs downhill, the telescope, radioactivity and the shape of DNA.' },
  { id: 'mathematics', name: 'Mathematics', home: 'alexandria', blurb: 'Number, shape and proof: Euclid, π, and the digits we count with.' },
  { id: 'languages', name: 'Languages', home: 'rashid', blurb: 'Scripts and words: the Rosetta Stone, the alphabet, and words that travel.' },
  { id: 'creation', name: 'Creation & Life', home: 'brno', blurb: 'The living world: the cell, the patterns of inheritance, and the honeybee’s comb.' },
  { id: 'astronomy', name: 'Astronomy', home: 'frombork', blurb: 'The heavens: the Sun at the centre, an expanding universe, and footsteps on the Moon.' },
];

export const subjectById = (id) => SUBJECTS.find((s) => s.id === id) ?? null;

// The Pont du Gard lessons (History and Science) are sourced in
// blender/pont_du_gard/SOURCES.md, which says where the sources disagree.
//
// Three or four lessons per subject, in the order of their dates, each with one
// knowledge check. `answer` is the index of the correct option. A lesson with a
// `world` has a button that chooses that world (see WORLDS) to stand in the place.
// Where a subject's pages begin on the Academy site (academy.codex-hive.com), for the "in VR" buttons. A lesson's own page is its `page`.
export const SUBJECT_PAGES = {
  history: '/history/',
  science: '/science/',
  mathematics: '/math/',
  languages: '/languages/',
  creation: '/science/biology/',
};

export const LESSONS = [
  // History
  {
    id: 'history-writing', desk: 'cuneiform', page: '/languages/cuneiform/', subject: 'history', place: 'uruk', title: 'Writing begins in Sumer',
    text: 'Around 3200 BC, in the city of Uruk in Mesopotamia, scribes began pressing wedge-shaped marks into tablets of wet clay. We call the script cuneiform, from the Latin cuneus, "wedge". It began as a way to keep accounts of grain and livestock and grew into a script for laws, letters and literature, including the Epic of Gilgamesh.',
    check: { q: 'What did cuneiform scribes write on?', options: ['Clay tablets', 'Papyrus', 'Parchment'], answer: 0 },
  },
  {
    id: 'history-uruk', page: '/history/uruk/', walk: 'uruk', subject: 'history', place: 'uruk', title: 'Uruk, an early city',
    text: 'Around 3200 BC, Uruk was one of the largest settlements in the world. It stood on the plain of southern Iraq, where boats could move heavy goods and channels could carry river water to the fields. Many of its buildings were mudbrick, and the White Temple stood above the roofs on a high mudbrick platform. Its ruins are at Warka. In the VR walk the district is a reconstruction: real places brought close together.',
    check: { q: 'What did the White Temple stand on?', options: ['A mudbrick platform', 'A granite hill', 'A ring of arches'], answer: 0 },
  },
  {
    id: 'history-pyramid', page: '/history/great-pyramids/', walk: 'great-pyramids', subject: 'history', place: 'giza', world: 'giza', title: 'The Great Pyramid',
    text: 'The Great Pyramid at Giza was built for the pharaoh Khufu around 2560 BC. About 146 metres tall when finished, it remained the tallest structure made by human hands for nearly four thousand years. It is the oldest of the Seven Wonders of the Ancient World, and the only one still standing.',
    check: { q: 'For which pharaoh was the Great Pyramid built?', options: ['Ramesses II', 'Khufu', 'Tutankhamun'], answer: 1 },
  },
  {
    // `also` is a second place to stand, with its own button (the Tabernacle: the camp, and inside the tent).
    id: 'history-tabernacle', page: '/history/tabernacle/', walk: 'tabernacle', subject: 'history', place: null, world: 'tabernacle-camp', also: { world: 'tabernacle-holy', label: 'Step inside the tent', short: 'Inside the tent' }, title: 'The Tabernacle',
    text: 'The Book of Exodus says that at Mount Sinai the Israelites built a tent for worship and carried it with them through the wilderness. It stood in a court of linen hangings 100 cubits long and 50 wide: a tent of gold-covered boards, 30 cubits long and 10 wide and high, in two rooms. The Holy Place held a table with twelve loaves, a golden lampstand and an altar of incense; behind the veil stood the ark of the covenant. The text does not say how long a cubit was, and nothing of the Tabernacle has been found.',
    check: { q: 'How many lamps did the golden lampstand carry?', options: ['Three', 'Seven', 'Twelve'], answer: 1 },
  },
  {
    id: 'history-temple', page: '/history/solomons-temple/', walk: 'solomons-temple', subject: 'history', place: 'jerusalem', world: 'solomons-temple', title: 'Solomon’s Temple',
    text: 'The Books of Kings and Chronicles say that King Solomon built the first temple in Jerusalem, on Mount Moriah. Work began in the fourth year of his reign and ended in the eleventh: seven years. The house was of stone with a cedar roof, 60 cubits long, 20 wide and 30 high, with a porch in front where two bronze pillars stood, and a great bronze Sea in its court. The text does not say how long a cubit was, and no remains of this temple have been found.',
    check: { q: 'What were the two bronze pillars at the porch called?', options: ['Jachin and Boaz', 'Bezalel and Oholiab', 'Shem and Japheth'], answer: 0 },
  },
  {
    id: 'history-daniel', page: '/history/daniel/', walk: 'daniel', subject: 'history', place: 'babylon', title: 'Daniel in Babylon',
    text: 'The Book of Daniel is set in Babylon in the sixth century BC. It tells of Daniel and his companions, brought from Judah into the king’s service: a ten-day test of food, a fiery furnace, writing on a palace wall, a night among lions, and a prayer about seventy years. Glazed bricks from Babylon’s great gate survive. Where these scenes took place is not known, so in the VR walk they are arranged round one court.',
    check: { q: 'Who were thrown into the furnace?', options: ['Daniel and the king', 'His companions', 'The king’s stewards'], answer: 1 },
  },
  {
    id: 'history-pontdugard', page: '/history/pont-du-gard/', walk: 'pont-du-gard', subject: 'history', place: 'pontdugard', world: 'pont-du-gard', title: 'The Pont du Gard',
    text: 'Around AD 50 (the date is still debated), Roman engineers carried an aqueduct over the river Gardon on a bridge of three tiers of arches. The water ran about 50 kilometres from springs near Uzès to the city of Nemausus, now Nîmes. The limestone blocks were laid without mortar, and at about 49 metres it is the highest of all Roman aqueduct bridges. The aqueduct was given up in the early 6th century; the bridge went on carrying travellers, and became a UNESCO World Heritage Site in 1985.',
    check: { q: 'What was the Pont du Gard built to carry?', options: ['Water to a city', 'Troops over a river', 'Grain to a port'], answer: 0 },
  },
  {
    id: 'history-machu', page: '/history/machu-picchu/', walk: 'machu-picchu', subject: 'history', place: 'machupicchu', world: 'machu-picchu', title: 'Machu Picchu',
    text: 'High in the Andes of Peru, about 2,430 metres above sea level, the Inca built a town on a saddle between two mountains, above the Urubamba River. Radiocarbon dates suggest it was used from about 1420 until the Spanish conquest, about 1532; it is widely read as a royal estate of the ruler Pachacuti. Its walls are fitted granite, set among hundreds of terraces, with a spring-fed canal and sixteen fountains. In the VR view the mountains are real ground; the town is a reconstruction.',
    check: { q: 'Why did the Inca build terraces on steep slopes?', options: ['To make level ground and manage soil and water', 'To keep llamas from straying', 'To hide the town from the Spanish'], answer: 0 },
  },
  {
    id: 'history-press', subject: 'history', place: 'mainz', title: 'The printing press',
    text: 'Around 1450 in Mainz, Johannes Gutenberg brought together movable metal type, an oil-based ink and a screw press. His Bible, completed around 1455, was the first major book printed in Europe with movable type. Within fifty years, presses were working in more than two hundred European towns.',
    check: { q: 'In which city did Gutenberg print his Bible?', options: ['Rome', 'Paris', 'Mainz'], answer: 2 },
  },
  // Scripture
  {
    id: 'scripture-canon', subject: 'scripture', place: 'trent', title: 'The books of the Bible',
    text: 'The Catholic Bible has 73 books: 46 in the Old Testament and 27 in the New, a list the Council of Trent confirmed in 1546. Seven of the Old Testament books (Tobit, Judith, 1 and 2 Maccabees, Wisdom, Sirach and Baruch) are called deuterocanonical. The New Testament gathers the four Gospels, the Acts of the Apostles, the letters and the Book of Revelation.',
    check: { q: 'How many books are in the New Testament?', options: ['27', '39', '46'], answer: 0 },
  },
  {
    id: 'scripture-septuagint', subject: 'scripture', place: 'alexandria', title: 'The Septuagint',
    text: 'From the 3rd century BC, Jewish scholars in Alexandria translated the Hebrew Scriptures into Greek, the common language of the Mediterranean. The translation is called the Septuagint, from the Latin for "seventy", after the tradition of seventy-two translators. Many quotations of the Old Testament in the New Testament follow it.',
    check: { q: 'Into which language was the Septuagint translated?', options: ['Latin', 'Greek', 'Aramaic'], answer: 1 },
  },
  {
    id: 'scripture-scrolls', subject: 'scripture', place: 'qumran', title: 'The Dead Sea Scrolls',
    text: 'Between 1947 and 1956, scrolls and fragments were found in eleven caves near Qumran, above the Dead Sea. They include the oldest known manuscripts of books of the Hebrew Bible, about a thousand years older than the copies known before. The Great Isaiah Scroll is almost complete.',
    check: { q: 'Near which sea were the scrolls found?', options: ['Sea of Galilee', 'Red Sea', 'Dead Sea'], answer: 2 },
  },
  // Science
  {
    id: 'science-aqueduct', page: '/science/aqueduct/', walk: 'pont-du-gard', subject: 'science', place: 'pontdugard', world: 'pont-du-gard', title: 'Water that runs downhill',
    text: 'The aqueduct to Nîmes had no pumps: its water ran 50 kilometres under gravity, falling only about a quarter of a metre in every kilometre, so the surveyors had to level the route with great care. The water was hard, and dissolved limestone settled on the channel’s walls as limescale, which had to be scraped away. At the Pont du Gard, each wedge-shaped stone of an arch passes its weight on to the next and down into the piers.',
    check: { q: 'About how far did the water fall in each kilometre?', options: ['A quarter of a metre', 'Ten metres', 'Not at all'], answer: 0 },
  },
  {
    id: 'science-galileo', subject: 'science', place: 'padua', title: 'Galileo’s telescope',
    text: 'In 1609 and 1610, Galileo Galilei turned an improved telescope to the night sky from Padua. He saw mountains on the Moon, countless stars in the Milky Way and four moons circling Jupiter, now called the Galilean moons. He published what he saw in 1610 in a short book, the Sidereus Nuncius, "Starry Messenger".',
    check: { q: 'What did Galileo find circling Jupiter?', options: ['Four moons', 'Rings', 'A comet'], answer: 0 },
  },
  {
    id: 'science-curie', subject: 'science', place: 'paris', title: 'Marie Curie',
    text: 'Working in Paris, Marie Curie and her husband Pierre discovered two new elements in 1898, polonium and radium, and she coined the word radioactivity. She won the Nobel Prize in Physics in 1903 and in Chemistry in 1911, the only person to win it in two different sciences.',
    check: { q: 'Which two elements did the Curies discover in 1898?', options: ['Uranium and thorium', 'Polonium and radium', 'Helium and neon'], answer: 1 },
  },
  {
    id: 'science-dna', page: '/science/biology/genetics/dna/', subject: 'science', place: 'cambridge', title: 'The shape of DNA',
    text: 'In 1953 at Cambridge, James Watson and Francis Crick proposed that DNA is a double helix, building on X-ray images made by Rosalind Franklin and Raymond Gosling. The two strands pair A with T and C with G, which shows how genetic information can be copied when a cell divides.',
    check: { q: 'What shape is DNA?', options: ['A single ring', 'A cube', 'A double helix'], answer: 2 },
  },
  // Mathematics
  {
    id: 'mathematics-euclid', page: '/math/geometry/', subject: 'mathematics', place: 'alexandria', title: 'Euclid’s Elements',
    text: 'Around 300 BC in Alexandria, Euclid gathered the geometry of his time into thirteen books, the Elements. Starting from a few definitions and postulates, it proves each result step by step from the ones before. It was used to teach geometry for more than two thousand years.',
    check: { q: 'How many books make up the Elements?', options: ['Thirteen', 'Seven', 'Twenty-seven'], answer: 0 },
  },
  {
    id: 'mathematics-pi', subject: 'mathematics', place: 'syracuse', title: 'π, the circle number',
    text: 'π is the ratio of any circle’s circumference to its diameter, about 3.14159. Around 250 BC, Archimedes of Syracuse used polygons of 96 sides to show that it lies between 3 10/71 and 3 1/7. It is irrational: its decimals never end and never repeat.',
    check: { q: 'π is the ratio of a circle’s circumference to its…', options: ['Area', 'Diameter', 'Radius squared'], answer: 1 },
  },
  {
    id: 'mathematics-zero', subject: 'mathematics', place: 'bhinmal', title: 'Zero and place value',
    text: 'The digits we count with, with place value and a symbol for zero, developed in India. In AD 628 the astronomer Brahmagupta wrote rules for calculating with zero. Through scholars in Baghdad the numerals reached Europe, where Fibonacci’s Liber Abaci of 1202 made them widely known.',
    check: { q: 'Which book of 1202 helped bring these numerals to Europe?', options: ['The Elements', 'Principia', 'Liber Abaci'], answer: 2 },
  },
  // Languages
  {
    id: 'languages-rosetta', subject: 'languages', place: 'rashid', title: 'The Rosetta Stone',
    text: 'The Rosetta Stone carries one decree of 196 BC in three scripts: Egyptian hieroglyphs, Demotic and ancient Greek. Found in 1799 near the town of Rashid, which Europeans called Rosetta, it gave scholars a key. In 1822 Jean-François Champollion announced that he could read hieroglyphs.',
    check: { q: 'How many scripts does the Rosetta Stone carry?', options: ['Three', 'Two', 'Five'], answer: 0 },
  },
  {
    id: 'languages-alphabet', subject: 'languages', place: 'byblos', title: 'The alphabet',
    text: 'By about 1050 BC, the Phoenicians wrote with 22 letters, all of them consonants. The Greeks adopted these letters around the 8th century BC and added vowels. A Greek alphabet, passed on through the Etruscans, became the Latin alphabet that this sentence is written in.',
    check: { q: 'Who added letters for vowels?', options: ['The Phoenicians', 'The Greeks', 'The Romans'], answer: 1 },
  },
  {
    id: 'languages-words', subject: 'languages', place: null, title: 'Words that travel',
    text: 'Many English words come from Greek and Latin. The Greek logos, "word" or "reason", gives us logic and the -logy of biology and geology. The Latin vita, "life", gives vital. Learning a few old roots unlocks thousands of modern words.',
    check: { q: 'What does the Greek word logos mean?', options: ['Light', 'Life', 'Word'], answer: 2 },
  },
  // Creation & Life
  {
    id: 'creation-cell', page: '/science/biology/', subject: 'creation', place: 'london', title: 'The cell',
    text: 'In 1665 Robert Hooke looked at thin slices of cork through his microscope and named the tiny compartments he saw "cells". He published his drawings in Micrographia. We now know that every living thing is made of cells, and that all cells come from other cells.',
    check: { q: 'What was Hooke looking at when he named the cell?', options: ['Cork', 'A leaf', 'Blood'], answer: 0 },
  },
  {
    id: 'creation-mendel', page: '/science/biology/genetics/', subject: 'creation', place: 'brno', title: 'Mendel’s peas',
    text: 'Gregor Mendel, an Augustinian friar at St Thomas’s Abbey in Brno, grew and studied thousands of pea plants between 1856 and 1863. He found that traits such as flower colour pass to the next generation in predictable ratios. He presented his results in 1865; they became the foundation of genetics.',
    check: { q: 'Which plant did Mendel study?', options: ['Wheat', 'The pea', 'The rose'], answer: 1 },
  },
  {
    id: 'creation-hive', page: '/science/honeycomb/', subject: 'creation', place: null, title: 'The honeybee’s comb',
    text: 'A honeybee colony has one queen, thousands of female workers and, in summer, male drones. The workers build their comb from hexagonal cells of wax. Hexagons divide a surface into equal cells with the least total wall, which Thomas Hales proved in 1999 as the honeycomb conjecture.',
    check: { q: 'Why do hexagons suit the comb?', options: ['They are easiest to see', 'They are the only shape bees can make', 'Equal cells with the least wall'], answer: 2 },
  },
  // Astronomy
  {
    id: 'astronomy-copernicus', subject: 'astronomy', place: 'frombork', title: 'The Sun at the centre',
    text: 'In 1543 Nicolaus Copernicus, a canon of Frombork Cathedral in Poland, published De revolutionibus orbium coelestium. In it he placed the Sun, not the Earth, near the centre of the planets’ orbits, with the Earth turning daily on its axis.',
    check: { q: 'What did Copernicus place near the centre?', options: ['The Sun', 'The Moon', 'The Earth'], answer: 0 },
  },
  {
    id: 'astronomy-lemaitre', subject: 'astronomy', place: 'leuven', title: 'An expanding universe',
    text: 'In 1927 Georges Lemaître, a Belgian Catholic priest and physicist at the University of Louvain, proposed that the universe is expanding. In 1931 he suggested that it began from a "primeval atom", the idea now called the Big Bang.',
    check: { q: 'What did Lemaître propose in 1927?', options: ['The Earth orbits the Sun', 'The universe is expanding', 'The stars are fixed'], answer: 1 },
  },
  {
    id: 'astronomy-apollo', subject: 'astronomy', place: 'canaveral', title: 'Footsteps on the Moon',
    text: 'Apollo 11 launched from Florida on 16 July 1969. On 20 July its lunar module landed on the Moon, and Neil Armstrong and Buzz Aldrin walked on the surface while Michael Collins orbited above in the command module.',
    check: { q: 'Who stayed in orbit while the others landed?', options: ['Yuri Gagarin', 'John Glenn', 'Michael Collins'], answer: 2 },
  },
];

export const lessonsFor = (subjectId) => LESSONS.filter((l) => l.subject === subjectId);

// Hive Chronos. `year` is negative for BC.
export const TIMELINE = [
  { id: 't-writing', year: -3200, label: 'c. 3200 BC', subject: 'history', place: 'uruk', title: 'Writing begins in Sumer', text: 'Scribes in Uruk press wedge-shaped signs into clay: cuneiform, one of the first scripts.' },
  { id: 't-pyramid', year: -2560, label: 'c. 2560 BC', subject: 'history', place: 'giza', title: 'The Great Pyramid', text: 'Built for the pharaoh Khufu, it stays the tallest human-made structure for nearly four thousand years.' },
  { id: 't-alphabet', year: -1050, label: 'c. 1050 BC', subject: 'languages', place: 'byblos', title: 'The Phoenician alphabet', text: 'Twenty-two letters for consonants: the ancestor of the Hebrew, Greek and Latin alphabets.' },
  { id: 't-temple', year: -950, label: '10th century BC', subject: 'history', place: 'jerusalem', title: 'Solomon’s Temple', text: 'The Books of Kings say Solomon built the first temple in Jerusalem in seven years: a stone house with a cedar roof, two bronze pillars at its porch and a bronze Sea in its court.' },
  { id: 't-euclid', year: -300, label: 'c. 300 BC', subject: 'mathematics', place: 'alexandria', title: 'Euclid’s Elements', text: 'Thirteen books of geometry, proved step by step, used for more than two thousand years.' },
  { id: 't-septuagint', year: -260, label: '3rd century BC', subject: 'scripture', place: 'alexandria', title: 'The Septuagint begins', text: 'Scholars in Alexandria begin translating the Hebrew Scriptures into Greek.' },
  { id: 't-archimedes', year: -250, label: 'c. 250 BC', subject: 'mathematics', place: 'syracuse', title: 'Archimedes bounds π', text: 'With polygons of 96 sides he shows π lies between 3 10/71 and 3 1/7.' },
  { id: 't-rosetta', year: -196, label: '196 BC', subject: 'languages', place: 'rashid', title: 'The Rosetta decree', text: 'One decree in three scripts, the key to reading hieroglyphs two thousand years later.' },
  { id: 't-jesus', year: 30, label: 'c. AD 30', subject: 'scripture', place: 'jerusalem', title: 'The ministry of Jesus', text: 'Jesus of Nazareth teaches in Galilee and Judea, and is crucified in Jerusalem.' },
  { id: 't-pontdugard', year: 50, label: 'c. AD 50', subject: 'history', place: 'pontdugard', title: 'The Pont du Gard', text: 'Roman engineers carry the Nîmes aqueduct over the river Gardon on three tiers of arches: water for a city 50 km away.' },
  { id: 't-aqueduct', year: 50, label: 'c. AD 50', subject: 'science', place: 'pontdugard', title: 'Water by gravity', text: 'The aqueduct falls about a quarter of a metre in every kilometre: no pumps, only careful levelling.' },
  { id: 't-vulgate', year: 405, label: 'c. AD 405', subject: 'scripture', place: 'bethlehem', title: 'The Vulgate', text: 'Working in Bethlehem, Jerome completes his translation of the Bible into Latin.' },
  { id: 't-zero', year: 628, label: 'AD 628', subject: 'mathematics', place: 'bhinmal', title: 'Rules for zero', text: 'Brahmagupta writes rules for calculating with zero.' },
  { id: 't-fibonacci', year: 1202, label: '1202', subject: 'mathematics', place: 'pisa', title: 'Liber Abaci', text: 'Fibonacci’s book spreads the Hindu-Arabic numerals through Europe.' },
  { id: 't-machu', year: 1450, label: '15th century', subject: 'history', place: 'machupicchu', title: 'Machu Picchu', text: 'The Inca build a town on a mountain saddle above the Urubamba River in Peru: fitted granite, hundreds of terraces, a spring-fed canal and sixteen fountains.' },
  { id: 't-gutenberg', year: 1455, label: 'c. 1455', subject: 'history', place: 'mainz', title: 'The Gutenberg Bible', text: 'The first major book printed in Europe with movable metal type.' },
  { id: 't-copernicus', year: 1543, label: '1543', subject: 'astronomy', place: 'frombork', title: 'De revolutionibus', text: 'Copernicus places the Sun near the centre of the planets’ orbits.' },
  { id: 't-galileo', year: 1610, label: '1610', subject: 'science', place: 'padua', title: 'The Starry Messenger', text: 'Galileo reports the Moon’s mountains and four moons of Jupiter.' },
  { id: 't-hooke', year: 1665, label: '1665', subject: 'creation', place: 'london', title: 'Micrographia', text: 'Robert Hooke names the cell.' },
  { id: 't-champollion', year: 1822, label: '1822', subject: 'languages', place: 'paris', title: 'Hieroglyphs read', text: 'Champollion announces the decipherment of Egyptian hieroglyphs.' },
  { id: 't-mendel', year: 1865, label: '1865', subject: 'creation', place: 'brno', title: 'Mendel’s laws', text: 'Gregor Mendel presents the patterns of inheritance he found in pea plants.' },
  { id: 't-curie', year: 1898, label: '1898', subject: 'science', place: 'paris', title: 'Polonium and radium', text: 'Marie and Pierre Curie announce two new elements.' },
  { id: 't-lemaitre', year: 1927, label: '1927', subject: 'astronomy', place: 'leuven', title: 'An expanding universe', text: 'Georges Lemaître proposes that the universe is expanding.' },
  { id: 't-scrolls', year: 1947, label: '1947', subject: 'scripture', place: 'qumran', title: 'The Dead Sea Scrolls', text: 'The first scrolls are found in a cave near Qumran.' },
  { id: 't-dna', year: 1953, label: '1953', subject: 'science', place: 'cambridge', title: 'The double helix', text: 'Watson and Crick propose the structure of DNA.' },
  { id: 't-apollo', year: 1969, label: '1969', subject: 'astronomy', place: 'canaveral', title: 'Apollo 11', text: 'Humans walk on the Moon for the first time.' },
];

// Rosetta Logos: one word in Hebrew, Greek and Latin, and where it is read.
export const WORDS = [
  { id: 'word', en: 'Word', he: 'דָּבָר', heT: 'dāḇār', el: 'λόγος', elT: 'lógos', la: 'verbum', note: 'John 1:1. "In the beginning was the Word": ἐν ἀρχῇ ἦν ὁ λόγος; in the Vulgate, in principio erat Verbum.' },
  { id: 'light', en: 'Light', he: 'אוֹר', heT: 'ʾôr', el: 'φῶς', elT: 'phôs', la: 'lux', note: 'Genesis 1:3. "Let there be light": yehi ʾôr in Hebrew, fiat lux in Latin.' },
  { id: 'life', en: 'Life', he: 'חַיִּים', heT: 'ḥayyîm', el: 'ζωή', elT: 'zōḗ', la: 'vita', note: 'John 14:6. "I am the way, the truth and the life": ego sum via et veritas et vita.' },
  { id: 'truth', en: 'Truth', he: 'אֱמֶת', heT: 'ʾĕmeṯ', el: 'ἀλήθεια', elT: 'alḗtheia', la: 'veritas', note: 'John 14:6, beside "the way" and "the life".' },
  { id: 'peace', en: 'Peace', he: 'שָׁלוֹם', heT: 'šālôm', el: 'εἰρήνη', elT: 'eirḗnē', la: 'pax', note: 'Shalom is also an everyday Hebrew greeting.' },
  { id: 'wisdom', en: 'Wisdom', he: 'חָכְמָה', heT: 'ḥoḵmâ', el: 'σοφία', elT: 'sophía', la: 'sapientia', note: 'Proverbs 9:10. "The fear of the Lord is the beginning of wisdom."' },
  { id: 'spirit', en: 'Spirit, breath', he: 'רוּחַ', heT: 'rûaḥ', el: 'πνεῦμα', elT: 'pneûma', la: 'spiritus', note: 'Genesis 1:2. The Spirit of God moving over the waters; each word also means breath or wind.' },
  { id: 'faith', en: 'Faith', he: 'אֱמוּנָה', heT: 'ʾĕmûnâ', el: 'πίστις', elT: 'pístis', la: 'fides', note: '1 Corinthians 13:13, the first of faith, hope and love.' },
  { id: 'hope', en: 'Hope', he: 'תִּקְוָה', heT: 'tiqwâ', el: 'ἐλπίς', elT: 'elpís', la: 'spes', note: '1 Corinthians 13:13, the second of the three.' },
  { id: 'love', en: 'Love', he: 'אַהֲבָה', heT: 'ʾahăḇâ', el: 'ἀγάπη', elT: 'agápē', la: 'caritas', note: '1 Corinthians 13:13. "The greatest of these is love": in the Vulgate, caritas.' },
];

const pathQuest = (s) => ({
  id: `path-${s.id}`,
  subject: s.id,
  title: `Path of ${s.name}`,
  desc: s.blurb,
  reward: 150,
  objectives: [
    { id: 'read', text: `Read three ${s.name} lessons`, goal: 3 },
    { id: 'check', text: 'Pass a knowledge check' },
    { id: 'place', text: 'Visit one of its places on the Atlas' },
  ],
});

// `unlock`: 'start' (from the beginning), 'path' (when that subject path is
// chosen) or 'foundations' (once The Foundations is complete).
export const QUESTS = [
  {
    id: 'foundations',
    title: 'The Foundations',
    desc: 'Begin your journey at Hive Academy.',
    reward: 100,
    unlock: 'start',
    objectives: [
      { id: 'briefing', text: 'Attend the Welcome Briefing' },
      { id: 'explore', text: 'Explore the Discovery Hub', goal: 4, hint: 'Open four sections from the navigation panel.' },
      { id: 'path', text: 'Choose a Subject Path', hint: 'Choose a subject on the bar under your view, then take it as your path.' },
    ],
  },
  ...SUBJECTS.map((s) => ({ ...pathQuest(s), unlock: 'path' })),
  {
    id: 'chronos', title: 'Keeper of Time', desc: 'Walk the timeline of discovery.', reward: 120, unlock: 'foundations',
    objectives: [
      { id: 'moments', text: 'Open five moments in Hive Chronos', goal: 5 },
      { id: 'follow', text: 'Follow a moment to the Atlas' },
    ],
  },
  {
    id: 'forge', title: 'First Comb', desc: 'Build as the bees build.', reward: 80, unlock: 'foundations',
    objectives: [
      { id: 'cells', text: 'Forge twelve cells', goal: 12 },
      { id: 'comb', text: 'Close a seven-cell comb' },
    ],
  },
  {
    id: 'tongues', title: 'Many Tongues', desc: 'Hear the Word in four languages.', reward: 60, unlock: 'foundations',
    objectives: [{ id: 'words', text: 'Study five words in Rosetta Logos', goal: 5 }],
  },
  {
    id: 'sense', title: 'Sense the Hive', desc: 'See the honeycomb laid over your world.', reward: 60, unlock: 'foundations',
    objectives: [
      { id: 'on', text: 'Turn on Hive Sense' },
      { id: 'room', text: 'Let it find your room, in passthrough' },
    ],
  },
];

export const questById = (id) => QUESTS.find((q) => q.id === id) ?? null;

// XP needed to reach each level (level 1 starts at 0).
export const LEVELS = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200];
export const RANKS = ['Explorer', 'Explorer', 'Seeker', 'Seeker', 'Scholar', 'Scholar', 'Lorekeeper', 'Lorekeeper', 'Sage', 'Sage'];

export const XP = { section: 5, lesson: 10, check: 20, place: 10, moment: 5, word: 5 };

export const MESSAGES = [
  {
    id: 'welcome', from: 'Hive Academy', title: 'Welcome to the Discovery Hub',
    body: 'Your first quest, The Foundations, waits in the panel on your right. Point and pull the trigger, or pinch, to choose anything. The briefing in the Hub takes a minute and shows you around.',
  },
  {
    id: 'wheel', from: 'Hive Academy', title: 'The subject bar',
    body: 'Choose a subject on the bar under your view, or step along it with the thumbstick or the arrow keys. The lit one is your focus: the Archives and the Atlas follow it, and its panel lets you take it as your path. Astronomy opens from Hive Astra.',
  },
  {
    id: 'apps', from: 'Codex Hive Labs', title: 'Astra, ERO and Rosetta Logos',
    body: 'Hive Astra, ERO and Rosetta Logos are Codex Hive apps of their own. Open one from the navigation panel; in a headset, the Academy leaves the immersive view first and then opens it.',
  },
];
