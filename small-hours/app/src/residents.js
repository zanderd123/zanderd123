// Content: buildings, hand-written featured residents, and the pools used to
// generate everyone else. Hours run 19.0 (7 PM) → 30.0 (6 AM next day).

export const BUILDINGS = [
  {
    id: 'alder', name: 'The Alder', floors: 6, cols: 4, facade: 'brick',
    wall: '#7b3d2f', trim: '#d8c6a8', roof: 'cornice', fireEscape: true,
    shop: { label: 'LAUNDROMAT', glow: '#8fe3ff' }, seed: 11,
  },
  {
    id: 'marlowe', name: 'Marlowe Court', floors: 7, cols: 3, facade: 'stone',
    wall: '#8d8478', trim: '#efe3cf', roof: 'deco', fireEscape: false,
    shop: { label: 'NOODLES', glow: '#ff8a6b' }, seed: 23,
  },
  {
    id: 'cypress', name: 'No. 9 Cypress', floors: 5, cols: 3, facade: 'stucco',
    wall: '#3f5a6b', trim: '#f2e6d0', roof: 'gable', fireEscape: true,
    shop: { label: 'BOOKS', glow: '#ffd27a' }, seed: 37,
  },
];

// Light kinds and their glow colors.
export const LIGHTS = {
  off: null,
  warm: '#ffc37a',
  lamp: '#ff9f4d',
  cool: '#d6ecff',
  tv: '#7fa8ff',
  party: '#ff6fd8', // hue-cycled at render time
  night: '#ff7a3d', // tiny nightlight
};

export const ACTIVITY_LIGHT = {
  cook: 'warm', read: 'lamp', tv: 'tv', desk: 'cool', guitar: 'lamp',
  plants: 'warm', dance: 'party', sleep: 'off', away: 'off', call: 'warm',
  rock: 'lamp', paint: 'warm',
};

// Featured residents: keyed "buildingId-floorUnit". Each schedule entry is
// [startHour, activity, caption, lightOverride?].
export const FEATURED = {
  'alder-4B': {
    name: 'Mara', age: 31, blurb: 'Line cook. Gets home when the city goes quiet.',
    cat: true,
    schedule: [
      [19, 'away', 'Mara is still on the line at work.'],
      [23.4, 'cook', 'Mara is home, making the ramen she has been thinking about all shift.'],
      [24.6, 'read', 'Mara is reading with her feet up. The cat has claimed her lap.'],
      [25.8, 'sleep', 'Mara is asleep. The cat is not.'],
    ],
  },
  'alder-6A': {
    name: 'June', age: 22, blurb: 'Art student. Critique is on Friday.',
    schedule: [
      [19, 'paint', 'June is painting the view from her window. Again.'],
      [21.8, 'dance', 'June is dancing alone to a song she has played six times.', 'warm'],
      [22.6, 'desk', 'June is writing her artist statement. Deleting it. Writing it again.'],
      [26.4, 'sleep', 'June finally gave up and went to bed.'],
    ],
  },
  'alder-3C': {
    name: 'Theo', age: 38, blurb: 'New dad. Running on cold coffee.',
    schedule: [
      [19, 'rock', 'Theo is rocking the baby, very slowly, so very slowly.'],
      [20.2, 'cook', 'Theo is making pasta one-handed.'],
      [20.9, 'tv', 'Theo is watching a show he will not remember tomorrow.'],
      [22.1, 'sleep', 'The whole apartment is asleep.', 'night'],
      [26.9, 'rock', 'Three a.m. feeding. Theo is whispering the plot of a movie to the baby.'],
      [27.7, 'sleep', 'Back to sleep, everyone.', 'night'],
    ],
  },
  'alder-2A': {
    name: 'Gus', age: 81, blurb: 'Has lived here since 1974.',
    schedule: [
      [19, 'tv', 'Gus is shouting answers at a game show. He is mostly right.'],
      [21, 'sleep', 'Gus is asleep in his chair. Then, eventually, in bed.'],
      [25.2, 'read', 'Gus can\'t sleep. He is rereading old letters from Ruth.'],
      [26.8, 'sleep', 'Gus drifted off with his glasses on.'],
      [28.6, 'plants', 'Gus is watering the tomatoes. First one up, as always.'],
    ],
  },
  'marlowe-5B': {
    name: 'Hana', age: 34, blurb: 'Developer. Her team is in Osaka.',
    schedule: [
      [19, 'cook', 'Hana is making curry rice from her grandmother\'s recipe.'],
      [20.1, 'tv', 'Hana is watching a baking show and judging harshly.'],
      [22, 'desk', 'Hana\'s workday is starting. Her team just said good morning.'],
      [24.8, 'call', 'Hana is on a call, pacing. Someone broke production.'],
      [25.4, 'desk', 'Production is fixed. Hana is writing the post-mortem.'],
      [27.2, 'sleep', 'Hana is asleep. Her laptop is still on the bed.'],
    ],
  },
  'marlowe-3A': {
    name: 'Sol', age: 45, blurb: 'Jazz guitarist. Two gigs a week, three if lucky.',
    schedule: [
      [19, 'away', 'Sol is out playing a gig across town.'],
      [24.2, 'guitar', 'Sol is home and still playing, quietly, for nobody.'],
      [26.5, 'sleep', 'Sol fell asleep holding the guitar.'],
    ],
  },
  'marlowe-7C': {
    name: 'The Rivera sisters', age: 24, blurb: 'Roommates. Loud, beloved.',
    schedule: [
      [19, 'cook', 'The Riveras are cooking for way more people than live here.'],
      [21.2, 'dance', 'Birthday party! Somebody brought a disco ball.'],
      [25.3, 'tv', 'The party is over. Four people are asleep on the couch.'],
      [26.2, 'sleep', 'Quiet, at last.'],
    ],
  },
  'cypress-4A': {
    name: 'Priya', age: 27, blurb: 'ER nurse on nights.',
    schedule: [
      [19, 'plants', 'Priya is watering her plants before her shift.'],
      [19.5, 'cook', 'Priya is packing a lunch she will eat at 2 a.m.'],
      [20.1, 'away', 'Priya is at the hospital.'],
      [29.1, 'cook', 'Priya is home. Eating breakfast that is really dinner.'],
    ],
  },
  'cypress-2B': {
    name: 'Ines', age: 26, blurb: 'Talks to her plants. They are thriving.',
    cat: true,
    schedule: [
      [19, 'plants', 'Ines is repotting a monstera. It has a name. It is Gerald.'],
      [20, 'call', 'Ines is on her weekly two-hour call with her mom.'],
      [22, 'read', 'Ines is reading a mystery novel. She already knows who did it.'],
      [24.1, 'sleep', 'Ines is asleep.'],
    ],
  },
  'cypress-5C': {
    name: 'Mr. & Mrs. Okafor', age: 74, blurb: 'Married 51 years.',
    schedule: [
      [19, 'tv', 'The Okafors are watching the news and disagreeing with it.'],
      [21.3, 'dance', 'The Okafors are slow-dancing in the kitchen to an old record.', 'warm'],
      [22, 'read', 'Mrs. Okafor reads. Mr. Okafor pretends to.'],
      [23, 'sleep', 'Lights out at 11, like always.'],
    ],
  },
};

