/* Picture from Noise: a tiny picture machine that shows how image makers work.
   It starts from a screen of random coloured dots ("noise") and removes a little of the noise at each step, so the picture
   appears. The words you give it steer which picture appears, and the random start decides the details.
   No DOM and no network, so the page and the tests use exactly the same rules.
   HONEST NOTE: a real image maker learned its patterns from millions of pictures. This toy uses small recipes written by hand,
   so every step can be seen. What it shows is the way of working: noise in, a little cleaning at each step, words steering,
   and a random start that makes every picture different. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HiveNoise = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var W = 64, H = 40;                // the picture is W x H squares of colour

  function rngOf(seed) { // small seeded generator (mulberry32), so a start number always gives the same picture
    var a = (Number(seed) >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v) { return v < 0 ? 0 : v > 255 ? 255 : Math.round(v); }
  function mixC(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function scaleC(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }

  /* ---- what the machine can draw: a time of day, a place, and clouds ---- */
  var TIMES = ['dawn', 'day', 'sunset', 'night'];
  var PLACES = ['sea', 'hills', 'desert', 'city'];
  var PAL = {
    dawn:   { top: [96, 112, 180], hor: [255, 198, 162], sun: [255, 242, 196], sunY: 0.82, sunR: 4, amb: 0.95, cloud: [255, 226, 214] },
    day:    { top: [48, 130, 224], hor: [198, 230, 255], sun: [255, 249, 204], sunY: 0.28, sunR: 3.5, amb: 1.0, cloud: [252, 252, 255] },
    sunset: { top: [60, 42, 112], hor: [255, 150, 72], sun: [255, 214, 112], sunY: 0.84, sunR: 5, amb: 0.82, cloud: [255, 178, 150] },
    night:  { top: [6, 10, 36], hor: [32, 44, 96], sun: [240, 240, 228], sunY: 0.30, sunR: 3, amb: 0.42, cloud: [62, 72, 116] }
  };
  var HORIZON = { sea: 26, hills: 28, desert: 27, city: 31 };

  function blank() { var a = []; for (var i = 0; i < W * H * 3; i++) a.push(0); return a; }
  function setPx(img, x, y, c) {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    var i = (y * W + x) * 3; img[i] = clamp(c[0]); img[i + 1] = clamp(c[1]); img[i + 2] = clamp(c[2]);
  }
  function getPx(img, x, y) { var i = (y * W + x) * 3; return [img[i], img[i + 1], img[i + 2]]; }
  function blendPx(img, x, y, c, a) { if (x < 0 || x >= W || y < 0 || y >= H || a <= 0) return; setPx(img, x, y, mixC(getPx(img, x, y), c, Math.min(1, a))); }

  /* the picture the machine is heading for, for a time, a place, clouds and a start number.
     build() also says a few things about the picture (where the sun is, how many clouds), so it can be put into words. */
  function build(o) {
    var time = TIMES.indexOf(o.time) >= 0 ? o.time : 'day';
    var place = PLACES.indexOf(o.place) >= 0 ? o.place : 'hills';
    var rng = rngOf((Number(o.seed) || 1) * 2654435761 + 17);
    var pal = PAL[time], hy = HORIZON[place];
    var img = blank(), x, y, i, k;

    // the sky: bands of colour, darker at the top
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var t = Math.min(1, y / hy);
      t = Math.floor(t * 9) / 9;
      setPx(img, x, y, mixC(pal.top, pal.hor, Math.pow(t, 1.3)));
    }
    // stars on a night sky
    if (time === 'night') {
      for (k = 0; k < 46; k++) { var sx0 = Math.floor(rng() * W), sy0 = Math.floor(rng() * (hy - 4)); setPx(img, sx0, sy0, scaleC([255, 255, 240], 0.55 + rng() * 0.45)); }
    }
    // the sun (or the moon) and its glow
    var sunX = Math.round(10 + rng() * (W - 20)), cloudCount = 0;
    var sunY = Math.round(hy * pal.sunY + (rng() - 0.5) * 3);
    var R = pal.sunR;
    for (y = 0; y < hy; y++) for (x = 0; x < W; x++) {
      var d = Math.sqrt((x - sunX) * (x - sunX) + (y - sunY) * (y - sunY));
      if (d <= R) setPx(img, x, y, pal.sun);
      else if (d < R * 3) blendPx(img, x, y, pal.sun, Math.pow(1 - (d - R) / (R * 2), 2) * 0.5);
    }
    if (time === 'night') { // the moon has a dark bite so it looks like a moon
      for (y = 0; y < hy; y++) for (x = 0; x < W; x++) { var dm = Math.sqrt((x - sunX - 2) * (x - sunX - 2) + (y - sunY + 1) * (y - sunY + 1)); if (dm <= R - 0.5 && Math.sqrt((x - sunX) * (x - sunX) + (y - sunY) * (y - sunY)) <= R) setPx(img, x, y, mixC(pal.top, pal.hor, 0.35)); }
    }
    // clouds
    if (o.clouds) {
      var n = 3 + Math.floor(rng() * 3);
      cloudCount = n;
      for (k = 0; k < n; k++) {
        var cx = Math.floor(rng() * W), cy = 3 + Math.floor(rng() * Math.max(4, hy - 12)), w = 7 + Math.floor(rng() * 9);
        for (var part = 0; part < 4; part++) {
          var px = cx + Math.round((part - 1.5) * w / 4), rw = w / 3 + rng() * 2.5, rh = 1.6 + rng() * 1.4, py = cy - (part === 1 || part === 2 ? 1 : 0);
          for (y = Math.floor(py - rh - 1); y <= Math.ceil(py + rh + 1); y++) for (x = Math.floor(px - rw - 1); x <= Math.ceil(px + rw + 1); x++) {
            var e = ((x - px) * (x - px)) / (rw * rw) + ((y - py) * (y - py)) / (rh * rh);
            if (e <= 1) setPx(img, x, y, y > py + rh * 0.35 ? scaleC(pal.cloud, 0.86) : pal.cloud);
          }
        }
      }
    }
    var amb = pal.amb, skyLow = pal.hor;

    if (place === 'sea') {
      for (y = hy; y < H; y++) {
        var tw = (y - hy) / (H - hy);
        var water = mixC(scaleC(skyLow, 0.78 * (time === 'night' ? 1.2 : 1)), scaleC([14, 48, 120], amb + 0.1), Math.min(1, tw * 1.1));
        for (x = 0; x < W; x++) setPx(img, x, y, water);
      }
      for (k = 0; k < 90; k++) { // little waves
        var wx = Math.floor(rng() * W), wy = hy + 1 + Math.floor(rng() * (H - hy - 1)), len = 2 + Math.floor(rng() * 4);
        for (i = 0; i < len; i++) blendPx(img, wx + i, wy, time === 'night' ? [120, 140, 200] : [230, 240, 255], 0.28);
      }
      for (y = hy; y < H; y++) { // the sun or moon on the water
        var half = 1 + Math.floor((y - hy) * 0.35);
        for (x = sunX - half; x <= sunX + half; x++) if (((x + y) & 1) === 0) blendPx(img, x, y, pal.sun, 0.55 - (y - hy) / (H - hy) * 0.3);
      }
      for (x = 0; x < W; x++) blendPx(img, x, hy, pal.hor, 0.6); // the line where the sea meets the sky
    } else if (place === 'hills') {
      var layers = [
        { base: hy - 7, amp: 4, f: 0.11 + rng() * 0.05, col: mixC(skyLow, [90, 130, 170], 0.55), k: 1 },
        { base: hy - 2, amp: 4, f: 0.14 + rng() * 0.05, col: [54, 128, 78], k: amb },
        { base: hy + 5, amp: 3, f: 0.2 + rng() * 0.06, col: [30, 92, 52], k: amb }
      ];
      layers.forEach(function (L, li) {
        var ph = rng() * 6.28, ph2 = rng() * 6.28;
        for (x = 0; x < W; x++) {
          var top = Math.round(L.base + L.amp * Math.sin(x * L.f + ph) + L.amp * 0.5 * Math.sin(x * L.f * 2.3 + ph2));
          for (y = top; y < H; y++) setPx(img, x, y, scaleC(L.col, L.k * (li === 0 ? 1 : 1 - (y - top) * 0.01)));
        }
      });
      if (time === 'sunset' || time === 'dawn') for (x = 0; x < W; x++) { var tp = 0; for (y = 0; y < H && tp === 0; y++) { if (getPx(img, x, y)[1] < 150 && y > hy - 12) tp = y; } if (tp) blendPx(img, x, tp, pal.hor, 0.5); }
    } else if (place === 'desert') {
      var dl = [
        { base: hy - 3, amp: 3, f: 0.09 + rng() * 0.04, col: mixC([226, 190, 130], skyLow, 0.25), k: amb },
        { base: hy + 3, amp: 3.5, f: 0.07 + rng() * 0.04, col: [214, 168, 100], k: amb },
        { base: hy + 9, amp: 3, f: 0.1 + rng() * 0.04, col: [186, 136, 74], k: amb }
      ];
      var nightSand = [[58, 70, 128], [46, 58, 110], [36, 46, 92]];   // dunes by moonlight are blue, not grey
      dl.forEach(function (L, li) {
        var ph = rng() * 6.28;
        for (x = 0; x < W; x++) {
          var top = Math.round(L.base + L.amp * Math.sin(x * L.f + ph));
          for (y = top; y < H; y++) {
            var shade = (x * L.f + ph) % 6.28 > 3.14 ? 0.9 : 1;
            setPx(img, x, y, time === 'night' ? scaleC(nightSand[li], shade) : scaleC(L.col, L.k * shade));
          }
        }
      });
    } else { // city
      var bx = 0;
      while (bx < W) {
        var bw = 3 + Math.floor(rng() * 4), bh = 6 + Math.floor(rng() * 17), by = H - 6 - bh + 6;
        var shade = 0.7 + rng() * 0.3, body = scaleC(time === 'night' ? [38, 44, 82] : time === 'day' ? [78, 94, 128] : [64, 54, 92], shade * (time === 'night' ? 1 : 1));
        for (x = bx; x < Math.min(W, bx + bw); x++) for (y = by; y < H - 4; y++) setPx(img, x, y, body);
        for (x = bx + 1; x < Math.min(W, bx + bw) - 0; x += 2) for (y = by + 2; y < H - 6; y += 3) {
          var lit = rng();
          var win = time === 'night' ? (lit < 0.5 ? [255, 214, 120] : scaleC(body, 0.8)) : time === 'sunset' ? (lit < 0.3 ? [255, 176, 100] : scaleC(body, 0.85)) : (lit < 0.2 ? mixC(body, [200, 220, 255], 0.5) : scaleC(body, 0.88));
          setPx(img, x, y, win);
        }
        bx += bw + (rng() < 0.35 ? 1 : 0);
      }
      for (y = H - 4; y < H; y++) for (x = 0; x < W; x++) setPx(img, x, y, scaleC([40, 42, 54], time === 'night' ? 0.7 : 1));
    }
    return {
      img: img,
      facts: { body: time === 'night' ? 'moon' : 'sun', side: sunX < 26 ? 'left' : sunX > 38 ? 'right' : 'middle', height: (time === 'day' || time === 'night') ? 'high' : 'low', clouds: cloudCount, sunX: sunX }
    };
  }
  function scene(o) { return build(o).img; }
  function facts(o) { return build(o).facts; }
  function details(o) { // the little things that change with the start number, in words
    var f = facts(o);
    var where = f.side === 'middle' ? 'in the middle' : 'on the ' + f.side;
    return 'The ' + f.body + ' is ' + f.height + ' ' + where + '. ' + (f.clouds ? (f.clouds === 1 ? '1 cloud.' : f.clouds + ' clouds.') : 'No clouds.');
  }

  /* ---- the dots the picture starts as ---- */
  function noise(seed) {
    var rng = rngOf((Number(seed) || 1) * 40503 + 99991), out = [];
    for (var i = 0; i < W * H * 3; i++) out.push(Math.floor(rng() * 256));
    return out;
  }

  /* ---- cleaning step by step ----
     With S steps in all, step 0 is only noise and step S is the finished picture. A few steps leave some noise behind
     (each step is a big jump), and many steps leave almost none. */
  function leftover(S) { return Math.min(0.6, 0.9 / Math.pow(Math.max(1, S), 0.9)); }
  function cleaned(step, S) { return Math.max(0, Math.min(1, step / S)) * (1 - leftover(S)); }   // how much of the picture is there: 0 to 1
  function noiseShare(step, S) { return 1 - cleaned(step, S); }                                  // how much noise is left: 1 to leftover(S)
  function mix(target, nz, step, S) {
    var a = cleaned(step, S), out = [];
    for (var i = 0; i < target.length; i++) out.push(clamp(target[i] * a + nz[i] * (1 - a)));
    return out;
  }
  function error(img, target) { var s = 0; for (var i = 0; i < img.length; i++) s += Math.abs(img[i] - target[i]); return s / img.length / 255; } // how far from the target, 0 to 1

  /* ---- words ----
     The machine knows a few words. Any other word is something it never learned, so it cannot use it.
     (Colour words such as "pink" are left out on purpose, so that "a pink elephant" is not read as a sunrise.) */
  var WORDS = {
    dawn: ['dawn', 'sunrise', 'morning'], day: ['day', 'daytime', 'noon', 'sunny', 'bright', 'afternoon'], sunset: ['sunset', 'evening', 'dusk'], night: ['night', 'midnight', 'moonlit', 'dark', 'starry', 'stars', 'moon'],
    sea: ['sea', 'ocean', 'beach', 'waves', 'water', 'coast'], hills: ['hills', 'hill', 'mountains', 'mountain', 'meadow', 'countryside'], desert: ['desert', 'sand', 'sandy', 'dunes', 'dune'], city: ['city', 'town', 'skyline', 'buildings', 'building', 'street', 'skyscrapers'],
    clouds: ['clouds', 'cloud', 'cloudy']
  };
  var SKIP = ['a', 'an', 'the', 'at', 'in', 'on', 'of', 'with', 'and', 'over', 'by', 'to', 'some', 'near', 'under', 'above', 'is', 'it', 'my', 'for', 'from'];
  var MAX_WORDS = 24;
  function wordKind(w) { var kind = null; Object.keys(WORDS).forEach(function (k) { if (WORDS[k].indexOf(w) >= 0) kind = k; }); return kind; }
  function parsePrompt(text) {
    var words = String(text == null ? '' : text).slice(0, 300).toLowerCase().replace(/[^a-z0-9'À-ɏ\s-]/g, ' ').split(/\s+/).filter(Boolean).slice(0, MAX_WORDS);
    var got = { time: null, place: null }, said = { time: '', place: '' }, clouds = false;
    var known = [], unknown = [], notes = [], seen = {};
    words.forEach(function (w) {
      if (SKIP.indexOf(w) >= 0) return;
      var kind = wordKind(w);
      if (!kind) { if (!seen[w]) { seen[w] = 1; unknown.push(w); } return; }
      if (kind === 'clouds') { clouds = true; known.push(w); return; }
      var slot = TIMES.indexOf(kind) >= 0 ? 'time' : 'place';
      if (got[slot]) { if (got[slot] !== kind) notes.push('It can only draw one ' + (slot === 'time' ? 'time of day' : 'place') + ', so it used "' + said[slot] + '" and left out "' + w + '".'); return; }
      got[slot] = kind; said[slot] = w; known.push(w);
    });
    var assumed = [];
    if (!got.time) assumed.push('time');
    if (!got.place) assumed.push('place');
    return { time: got.time || 'day', place: got.place || 'hills', clouds: clouds, known: known, unknown: unknown, notes: notes, assumed: assumed };
  }

  /* ---- the picture in words (for anyone who cannot see it), and how far along it is ---- */
  var SKY_WORDS = { dawn: 'a pale pink and blue sky', day: 'a bright blue sky', sunset: 'a purple and orange sky', night: 'a dark blue sky with stars' };
  var GROUND_WORDS = { sea: 'the sea below, with small waves and a shimmer on the water', hills: 'green hills below', desert: 'sandy dunes below', city: 'a city skyline below, with small windows' };
  function picture(o) { // the finished picture in words, for anyone who cannot see it
    if (!(o && TIMES.indexOf(o.time) >= 0 && PLACES.indexOf(o.place) >= 0)) return '';
    return 'The picture shows ' + SKY_WORDS[o.time] + ' and ' + GROUND_WORDS[o.place] + '. ' + (o.seed != null ? details(o) : (o.clouds ? 'It has clouds.' : 'It has no clouds.'));
  }
  function describe(o, step, S) { // what is on the screen at this step, for anyone who cannot see it
    var a = cleaned(step, S);
    var final = picture(o);
    var share = Math.round(noiseShare(step, S) * 100);
    if (step <= 0) return 'Step 0: only random coloured dots. There is no picture yet. Noise: 100%.';
    if (a < 0.3) return 'Step ' + step + ' of ' + S + ': mostly noise. You can just see bands of colour starting to show. Noise: ' + share + '%.';
    if (a < 0.7) return 'Step ' + step + ' of ' + S + ': the big shapes are there, covered in speckles. ' + final + ' Noise: ' + share + '%.';
    if (step < S) return 'Step ' + step + ' of ' + S + ': nearly there, with a few speckles left. ' + final + ' Noise: ' + share + '%.';
    return 'Step ' + step + ' of ' + S + ': the picture is finished. ' + final + ' Noise left: ' + share + '%.';
  }
  function howMade(o, seed, S, words) { // a line the learner can copy to say how a picture was made
    return 'Made with a tiny picture machine in Hive Academy. Words: ' + (words && words.length ? words.join(', ') : o.time + ', ' + o.place + (o.clouds ? ', clouds' : '')) + '. Start number: ' + seed + '. Steps: ' + S + '.';
  }

  /* ---- the rounds ----
     In each round the first guess and the first reason below are the right ones. place() then moves them to a different spot
     from round to round, so "always pick the first one" does not work. */
  var STEP_COUNTS = [2, 4, 8, 16, 32];
  var EXPLAIN_LEGEND = 'Which sentence says why?';
  var ROUNDS = [
    {
      id: 'noise', title: 'From noise to picture',
      story: 'A picture machine starts with a screen of random coloured dots. That is called noise. It cleans up the noise a little at a time. Each cleaning is one step.',
      question: 'What will you see about halfway through the steps?',
      guessLegend: 'What does the picture look like halfway?',
      options: [['shapes', 'The big shapes, covered in speckles'], ['nothing', 'Only noise, nothing else'], ['done', 'A finished picture'], ['half', 'Half of the picture finished, and the other half still only noise']], answer: 'shapes',
      tryText: 'Slide the step from 0 to the end. Or press Play. Watch what appears.',
      hint: 'Stop the slider in the middle. Can you see the sky and the ground?',
      explain: [
        ['a', 'Each step takes away some noise from the whole picture. The big shapes show first and the small details come last.', 'Yes. The whole picture gets clearer at once. The sky and the ground come first, and the fine details come last.'],
        ['b', 'The picture stays hidden in the noise until the very last step, and then it jumps into view.', 'It does not jump into view. The picture appears bit by bit. Even halfway you can see the sky and the ground.'],
        ['c', 'The machine cleans one side first, from left to right.', 'It cleans the whole picture at once. Halfway, the left and the right side are equally clear.']
      ], right: 'a'
    },
    {
      id: 'start', title: 'Same words, new start',
      story: 'The words stay the same: "sunset, sea". But each picture starts from its own pile of random noise. The pile has a start number.',
      question: 'You use the same words but a new random start. What will you get?',
      guessLegend: 'Same words, new start: what do you get?',
      options: [['different', 'A different picture, but still a sunset by the sea'], ['same', 'The same picture, because the words are the same'], ['anything', 'Anything at all: it might draw a forest or a city'], ['colour', 'The same picture, only a little different in colour']], answer: 'different',
      tryText: 'Press "New random start" a few times. Then use one start number again.',
      hint: 'Look at the start numbers under the pictures. Then try one of them again.',
      explain: [
        ['a', 'The picture grows out of the noise it starts with. A different pile of noise gives different details. The same pile gives exactly the same picture.', 'Yes. That is why one set of words can give many different pictures. The words say what kind of picture, and the start decides the details.'],
        ['b', 'The words are only a rough idea, so the machine can not do the same thing twice.', 'It can. The same start number gives exactly the same picture. The start is what changes.'],
        ['c', 'The words change a little every time you press the button.', 'The words stay exactly the same. Only the random start changes.']
      ], right: 'a'
    },
    {
      id: 'words', title: 'Steer it with words',
      story: 'The words you give are called a prompt. The machine only knows words it learned. This one knows a few: times of day, places and clouds.',
      question: 'You type "a purple elephant on the sea at sunset". What will this machine draw?',
      guessLegend: 'What will it do with "purple elephant"?',
      options: [['ignore', 'The sea at sunset. It leaves out the words it does not know'], ['elephant', 'A purple elephant on the sea'], ['learn', 'It will learn about elephants right now, and then draw one'], ['purple', 'A purple sea']], answer: 'ignore',
      tryText: 'Make a picture from the words. Look at which words it understood and which it did not. Then change the words.',
      hint: 'Look under the picture: it lists the words it knew and the words it did not know.',
      explain: [
        ['a', 'This machine only knows a few words: times of day, places and clouds. A word it does not know is left out.', 'Yes. A real picture machine knows far more words. But it also has gaps, and it can get things wrong.'],
        ['b', 'The machine learns any new word as soon as you type it.', 'It does not learn while you type. Its learning happened earlier, before you used it.'],
        ['c', 'The machine understands every word and draws it perfectly.', 'This one tells you which words it did not know, so it clearly does not understand every word.']
      ], right: 'a'
    },
    {
      id: 'steps', title: 'How many steps?',
      story: 'Each step cleans away a bit of the noise. You can choose how many steps the machine takes. More steps means more work for the machine.',
      question: 'One machine takes 4 steps. Another takes 32 steps. What is different?',
      guessLegend: 'What is different with more steps?',
      options: [['clean', 'The 32-step picture is cleaner, but it takes more work'], ['same', 'They look the same, but the 32-step one takes longer'], ['fewer', 'The 4-step picture is cleaner, because it is quicker'], ['more', 'The 32-step picture is noisier, because more steps can go wrong']], answer: 'clean',
      tryText: 'Make the picture with different numbers of steps. Compare how much noise is left.',
      hint: 'Look at "Noise left" under each picture.',
      explain: [
        ['a', 'With few steps, each step has to clean a lot at once, so noise is left behind. With many steps, each one cleans a little, more carefully.', 'Yes. Real picture machines make a similar trade: more steps usually give a better picture, and take longer.'],
        ['b', 'Every step adds a little new noise, so more steps means more noise.', 'Steps only take noise away. More steps take it away more carefully.'],
        ['c', 'The number of steps changes which place is drawn.', 'The place comes from the words. The steps change how clean the picture is.']
      ], right: 'a'
    },
    {
      id: 'make', title: 'Make your own',
      story: 'Now make pictures of your own. You choose the words and the start number, and you pick which pictures to keep.',
      question: 'When you make a picture with this machine, which choices are yours?',
      guessLegend: 'Which choices are yours?',
      options: [['mine', 'The words, the start number, and which picture to keep'], ['none', 'None. The machine makes every choice'], ['keep', 'Only which picture to keep'], ['words', 'Only the words']], answer: 'mine',
      tryText: 'Type some words, choose a start number, and make a picture. Keep the ones you like. You can save a picture to your device.',
      hint: 'Try different times of day and places. Add "clouds".',
      explain: [
        ['a', 'You chose the words, the start and which picture to keep. The machine did the cleaning. So when you share a picture, say that a machine helped.', 'Yes. Saying how a picture was made is a good habit with any AI tool.'],
        ['b', 'The machine did everything, so there is nothing to say about how it was made.', 'You made many choices. When you share the picture, say how you made it.'],
        ['c', 'Nobody needs to say anything, because the picture came from random noise.', 'It came from noise, but your words and your choices shaped it. Say that a machine helped.']
      ], right: 'a'
    }
  ];
  // where the right guess and the right reason go in each round (1 = first). They differ from round to round.
  var GUESS_AT = [3, 1, 4, 2, 3], REASON_AT = [2, 3, 1, 3, 2];
  function moveTo(list, isRight, pos) {
    var from = -1;
    list.forEach(function (x, i) { if (isRight(x)) from = i; });
    if (from < 0) return;
    var item = list.splice(from, 1)[0];
    list.splice(Math.min(pos, list.length), 0, item);
  }
  ROUNDS.forEach(function (r, i) {
    moveTo(r.options, function (o) { return o[0] === r.answer; }, GUESS_AT[i] - 1);
    moveTo(r.explain, function (e) { return e[0] === r.right; }, REASON_AT[i] - 1);
  });

  return {
    W: W, H: H, TIMES: TIMES, PLACES: PLACES, STEP_COUNTS: STEP_COUNTS, WORDS: WORDS,
    rngOf: rngOf, scene: scene, facts: facts, details: details, picture: picture, noise: noise, leftover: leftover, cleaned: cleaned, noiseShare: noiseShare, mix: mix, error: error,
    parsePrompt: parsePrompt, describe: describe, howMade: howMade,
    ROUNDS: ROUNDS, EXPLAIN_LEGEND: EXPLAIN_LEGEND
  };
});
