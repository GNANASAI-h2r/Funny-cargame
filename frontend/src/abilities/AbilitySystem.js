// Runs the 4 special abilities for any racer (player or AI).
// Energy: 10–20 s depending on gas. Boost only pushes while gas is pressed.
import { ABILITIES, ABILITY_RULES } from './abilities.js';
import { ROAD } from '../game/settings.js';
import { audio } from '../audio/AudioEngine.js';

export const abilityById = (id) => ABILITIES.find((a) => a.id === id);

export class AbilitySystem {
  constructor(game) {
    this.g = game;
  }

  attach(racer, def) {
    racer.ability = def ? { def, energy: 0, cd: racer.isPlayer ? 0 : 6 + Math.random() * 14, active: false, t: 0, hackT: 0, hidden: 0, zapT: 0, ring: null } : null;
  }

  ready(r) {
    return !!r.ability && !r.ability.active && r.ability.cd <= 0 && !r.finished;
  }

  activate(r) {
    if (!this.ready(r) || r.crashed) return false;
    const a = r.ability;
    a.active = true;
    a.energy = ABILITY_RULES.maxSeconds;
    a.t = 0;
    a.hackT = 0.7;
    r.speed += 12; // launch kick
    const fx = this.g.effects;
    const paint = r.mesh.userData.paintMat;
    a.oldEmissive = paint.emissive.getHex();
    paint.emissive.set(a.def.color);
    paint.emissiveIntensity = 0.18;
    if (a.def.effect === 'tech') {
      a.ring = fx.makeCircuitRing();
      r.mesh.add(a.ring);
      r.shield = true;
      if (r.isPlayer) this.g.pilot.targetLane = this.g.pilot.laneOf(r.x);
    }
    if (a.def.effect === 'elec' || a.def.effect === 'chem') r.smash = true; // traffic gets blasted aside
    if (a.def.effect === 'hack') {
      fx.glitchBurst(r.x, r.z);
      if (r.isPlayer) this.g.hud.glitch(450);
    }
    if (r.isPlayer) this.g.camShake = Math.max(this.g.camShake, 0.45);
    if (this.g.mode !== 'attract') {
      this.g.hud.abilityAnnounce(r, a.def);
      if (r.isPlayer || Math.abs(r.z - this.g.player.z) < 120) audio.ability();
    }
    return true;
  }

  end(r) {
    const a = r.ability;
    a.active = false;
    a.cd = ABILITY_RULES.cooldown;
    a.hidden = 0;
    r.boostMul = 1;
    r.shield = false;
    r.smash = false;
    const paint = r.mesh.userData.paintMat;
    paint.emissive.setHex(a.oldEmissive ?? 0);
    paint.emissiveIntensity = 1;
    if (a.ring) {
      r.mesh.remove(a.ring);
      a.ring = null;
    }
  }

  update(dt, racers) {
    const g = this.g;
    const fx = g.effects;
    for (const r of racers) {
      const a = r.ability;
      if (!a) continue;
      if (!a.active) {
        if (a.cd > 0) a.cd -= dt;
        continue;
      }
      if (r.finished || (r.crashed && a.def.effect !== 'tech')) {
        this.end(r);
        continue;
      }
      const gas = r.lastThrottle ?? 1;
      a.t += dt;
      a.energy -= dt * (1 + gas); // full gas ≈ 10 s, no gas ≈ 20 s
      const pushing = gas > 0.1;
      r.boostMul = pushing ? a.def.speedBoost : 1;
      if (pushing && r.speed < r.topSpeed * r.boostMul) r.speed += (r.speed < r.topSpeed * 0.6 ? 26 : 14) * dt; // strong push up to the boosted top speed
      const paint = r.mesh.userData.paintMat;

      switch (a.def.effect) {
        case 'tech': {
          a.ring.rotation.y += dt * 2.5;
          a.ring.material.opacity = 0.7 + Math.sin(a.t * 10) * 0.3;
          paint.emissiveIntensity = 0.15 + Math.sin(a.t * 12) * 0.1;
          if (pushing) fx.techTrail(r);
          break;
        }
        case 'hack': {
          if (a.hidden > 0) {
            a.hidden -= dt;
            r.mesh.visible = false;
            if (a.hidden <= 0) this.teleport(r);
          } else if (pushing) {
            a.hackT -= dt;
            // glitch flicker before vanishing
            if (a.hackT < 0.35) r.mesh.visible = Math.random() < 0.5;
            paint.emissive.setHSL(0.36 + Math.random() * 0.1, 1, 0.5);
            if (a.hackT <= 0) {
              a.hidden = 0.22;
              a.hackT = 1.3 + Math.random() * 0.6;
              fx.glitchBurst(r.x, r.z);
              r.mesh.visible = false;
              if (r.isPlayer) g.hud.glitch(380);
            }
          }
          break;
        }
        case 'chem': {
          a.smokeT = (a.smokeT ?? 0) - dt;
          if (pushing && a.smokeT <= 0) {
            a.smokeT = 0.05;
            fx.chemSmoke(r, a.t);
          }
          paint.emissive.setHSL((a.t * 0.5) % 1, 1, 0.5);
          break;
        }
        case 'elec': {
          fx.electricAura(r);
          paint.emissiveIntensity = Math.random() < 0.3 ? 0.45 : 0.12;
          a.zapT -= dt;
          if (a.zapT <= 0) {
            a.zapT = 0.3;
            // zap the nearest traffic ahead in/near our path
            let best = null,
              bd = 32;
            for (const c of g.traffic.active) {
              if (c.flying) continue;
              const d = r.z - c.z;
              if (d > 0 && d < bd && Math.abs(c.x - r.x) < 5) {
                bd = d;
                best = c;
              }
            }
            if (best) {
              for (let k = 0; k < 3; k++) fx.bolt(r.x, 1, r.z - r.halfL, best.x, 1.2, best.z + best.halfL, 9, 1.4);
              fx.sparks(best.x, 1.2, best.z, 20, 0xfff59d, 9);
              g.traffic.launch(best, best.x >= r.x ? 1 : -1, 0.8);
              if (r.isPlayer) audio.scrape();
            }
          }
          break;
        }
      }
      if (a.energy <= 0) {
        if (a.def.effect === 'hack' && a.hidden > 0) this.teleport(r);
        this.end(r);
        r.mesh.visible = true;
      }
    }
  }

  /** Madhubabu re-appears 22–34 m ahead in a free spot. */
  teleport(r) {
    const g = this.g;
    const a = r.ability;
    a.hidden = 0;
    const jump = 32 + Math.random() * 16;
    const nz = r.z - jump;
    const lanes = [...Array(ROAD.lanes).keys()].map(ROAD.laneX).sort((p, q) => Math.abs(p - r.x) - Math.abs(q - r.x));
    const xs = [r.x, ...lanes];
    for (const x of xs) {
      const blocked = g.obstacles.some((o) => o !== r && !o.flying && Math.abs(o.x - x) < o.halfW + r.halfW + 0.4 && Math.abs(o.z - nz) < o.halfL + r.halfL + 3);
      if (!blocked) {
        g.effects.glitchBurst(x, nz);
        r.x = x;
        r.z = nz;
        r.latVel = 0;
        r.speed *= 1.08;
        r.mesh.visible = true;
        if (r.isPlayer) {
          g.camShake = Math.max(g.camShake, 0.35);
          g.hud.glitch(300);
        }
        return;
      }
    }
    r.mesh.visible = true; // no room – just pop back where we were
  }
}
