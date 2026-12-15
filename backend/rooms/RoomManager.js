// Rooms: up to 50 players race together. The host starts the race; the server relays
// everyone's position 10× per second and decides the final results.
import { publicPlayer } from '../players/PlayerRegistry.js';

export const MAX_PLAYERS = 50;
const DISTANCES_KM = [3, 5, 10];
const SNAPSHOT_MS = 100; // positions broadcast rate (10 Hz)
const RESULTS_GRACE_MS = 45000; // after the first finisher, others get 45 s
const LANES = 5;

const validKm = (km) => (DISTANCES_KM.includes(Number(km)) ? Number(km) : 5);
const num = (v, lo, hi) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : 0;
};

let roomSeq = 1;

export class RoomManager {
  constructor(io, players) {
    this.io = io;
    this.players = players;
    this.rooms = new Map();
  }

  get(id) {
    return this.rooms.get(id);
  }

  count() {
    return this.rooms.size;
  }

  create(host, km) {
    const id = 'R' + (roomSeq++).toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
    const room = { id, hostId: host.id, km: validKm(km), state: 'lobby', members: new Set(), race: null };
    this.rooms.set(id, room);
    this.join(room, host);
    return room;
  }

  /** Returns { ok } or { ok:false, error }. */
  join(room, p) {
    if (!room) return { ok: false, error: 'That room no longer exists.' };
    if (room.members.has(p.id)) return { ok: true, room: this.publicRoom(room) };
    if (room.state !== 'lobby') return { ok: false, error: 'That room is racing right now – try again after the race.' };
    if (room.members.size >= MAX_PLAYERS) return { ok: false, error: `Room is full (${MAX_PLAYERS}/${MAX_PLAYERS}).` };
    if (p.roomId) this.leave(p);
    room.members.add(p.id);
    p.roomId = room.id;
    p.status = 'room';
    p.socket.join(room.id);
    this.emitRoom(room);
    return { ok: true, room: this.publicRoom(room) };
  }

  leave(p) {
    const room = this.rooms.get(p.roomId);
    p.roomId = null;
    p.status = 'lobby';
    if (!room) return;
    room.members.delete(p.id);
    p.socket.leave(room.id);
    p.socket.emit('room', null);
    if (room.race) {
      room.race.states.delete(p.id);
      this.io.to(room.id).emit('race:left', { id: p.id, name: p.name });
    }
    if (room.members.size === 0) {
      this.stopRace(room);
      this.rooms.delete(room.id);
      return;
    }
    if (room.hostId === p.id) room.hostId = room.members.values().next().value; // pass host on
    if (room.race) this.checkRaceEnd(room);
    this.emitRoom(room);
  }

  setKm(room, p, km) {
    if (!room || room.hostId !== p.id || room.state !== 'lobby') return;
    room.km = validKm(km);
    this.emitRoom(room);
  }

  publicRoom(room) {
    return {
      id: room.id,
      hostId: room.hostId,
      km: room.km,
      state: room.state,
      max: MAX_PLAYERS,
      players: [...room.members].map((id) => this.players.get(id)).filter(Boolean).map(publicPlayer),
    };
  }

  emitRoom(room) {
    this.io.to(room.id).emit('room', this.publicRoom(room));
  }

  /** Short list for the lobby screen. */
  list() {
    return [...this.rooms.values()].map((r) => ({
      id: r.id,
      host: this.players.get(r.hostId)?.name || '?',
      count: r.members.size,
      max: MAX_PLAYERS,
      state: r.state,
      km: r.km,
    }));
  }