// Pools for procedurally generated neighbors.
export const NAMES = [
  'Ari', 'Bea', 'Cal', 'Dev', 'Esme', 'Finn', 'Gia', 'Hal', 'Ivo', 'Jo',
  'Kit', 'Lena', 'Milo', 'Nell', 'Omar', 'Pia', 'Quinn', 'Rosa', 'Sami',
  'Tess', 'Uma', 'Vic', 'Wren', 'Yara', 'Zeke', 'Noor', 'Ray', 'Lou',
];

export const LINES = {
  cook: ['{n} is making something with a lot of garlic.', '{n} is stirring a pot and humming.', '{n} is eating cereal over the sink.'],
  read: ['{n} is reading under a blanket.', '{n} is three chapters past bedtime.', '{n} keeps reading the same page.'],
  tv: ['{n} is watching one more episode.', '{n} fell into a nature documentary.', '{n} is rewatching a comfort show.'],
  desk: ['{n} is finishing something due tomorrow.', '{n} is answering emails nobody will read until Monday.', '{n} is doing taxes. Do not disturb.'],
  guitar: ['{n} is learning the same four chords.', '{n} is writing a song about this building.'],
  plants: ['{n} is checking on the basil.', '{n} is misting a fern with great care.'],
  dance: ['{n} is dancing when nobody is watching. (You are watching.)', '{n} is practicing a routine.'],
  sleep: ['{n} is asleep.', '{n} is sound asleep.'],
  away: ['Nobody\'s home.', 'Out for the night.'],
  call: ['{n} is on the phone, laughing.', '{n} is on a long call, pacing.'],
  rock: ['{n} is rocking a baby to sleep.'],
  paint: ['{n} is painting by lamplight.'],
};

// Archetypes generate believable nightly routines.
export const ARCHETYPES = {
  earlyBird: [[19, ['cook', 'tv']], [20.5, ['read', 'tv']], [22, ['sleep']], [28.5, ['cook', 'plants']]],
  nightOwl: [[19, ['away', 'cook']], [21, ['tv', 'desk', 'guitar']], [23.5, ['desk', 'paint', 'read']], [27, ['sleep']]],
  regular: [[19, ['cook', 'away']], [20.5, ['tv', 'call', 'read']], [22.5, ['read', 'tv']], [24, ['sleep']]],
  student: [[19, ['desk', 'away']], [21, ['call', 'tv', 'dance']], [22.5, ['desk']], [26, ['sleep']]],
  outLate: [[19, ['away']], [25.5, ['cook', 'tv']], [26.5, ['sleep']]],
  vacant: [[19, ['away']]],
};

export const SKIN = ['#f1c7a5', '#e0a985', '#c58a63', '#9c6644', '#6f4630', '#4b2f22'];
export const HAIR = ['#2a1b14', '#4a2f1d', '#8a5a2b', '#c89a5a', '#e7d3a8', '#6d6d6d', '#b8432f', '#1b1b2a'];
export const SHIRTS = ['#d9644a', '#4e7fb8', '#e0b04a', '#6aa36f', '#a26ac0', '#e8e0d0', '#2f3a4a', '#c75a7a', '#5fb3b3'];
export const PANTS = ['#2e3542', '#4a3b30', '#5b6b7d', '#2b2b2b', '#6b5a7a', '#7a6248'];
export const WALLS = ['#e8d8bd', '#c9d8c5', '#d9c3c0', '#b9c7d6', '#efe2c8', '#d6cbe0', '#c7b49a', '#a9bfb4', '#e3c9a6'];
