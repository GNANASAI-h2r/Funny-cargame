// Slow traffic: cars, hatchbacks, vans, buses, lorries and auto-rickshaws.
// Spawned far ahead (hidden by fog), removed once behind the player. Pooled for speed.
import { buildTraffic, TRAFFIC_TYPES } from '../cars/carModels.js';
import { ROAD } from './settings.js';

const TYPES = Object.keys(TRAFFIC_TYPES);
const TOTAL_W = TYPES.reduce((s, t) => s + TRAFFIC_TYPES[t].weight, 0);

function pickType() {
  let r = Math.random() * TOTAL_W;
  for (const t of TYPES) if ((r -= TRAFFIC_TYPES[t].weight) <= 0) return t;
  return 'sedan';
}

class TrafficCar {
  constructor(type, color) {
    this.type = type;
    this.mesh = buildTraffic(type, color);
    this.halfW = this.mesh.userData.width / 2;
    this.halfL = this.mesh.userData.length / 2;
  }
  place(lane, z, speed) {
    this.lane = lane;
    this.x = ROAD.laneX(lane);
    this.targetX = this.x;
    this.z = z;
    this.speed = this.baseSpeed = speed;
    this.flying = false;
    this.zapped = 0;
    this.passed = false;
    this.mesh.position.set(this.x, 0, z);
    this.mesh.rotation.set(0, 0, 0);
    this.mesh.visible = true;
    this.laneTimer = 4 + Math.random() * 10;
  }
}

export class TrafficManager {
  constructor(scene) {
    this.scene = scene;
    this.active = [];
    this.pool = [];
    this.target = 30;
    this.laneChange = 0.02;
  }

  reset(diff) {
    for (const c of this.active) this.release(c);
    this.active.length = 0;
    this.target = diff.traffic;
    this.laneChange = diff === undefined ? 0 : diff.aiMistakes < 0.1 ? 0.05 : diff.aiMistakes > 0.3 ? 0 : 0.02;
  }

  obtain(type) {
    const i = this.pool.findIndex((c) => c.type === type);
    let c;
    if (i >= 0) c = this.pool.splice(i, 1)[0];
    else {
      const T = TRAFFIC_TYPES[type];
      c = new TrafficCar(type, T.colors[Math.floor(Math.random() * T.colors.length)]);
    }
    this.scene.add(c.mesh);
    return c;
  }

  release(c) {
    this.scene.remove(c.mesh);
    this.pool.push(c);
  }

  /** Is there room for a vehicle of half-length hl in lane at z? */
  canPlace(lane, z, hl) {
    let near = 0;
    for (const o of this.active) {
      const dz = Math.abs(o.z - z);
      if (o.lane === lane && dz < hl + o.halfL + 14) return false;
      if (dz < 16) near++;
    }
    return near < ROAD.lanes - 2; // always leave at least 2 lanes open
  }

  spawn(zMin, zMax, avoid = []) {
    const type = pickType();
    const T = TRAFFIC_TYPES[type];
    for (let tries = 0; tries < 6; tries++) {
      const lane = Math.floor(Math.random() * ROAD.lanes);
      const z = zMin + Math.random() * (zMax - zMin);
      if (!this.canPlace(lane, z, T.len / 2)) continue;
      if (avoid.some((r) => Math.abs(r.z - z) < 30)) continue;
      const c = this.obtain(type);
      c.place(lane, z, T.speed[0] + Math.random() * (T.speed[1] - T.speed[0]));
      this.active.push(c);
      return c;
    }
    return null;
  }

  /** Fill the road ahead at race start (keeps the start grid clear). */
  fill(playerZ, racers) {
    for (let i = 0; i < this.target * 3 && this.active.length < this.target; i++) this.spawn(playerZ - 780, playerZ - 140, racers);
  }

  update(dt, playerZ, timeScaleFor, progress) {
    const want = Math.round(this.target * (0.75 + 0.35 * Math.min(1, progress)));
    if (this.active.length < want) this.spawn(playerZ - 800, playerZ - 560);

    for (let i = this.active.length - 1; i >= 0; i--) {
      const c = this.active[i];
      const ts = timeScaleFor(c);
      if (c.flying) {
        c.vy -= 22 * dt;
        c.x += c.vx * dt;
        c.mesh.position.y += c.vy * dt;
        c.z -= c.vz * dt;
        c.mesh.rotation.x += c.spinX * dt;
        c.mesh.rotation.z += c.spinZ * dt;
        c.life -= dt;
        c.mesh.position.x = c.x;
        c.mesh.position.z = c.z;
        if (c.life <= 0 || c.mesh.position.y < -5) {
          this.active.splice(i, 1);
          this.release(c);
        }
        continue;
      }
      // follow the vehicle ahead in the same lane
      let sp = c.baseSpeed;
      for (const o of this.active) {
        if (o === c || o.flying || Math.abs(o.x - c.x) > 2.5) continue;
        const gap = c.z - o.z - c.halfL - o.halfL;
        if (gap > 0 && gap < 16) sp = Math.min(sp, o.speed * (gap < 6 ? 0.8 : 1));
      }
      if (c.zapped > 0) {
        c.zapped -= dt;
        sp *= 0.5;
      }
      c.speed += (sp - c.speed) * Math.min(1, dt * 2);
      // occasional lazy lane change
      c.laneTimer -= dt;
      if (this.laneChange > 0 && c.laneTimer <= 0) {
        c.laneTimer = 5 + Math.random() * 12;
        if (Math.random() < this.laneChange * 20) {
          const nl = c.lane + (Math.random() < 0.5 ? -1 : 1);
          if (nl >= 0 && nl < ROAD.lanes && this.laneFree(nl, c)) {
            c.lane = nl;
            c.targetX = ROAD.laneX(nl);
          }
        }
      }
      const dx = c.targetX - c.x;
      c.x += Math.sign(dx) * Math.min(Math.abs(dx), 1.4 * dt);
      c.z -= c.speed * dt * ts;
      c.mesh.position.set(c.x, 0, c.z);
      c.mesh.rotation.y = -Math.sign(dx) * Math.min(0.08, Math.abs(dx) * 0.05);
      if (c.z > playerZ + 90) {
        this.active.splice(i, 1);
        this.release(c);
      }
    }
  }

  laneFree(lane, self) {
    const x = ROAD.laneX(lane);
    return !this.active.some((o) => o !== self && Math.abs(o.x - x) < 2.6 && Math.abs(o.z - self.z) < self.halfL + o.halfL + 10);
  }

  /** Send a vehicle flying (turbo smash / electric zap / shockwave). */
  launch(c, dirX = 0, power = 1) {
    if (c.flying) return;
    c.flying = true;
    c.vx = dirX * (6 + Math.random() * 6) * power;
    c.vy = (7 + Math.random() * 5) * power;
    c.vz = c.speed * 1.4 + 10;
    c.spinX = (Math.random() - 0.5) * 6;
    c.spinZ = (Math.random() - 0.5) * 8 + dirX * 4;
    c.life = 2.2;
  }

  /** Nudge out of the way (bumped from the side). */
  nudge(c, dx) {
    c.x += dx;
    c.targetX = Math.max(-ROAD.halfWidth + c.halfW, Math.min(ROAD.halfWidth - c.halfW, c.x));
  }
}
