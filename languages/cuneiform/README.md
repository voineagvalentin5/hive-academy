# Press a tablet (Languages · Cuneiform)

A hands-on lab about how writing began. A learner presses wedges into a 3D clay tablet, copies a teacher's row, reads and writes numbers
in base 60 the way scribes counted, and swings a lamp to see why tablets are read by their shadows.

It runs in two places, from the same files:

- **The page** `/languages/cuneiform/` (mouse, finger or keyboard; works offline after one visit).
- **The Hive Academy HUD, in VR** (the CombOS repository): Archives → Writing begins in Sumer → *Press a tablet*. The HUD stays around you
  and the desk takes the place of the room, so there is no pop-up and no session change. It pins `engine.js`, `clay.js`, `tablet.js` and
  `desk.js` by commit and file hash and never loads them from the live site (see "Used by the HUD" below).

It does **not** teach sign values or a language yet. It teaches the wedge, the base-60 numbers made from two of the wedges, and why light
from the side is how tablets are read.

## The lesson

Eight steps, 22 small tasks, in this order. Each session picks its numbers at random (a seeded generator), so a replay can be repeated.

| Step | Task |
| --- | --- |
| 1 The four wedges | Press each wedge once. The page says what is missing. |
| 2 Copy the teacher's row | Three rows to copy (3 vertical wedges; four different wedges; two rows). A model is pressed in the clay and the copy goes under it. |
| 3 Read the ones | How much is this? (1 to 9) |
| 4 Write the ones | Write a number from 1 to 9. |
| 5 Tens and ones | Read 10 to 59: corner wedges are tens, vertical wedges are ones. |
| 6 Write tens and ones | Write 10 to 59. |
| 7 Count in sixties | Read and write numbers with two groups: 83 is 1 sixty and 23. |
| 8 Read by raking light | A number is pressed in very shallow, so under a light from above it hides. Lower the light, then say what it is. |

A wrong answer shows a hint, and "Skip this one" is always there. Nothing is scored, timed or kept.

## What is in the lab, and what is simplified

- **Wedges.** Scribes made a wedge by pressing the corner of a reed stylus into soft clay and lifting it, not by dragging. The lab teaches
  four tools: *vertical* (1 in a number), *horizontal*, *diagonal* (head at the top left, tail running down to the right) and the
  *corner wedge* (the *Winkelhaken*, 10 in a number, pressed with the point of the stylus and with no tail). Sign lists also count a second diagonal that leans the other way;
  it is left out here.
- **Numbers.** Babylonian numbers are base 60 (sexagesimal). A group of wedges makes 1 to 59 (corner wedges on the left, vertical wedges on
  the right), and the next group counts sixties. A place with nothing in it (60, 120) is left empty, so the lab never asks for those.
  Numbers 1 to 3599 that do not end in an empty place can be written.
- **Layout.** How the wedges of one digit were laid out (2 to 9, 20 to 50) differed by time and place. The checker counts wedges and reads
  groups, and accepts any tidy layout; the teacher's rows use one common arrangement.
- **The copy tasks.** At Nippur, school tablets show a model by a teacher and a copy under it by a student. The copy tasks follow that way
  of learning. We do not claim that every model was written by a teacher.
- **The light.** Wedges are dents, so a light from the side makes one face bright and the other dark. Scholars still light tablets from
  the side (and use reflectance imaging, many photographs under different light directions) to read them. The hidden-number step lets the
  learner find that out.

## Files

| File | What it is |
| --- | --- |
| `engine.js` | The lab's rules and words, with no DOM and no three.js: the wedges, `readTablet`, `checkWrite`, `checkRead`, `matchCopy`, the numbers' layout, the eight-step session, `lampWords`. |
| `clay.js` | The clay's height field (a typed array), the wedge dents and the normal map built from them. Pure maths. |
| `tablet.js` | The 3D tablet (three.js): a domed face with the clay's normal map, a thick body, picking and `surfacePoint`. |
| `dress.js` | How the desk looks on the page only: clay and wood pictures (made by `tools/cuneiform/textures.py`), shadows and light color. The headset version does not use it. |
| `desk.js` | The desk (three.js): the table, the tilted tablet, a lamp you can move, the stylus and ghost wedge, and the API a page or the HUD drives (`aim`, `press`, `undo`, `smooth`, `setModel`, `setTool`, `setLamp`, …). |
| `index.html`, `app.js`, `app.css` | The page: the camera you can turn, the mouse, finger or keyboard, the lamp you can drag, and the words beside it. The 3D page shell is `/math/labs/lab3d.css`. |
| `engine.test.mjs`, `clay.test.mjs` | Node tests (59). |
| `browser.cjs` | The browser check (below). |

The Languages landing page (`../index.html`, `../languages.css`) and the offline worker (`../sw.js`, `../offline.js`) are the section's own.

`engine.js` and `clay.js` have no browser or three.js dependency. `tablet.js` and `desk.js` import only `three` and work on r160 (the copy
the site already vendors for the optics lab, loaded with the import map on the page) and r187 (the HUD). None of them uses the network or
storage.

## Controls

On the page: click or tap the clay to press the chosen wedge; drag to look; zoom out to find the lamp and drag it, or use the two sliders.
Keyboard: `1`–`4` choose a wedge, arrow keys move the stylus (Shift for bigger steps), Enter or Space presses, Backspace undoes, `A` `D`
`W` `S` move the lamp. The tablet takes the Tab key and shows an outline; a sentence under the controls says how many wedges of each kind
are in the clay.

