// Menus: main → character → ability → car → mode → race / lobby, plus pause + results.
import { CHARACTERS, SPECIAL_CHARACTERS } from '../characters/characters.js';
import { ABILITIES } from '../abilities/abilities.js';
import { CARS } from '../cars/carConfigs.js';
import { DIFFICULTY, RACE_DISTANCES_KM } from '../game/settings.js';
import { audio } from '../audio/AudioEngine.js';
import { imageURL, esc } from './assets.js';
import { net } from '../multiplayer/NetClient.js';
import { MAX_ROOM } from '../multiplayer/limits.js';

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
    this.buildLobby();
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
    if (name === 'lobby') this.openLobby();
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
      if (this.game.online) net.call('room:leave'); // leaving an online race = leaving the room
      this.game.quit();
      this.go('menu');
    });
    $('r-again').addEventListener('click', () => {
      audio.click();
      if (this.lastOnline) {
        this.game.quit();
        return this.go('lobby');
      }
      this.startRace();
    });
    $('r-setup').addEventListener('click', () => {
      audio.click();
      this.game.quit();
      this.go('char');
    });
    $('r-menu').addEventListener('click', () => {
      audio.click();
      if (this.lastOnline) net.call('room:leave');
      this.game.quit();
      this.go('menu');
    });
  }

  showPause(on) {
    $('s-pause').classList.toggle('active', on);
    $('p-restart').classList.toggle('hidden', !!this.game.online);
    $('p-quit').textContent = this.game.online ? '⌂ LEAVE ONLINE RACE' : '⌂ MAIN MENU';
  }

  showResults(res) {
    const { order, player, stats, online } = res;
    this.lastOnline = !!online;
    $('r-again').textContent = online ? '◀ BACK TO ROOM' : '↻ RACE AGAIN';
    $('r-setup').classList.toggle('hidden', !!online);
    const place = order.indexOf(player) + 1;
    $('res-title').textContent = place === 1 ? '🏆 YOU WIN!' : `YOU FINISHED P${place}`;
    const pod = $('podium');
    pod.innerHTML = '';
    [1, 0, 2].forEach((i) => {
      const r = order[i];
      if (!r) return;
      pod.insertAdjacentHTML('beforeend', `<div class="pod p${i + 1}"><img src="${imageURL(r.character.image)}" alt=""><div class="nm">${esc(r.character.name)}</div><div class="blk">${i + 1}</div></div>`);
    });
    const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
    $('res-table').innerHTML = order
      .map(
        (r, i) =>
          `<div class="res-row${r === player ? ' you' : ''}"><span class="p">${i + 1}</span><img src="${imageURL(r.character.image)}" alt=""><span>${esc(r.character.name)}${r.character.special ? ' ⭐' : ''}</span><span class="hide-sm">${r.car.brand}</span><span>${r.finished ? fmt(r.finishTime) : online ? 'DNF · ' + Math.round(r.distance) + ' m' : '+' + Math.round(order[0].distance - r.distance) + ' m'}</span><span class="hide-sm">${Math.round(r.topKmh)} km/h</span></div>`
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

// ======================================================================
//  ONLINE LOBBY (group racing)
// ======================================================================
Screens.prototype.profile = function () {
  const s = this.sel;
  return { name: s.character?.name || 'Racer', characterId: s.character?.id, carId: s.car?.id, abilityId: s.ability?.id };
};

Screens.prototype.buildLobby = function () {
  this.lobby = { players: [], rooms: [] };
  this.room = null;
  this.invitesSent = new Set();
  net.on('status', () => this.renderLobby());
  net.on('welcome', () => this.renderLobby());
  net.on('lobby', (d) => {
    this.lobby = d;
    this.renderLobby();
  });
  net.on('room', (r) => {
    this.room = r;
    if (!r) this.invitesSent.clear();
    this.renderLobby();
  });
  net.on('invite', (inv) => this.showInvite(inv));
  net.on('invite:answer', ({ by, accept }) => {
    this.invitesSent.delete(by.id);
    this.lobbyNote(`${by.name} ${accept ? 'joined your room ✅' : 'declined your invite ❌'}`);
    this.renderLobby();
  });
  net.on('race:start', (d) => this.startOnline(d));

  $('lobby-back').addEventListener('click', () => {
    if (this.room) net.call('room:leave');
  });
  $('room-start').addEventListener('click', async () => {
    audio.click();
    audio.unlock();
    const r = await net.call('race:start');
    if (!r.ok) this.lobbyNote(r.error);
  });
  $('lobby-players').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-invite]');
    if (!b) return;
    audio.click();
    b.disabled = true;
    const r = await net.call('invite', { to: b.dataset.invite, km: this.sel.distanceKm });
    if (r.ok) {
      this.invitesSent.add(b.dataset.invite);
      this.lobbyNote('Invite sent – waiting for an answer…');
    } else this.lobbyNote(r.error);
    this.renderLobby();
  });
  $('room-box').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    audio.click();
    let r = { ok: true };
    if (b.dataset.join) r = await net.call('room:join', { roomId: b.dataset.join });
    else if (b.id === 'room-create') r = await net.call('room:create', { km: this.sel.distanceKm });
    else if (b.id === 'room-leave') r = await net.call('room:leave');
    else if (b.dataset.km) net.send('room:km', { km: Number(b.dataset.km) });
    if (!r.ok) this.lobbyNote(r.error);
  });
  $('inv-yes').addEventListener('click', () => this.answerInvite(true));
  $('inv-no').addEventListener('click', () => this.answerInvite(false));
};

