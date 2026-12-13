// Static seed data for the demo. Real deployments would keep this in a database.
export const MAX_LISTENERS = 12;
export const STARTING_COINS = 120;

export const TAGS = [
  { id: 'just-chat', label: 'Just Chat', color: '#C8FF4D' },
  { id: 'music', label: 'Music', color: '#8B6CFF' },
  { id: 'gaming', label: 'Gaming', color: '#5EE7FF' },
  { id: 'study', label: 'Study', color: '#FFB86B' },
  { id: 'language', label: 'Language', color: '#5EEAD4' },
  { id: 'comedy', label: 'Comedy', color: '#FF7A9C' },
];

export const GIFTS = [
  { id: 'rose', emoji: '🌹', name: 'Rose', cost: 10 },
  { id: 'confetti', emoji: '🎉', name: 'Confetti', cost: 25 },
  { id: 'diamond', emoji: '💎', name: 'Diamond', cost: 50 },
  { id: 'crown', emoji: '👑', name: 'Crown', cost: 100 },
];

const minutesAgo = (minutes) => Date.now() - minutes * 60_000;

// Seed members are simulated listeners. They make the discovery grid feel alive
// and give the chat a little history; they never open a WebRTC connection.
const people = [
  { userId: 'seed-maya', name: 'Maya R.', color: '#C8FF4D' },
  { userId: 'seed-kofi', name: 'Kofi A.', color: '#8B6CFF' },
  { userId: 'seed-nova', name: 'Nova K.', color: '#5EE7FF' },
  { userId: 'seed-rafi', name: 'Rafi M.', color: '#FFB86B' },
  { userId: 'seed-ivy', name: 'Ivy L.', color: '#5EEAD4' },
  { userId: 'seed-jules', name: 'Jules P.', color: '#FF7A9C' },
  { userId: 'seed-sofia', name: 'Sofia D.', color: '#FF9F68' },
  { userId: 'seed-theo', name: 'Theo S.', color: '#9DB4FF' },
  { userId: 'seed-priya', name: 'Priya N.', color: '#F5D76E' },
  { userId: 'seed-marcus', name: 'Marcus T.', color: '#7FE3C4' },
  { userId: 'seed-zara', name: 'Zara H.', color: '#FFC4A8' },
  { userId: 'seed-omar', name: 'Omar F.', color: '#A9B8FF' },
];

const member = (userId) => {
  const person = people.find((p) => p.userId === userId);
  return { userId, name: person?.name ?? 'Someone', color: person?.color ?? '#9A9AAE' };
};

const chat = (id, userId, name, color, text, minutes) => ({
  id,
  type: 'chat',
  userId,
  name,
  color,
  text,
  ts: minutesAgo(minutes),
});

const system = (id, text, minutes) => ({
  id,
  type: 'system',
  text,
  ts: minutesAgo(minutes),
});

