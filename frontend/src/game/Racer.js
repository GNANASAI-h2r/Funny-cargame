// A racing car driven by the player or by AI. Handles its own physics + visuals.
import { buildRaceCar } from '../cars/carModels.js';
import { PHYSICS, ROAD } from './settings.js';
import { SHOULDER } from '../environments/textures.js';

export class Racer {
  constructor({ character, car, color, isPlayer = false, x = 0, z = 0 }) {
    this.character = character;
    this.car = car;
    this.isPlayer = isPlayer;
    this.mesh = buildRaceCar(car, color);
    const u = this.mesh.userData;
    this.body = u.body;
    this.halfW = u.width / 2;
    this.halfL = u.length / 2;
    this.topSpeed = car.topSpeedKmh / 3.6;

    this.x = x;
    this.z = z;
    this.startZ = z;
    this.speed = 0;
    this.latVel = 0;
    this.accelNow = 0;
    this.nitro = 0.35;
    this.nitroOn = false;
    this.braking = false;
    this.crashT = 0;
    this.ghostT = 0;
    this.spin = 0;
    this.spinVel = 0;
    this.hop = 0;
    this.hopV = 0;
    this.wobble = 0;
    this.scraping = false;
    this.boostMul = 1;
    this.smash = false;
    this.shield = false;
    this.finished = false;
    this.finishTime = 0;
    this.topKmh = 0;
    this.nearMisses = 0;
    this.crashes = 0;
    this.ability = null;
  }

  get distance() {
    return this.startZ - this.z;
  }
  get kmh() {
    return this.speed * 3.6;
  }
  get crashed() {
    return this.crashT > 0;
  }
  get ghost() {
    return this.crashT > 0 || this.ghostT > 0;
  }

  crash(power = 1) {
    if (this.crashed || this.ghostT > 0) return false;
    this.crashT = PHYSICS.crashRecoverySec;
    this.speed *= 0.32;
    this.spinVel = (Math.random() < 0.5 ? -1 : 1) * (9 + power * 5);
    this.hopV = 3.5 + power * 2;
    this.nitroOn = false;
    this.crashes++;
    return true;
  }

  bump(lateral, slow = 0.9) {
    this.latVel += lateral;
    this.speed *= slow;
    this.wobble = 0.5;
  }

  /** ctl = { throttle, brake, steer, nitro }  · timeScale slows this racer (Time Warp) */
  update(dt, ctl, timeScale = 1) {
    const sdt = dt * timeScale;
    const lim = ROAD.halfWidth + SHOULDER - this.halfW - 0.25;
    this.braking = false;

    if (this.crashT > 0) {
      // ---- crash: spin, hop, slow down; recover after the countdown
      this.crashT -= dt;
      this.speed = Math.max(Math.min(this.speed, 11), this.speed - 26 * dt);
      this.spin += this.spinVel * dt;
      this.spinVel *= Math.max(0, 1 - 2.2 * dt);
      this.hopV -= 22 * dt;
      this.hop += this.hopV * dt;
      if (this.hop < 0) {
        this.hop = 0;
        this.hopV = Math.abs(this.hopV) > 1 ? -this.hopV * 0.3 : 0;
      }
      this.latVel *= 1 - Math.min(1, 3 * dt);
      if (this.crashT < 1.2) {
        // straighten up & drift to the nearest lane centre
        const lane = Math.round((this.x + ROAD.halfWidth - ROAD.laneWidth / 2) / ROAD.laneWidth);
        const tx = ROAD.laneX(Math.max(0, Math.min(ROAD.lanes - 1, lane)));
        this.x += (tx - this.x) * Math.min(1, 2.5 * dt);
        this.spin = wrapAngle(this.spin) * (1 - Math.min(1, 4 * dt));
        this.spinVel = 0;
      }
      if (this.crashT <= 0) {
        this.crashT = 0;
        this.spin = 0;
        this.ghostT = PHYSICS.ghostSec;
        this.speed = Math.max(this.speed, 14);
      }
      this.nitroOn = false;
    } else {
      if (this.ghostT > 0) this.ghostT -= dt;
      const top = this.topSpeed * (this.nitroOn ? PHYSICS.nitroBoost : 1) * this.boostMul;
      let a;
      if (ctl.brake > 0) {
        a = -PHYSICS.brake * ctl.brake;
        this.braking = true;
      } else if (ctl.throttle > 0) {
        const r = this.speed / top;
        a = r < 1 ? PHYSICS.accel * this.car.accel * Math.max(0.07, 1 - r * r) * ctl.throttle : -7;
      } else {
        a = -PHYSICS.drag - 0.0007 * this.speed * this.speed;
      }
      // nitro
      this.nitroOn = !!ctl.nitro && this.nitro > 0.01 && ctl.brake === 0;
      if (this.nitroOn) {
        a += this.speed < top ? PHYSICS.nitroAccel : 0;
        this.nitro = Math.max(0, this.nitro - PHYSICS.nitroBurnPerSec * dt);
      } else {
        this.nitro = Math.min(1, this.nitro + PHYSICS.nitroGainPerSec * dt);
      }
      if (this.boostMul > 1 && this.speed < top) a += 14;
      this.accelNow = a;
      this.speed = Math.max(0, this.speed + a * dt);

      // steering
      const h = this.car.handling;
      const latMax = (7 + 6 * h) * Math.min(1, this.speed / 12);
      const target = ctl.steer * latMax;
      this.latVel += (target - this.latVel) * Math.min(1, (5 + 7 * h) * dt);
    }

    // wobble from bumps / shockwaves
    if (this.wobble > 0) this.wobble = Math.max(0, this.wobble - dt);

    this.x += this.latVel * sdt;
    this.scraping = false;
    if (Math.abs(this.x) > lim) {
      this.x = Math.sign(this.x) * lim;
      if (Math.abs(this.latVel) > 0.5 && !this.crashed) this.scraping = true;
      this.latVel = 0;
      if (!this.crashed) this.speed *= 1 - 0.35 * dt;
    }
    this.z -= this.speed * sdt;
    this.topKmh = Math.max(this.topKmh, this.kmh);
    this.updateVisual(dt);
  }

  updateVisual(dt) {
    const m = this.mesh;
    m.position.set(this.x, this.hop, this.z);
    const yaw = -this.latVel * 0.032 + this.spin + Math.sin(performance.now() * 0.03) * this.wobble * 0.08;
    const roll = this.latVel * 0.011;
    const pitch = Math.max(-0.04, Math.min(0.04, -this.accelNow * 0.0016));
    this.body.rotation.set(pitch, 0, roll);
    m.rotation.y = yaw;
    const u = m.userData;
    for (let i = 0; i < u.wheels.length; i++) {
      const w = u.wheels[i];
      w.rotation.order = 'YXZ';
      w.rotation.x -= (this.speed * dt) / 0.36;
      if (i < 2) w.rotation.y = -this.latVel * 0.04;
    }
    u.flames.visible = this.nitroOn || this.boostMul > 1;
    if (u.flames.visible) {
      const s = 0.8 + Math.random() * 0.5 + (this.boostMul > 1 ? 0.4 : 0);
      u.flames.children.forEach((f) => f.scale.set(1, 1, s));
    }
    u.tail.material.emissiveIntensity = this.braking ? 4 : 1.4;
    m.visible = this.ghostT > 0 ? Math.floor(this.ghostT * 12) % 2 === 0 : true;
  }
}

export function wrapAngle(a) {
  a = (a + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}
