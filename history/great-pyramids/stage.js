// The Great Pyramids stage: gold pins over the 360° picture, the tour-stop buttons and the Labels switch.
// It only reads the view the shared viewer reports (pdg:view) and presses the page's own part chips, so every
// selection still goes through /lesson3d/sections.js and opens the same hologram. Nothing here is sent anywhere.

const DEG = Math.PI / 180;

// Where each pin stands in the 360° picture: u across the picture (0 to 1) and the latitude in degrees, measured on
// img/giza-ids-3072.png at the top of each part. lift moves the label up a little where two pins stand close together.
const PINS = [
  { part: 'pyramid:khufu', label: 'Great Pyramid', u: 0.5693, lat: 19.8 },
  { part: 'pyramid:khafre', label: 'Pyramid of Khafre', u: 0.4344, lat: 13.8 },
  { part: 'pyramid:menkaure', label: 'Pyramid of Menkaure', u: 0.3706, lat: 4.5 },
  { part: 'queens', label: 'Queens’ pyramids', u: 0.6156, lat: 4.4, lift: 10 },
  { part: 'fields', label: 'Tombs of nobles', u: 0.6549, lat: 2.3, lift: 46 },
  { part: 'temples', label: 'Causeway and temples', u: 0.3102, lat: 2.8, lift: 30 },
  { part: 'sphinx', label: 'Great Sphinx', u: 0.1732, lat: -3.1 },
];

const pano = document.getElementById('pano');
const layer = document.getElementById('gz-pins');
const chips = Array.from(document.querySelectorAll('.gz-stops [data-part]'));
const chipFor = (part) => document.querySelector(`[data-part="${part}"]`);

// --- the pins ---------------------------------------------------------------------------------
const pins = PINS.map((p) => {
  const phi = p.lat * DEG;
  const th = (p.u - 0.5) * 2 * Math.PI;
  const dir = [Math.sin(th) * Math.cos(phi), Math.sin(phi), -Math.cos(th) * Math.cos(phi)];
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'gz-pin';
  b.tabIndex = -1; // keyboard and screen-reader visitors use the tour stops below, which do the same
  b.setAttribute('aria-hidden', 'true');
  b.dataset.pin = p.part;
  b.textContent = p.label;
  if (p.lift) b.style.setProperty('--lift', `${p.lift}px`);
  b.addEventListener('click', () => { const c = chipFor(p.part); if (c) c.click(); });
  layer.appendChild(b);
  return { ...p, dir, el: b };
});

let last = null;
function place(d) {
  last = d;
  if (!d || d.station !== 'main') { layer.hidden = true; return; }
  const w = pano.clientWidth;
  const h = pano.clientHeight;
  const e = d.rot;
  const [tx, ty] = d.tan;
  for (const p of pins) {
    const [x, y, z] = p.dir;
    // the picture direction in the camera's frame: the view's rotation, transposed
    const cx = e[0] * x + e[1] * y + e[2] * z;
    const cy = e[3] * x + e[4] * y + e[5] * z;
    const cz = e[6] * x + e[7] * y + e[8] * z;
    const nx = cx / -cz / tx;
    const ny = cy / -cz / ty;
    const off = cz >= 0 || nx < -1.02 || nx > 1.02 || ny < -1 || ny > 1;
    p.el.hidden = off;
    if (!off) {
      const px = (nx + 1) / 2 * w;
      p.el.style.transform = `translate(${px.toFixed(1)}px, ${((1 - ny) / 2 * h).toFixed(1)}px)`;
      // keep the whole label inside the view: shift it inward near the left or right edge,
      // and move its stem and dot the other way so they still point at the part
      const lw = p.el.offsetWidth;
      const edge = 6;
      let dx = 0;
      if (px - lw / 2 < edge) dx = edge - (px - lw / 2);
      if (px + lw / 2 + dx > w - edge) dx = (w - edge) - (px + lw / 2);
      if (lw + 2 * edge > w) dx = w / 2 - px;
      p.el.style.setProperty('--dx', `${dx.toFixed(1)}px`);
    }
  }
  layer.hidden = false;
}
document.addEventListener('pdg:view', (e) => place(e.detail));
document.dispatchEvent(new CustomEvent('pdg:where')); // the picture may have been drawn before this script ran: ask for its view again
new ResizeObserver(() => { if (last) place(last); }).observe(pano);

// --- the Labels switch ------------------------------------------------------------------------
const labels = document.getElementById('gz-labels');
if (labels) {
  labels.addEventListener('click', () => {
    const on = labels.getAttribute('aria-pressed') !== 'true';
    labels.setAttribute('aria-pressed', String(on));
    pano.classList.toggle('gz-nolabels', !on);
  });
}

// --- which stop is chosen: mark its pin and number, and step through the stops ------------------
function mark() {
  let at = -1;
  chips.forEach((c, i) => { if (c.getAttribute('aria-pressed') === 'true') at = i; });
  const on = at >= 0 ? chips[at].dataset.part : null;
  for (const p of pins) p.el.classList.toggle('is-on', p.part === on);
  const now = document.getElementById('gz-now');
  if (now) now.textContent = at >= 0 ? `Stop ${at + 1} of ${chips.length}` : `${chips.length} stops`;
  return at;
}
new MutationObserver(mark).observe(document.querySelector('.gz-stops'), { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
mark();

function step(by) {
  const at = mark();
  const next = at < 0 ? (by > 0 ? 0 : chips.length - 1) : (at + by + chips.length) % chips.length;
  chips[next].click();
  chips[next].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
document.getElementById('gz-prev')?.addEventListener('click', () => step(-1));
document.getElementById('gz-next')?.addEventListener('click', () => step(1));