export const SEED_ROOMS = [
  {
    id: 'room-lofi',
    name: 'Lo-Fi Lounge',
    tag: 'music',
    description: 'Headphones on. Request a track, or just let the warm static do its thing.',
    hostId: 'seed-kofi',
    createdAt: minutesAgo(60 * 24 * 38),
    members: [
      member('seed-kofi'),
      member('seed-maya'),
      member('seed-nova'),
      member('seed-theo'),
      member('seed-priya'),
    ],
    messages: [
      system('m-lofi-1', 'Kofi started the room', 18),
      chat('m-lofi-2', 'seed-maya', 'Maya R.', '#C8FF4D', 'This bassline is doing something to my nervous system.', 11),
      chat('m-lofi-3', 'seed-theo', 'Theo S.', '#9DB4FF', 'track two of the night, no skips', 6),
    ],
  },
  {
    id: 'room-sunday-reset',
    name: 'Sunday Reset',
    tag: 'just-chat',
    description: 'A soft landing for the week. Share a win, a worry, or the one thing you are letting go.',
    hostId: 'seed-maya',
    createdAt: minutesAgo(60 * 24 * 12),
    members: [
      member('seed-maya'),
      member('seed-sofia'),
      member('seed-zara'),
      member('seed-omar'),
      member('seed-ivy'),
      member('seed-marcus'),
    ],
    messages: [
      system('m-sun-1', 'Maya opened the room', 15),
      chat('m-sun-2', 'seed-sofia', 'Sofia D.', '#FF9F68', 'I finished the first draft of the thing I’ve been circling for weeks.', 9),
      chat('m-sun-3', 'seed-ivy', 'Ivy L.', '#5EEAD4', 'That deserves a glass of something cold.', 4),
    ],
  },
  {
    id: 'room-ranked',
    name: 'Ranked but Happy',
    tag: 'gaming',
    description: 'A casual lobby for people who want good rounds, not sweaty ones. Banter encouraged.',
    hostId: 'seed-nova',
    createdAt: minutesAgo(60 * 24 * 21),
    members: [
      member('seed-nova'),
      member('seed-kofi'),
      member('seed-marcus'),
      member('seed-omar'),
      member('seed-theo'),
    ],
    messages: [
      system('m-rank-1', 'Nova made a room', 12),
      chat('m-rank-2', 'seed-marcus', 'Marcus T.', '#7FE3C4', 'third game — I am done losing, statistically', 7),
      chat('m-rank-3', 'seed-nova', 'Nova K.', '#5EE7FF', 'cry about it, but nicely', 3),
    ],
  },
  {
    id: 'room-bengali',
    name: 'Beginner’s Bengali',
    tag: 'language',
    description: 'A gentle, no-pressure room to practice conversational Bengali. English is allowed.',
    hostId: 'seed-rafi',
    createdAt: minutesAgo(60 * 24 * 7),
    members: [
      member('seed-rafi'),
      member('seed-maya'),
      member('seed-zara'),
      member('seed-sofia'),
    ],
    messages: [
      system('m-ben-1', 'Rafi started a language room', 26),
      chat('m-ben-2', 'seed-rafi', 'Rafi M.', '#FFB86B', 'Whoever wants to try, I am happy to slow down.', 17),
    ],
  },
  {
    id: 'room-study',
    name: 'Late Night Study',
    tag: 'study',
    description: 'Silent co-working with a five-minute check-in. Cameras optional, pressure not.',
    hostId: 'seed-ivy',
    createdAt: minutesAgo(60 * 24 * 5),
    members: [
      member('seed-ivy'),
      member('seed-priya'),
      member('seed-marcus'),
    ],
    messages: [
      system('m-study-1', 'Ivy opened the study room', 34),
      chat('m-study-2', 'seed-ivy', 'Ivy L.', '#5EEAD4', 'Two hours of quiet, then one round of “what are you working on?”', 28),
    ],
  },
  {
    id: 'room-comedy',
    name: 'Comedy Open Mic',
    tag: 'comedy',
    description: 'Three minutes, no heckling. Sign up in the chat, or heckle yourself from the comfort of your couch.',
    hostId: 'seed-jules',
    createdAt: minutesAgo(60 * 24 * 9),
    members: [
      member('seed-jules'),
      member('seed-sofia'),
      member('seed-maya'),
      member('seed-nova'),
      member('seed-theo'),
      member('seed-zara'),
      member('seed-omar'),
      member('seed-marcus'),
    ],
    messages: [
      system('m-com-1', 'Jules opened the stage', 8),
      chat('m-com-2', 'seed-jules', 'Jules P.', '#FF7A9C', 'First slot is open. I will keep the timer kind.', 6),
      chat('m-com-3', 'seed-sofia', 'Sofia D.', '#FF9F68', 'I have a bit about my cat’s new opinion of me', 2),
    ],
  },
  {
    id: 'room-brunch',
    name: 'Weekend Brunch',
    tag: 'just-chat',
    description: 'Sunny-side up, matching mugs, random topics. Come for the company, stay for the pancakes.',
    hostId: 'seed-sofia',
    createdAt: minutesAgo(60 * 24 * 2),
    members: [
      member('seed-sofia'),
      member('seed-maya'),
      member('seed-zara'),
      member('seed-omar'),
      member('seed-rafi'),
      member('seed-priya'),
      member('seed-jules'),
      member('seed-marcus'),
      member('seed-nova'),
      member('seed-kofi'),
    ],
    messages: [
      system('m-brun-1', 'Sofia set the table', 4),
      chat('m-brun-2', 'seed-zara', 'Zara H.', '#FFC4A8', 'bringing the good bread, obviously', 3),
    ],
  },
  {
    id: 'room-deep-cuts',
    name: 'Deep Cuts',
    tag: 'music',
    description: 'One album, start to finish. No skips, no small talk until the final track.',
    hostId: 'seed-theo',
    createdAt: minutesAgo(60 * 24 * 15),
    members: [
      member('seed-theo'),
      member('seed-kofi'),
      member('seed-nova'),
      member('seed-priya'),
      member('seed-maya'),
    ],
    messages: [
      system('m-deep-1', 'Theo queued an album', 21),
      chat('m-deep-2', 'seed-priya', 'Priya N.', '#F5D76E', 'Side B always hits harder. Fight me.', 14),
    ],
  },
];
