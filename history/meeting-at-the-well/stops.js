/* Meeting at the Well — stop data.
   Add a stop by appending to STOPS. The page reads this file only.
   Scripture strings must match kjv-passages.txt word for word. */

export const STEPS = [
  { id: 'journey', label: 'Journey', short: 'Journey' },
  { id: 'meeting', label: 'Meeting at a well', short: 'Meeting' },
  { id: 'water', label: 'Water drawn', short: 'Water' },
  { id: 'news', label: 'News carried home', short: 'News' },
  { id: 'meal', label: 'Meal and betrothal', short: 'Meal' }
];

export const OPENING = {
  id: 'opening',
  title: 'Meeting at the Well',
  kicker: 'Story thread · Genesis to Revelation',
  lead: 'One well stays with you. Move from meeting to meeting, and watch five steps light up.',
  text: [
    'The Bible tells of people who meet at a well, a fountain, or a place of water. Some of those meetings lead to a marriage. Some do not.',
    'Five steps appear in several of these stories: a journey, a meeting at a well, water drawn, news carried home, and a meal and betrothal. Not every scene has every step. When a step is missing or different, the page says so.',
    'Three kinds of lines stay separate. “What the text says” is Scripture. “A comparison you can check” sets two passages side by side. “Interpretation” is a reading, not a sentence the text itself speaks.'
  ]
};

