/* Hive Academy dashboard — content. Everything here is SAMPLE / PLACEHOLDER content for a demo. */
window.HA_DATA = (function () {
  var ATLAS_URL = 'https://atlas.codex-hive.com';

  var nav = [
    { id: 'hub',          label: 'Hub',           icon: 'home',          href: '#/hub' },
    { id: 'quests',       label: 'Quests',        icon: 'quests',        href: '#/quests' },
    { id: 'archives',     label: 'Archives',      icon: 'archives',      href: '#/archives' },
    { id: 'atlas',        label: 'Atlas',         icon: 'atlas',         href: ATLAS_URL, external: true },
    { id: 'astra',        label: 'Astra',         icon: 'astra',         href: '#/astra' },
    { id: 'hive-sense',   label: 'Hive Sense',    icon: 'hive-sense',    href: '#/hive-sense' },
    { id: 'rosetta-logos',label: 'Rosetta Logos', icon: 'rosetta-logos', href: '#/rosetta-logos' },
    { id: 'hive-forge',   label: 'Hive Forge',    icon: 'hive-forge',    href: '#/hive-forge' },
    { id: 'ero',          label: 'ERO',           icon: 'ero',           href: '#/ero' },
    { id: 'hive-chronos', label: 'Hive Chronos',  icon: 'hive-chronos',  href: '#/hive-chronos' }
  ];

  // Placeholder module pages. Descriptions are generic placeholders, not product specs.
  var modules = {
    archives:      { title: 'Archives',      blurb: 'A future home for saved lessons, notes and sources you have collected along the way.', bullets: ['Saved lessons and bookmarks', 'Your notes, in one place', 'Source lists for each subject'] },
    astra:         { title: 'Astra',         blurb: 'A future module for looking up and exploring — a window out to the wider world.', bullets: ['Guided exploration', 'Featured discoveries', 'Starting points for new paths'] },
    'hive-sense':  { title: 'Hive Sense',    blurb: 'A future module that helps you notice connections between the things you are learning.', bullets: ['Connections between subjects', 'Suggested next steps', 'Progress at a glance'] },
    'rosetta-logos':{ title: 'Rosetta Logos',blurb: 'A future module for words, languages and meaning.', bullets: ['Word study', 'Reading helps', 'Practice in small steps'] },
    'hive-forge':  { title: 'Hive Forge',    blurb: 'A future module for making things — projects, builds and creations.', bullets: ['Project ideas', 'Step-by-step builds', 'Show what you made'] },
    ero:           { title: 'ERO',           blurb: 'A placeholder page. Its purpose will be filled in by the Codex Hive team.', bullets: ['Details coming soon'] },
    'hive-chronos':{ title: 'Hive Chronos',  blurb: 'A future module for time — timelines and how events fit together.', bullets: ['Timelines', 'Then-and-now comparisons', 'Dates at a glance'] }
  };

  var subjects = [
    { id: 'history', label: 'History', icon: 'history', blurb: 'Sample path: learn how to read the past — timelines, sources and maps.',
      lessons: [
        { id: 'history-1', title: 'How to read a timeline', mins: 10, desc: 'Order events, spot gaps, and see how things connect.' },
        { id: 'history-2', title: 'Primary and secondary sources', mins: 12, desc: 'Tell apart what was written then from what was written later.' },
        { id: 'history-3', title: 'Maps through time', mins: 15, desc: 'Compare maps and notice what changed.' }
      ],
      quest: { title: 'Build your first timeline', desc: 'Pick any five events and arrange them in order with a short note on each.' } },
    { id: 'scripture', label: 'Scripture', icon: 'scripture', blurb: 'Sample path: read carefully, in context, and see the places on the map.',
      lessons: [
        { id: 'scripture-1', title: 'Reading a passage in context', mins: 12, desc: 'Look at what comes before and after before drawing a conclusion.' },
        { id: 'scripture-2', title: 'Cross-checking with other passages', mins: 14, desc: 'Practice following references and comparing them.' },
        { id: 'scripture-3', title: 'Places and journeys on the map', mins: 15, desc: 'Find a location on the Scripture Atlas and follow a route.', atlas: true }
      ],
      quest: { title: 'Trace a journey', desc: 'Choose a journey and follow it stop by stop on the Atlas.', atlas: true } },
    { id: 'science', label: 'Science', icon: 'science', blurb: 'Sample path: ask questions, test them, and learn from the result.',
      lessons: [
        { id: 'science-1', title: 'The scientific method in five steps', mins: 10, desc: 'Question, guess, test, record, conclude.' },
        { id: 'science-2', title: 'Measuring and units', mins: 12, desc: 'Why a good measurement needs a number and a unit.' },
        { id: 'science-3', title: 'Forces you can feel', mins: 14, desc: 'Push, pull, friction and gravity with everyday objects.' }
      ],
      quest: { title: 'Run a kitchen-table experiment', desc: 'Change one thing, keep the rest the same, and record what happens.' } },
    { id: 'mathematics', label: 'Mathematics', icon: 'mathematics', blurb: 'Sample path: patterns, numbers and shapes.',
      lessons: [
        { id: 'math-1', title: 'Patterns and number sense', mins: 10, desc: 'Spot the rule behind a sequence.' },
        { id: 'math-2', title: 'Fractions on a number line', mins: 12, desc: 'See halves, thirds and quarters as distances.' },
        { id: 'math-3', title: 'Shapes and symmetry', mins: 12, desc: 'Fold, flip and turn shapes to find symmetry.' }
      ],
      quest: { title: 'Measure a circle', desc: 'Wrap a string around a round object and compare it to its width.' } },
    { id: 'languages', label: 'Languages', icon: 'languages', blurb: 'Sample path: words, writing and how languages connect.',
      lessons: [
        { id: 'lang-1', title: 'Alphabets and writing systems', mins: 10, desc: 'Compare how different scripts write sounds and ideas.' },
        { id: 'lang-2', title: 'Greetings around the world', mins: 8, desc: 'Learn to say hello in a few languages.' },
        { id: 'lang-3', title: 'Word roots and families', mins: 12, desc: 'Find the small parts that build bigger words.' }
      ],
      quest: { title: 'Learn ten new words', desc: 'Pick a language and practise ten words over a week.' } },
    { id: 'creation-life', label: 'Creation & Life', icon: 'creation-life', blurb: 'Sample path: look closely at living things and the world around you.',
      lessons: [
        { id: 'life-1', title: 'From seed to sprout', mins: 10, desc: 'Watch what a seed needs to grow.' },
        { id: 'life-2', title: 'Habitats and food webs', mins: 14, desc: 'Who eats what, and where they live.' },
        { id: 'life-3', title: 'Observing like a naturalist', mins: 12, desc: 'Sketch, label and record what you see outdoors.' }
      ],
      quest: { title: 'Keep a seven-day nature log', desc: 'Spend five minutes a day noticing one plant or animal.' } }
  ];

  var quest = {
    id: 'foundations',
    title: 'The Foundations',
    tagline: 'Begin your journey at Hive Academy.',
    desc: 'Your first quest introduces the Academy: meet the hub, look around, and choose the path you want to start on. Three short steps.',
    stepXp: 1000,
    bonusXp: 5000,
    steps: [
      { id: 's1', label: 'Attend the Welcome Briefing', detail: 'A short orientation to how the Academy works. (Sample briefing — no live session.)' },
      { id: 's2', label: 'Explore the Discovery Hub', detail: 'Look around the hub: the menu on the left, your quest on the right, subjects along the bottom.' },
      { id: 's3', label: 'Choose a Subject Path', detail: 'Open any subject from the bar at the bottom and pick a lesson to start with.', link: '#/subject/history' }
    ]
  };

  var otherQuests = [
    { title: 'Your First Lesson', desc: 'Complete any sample lesson from a subject path.', locked: true },
    { title: 'Map Explorer', desc: 'Visit the Scripture Atlas and find a place on the globe.', locked: true },
    { title: 'Week One Streak', desc: 'Return to the Academy on seven different days.', locked: true }
  ];

  var notifications = [
    { id: 'n1', title: 'Welcome to Hive Academy', text: 'Your Explorer profile is ready. Start with The Foundations.', when: 'Sample' },
    { id: 'n2', title: 'New: sample lessons', text: 'Each subject now has three sample lessons you can try.', when: 'Sample' },
    { id: 'n3', title: 'Atlas is open', text: 'The Scripture Atlas is available from the menu.', when: 'Sample' }
  ];
  var messages = [
    { id: 'm1', title: 'Welcome briefing', text: 'A sample message: this is where invitations and notes will show up.', when: 'Sample' },
    { id: 'm2', title: 'Weekly digest', text: 'A sample message: a short summary of what you did this week.', when: 'Sample' }
  ];

  return { ATLAS_URL: ATLAS_URL, nav: nav, modules: modules, subjects: subjects, quest: quest, otherQuests: otherQuests, notifications: notifications, messages: messages,
           BASE_LEVEL: 27, BASE_XP: 42350, LEVEL_CAP: 50000, LESSON_XP: 200 };
})();
