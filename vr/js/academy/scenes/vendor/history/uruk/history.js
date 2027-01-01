// Editorial layer. The city and all stop coordinates stay shared with the Math route.
export const sources=[
 ['The Met · Uruk, the first city','https://www.metmuseum.org/essays/uruk-the-first-city'],
 ['The Met · The origins of writing','https://www.metmuseum.org/essays/the-origins-of-writing'],
 ['The Met · An early grain account','https://www.metmuseum.org/art/collection/search/327385'],
 ['Smarthistory · White Temple at Uruk','https://smarthistory.org/white-temple-and-ziggurat-uruk/']
];
export const historyStops=[
 {
 title:'A city on the plain',source:0,
 story:'Around 3200 BCE, Uruk was one of the largest settlements in the world. Today its ruins lie at Warka in southern Iraq. Look along the water. Imagine arriving with a boat full of clay jars. Who would you meet on the bank?',
 question:'What would a water route make easier for a growing city?',
 choices:['Moving heavy goods','Reading a clay tablet','Making bricks waterproof'],right:0,
 why:'Boats could move bulky supplies between settlements. A landing also brought people into contact with goods and ideas from elsewhere.',
 hint:'Compare carrying a load on foot with floating it on a boat.',
 finding:'Waterways connected settlements.',
 evidence:'Rivers and fertile land supported settlement in the south. This bend, dock and cargo boat are illustrative. They do not locate a specific ancient port.'
 },
 {
 title:'Who controls the water?',source:0,
 story:'On the southern plain, farmers could guide water through channels to reach their crops. Imagine your family farming near the canal entrance. Another family grows barley farther along it. Try moving the gate and watch the water.',
 question:'What problem would both households need to solve together?',
 choices:['Choosing a writing system','Sharing water and maintaining channels','Choosing the temple’s color'],right:1,
 why:'A diversion upstream can affect a neighbor downstream. Clearing silt and agreeing when to use water are examples of work people could share.',
 hint:'Think about what happens downstream if the first farm takes the water.',
 finding:'Irrigation created shared work.',
 evidence:'The two families are imagined. The gate and rapid crop growth demonstrate a principle. They do not establish how Uruk assigned water rights.'
 },
 {
 title:'A house without its people',source:0,
 story:'Many buildings in Uruk were made from mudbrick. When walls collapse, fragments of everyday objects can remain. Inspect the storage jars. A pot can tell us about the craft of making it, but its contents may have disappeared.',
 question:'What would be the strongest clue that a particular jar held barley?',
 choices:['The color of its clay','Its distance from the temple','Barley remains sealed inside'],right:2,
 why:'Plant remains in a secure context can link a container to its contents. Similar-looking containers could have served different purposes.',
 hint:'Which clue comes from the contents themselves?',
 finding:'Context helps explain an object.',
 evidence:'The house and jars are reconstructed. The sealed barley is a hypothetical find, not a discovery reported from this house.'
 },
 {
 title:'Before the alphabet',source:2,
 story:'Some of the earliest writing at Uruk helped people keep accounts. On soft clay, scribes used signs for things and quantities. Compare our practice tablet with a museum example dated about 3100–2900 BCE, slightly later than this scene.',
 question:'What can a grain account preserve after a delivery has left?',
 choices:['A record of goods distributed','The exact voices of the workers','A map of every house'],right:0,
 why:'The museum tablet probably records grain distribution. Written records could outlast the memory of the people who handled a delivery.',
 hint:'Consider what a record keeper needs to check after a delivery.',
 finding:'Early writing preserved accounts.',
 evidence:'The Met identifies the object as an administrative account. The circles and wedges in this model are modern practice symbols, not an ancient text.'
 },
 {
 title:'Above the rooftops',source:3,
 story:'The White Temple stood on a high mudbrick platform. Its light plaster would have stood out against the plain. Look down the stairway, then imagine the people who prepared, carried and laid the bricks.',
 question:'Which inference is best supported by the scale of the platform?',
 choices:['Everyone lived in the temple','The builders coordinated substantial labor','We know each builder’s name'],right:1,
 why:'A structure this large required materials, time and organized work. Architecture alone cannot tell us who each worker was or how they felt about the work.',
 hint:'A large building leaves evidence of effort, even without a list of names.',
 finding:'Monuments preserve evidence of organized labor.',
 evidence:'The sanctuary and elevated platform are archaeologically documented. Our stairs, proportions, white finish and surrounding skyline are interpretive.'
 }
];
export const historyDepths=[
 ['Notice','Find the tallest building. What makes it easy to spot?','The light surface and raised platform make the sanctuary stand out above lower roofs.'],
 ['Describe','Describe a journey from a farm to a scribe’s table.','A farmer gathers grain, a carrier moves it and a record keeper notes the delivery. This is one possible sequence.'],
 ['Explain','Why might neighbors need to agree about a canal?','What one family diverts can affect another. Channels also need shared maintenance.'],
 ['Place in time','Which came first, a scene set around 3200 BCE or an account dated 3100–2900 BCE?','The scene comes first. BCE year numbers get smaller as time moves forward.'],
 ['Compare sources','What can a clay account tell us that a temple foundation cannot?','An account may identify goods and quantities. A foundation preserves the footprint of a structure. Both require interpretation.'],
 ['Evaluate','Could the tablet prove that the temple controlled every exchange?','No. A single record cannot establish citywide control. Compare accounts from other contexts and look for independent evidence.']
];
