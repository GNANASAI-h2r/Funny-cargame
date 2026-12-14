# CSE H INFINITE RUSH 🏎️

### ▶ Play: https://gnanasai-h2r.github.io/Funny-cargame/

The playable game is the single file **`index.html`** in this repo (all photos are inside it).
GitHub Pages serves it as the website. The source code lives in **`frontend/`**.

A 3D arcade highway racer in the style of Asphalt, built with **Three.js + Vite**.
34 classmates are racers, 4 teachers are special characters with their own powers,
and you race on an endless curving highway full of traffic.

---

## 1. Install & run

You need **Node.js 18+** (check with `node -v`).

```bash
cd frontend
npm install          # first time only
npm run dev          # opens a local server → visit the URL it prints (e.g. http://localhost:5173)
```

To play on your phone on the same Wi-Fi, open the **Network** URL that `npm run dev` prints.

### Build

```bash
npm run build          # normal website build → frontend/dist/  (upload this folder to any static host)
npm run build:single   # ONE self-contained file → frontend/dist-single/cse-h-infinite-rush.html
```

The single file has every photo embedded. Double-click it to play offline, or send it to friends.

**Update the website:** after `npm run build:single`, copy
`frontend/dist-single/cse-h-infinite-rush.html` over the **`index.html`** at the repo root, then commit and push.
GitHub Pages refreshes in about a minute.

---

## 2. Controls

| Action | Keyboard | Phone |
|---|---|---|
| Gas | `W` / `↑` | **GAS** button |
| Brake | `S` / `↓` | **BRAKE** button |
| Steer | `A` `D` / `←` `→` | ◀ ▶ buttons |
| Nitro | `Shift` (or `N`) | **N₂O** button |
| Special power | `Space` | photo button |
| Pause | `Esc` / `P` | ⏸ button |

---

## 3. Folder structure

```
Funny-cargame/
├── index.html               ← the playable game (GitHub Pages website)
├── README.md
└── frontend/
    ├── index.html               ← all screens + HUD markup
    ├── vite.config.js
    ├── package.json
    ├── scripts/inline-images.mjs← packs photos into the single-file build
    ├── public/
    │   └── characters/          ← racer photos (256×256 JPG)
    │       └── special/         ← Bhargav, Madhubabu, Prabhakar, Srinivas
    └── src/
        ├── main.js              ← boot: loading screen, wiring, test hooks
        ├── characters/characters.js   ✏️ names + photos
        ├── abilities/abilities.js     ✏️ special powers (name, text, boost, rules)
        ├── abilities/AbilitySystem.js    power logic (circuit, hack, chem, electric)
        ├── cars/carConfigs.js         ✏️ car stats, colours, engine sounds
        ├── cars/carModels.js             procedural 3D cars + traffic
        ├── game/settings.js           ✏️ road, difficulty, physics, funny taunts
        ├── game/Game.js                  race flow, collisions, camera, challenges
        ├── game/Racer.js                 car physics (player + AI)
        ├── game/AI.js                    AI drivers (lane changes, overtakes, mistakes)
        ├── game/Traffic.js               cars, vans, buses, lorries, autos
        ├── game/Effects.js               sparks, smoke, lightning, glitch, speed lines
        ├── game/Input.js                 keyboard + touch
        ├── environments/                 highway, sky, textures, curved-world shader
        ├── physics/collision.js          box collisions
        ├── audio/AudioEngine.js          synthesized engines + sound effects
        └── UI/                           Screens.js, HUD.js, styles.css, assets.js
```

✏️ = files meant to be edited by hand.

---

## 4. Implemented ✅

- **Screens:** loading · main menu (racers drive behind it) · character select with search · special-power select · car select (3D turntable + stat bars) · mode select (distance 3/5/10 km, difficulty Chill/Race/Insane) · multiplayer lobby (dev-mode notice) · racing HUD · pause · results podium.
- **38 characters:** 34 classmates + 4 special characters. Each racer's photo and name float above their car.
- **4 cars:** BMW, Mercedes-Benz, Audi and Ford. Each has its own body shape, colour, top speed, acceleration, handling and engine sound. The models are original placeholders with no logos, and the brand names are editable text.
- **4 special powers.** Each lasts **10–20 s**: full gas burns it in about 10 s, light gas stretches it to about 20 s. It only pushes the car while you give gas, then goes on a cooldown.
  - 🔌 **Bhargav – Circuit Drive:** a glowing circuit ring, an autopilot that dodges traffic, and hits are absorbed.
  - 👾 **Madhubabu – Hacker Glitch:** the car glitches out, disappears and reappears further ahead, with extra speed.
  - 🧪 **Prabhakar – Chemical Rush:** a big boost with rainbow chemical smoke. Rivals caught in the smoke slow down.
  - ⚡ **Srinivas – Electric Charge:** lightning crackles around the car and zaps traffic out of your lane.
- **Solo race vs 4 AI.** Two of the AI are always special characters using their powers. The AI change lanes, overtake, use nitro, sometimes crash, and shout taunts. Rubber-banding keeps rivals close.
- **Special-character challenges:** mid-race a teacher challenges you to a 600 m sprint. Win it and you get a full nitro bar.
- **Infinite highway:** 5 lanes, recycled road segments, and changing zones (countryside, city, forest). It has trees, buildings, streetlights, billboards, distance gantries, real-time shadows and fake curves/hills from a shader.
- **Traffic:** cars, hatchbacks, vans, buses, lorries and auto-rickshaws. They drive slower than the racers and keep their distance from each other.
- **Collisions:** side-swipes scrape. Rear-ending a vehicle crashes you: the car spins, slows down, and a **3-2-1 recovery countdown** runs. You then continue from the same spot, flashing (no collisions) for 1.5 s.
- **Extras:** nitro, near-miss bonuses, overtake bonuses, speed lines, camera shake, FOV kick, results stats, sound on/off, and phone touch controls.

## 5. Still pending ⏳

- **Group racing (online multiplayer, Phase 3).** This needs a Node.js + Express + Socket.IO backend, which is not built yet. The lobby screen says so clearly and never shows fake players. Still to build: online player list, invites (accept/reject), rooms of up to 50, host start, and position sync.
- Real licensed car models (the current ones are placeholders).
- Background music.

---

## 6. Add or change characters

1. Put a square photo (about 256×256, face centred) in `frontend/public/characters/`, e.g. `kiran.jpg`.
2. Add a line in `src/characters/characters.js`:
   ```js
   { id: 'kiran', name: 'Kiran', image: 'characters/kiran.jpg' },
   ```
3. Save. The dev server reloads by itself. Run `npm run build:single` again to update the single file.

To rename someone, just edit `name`. Ordinary characters have no power; players pick a power before each race.

## 7. Add or change a special character / power

1. Put the photo in `public/characters/special/`.
2. Add the character to `SPECIAL_CHARACTERS` in `characters.js` with `special: true` and an `abilityId`.
3. In `src/abilities/abilities.js`, add or edit the matching power (`name`, `icon`, `color`, `speedBoost`, `description`). Set `effect` to one of `tech`, `hack`, `chem` or `elec` to reuse an existing behaviour.
4. For a brand-new behaviour, add a `case` for it in `AbilitySystem.js → update()`.
5. Power timing for everyone (10–20 s and the cooldown) lives in `ABILITY_RULES`.

## 8. Tweak the feel

- Funny lines the rivals shout: `TAUNTS` in `src/game/settings.js`.
- Traffic density, AI skill and AI mistakes: `DIFFICULTY` in the same file.
- Car stats: `src/cars/carConfigs.js`.
