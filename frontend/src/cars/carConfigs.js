// ─────────────────────────────────────────────────────────────
//  CARS  ✏️  Edit stats, colours or branding text here.
//  The 3D bodies are original procedural placeholder models (no brand logos).
//  `brand` / `model` are just display text, so you can rename them freely.
//
//  topSpeedKmh : top speed without nitro
//  accel       : 0.6 – 1.2   (higher = faster pick-up)
//  handling    : 0.6 – 1.1   (higher = quicker steering)
//  style       : body shape → 'coupe' | 'gt' | 'mid' | 'muscle'
//  engine      : sound settings (see src/audio/AudioEngine.js)
// ─────────────────────────────────────────────────────────────

export const CARS = [
  {
    id: 'bmw',
    brand: 'BMW',
    model: 'M-Sport Coupe',
    tagline: 'Smooth inline-6 · balanced all-rounder',
    style: 'coupe',
    color: 0x1565ff,
    stripes: [0x7cc4ff, 0x0b2a7a, 0xe0262f], // tri-colour racing stripe
    topSpeedKmh: 300,
    accel: 1.0,
    handling: 0.92,
    engine: { base: 46, harmonics: [1, 2, 3], wave: 'sawtooth', filter: 1500, rumble: 0.15, gears: 7 },
  },
  {
    id: 'mercedes',
    brand: 'Mercedes-Benz',
    model: 'AMG-Style GT',
    tagline: 'Deep V8 rumble · long-legged top speed',
    style: 'gt',
    color: 0xc9cfd8,
    stripes: [],
    topSpeedKmh: 312,
    accel: 0.86,
    handling: 0.82,
    engine: { base: 36, harmonics: [1, 1.5, 2], wave: 'sawtooth', filter: 900, rumble: 0.45, gears: 7 },
  },
  {
    id: 'audi',
    brand: 'Audi',
    model: 'R-Series V10',
    tagline: 'Screaming V10 · best grip & launch',
    style: 'mid',
    color: 0xd7141a,
    stripes: [],
    topSpeedKmh: 294,
    accel: 1.12,
    handling: 1.05,
    engine: { base: 58, harmonics: [1, 2, 2.5], wave: 'square', filter: 2400, rumble: 0.08, gears: 7 },
  },
  {
    id: 'ford',
    brand: 'Ford',
    model: 'Muscle GT',
    tagline: 'Loud muscle V8 · highest top speed, heavy steering',
    style: 'muscle',
    color: 0xffb300,
    stripes: [0x111111, 0x111111],
    topSpeedKmh: 322,
    accel: 0.8,
    handling: 0.72,
    engine: { base: 32, harmonics: [1, 1.5, 3], wave: 'sawtooth', filter: 800, rumble: 0.65, gears: 6 },
  },
];

// Extra paint jobs given to AI opponents so no two racers look the same.
export const AI_PAINTS = [0x00c853, 0xff6d00, 0x8e24aa, 0x111827, 0xf5f5f5, 0x00b8d4, 0xff1744, 0x64dd17];
