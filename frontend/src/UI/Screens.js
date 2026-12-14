// Menus: main → character → ability → car → mode → race / lobby, plus pause + results.
import { CHARACTERS, SPECIAL_CHARACTERS } from '../characters/characters.js';
import { ABILITIES } from '../abilities/abilities.js';
import { CARS } from '../cars/carConfigs.js';
import { DIFFICULTY, RACE_DISTANCES_KM } from '../game/settings.js';
import { audio } from '../audio/AudioEngine.js';
import { imageURL } from './assets.js';

const $ = (id) => document.getElementById(id);
const ALL_CHARS = [...SPECIAL_CHARACTERS, ...CHARACTERS];

function store(k, v) {
  try {
    if (v === undefined) return JSON.parse(localStorage.getItem('cseh.' + k));
    localStorage.setItem('cseh.' + k, JSON.stringify(v));
  } catch {
    return undefined;
  }
}

export class Screens {
  constructor(game) {
    this.game = game;
    const saved = store('sel') || {};
    this.sel = {
      character: ALL_CHARS.find((c) => c.id === saved.character) || null,
      ability: ABILITIES.find((a) => a.id === saved.ability) || null,
      car: CARS.find((c) => c.id === saved.car) || CARS[0],
      mode: 'solo',
      distanceKm: RACE_DISTANCES_KM.includes(saved.distanceKm) ? saved.distanceKm : 5,
      difficulty: DIFFICULTY[saved.difficulty] ? saved.difficulty : 'normal',
    };
    this.current = 'loading';
    document.querySelectorAll('[data-go]').forEach((b) =>
      b.addEventListener('click', () => {
        audio.click();
        if (b.dataset.go === 'howto') return $('howto').classList.toggle('hidden');
        this.go(b.dataset.go);
      })
    );
    this.buildMenu();
    this.buildChars();
    this.buildAbilities();
    this.buildCars();
    this.buildMode();
    this.buildPauseResults();
  }

  save() {
    const s = this.sel;
    store('sel', { character: s.character?.id, ability: s.ability?.id, car: s.car.id, distanceKm: s.distanceKm, difficulty: s.difficulty });
  }

