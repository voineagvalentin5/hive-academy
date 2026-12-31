# Meeting at the Well (preview)

Story thread under History › Ancient Israel. Not numbered with Lesson 1–8.

## How the well was made

The well is original work for this preview.

- `well-svg.js` draws an illustrated stone well in SVG: sky, ground, posts, rope, bucket, and optional props (lid, trough, pitcher, waterpot, bottle, vessels, garden). No people are drawn. No photograph or third-party artwork is used.
- `well3d.js` builds the same well from fitted stone courses, a worn rim, ground contact, and water. Three.js is the copy already vendored in `/tour/vendor/`. If WebGL is missing or the context is lost, the SVG drawing stays on screen.
- The card image `assets/cards/hist-well.webp` is a still of that original 3D well, scaled to 800×500.
- Hebrew and Greek on this page use subset copies of Noto Sans Hebrew and Noto Sans, SIL Open Font License 1.1, stored in `fonts/`.

## Scripture

Quotations are copied word for word from `kjv-passages.txt`. Run `node history/meeting-at-the-well/quotes.test.mjs`.
