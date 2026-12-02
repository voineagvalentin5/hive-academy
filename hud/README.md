# Hive Academy — Discovery Hub dashboard (static demo)

A client-side recreation of the HIVE Academy HUD mockup. No backend, no accounts, no build step.

## Run it
Open `index.html` through any static server, e.g. `python3 -m http.server 8000` and visit http://localhost:8000/
(Opening the file directly also works in most browsers; hash routing needs no server rules.)

## What works
- Hash routes: `#/hub`, `#/quests`, `#/quest/foundations`, `#/archives`, `#/astra`, `#/hive-sense`, `#/rosetta-logos`, `#/hive-forge`, `#/ero`, `#/hive-chronos`, `#/subject/<history|scripture|science|mathematics|languages|creation-life>`. Browser back/forward works.
- Atlas in the menu opens https://atlas.codex-hive.com in a new tab.
- "The Foundations" steps check off, award XP (+1,000 each, +5,000 on completion), fill the XP bar and level up. Saved in `localStorage` (key `hiveAcademy.v1`). "Reset demo progress" is on the Hub.
- Sample lessons on each subject page can be marked complete (+200 XP).
- Bell and mail open sample notification/message panels.
- Holographic globe (Canvas 2D from a land-mask image, drag to spin) and an animated compass (press it to spin the needle). No CDN needed; works offline.
- On phones and small touch screens, a gold-glass notice suggests using a desktop (the HUD is meant to preview the VR layout). Dismiss with “Continue anyway”; the choice is remembered on this device.
- "Give us your feedback" on the Hub opens a short form that starts an email, already written, in the visitor's own email app (or copies it). The page itself sends nothing. It comes from `../feedback.js`, the one script every Academy page uses (this page loads it by a relative path, so it still works when opened from a folder).
- Keyboard accessible, `prefers-reduced-motion` respected. Desktop is a 1672x941 stage scaled to the window; narrow/portrait screens get a stacked layout with a nav drawer and a bottom subject bar.

## Placeholder content
All lessons, quests, notifications and module descriptions are SAMPLE/PLACEHOLDER text and are labeled as such in the UI. XP values are demo values. Replace them in `js/data.js`.

## Credits
Fonts (SIL OFL, self-hosted in `assets/fonts`): Cinzel, Jost, Cormorant Garamond. Logo and mockup assets are Codex Hive's.
