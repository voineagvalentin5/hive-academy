# The Discovery Hub in VR (`/vr/`)

The Hive Academy HUD for Meta Quest 3. In the Quest Browser, **Enter VR** puts the Academy around the edge of your view: subjects, quests, a globe, and the site's own pages, labs and walks, without leaving VR. On a computer or a phone, **Preview on this device** shows the same thing on the screen.

## Do not edit it here

Everything in this folder except this file, `vr.test.mjs` and `browser.cjs` is a copy. The HUD is made in another repository, CombOS, which is private, and a tool there writes the copy:

```
node hivelens/tools/pages/export_vr.mjs <this checkout>
```

`build.json` names the commit it came from and holds a SHA-256 of every file. `vr.test.mjs` fails if one was changed, added or lost here, so a fix belongs in CombOS and is then exported again. The tool does not write over a file that was changed here; it stops and names it.

## What it loads, keeps and sends

- It loads its own files, and the pages, labs and models of this site that a visitor opens. For its list of apps it asks codex-hive.com, and an app of the lab opens as a page to read, from that app's own address.
- It loads no analytics and no other trackers, and has no accounts. Progress and settings stay in this browser (`localStorage`: `hiveacademy.v1`, `hiveacademy.site.v1` and `academy.page.*`).
- A label that says DEMO means it: those panels show made-up numbers. On the maker's own computer they can show live ones; this copy has no such computer behind it and does not look for one (`<meta name="combcore" content="none">`).

## Checks

```
node --test vr/vr.test.mjs                                                    # the copy is whole, and says what this site's pages must say
VR_PLAYWRIGHT=<node_modules>/playwright VR_IWER=<node_modules>/iwer node vr/browser.cjs
```

The browser check opens the page at its real address, answered from this checkout, so nothing leaves the machine. It goes in from the home page, uses the start card on a computer and on a phone, previews, reads a page, walks through a lesson, and does the last three again in an emulated Quest 3 (Meta's `iwer`) with a controller. `.github/workflows/vr-hud.yml` runs both. The HUD's own, much longer checks are in CombOS (`hivelens/tools/academy-pages/browser/`, with `HUD_AT=/vr/`).

An emulator is not a headset. How this feels on a real Quest (comfort, text size, how long a model takes to arrive) can only be judged by wearing one.

## Known limits

- The 3D view is a picture to a screen reader, and the preview needs a mouse or a finger. The same lessons are ordinary pages on this site, which is the way to read them with a screen reader or a keyboard.
- It needs WebGL 2. Where that is switched off, the start card says so.
- It is not kept for offline use: no offline worker covers `/vr/`.
- An update can take about ten minutes to reach a browser that has just been here, because GitHub Pages lets browsers keep files that long.