  // ------------------------------------------------------------------ race
  startRace(room, p) {
    if (!room) return { ok: false, error: 'You are not in a room.' };
    if (room.hostId !== p.id) return { ok: false, error: 'Only the host can start the race.' };
    if (room.state !== 'lobby') return { ok: false, error: 'Race already running.' };
    const members = [...room.members].map((id) => this.players.get(id)).filter(Boolean);
    room.state = 'racing';
    room.race = {
      id: room.id + '-' + Date.now().toString(36),
      startedAt: Date.now(),
      km: room.km,
      states: new Map(),
      finished: new Map(), // id -> time (s)
      entrants: new Map(members.map((m) => [m.id, { name: m.name, characterId: m.characterId, carId: m.carId }])),
      lastDist: new Map(),
      snapTimer: null,
      graceTimer: null,
      maxTimer: null,
    };
    for (const m of members) m.status = 'racing';
    const grid = members.map((m, i) => ({ ...publicPlayer(m), lane: i % LANES, row: Math.floor(i / LANES) }));
    this.io.to(room.id).emit('race:start', { raceId: room.race.id, km: room.km, players: grid });
    // 10 Hz position snapshots: [id, distance, x, speed, flags, effect]
    room.race.snapTimer = setInterval(() => {
      const s = [];
      for (const [id, st] of room.race.states) s.push([id, st.d, st.x, st.v, st.f, st.a]);
      if (s.length) this.io.to(room.id).volatile.emit('race:snap', { s });
    }, SNAPSHOT_MS);
    // safety net: nobody can hold a room forever (slowest sensible pace + 1 min)
    room.race.maxTimer = setTimeout(() => this.endRace(room), (room.km * 1000) / 25 * 1000 + 60000);
    this.emitRoom(room);
    return { ok: true };
  }

  state(p, data) {
    const room = this.rooms.get(p.roomId);
    if (!room?.race || !room.race.entrants.has(p.id) || room.race.finished.has(p.id)) return;
    const st = {
      d: Math.round(num(data?.d, 0, 20000) * 10) / 10,
      x: Math.round(num(data?.x, -15, 15) * 100) / 100,
      v: Math.round(num(data?.v, 0, 250) * 10) / 10,
      f: Math.round(num(data?.f, 0, 255)),
      a: typeof data?.a === 'string' ? data.a.replace(/[^a-z]/g, '').slice(0, 8) : '',
    };
    room.race.states.set(p.id, st);
    room.race.lastDist.set(p.id, st.d);
  }

  finish(p, time) {
    const room = this.rooms.get(p.roomId);
    const race = room?.race;
    if (!race || !race.entrants.has(p.id) || race.finished.has(p.id)) return;
    // a finish only counts if the server saw you get close to the line
    if ((race.lastDist.get(p.id) || 0) < race.km * 1000 - 400) return;
    const t = Math.round(num(time, 1, 3600) * 100) / 100;
    race.finished.set(p.id, t);
    race.states.set(p.id, { ...(race.states.get(p.id) || { x: 0, v: 0, f: 0, a: '' }), d: race.km * 1000 });
    const place = [...race.finished.values()].filter((x) => x <= t).length;
    this.io.to(room.id).emit('race:finished', { id: p.id, time: t, place });
    if (race.finished.size === 1) race.graceTimer = setTimeout(() => this.endRace(room), RESULTS_GRACE_MS);
    this.checkRaceEnd(room);
  }

  checkRaceEnd(room) {
    const race = room.race;
    if (!race) return;
    const stillRacing = [...room.members].filter((id) => race.entrants.has(id) && !race.finished.has(id));
    if (stillRacing.length === 0) this.endRace(room);
  }

  stopRace(room) {
    const race = room.race;
    if (!race) return;
    clearInterval(race.snapTimer);
    clearTimeout(race.graceTimer);
    clearTimeout(race.maxTimer);
  }

  endRace(room) {
    const race = room.race;
    if (!race) return;
    this.stopRace(room);
    const results = [...race.entrants].map(([id, e]) => ({
      id,
      name: e.name,
      characterId: e.characterId,
      carId: e.carId,
      time: race.finished.get(id) ?? null,
      distance: race.lastDist.get(id) || 0,
      left: !room.members.has(id),
    }));
    results.sort((a, b) => {
      if (a.time !== null && b.time !== null) return a.time - b.time;
      if (a.time !== null || b.time !== null) return a.time !== null ? -1 : 1;
      return b.distance - a.distance;
    });
    results.forEach((r, i) => (r.place = i + 1));
    this.io.to(room.id).emit('race:results', { raceId: race.id, km: race.km, results });
    room.race = null;
    room.state = 'lobby';
    for (const id of room.members) {
      const m = this.players.get(id);
      if (m) m.status = 'room';
    }
    this.emitRoom(room);
  }
}
