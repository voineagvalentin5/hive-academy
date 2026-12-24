// Copies the site header (breadcrumb, lesson menu, skip link) out of styles.css into /frame.css, for lessons that bring
// their own complete styles. Run after editing that block:  node tools/frame/build.mjs   (--check only compares)
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url), css = readFileSync(new URL('styles.css', root), 'utf8');
const between = (a, b) => { const i = css.indexOf(a), j = css.indexOf(b, i); if (i < 0 || j < 0) throw new Error(`styles.css: ${a} not found`); return css.slice(css.indexOf('\n', i) + 1, j).trim(); };
const fonts = css.match(/@font-face\{[^}]*\}/g).join('\n');
const out = `/* Made by tools/frame/build.mjs from styles.css. Do not edit here. */\n${fonts}\n:root{--page:1180px;--gutter:24px;--gold2:#e0b56a;--goldhi:#ffd36b;--head:"Montserrat",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}\n@media (max-width:640px){:root{--gutter:16px}}\n${between('/* frame:start', '/* frame:end')}\n`;
const file = new URL('frame.css', root);
if (process.argv.includes('--check')) { if (readFileSync(file, 'utf8') !== out) { console.error('frame.css is out of date: run node tools/frame/build.mjs'); process.exit(1); } console.log('frame.css matches styles.css'); }
else { writeFileSync(file, out); console.log(`frame.css written, ${out.length} bytes`); }
