// Everyone currently connected to the server.
// A "player" exists from the moment a browser says hello until it disconnects.

const MAX_NAME = 20;

/** Names are typed/chosen by users: strip anything that could become HTML, trim, cap length. */
export function cleanName(s) {
  return String(s ?? '')
    .replace(/[<>"'`&]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME) || 'Racer';
}

/** Character / car / ability ids only ever contain letters, digits, - and _. */
export function cleanId(s) {
  return String(s ?? '').replace(/[^a-z0-9_-]/gi, '').slice(0, 40);
}

/** What other players are allowed to see about you. */
export function publicPlayer(p) {
  return {
    id: p.id,
    name: p.name,
    characterId: p.characterId,
    carId: p.carId,
    abilityId: p.abilityId,
    roomId: p.roomId,
    status: p.status, // 'lobby' | 'room' | 'racing'
  };
}

export class PlayerRegistry {
  constructor() {
    this.byId = new Map();
  }

  add(socket, info = {}) {
    const p = {
      id: socket.id,
      socket,
      name: cleanName(info.name),
      characterId: cleanId(info.characterId),
      carId: cleanId(info.carId),
      abilityId: cleanId(info.abilityId),
      roomId: null,
      status: 'lobby',
      lastState: 0,
    };
    this.byId.set(p.id, p);
    return p;
  }

  update(p, info = {}) {
    if (info.name !== undefined) p.name = cleanName(info.name);
    if (info.characterId !== undefined) p.characterId = cleanId(info.characterId);
    if (info.carId !== undefined) p.carId = cleanId(info.carId);
    if (info.abilityId !== undefined) p.abilityId = cleanId(info.abilityId);
  }

  get(id) {
    return this.byId.get(id);
  }

  remove(id) {
    this.byId.delete(id);
  }

  count() {
    return this.byId.size;
  }

  list() {
    return [...this.byId.values()].map(publicPlayer);
  }
}
