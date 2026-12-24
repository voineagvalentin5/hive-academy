// Shared behavior of the lesson pages. No dependencies, nothing stored, nothing sent.

// Menu of lessons inside one subject: bring the current lesson into view where the row scrolls sideways (phones).
const centre = () => {
  for (const here of document.querySelectorAll('.subnav [aria-current="page"]')) {
    const row = here.parentNode;
    row.scrollLeft = here.offsetLeft - (row.clientWidth - here.offsetWidth) / 2;
  }
};
centre();
document.fonts?.ready.then(centre);

// A 3D scene must not catch the page on its way down. The mouse wheel scrolls the page over a scene until the scene
// is clicked or dragged; then the wheel zooms the scene until the pointer leaves it. A pinch on a trackpad (the browser
// reports it as Ctrl and the wheel) always zooms, and so does every wheel where the page has nothing to scroll.
let held = null;
const area = (target) => target instanceof Element ? target.closest('canvas')?.parentElement ?? null : null;
const pageScrolls = () => {
  const root = document.scrollingElement ?? document.documentElement;
  return root.scrollHeight - innerHeight > 2 && ![document.documentElement, document.body].some((e) => /hidden|clip/.test(getComputedStyle(e).overflowY));
};
addEventListener('pointerdown', (event) => { held = area(event.target); }, { capture: true, passive: true });
addEventListener('pointerover', (event) => { if (held && event.target instanceof Node && !held.contains(event.target)) held = null; }, { capture: true, passive: true });
addEventListener('wheel', (event) => {
  const here = area(event.target);
  if (!here || event.ctrlKey || document.fullscreenElement || held?.contains(event.target) || event.target.closest('dialog[open],[aria-modal="true"]') || !pageScrolls()) return;
  event.stopImmediatePropagation();
}, { capture: true, passive: true });
