// Racing HUD: player card, leaderboard + message feed (top-left), speedometer, toasts,
// and face + name tags above OPPONENTS' cars (your own car has no tag – your card is top-left).
import * as THREE from 'three';
import { bendPoint } from '../environments/curveWorld.js';
import { ABILITY_RULES } from '../abilities/abilities.js';
import { imageURL, esc } from './assets.js';

const $ = (id) => document.getElementById(id);
const v3 = new THREE.Vector3();

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

export class HUD {
  constructor() {
    this.root = $('hud');
    this.tagsRoot = $('tags');
    this.tags = new Map();
    this.lbTimer = 0;
    this.overlay = document.querySelector('#fx-overlay');
  }

  show(on) {
    if (!on) this.abilityFx(null);
    this.root.classList.toggle('hidden', !on);
    document.getElementById('touch').classList.toggle('hidden', !on || !document.body.classList.contains('touch'));
  }

  /** Called once at race start. */
  setup(player, racers, raceLength) {
    this.player = player;
    this.racers = racers;
    this.raceLength = raceLength;
    $('h-avatar').src = imageURL(player.character.image);
    $('h-name').textContent = player.character.name;
    $('h-car').textContent = `${player.car.brand} ${player.car.model}`;
    $('h-pos-of').textContent = `/${racers.length}`;
    $('h-dist-of').textContent = `/ ${(raceLength / 1000).toFixed(0)} KM`;
    // progress dots
    const dots = $('h-dots');
    dots.innerHTML = '';
    racers.forEach((r) => {
      const d = document.createElement('div');
      d.className = 'dot' + (r.isPlayer ? ' me' : '');
      d.innerHTML = `<img src="${imageURL(r.character.image)}" alt="">`;
      dots.appendChild(d);
      r._dot = d;
    });
    // ability button
    const ab = $('ability-btn');
    const a = player.ability?.def;
    ab.classList.toggle('hidden', !a);
    if (a) {
      ab.style.setProperty('--ac', a.color);
      $('ab-img').src = imageURL(a.ownerImage);
      $('ab-icon').textContent = a.icon;
      $('ab-name').textContent = a.name;
    }
    $('h-challenge').classList.add('hidden');
    // opponents get a face + name tag over their car; you don't (you're in the top-left card)
    this.makeTags(racers.filter((r) => !r.isPlayer));
    this.tagsRoot.classList.remove('no-pos');
    this.tagsRoot.style.visibility = '';
    $('toasts').innerHTML = '';
    $('h-feed').innerHTML = '';
    this.lbTimer = 0;
  }

  makeTags(racers) {
    this.tagsRoot.innerHTML = '';
    this.tags.clear();
    for (const r of racers) {
      const el = document.createElement('div');
      el.className = 'ctag' + (r.isPlayer ? ' me' : '') + (r.character.special ? ' special' : '');
      el.innerHTML = `<div class="ps">1</div><div class="face"><img src="${imageURL(r.character.image)}" alt=""></div><div class="nm">${r.character.special ? '⭐ ' : ''}${r.character.name}</div><div class="arrow"></div>`;
      this.tagsRoot.appendChild(el);
      this.tags.set(r, { el, ps: el.querySelector('.ps') });
    }
  }

  removeTag(r) {
    const t = this.tags.get(r);
    if (!t) return;
    t.el.remove();
    this.tags.delete(r);
  }

  clearTags() {
    this.tagsRoot.innerHTML = '';
    this.tags.clear();
  }

