// All Socket.IO events between the browsers and the server.
//
//  browser → server                         server → browser
//  hello {name, characterId, carId, ...}    lobby {players, rooms}      (who's online)
//  profile {...}                            room {...} | null           (your room)
//  room:create {km} / room:join {roomId}    invite {inviteId, from, km} (someone invited you)
//  room:leave / room:km {km}                invite:answer {by, accept}  (your invite was answered)
//  invite {to} / invite:answer {id, accept} race:start {players, km}
//  race:start / race:state / race:finish    race:snap / race:finished / race:left / race:results
import { publicPlayer } from '../players/PlayerRegistry.js';
import { MAX_PLAYERS } from '../rooms/RoomManager.js';

const INVITE_TTL_MS = 30000;
const STATE_MIN_GAP_MS = 40; // ignore position spam above ~25 Hz

export function attachHandlers(io, players, rooms) {
  const invites = new Map();
  let inviteSeq = 1;
  let lobbyDirty = false;
  const markLobby = () => (lobbyDirty = true);
  const lobbyData = () => ({ players: players.list(), rooms: rooms.list(), max: MAX_PLAYERS });

  // batch lobby updates (at most ~3 per second)
  setInterval(() => {
    if (!lobbyDirty) return;
    lobbyDirty = false;
    io.to('lobby').emit('lobby', lobbyData());
  }, 300);

  // forget invites nobody answered
  setInterval(() => {
    const now = Date.now();
    for (const [id, inv] of invites) if (inv.expires < now) invites.delete(id);
  }, 10000);

  io.on('connection', (socket) => {
    let me = null;
    const reply = (fn, v) => typeof fn === 'function' && fn(v);
    const needMe = (fn) => {
      if (me) return true;
      reply(fn, { ok: false, error: 'Not signed in yet.' });
      return false;
    };

    socket.on('hello', (info, fn) => {
      if (me) players.update(me, info || {});
      else me = players.add(socket, info || {});
      socket.join('lobby');
      markLobby();
      reply(fn, { ok: true, id: me.id, max: MAX_PLAYERS });
      socket.emit('lobby', lobbyData());
    });

    socket.on('profile', (info) => {
      if (!me) return;
      players.update(me, info || {});
      markLobby();
      const room = rooms.get(me.roomId);
      if (room) rooms.emitRoom(room);
    });

    socket.on('room:create', (d, fn) => {
      if (!needMe(fn)) return;
      if (me.status === 'racing') return reply(fn, { ok: false, error: 'Finish your race first.' });
      const room = rooms.create(me, d?.km);
      markLobby();
      reply(fn, { ok: true, room: rooms.publicRoom(room) });
    });

    socket.on('room:join', (d, fn) => {
      if (!needMe(fn)) return;
      const res = rooms.join(rooms.get(String(d?.roomId || '')), me);
      markLobby();
      reply(fn, res);
    });

    socket.on('room:leave', (_d, fn) => {
      if (!me) return reply(fn, { ok: true });
      rooms.leave(me);
      markLobby();
      reply(fn, { ok: true });
    });

    socket.on('room:km', (d) => {
      if (!me) return;
      rooms.setKm(rooms.get(me.roomId), me, d?.km);
      markLobby();
    });

    socket.on('invite', (d, fn) => {
      if (!needMe(fn)) return;
      const target = players.get(String(d?.to || ''));
      if (!target) return reply(fn, { ok: false, error: 'That player just went offline.' });
      if (target.id === me.id) return reply(fn, { ok: false, error: "You can't invite yourself 😄" });
      if (target.status === 'racing') return reply(fn, { ok: false, error: `${target.name} is in a race right now.` });
      let room = rooms.get(me.roomId);
      if (!room) room = rooms.create(me, d?.km); // inviting someone opens a room for you
      if (room.state !== 'lobby') return reply(fn, { ok: false, error: 'Wait until your race ends.' });
      if (room.members.has(target.id)) return reply(fn, { ok: false, error: `${target.name} is already in your room.` });
      if (room.members.size >= MAX_PLAYERS) return reply(fn, { ok: false, error: 'Your room is full.' });
      const inv = { id: 'I' + inviteSeq++, from: me.id, to: target.id, roomId: room.id, expires: Date.now() + INVITE_TTL_MS };
      invites.set(inv.id, inv);
      target.socket.emit('invite', { inviteId: inv.id, from: publicPlayer(me), roomId: room.id, km: room.km, count: room.members.size });
      markLobby();
      reply(fn, { ok: true, room: rooms.publicRoom(room) });
    });

    socket.on('invite:answer', (d, fn) => {
      if (!needMe(fn)) return;
      const inv = invites.get(String(d?.inviteId || ''));
      if (!inv || inv.to !== me.id) return reply(fn, { ok: false, error: 'That invite expired.' });
      invites.delete(inv.id);
      const inviter = players.get(inv.from);
      const accept = !!d?.accept;
      let res = { ok: true };
      if (accept) res = rooms.join(rooms.get(inv.roomId), me);
      inviter?.socket.emit('invite:answer', { by: publicPlayer(me), accept: accept && res.ok });
      markLobby();
      reply(fn, res);
    });

    socket.on('race:start', (_d, fn) => {
      if (!needMe(fn)) return;
      const res = rooms.startRace(rooms.get(me.roomId), me);
      markLobby();
      reply(fn, res);
    });

    socket.on('race:state', (d) => {
      if (!me) return;
      const now = Date.now();
      if (now - me.lastState < STATE_MIN_GAP_MS) return;
      me.lastState = now;
      rooms.state(me, d);
    });

    socket.on('race:finish', (d) => {
      if (!me) return;
      rooms.finish(me, d?.time);
      markLobby();
    });

    socket.on('disconnect', () => {
      if (!me) return;
      rooms.leave(me);
      players.remove(me.id);
      for (const [id, inv] of invites) if (inv.from === me.id || inv.to === me.id) invites.delete(id);
      markLobby();
    });
  });
}