  go(name) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === 's-' + name));
    this.current = name;
    // face tags of the menu-background racers only show on the main menu
    if (this.game.mode === 'attract' || name !== 'race') this.game.hud.tagsRoot.style.visibility = name === 'menu' ? '' : 'hidden';
    if (name === 'menu' || name === 'char' || name === 'ability' || name === 'mode' || name === 'lobby') {
      if (this.game.mode !== 'attract') this.game.startAttract();
    }
    if (name === 'car') this.game.showcase(this.sel.car);
    if (name === 'mode') this.renderSummary();
  }

  // ---------------- main menu ----------------
  buildMenu() {
    const b = $('m-sound');
    const upd = () => (b.textContent = audio.muted ? '🔇 SOUND: OFF' : '🔊 SOUND: ON');
    audio.muted = store('muted') === true;
    upd();
    b.addEventListener('click', () => {
      audio.setMuted(!audio.muted);
      store('muted', audio.muted);
      upd();
      document.getElementById('h-mute').textContent = audio.muted ? '🔇' : '🔊';
    });
    document.getElementById('h-mute').textContent = audio.muted ? '🔇' : '🔊';
    document.getElementById('h-mute').addEventListener('click', () => b.click());
  }

  // ---------------- characters ----------------
  buildChars() {
    const card = (c) => {
      const el = document.createElement('div');
      el.className = 'card' + (c.special ? ' special' : '');
      const ab = c.special ? ABILITIES.find((a) => a.id === c.abilityId) : null;
      el.innerHTML = `<img src="${imageURL(c.image)}" alt="" loading="lazy"><div class="nm">${c.name}</div>${ab ? `<span class="badge">${ab.icon}</span>` : ''}`;
      el.dataset.name = c.name.toLowerCase();
      el.addEventListener('click', () => {
        audio.click();
        this.sel.character = c;
        if (c.special) this.sel.ability = ABILITIES.find((a) => a.id === c.abilityId);
        this.refreshChars();
        this.refreshAbilities();
      });
      c._el = el;
      return el;
    };
    SPECIAL_CHARACTERS.forEach((c) => $('grid-special').appendChild(card(c)));
    CHARACTERS.forEach((c) => $('grid-chars').appendChild(card(c)));
    $('char-search').addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      document.querySelectorAll('#s-char .card').forEach((el) => (el.style.display = !q || el.dataset.name.includes(q) ? '' : 'none'));
    });
    $('char-next').addEventListener('click', () => {
      audio.click();
      this.go('ability');
    });
    this.refreshChars();
  }

  refreshChars() {
    ALL_CHARS.forEach((c) => c._el && c._el.classList.toggle('selected', c === this.sel.character));
    const c = this.sel.character;
    const pi = $('char-picked-img');
    if (c) pi.src = imageURL(c.image);
    else pi.removeAttribute('src');
    pi.style.display = c ? '' : 'none';
    $('char-picked-name').textContent = c ? c.name + (c.special ? ' ⭐' : '') : 'Pick a racer';
    $('char-next').disabled = !c;
  }

  // ---------------- abilities ----------------
  buildAbilities() {
    const grid = $('grid-abilities');
    ABILITIES.forEach((a) => {
      const el = document.createElement('div');
      el.className = 'ab-card';
      el.style.setProperty('--ac', a.color);
      el.innerHTML = `<div class="top"><img src="${imageURL(a.ownerImage)}" alt=""><div><div class="ic">${a.icon}</div><h3>${a.name}</h3><div class="own">Power of ${a.ownerName} ⭐</div></div></div><p>${a.description}</p>`;
      el.addEventListener('click', () => {
        audio.click();
        this.sel.ability = a;
        this.refreshAbilities();
      });
      a._el = el;
      grid.appendChild(el);
    });
    $('ab-next').addEventListener('click', () => {
      audio.click();
      this.go('car');
    });
    this.refreshAbilities();
  }

  refreshAbilities() {
    ABILITIES.forEach((a) => a._el && a._el.classList.toggle('selected', a === this.sel.ability));
    $('ab-next').disabled = !this.sel.ability;
  }

  // ---------------- cars ----------------
  buildCars() {
    const list = $('car-list');
    CARS.forEach((c) => {
      const el = document.createElement('div');
      el.className = 'car-item';
      el.innerHTML = `<div><div class="b">${c.brand}</div><div class="m">${c.model}</div></div>`;
      el.addEventListener('click', () => {
        audio.click();
        this.sel.car = c;
        this.refreshCars();
        this.game.showcase(c);
        this.revPreview(c);
      });
      c._el = el;
      list.appendChild(el);
    });
    $('car-next').addEventListener('click', () => {
      audio.click();
      this.go('mode');
    });
    this.refreshCars();
  }

  revPreview(c) {
    if (!audio.ctx) return;
    audio.startEngine(c.engine);
    const steps = [0.05, 0.35, 0.7, 0.95, 0.5, 0.2];
    steps.forEach((s, i) => setTimeout(() => audio.engine && audio.updateEngine(s, 1, false), i * 220));
    clearTimeout(this._revT);
    this._revT = setTimeout(() => audio.stopEngine(), steps.length * 220 + 150);
  }

  refreshCars() {
    const c = this.sel.car;
    CARS.forEach((x) => x._el.classList.toggle('selected', x === c));
    const bar = (label, val, txt) =>
      `<div class="stat-row"><label><span>${label}</span><span>${txt}</span></label><div class="bar"><div style="width:${Math.round(val * 100)}%"></div></div></div>`;
    $('car-info').innerHTML =
      `<h3>${c.brand}</h3><div class="tag">${c.model} · ${c.tagline}</div>` +
      bar('TOP SPEED', (c.topSpeedKmh - 220) / 120, `${c.topSpeedKmh} km/h`) +
      bar('ACCELERATION', c.accel / 1.2, `${Math.round(c.accel * 100)}`) +
      bar('HANDLING', c.handling / 1.1, `${Math.round(c.handling * 100)}`) +
      bar('NITRO TOP SPEED', (c.topSpeedKmh * 1.22 - 260) / 160, `${Math.round(c.topSpeedKmh * 1.22)} km/h`);
  }

  // ---------------- mode ----------------
  buildMode() {
    document.querySelectorAll('.mode-card').forEach((el) =>
      el.addEventListener('click', () => {
        audio.click();
        this.sel.mode = el.dataset.mode;
        document.querySelectorAll('.mode-card').forEach((m) => m.classList.toggle('selected', m === el));
        $('mode-start').textContent = this.sel.mode === 'group' ? 'OPEN LOBBY ▶' : 'START ▶';
      })
    );
    const seg = (root, items, get, set) => {
      root.innerHTML = '';
      items.forEach(([val, label]) => {
        const b = document.createElement('button');
        b.textContent = label;
        b.classList.toggle('on', get() === val);
        b.addEventListener('click', () => {
          audio.click();
          set(val);
          [...root.children].forEach((x) => x.classList.toggle('on', x === b));
        });
        root.appendChild(b);
      });
    };
    seg($('opt-dist'), RACE_DISTANCES_KM.map((k) => [k, `${k} KM`]), () => this.sel.distanceKm, (v) => (this.sel.distanceKm = v));
    seg($('opt-diff'), Object.entries(DIFFICULTY).map(([k, d]) => [k, d.label]), () => this.sel.difficulty, (v) => (this.sel.difficulty = v));
    $('mode-start').addEventListener('click', () => {
      audio.click();
      audio.unlock();
      this.save();
      if (this.sel.mode === 'group') return this.go('lobby');
      this.startRace();
    });
  }

  renderSummary() {
    const s = this.sel;
    if (!s.character) return;
    $('mode-summary').innerHTML = `<img src="${imageURL(s.character.image)}" alt=""><span>${s.character.name} · ${s.ability ? s.ability.icon + ' ' + s.ability.name : ''} · ${s.car.brand}</span>`;
  }

  startRace() {
    document.querySelectorAll('.screen').forEach((x) => x.classList.remove('active'));
    this.current = 'race';
    this.game.startRace({ ...this.sel, onFinish: (res) => this.showResults(res) });
  }

  // ---------------- pause / results ----------------
  buildPauseResults() {
    $('p-resume').addEventListener('click', () => this.game.resume());
    $('p-restart').addEventListener('click', () => {
      this.go('race-none');
      this.startRace();
    });
    $('p-quit').addEventListener('click', () => {
      this.game.quit();
      this.go('menu');
    });
    $('r-again').addEventListener('click', () => {
      audio.click();
      this.startRace();
    });
    $('r-setup').addEventListener('click', () => {
      audio.click();
      this.game.quit();
      this.go('char');
    });
    $('r-menu').addEventListener('click', () => {
      audio.click();
      this.game.quit();
      this.go('menu');
    });
  }

  showPause(on) {
    $('s-pause').classList.toggle('active', on);
  }

  showResults(res) {
    const { order, player, stats } = res;
    const place = order.indexOf(player) + 1;
    $('res-title').textContent = place === 1 ? '🏆 YOU WIN!' : `YOU FINISHED P${place}`;
    const pod = $('podium');
    pod.innerHTML = '';
    [1, 0, 2].forEach((i) => {
      const r = order[i];
      if (!r) return;
      pod.insertAdjacentHTML('beforeend', `<div class="pod p${i + 1}"><img src="${imageURL(r.character.image)}" alt=""><div class="nm">${r.character.name}</div><div class="blk">${i + 1}</div></div>`);
    });
    const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
    $('res-table').innerHTML = order
      .map(
        (r, i) =>
          `<div class="res-row${r === player ? ' you' : ''}"><span class="p">${i + 1}</span><img src="${imageURL(r.character.image)}" alt=""><span>${r.character.name}${r.character.special ? ' ⭐' : ''}</span><span class="hide-sm">${r.car.brand}</span><span>${r.finished ? fmt(r.finishTime) : '+' + Math.round(order[0].distance - r.distance) + ' m'}</span><span class="hide-sm">${Math.round(r.topKmh)} km/h</span></div>`
      )
      .join('');
    $('res-stats').innerHTML = [
      ['TOP SPEED', `${Math.round(player.topKmh)} km/h`],
      ['NEAR MISSES', player.nearMisses],
      ['OVERTAKES', stats.overtakes],
      ['CRASHES', player.crashes],
      ['ABILITY USES', stats.abilityUses],
    ]
      .map(([k, v]) => `<div>${k}<b>${v}</b></div>`)
      .join('');
    this.go('results');
    if (place === 1) audio.win();
  }
}

export { ALL_CHARS };