  /** Position the face tags over each car (follows the curved road). */
  updateTags(camera, w, h) {
    for (const [r, t] of this.tags) {
      v3.set(r.x, 2.35 + r.hop, r.z);
      bendPoint(v3);
      const dist = camera.position.distanceTo(v3);
      v3.project(camera);
      const visible = v3.z < 1 && v3.z > -1 && dist < 420 && (r.mesh.visible || r.isPlayer);
      if (!visible) {
        t.el.style.display = 'none';
        continue;
      }
      t.el.style.display = '';
      const x = (v3.x * 0.5 + 0.5) * w;
      const y = (-v3.y * 0.5 + 0.5) * h;
      const s = Math.max(0.42, Math.min(1.15, 14 / dist));
      t.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%) scale(${s})`;
      t.el.style.zIndex = String(1000 - Math.round(dist));
      t.el.style.opacity = r.ghost ? '0.55' : '1';
      if (r.place) t.ps.textContent = r.place;
    }
  }

  /** Rival lines (taunts) go to the feed in the top-left corner. */
  bubble(r, text) {
    this.feed(r, text);
  }

  /** One line in the top-left message feed: [face] Name  text */
  feed(r, text) {
    const box = $('h-feed');
    const el = document.createElement('div');
    el.className = 'fd' + (r?.character?.special ? ' special' : '') + (r?.isPlayer ? ' me' : '');
    if (r) {
      const img = document.createElement('img');
      img.src = imageURL(r.character.image);
      img.alt = '';
      el.appendChild(img);
    }
    const span = document.createElement('span');
    if (r) {
      const b = document.createElement('b');
      b.textContent = r.isPlayer ? 'You' : r.character.name;
      span.append(b, ' ');
    }
    span.append(text);
    el.appendChild(span);
    box.appendChild(el);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => el.remove(), 4600);
  }

  toast(text, cls = 'y', small = false) {
    const box = $('toasts');
    const el = document.createElement('div');
    el.className = `toast ${cls}${small ? ' small' : ''}`;
    el.textContent = text;
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => el.remove(), 1450);
  }

  countdown(n) {
    const c = $('countdown');
    c.innerHTML = `<div class="cd${n === 0 ? ' go' : ''}">${n === 0 ? 'GO!' : n}</div>`;
    clearTimeout(this._cdT);
    this._cdT = setTimeout(() => (c.innerHTML = ''), 1050);
  }

  /** Big activation animation for the player, small banner for rivals. */
  abilityAnnounce(r, def) {
    const box = $('announce');
    const el = document.createElement('div');
    const mine = r.isPlayer;
    if (!mine) return this.feed(r, `${def.icon} used ${def.name}!`); // rivals' powers → corner feed
    el.className = 'ann' + (mine ? '' : ' small');
    el.style.setProperty('--ac', def.color);
    el.innerHTML = `<img src="${imageURL(def.ownerImage)}" alt=""><div><div class="t1">${def.icon} ${def.name.toUpperCase()}</div><div class="t2">${mine ? 'Give gas to ride the power!' : `${r.character.name} used it!`}</div></div>`;
    box.appendChild(el);
    setTimeout(() => el.remove(), mine ? 2300 : 2500);
    if (mine) this.flash(def.color);
  }

  /** Full-screen look while the player's power is on ('tech' | 'hack' | 'chem' | 'elec' | null). */
  abilityFx(effect) {
    if (this._afx === effect) return;
    this._afx = effect;
    this.overlay.querySelector('.afx').className = 'afx' + (effect ? ' ' + effect : '');
  }

  /** Screen glitch burst (Madhubabu's hack). */
  glitch(ms = 380) {
    const st = document.getElementById('stage');
    for (const el of [st, this.root]) {
      el.classList.remove('glitching');
      void el.offsetWidth; // restart the CSS animation
      el.classList.add('glitching');
    }
    clearTimeout(this._gT);
    this._gT = setTimeout(() => {
      st.classList.remove('glitching');
      this.root.classList.remove('glitching');
    }, ms);
  }

  flash(color = '#fff') {
    const f = this.overlay.querySelector('.flash');
    f.style.background = color;
    f.style.transition = 'none';
    f.style.opacity = '0.45';
    requestAnimationFrame(() => {
      f.style.transition = 'opacity .45s';
      f.style.opacity = '0';
    });
  }

  challenge(text) {
    const el = $('h-challenge');
    if (!text) return el.classList.add('hidden');
    el.classList.remove('hidden');
    el.innerHTML = text;
  }

  /** Per-frame HUD update. */
  update(dt, g) {
    const p = this.player;
    const kmh = Math.round(p.kmh);
    $('h-speed').textContent = kmh;
    this.abilityFx(p.ability?.active && !p.finished ? p.ability.def.effect : null);
    const frac = Math.min(1, p.kmh / 380);
    $('speedo-arc').style.strokeDashoffset = String(252 * (1 - frac));
    $('speedo').classList.toggle('nitro', p.nitroOn || p.boostMul > 1);
    $('h-gear').textContent = p.speed < 0.5 ? 'N' : g.audioGear || 1;
    $('nitro-fill').style.width = `${p.nitro * 100}%`;
    $('nitro').classList.toggle('full', p.nitro > 0.98);
    $('h-pos-n').textContent = p.place || 1;
    $('h-dist').textContent = (Math.max(0, p.distance) / 1000).toFixed(2);
    $('h-time').textContent = fmtTime(g.raceTime);
    // progress dots
    for (const r of this.racers) {
      const f = Math.max(0, Math.min(1, r.distance / this.raceLength));
      r._dot.style.left = `${f * 100}%`;
    }
    // ability ring
    const a = p.ability;
    if (a) {
      const btn = $('ability-btn');
      let fill;
      if (a.active) fill = a.energy / ABILITY_RULES.maxSeconds;
      else fill = a.cd > 0 ? 1 - a.cd / ABILITY_RULES.cooldown : 1;
      $('ab-ring').style.strokeDashoffset = String(289 * (1 - Math.max(0, Math.min(1, fill))));
      btn.classList.toggle('active', a.active);
      btn.classList.toggle('cooling', !a.active && a.cd > 0);
      btn.classList.toggle('ready', !a.active && a.cd <= 0);
    }
    // recovery countdown
    const rec = $('recover');
    if (p.crashT > 0) {
      rec.classList.remove('hidden');
      $('recover-n').textContent = Math.ceil(p.crashT);
    } else rec.classList.add('hidden');
    // overlays
    const sp = p.kmh / 300;
    this.overlay.querySelector('.vignette').style.opacity = String(Math.min(0.9, Math.max(0, sp - 0.6) * 1.5 + (p.nitroOn ? 0.4 : 0)));
    this.overlay.querySelector('.chem').style.opacity = String(g.chemTint);
    // leaderboard (4× per second)
    this.lbTimer -= dt;
    if (this.lbTimer <= 0) {
      this.lbTimer = 0.25;
      const order = [...this.racers].sort((x, y) => x.place - y.place);
      // top 5, plus your own row if you're further back (online rooms can have 50 racers)
      let rows = order.slice(0, 5);
      const meOut = !rows.includes(p);
      if (meOut) rows = rows.slice(0, 4);
      const row = (r) => {
        const gap = r === p ? '' : `${r.distance > p.distance ? '+' : ''}${Math.round(r.distance - p.distance)}m`;
        return `<div class="lb${r === p ? ' me' : ''}${r.character.special ? ' special' : ''}"><span class="p">${r.place}</span><img src="${imageURL(r.character.image)}" alt=""><span class="n">${esc(r.character.name)}</span><span class="g">${r.finished && r !== p ? '🏁' : gap}</span></div>`;
      };
      $('h-board').innerHTML = rows.map(row).join('') + (meOut ? `<div class="lb sep">⋯</div>${row(p)}` : '');
    }
  }
}
