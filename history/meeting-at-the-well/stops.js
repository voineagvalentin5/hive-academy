/* Meeting at the Well — stop data.
   Add a stop by appending to STOPS. The page reads this file only.
   Scripture strings must match kjv-passages.txt word for word.
   A panel has kind: 'panel' and no steps. */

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
    refs: 'Genesis 16:7–14; 21:19; 25:11',
    passages: ['Genesis 16', 'Genesis 21', 'Genesis 25'],
    scene: { light: 'dawn', lid: false, trough: false, pitcher: false, waterpot: false, bottle: true },
    changed: 'meeting',
    lead: 'Before the wedding journeys, a meeting happens at a fountain in the wilderness.',
    textSays: [
      { ref: 'Genesis 16:6', text: 'But Abram said unto Sarai, Behold, thy maid is in thy hand; do to her as it pleaseth thee. And when Sarai dealt hardly with her, she fled from her face.' },
      { ref: 'Genesis 16:7', text: 'And the angel of the LORD found her by a fountain of water in the wilderness, by the fountain in the way to Shur.', key: true },
      { ref: 'Genesis 16:13', text: 'And she called the name of the LORD that spake unto her, Thou God seest me: for she said, Have I also here looked after him that seeth me?', key: true },
      { ref: 'Genesis 16:14', text: 'Wherefore the well was called Beer-lahai-roi; behold, it is between Kadesh and Bered.' },
      { ref: 'Genesis 21:19', text: 'And God opened her eyes, and she saw a well of water; and she went, and filled the bottle with water, and gave the lad drink.', key: true }
    ],
    steps: {
      journey: { status: 'different', line: 'Hagar fled. Genesis 16:6 says, “she fled from her face.”' },
      meeting: { status: 'here', line: 'Genesis 16:7 says, “And the angel of the LORD found her by a fountain of water in the wilderness, by the fountain in the way to Shur.”' },
      water: { status: 'different', line: 'Genesis 16 does not say she drew water. Later, “God opened her eyes, and she saw a well of water”, and she filled the bottle (Genesis 21:19).' },
      news: { status: 'absent', line: 'The text does not say she ran home with news. She is told to return to her mistress.' },
      meal: { status: 'absent', line: 'No meal and no betrothal are told in these verses.' }
    },
    comparison: [
      'Genesis 16:14 names the well Beer-lahai-roi. Genesis 24:62 says, “Isaac came from the way of the well Lahai-roi”. Genesis 25:11 says, “Isaac dwelt by the well Lahai-roi.”',
      'Genesis 21:19 says, “And God opened her eyes, and she saw a well of water”. The verse does not name that well.'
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
      { ref: 'Genesis 24:20', text: 'And she hasted, and emptied her pitcher into the trough, and ran again unto the well to draw water, and drew for all his camels.', key: true },
      { ref: 'Genesis 24:28', text: 'And the damsel ran, and told them of her mother’s house these things.', key: true },
      { ref: 'Genesis 24:33', text: 'And there was set meat before him to eat: but he said, I will not eat, until I have told mine errand. And he said, Speak on.' },
      { ref: 'Genesis 24:54', text: 'And they did eat and drink, he and the men that were with him, and tarried all night; and they rose up in the morning, and he said, Send me away unto my master.' },
      { ref: 'Genesis 24:58', text: 'And they called Rebekah, and said unto her, Wilt thou go with this man? And she said, I will go.' },
      { ref: 'Genesis 24:62', text: 'And Isaac came from the way of the well Lahai-roi; for he dwelt in the south country.' },
      { ref: 'Genesis 24:67', text: 'And Isaac brought her into his mother Sarah’s tent, and took Rebekah, and she became his wife; and he loved her: and Isaac was comforted after his mother’s death.', key: true }
    ],
    steps: {
      journey: { status: 'here', line: 'The servant went to Mesopotamia, unto the city of Nahor (Genesis 24:10). Isaac stays behind.' },
      meeting: { status: 'here', line: 'Rebekah came out with her pitcher, and the servant ran to meet her (Genesis 24:15–17).' },
      water: { status: 'here', line: 'Rebekah drew for all his camels (Genesis 24:20). The text does not say the servant drew.' },
      news: { status: 'here', line: '“And the damsel ran, and told them of her mother’s house these things.” (Genesis 24:28)' },
      meal: { status: 'here', line: 'Meat was set before the servant, but he said, “I will not eat, until I have told mine errand” (Genesis 24:33). After he spoke, they did eat and drink (Genesis 24:54). Later Isaac took Rebekah, and she became his wife (Genesis 24:67).' }
    },
    comparison: [
      'Isaac is absent from the well. The servant prays, and Rebekah draws.',
      'When she arrives, Isaac is coming from the way of the well Lahai-roi (Genesis 24:62). That is the well named in Genesis 16:14.',
      'They asked her, “Wilt thou go with this man? And she said, I will go.” (Genesis 24:58)',
      'Genesis 24 never gives the servant’s name. It calls him “Abraham’s servant” (Genesis 24:34, 52).'
    ],
    interpretation: [],
    deeper: [
      'The Hebrew word translated “kindness” in Genesis 24:12 and 24:14 is chesed (חֶסֶד).'
    ]
  },
  {
    id: 'isaac-wells',
    kind: 'panel',
    after: 'rebekah',
    name: 'Isaac’s wells',
    title: 'Wells fought over, stopped, and dug again',
    refs: 'Genesis 21:25–31; 26:15–33',
    passages: ['Genesis 21', 'Genesis 26'],
    scene: { light: 'day', lid: false, trough: false, pitcher: false, waterpot: false, bottle: false },
    lead: 'Not every well story is a meeting. Some wells are dug, taken, stopped, and dug again.',
    textSays: [
      { ref: 'Genesis 21:25', text: 'And Abraham reproved Abimelech because of a well of water, which Abimelech’s servants had violently taken away.', key: true },
      { ref: 'Genesis 21:30', text: 'And he said, For these seven ewe lambs shalt thou take of my hand, that they may be a witness unto me, that I have digged this well.' },
      { ref: 'Genesis 21:31', text: 'Wherefore he called that place Beer-sheba; because there they sware both of them.' },
      { ref: 'Genesis 26:15', text: 'For all the wells which his father’s servants had digged in the days of Abraham his father, the Philistines had stopped them, and filled them with earth.' },
      { ref: 'Genesis 26:18', text: 'And Isaac digged again the wells of water, which they had digged in the days of Abraham his father; for the Philistines had stopped them after the death of Abraham: and he called their names after the names by which his father had called them.', key: true },
      { ref: 'Genesis 26:19', text: 'And Isaac’s servants digged in the valley, and found there a well of springing water.', key: true },
      { ref: 'Genesis 26:20', text: 'And the herdmen of Gerar did strive with Isaac’s herdmen, saying, The water is ours: and he called the name of the well Esek; because they strove with him.' },
      { ref: 'Genesis 26:21', text: 'And they digged another well, and strove for that also: and he called the name of it Sitnah.' },
      { ref: 'Genesis 26:22', text: 'And he removed from thence, and digged another well; and for that they strove not: and he called the name of it Rehoboth; and he said, For now the LORD hath made room for us, and we shall be fruitful in the land.' },
      { ref: 'Genesis 26:25', text: 'And he builded an altar there, and called upon the name of the LORD, and pitched his tent there: and there Isaac’s servants digged a well.' },
      { ref: 'Genesis 26:30', text: 'And he made them a feast, and they did eat and drink.' },
      { ref: 'Genesis 26:32', text: 'And it came to pass the same day, that Isaac’s servants came, and told him concerning the well which they had digged, and said unto him, We have found water.' },
      { ref: 'Genesis 26:33', text: 'And he called it Shebah: therefore the name of the city is Beer-sheba unto this day.' }
    ],
    comparison: [
      'In Genesis 24 the servant goes to the well, and Isaac is not there. When Rebekah comes, “Isaac came from the way of the well Lahai-roi” (Genesis 24:62).',
      'Later, “Isaac digged again the wells of water, which they had digged in the days of Abraham his father” (Genesis 26:18).',
      'Genesis 26:19 says they “found there a well of springing water.” In Hebrew it reads be’er mayim chayyim, a well of living water. Song of Solomon 4:15 uses the same Hebrew words, mayim chayyim, for “living waters”.',
      'At Beer-sheba there is a feast, but no betrothal: “And he made them a feast, and they did eat and drink.” (Genesis 26:30)'
    ],
    interpretation: [
      'A reader may notice that Isaac, who was not at the well where his bride was found, is the one who digs his father’s wells again. Genesis does not say the two are linked. That link is a reading.'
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
      { ref: 'Genesis 29:10', text: 'And it came to pass, when Jacob saw Rachel the daughter of Laban his mother’s brother, and the sheep of Laban his mother’s brother, that Jacob went near, and rolled the stone from the well’s mouth, and watered the flock of Laban his mother’s brother.', key: true },
      { ref: 'Genesis 29:12', text: 'And Jacob told Rachel that he was her father’s brother, and that he was Rebekah’s son: and she ran and told her father.', key: true },
      { ref: 'Genesis 29:20', text: 'And Jacob served seven years for Rachel; and they seemed unto him but a few days, for the love he had to her.' },
      { ref: 'Genesis 29:22', text: 'And Laban gathered together all the men of the place, and made a feast.' },
      { ref: 'Genesis 29:23', text: 'And it came to pass in the evening, that he took Leah his daughter, and brought her to him; and he went in unto her.' },
      { ref: 'Genesis 29:28', text: 'And Jacob did so, and fulfilled her week: and he gave him Rachel his daughter to wife also.', key: true }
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
      { ref: 'Exodus 2:16', text: 'Now the priest of Midian had seven daughters: and they came and drew water, and filled the troughs to water their father’s flock.', key: true },
      { ref: 'Exodus 2:17', text: 'And the shepherds came and drove them away: but Moses stood up and helped them, and watered their flock.', key: true },
      { ref: 'Exodus 2:18', text: 'And when they came to Reuel their father, he said, How is it that ye are come so soon to day?' },
      { ref: 'Exodus 2:19', text: 'And they said, An Egyptian delivered us out of the hand of the shepherds, and also drew water enough for us, and watered the flock.' },
      { ref: 'Exodus 2:20', text: 'And he said unto his daughters, And where is he? why is it that ye have left the man? call him, that he may eat bread.' },
      { ref: 'Exodus 2:21', text: 'And Moses was content to dwell with the man: and he gave Moses Zipporah his daughter.', key: true }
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
      'Their father asks, “why is it that ye have left the man?” and says, “call him, that he may eat bread.” (Exodus 2:20)'
    ],
    interpretation: []
  },
  {
    id: 'israel-well',
    kind: 'panel',
    after: 'zipporah',
    name: 'Israel',
    title: 'Israel and the LORD at a well',
    refs: 'Numbers 21:16–18; Exodus 17:1–7; Numbers 20:7–11; 1 Corinthians 10:4',
    passages: ['Numbers 21', 'Exodus 17', 'Numbers 20', '1 Corinthians 10'],
    scene: { light: 'day', lid: false, trough: false, pitcher: false, waterpot: false, bottle: false },
    lead: 'In the wilderness, the LORD promised water at a well, and Israel sang to it.',
    textSays: [
      { ref: 'Numbers 21:16', text: 'And from thence they went to Beer: that is the well whereof the LORD spake unto Moses, Gather the people together, and I will give them water.', key: true },
      { ref: 'Numbers 21:17', text: 'Then Israel sang this song, Spring up, O well; sing ye unto it:', key: true },
      { ref: 'Numbers 21:18', text: 'The princes digged the well, the nobles of the people digged it, by the direction of the lawgiver, with their staves. And from the wilderness they went to Mattanah:' },
      { ref: 'Exodus 17:6', text: 'Behold, I will stand before thee there upon the rock in Horeb; and thou shalt smite the rock, and there shall come water out of it, that the people may drink. And Moses did so in the sight of the elders of Israel.' },
      { ref: 'Numbers 20:11', text: 'And Moses lifted up his hand, and with his rod he smote the rock twice: and the water came out abundantly, and the congregation drank, and their beasts also.' },
      { ref: '1 Corinthians 10:4', text: 'And did all drink the same spiritual drink: for they drank of that spiritual Rock that followed them: and that Rock was Christ.', key: true }
    ],
    comparison: [
      'At Horeb the LORD told Moses, “thou shalt smite the rock” (Exodus 17:6). In Numbers 20:8 He said, “speak ye unto the rock before their eyes”, but Moses “smote the rock twice” (Numbers 20:11).',
      'Paul writes, “they drank of that spiritual Rock that followed them: and that Rock was Christ.” (1 Corinthians 10:4)'
    ],
    interpretation: []
  },
  {
    id: 'ruth',
    name: 'Ruth',
    title: 'Ruth in the field',
    refs: 'Ruth 2:8–14, 18–19; 4:13',
    passages: ['Ruth 2', 'Ruth 4'],
    scene: { light: 'day', lid: false, trough: false, pitcher: false, waterpot: false, bottle: false, vessels: true },
    changed: 'water',
    lead: 'This meeting is in a harvest field. Water is still part of the kindness shown.',
    textSays: [
      { ref: 'Ruth 2:9', text: 'Let thine eyes be on the field that they do reap, and go thou after them: have I not charged the young men that they shall not touch thee? and when thou art athirst, go unto the vessels, and drink of that which the young men have drawn.', key: true },
      { ref: 'Ruth 2:10', text: 'Then she fell on her face, and bowed herself to the ground, and said unto him, Why have I found grace in thine eyes, that thou shouldest take knowledge of me, seeing I am a stranger?' },
      { ref: 'Ruth 2:11', text: 'And Boaz answered and said unto her, It hath fully been shewed me, all that thou hast done unto thy mother in law since the death of thine husband: and how thou hast left thy father and thy mother, and the land of thy nativity, and art come unto a people which thou knewest not heretofore.' },
      { ref: 'Ruth 2:14', text: 'And Boaz said unto her, At mealtime come thou hither, and eat of the bread, and dip thy morsel in the vinegar. And she sat beside the reapers: and he reached her parched corn, and she did eat, and was sufficed, and left.', key: true },
      { ref: 'Ruth 2:18', text: 'And she took it up, and went into the city: and her mother in law saw what she had gleaned: and she brought forth, and gave to her that she had reserved after she was sufficed.' },
      { ref: 'Ruth 2:19', text: 'And her mother in law said unto her, Where hast thou gleaned to day? and where wroughtest thou? blessed be he that did take knowledge of thee. And she shewed her mother in law with whom she had wrought, and said, The man’s name with whom I wrought to day is Boaz.', key: true },
      { ref: 'Ruth 4:13', text: 'So Boaz took Ruth, and she was his wife: and when he went in unto her, the LORD gave her conception, and she bare a son.' }
    ],
    steps: {
      journey: { status: 'different', line: 'Ruth has come to a people she did not know (Ruth 2:11). The scene is a field, not a well.' },
      meeting: { status: 'different', line: 'Boaz speaks with Ruth among the reapers. These verses do not place them at a well.' },
      water: { status: 'different', line: 'Boaz tells her to drink of that which the young men have drawn (Ruth 2:9).' },
      news: { status: 'absent', line: 'Ruth 2:8–14 does not say she ran home with news. Later she went into the city, and she told her mother in law, “The man’s name with whom I wrought to day is Boaz.” (Ruth 2:18–19)' },
      meal: { status: 'different', line: 'She eats at mealtime (Ruth 2:14). These verses do not tell a betrothal.' }
    },
    comparison: [
      'In Genesis 24, Rebekah draws. In Ruth 2:9, Ruth drinks what the young men have drawn.',
      'A meal is here (Ruth 2:14). Later, “Boaz took Ruth, and she was his wife” (Ruth 4:13).'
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
      { ref: '1 Samuel 9:11', text: 'And as they went up the hill to the city, they found young maidens going out to draw water, and said unto them, Is the seer here?', key: true },
      { ref: '1 Samuel 9:12', text: 'And they answered them, and said, He is; behold, he is before you: make haste now, for he came to day to the city; for there is a sacrifice of the people to day in the high place:' },
      { ref: '1 Samuel 9:13', text: 'As soon as ye be come into the city, ye shall straightway find him, before he go up to the high place to eat: for the people will not eat until he come, because he doth bless the sacrifice; and afterwards they eat that be bidden. Now therefore get you up; for about this time ye shall find him.', key: true },
      { ref: '1 Samuel 9:14', text: 'And they went up into the city: and when they were come into the city, behold, Samuel came out against them, for to go up to the high place.' }
    ],
    steps: {
      journey: { status: 'here', line: 'They went up the hill to the city (1 Samuel 9:11).' },
      meeting: { status: 'different', line: 'They found young maidens going out to draw water, on the way up to the city (1 Samuel 9:11). No well is named.' },
      water: { status: 'different', line: 'The maidens are going out to draw. The text does not say they drew for Saul.' },
      news: { status: 'different', line: 'The maidens tell Saul where to find the seer (1 Samuel 9:12). They do not run to a father’s house with wedding news.' },
      meal: { status: 'different', line: 'A meal is near: the people will not eat until the seer comes (1 Samuel 9:13). No betrothal follows.' }
    },
    comparison: [
      'Maidens going out to draw water recalls Genesis 24:11.',
      'They meet maidens going out to draw water (1 Samuel 9:11). No betrothal follows.'
    ],
    interpretation: []
  },
  {
    id: 'covenant',
    name: 'Love and covenant',
    title: 'The well as love and covenant',
    refs: 'Proverbs 5:15–18; Song of Solomon 4:12–15; Jeremiah 2:2, 13; 17:13',
    passages: ['Proverbs 5', 'Song of Solomon 4', 'Jeremiah 2', 'Jeremiah 17', 'Isaiah 54', 'Hosea 2', 'Deuteronomy 6', 'John 3', 'John 4', '1 Timothy 3', 'Revelation 21'],
    scene: { light: 'evening', lid: false, trough: false, pitcher: false, waterpot: false, bottle: false, garden: true },
    changed: 'meeting',
    lead: 'Here the well is not a roadside meeting. These verses speak of a well, a cistern, a fountain, and living waters, beside words of love and of the LORD.',
    textSays: [
      { ref: 'Proverbs 5:15', text: 'Drink waters out of thine own cistern, and running waters out of thine own well.', key: true },
      { ref: 'Proverbs 5:18', text: 'Let thy fountain be blessed: and rejoice with the wife of thy youth.' },
      { ref: 'Song of Solomon 4:12', text: 'A garden inclosed is my sister, my spouse; a spring shut up, a fountain sealed.' },
      { ref: 'Song of Solomon 4:15', text: 'A fountain of gardens, a well of living waters, and streams from Lebanon.' },
      { ref: 'Jeremiah 2:2', text: 'Go and cry in the ears of Jerusalem, saying, Thus saith the LORD; I remember thee, the kindness of thy youth, the love of thine espousals, when thou wentest after me in the wilderness, in a land that was not sown.' },
      { ref: 'Jeremiah 2:13', text: 'For my people have committed two evils; they have forsaken me the fountain of living waters, and hewed them out cisterns, broken cisterns, that can hold no water.', key: true },
      { ref: 'Jeremiah 17:13', text: 'O LORD, the hope of Israel, all that forsake thee shall be ashamed, and they that depart from me shall be written in the earth, because they have forsaken the LORD, the fountain of living waters.' },
      { ref: 'Isaiah 54:5', text: 'For thy Maker is thine husband; the LORD of hosts is his name; and thy Redeemer the Holy One of Israel; The God of the whole earth shall he be called.', key: true },
      { ref: 'Hosea 2:19', text: 'And I will betroth thee unto me for ever; yea, I will betroth thee unto me in righteousness, and in judgment, and in lovingkindness, and in mercies.' },
      { ref: 'Hosea 2:20', text: 'I will even betroth thee unto me in faithfulness: and thou shalt know the LORD.' }
    ],
    steps: {
      journey: { status: 'different', line: 'Jeremiah 2:2 remembers a walk in the wilderness. These verses are poetry and prophecy, not a travel story to a well.' },
      meeting: { status: 'different', line: 'No one arrives at a well to meet a bride in these verses. These verses speak of a well, a fountain, and living waters.' },
      water: { status: 'different', line: 'The call is to drink from one’s own well (Proverbs 5:15). Jeremiah 2:13 speaks of the fountain of living waters.' },
      news: { status: 'absent', line: 'No one runs home with news in these verses.' },
      meal: { status: 'different', line: 'Proverbs 5:18 speaks of the wife of thy youth. Jeremiah 2:2 speaks of the love of thine espousals. No wedding meal is told here.' }
    },
    comparison: [
      'Song of Solomon 4:15 says, “A fountain of gardens, a well of living waters, and streams from Lebanon.”',
      'Jeremiah 2:13 says, “For my people have committed two evils; they have forsaken me the fountain of living waters, and hewed them out cisterns, broken cisterns, that can hold no water.” You can read those two verses together.',
      'Isaiah 54:5 says, “For thy Maker is thine husband; the LORD of hosts is his name”. Hosea 2:19 says, “And I will betroth thee unto me for ever”.',
      'Jeremiah 2:13 calls the LORD “the fountain of living waters”, and so does Jeremiah 17:13. John 4:10 records Jesus saying he “would have given thee living water.”',
      'John 3:29 says, “He that hath the bride is the bridegroom”. Revelation 21:9 speaks of “the bride, the Lamb’s wife.”'
    ],
    interpretation: [
      'These verses invite a reader to hear later well scenes with the language of love and covenant. That is a reading, not a new story the verses tell.',
      'The LORD calls Himself “thine husband” (Isaiah 54:5) and “the fountain of living waters” (Jeremiah 2:13). Jesus offers “living water” (John 4:10), and John the Baptist speaks of “the bridegroom” (John 3:29). We read these verses together as speaking of one LORD, who came to the well in the flesh. Scripture says, “Hear, O Israel: The LORD our God is one LORD” (Deuteronomy 6:4), and “God was manifest in the flesh” (1 Timothy 3:16). John 4 does not join these verses for us. Joining them is interpretation.'
    ]
  },
  {
    id: 'words-for-well',
    kind: 'panel',
    after: 'covenant',
    name: 'Words',
    title: 'Well, spring, fountain, pit',
    refs: 'Genesis 16:7, 14; 21:19; 37:24; Proverbs 5:15; Jeremiah 2:13; 38:6; John 4:6, 11–12, 14',
    passages: ['Genesis 16', 'Genesis 21', 'Genesis 37', 'Proverbs 5', 'Jeremiah 2', 'Jeremiah 38', 'John 4'],
    scene: { light: 'evening', lid: false, trough: false, pitcher: false, waterpot: false, bottle: false },
    lead: 'The King James Version uses several English words for water places. The Hebrew and Greek use several words too.',
    textSays: [
      { ref: 'Genesis 37:24', text: 'And they took him, and cast him into a pit: and the pit was empty, there was no water in it.', key: true },
      { ref: 'Jeremiah 38:6', text: 'Then took they Jeremiah, and cast him into the dungeon of Malchiah the son of Hammelech, that was in the court of the prison: and they let down Jeremiah with cords. And in the dungeon there was no water, but mire: so Jeremiah sunk in the mire.', key: true },
      { ref: 'John 4:14', text: 'But whosoever drinketh of the water that I shall give him shall never thirst; but the water that I shall give him shall be in him a well of water springing up into everlasting life.', key: true }
    ],
    comparison: [
      'Well: Hebrew be’er (בְּאֵר), as in “a well of water” (Genesis 21:19) and “the well was called Beer-lahai-roi” (Genesis 16:14).',
      'Fountain or spring: Hebrew ‘ayin (עַיִן), “a fountain of water” (Genesis 16:7). The same Hebrew word also means “eye”, as in “God opened her eyes” (Genesis 21:19).',
      'Fountain: Hebrew ma‘yan (מַעְיָן), “A fountain of gardens” (Song of Solomon 4:15), and maqor (מָקוֹר), “the fountain of living waters” (Jeremiah 2:13).',
      'Pit, cistern, dungeon: Hebrew bor (בּוֹר). Joseph’s pit was bor: “the pit was empty, there was no water in it.” (Genesis 37:24) Jeremiah’s dungeon was bor: “in the dungeon there was no water, but mire” (Jeremiah 38:6).',
      'Proverbs 5:15 uses both: “Drink waters out of thine own cistern, and running waters out of thine own well.” There “cistern” is bor and “well” is be’er.',
      'John 4 uses two Greek words. John 4:6 calls it “Jacob’s well” (pēgē, πηγή, a spring). The woman says, “the well is deep” (John 4:11), and “our father Jacob, which gave us the well” (John 4:12): there the word is phrear (φρέαρ). In John 4:14 the water Jesus gives becomes “a well of water springing up” (pēgē).'
    ],
    interpretation: [
      'A reader may set the empty pit with no water (Genesis 37:24) beside the wells of these meetings, and beside “broken cisterns, that can hold no water” (Jeremiah 2:13). Scripture does not say these are meant to be read together. That is a reading.'
    ]
  },
  {
    id: 'samaritan',
    name: 'The Samaritan woman',
    title: 'Jesus at Jacob’s well',
    refs: 'John 1:1, 14; 3:29; 4:3–42',
    passages: ['John 1', 'John 3', 'John 4', 'Genesis 33', 'Joshua 24'],
    scene: { light: 'noon', lid: false, trough: false, pitcher: false, waterpot: true, bottle: false },
    changed: 'news',
    lead: 'Jesus, wearied with his journey, sits on Jacob’s well. A woman of Samaria comes to draw water.',
    textSays: [
      { ref: 'John 1:1', text: 'In the beginning was the Word, and the Word was with God, and the Word was God.' },
      { ref: 'John 1:14', text: 'And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth.' },
      { ref: 'John 3:29', text: 'He that hath the bride is the bridegroom: but the friend of the bridegroom, which standeth and heareth him, rejoiceth greatly because of the bridegroom’s voice: this my joy therefore is fulfilled.' },
      { ref: 'John 4:6', text: 'Now Jacob’s well was there. Jesus therefore, being wearied with his journey, sat thus on the well: and it was about the sixth hour.', key: true },
      { ref: 'John 4:7', text: 'There cometh a woman of Samaria to draw water: Jesus saith unto her, Give me to drink.', key: true },
      { ref: 'John 4:10', text: 'Jesus answered and said unto her, If thou knewest the gift of God, and who it is that saith to thee, Give me to drink; thou wouldest have asked of him, and he would have given thee living water.' },
      { ref: 'John 4:11', text: 'The woman saith unto him, Sir, thou hast nothing to draw with, and the well is deep: from whence then hast thou that living water?' },
      { ref: 'John 4:12', text: 'Art thou greater than our father Jacob, which gave us the well, and drank thereof himself, and his children, and his cattle?' },
      { ref: 'John 4:18', text: 'For thou hast had five husbands; and he whom thou now hast is not thy husband: in that saidst thou truly.' },
      { ref: 'John 4:28', text: 'The woman then left her waterpot, and went her way into the city, and saith to the men,', key: true },
      { ref: 'John 4:29', text: 'Come, see a man, which told me all things that ever I did: is not this the Christ?' },
      { ref: 'John 4:34', text: 'Jesus saith unto them, My meat is to do the will of him that sent me, and to finish his work.' },
      { ref: 'John 4:39', text: 'And many of the Samaritans of that city believed on him for the saying of the woman, which testified, He told me all that ever I did.' },
      { ref: 'John 4:40', text: 'So when the Samaritans were come unto him, they besought him that he would tarry with them: and he abode there two days.' },
      { ref: 'John 4:42', text: 'And said unto the woman, Now we believe, not because of thy saying: for we have heard him ourselves, and know that this is indeed the Christ, the Saviour of the world.' }
    ],
    steps: {
      journey: { status: 'here', line: 'John 4:3 says, “He left Judæa, and departed again into Galilee.” John 4:4 says, “And he must needs go through Samaria.” John 4:6 says he was wearied with his journey.' },
      meeting: { status: 'here', line: 'A woman of Samaria comes to draw water. Jesus saith unto her, Give me to drink (John 4:7).' },
      water: { status: 'different', line: 'John 4:7 says, “There cometh a woman of Samaria to draw water: Jesus saith unto her, Give me to drink.” John 4:11 says, “The woman saith unto him, Sir, thou hast nothing to draw with, and the well is deep: from whence then hast thou that living water?” John 4 never says anyone drew.' },
      news: { status: 'here', line: 'She left her waterpot, went into the city, and spoke to the men (John 4:28–29). Many of the Samaritans of that city believed on him for her saying (John 4:39). Then they said, “Now we believe, not because of thy saying: for we have heard him ourselves, and know that this is indeed the Christ, the Saviour of the world.” (John 4:42)' },
      meal: { status: 'different', line: 'The disciples ask him to eat. John 4:34 says, “Jesus saith unto them, My meat is to do the will of him that sent me, and to finish his work.” He stays two days (John 4:40). John 4 does not tell a betrothal.' }
    },
    comparison: [
      'This is Jacob’s well (John 4:6). She asks, “Art thou greater than our father Jacob, which gave us the well, and drank thereof himself, and his children, and his cattle?” (John 4:12). Jacob is the man who met Rachel at a well in Genesis 29.',
      'John 3:29, just before this chapter, says, “He that hath the bride is the bridegroom: but the friend of the bridegroom, which standeth and heareth him, rejoiceth greatly because of the bridegroom’s voice: this my joy therefore is fulfilled.”',
      'John 4:18 states the five husbands. The chapter gives no reason for them.',
      'In Genesis 24:33 Abraham’s servant said, “I will not eat, until I have told mine errand.” In John 4:34 Jesus said, “My meat is to do the will of him that sent me, and to finish his work.”'
    ],
    interpretation: [
      'Many people discuss John 4 as a betrothal scene, because earlier well meetings lead toward marriage, and because John 3:29 has just spoken of the bridegroom. John never says that John 4 is a betrothal scene. That reading is interpretation.'
    ],
    deeper: [
      'John 4:5 places the well “near to the parcel of ground that Jacob gave to his son Joseph.” Genesis 33:19 says Jacob “bought a parcel of a field” at the hand of the children of Hamor, and Joshua 24:32 places Joseph’s bones “in a parcel of ground which Jacob bought of the sons of Hamor”. Genesis does not tell of Jacob digging a well there. John 4:12 gives the woman’s words, “our father Jacob, which gave us the well”.'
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
      { ref: 'John 19:28', text: 'After this, Jesus knowing that all things were now accomplished, that the scripture might be fulfilled, saith, I thirst.', key: true },
      { ref: 'John 19:34', text: 'But one of the soldiers with a spear pierced his side, and forthwith came there out blood and water.', key: true },
      { ref: 'Revelation 19:7', text: 'Let us be glad and rejoice, and give honour to him: for the marriage of the Lamb is come, and his wife hath made herself ready.' },
      { ref: 'Revelation 19:9', text: 'And he saith unto me, Write, Blessed are they which are called unto the marriage supper of the Lamb. And he saith unto me, These are the true sayings of God.' },
      { ref: 'Revelation 22:17', text: 'And the Spirit and the bride say, Come. And let him that heareth say, Come. And let him that is athirst come. And whosoever will, let him take the water of life freely.', key: true }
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
