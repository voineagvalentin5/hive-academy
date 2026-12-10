// UI metadata for every layer, available before any layer code loads. `load` is a lazy import, so a layer's code
// and data are only downloaded when a learner switches it on. Add new layers here (see LAYER_CONTRACT.md).
export const CATEGORIES = [['surface', 'Surface'], ['atmosphere', 'Atmosphere & space'], ['geology', 'Geology'], ['water', 'Water'], ['weather', 'Weather & climate'], ['reference', 'Reference']];
export const MANIFEST = [
  { id: 'imagery', title: 'Blue Marble & night lights', category: 'surface', dataMode: 'observed', summary: 'NASA satellite composites of the day side and city lights at night.', defaultOn: true, load: () => import('./imagery.js') },
  { id: 'atmosphere', title: 'Atmosphere & sunlight', category: 'atmosphere', dataMode: 'analytical', summary: 'Physically based sky glow, haze and sun glare from a scattering model.', defaultOn: true, load: () => import('./atmosphere.js') },
  { id: 'stars', title: 'Real stars (Yale BSC5)', category: 'atmosphere', dataMode: 'observed', summary: '9,096 catalogued stars in their true positions and colours.', defaultOn: true, load: () => import('./stars.js') },
  { id: 'plates', title: 'Tectonic plate boundaries', category: 'geology', dataMode: 'observed', summary: 'Peter Bird’s 2003 global plate-boundary model, by boundary type.', defaultOn: false, load: () => import('./plates.js') },
  { id: 'earthquakes', title: 'Significant earthquakes', category: 'geology', dataMode: 'observed', summary: 'USGS significant earthquakes since 1990, sized by magnitude, coloured by depth.', defaultOn: false, load: () => import('./earthquakes.js') },
  { id: 'volcanoes', title: 'Volcanoes', category: 'geology', dataMode: 'observed', summary: 'NOAA NCEI volcano locations, coloured by most recent known eruption.', defaultOn: false, load: () => import('./volcanoes.js') },
  { id: 'water', title: 'Rivers & lakes', category: 'water', dataMode: 'observed', summary: 'Natural Earth rivers and lakes, with major rivers labelled.', defaultOn: false, load: () => import('./water.js') },
  { id: 'winds', title: 'Global winds & pressure belts', category: 'weather', dataMode: 'schematic', summary: 'A teaching sketch of the trade winds, westerlies, polar easterlies and the three circulation cells.', defaultOn: false, load: () => import('./winds.js') },
  { id: 'grid', title: 'Latitude & longitude grid', category: 'reference', dataMode: 'analytical', summary: 'Graticule every 15°, with the equator, tropics and polar circles.', defaultOn: false, load: () => import('./grid.js') },
];