export const STOPS = [
  {
    id: 'hagar',
    name: 'Hagar',
    title: 'Hagar at the fountain',
    refs: 'Genesis 16:7–14; 21:19',
    passages: ['Genesis 16', 'Genesis 21'],
    scene: { light: 'dawn', lid: false, trough: false, pitcher: false, waterpot: false, bottle: true },
    changed: 'meeting',
    lead: 'Before the wedding journeys, a meeting happens at a fountain in the wilderness.',
    textSays: [
      { ref: 'Genesis 16:6', text: 'But Abram said unto Sarai, Behold, thy maid is in thy hand; do to her as it pleaseth thee. And when Sarai dealt hardly with her, she fled from her face.' },
      { ref: 'Genesis 16:7', text: 'And the angel of the LORD found her by a fountain of water in the wilderness, by the fountain in the way to Shur.' },
      { ref: 'Genesis 16:13', text: 'And she called the name of the LORD that spake unto her, Thou God seest me: for she said, Have I also here looked after him that seeth me?' },
      { ref: 'Genesis 16:14', text: 'Wherefore the well was called Beer-lahai-roi; behold, it is between Kadesh and Bered.' },
      { ref: 'Genesis 21:19', text: 'And God opened her eyes, and she saw a well of water; and she went, and filled the bottle with water, and gave the lad drink.' }
    ],
    steps: {
      journey: { status: 'different', line: 'Hagar fled. Genesis 16:6 says, “she fled from her face.”' },
      meeting: { status: 'here', line: 'Genesis 16:7 says, “And the angel of the LORD found her by a fountain of water in the wilderness, by the fountain in the way to Shur.”' },
      water: { status: 'different', line: 'Genesis 16 does not say she drew water. Later, Genesis 21:19 says she filled the bottle.' },
      news: { status: 'absent', line: 'The text does not say she ran home with news. She is told to return to her mistress.' },
      meal: { status: 'absent', line: 'No meal and no betrothal are told in these verses.' }
    },
    comparison: [
      'Genesis 16:14 names the well Beer-lahai-roi.',
      'Genesis 24:62 says Isaac came from the way of the well Lahai-roi. You can set those two verses side by side.'
    ],
    interpretation: []
  },
  {
    id: 'rebekah',
    name: 'Rebekah',
    title: 'Rebekah at the well',
    refs: 'Genesis 24',
    passages: ['Genesis 24'],
    scene: { light: 'evening', lid: false, trough: true, pitcher: true, waterpot: false, bottle: false },
    changed: 'water',
    lead: 'Abraham’s servant journeys to a well at evening, the time that women go out to draw water.',
    textSays: [
      { ref: 'Genesis 24:10', text: 'And the servant took ten camels of the camels of his master, and departed; for all the goods of his master were in his hand: and he arose, and went to Mesopotamia, unto the city of Nahor.' },
      { ref: 'Genesis 24:11', text: 'And he made his camels to kneel down without the city by a well of water at the time of the evening, even the time that women go out to draw water.' },
      { ref: 'Genesis 24:12', text: 'And he said, O LORD God of my master Abraham, I pray thee, send me good speed this day, and shew kindness unto my master Abraham.' },
      { ref: 'Genesis 24:15', text: 'And it came to pass, before he had done speaking, that, behold, Rebekah came out, who was born to Bethuel, son of Milcah, the wife of Nahor, Abraham’s brother, with her pitcher upon her shoulder.' },
      { ref: 'Genesis 24:18', text: 'And she said, Drink, my lord: and she hasted, and let down her pitcher upon her hand, and gave him drink.' },
      { ref: 'Genesis 24:20', text: 'And she hasted, and emptied her pitcher into the trough, and ran again unto the well to draw water, and drew for all his camels.' },
      { ref: 'Genesis 24:28', text: 'And the damsel ran, and told them of her mother’s house these things.' },
      { ref: 'Genesis 24:54', text: 'And they did eat and drink, he and the men that were with him, and tarried all night; and they rose up in the morning, and he said, Send me away unto my master.' },
      { ref: 'Genesis 24:62', text: 'And Isaac came from the way of the well Lahai-roi; for he dwelt in the south country.' },
      { ref: 'Genesis 24:67', text: 'And Isaac brought her into his mother Sarah’s tent, and took Rebekah, and she became his wife; and he loved her: and Isaac was comforted after his mother’s death.' }
    ],
    steps: {
      journey: { status: 'here', line: 'The servant went to Mesopotamia, unto the city of Nahor (Genesis 24:10). Isaac stays behind.' },
      meeting: { status: 'here', line: 'Rebekah came out with her pitcher, and the servant ran to meet her (Genesis 24:15–17).' },
      water: { status: 'here', line: 'Rebekah drew for all his camels (Genesis 24:20). The text does not say the servant drew.' },
      news: { status: 'here', line: '“And the damsel ran, and told them of her mother’s house these things.” (Genesis 24:28)' },
      meal: { status: 'here', line: 'They did eat and drink (Genesis 24:54). Later Isaac took Rebekah, and she became his wife (Genesis 24:67).' }
    },
    comparison: [
      'Isaac is absent from the well. The servant prays, and Rebekah draws.',
      'When she arrives, Isaac is coming from the way of the well Lahai-roi (Genesis 24:62). That is the well named in Genesis 16:14.'
    ],
    interpretation: [],
    deeper: [
      'The Hebrew word translated “kindness” in Genesis 24:12 and 24:14 is chesed (חֶסֶד).'
    ]
  },
  {
    id: 'rachel',
    name: 'Rachel',
    title: 'Rachel at the well',
    refs: 'Genesis 29:1–28',
    passages: ['Genesis 29'],
    scene: { light: 'day', lid: true, trough: false, pitcher: false, waterpot: false, bottle: false },
    changed: 'meal',
    lead: 'Jacob journeys east, finds a well with a great stone on its mouth, and meets Rachel.',
    textSays: [
      { ref: 'Genesis 29:1', text: 'Then Jacob went on his journey, and came into the land of the people of the east.' },
      { ref: 'Genesis 29:2', text: 'And he looked, and behold a well in the field, and, lo, there were three flocks of sheep lying by it; for out of that well they watered the flocks: and a great stone was upon the well’s mouth.' },
      { ref: 'Genesis 29:9', text: 'And while he yet spake with them, Rachel came with her father’s sheep: for she kept them.' },
      { ref: 'Genesis 29:10', text: 'And it came to pass, when Jacob saw Rachel the daughter of Laban his mother’s brother, and the sheep of Laban his mother’s brother, that Jacob went near, and rolled the stone from the well’s mouth, and watered the flock of Laban his mother’s brother.' },
      { ref: 'Genesis 29:12', text: 'And Jacob told Rachel that he was her father’s brother, and that he was Rebekah’s son: and she ran and told her father.' },
      { ref: 'Genesis 29:20', text: 'And Jacob served seven years for Rachel; and they seemed unto him but a few days, for the love he had to her.' },
      { ref: 'Genesis 29:22', text: 'And Laban gathered together all the men of the place, and made a feast.' },
      { ref: 'Genesis 29:23', text: 'And it came to pass in the evening, that he took Leah his daughter, and brought her to him; and he went in unto her.' },
      { ref: 'Genesis 29:28', text: 'And Jacob did so, and fulfilled her week: and he gave him Rachel his daughter to wife also.' }
    ],
    steps: {
      journey: { status: 'here', line: '“Then Jacob went on his journey, and came into the land of the people of the east.” (Genesis 29:1)' },
      meeting: { status: 'here', line: 'Rachel came with her father’s sheep (Genesis 29:9).' },
      water: { status: 'here', line: 'Jacob rolled the stone from the well’s mouth, and watered the flock (Genesis 29:10).' },
      news: { status: 'here', line: '“she ran and told her father.” (Genesis 29:12)' },
      meal: { status: 'different', line: 'The feast comes later. Laban made a feast (Genesis 29:22). In the morning it was Leah (Genesis 29:25). Rachel was given after that week (Genesis 29:28).' }
    },
    comparison: [
      'In Genesis 24, Rebekah draws for the camels. In Genesis 29:10, Jacob watered the flock.',
      'Rachel runs to tell her father, as Rebekah ran to tell her mother’s house.'
    ],
    interpretation: []
  },
  {
    id: 'zipporah',
    name: 'Zipporah',
    title: 'Zipporah at the well',
    refs: 'Exodus 2:15–22',
    passages: ['Exodus 2'],
    scene: { light: 'day', lid: false, trough: true, pitcher: false, waterpot: false, bottle: false },
    changed: 'water',
    lead: 'Moses flees, sits down by a well, and meets seven daughters who have come to draw.',
    textSays: [
      { ref: 'Exodus 2:15', text: 'Now when Pharaoh heard this thing, he sought to slay Moses. But Moses fled from the face of Pharaoh, and dwelt in the land of Midian: and he sat down by a well.' },
      { ref: 'Exodus 2:16', text: 'Now the priest of Midian had seven daughters: and they came and drew water, and filled the troughs to water their father’s flock.' },
      { ref: 'Exodus 2:17', text: 'And the shepherds came and drove them away: but Moses stood up and helped them, and watered their flock.' },
      { ref: 'Exodus 2:18', text: 'And when they came to Reuel their father, he said, How is it that ye are come so soon to day?' },
      { ref: 'Exodus 2:19', text: 'And they said, An Egyptian delivered us out of the hand of the shepherds, and also drew water enough for us, and watered the flock.' },
      { ref: 'Exodus 2:20', text: 'And he said unto his daughters, And where is he? why is it that ye have left the man? call him, that he may eat bread.' },
      { ref: 'Exodus 2:21', text: 'And Moses was content to dwell with the man: and he gave Moses Zipporah his daughter.' }
    ],
    steps: {
      journey: { status: 'here', line: 'Moses fled, dwelt in Midian, and sat down by a well (Exodus 2:15).' },
      meeting: { status: 'here', line: 'The seven daughters came and drew water (Exodus 2:16).' },
      water: { status: 'different', line: 'The sisters drew first (Exodus 2:16). Then Moses watered their flock (Exodus 2:17).' },
      news: { status: 'here', line: 'They told their father what had happened (Exodus 2:19). He asked why they had left the man (Exodus 2:20).' },
      meal: { status: 'here', line: '“call him, that he may eat bread.” (Exodus 2:20) Then he gave Moses Zipporah his daughter (Exodus 2:21).' }
    },
    comparison: [
      'Exodus 2:16 says the daughters drew water. Exodus 2:17 says Moses watered their flock. Both actions are in the text.',
      'They leave Moses at the well. Their father sends for him to eat.'
    ],
    interpretation: []
  },
  {
    id: 'ruth',
    name: 'Ruth',
    title: 'Ruth in the field',
    refs: 'Ruth 2:8–14',
    passages: ['Ruth 2'],
    scene: { light: 'day', lid: false, trough: false, pitcher: false, waterpot: false, bottle: false, vessels: true },
    changed: 'water',
    lead: 'This meeting is in a harvest field. Water is still part of the kindness shown.',
    textSays: [
      { ref: 'Ruth 2:9', text: 'Let thine eyes be on the field that they do reap, and go thou after them: have I not charged the young men that they shall not touch thee? and when thou art athirst, go unto the vessels, and drink of that which the young men have drawn.' },
      { ref: 'Ruth 2:10', text: 'Then she fell on her face, and bowed herself to the ground, and said unto him, Why have I found grace in thine eyes, that thou shouldest take knowledge of me, seeing I am a stranger?' },
      { ref: 'Ruth 2:11', text: 'And Boaz answered and said unto her, It hath fully been shewed me, all that thou hast done unto thy mother in law since the death of thine husband: and how thou hast left thy father and thy mother, and the land of thy nativity, and art come unto a people which thou knewest not heretofore.' },
      { ref: 'Ruth 2:14', text: 'And Boaz said unto her, At mealtime come thou hither, and eat of the bread, and dip thy morsel in the vinegar. And she sat beside the reapers: and he reached her parched corn, and she did eat, and was sufficed, and left.' }
    ],
    steps: {
      journey: { status: 'different', line: 'Ruth has come to a people she did not know (Ruth 2:11). The scene is a field, not a well.' },
      meeting: { status: 'different', line: 'Boaz speaks with Ruth among the reapers. These verses do not place them at a well.' },
      water: { status: 'different', line: 'Boaz tells her to drink of that which the young men have drawn (Ruth 2:9).' },
      news: { status: 'absent', line: 'These verses do not say she ran home with news.' },
      meal: { status: 'different', line: 'She eats at mealtime (Ruth 2:14). These verses do not tell a betrothal.' }
    },
    comparison: [
      'In Genesis 24, Rebekah draws. In Ruth 2:9, Ruth drinks what the young men have drawn.',
      'A meal is here (Ruth 2:14). The five-step wedding pattern is not complete in this passage.'
    ],
    interpretation: []
  },
  {
    id: 'saul',
    name: 'Saul',
    title: 'Saul and the maidens',
    refs: '1 Samuel 9:11–14',
    passages: ['1 Samuel 9'],
    scene: { light: 'day', lid: false, trough: false, pitcher: true, waterpot: false, bottle: false },
    changed: 'meal',
    lead: 'Saul meets young maidens going out to draw water. No betrothal follows.',
    textSays: [
      { ref: '1 Samuel 9:11', text: 'And as they went up the hill to the city, they found young maidens going out to draw water, and said unto them, Is the seer here?' },
      { ref: '1 Samuel 9:12', text: 'And they answered them, and said, He is; behold, he is before you: make haste now, for he came to day to the city; for there is a sacrifice of the people to day in the high place:' },
      { ref: '1 Samuel 9:13', text: 'As soon as ye be come into the city, ye shall straightway find him, before he go up to the high place to eat: for the people will not eat until he come, because he doth bless the sacrifice; and afterwards they eat that be bidden. Now therefore get you up; for about this time ye shall find him.' },
      { ref: '1 Samuel 9:14', text: 'And they went up into the city: and when they were come into the city, behold, Samuel came out against them, for to go up to the high place.' }
    ],
    steps: {
      journey: { status: 'here', line: 'They went up the hill to the city (1 Samuel 9:11).' },
      meeting: { status: 'here', line: 'They found young maidens going out to draw water (1 Samuel 9:11).' },
      water: { status: 'different', line: 'The maidens are going out to draw. The text does not say they drew for Saul.' },
      news: { status: 'different', line: 'The maidens tell Saul where to find the seer (1 Samuel 9:12). They do not run to a father’s house with wedding news.' },
      meal: { status: 'different', line: 'A meal is near: the people will not eat until the seer comes (1 Samuel 9:13). No betrothal follows.' }
    },
    comparison: [
      'Maidens going out to draw water recalls Genesis 24:11.',
      'The steps of meeting and water appear. The betrothal step does not.'
    ],
    interpretation: []
  },
  {
    id: 'covenant',
    name: 'Love and covenant',
    title: 'The well as love and covenant',
    refs: 'Proverbs 5:15–18; Song of Solomon 4:12–15; Jeremiah 2:2, 13',
    passages: ['Proverbs 5', 'Song of Solomon 4', 'Jeremiah 2'],
    scene: { light: 'evening', lid: false, trough: false, pitcher: false, waterpot: false, bottle: false, garden: true },
    changed: 'meeting',
    lead: 'Here the well is not a roadside meeting. Scripture uses well, fountain, and living water as pictures of love and of the LORD.',
    textSays: [
      { ref: 'Proverbs 5:15', text: 'Drink waters out of thine own cistern, and running waters out of thine own well.' },
      { ref: 'Proverbs 5:18', text: 'Let thy fountain be blessed: and rejoice with the wife of thy youth.' },
      { ref: 'Song of Solomon 4:12', text: 'A garden inclosed is my sister, my spouse; a spring shut up, a fountain sealed.' },
      { ref: 'Song of Solomon 4:15', text: 'A fountain of gardens, a well of living waters, and streams from Lebanon.' },
      { ref: 'Jeremiah 2:2', text: 'Go and cry in the ears of Jerusalem, saying, Thus saith the LORD; I remember thee, the kindness of thy youth, the love of thine espousals, when thou wentest after me in the wilderness, in a land that was not sown.' },
      { ref: 'Jeremiah 2:13', text: 'For my people have committed two evils; they have forsaken me the fountain of living waters, and hewed them out cisterns, broken cisterns, that can hold no water.' }
    ],
    steps: {
      journey: { status: 'different', line: 'Jeremiah 2:2 remembers a walk in the wilderness. These verses are poetry and prophecy, not a travel story to a well.' },
      meeting: { status: 'different', line: 'No one arrives at a well to meet a bride in these verses. The well itself is the picture.' },
      water: { status: 'different', line: 'The call is to drink from one’s own well (Proverbs 5:15). Jeremiah 2:13 speaks of the fountain of living waters.' },
      news: { status: 'absent', line: 'No one runs home with news in these verses.' },
      meal: { status: 'different', line: 'Proverbs 5:18 speaks of the wife of thy youth. Jeremiah 2:2 speaks of the love of thine espousals. No wedding meal is told here.' }
    },
    comparison: [
      'Song of Solomon 4:15 says, “A fountain of gardens, a well of living waters, and streams from Lebanon.”',
      'Jeremiah 2:13 says, “For my people have committed two evils; they have forsaken me the fountain of living waters, and hewed them out cisterns, broken cisterns, that can hold no water.” You can read those two verses together.'
    ],
    interpretation: [
      'These poems invite a reader to hear later well scenes with the language of love and covenant. That is a reading of the pictures, not a new story the verses tell.'
    ]
  },
  {
    id: 'samaritan',
    name: 'The Samaritan woman',
    title: 'Jesus at Jacob’s well',
    refs: 'John 1:1, 14; 3:29; 4:3–42',
    passages: ['John 1', 'John 3', 'John 4'],
    scene: { light: 'noon', lid: false, trough: false, pitcher: false, waterpot: true, bottle: false },
    changed: 'news',
    lead: 'Jesus, wearied with his journey, sits on Jacob’s well. A woman of Samaria comes to draw water.',
    textSays: [
      { ref: 'John 1:1', text: 'In the beginning was the Word, and the Word was with God, and the Word was God.' },
      { ref: 'John 1:14', text: 'And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth.' },
      { ref: 'John 3:29', text: 'He that hath the bride is the bridegroom: but the friend of the bridegroom, which standeth and heareth him, rejoiceth greatly because of the bridegroom’s voice: this my joy therefore is fulfilled.' },
      { ref: 'John 4:6', text: 'Now Jacob’s well was there. Jesus therefore, being wearied with his journey, sat thus on the well: and it was about the sixth hour.' },
      { ref: 'John 4:7', text: 'There cometh a woman of Samaria to draw water: Jesus saith unto her, Give me to drink.' },
      { ref: 'John 4:10', text: 'Jesus answered and said unto her, If thou knewest the gift of God, and who it is that saith to thee, Give me to drink; thou wouldest have asked of him, and he would have given thee living water.' },
      { ref: 'John 4:11', text: 'The woman saith unto him, Sir, thou hast nothing to draw with, and the well is deep: from whence then hast thou that living water?' },
      { ref: 'John 4:12', text: 'Art thou greater than our father Jacob, which gave us the well, and drank thereof himself, and his children, and his cattle?' },
      { ref: 'John 4:18', text: 'For thou hast had five husbands; and he whom thou now hast is not thy husband: in that saidst thou truly.' },
      { ref: 'John 4:28', text: 'The woman then left her waterpot, and went her way into the city, and saith to the men,' },
      { ref: 'John 4:29', text: 'Come, see a man, which told me all things that ever I did: is not this the Christ?' },
      { ref: 'John 4:34', text: 'Jesus saith unto them, My meat is to do the will of him that sent me, and to finish his work.' },
      { ref: 'John 4:40', text: 'So when the Samaritans were come unto him, they besought him that he would tarry with them: and he abode there two days.' }
    ],
    steps: {
      journey: { status: 'here', line: 'John 4:3 says, “He left Judæa, and departed again into Galilee.” John 4:4 says, “And he must needs go through Samaria.” John 4:6 says he was wearied with his journey.' },
      meeting: { status: 'here', line: 'A woman of Samaria comes to draw water. Jesus saith unto her, Give me to drink (John 4:7).' },
      water: { status: 'different', line: 'John 4:7 says, “There cometh a woman of Samaria to draw water: Jesus saith unto her, Give me to drink.” John 4:11 says, “The woman saith unto him, Sir, thou hast nothing to draw with, and the well is deep: from whence then hast thou that living water?” John 4 never says anyone drew.' },
      news: { status: 'here', line: 'She left her waterpot, went into the city, and spoke to the men (John 4:28–29).' },
      meal: { status: 'different', line: 'The disciples ask him to eat. John 4:34 says, “Jesus saith unto them, My meat is to do the will of him that sent me, and to finish his work.” He stays two days (John 4:40). John 4 does not tell a betrothal.' }
    },
    comparison: [
      'This is Jacob’s well (John 4:6). She asks, “Art thou greater than our father Jacob, which gave us the well, and drank thereof himself, and his children, and his cattle?” (John 4:12). Jacob is the man who met Rachel at a well in Genesis 29.',
      'John 3:29, just before this chapter, says, “He that hath the bride is the bridegroom: but the friend of the bridegroom, which standeth and heareth him, rejoiceth greatly because of the bridegroom’s voice: this my joy therefore is fulfilled.”',
      'John 4:18 states the five husbands. The chapter gives no reason for them.'
    ],
    interpretation: [
      'Many people discuss John 4 as a betrothal scene, because earlier well meetings lead toward marriage, and because John 3:29 has just spoken of the bridegroom. John never says that John 4 is a betrothal scene. That reading is interpretation.'
    ]
  },
  {
    id: 'ending',
    name: 'Where it ends',
    title: 'Where the well story ends',
    refs: 'John 19:28, 34; Revelation 19:7–9; 22:17',
    passages: ['John 19', 'Revelation 19', 'Revelation 22'],
    scene: { light: 'dusk', lid: false, trough: false, pitcher: false, waterpot: false, bottle: false, living: true },
    changed: 'meal',
    lead: 'The last stops are not roadside meetings. They speak of thirst, water, and a marriage supper.',
    textSays: [
      { ref: 'John 19:28', text: 'After this, Jesus knowing that all things were now accomplished, that the scripture might be fulfilled, saith, I thirst.' },
      { ref: 'John 19:34', text: 'But one of the soldiers with a spear pierced his side, and forthwith came there out blood and water.' },
      { ref: 'Revelation 19:7', text: 'Let us be glad and rejoice, and give honour to him: for the marriage of the Lamb is come, and his wife hath made herself ready.' },
      { ref: 'Revelation 19:9', text: 'And he saith unto me, Write, Blessed are they which are called unto the marriage supper of the Lamb. And he saith unto me, These are the true sayings of God.' },
      { ref: 'Revelation 22:17', text: 'And the Spirit and the bride say, Come. And let him that heareth say, Come. And let him that is athirst come. And whosoever will, let him take the water of life freely.' }
    ],
    steps: {
      journey: { status: 'absent', line: 'These verses do not tell a journey to a well.' },
      meeting: { status: 'absent', line: 'These verses do not tell a meeting at a well.' },
      water: { status: 'different', line: 'Jesus saith, I thirst (John 19:28). Blood and water come from his side (John 19:34). Revelation 22:17 offers the water of life freely.' },
      news: { status: 'absent', line: 'These verses do not tell someone running home with news.' },
      meal: { status: 'different', line: 'Revelation 19:9 speaks of the marriage supper of the Lamb. This is not a roadside betrothal meal.' }
    },
    comparison: [
      'Earlier scenes offer ordinary water at a well. Revelation 22:17 says, “And the Spirit and the bride say, Come. And let him that heareth say, Come. And let him that is athirst come. And whosoever will, let him take the water of life freely.”',
      'Earlier meals sit beside betrothal stories. Revelation 19:9 names the marriage supper of the Lamb.'
    ],
    interpretation: [
      'A reader may hear these last verses as the far end of the well meetings. That joining of the scenes is interpretation. Each verse still says only what it says.'
    ]
  }
];

