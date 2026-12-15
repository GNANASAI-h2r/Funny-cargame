# CSE H INFINITE RUSH 🏎️

### ▶ Play: https://gnanasai-h2r.github.io/Funny-cargame/

The playable game is the single file **`index.html`** in this repo (all photos are inside it).
GitHub Pages serves it as the website. The source code lives in **`frontend/`**.

A 3D arcade highway racer in the style of Asphalt, built with **Three.js + Vite**.
34 classmates are racers, 4 teachers are special characters with their own powers,
and you race on an endless curving highway full of traffic.

---

## 1. Install & run

You need **Node.js 22** (or 20.19+). Check with `node -v`.

### Solo only (no server)

```bash
cd frontend
npm install          # first time only
npm run dev          # → http://localhost:5173
```

### With online multiplayer (game + server)

```bash
cd frontend && npm install && npm run build    # build the game
cd ../backend && npm install && npm start      # → http://localhost:3000
```

Open **http://localhost:3000**. Friends on the same Wi-Fi open `http://<your-PC-IP>:3000`, then everyone taps **GROUP RACE**.
For live code editing, run `npm start` in `backend/` and `npm run dev` in `frontend/` together. The dev page (port 5173) talks to the server on port 3000 by itself.

To play on your phone on the same Wi-Fi, open the **Network** URL that `npm run dev` prints.

### Put multiplayer online (free, about 5 minutes)

1. Sign in at **render.com** with GitHub.
2. Choose **New → Blueprint**, pick this repo, then **Apply**. It reads `render.yaml`.
3. Wait for the build to finish. You get a link like `https://cse-h-infinite-rush.onrender.com`.
4. **Share that link.** It serves the game *and* the multiplayer server.

The free plan sleeps after 15 minutes without players, so the first visit can take about 50 s to wake it.

Want the GitHub Pages copy to use the server too? Put the Render link in `frontend/src/multiplayer/config.js` (`DEFAULT_SERVER`), rebuild, and push. Or just add `?server=https://…onrender.com` to the page address.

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
├── render.yaml              ← free one-click hosting for game + server
├── backend/                 ← Node.js multiplayer server
│   ├── server.js            ← Express + Socket.IO, also serves the built game
│   ├── rooms/RoomManager.js ← rooms (max 50), race start, position relay, results
│   ├── players/PlayerRegistry.js ← who is online
│   └── multiplayer/handlers.js   ← every socket event (lobby, invites, race)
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
        ├── multiplayer/NetClient.js      Socket.IO client · config.js ✏️ server address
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
- **Clean screen:** opponents show their face and name above their car, but your own car has no tag. Your card, the leaderboard and a small message feed (taunts, overtakes, rivals' powers) sit in the top-left corner.
- **Online group racing (Node.js + Socket.IO):**
  - Online player list with faces, plus invites that the other person can **accept or reject**. An invite pops up on any screen.
  - Rooms of **up to 50**. The host picks the distance and starts the race; players can also join open rooms.
  - Live position sync about 10× per second, with smooth movement and prediction. Other players are "ghost" cars, so no crashes between players.
  - The server checks finishes (no early-finish cheating), gives shared results to everyone, and handles players leaving mid-race.
  - The lobby clearly shows **NO SERVER / OFFLINE** when no server is reachable, and never shows fake players.

## 5. Still pending ⏳

- **Hosting the server:** the code is done, but it must run somewhere (see *Put multiplayer online* above). GitHub Pages alone can't run Node.js.
- In online races everyone dodges their own traffic (traffic isn't synced between players).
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
