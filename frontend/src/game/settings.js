// ─────────────────────────────────────────────────────────────
//  GAME SETTINGS  ✏️  Tweak the feel of the game here.
// ─────────────────────────────────────────────────────────────

export const ROAD = {
  lanes: 5,
  laneWidth: 4, // metres
  segmentLength: 60, // each recycled road piece
  segmentCount: 16, // pieces alive at once (16 × 60 = 960 m ahead)
};
ROAD.halfWidth = (ROAD.lanes * ROAD.laneWidth) / 2; // 10 m
ROAD.laneX = (i) => -ROAD.halfWidth + ROAD.laneWidth * (i + 0.5);

export const RACE_DISTANCES_KM = [3, 5, 10];

export const DIFFICULTY = {
  easy: { label: 'Chill', aiSkill: 0.86, aiMistakes: 0.35, traffic: 22, rubber: 0.6 },
  normal: { label: 'Race', aiSkill: 0.93, aiMistakes: 0.15, traffic: 30, rubber: 1.0 },
  hard: { label: 'Insane', aiSkill: 1.0, aiMistakes: 0.05, traffic: 40, rubber: 1.3 },
};

export const PHYSICS = {
  accel: 15, // m/s² at low speed (scaled by car accel stat)
  brake: 34,
  drag: 2.2,
  nitroBoost: 1.22, // top-speed multiplier while nitro burns
  nitroAccel: 13,
  nitroBurnPerSec: 0.28, // full bar lasts ~3.5 s
  nitroGainPerSec: 0.035,
  nearMissGain: 0.14,
  crashRecoverySec: 3,
  ghostSec: 1.5,
};

// Funny lines AI racers shout. {name} = the player's name. Add your own!
export const TAUNTS = {
  overtake: [
    'Bye bye {name}! 👋',
    'Too slow bro 🐢',
    'Side ivvu ra! 😎',
    'See you at the finish… maybe 😂',
    'Em ra, cycle aa idhi? 🚲',
    'Catch me if you can!',
    'Learn driving first 😜',
  ],
  overtaken: ['Arey! 😤', 'No way! 😱', 'Lucky shot…', 'Wait for me ra!', 'Nitro cheat aa? 🤨', 'Comeback loading… ⏳'],
  crash: ['My car! 😭', 'Who put that truck there?!', 'Ayyo! 💥', 'I meant to do that 😅'],
  ability: ['Taste this! ⚡', 'Special move! 🔥', 'Hehe 😈'],
};
