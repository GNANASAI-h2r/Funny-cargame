// ─────────────────────────────────────────────────────────────
//  SPECIAL ABILITIES  ✏️  (one per special character)
//
//  How they work in-game:
//   • Press SPACE (or the ⚡ button) to activate.
//   • The power only pushes you forward while you GIVE GAS (W / ↑ / gas button).
//   • Energy lasts 10–20 s: full gas burns it in ~10 s, light gas stretches it to ~20 s.
//   • Then a cooldown before you can use it again.
//
//  effect : which game logic runs ('tech' | 'hack' | 'chem' | 'elec') – see AbilitySystem.js
//  ownerId: the special character it belongs to (photo shown on cards + HUD)
// ─────────────────────────────────────────────────────────────

export const ABILITY_RULES = {
  maxSeconds: 20, // energy if you barely touch the gas
  minSeconds: 10, // energy if you hold full gas the whole time
  cooldown: 25,
};

export const ABILITIES = [
  {
    id: 'tech',
    ownerId: 'bhargav',
    name: 'Circuit Drive',
    icon: '🔌',
    color: '#00e5ff',
    effect: 'tech',
    speedBoost: 1.45,
    description:
      "🚀 +45% speed. Bhargav's electronics take over: glowing circuits power the car, the on-board computer auto-dodges traffic and any hit is absorbed.",
  },
  {
    id: 'hack',
    ownerId: 'madhubabu',
    name: 'Hacker Glitch',
    icon: '👾',
    color: '#00e676',
    effect: 'hack',
    speedBoost: 1.5,
    description:
      '🚀 +50% speed. Madhubabu hacks the road: the screen glitches, the car disappears and re-appears further ahead – and glitches straight through traffic.',
  },
  {
    id: 'chem',
    ownerId: 'prabhakar',
    name: 'Chemical Rush',
    icon: '🧪',
    color: '#ff4081',
    effect: 'chem',
    speedBoost: 1.5,
    description:
      "🚀 +50% speed. Prabhakar's chemical rocket fuel leaves a rainbow smoke cloud – traffic gets blasted aside and rivals stuck in the smoke slow down.",
  },
  {
    id: 'elec',
    ownerId: 'srinivas',
    name: 'Electric Charge',
    icon: '⚡',
    color: '#ffea00',
    effect: 'elec',
    speedBoost: 1.55,
    description:
      '🚀 +55% speed. Srinivas charges up: lightning crackles around the car, launching you forward and zapping traffic out of your lane.',
  },
];
