// AI opponent brain: picks lanes, dodges traffic, uses nitro + special abilities,
// sometimes makes mistakes, and rubber-bands so the race stays close and fun.
import { ROAD } from './settings.js';

export class AIDriver {
  constructor(racer, diff) {
    this.r = racer;
    this.skill = diff.aiSkill * (0.97 + Math.random() * 0.06);
    this.mistakes = diff.aiMistakes;
    this.rubber = diff.rubber;
    this.targetLane = Math.max(0, Math.min(ROAD.lanes - 1, Math.round((racer.x + ROAD.halfWidth - 2) / ROAD.laneWidth)));
    this.distracted = 0;
    this.nitroHold = 0;
    this.abilityTimer = 10 + Math.random() * 15;
    this.wander = Math.random() * 100;
    this.laneCool = 0;
  }

  laneOf(x) {
    return Math.max(0, Math.min(ROAD.lanes - 1, Math.round((x + ROAD.halfWidth - ROAD.laneWidth / 2) / ROAD.laneWidth)));
  }

  /** Distance to the nearest thing ahead in a lane (from z), and its speed. */
  scanLane(lane, obstacles, look) {
    const r = this.r;
    const x = ROAD.laneX(lane);
    let best = look,
      speed = 999;
    for (const o of obstacles) {
      if (o === r || o.flying || (o.ghost && o !== r)) continue;
      if (Math.abs(o.x - x) > o.halfW + r.halfW + 0.3) continue;
      const gap = r.z - o.z - r.halfL - o.halfL;
      if (gap > -1 && gap < best) {
        best = gap;
        speed = o.speed;
      }
    }
    return { gap: best, speed };
  }

  /** Is the lane beside us clear for a lane change? */
  sideClear(lane, obstacles) {
    const r = this.r;
    const x = ROAD.laneX(lane);
    for (const o of obstacles) {
      if (o === r || o.flying) continue;
      if (Math.abs(o.x - x) > o.halfW + r.halfW + 0.2) continue;
      if (Math.abs(o.z - r.z) < o.halfL + r.halfL + 4) return false;
    }
    return true;
  }

  control(dt, game) {
    const r = this.r;
    const ctl = { throttle: 1, brake: 0, steer: 0, nitro: false };
    if (r.finished) {
      ctl.throttle = 0.4;
      return ctl;
    }
    const player = game.player;
    const gap = r.distance - player.distance; // + = AI ahead
    // ---- rubber band (keeps rivals around the player)
    let f = 1;
    if (gap > 45) f -= Math.min(0.32, (gap - 45) / 280) * this.rubber;
    if (gap < -40) f += Math.min(0.28, (-gap - 40) / 350) * this.rubber;
    const desired = r.topSpeed * this.skill * f;
    ctl.throttle = r.speed < desired ? 1 : 0.15;

    const obstacles = game.obstacles;
    const look = 22 + r.speed * 1.15;
    const cur = this.laneOf(r.x);
    this.laneCool -= dt;

    // ---- mistakes: sometimes stop paying attention
    if (this.distracted > 0) this.distracted -= dt;
    else if (Math.random() < this.mistakes * dt * 0.25) this.distracted = 0.5 + Math.random() * 0.8;

    const ahead = this.scanLane(this.targetLane, obstacles, look);
    const autoPilot = r.ability && r.ability.active && r.ability.def.effect === 'tech';
    if ((this.distracted <= 0 || autoPilot) && ahead.gap < look) {
      // find a better lane
      let bestLane = this.targetLane,
        bestScore = ahead.gap;
      for (let l = 0; l < ROAD.lanes; l++) {
        if (l === this.targetLane || Math.abs(l - cur) > 1) continue;
        if (!this.sideClear(l, obstacles)) continue;
        const s = this.scanLane(l, obstacles, look * 1.6).gap - Math.abs(l - cur) * 3;
        if (s > bestScore + 6) {
          bestScore = s;
          bestLane = l;
        }
      }
      if (bestLane !== this.targetLane && this.laneCool <= 0) {
        this.targetLane = bestLane;
        this.laneCool = 0.6;
      } else if (bestLane === this.targetLane) {
        // boxed in: slow down behind it
        const closing = r.speed - ahead.speed;
        if (ahead.gap < 6 + closing * 0.9) {
          ctl.throttle = 0;
          ctl.brake = Math.min(1, closing / 12 + 0.25);
        }
      }
    } else if (this.laneCool <= 0 && Math.random() < dt * 0.15) {
      // random overtaking move / weaving
      const nl = this.targetLane + (Math.random() < 0.5 ? -1 : 1);
      if (nl >= 0 && nl < ROAD.lanes && this.sideClear(nl, obstacles)) {
        this.targetLane = nl;
        this.laneCool = 1.5;
      }
    }

    // ---- steer to the lane centre
    this.wander += dt;
    const tx = ROAD.laneX(this.targetLane) + Math.sin(this.wander * 0.7) * 0.25;
    ctl.steer = Math.max(-1, Math.min(1, (tx - r.x) * 0.55 - r.latVel * 0.08));

    // ---- nitro
    if (this.nitroHold > 0) {
      this.nitroHold -= dt;
      ctl.nitro = ahead.gap > 40;
    } else if (r.nitro > 0.55 && ahead.gap >= look && (gap < -15 || Math.random() < dt * 0.08)) {
      this.nitroHold = 1 + Math.random() * 2;
    }

    // ---- special ability (special characters only)
    if (r.ability && game.abilities.ready(r)) {
      this.abilityTimer -= dt;
      const wantsIt = gap < -25 || (gap < 40 && Math.abs(gap) < 40 && Math.random() < 0.5);
      if (this.abilityTimer <= 0 && wantsIt && !r.crashed) {
        game.abilities.activate(r);
        this.abilityTimer = 15 + Math.random() * 20;
      }
    }
    return ctl;
  }
}