In the HUD: the trigger (on release) presses, the grip carries the lamp to the hand, the left stick swings it, `A`/`X` or `H` clears the HUD
for a closer look, and "Leave the scene" goes back.

## Checks

```
node --test languages/cuneiform/engine.test.mjs languages/cuneiform/clay.test.mjs        # 59 tests

python3 -m http.server 8000 --bind 127.0.0.1 &                                            # from the repository root
CUNEIFORM_PLAYWRIGHT=/path/to/node_modules/playwright node languages/cuneiform/browser.cjs
# CUNEIFORM_BASE=http://127.0.0.1:9000 if the server is somewhere else
```

The node tests cover: the four wedges' shapes; the light in words (eight sides and four heights); base 60 (every number the lab can ask
for has a teacher's row that reads back as that number, fits on the face with a margin, keeps the tens left of the ones and the two groups
a clear gap apart); reading a tablet (the order of pressing and a small wobble do not matter, any tidy layout counts, an empty tablet, a
wedge that is not a number wedge, tens on the wrong side, too many wedges, three groups, and two groups with no gap are each explained);
checking what was written or read (the right answer with its reason, and the usual slips: 83 written as one group, tens and ones swapped,
two groups read side by side); the copy matcher (a close copy matches, a far one does not, the kind must match, a missing and an extra
wedge are both reported); the choice lists (four different numbers, the right one among them, the usual slips included, the same seed the
same list); the session (eight steps, a task is not left until solved or skipped, every task has what the page and the HUD need, and no
sentence a learner reads is longer than 30 words); and the clay (a wedge is as deep as a stylus corner goes at its head and shallows to
nothing along its tail, its two sides face opposite ways, which is what the light catches, untouched clay keeps its normals straight up,
the other wedges point where they should, pressing again changes nothing, undo restores smooth clay, a shallow press is as shallow as
asked, and wedges at the edge are cut off, not wrapped).

The browser check, in Chromium, plays a whole session by mouse at desktop width and by finger at phone width (360 px), pressing real
pointer events on the 3D clay at the screen position of each point: every step and task, a deliberate miss in each kind of task, Undo, and
"Start again". It also checks: skipping through every task; the keyboard alone (Tab reaches the tablet, wedges, Backspace, the lamp keys);
dragging the lamp (and that it neither turns the view nor presses the clay) and turning the view by dragging the room; the sliders and the
reset; reduced motion; a page where WebGL is blocked; offline use after one visit; the links from the home page card to Languages to the
lab; no request leaves the site; and that a light from the side makes the hidden number show (the spread of light on the clay is about four
times larger than under a light from above). The site smooths its scrolling, which stops a test from scrolling to a button, so the check
turns that off in the page it opens.

Accessibility was also run with axe-core, at desktop and phone width, on the Languages landing page and on the lab in eight states (first
step, a miss, reading, a wrong and a right answer, the hidden number, all done, "For grown-ups" open). It found one problem, the shared
footer link relying on colour alone, which the lab's style sheet now fixes as the math labs do; after that there were no violations. That
run is not part of the repository.

`?debug` on the lab page (for example `/languages/cuneiform/?debug`) exposes `window.__cu` (the desk, the camera, the session) for the browser
check. Without it the hook does not exist.

## Used by the HUD

The CombOS repository's HUD (`hivelens/js/academy/scenes/`) builds the desk from `engine.js`, `clay.js`, `tablet.js` and `desk.js` as they
are here. It copies them into `scenes/vendor/languages/cuneiform/` with `hivelens/tools/academy-pages/sync-scenes.mjs`, which records the
commit and each file's SHA-256 in `lock.json`; a check fails if a pinned copy differs. After a change to any of those four files, pin it
again there (`node hivelens/tools/academy-pages/sync-scenes.mjs <this checkout> --desk-commit <commit>`) or the HUD keeps the old desk.

## What has not been done

- **No Assyriologist has checked the wedges, the numbers or the wording.** The tables here follow teaching pages and museum pages found by
  search; several were read as search summaries and not in full, so check any detail before relying on it.
- **It has not been tried with learners**, and nobody has measured whether pressing wedges teaches the script better than a page does. The
  evidence on immersive VR for learning is mixed: a 2019 study found more sense of presence but less learning in a headset than on a
  screen. This lab is a first piece for finding out, not proof that it works.
- **It has not been tried on a real headset or phone by the author**, only in Chromium, in an emulated Quest 3 and at phone width.
- Clay does not push back, a mouse is not a stylus, and a controller only buzzes.
- **No signs yet.** No sign values, no alphabets (Ugaritic is a 30-letter alphabet written in wedges and Old Persian has 36 sound signs,
  both good next steps) and no names. A language lab needs a vetted sign list for one period and place first.
- It is not part of Universal Learning (the six-level guides): there is no `#hive-depth` section on these pages.
- English only. The words are in `engine.js`, `index.html` and `app.js`.

## Sources

Read, in part, as search summaries; see above.

- Teaching pages on cuneiform writing and the base-60 number system (Oracc's *Cuneiform Revealed*, museum education pages).
- Nippur school tablets with a teacher's model and a student's copy (museum and CDLI descriptions).
- Reflectance imaging and raking light for reading tablets (university projects).
- A survey of 3D and virtual-reality visualisation of cuneiform (Keele University repository, 2023).
- Makransky, Terkildsen and Mayer (2019), on presence and learning in immersive VR.

## Privacy

No account, no analytics, nothing sent anywhere and nothing kept: a session lives in the page. The offline worker only stores this
site's own files. The page loads `feedback.js` (the site's feedback button, which makes no request on its own).
