// The pages that have a floating-panel version of their own: the Academy's labs. Each says which page it stands for (its path on
// academy.codex-hive.com) and how to load it. The loader is a dynamic import, so a lab's code is fetched only when someone opens that lab.
// Every other page of the site opens in the reader (reader.js), which shows what is written on it and follows its links.
//
// `guide` says the page has a learning guide (guides.js), so the panel offers it. To add one: write adapters/<id>.js (see README.md here), pin
// the page's logic with tools/academy-pages/sync.mjs, and list it below.

// Eight Math labs are one page script on the site, and one panel here (`engine` names the pinned engine when it is not the lab's own name).
const concept = (lab) => ({ id: `math-${lab}`, path: `/math/${lab}/`, engine: 'math-concepts', guide: true, load: () => import('./adapters/math-concepts.js').then((m) => m.forLab(lab)) });

export const ADAPTERS = [
  { id: 'math-ratios', path: '/math/ratios/', guide: true, load: () => import('./adapters/math-ratios.js') },
  { id: 'math-balance', path: '/math/balance/', guide: true, load: () => import('./adapters/math-balance.js') },
  { id: 'math-graphs', path: '/math/graphs/', guide: true, load: () => import('./adapters/math-graphs.js') },
  { id: 'math-times-tables', path: '/math/times-tables/', guide: true, load: () => import('./adapters/math-times-tables.js') },
  ...['fractions', 'integers', 'geometry', 'probability', 'trigonometry', 'growth', 'expressions', 'linear'].map(concept),
  { id: 'ai-story-machine', path: '/ai/story-machine/', load: () => import('./adapters/ai-story-machine.js') },
  { id: 'ai-teach-a-machine', path: '/ai/teach-a-machine/', load: () => import('./adapters/ai-teach-a-machine.js') },
  { id: 'ai-noise-to-picture', path: '/ai/noise-to-picture/', load: () => import('./adapters/ai-noise-to-picture.js') },
];
