// CSE H INFINITE RUSH · entry point
import './UI/styles.css';
import { Game } from './game/Game.js';
import { HUD } from './UI/HUD.js';
import { Screens, ALL_CHARS } from './UI/Screens.js';
import { Input } from './game/Input.js';
import { audio } from './audio/AudioEngine.js';
import { ABILITIES } from './abilities/abilities.js';
import { SPECIAL_CHARACTERS } from './characters/characters.js';
import { CARS } from './cars/carConfigs.js';
import { preloadImages } from './UI/assets.js';

// link each ability to its special character (photo + name)
for (const a of ABILITIES) {
  const o = SPECIAL_CHARACTERS.find((c) => c.id === a.ownerId);
  a.ownerImage = o ? o.image : '';
  a.ownerName = o ? o.name : '?';
}

const isTouch = window.matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
if (isTouch) document.body.classList.add('touch');

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

async function boot() {
  const fill = document.getElementById('load-fill');
  const txt = document.getElementById('load-text');
  const progress = (f, t) => {
    fill.style.width = `${Math.round(f * 100)}%`;
    if (t) txt.textContent = t;
  };
  progress(0.05, 'Loading fonts…');
  try {
    await Promise.race([Promise.all([document.fonts.load('40px "Russo One"'), document.fonts.load('600 20px Rajdhani')]), new Promise((r) => setTimeout(r, 2500))]);
  } catch {
    /* fonts are optional */
  }
  progress(0.15, 'Loading racers…');
  await preloadImages(ALL_CHARS.map((c) => c.image), (f) => progress(0.15 + f * 0.55));
  progress(0.75, 'Building the highway…');
  await nextFrame();

  const input = new Input();
  const hud = new HUD();
  const game = new Game({ container: document.getElementById('stage'), hud, input, quality: isTouch ? 'low' : 'high' });
  input.bindTouch(document.getElementById('app'));
  const screens = new Screens(game);
  game.ui = screens;
  window.addEventListener('pointerdown', () => audio.unlock());
  window.addEventListener('keydown', (e) => {
    audio.unlock();
    if (game.paused && (e.code === 'Escape' || e.code === 'KeyP')) game.resume();
  });
  document.addEventListener('visibilitychange', () => document.hidden && game.pause());

  progress(1, 'Ready!');
  await nextFrame();

  // ---- test / debug hooks (?test=race&auto=1&manual=1&screen=char) ----
  const q = new URLSearchParams(location.search);
  window.__game = {
    game,
    screens,
    step(sec, dt = 1 / 60) {
      for (let t = 0; t < sec; t += dt) game.update(dt);
    },
    render() {
      game.renderer.render(game.scene, game.camera);
      game.hud.updateTags(game.camera, window.innerWidth, window.innerHeight);
    },
  };
  if (q.get('manual')) game.manual = true;
  if (q.get('auto')) game.autodrive = true;
  const testSel = () => {
    screens.sel.character = ALL_CHARS[+(q.get('char') || 4)];
    screens.sel.ability = ABILITIES.find((a) => a.id === (q.get('ability') || 'elec'));
    screens.sel.car = CARS.find((c) => c.id === (q.get('car') || 'bmw'));
    screens.sel.distanceKm = +(q.get('km') || 3);
  };
  if (q.get('test') === 'race') {
    testSel();
    screens.startRace();
  } else if (q.get('test') === 'lobby') {
    testSel();
    screens.go('lobby');
  } else {
    screens.go(q.get('screen') || 'menu');
  }
  window.__ready = true;
}

boot();
