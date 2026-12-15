// The game: renderer, world, race flow, collisions, camera, AI attract mode.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from '../environments/Sky.js';
import { Highway } from '../environments/Highway.js';
import { updateBend, resetBend } from '../environments/curveWorld.js';
import { Racer } from './Racer.js';
import { TrafficManager } from './Traffic.js';
import { AIDriver } from './AI.js';
import { Effects } from './Effects.js';
import { AbilitySystem, abilityById } from '../abilities/AbilitySystem.js';
import { overlap, sideGap } from '../physics/collision.js';
import { CARS, AI_PAINTS } from '../cars/carConfigs.js';
import { CHARACTERS, SPECIAL_CHARACTERS } from '../characters/characters.js';
import { DIFFICULTY, ROAD, TAUNTS } from './settings.js';
import { audio } from '../audio/AudioEngine.js';
import { net } from '../multiplayer/NetClient.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export class Game {
  constructor({ container, hud, input, quality = 'high' }) {
    this.hud = hud;
    this.input = input;
    this.quality = quality;
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: quality === 'high', powerPreference: 'high-performance', preserveDrawingBuffer: false }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'high' ? 1.75 : 1.25));
    r.setSize(window.innerWidth, window.innerHeight);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    container.appendChild(r.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1900);
    this.scene.add(this.camera);
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.8;

    this.sky = new Sky(this.scene, r, quality);
    this.highway = new Highway(this.scene, r, quality);
    this.traffic = new TrafficManager(this.scene);
    this.effects = new Effects(this.scene, this.camera);
    this.abilities = new AbilitySystem(this);

    this.racers = [];
    this.drivers = new Map();
    this.obstacles = [];
    this.mode = 'idle';
    this.paused = false;
    this.raceTime = 0;
    this.camShake = 0;
    this.chemTint = 0;
    this.online = null; // set during an online (group) race
    this.lookAt = new THREE.Vector3();
    this.camT = 0;
    this.manual = false;
    this.autodrive = false;
    this.showcaseCars = new Map();

    window.addEventListener('resize', () => this.resize());
    this.last = performance.now();
    const loop = (t) => {
      requestAnimationFrame(loop);
      if (this.manual) return;
      const dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      this.frame(dt);
    };
    requestAnimationFrame(loop);
  }

  resize() {
    const w = window.innerWidth,
      h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ======================================================================
  //  set-ups
  // ======================================================================
  clearRacers() {
    for (const r of this.racers) {
      if (r.ability?.active) this.abilities.end(r);
      this.scene.remove(r.mesh);
    }
    this.racers = [];
    this.drivers.clear();
    this.player = null;
    this.hud.clearTags();
    for (const c of this.showcaseCars.values()) this.scene.remove(c);
  }

  makeRacer(character, car, color, isPlayer, x, z) {
    const r = new Racer({ character, car, color, isPlayer, x, z });
    r.startZ = 0;
    this.scene.add(r.mesh);
    this.racers.push(r);
    return r;
  }

  /** Menu background: AI racers (with faces) speeding down the highway. */
  startAttract() {
    this.mode = 'attract';
    this.paused = false;
    audio.stopEngine();
    this.clearRacers();
    this.effects.clear();
    resetBend();
    this.highway.reset(1e6);
    this.traffic.reset(DIFFICULTY.normal);
    const chars = shuffle([...shuffle(SPECIAL_CHARACTERS).slice(0, 2), ...shuffle(CHARACTERS).slice(0, 3)]);
    const cars = shuffle(CARS);
    chars.forEach((c, i) => {
      const r = this.makeRacer(c, cars[i % 4], i >= 4 ? AI_PAINTS[i] : undefined, false, ROAD.laneX(i), -40 - i * 9);
      r.speed = 55 + Math.random() * 10;
      if (c.special) this.abilities.attach(r, abilityById(c.abilityId));
      this.drivers.set(r, new AIDriver(r, DIFFICULTY.normal));
    });
    this.player = this.racers[0];
    this.traffic.fill(this.player.z, this.racers);
    this.hud.show(false);
    this.hud.makeTags(this.racers);
    this.hud.tagsRoot.classList.add('no-pos');
    this.focus = this.racers[0];
    this.camT = 0;
    this.camPreset = 0;
  }

  /** Car-select screen: one car on the road with an orbiting camera. */
  showcase(car) {
    if (this.mode !== 'showcase') {
      this.clearRacers();
      this.traffic.reset(DIFFICULTY.normal);
      this.effects.clear();
      resetBend();
      this.highway.reset(1e6);
      this.mode = 'showcase';
      this.camT = 0;
    }
    for (const c of this.showcaseCars.values()) this.scene.remove(c);
    let m = this.showcaseCars.get(car.id);
    if (!m) {
      m = new Racer({ character: CHARACTERS[0], car, x: 0, z: -30 }).mesh;
      m.position.set(1.8, 0, -30);
      this.showcaseCars.set(car.id, m);
    }
    this.scene.add(m);
    this.showcaseMesh = m;
  }

  /** Shared by solo + online races. */
  prepareRace(sel) {
    this.sel = sel;
    this.diff = DIFFICULTY[sel.difficulty] || DIFFICULTY.normal;
    this.raceLength = sel.distanceKm * 1000;
    this.mode = 'countdown';
    this.paused = false;
    this.clearRacers();
    this.effects.clear();
    resetBend();
    this.highway.reset(this.raceLength);
    this.traffic.reset(this.diff);
    this.input.clear();
  }

  /** sel = { character, ability, car, distanceKm, difficulty, onFinish } */
  startRace(sel) {
    this.endOnline();
    this.prepareRace(sel);
    const pc = sel.character;
    const specials = shuffle(SPECIAL_CHARACTERS.filter((c) => c.id !== pc.id)).slice(0, 2);
    const normals = shuffle(CHARACTERS.filter((c) => c.id !== pc.id)).slice(0, 2);
    const aiChars = shuffle([...specials, ...normals]);
    const aiCars = shuffle(CARS);
    const paints = shuffle(AI_PAINTS);
    const grid = [
      [0, 3],
      [1, 11],
      [3, 11],
      [4, 3],
    ];
    this.player = this.makeRacer(pc, sel.car, undefined, true, ROAD.laneX(2), 7);
    this.abilities.attach(this.player, sel.ability);
    aiChars.forEach((c, i) => {
      const car = aiCars[i];
      const color = car.id === sel.car.id ? paints[i] : undefined;
      const r = this.makeRacer(c, car, color, false, ROAD.laneX(grid[i][0]), grid[i][1]);
      if (c.special) this.abilities.attach(r, abilityById(c.abilityId));
      this.drivers.set(r, new AIDriver(r, this.diff));
      r._launch = 0.15 + Math.random() * 0.35;
    });
    this.beginRace(sel);
  }

  /**
   * Online race: you + every human in the room (no AI). Everyone dodges their own
   * traffic; other players are "ghost" cars driven by the server's position updates.
   * sel = { ...your selection, players: [{id,name,characterId,carId,lane,row}], km, findChar, onFinish }
   */
  startOnline(sel) {
    this.endOnline();
    this.prepareRace({ ...sel, distanceKm: sel.km, difficulty: 'normal' });
    const paints = shuffle(AI_PAINTS);
    const usedCars = new Map();
    const unsub = [];
    this.online = { byId: new Map(), sendT: 0, clock: 0, waitT: 0, results: null, unsub };
    for (const p of sel.players) {
      const mine = p.id === net.id;
      const base = sel.findChar(p.characterId) || CHARACTERS[0];
      const character = mine ? sel.character : { ...base, name: p.name };
      const car = mine ? sel.car : CARS.find((c) => c.id === p.carId) || CARS[0];
      const n = usedCars.get(car.id) || 0;
      usedCars.set(car.id, n + 1);
      const color = n > 0 ? paints[n % paints.length] : undefined;
      const r = this.makeRacer(character, car, color, mine, ROAD.laneX(p.lane), 7 + p.row * 9);
      r.netId = p.id;
      if (mine) this.player = r;
      else {
        r.remote = true;
        r.net = { d: r.distance, x: r.x, v: 0, f: 0, a: '', at: 0 };
      }
      this.online.byId.set(p.id, r);
    }
    if (!this.player) return; // shouldn't happen: server always includes you
    this.abilities.attach(this.player, sel.ability);
    // ---- network events for this race
    const on = (ev, fn) => unsub.push(net.on(ev, fn));
    on('race:snap', ({ s }) => {
      for (const [id, d, x, v, f, a] of s) {
        const r = this.online?.byId.get(id);
        if (r && r.remote) r.net = { d, x, v, f, a, at: this.online.clock };
      }
    });
    on('race:finished', ({ id, time }) => {
      const r = this.online?.byId.get(id);
      if (!r || r.finished) return;
      r.finished = true;
      r.finishTime = time;
      if (r.remote) this.hud.feed(r, '🏁 finished!');
    });
    on('race:left', ({ id }) => this.removeRemote(id));
    on('race:results', (res) => {
      if (!this.online) return;
      this.online.results = res.results;
      this.showResults();
    });
    on('status', (st) => {
      if (st !== 'online' && this.online) this.hud.toast('CONNECTION LOST', 'r', true);
    });
    this.beginRace(sel);
  }

  removeRemote(id) {
    const r = this.online?.byId.get(id);
    if (!r || !r.remote) return;
    this.hud.feed(r, 'left the race 👋');
    this.scene.remove(r.mesh);
    this.hud.removeTag(r);
    r._dot?.remove();
    this.racers.splice(this.racers.indexOf(r), 1);
    this.online.byId.delete(id);
    document.getElementById('h-pos-of').textContent = `/${this.racers.length}`;
  }

  endOnline() {
    if (!this.online) return;
    this.online.unsub.forEach((u) => u());
    this.online = null;
  }

  /** Remote players: glide toward the server's latest position (with a little prediction). */
  updateRemote(r, dt) {
    const s = r.net;
    const age = Math.min(0.6, this.online.clock - s.at);
    const d = s.d + s.v * age;
    const tz = r.startZ - d;
    if (Math.abs(tz - r.z) > 40) r.z = tz;
    else r.z += (tz - r.z) * Math.min(1, dt * 7);
    const dx = s.x - r.x;
    r.latVel = Math.max(-12, Math.min(12, dx * 4));
    r.x += dx * Math.min(1, dt * 6);
    r.speed = s.v;
    r.nitroOn = !!(s.f & 1);
    r.boostMul = s.f & 8 ? 1.3 : 1;
    if (s.f & 2) r.spin += dt * 9; // crashed
    else r.spin *= 1 - Math.min(1, dt * 6);
    r.topKmh = Math.max(r.topKmh, s.v * 3.6);
    r.updateVisual(dt);
    const far = Math.abs(r.z - this.player.z) > 320;
    r.mesh.visible = !far && !(s.f & 4); // 4 = vanished (Madhubabu's hack)
  }

  /** Send your position to the server 10× per second. */
  sendOnline(dt) {
    const o = this.online;
    o.clock += dt;
    o.sendT -= dt;
    if (o.sendT > 0 || this.mode === 'countdown') return;
    o.sendT = 0.1;
    const p = this.player;
    if (p.finished) return;
    const f = (p.nitroOn ? 1 : 0) | (p.crashed ? 2 : 0) | (p.ability?.hidden > 0 ? 4 : 0) | (p.boostMul > 1 ? 8 : 0);
    net.sendState({ d: Math.round(p.distance * 10) / 10, x: Math.round(p.x * 100) / 100, v: Math.round(p.speed * 10) / 10, f, a: p.ability?.active ? p.ability.def.effect : '' });
  }

  beginRace(sel) {
    this.racers.forEach((r) => (r.place = 1));
    this.pilot = new AIDriver(this.player, DIFFICULTY.hard);
    this.autoDriver = this.autodrive ? new AIDriver(this.player, DIFFICULTY.normal) : null;
    this.traffic.fill(this.player.z, this.racers);

    this.hud.setup(this.player, this.racers, this.raceLength);
    this.hud.show(true);
    this.raceTime = 0;
    this.countT = 3.6;
    this.lastBeat = 4;
    this.stats = { overtakes: 0, abilityUses: 0 };
    this.challenge = null;
    this.challengeCool = 18;
    this.finishDelay = -1;
    this.tauntCool = new Map();
    this.prevNitro = false;
    audio.unlock();
    audio.startEngine(sel.car.engine);
    // camera starts high and swoops down behind the car
    this.camera.position.set(this.player.x + 8, 9, this.player.z + 22);
  }

  pause() {
    if (this.paused || (this.mode !== 'racing' && this.mode !== 'countdown')) return;
    if (this.online) return this.ui && this.ui.showPause(true); // can't freeze an online race
    this.paused = true;
    this.ui && this.ui.showPause(true);
    if (audio.ctx) audio.ctx.suspend();
  }

  resume() {
    this.paused = false;
    this.ui && this.ui.showPause(false);
    if (audio.ctx) audio.ctx.resume();
    this.input.clear();
  }

  quit() {
    this.endOnline();
    this.paused = false;
    this.ui && this.ui.showPause(false);
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
    audio.stopEngine();
    this.hud.show(false);
    this.clearRacers();
    this.mode = 'idle';
  }

  timeScaleFor() {
    return 1;
  }

  // ======================================================================
  //  frame
  // ======================================================================
  frame(dt) {
    if (!this.paused) this.update(dt);
    this.renderer.render(this.scene, this.camera);
    if (this.mode === 'racing' || this.mode === 'countdown' || this.mode === 'finished' || this.mode === 'attract')
      this.hud.updateTags(this.camera, window.innerWidth, window.innerHeight);
  }

  update(dt) {
    if (this.mode === 'attract') return this.updateAttract(dt);
    if (this.mode === 'showcase') return this.updateShowcase(dt);
    if (this.mode === 'idle') {
      this.sky.update(this.camera, this.camera.position.z);
      return;
    }
    const p = this.player;
    if (this.input.take('pause')) return this.pause();

    // ---------------- countdown ----------------
    if (this.mode === 'countdown') {
      if (this.online) this.sendOnline(dt);
      this.countT -= dt;
      const beat = Math.ceil(this.countT - 0.6);
      if (beat < this.lastBeat && beat >= 0) {
        this.lastBeat = beat;
        this.hud.countdown(beat);
        audio.beep(beat === 0);
        if (beat === 0) this.mode = 'racing';
      }
      const st = this.input.state();
      audio.updateEngine(st.throttle * 0.45, st.throttle, false);
      for (const r of this.racers) r.updateVisual(dt);
      this.updateCamera(dt);
      this.effects.update(dt, 0, false);
      return;
    }

    // ---------------- racing / finished ----------------
    this.obstacles = this.traffic.active.concat(this.racers);
    let ctl;
    if (p.finished) ctl = { throttle: 0.35, brake: 0, steer: (ROAD.laneX(2) - p.x) * 0.2, nitro: false };
    else if (this.autoDriver) ctl = this.autoDriver.control(dt, this);
    else ctl = this.input.state();
    if (this.input.take('ability') && !p.finished && this.abilities.activate(p)) this.stats.abilityUses++;
    if (p.ability?.active && p.ability.def.effect === 'tech') {
      // Bhargav's on-board computer steers around traffic when something is ahead
      const pc = this.pilot.control(dt, this);
      const ahead = this.pilot.scanLane(this.pilot.laneOf(p.x), this.obstacles, 30 + p.speed * 0.9);
      if (ahead.gap < 30 + p.speed * 0.9 || Math.abs(ctl.steer) < 0.1) ctl.steer = pc.steer;
    }
    p.lastThrottle = ctl.throttle;
    p.update(dt, ctl, 1);
    if (p.nitroOn && !this.prevNitro) audio.nitro();
    this.prevNitro = p.nitroOn;

    if (this.online) this.sendOnline(dt);
    for (const r of this.racers) {
      if (r === p) continue;
      if (r.remote) {
        if (this.online) this.updateRemote(r, dt);
        else r.updateVisual(dt);
        continue;
      }
      let c;
      if (r._launch > 0) {
        r._launch -= dt;
        c = { throttle: 0, brake: 0, steer: 0, nitro: false };
      } else c = this.drivers.get(r).control(dt, this);
      r.lastThrottle = c.throttle;
      r.update(dt, c, 1);
    }
    this.abilities.update(dt, this.racers);
    this.traffic.update(dt, p.z, () => 1, p.distance / this.raceLength);
    this.collisions();
    this.nearMisses();
    this.chemClouds(dt);
    this.rank();
    if (this.mode === 'racing') {
      this.raceTime += dt;
      this.rivalry(dt);
    }
    this.effects.update(dt, p.speed / p.topSpeed, p.nitroOn || p.boostMul > 1);
    if (p.scraping && Math.random() < 0.5) this.effects.sparks(p.x + Math.sign(p.x) * p.halfW, 0.5, p.z, 3);
    audio.updateEngine(p.speed / p.topSpeed, ctl.throttle, p.nitroOn || p.boostMul > 1);
    this.audioGear = audio.gear;
    this.updateCamera(dt);
    this.hud.update(dt, this);

    if (this.finishDelay > 0 && (this.finishDelay -= dt) <= 0) this.showResults();
    // online: wait for the server's results; fall back to local order if it never comes
    if (this.online && p.finished && !this.online.results && (this.online.waitT += dt) > 55) this.showResults();
  }

  // ======================================================================
  //  collisions
  // ======================================================================
  collisions() {
    const fx = this.effects;
    const p = this.player;
    for (const r of this.racers) {
      if (r.remote || r.ghost || r.ability?.hidden > 0 || (r.finished && !r.isPlayer)) continue;
      for (const c of this.traffic.active) {
        if (c.flying || Math.abs(c.z - r.z) > 16) continue;
        const o = overlap(r, c);
        if (!o) continue;
        const dir = Math.sign(o.dx) || 1;
        if (r.ability?.active && r.ability.def.effect === 'hack') {
          // Madhubabu never crashes – he glitches straight past
          this.abilities.teleport(r);
          break;
        }
        if (r.ability?.active && r.ability.def.effect === 'chem') for (let k = 0; k < 6; k++) fx.chemSmoke(c, 0, false);
        if (r.shield || r.smash) {
          this.traffic.launch(c, dir, 1);
          fx.sparks(c.x, 1, c.z + c.halfL, 24, r.smash ? 0xfff59d : 0x4ff8ff, 10);
          r.speed *= 0.985;
          if (r === p) {
            this.camShake = Math.max(this.camShake, 0.35);
            audio.scrape();
            this.hud.toast('SMASH!', 'c');
          }
          continue;
        }
        if (o.side) {
          r.x -= dir * (o.ox + 0.05);
          r.latVel = -dir * 4;
          this.traffic.nudge(c, dir * 0.35);
          r.speed *= 0.95;
          fx.sparks(r.x + dir * r.halfW, 0.6, r.z, 10);
          if (r === p) {
            audio.scrape();
            this.camShake = Math.max(this.camShake, 0.2);
          }
        } else if (c.z < r.z) {
          if (r.speed - c.speed > 4) this.crashRacer(r, c);
          else {
            r.z = c.z + c.halfL + r.halfL + 0.05;
            r.speed = Math.min(r.speed, c.speed * 0.95);
          }
        } else {
          c.z = r.z + r.halfL + c.halfL + 0.05;
          c.speed = Math.min(c.speed, r.speed);
        }
      }
    }
    // racer vs racer
    for (let i = 0; i < this.racers.length; i++) {
      const a = this.racers[i];
      if (a.remote || a.ghost || a.ability?.hidden > 0) continue;
      for (let j = i + 1; j < this.racers.length; j++) {
        const b = this.racers[j];
        if (b.remote || b.ghost || b.ability?.hidden > 0) continue;
        const o = overlap(a, b);
        if (!o) continue;
        if (o.side) {
          const dir = Math.sign(o.dx) || 1;
          a.x -= (dir * o.ox) / 2;
          b.x += (dir * o.ox) / 2;
          a.latVel = -dir * 3;
          b.latVel = dir * 3;
          a.speed *= 0.985;
          b.speed *= 0.985;
          fx.sparks((a.x + b.x) / 2, 0.6, (a.z + b.z) / 2, 12);
          if (a === p || b === p) {
            audio.scrape();
            const other = a === p ? b : a;
            this.taunt(other, ['Watch it! 😠', 'Bumper cars aa? 😂', 'Oye! 😤']);
          }
        } else {
          const front = a.z < b.z ? a : b;
          const back = front === a ? b : a;
          back.z = front.z + front.halfL + back.halfL + 0.05;
          const v = (front.speed + back.speed) / 2;
          front.speed = Math.max(front.speed, v);
          back.speed = v * 0.92;
          fx.sparks(back.x, 0.6, back.z - back.halfL, 8);
        }
      }
    }
  }

  crashRacer(r, c) {
    if (!r.crash(1)) return;
    const fx = this.effects;
    fx.sparks(r.x, 0.9, r.z - r.halfL, 40, 0xffb74d, 11);
    for (let i = 0; i < 10; i++) fx.puff(r.x + (Math.random() - 0.5) * 2, 0.6, r.z, 0x8a8f96, 1.6, 1.6, 1.5, 3);
    c.speed += 5;
    if (r.isPlayer) {
      audio.crash();
      this.camShake = 1;
      this.hud.flash('#ff1744');
    } else if (Math.abs(r.z - this.player.z) < 90) this.taunt(r, TAUNTS.crash, true);
  }

  nearMisses() {
    const p = this.player;
    for (const c of this.traffic.active) {
      if (c.passed || c.flying || c.z < p.z) continue;
      c.passed = true;
      if (p.ghost || p.speed < 25 || p.finished) continue;
      const gap = sideGap(p, c);
      if (gap > -0.05 && gap < 1.0 && Math.abs(c.z - p.z) < c.halfL + p.halfL + 2) {
        p.nearMisses++;
        p.nitro = Math.min(1, p.nitro + 0.14);
        this.hud.toast(c.type === 'bus' || c.type === 'truck' ? 'BIG NEAR MISS! +N₂O' : 'NEAR MISS! +N₂O', 'c');
        audio.nearMiss();
      }
    }
  }

  chemClouds(dt) {
    let inCloud = false;
    for (const r of this.racers) {
      for (const cl of this.effects.clouds) {
        if (cl.owner === r) continue;
        if (Math.abs(cl.z - r.z) < cl.r + r.halfL && Math.abs(cl.x - r.x) < cl.r + r.halfW) {
          r.speed *= 1 - 0.55 * dt;
          if (r.isPlayer) inCloud = true;
          break;
        }
      }
    }
    this.chemTint += ((inCloud ? 0.75 : 0) - this.chemTint) * Math.min(1, dt * 4);
    if (inCloud && Math.random() < dt * 2) this.hud.toast('🧪 CHEMICAL SMOKE!', 'r', true);
  }

  rank() {
    const order = [...this.racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.distance - a.distance;
    });
    order.forEach((r, i) => (r.place = i + 1));
    if (this.mode === 'results') return; // results already shown (online grace time ran out)
    for (const r of this.racers) {
      if (r.remote) continue; // the server tells us when other players finish
      if (!r.finished && r.z <= -this.raceLength) {
        r.finished = true;
        r.finishTime = this.raceTime;
        if (r.ability?.active) this.abilities.end(r);
        if (r.isPlayer && this.online) {
          this.mode = 'finished';
          this.finishDelay = -1; // results arrive from the server
          net.send('race:finish', { time: Math.round(this.raceTime * 100) / 100 });
          this.hud.toast('🏁 FINISHED!', 'y');
          this.hud.feed(r, 'finished – waiting for the others…');
          this.hud.flash('#ffffff');
        } else if (r.isPlayer) {
          this.mode = 'finished';
          this.finishDelay = 2.6;
          this.hud.toast(r.place === 1 ? '🏆 FINISH – 1ST!' : `🏁 FINISH – P${r.place}`, 'y');
          this.hud.flash('#ffffff');
        }
      }
    }
  }

  taunt(r, lines, force = false) {
    const t = this.tauntCool.get(r) || 0;
    if (!force && performance.now() < t) return;
    this.tauntCool.set(r, performance.now() + 5000);
    this.hud.bubble(r, pick(lines).replace('{name}', this.player.character.name));
  }

  /** Overtakes, taunts and special-character challenges. */
  rivalry(dt) {
    const p = this.player;
    for (const r of this.racers) {
      if (r === p || r.finished || p.finished) continue;
      const rel = r.distance - p.distance;
      if (r._rel !== undefined && this.raceTime > 5) {
        if (r._rel < 0 && rel >= 0 && Math.abs(r.x - p.x) < 14) {
          if (this.online) this.hud.feed(r, 'overtook you 💨');
          else this.taunt(r, TAUNTS.overtake);
        }
        if (r._rel > 0 && rel <= 0) {
          this.stats.overtakes++;
          p.nitro = Math.min(1, p.nitro + 0.06);
          this.hud.feed(r, 'overtaken ✅');
          if (!this.online && Math.random() < 0.6) this.taunt(r, TAUNTS.overtaken);
        }
      }
      r._rel = rel;
    }
    // ---- special character challenges
    this.challengeCool -= dt;
    const ch = this.challenge;
    if (!ch && this.challengeCool <= 0 && !this.online) {
      const rival = this.racers.find((r) => r.character.special && !r.isPlayer && !r.finished && Math.abs(r.distance - p.distance) < 30);
      if (rival && this.raceLength - p.distance > 900) {
        this.challenge = { r: rival, sp: p.distance, sr: rival.distance, len: 600 };
        this.taunt(rival, [`Race me, ${p.character.name}! 😈`, 'Challenge accepted? 🔥'], true);
        audio.beep(true);
      }
    } else if (ch) {
      const dp = p.distance - ch.sp,
        dr = ch.r.distance - ch.sr;
      this.hud.challenge(`⚔️ <b>${ch.r.character.name}</b> CHALLENGE · YOU ${Math.max(0, Math.round(dp))}m vs ${Math.max(0, Math.round(dr))}m / ${ch.len}m`);
      if (dp >= ch.len || dr >= ch.len) {
        if (dp >= dr) {
          p.nitro = 1;
          this.hud.toast('CHALLENGE WON! FULL NITRO', 'g');
          this.taunt(ch.r, ['Next time… 😤', 'Lucky! 😒'], true);
        } else {
          this.hud.feed(ch.r, 'wins the challenge 😈');
          this.taunt(ch.r, ['Too easy 😎', 'Class dismissed! 📚', 'Better luck next time 😜'], true);
        }
        this.challenge = null;
        this.challengeCool = 35;
        this.hud.challenge(null);
      }
    }
  }

  showResults() {
    if (this.mode === 'results') return;
    // finished racers by time, everyone else by how far they got
    let order = [...this.racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.distance - a.distance;
    });
    const online = !!this.online;
    const res = this.online?.results;
    if (res) {
      // the server's word is final (it saw everyone's finish)
      const byId = this.online.byId;
      order = res
        .map((x) => {
          const r = byId.get(x.id);
          if (!r) return null;
          r.finished = x.time !== null;
          if (r.finished) r.finishTime = x.time;
          return r;
        })
        .filter(Boolean);
      if (!order.includes(this.player)) order.push(this.player);
    }
    this.mode = 'results';
    this.endOnline();
    this.hud.show(false);
    audio.stopEngine();
    this.sel.onFinish && this.sel.onFinish({ order, player: this.player, stats: this.stats, online });
  }

  // ======================================================================
  //  cameras
  // ======================================================================
  updateCamera(dt) {
    const p = this.player;
    const cam = this.camera;
    const sf = Math.min(1.35, p.speed / p.topSpeed);
    const k = 1 - Math.exp(-dt * 6);
    cam.position.x += (p.x * 0.82 - cam.position.x) * k;
    cam.position.y += (2.85 + sf * 0.35 - cam.position.y) * k;
    const tz = p.z + 6.8 + sf * 1.3;
    cam.position.z += (tz - cam.position.z) * (this.mode === 'countdown' ? k * 0.8 : Math.min(1, k * 6));
    if (this.camShake > 0) {
      cam.position.x += (Math.random() - 0.5) * this.camShake * 0.5;
      cam.position.y += (Math.random() - 0.5) * this.camShake * 0.35;
      this.camShake = Math.max(0, this.camShake - dt * 1.8);
    }
    this.lookAt.set(p.x * 0.9, 1.05, p.z - 14);
    cam.lookAt(this.lookAt);
    cam.rotation.z += -p.latVel * 0.0045;
    const fov = Math.min(96, 60 + sf * 13 + (p.boostMul > 1 ? 15 : p.nitroOn ? 7 : 0));
    cam.fov += (fov - cam.fov) * Math.min(1, dt * 3);
    cam.updateProjectionMatrix();
    updateBend(dt, cam.position.z, this.mode !== 'countdown');
    this.sky.update(cam, p.z);
    this.highway.update(cam.position.z);
  }

  updateAttract(dt) {
    this.obstacles = this.traffic.active.concat(this.racers);
    for (const r of this.racers) {
      const c = this.drivers.get(r).control(dt, this);
      r.lastThrottle = c.throttle;
      r.update(dt, c, 1);
    }
    this.player = this.racers.reduce((a, b) => (b.distance > a.distance ? b : a));
    this.abilities.update(dt, this.racers);
    this.traffic.update(dt, Math.max(...this.racers.map((r) => r.z)), () => 1, 0.5);
    this.collisions();
    this.effects.update(dt, 0.2, false);
    // cinematic camera: cycle angles around a racer
    this.camT -= dt;
    if (this.camT <= 0) {
      this.camT = 6;
      this.focus = pick(this.racers);
      this.camPreset = (this.camPreset + 1) % 4;
      this.camSnap = true;
    }
    const f = this.focus;
    const cam = this.camera;
    const presets = [
      [5.5, 1.6, 7],
      [-4.5, 1.2, -9],
      [0, 8, 18],
      [-6, 2.4, 3],
    ];
    const [ox, oy, oz] = presets[this.camPreset];
    const tx = Math.max(-10.5, Math.min(10.5, f.x + ox)),
      ty = oy,
      tz = f.z + oz;
    if (this.camSnap) {
      cam.position.set(tx, ty, tz);
      this.camSnap = false;
    }
    const k = 1 - Math.exp(-dt * 4);
    cam.position.x += (tx - cam.position.x) * k;
    cam.position.y += (ty - cam.position.y) * k;
    cam.position.z = tz;
    this.lookAt.set(f.x, 0.9, f.z - (oz < 0 ? -2 : 4));
    cam.lookAt(this.lookAt);
    cam.fov = 58;
    cam.updateProjectionMatrix();
    updateBend(dt, cam.position.z, true);
    this.sky.update(cam, f.z);
    this.highway.update(Math.max(cam.position.z, ...this.racers.map((r) => r.z + 10)));
    if (f.z < -40000) this.startAttract(); // keep numbers small
  }

  updateShowcase(dt) {
    this.camT += dt;
    const m = this.showcaseMesh;
    const a = this.camT * 0.35 + 0.6;
    const cam = this.camera;
    cam.position.set(m.position.x + Math.sin(a) * 7.2, 2.1 + Math.sin(this.camT * 0.5) * 0.3, m.position.z + Math.cos(a) * 7.2);
    this.lookAt.set(m.position.x - 1.2, 0.7, m.position.z);
    cam.lookAt(this.lookAt);
    cam.fov = 45;
    cam.updateProjectionMatrix();
    m.userData.wheels.forEach((w) => (w.rotation.x -= dt * 2));
    updateBend(dt, cam.position.z, false);
    this.sky.update(cam, m.position.z);
    this.highway.update(cam.position.z + 20);
  }
}