Screens.prototype.openLobby = function () {
  net.connect(this.profile());
  net.updateProfile(this.profile());
  this.renderLobby();
};

Screens.prototype.lobbyNote = function (text) {
  const m = $('lobby-msg');
  m.classList.remove('hidden');
  m.textContent = text;
  clearTimeout(this._noteT);
  this._noteT = setTimeout(() => this.renderLobby(), 4000);
};

const charFor = (id) => ALL_CHARS.find((c) => c.id === id);
const face = (p) => {
  const c = charFor(p.characterId);
  return c ? `<img src="${imageURL(c.image)}" alt="">` : `<span class="ini">${esc((p.name || '?')[0])}</span>`;
};

Screens.prototype.renderLobby = function () {
  if (this.current !== 'lobby') return;
  const st = net.status;
  const chip = $('lobby-status');
  chip.className = 'chip ' + (st === 'online' ? 'ok' : st === 'connecting' ? 'warn' : 'bad');
  chip.textContent = { online: '● ONLINE', connecting: 'CONNECTING…', offline: 'OFFLINE', 'no-server': 'NO SERVER' }[st];
  const msg = $('lobby-msg');
  const note = (html) => {
    msg.classList.remove('hidden');
    msg.innerHTML = html;
  };
  msg.classList.add('hidden');
  if (st === 'no-server')
    note(`<b>No multiplayer server is connected to this copy of the game.</b> Group racing needs the Node.js server in <code>backend/</code>. Open the game from the server's own address (for example your Render link), or add <code>?server=https://your-server</code> to this page's address. Solo racing works without it. No fake players are ever shown here.`);
  else if (st === 'offline') note(`Can't reach the multiplayer server at <code>${esc(net.url)}</code> – retrying… (free servers can take ~50 s to wake up).`);
  else if (st === 'connecting') note('Connecting to the multiplayer server…');

  const me = this.sel;
  $('lobby-me').innerHTML = me.character ? `<img src="${imageURL(me.character.image)}" alt=""><span>${esc(me.character.name)} · ${esc(me.car.brand)}${me.ability ? ' · ' + me.ability.icon : ''}</span>` : '';

  // ---- online players
  const online = st === 'online';
  const players = online ? [...this.lobby.players].sort((a, b) => (a.id === net.id ? -1 : b.id === net.id ? 1 : a.name.localeCompare(b.name))) : [];
  $('lobby-count').textContent = players.length;
  const room = online ? this.room : null;
  $('lobby-players').innerHTML = players.length
    ? players
        .map((p) => {
          const mine = p.id === net.id;
          const inMyRoom = room && room.players.some((x) => x.id === p.id);
          const label = mine ? 'YOU' : p.status === 'racing' ? 'RACING' : inMyRoom ? 'IN YOUR ROOM' : p.status === 'room' ? 'IN A ROOM' : 'FREE';
          const sent = this.invitesSent.has(p.id);
          const btn = mine || inMyRoom ? '' : `<button data-invite="${esc(p.id)}" class="${sent ? 'sent' : ''}" ${p.status === 'racing' || sent || room?.state === 'racing' ? 'disabled' : ''}>${sent ? 'SENT' : 'INVITE'}</button>`;
          const car = CARS.find((c) => c.id === p.carId);
          return `<div class="prow${mine ? ' me' : ''}">${face(p)}<div class="who"><b>${esc(p.name)}</b><small>${car ? esc(car.brand) : ''}</small></div><span class="st ${p.status}">${label}</span>${btn}</div>`;
        })
        .join('')
    : `<div class="empty-note">${online ? 'Nobody else online yet.<br>Ask your friends to open the game and tap GROUP RACE.' : 'Not connected.'}</div>`;

  // ---- room / rooms
  const box = $('room-box');
  const start = $('room-start');
  if (!online) {
    $('room-title').textContent = 'ROOMS';
    box.innerHTML = '<div class="empty-note">Rooms appear here once you are online.</div>';
    start.disabled = true;
    start.textContent = 'START RACE ▶';
    return;
  }
  if (!room) {
    const open = (this.lobby.rooms || []).filter((r) => r.state === 'lobby' && r.count < r.max);
    $('room-title').textContent = 'ROOMS';
    box.innerHTML =
      `<div class="room-actions" style="margin:0 0 12px"><button class="btn primary" id="room-create">＋ CREATE ROOM</button></div>` +
      (open.length
        ? `<div class="plist">${open
            .map((r) => `<div class="prow"><span class="ini">🏁</span><div class="who"><b>${esc(r.host)}'s room</b><small>${r.count} / ${r.max} · ${r.km} KM</small></div><button data-join="${esc(r.id)}">JOIN</button></div>`)
            .join('')}</div>`
        : `<div class="empty-note">No open rooms. Create one, or tap INVITE next to a friend – that makes a room for you.</div>`);
    start.disabled = true;
    start.textContent = 'JOIN OR CREATE A ROOM';
    return;
  }
  const host = room.hostId === net.id;
  $('room-title').innerHTML = `MY ROOM <span class="count">${room.players.length} / ${room.max || MAX_ROOM}</span>`;
  const kmSeg = [3, 5, 10].map((k) => `<button data-km="${k}" class="${room.km === k ? 'on' : ''}" ${host ? '' : 'disabled'}>${k} KM</button>`).join('');
  box.innerHTML =
    `<div class="room-head"><span>${host ? '👑 You are the host' : 'Waiting for the host to start'}</span><div class="seg">${kmSeg}</div></div>` +
    `<div class="plist">${room.players
      .map((p) => `<div class="prow${p.id === net.id ? ' me' : ''}">${face(p)}<div class="who"><b>${esc(p.name)}${p.id === room.hostId ? ' 👑' : ''}</b><small>${esc(CARS.find((c) => c.id === p.carId)?.brand || '')}</small></div>${p.id === net.id ? '<span class="st">YOU</span>' : ''}</div>`)
      .join('')}</div>` +
    `<div class="room-actions"><button class="btn ghost" id="room-leave">LEAVE ROOM</button></div>`;
  start.disabled = !host || room.state !== 'lobby';
  start.textContent = room.state === 'racing' ? 'RACE IN PROGRESS…' : host ? `START RACE (${room.players.length}) ▶` : 'WAITING FOR HOST…';
};

Screens.prototype.showInvite = function (inv) {
  this.pendingInvite = inv;
  const c = charFor(inv.from.characterId);
  $('inv-img').src = c ? imageURL(c.image) : '';
  $('inv-name').textContent = inv.from.name;
  $('inv-km').textContent = `${inv.km} KM · ${inv.count} in the room`;
  $('invite-pop').classList.remove('hidden');
  audio.beep(true);
  const bar = $('inv-bar');
  bar.style.transition = 'none';
  bar.style.width = '100%';
  requestAnimationFrame(() => {
    bar.style.transition = 'width 30s linear';
    bar.style.width = '0%';
  });
  clearTimeout(this._invT);
  this._invT = setTimeout(() => this.answerInvite(false, true), 30000);
};

Screens.prototype.answerInvite = async function (accept, expired = false) {
  const inv = this.pendingInvite;
  $('invite-pop').classList.add('hidden');
  clearTimeout(this._invT);
  this.pendingInvite = null;
  if (!inv || expired) return;
  audio.click();
  if (accept && this.current !== 'lobby') {
    // accepting from anywhere (even mid solo race) takes you to the lobby
    this.game.quit();
    this.go('lobby');
  }
  const r = await net.call('invite:answer', { inviteId: inv.inviteId, accept });
  if (!r.ok && accept) this.lobbyNote(r.error);
};

Screens.prototype.startOnline = function (d) {
  $('invite-pop').classList.add('hidden');
  document.querySelectorAll('.screen').forEach((x) => x.classList.remove('active'));
  this.current = 'race';
  audio.unlock();
  this.game.startOnline({ ...this.sel, players: d.players, km: d.km, findChar: charFor, onFinish: (res) => this.showResults(res) });
};

export { ALL_CHARS };
