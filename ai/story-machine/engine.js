/* Story Machine: a tiny word-picking machine. It reads a short text, counts which word comes after which, and then writes
   by picking one word at a time. No DOM and no network, so the page and the tests use exactly the same rules.
   This is a small, old idea (counting word pairs). Real AI writers learn far more than that, but they also write one
   word (or piece of a word) at a time by picking a likely next one. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HiveStory = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var START = '^';                 // a marker for "the start of a sentence"
  var ENDS = { '.': 1, '!': 1, '?': 1 };
  var MAX_TEXT = 2000;             // the most characters the machine reads from a learner's own text

  var WORD_RE;
  try { WORD_RE = new RegExp("[\\p{L}\\p{N}]+(?:['-][\\p{L}\\p{N}]+)*|[.!?,]", 'gu'); }
  catch (e) { WORD_RE = /[a-z0-9À-ɏ]+(?:['-][a-z0-9À-ɏ]+)*|[.!?,]/g; }

  function tokenize(text) {
    var s = String(text == null ? '' : text).slice(0, MAX_TEXT).toLowerCase().replace(/[‘’]/g, "'");
    return s.match(WORD_RE) || [];
  }

  /* ---- reading: count what comes after one word, and after two words ---- */
  function bump(map, key, next) {
    var row = map[key] || (map[key] = {});
    row[next] = (row[next] || 0) + 1;
  }
  function train(text) {
    var tokens = tokenize(text);
    var sentences = [];
    var cur = [];
    tokens.forEach(function (t) {
      cur.push(t);
      if (ENDS[t]) { sentences.push(cur); cur = []; }
    });
    if (cur.length) { if (cur.length === 1 && cur[0] === ',') cur = []; else { cur.push('.'); sentences.push(cur); } } // a last sentence with no full stop gets one
    var next = {};
    var seen = {};
    var verbatim = {};
    var grams = {};
    var words = 0;
    sentences.forEach(function (s) {
      var seq = [START].concat(s);
      for (var i = 1; i < seq.length; i++) {
        bump(next, seq[i - 1], seq[i]);
        if (i >= 2) bump(next, seq[i - 2] + ' ' + seq[i - 1], seq[i]);
        if (seq[i] !== ',' && !ENDS[seq[i]]) { words++; seen[seq[i]] = 1; }
      }
      verbatim[s.join(' ')] = 1;
      for (var j = 0; j + 4 <= s.length; j++) grams[s.slice(j, j + 4).join(' ')] = 1;
    });
    return { next: next, words: words, unique: Object.keys(seen).length, sentences: sentences.length, verbatim: verbatim, grams: grams, tokens: tokens };
  }

  /* what could come next, most common first (ties in alphabetical order, so the same text always gives the same table) */
  function rows(map, key) {
    var row = map[key];
    if (!row) return [];
    return Object.keys(row).map(function (w) { return [w, row[w]]; }).sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0); });
  }
  /* the words the machine may pick after `seq` (which always starts with the start marker). order = how many words back it looks (1 or 2) */
  function options(model, seq, order) {
    var n = seq.length;
    var r = [];
    if (order >= 2 && n >= 2) r = rows(model.next, seq[n - 2] + ' ' + seq[n - 1]);
    if (!r.length) r = rows(model.next, seq[n - 1]);
    return r;
  }
  /* after one word, for the table in the lesson */
  function after(model, word) { return rows(model.next, word); }

  /* ---- boldness: 0 = always the most common word; more = more willing to pick a rarer one ---- */
  function temperature(boldness) {
    var b = Math.max(0, Math.min(100, Number(boldness) || 0));
    return b <= 0 ? 0 : 0.35 + 1.65 * (b / 100);
  }
  function chances(opts, boldness) { // [[word, count]] -> [[word, chance]] that add up to 1
    if (!opts.length) return [];
    var T = temperature(boldness);
    if (T === 0) return opts.map(function (o, i) { return [o[0], i === 0 ? 1 : 0]; });
    var w = opts.map(function (o) { return Math.pow(o[1], 1 / T); });
    var sum = w.reduce(function (a, b) { return a + b; }, 0);
    return opts.map(function (o, i) { return [o[0], w[i] / sum]; });
  }
  function pick(opts, boldness, rng) {
    var c = chances(opts, boldness);
    if (!c.length) return null;
    var r = (rng ? rng() : Math.random());
    var acc = 0;
    for (var i = 0; i < c.length; i++) { acc += c[i][1]; if (r < acc) return c[i][0]; }
    return c[c.length - 1][0];
  }

  /* ---- writing: one word at a time until the sentence ends ---- */
  function write(model, o) {
    var order = o.order || 1;
    var seq = [START].concat(o.start || []);
    var words = (o.start || []).slice();
    var max = o.maxWords || 24;
    var stuck = false;
    for (var n = 0; n < max; n++) {
      var opts = options(model, seq, order);
      if (!opts.length) {
        if (seq.length > 1) { // the words it was given never appeared in its text: start a fresh sentence instead
          seq = [START]; words = []; stuck = true; continue;
        }
        break;
      }
      var w = pick(opts, o.boldness, o.rng);
      words.push(w); seq.push(w);
      if (ENDS[w]) break;
    }
    if (words.length && !ENDS[words[words.length - 1]]) words.push('.');
    return { words: words, text: join(words), stuck: stuck };
  }
  /* the words as they are shown: capital letters after a full stop, no space before , . ! ? . `i` is the place of the word in the list */
  function pieces(words) {
    var out = [];
    var cap = true;
    words.forEach(function (w, i) {
      if (w === ',' || ENDS[w]) { out.push({ text: w, space: false, i: i }); if (ENDS[w]) cap = true; return; }
      var t = w.replace(/^i(?=$|')/, 'I');
      if (cap) { t = t.charAt(0).toUpperCase() + t.slice(1); cap = false; }
      out.push({ text: t, space: i > 0, i: i });
    });
    return out;
  }
  function join(words) { // "the cat sat ." -> "The cat sat."
    return pieces(words).map(function (p) { return (p.space ? ' ' : '') + p.text; }).join('');
  }

  /* is a sentence exactly one the machine read, and how much of it is copied in runs of four or more words? */
  function isVerbatim(model, words) { return !!model.verbatim[words.join(' ')]; }
  function copiedFlags(model, words) { // true for every word that sits in a run of four or more words the machine read in the same order
    var flags = words.map(function () { return false; });
    for (var i = 0; i + 4 <= words.length; i++) {
      if (model.grams[words.slice(i, i + 4).join(' ')]) { for (var j = i; j < i + 4; j++) flags[j] = true; }
    }
    return flags;
  }
  function copiedShare(model, words) {
    var n = 0; copiedFlags(model, words).forEach(function (f) { if (f) n++; });
    return words.length ? n / words.length : 0;
  }

  /* ---- the stories the machines read ---- */
  var CORPORA = {
    cat: [
      'the cat sat on the mat.', 'the cat sat on the bed.', 'the cat sat on the sofa.', 'the cat sat by the door.', 'the cat sat in the sun.',
      'the cat slept on the mat.', 'the cat slept in the sun.', 'the cat ran to the door.', 'the cat ran to the park.', 'the cat jumped on the bed.',
      'the cat and the dog ran to the park.',
      'the dog sat on the mat.', 'the dog sat by the door.', 'the dog sat in the sun.', 'the dog slept on the bed.', 'the dog slept in the sun.',
      'the dog ran to the park.', 'the dog jumped on the bed.', 'the dog jumped on the sofa.', 'the dog and the cat played in the park.',
      'the sun was warm.', 'the park was big.', 'the bed was soft.', 'the door was open.'
    ].join(' '),
    pirate: [
      'the pirate sailed across the sea.', 'the pirate found a map in a box.', 'the map showed a hidden island.', 'the pirate dug for gold on the island.',
      'the ship sailed through the storm.', 'the ship sailed past the rocks.', 'the ship rocked on the waves.', 'the ship hit a rock.',
      'the crew sang a song on the deck.', 'the crew pulled the ropes.', 'the captain looked at the map.', 'the captain gave the crew some gold.',
      'the crew shouted hooray.', 'the parrot sat on the deck.', 'the parrot said hello to the crew.', 'the gold was in a box on the island.',
      'the island was warm and green.'
    ].join(' '),
    space: [
      'the astronaut flew across the sky.', 'the astronaut found a map of the stars.', 'the map showed a hidden planet.', 'the astronaut looked for rocks on the planet.',
      'the ship flew through the dust.', 'the ship flew past the moon.', 'the ship floated in the dark.', 'the ship landed on the moon.',
      'the crew sang a song in the dark.', 'the crew checked the screens.', 'the captain looked at the map.', 'the captain gave the crew some food.',
      'the crew shouted hooray.', 'the robot sat by the window.', 'the robot said hello to the crew.', 'the rocks were on the planet.',
      'the planet was cold and red.'
    ].join(' '),
    sounds: [
      'the dog makes a loud woof.', 'the cat makes a loud meow.', 'the cow makes a loud moo.',
      'the duck makes a loud quack.', 'the sheep makes a loud baa.', 'the pig makes a loud oink.'
    ].join(' ')
  };
  var SOUNDS = { dog: 'woof', cat: 'meow', cow: 'moo', duck: 'quack', sheep: 'baa', pig: 'oink' };
  /* is a sentence the "sounds" machine wrote true? 'true', 'false', or null when it is not that kind of sentence */
  function soundTruth(words) {
    if (words.length !== 7 || words[0] !== 'the' || words[2] !== 'makes' || words[3] !== 'a' || words[4] !== 'loud' || words[6] !== '.') return null;
    if (!SOUNDS.hasOwnProperty(words[1])) return null;
    return SOUNDS[words[1]] === words[5] ? 'true' : 'false';
  }
  var cache = {};
  function corpusModel(id) { return cache[id] || (cache[id] = train(CORPORA[id])); }

  /* a sample for the "your own words" round */
  var SAMPLE = 'I like to walk to the lake with my dad. We see ducks on the lake. The ducks swim and the fish jump. I like to eat lunch by the lake. My dad likes to read by the lake. We walk home when the sun is low.';
  var MIN_OWN_WORDS = 20;
  function readable(text) { var m = train(text); return m.words >= MIN_OWN_WORDS; }

  /* ---- the rounds: words come from here so the page and the tests agree ---- */
  var EXPLAIN_LEGEND = 'Which sentence says why?';
  var ROUNDS = [
    {
      id: 'count', title: 'Count what comes next',
      story: 'A story machine read these short stories about a cat and a dog. It counted which word came after each word.',
      question: 'After the word "cat", which word did it see most often?',
      guessLegend: 'Which word came most often after "cat"?',
      options: [['sat', 'sat'], ['slept', 'slept'], ['ran', 'ran'], ['flew', 'flew']], answer: 'sat',
      tryText: 'Tap a word to see what came after it in the stories. Then ask the machine what it would pick.',
      hint: 'Tap "cat" and read the bars. A longer bar means the word came more often.',
      explain: [
        ['a', 'The machine counted what came after "cat". "sat" came most often, so "sat" is the most likely next word.', 'Yes. It only counts. It does not know what a cat is.'],
        ['b', 'The machine knows that cats sit, because it has seen real cats.', 'It has never seen a cat. It only read words and counted.'],
        ['c', 'The machine picks any word it likes from the dictionary.', 'It can only pick words that came after "cat" in its stories. "flew" never did.']
      ], right: 'a'
    },
    {
      id: 'choose', title: 'Pick a word',
      story: 'The machine writes one word at a time. You can set how bold it is. Careful means it picks the word it saw most. Bold means it sometimes picks a word it saw less.',
      question: 'You ask for 5 story starts after "the cat". The machine is set to Careful. What do you get?',
      guessLegend: 'What will 5 starts from a Careful machine look like?',
      options: [['same', 'The same start 5 times'], ['different', '5 different starts'], ['dogs', '5 starts about dogs'], ['none', 'Nothing']], answer: 'same',
      tryText: 'Slide to Careful and ask for 5 starts. Then slide to Bold and ask again.',
      hint: 'Careful always takes the most common word. Is there any choice left to make?',
      explain: [
        ['a', 'Careful always picks the most common word, so there is nothing to vary. Bold takes some chances, so the starts change.', 'Yes. Boldness is how willing the machine is to pick a word it saw less often.'],
        ['b', 'Bold makes the machine smarter, so its stories are better.', 'Bold does not add any knowledge. It only takes more chances, so it can also make more odd sentences.'],
        ['c', 'Careful makes the machine forget the stories.', 'It still has every story. It just always takes the most common word.']
      ], right: 'a'
    },
    {
      id: 'memory', title: 'Look back further',
      story: 'Memory is how many words back the machine looks before it picks the next word. So far it looked back 1 word. Now it can look back 2.',
      question: 'What happens when the machine looks back 2 words instead of 1?',
      guessLegend: 'What changes with a longer memory?',
      options: [['sense', 'Its sentences make more sense, but it copies more'], ['less', 'Its sentences make less sense'], ['same', 'Nothing changes'], ['think', 'It starts to think about the story']], answer: 'sense',
      tryText: 'Write 5 sentences with a memory of 1 word. Then write 5 with a memory of 2 words. Look at the words that are copied.',
      hint: 'With 1 word of memory, the machine forgets what came before "the". With 2 words, it can remember more.',
      explain: [
        ['a', 'A longer memory leaves the machine fewer choices, so it follows the stories more closely. That makes more sense, but it also copies more.', 'Yes. With a small text and a long memory, a machine mostly repeats what it read.'],
        ['b', 'A longer memory means the machine understands the story.', 'It still just counts and picks. A longer memory only gives it more words to count with.'],
        ['c', 'A longer memory makes no difference, because the stories are the same.', 'It does make a difference. Look at how many sentences are copied word for word.']
      ], right: 'a'
    },
    {
      id: 'read', title: 'What it read',
      story: 'Two machines read different stories. One read pirate stories. The other read space stories. Both start with the same two words: "the ship".',
      question: 'Will the two machines write the same thing after "the ship"?',
      guessLegend: 'What will the two machines write?',
      options: [['same', 'Yes, they write the same thing'], ['differ', 'No, each one writes like the stories it read'], ['broken', 'No, one of them is broken'], ['cats', 'They both write about cats']], answer: 'differ',
      tryText: 'Write 3 lines with each machine. Both start with "the ship".',
      hint: 'Look at the words each machine read after "the ship".',
      explain: [
        ['a', 'Each machine can only pick words that came after "the ship" in its own stories, so it writes like what it read.', 'Yes. What a machine writes comes from what it read. If its stories leave something out or get it wrong, its writing will too.'],
        ['b', 'The space machine is smarter than the pirate machine.', 'Neither is smarter. They just read different stories.'],
        ['c', 'One machine broke, because machines that work always write the same thing.', 'Both work well. They counted different words, so they write different things.']
      ], right: 'a'
    },
    {
      id: 'true', title: 'Sounds right, is it true?',
      story: 'This machine read six true sentences about animal sounds, like "the cow makes a loud moo." It looks back 2 words.',
      question: 'Can this machine write a sentence that is not true?',
      guessLegend: 'Can the machine write something that is not true?',
      options: [['no', 'No, it only read true sentences'], ['yes', 'Yes, it can mix the words in a new way'], ['check', 'No, it checks the facts first'], ['lie', 'Only if you ask it to lie']], answer: 'yes',
      tryText: 'Ask the machine for a sentence. Say if you think it is true. Then see if you were right.',
      hint: 'Look at the word just before the sound. Does it say which animal it is?',
      explain: [
        ['a', 'The machine picks words that often come next. It never checks if a sentence is true, so it can sound right and be wrong.', 'Yes. Real AI writers read far more, so they are right far more often. But they also pick likely words, so check facts that matter.'],
        ['b', 'The machine was told to lie, so it wrote something false.', 'Nobody told it to lie. It picked words that often come next, and some combinations are false.'],
        ['c', 'When a machine reads enough, it is never wrong.', 'Bigger machines are right more often, but they can still be wrong. They pick likely words, and likely is not the same as true.']
      ], right: 'a'
    },
    {
      id: 'own', title: 'Your own story machine',
      story: 'Now give the machine your own words to read. It forgets them when you leave the page. Please do not type names, addresses or other private things.',
      question: 'You give the machine only a few sentences to read. What will it write?',
      guessLegend: 'What will a machine that read only a few sentences write?',
      options: [['new', 'Brand new ideas it thought of itself'], ['mix', 'Mostly pieces of your sentences, mixed up'], ['facts', 'True facts about your words'], ['nothing', 'Nothing at all']], answer: 'mix',
      tryText: 'Type or paste a few sentences, or use the sample. Teach the machine, then ask it to write. Keep the lines you like.',
      hint: 'The machine can only pick words it read. How many different words did it read?',
      explain: [
        ['a', 'A machine that reads very little can only mix up what it read. Reading a lot gives it far more to mix.', 'Yes. And you are the author: you choose which lines to keep.'],
        ['b', 'The machine thinks up new ideas that are not in your words.', 'It can only pick words it read. A new mix of your words can feel like a new idea, but nothing new comes from the machine.'],
        ['c', 'The machine saves your words and sends them to us.', 'No. Your words stay on your device, and the machine forgets them when you leave the page.']
      ], right: 'a'
    }
  ];

  // Each round is written with the right guess and the right reason first. place() moves them to a different spot
  // from round to round (1 = first), so "always pick the first one" does not work.
  var GUESS_AT = [3, 1, 4, 2, 4, 3], REASON_AT = [2, 3, 1, 3, 1, 2];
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
    START: START, MIN_OWN_WORDS: MIN_OWN_WORDS, MAX_TEXT: MAX_TEXT,
    tokenize: tokenize, train: train, options: options, after: after, rows: rows, temperature: temperature, chances: chances, pick: pick,
    write: write, join: join, pieces: pieces, isVerbatim: isVerbatim, copiedFlags: copiedFlags, copiedShare: copiedShare,
    CORPORA: CORPORA, SOUNDS: SOUNDS, soundTruth: soundTruth, corpusModel: corpusModel, SAMPLE: SAMPLE, readable: readable,
    ROUNDS: ROUNDS, EXPLAIN_LEGEND: EXPLAIN_LEGEND
  };
});
