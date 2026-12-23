// The pages that have a floating-panel version of their own: the Academy's labs. Each says which page it stands for (its path on
// academy.codex-hive.com) and how to load it. The loader is a dynamic import, so a lab's code is fetched only when someone opens that lab.
// Every other page of the site opens in the reader (reader.js), which shows what is written on it and follows its links.
//
// To add one: write adapters/<id>.js (see README.md here), pin the page's logic with tools/academy-pages/sync.mjs, and list it below.
export const ADAPTERS = [
  { id: 'math-ratios', path: '/math/ratios/', load: () => import('./adapters/math-ratios.js') },
  { id: 'math-balance', path: '/math/balance/', load: () => import('./adapters/math-balance.js') },
  { id: 'math-graphs', path: '/math/graphs/', load: () => import('./adapters/math-graphs.js') },
  { id: 'math-times-tables', path: '/math/times-tables/', load: () => import('./adapters/math-times-tables.js') },
  { id: 'ai-story-machine', path: '/ai/story-machine/', load: () => import('./adapters/ai-story-machine.js') },
  { id: 'ai-teach-a-machine', path: '/ai/teach-a-machine/', load: () => import('./adapters/ai-teach-a-machine.js') },
  { id: 'ai-noise-to-picture', path: '/ai/noise-to-picture/', load: () => import('./adapters/ai-noise-to-picture.js') },
];