export const CLOSE = {
  id: 'close',
  title: 'What to do',
  lead: 'Read these words.',
  quotes: [
    { ref: 'John 7:37', text: 'In the last day, that great day of the feast, Jesus stood and cried, saying, If any man thirst, let him come unto me, and drink.' },
    { ref: 'John 7:38', text: 'He that believeth on me, as the scripture hath said, out of his belly shall flow rivers of living water.' },
    { ref: 'John 7:39', text: '(But this spake he of the Spirit, which they that believe on him should receive: for the Holy Ghost was not yet given; because that Jesus was not yet glorified.)' },
    { ref: 'Acts 2:38', text: 'Then Peter said unto them, Repent, and be baptized every one of you in the name of Jesus Christ for the remission of sins, and ye shall receive the gift of the Holy Ghost.' }
  ]
};

export const SOURCES = {
  scripture: 'Every quotation is from the King James Version, copied word for word from the passage file supplied for this preview.',
  deeper: [
    'The Hebrew word translated “kindness” in Genesis 24:12 and 24:14 is chesed (חֶסֶד).',
    'Robert Alter applied the term “type-scene” to these betrothal stories in The Art of Biblical Narrative (1981), chapter 3. He said he borrowed the term from Homer scholarship, where Walter Arend had used it in 1933. Alter applied it to the Bible; he did not invent the term.'
  ]
};
