// Procedural canvas textures (no image files needed).
import * as THREE from 'three';
import { ROAD } from '../game/settings.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function noise(ctx, w, h, amount, alpha = 0.08) {
  for (let i = 0; i < amount; i++) {
    const v = Math.random() * 255;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}

function finish(c, renderer, repeatY = 1) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, repeatY);
  if (renderer) t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}

/** Road surface: lanes, dashes, edge lines. One tile = 12 m of road. */
export const ROAD_TILE_M = 12;
export const SHOULDER = 1.6;
export function roadTexture(renderer) {
  const totalW = ROAD.halfWidth * 2 + SHOULDER * 2; // metres
  const W = 1024,
    H = 512;
  const [c, g] = canvas(W, H);
  const pxPerM = W / totalW;
  const X = (m) => (m + totalW / 2) * pxPerM; // metre → px
  g.fillStyle = '#3a3d42';
  g.fillRect(0, 0, W, H);
  // shoulders
  g.fillStyle = '#4a4c50';
  g.fillRect(0, 0, X(-ROAD.halfWidth), H);
  g.fillRect(X(ROAD.halfWidth), 0, W, H);
  noise(g, W, H, 26000, 0.07);
  // subtle wheel-track darkening in each lane
  for (let i = 0; i < ROAD.lanes; i++) {
    const cx = ROAD.laneX(i);
    for (const off of [-0.9, 0.9]) {
      g.fillStyle = 'rgba(0,0,0,0.07)';
      g.fillRect(X(cx + off - 0.35), 0, 0.7 * pxPerM, H);
    }
  }
  // edge lines (solid)
  g.fillStyle = '#f2f2f2';
  g.fillRect(X(-ROAD.halfWidth + 0.15), 0, 0.22 * pxPerM, H);
  g.fillRect(X(ROAD.halfWidth - 0.37), 0, 0.22 * pxPerM, H);
  // yellow outer markers
  g.fillStyle = '#e8b400';
  g.fillRect(X(-ROAD.halfWidth - 0.05), 0, 0.12 * pxPerM, H);
  g.fillRect(X(ROAD.halfWidth - 0.07), 0, 0.12 * pxPerM, H);
  // dashed lane dividers: 4 m dash, 8 m gap
  g.fillStyle = '#ffffff';
  const dashPx = (4 / ROAD_TILE_M) * H;
  for (let i = 1; i < ROAD.lanes; i++) {
    const x = X(-ROAD.halfWidth + i * ROAD.laneWidth) - 0.08 * pxPerM;
    g.fillRect(x, 0, 0.16 * pxPerM, dashPx);
  }
  return finish(c, renderer);
}

export function grassTexture(renderer) {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#5f8f3a';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const s = 60 + Math.random() * 70;
    g.fillStyle = `rgba(${s * 0.55 | 0},${(s + 40) | 0},${s * 0.35 | 0},0.35)`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2 + Math.random() * 3);
  }
  const t = finish(c, renderer);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** Building facade with a window grid. */
export function facadeTexture(renderer, base = '#9aa7b5', glass = '#2b3b52') {
  const [c, g] = canvas(128, 256);
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 256);
  for (let y = 8; y < 256; y += 20) {
    for (let x = 8; x < 128; x += 20) {
      const lit = Math.random() < 0.12;
      g.fillStyle = lit ? '#ffe9a8' : glass;
      g.fillRect(x, y, 12, 13);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(x, y, 12, 3);
    }
  }
  noise(g, 128, 256, 1500, 0.05);
  const t = finish(c, renderer);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** Distant mountain silhouette band (wraps 360°). */
export function mountainTexture() {
  const W = 2048,
    H = 256;
  const [c, g] = canvas(W, H);
  const layers = [
    { col: '#9fb8cf', amp: 90, base: 120, f: [3, 7, 13] },
    { col: '#7f9bb5', amp: 70, base: 160, f: [4, 9, 17] },
    { col: '#6b8a6a', amp: 40, base: 205, f: [6, 11, 23] },
  ];
  for (const L of layers) {
    const ph = L.f.map(() => Math.random() * Math.PI * 2);
    g.fillStyle = L.col;
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) {
      const u = (x / W) * Math.PI * 2;
      let y = 0;
      L.f.forEach((f, i) => (y += Math.sin(u * f + ph[i]) / (i + 1)));
      g.lineTo(x, L.base - y * L.amp * 0.6 - Math.abs(Math.sin(u * L.f[0] * 0.5 + ph[0])) * L.amp * 0.4);
    }
    g.lineTo(W, H);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** Text sign (gantry boards, billboards). */
export function signTexture(lines, opts = {}) {
  const { w = 512, h = 256, bg = '#0b6b3a', fg = '#ffffff', border = '#ffffff', font = 'Russo One' } = opts;
  const [c, g] = canvas(w, h);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = border;
  g.lineWidth = 8;
  g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((ln, i) => {
    let size = Math.min(i === 0 ? 80 : 52, (h * 0.8) / n);
    g.font = `${size}px "${font}", sans-serif`;
    while (g.measureText(ln).width > w * 0.86 && size > 10) {
      size -= 2;
      g.font = `${size}px "${font}", sans-serif`;
    }
    g.fillText(ln, w / 2, h * ((i + 1) / (n + 1)));
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function checkerTexture() {
  const [c, g] = canvas(256, 64);
  for (let x = 0; x < 16; x++)
    for (let y = 0; y < 4; y++) {
      g.fillStyle = (x + y) % 2 ? '#111' : '#fff';
      g.fillRect(x * 16, y * 16, 16, 16);
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}
