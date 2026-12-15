// Talks to the multiplayer server (backend/) over Socket.IO.
// Status: 'no-server' (none configured) · 'connecting' · 'online' · 'offline'.
import { io } from 'socket.io-client';
import { resolveServerURL } from './config.js';

const EVENTS = ['lobby', 'room', 'invite', 'invite:answer', 'race:start', 'race:snap', 'race:finished', 'race:left', 'race:results'];

class NetClient {
  constructor() {
    this.url = resolveServerURL();
    this.socket = null;
    this.status = this.url ? 'offline' : 'no-server';
    this.id = null;
    this.handlers = new Map();
    this.profile = null;
  }

  on(ev, fn) {
    if (!this.handlers.has(ev)) this.handlers.set(ev, new Set());
    this.handlers.get(ev).add(fn);
    return () => this.handlers.get(ev).delete(fn);
  }

  fire(ev, data) {
    for (const fn of this.handlers.get(ev) || []) {
      try {
        fn(data);
      } catch (e) {
        console.error(e);
      }
    }
  }

  setStatus(s) {
    if (this.status === s) return;
    this.status = s;
    this.fire('status', s);
  }

  get online() {
    return this.status === 'online';
  }

  /** Connect (once) and say hello with your racer. Safe to call repeatedly. */
  connect(profile) {
    this.profile = profile;
    if (!this.url) return this.setStatus('no-server');
    if (this.socket) {
      if (this.socket.connected) this.hello();
      return;
    }
    this.setStatus('connecting');
    const s = io(this.url, { transports: ['websocket', 'polling'], reconnection: true, reconnectionDelay: 1000, reconnectionDelayMax: 5000, timeout: 8000 });
    this.socket = s;
    s.on('connect', () => {
      this.setStatus('online');
      this.hello();
    });
    s.on('disconnect', () => {
      this.id = null;
      this.setStatus('offline');
      this.fire('room', null);
    });
    s.on('connect_error', () => this.setStatus('offline'));
    for (const ev of EVENTS) s.on(ev, (d) => this.fire(ev, d));
  }

  hello() {
    this.socket.emit('hello', this.profile, (r) => {
      if (r?.ok) {
        this.id = r.id;
        this.fire('welcome', r);
      }
    });
  }

  updateProfile(profile) {
    this.profile = profile;
    if (this.online) this.socket.emit('profile', profile);
  }

  /** Request with a reply. Resolves { ok, ... } – never rejects. */
  call(ev, data) {
    return new Promise((resolve) => {
      if (!this.online) return resolve({ ok: false, error: 'Not connected to the server.' });
      const t = setTimeout(() => resolve({ ok: false, error: 'Server did not answer.' }), 6000);
      this.socket.emit(ev, data, (r) => {
        clearTimeout(t);
        resolve(r || { ok: true });
      });
    });
  }

  send(ev, data) {
    if (this.online) this.socket.emit(ev, data);
  }

  /** Position updates: dropped (not queued) if the connection hiccups. */
  sendState(st) {
    if (this.online) this.socket.volatile.emit('race:state', st);
  }
}

export const net = new NetClient();
