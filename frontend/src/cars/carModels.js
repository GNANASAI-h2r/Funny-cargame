// Procedural 3D vehicles (original placeholder designs – no brand logos).
// Race cars: separate materials (clear-coat paint, glass, chrome) + spinning wheels.
// Traffic:   one merged mesh with vertex colours per vehicle (1 draw call each).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bendMaterial } from '../environments/curveWorld.js';

const WHEEL_V = 0.36;
const ARCH_R = 0.44;

// ---- side profiles: u along length (front = +u), v = height -------------
const PROFILES = {
  coupe: {
    W: 1.96, uFront: 2.3, uRear: -2.28, uF: 1.42, uR: -1.38, tailV: 0.76, headV: 0.6,
    upper: (s) => {
      s.quadraticCurveTo(2.38, 0.32, 2.35, 0.52);
      s.quadraticCurveTo(2.28, 0.72, 1.9, 0.76);
      s.lineTo(0.75, 0.86);
      s.lineTo(-1.6, 0.9);
      s.quadraticCurveTo(-2.25, 0.92, -2.33, 0.75);
      s.lineTo(-2.33, 0.42);
      s.quadraticCurveTo(-2.33, 0.3, -2.28, 0.3);
    },
    cabin: (s) => {
      s.moveTo(0.78, 0.82);
      s.quadraticCurveTo(0.35, 1.12, -0.1, 1.27);
      s.quadraticCurveTo(-0.55, 1.33, -1.0, 1.26);
      s.quadraticCurveTo(-1.55, 1.1, -1.85, 0.88);
      s.lineTo(-1.85, 0.8);
      s.lineTo(0.78, 0.8);
    },
  },
  gt: {
    W: 2.0, uFront: 2.45, uRear: -2.3, uF: 1.55, uR: -1.42, tailV: 0.74, headV: 0.6,
    upper: (s) => {
      s.quadraticCurveTo(2.52, 0.34, 2.48, 0.5);
      s.quadraticCurveTo(2.4, 0.7, 2.0, 0.74);
      s.lineTo(0.35, 0.86);
      s.lineTo(-1.5, 0.88);
      s.quadraticCurveTo(-2.3, 0.9, -2.38, 0.68);
      s.lineTo(-2.38, 0.4);
      s.quadraticCurveTo(-2.36, 0.3, -2.3, 0.3);
    },
    cabin: (s) => {
      s.moveTo(0.4, 0.82);
      s.quadraticCurveTo(-0.05, 1.12, -0.45, 1.24);
      s.quadraticCurveTo(-0.85, 1.3, -1.2, 1.2);
      s.quadraticCurveTo(-1.85, 0.98, -2.15, 0.88);
      s.lineTo(-2.15, 0.8);
      s.lineTo(0.4, 0.8);
    },
  },
  mid: {
    W: 2.0, uFront: 2.3, uRear: -2.25, uF: 1.4, uR: -1.35, tailV: 0.78, headV: 0.5,
    upper: (s) => {
      s.quadraticCurveTo(2.38, 0.3, 2.36, 0.45);
      s.quadraticCurveTo(2.3, 0.6, 1.8, 0.66);
      s.lineTo(1.0, 0.78);
      s.lineTo(-1.9, 0.92);
      s.quadraticCurveTo(-2.3, 0.93, -2.32, 0.72);
      s.lineTo(-2.32, 0.4);
      s.quadraticCurveTo(-2.3, 0.3, -2.25, 0.3);
    },
    cabin: (s) => {
      s.moveTo(1.05, 0.74);
      s.quadraticCurveTo(0.55, 1.08, 0.0, 1.2);
      s.quadraticCurveTo(-0.5, 1.24, -0.9, 1.12);
      s.quadraticCurveTo(-1.4, 1.0, -1.7, 0.9);
      s.lineTo(-1.7, 0.78);
      s.lineTo(1.05, 0.7);
    },
  },
  muscle: {
    W: 1.98, uFront: 2.35, uRear: -2.35, uF: 1.45, uR: -1.42, tailV: 0.8, headV: 0.66,
    upper: (s) => {
      s.quadraticCurveTo(2.42, 0.32, 2.42, 0.55);
      s.quadraticCurveTo(2.4, 0.84, 2.2, 0.86);
      s.lineTo(0.5, 0.92);
      s.lineTo(-1.7, 0.95);
      s.quadraticCurveTo(-2.3, 0.97, -2.4, 0.86);
      s.lineTo(-2.4, 0.42);
      s.quadraticCurveTo(-2.4, 0.3, -2.35, 0.3);
    },
    cabin: (s) => {
      s.moveTo(0.55, 0.88);
      s.quadraticCurveTo(0.2, 1.15, -0.15, 1.3);
      s.quadraticCurveTo(-0.6, 1.34, -0.95, 1.28);
      s.quadraticCurveTo(-1.6, 1.08, -2.0, 0.95);
      s.lineTo(-2.0, 0.86);
      s.lineTo(0.55, 0.86);
    },
  },
  // traffic
  sedan: {
    W: 1.85, uFront: 2.25, uRear: -2.25, uF: 1.4, uR: -1.35, tailV: 0.85, headV: 0.7,
    upper: (s) => {
      s.quadraticCurveTo(2.32, 0.34, 2.3, 0.6);
      s.quadraticCurveTo(2.25, 0.82, 2.0, 0.85);
      s.lineTo(0.95, 0.95);
      s.lineTo(-1.6, 0.98);
      s.quadraticCurveTo(-2.25, 1.0, -2.3, 0.85);
      s.lineTo(-2.3, 0.42);
      s.quadraticCurveTo(-2.3, 0.3, -2.25, 0.3);
    },
    cabin: (s) => {
      s.moveTo(0.95, 0.93);
      s.quadraticCurveTo(0.5, 1.3, 0.1, 1.45);
      s.lineTo(-1.0, 1.45);
      s.quadraticCurveTo(-1.45, 1.3, -1.75, 0.96);
      s.lineTo(-1.75, 0.9);
      s.lineTo(0.95, 0.9);
    },
  },
  hatch: {
    W: 1.75, uFront: 1.95, uRear: -1.85, uF: 1.25, uR: -1.2, tailV: 0.9, headV: 0.72,
    upper: (s) => {
      s.quadraticCurveTo(2.02, 0.34, 2.0, 0.62);
      s.quadraticCurveTo(1.95, 0.86, 1.6, 0.9);
      s.lineTo(0.8, 1.0);
      s.lineTo(-1.6, 1.05);
      s.quadraticCurveTo(-1.9, 1.05, -1.9, 0.9);
      s.lineTo(-1.9, 0.42);
      s.quadraticCurveTo(-1.9, 0.3, -1.85, 0.3);
    },
    cabin: (s) => {
      s.moveTo(0.8, 0.98);
      s.quadraticCurveTo(0.4, 1.38, 0.0, 1.5);
      s.lineTo(-1.45, 1.5);
      s.quadraticCurveTo(-1.75, 1.45, -1.8, 1.05);
      s.lineTo(-1.8, 0.95);
      s.lineTo(0.8, 0.95);
    },
  },
};

function profileShape(p) {
  const s = new THREE.Shape();
  s.moveTo(p.uRear, 0.3);
  s.lineTo(p.uR - ARCH_R - 0.06, 0.27);
  s.absarc(p.uR, WHEEL_V, ARCH_R, Math.PI, 0, true);
  s.lineTo(p.uR + ARCH_R + 0.06, 0.27);
  s.lineTo(p.uF - ARCH_R - 0.06, 0.27);
  s.absarc(p.uF, WHEEL_V, ARCH_R, Math.PI, 0, true);
  s.lineTo(p.uF + ARCH_R + 0.06, 0.28);
  s.lineTo(p.uFront - 0.05, 0.3);
  p.upper(s);
  return s;
}

/** Extrude a side profile across the car's width, centred, front facing -Z. */
function extrudeProfile(shape, width, bevel = 0.08) {
  const depth = Math.max(0.02, width - bevel * 2);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 3,
    curveSegments: 14,
  });
  g.rotateY(Math.PI / 2);
  g.translate(-depth / 2, 0, 0);
  return g;
}

/** Front-most (+u) or rear-most (-u) point of a profile at height v. */
function surfaceU(shape, v, front = true) {
  const pts = shape.getPoints(24);
  let best = front ? -1e9 : 1e9;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    if ((a.y - v) * (b.y - v) > 0 || a.y === b.y) continue;
    const u = a.x + ((v - a.y) / (b.y - a.y)) * (b.x - a.x);
    best = front ? Math.max(best, u) : Math.min(best, u);
  }
  return best;
}

function cabinShape(p) {
  const s = new THREE.Shape();
  p.cabin(s);
  return s;
}

// ---- materials ------------------------------------------------------------
const M = {};
function mats() {
  if (M.glass) return M;
  M.glass = bendMaterial(new THREE.MeshPhysicalMaterial({ color: 0x0b131d, metalness: 0.3, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 }));
  M.dark = bendMaterial(new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.6, metalness: 0.3 }));
  M.rubber = bendMaterial(new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.92 }));
  M.chrome = bendMaterial(new THREE.MeshStandardMaterial({ color: 0xdfe4ea, metalness: 1, roughness: 0.18 }));
  M.carbon = bendMaterial(new THREE.MeshStandardMaterial({ color: 0x1d2026, metalness: 0.5, roughness: 0.35 }));
  M.head = bendMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff1ff, emissiveIntensity: 1.6 }));
  M.traffic = bendMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.25 }));
  const flame = (c) => bendMaterial(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  M.flameOuter = flame(0x3d8bff);
  M.flameInner = flame(0xfff3b0);
  return M;
}

function paint(color) {
  return bendMaterial(
    new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 })
  );
}

// ---- helpers --------------------------------------------------------------
class PartBag {
  constructor() {
    this.parts = new Map();
  }
  add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    g.translate(x, y, z);
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    this.parts.get(mat).push(g);
  }
  build(group, { cast = true } = {}) {
    for (const [mat, list] of this.parts) {
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = cast;
      m.receiveShadow = true;
      group.add(m);
    }
  }
}

function makeWheel(r = WHEEL_V, w = 0.3, mat) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 20).rotateZ(Math.PI / 2), mat.rubber);
  tire.castShadow = true;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.68, r * 0.68, w + 0.02, 16).rotateZ(Math.PI / 2), mat.chrome);
  g.add(tire, rim);
  const spokes = [];
  for (let i = 0; i < 5; i++) spokes.push(new THREE.BoxGeometry(w + 0.04, r * 1.2, 0.07).rotateX((i / 5) * Math.PI * 2));
  g.add(new THREE.Mesh(mergeGeometries(spokes), mat.dark));
  return g;
}

// ===========================================================================
//  RACE CAR
// ===========================================================================
export function buildRaceCar(cfg, colorOverride) {
  const m = mats();
  const p = PROFILES[cfg.style];
  const W = p.W;
  const car = new THREE.Group();
  const body = new THREE.Group(); // tilts/rolls; wheels stay on the road
  car.add(body);
  const paintMat = paint(colorOverride ?? cfg.color);
  const bag = new PartBag();

  bag.add(paintMat, extrudeProfile(profileShape(p), W));
  bag.add(m.glass, extrudeProfile(cabinShape(p), W * 0.8, 0.06));
  // under-tray
  bag.add(m.dark, new THREE.BoxGeometry(W * 0.86, 0.1, (p.uFront - p.uRear) * 0.86), 0, 0.24, 0);

  // stripes (same profile, thin, slightly proud of the surface)
  if (cfg.stripes && cfg.stripes.length && colorOverride === undefined) {
    const n = cfg.stripes.length;
    cfg.stripes.forEach((c, i) => {
      const sm = bendMaterial(new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.2 }));
      const g = extrudeProfile(profileShape(p), 0.2, 0.0);
      g.scale(1, 1.008, 1.004);
      const x = n === 2 ? (i ? 0.2 : -0.2) : 0.22 + i * 0.17;
      bag.add(sm, g, x, -0.002, 0);
    });
  }

  const shape = profileShape(p);
  const BEV = 0.065; // bevel bulge
  const zF = -p.uFront;
  const zR = -p.uRear;
  const zHead = -(surfaceU(shape, p.headV, true) + BEV) + 0.03;
  const zGrille = -(surfaceU(shape, 0.42, true) + BEV) + 0.03;
  const zTail = -(surfaceU(shape, p.tailV - 0.06, false) - BEV) - 0.02;
  // headlights + grille
  for (const s of [-1, 1]) bag.add(m.head, new THREE.BoxGeometry(0.46, 0.09, 0.1), s * W * 0.31, p.headV, zHead);
  bag.add(m.dark, new THREE.BoxGeometry(W * 0.62, 0.2, 0.1), 0, 0.42, zGrille);
  if (cfg.id === 'bmw') for (const s of [-1, 1]) {
    bag.add(m.chrome, new THREE.BoxGeometry(0.3, 0.22, 0.06), s * 0.19, 0.55, -(surfaceU(shape, 0.55, true) + BEV) + 0.02);
    bag.add(m.dark, new THREE.BoxGeometry(0.24, 0.16, 0.08), s * 0.19, 0.55, -(surfaceU(shape, 0.55, true) + BEV) + 0.01);
  }
  if (cfg.id === 'mercedes') for (let i = -4; i <= 4; i++) bag.add(m.chrome, new THREE.BoxGeometry(0.035, 0.24, 0.05), i * 0.09, 0.47, zGrille - 0.03);
  if (cfg.id === 'audi') bag.add(m.dark, new THREE.BoxGeometry(0.82, 0.3, 0.08), 0, 0.42, zGrille - 0.01);
  // taillight bar
  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(W * 0.82, 0.08, 0.06),
    bendMaterial(new THREE.MeshStandardMaterial({ color: 0xff2030, emissive: 0xff0018, emissiveIntensity: 1.4 }))
  );
  tail.position.set(0, p.tailV - 0.06, zTail);
  body.add(tail);
  // mirrors
  for (const s of [-1, 1]) bag.add(paintMat, new THREE.BoxGeometry(0.2, 0.1, 0.16), s * (W / 2 + 0.06), 0.98, zF + p.uFront - 0.55);
  // side blades (Audi) / side skirts
  for (const s of [-1, 1]) {
    bag.add(m.carbon, new THREE.BoxGeometry(0.04, 0.12, (p.uF - p.uR) - ARCH_R * 2 - 0.1), s * (W / 2 + 0.02), 0.32, -(p.uF + p.uR) / 2);
    if (cfg.id === 'audi') bag.add(m.carbon, new THREE.BoxGeometry(0.05, 0.38, 0.5), s * (W / 2 + 0.02), 0.6, 0.45);
  }
  // wings / spoilers
  if (cfg.id === 'bmw' || cfg.id === 'audi') {
    const y = p.tailV + (cfg.id === 'bmw' ? 0.36 : 0.26);
    bag.add(m.carbon, new THREE.BoxGeometry(W * 0.92, 0.05, 0.36), 0, y, zR - 0.3);
    for (const s of [-1, 1]) {
      bag.add(m.carbon, new THREE.BoxGeometry(0.05, y - p.tailV + 0.1, 0.18), s * W * 0.3, (y + p.tailV) / 2 + 0.05, zR - 0.32);
      bag.add(m.carbon, new THREE.BoxGeometry(0.04, 0.16, 0.4), s * W * 0.46, y + 0.04, zR - 0.3);
    }
  }
  if (cfg.id === 'mercedes') bag.add(paintMat, new THREE.BoxGeometry(W * 0.8, 0.04, 0.22), 0, p.tailV + 0.12, zR - 0.18, -0.15);
  // diffuser + exhausts
  bag.add(m.carbon, new THREE.BoxGeometry(W * 0.8, 0.14, 0.25), 0, 0.3, zR - 0.05);
  const exX = cfg.id === 'mercedes' || cfg.id === 'ford' ? [-0.62, -0.48, 0.48, 0.62] : [-0.32, 0.32];
  for (const x of exX) bag.add(m.chrome, new THREE.CylinderGeometry(0.06, 0.06, 0.22, 10), x, 0.34, zR + 0.02, Math.PI / 2);
  bag.build(body);

  // nitro flames
  const flames = new THREE.Group();
  for (const x of exX) {
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.1, 10).rotateX(Math.PI / 2).translate(0, 0, 0.55), m.flameOuter);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.6, 8).rotateX(Math.PI / 2).translate(0, 0, 0.3), m.flameInner);
    const f = new THREE.Group();
    f.add(outer, inner);
    f.position.set(x, 0.34, zR + 0.12);
    flames.add(f);
  }
  flames.visible = false;
  body.add(flames);

  // wheels
  const wheels = [];
  for (const [u, s] of [
    [p.uF, -1],
    [p.uF, 1],
    [p.uR, -1],
    [p.uR, 1],
  ]) {
    const w = makeWheel(WHEEL_V, 0.3, m);
    w.position.set(s * (W / 2 - 0.2), WHEEL_V, -u);
    car.add(w);
    wheels.push(w);
  }

  car.userData = { body, wheels, flames, tail, paintMat, length: p.uFront - p.uRear, width: W + 0.1 };
  return car;
}

// ===========================================================================
//  TRAFFIC  (one merged vertex-coloured mesh per vehicle)
// ===========================================================================
function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}

function tWheel(parts, x, z, r = 0.38, w = 0.3) {
  parts.push(colored(new THREE.CylinderGeometry(r, r, w, 12).rotateZ(Math.PI / 2).translate(x, r, z), 0x141414));
  parts.push(colored(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 10).rotateZ(Math.PI / 2).translate(x, r, z), 0xb0b4ba));
}

const GLASS = 0x1c2a3a,
  DARK = 0x1a1a1a,
  HEAD = 0xfff8e0,
  TAIL = 0xd0101c;

export const TRAFFIC_TYPES = {
  sedan: { len: 4.5, wid: 1.9, speed: [21, 27], weight: 34, colors: [0xf2f2f2, 0xbfc5cc, 0x222428, 0xb71c1c, 0x1e3a8a, 0x6b7280, 0x7f1d1d, 0x0f766e] },
  hatch: { len: 3.8, wid: 1.8, speed: [20, 25], weight: 20, colors: [0xffffff, 0xe53935, 0x43a047, 0xfdd835, 0x1e88e5, 0x8d6e63] },
  van: { len: 5.2, wid: 2.1, speed: [18, 23], weight: 12, colors: [0xffffff, 0xd9d9d9, 0x90a4ae] },
  bus: { len: 11.5, wid: 2.6, speed: [16, 20], weight: 12, colors: [0xc62828, 0x1565c0, 0xef6c00] },
  truck: { len: 9.6, wid: 2.6, speed: [14, 19], weight: 14, colors: [0xff8f00, 0x2e7d32, 0x1565c0, 0xc62828] },
  auto: { len: 2.7, wid: 1.4, speed: [11, 14], weight: 8, colors: [0xfdd835] },
};

const cache = new Map();
function trafficGeometry(type, color) {
  const key = type + color;
  if (cache.has(key)) return cache.get(key);
  const P = [];
  const T = TRAFFIC_TYPES[type];
  if (type === 'sedan' || type === 'hatch') {
    const p = PROFILES[type];
    P.push(colored(extrudeProfile(profileShape(p), p.W, 0.07), color));
    P.push(colored(extrudeProfile(cabinShape(p), p.W * 0.84, 0.05), GLASS));
    for (const s of [-1, 1]) {
      P.push(colored(new THREE.BoxGeometry(0.4, 0.12, 0.08).translate(s * p.W * 0.32, p.headV, -p.uFront + 0.1), HEAD));
      P.push(colored(new THREE.BoxGeometry(0.42, 0.14, 0.06).translate(s * p.W * 0.33, p.tailV - 0.1, -p.uRear + 0.02), TAIL));
      tWheel(P, s * (p.W / 2 - 0.18), -p.uF, 0.34);
      tWheel(P, s * (p.W / 2 - 0.18), -p.uR, 0.34);
    }
  } else if (type === 'van') {
    P.push(colored(new THREE.BoxGeometry(2.1, 1.9, 4.2).translate(0, 1.35, 0.4), color));
    P.push(colored(new THREE.BoxGeometry(2.0, 1.0, 1.0).translate(0, 0.9, -2.1), color));
    P.push(colored(new THREE.BoxGeometry(1.9, 0.75, 0.6).translate(0, 1.75, -1.75).applyMatrix4(new THREE.Matrix4()), GLASS));
    P.push(colored(new THREE.BoxGeometry(2.12, 0.55, 2.6).translate(0, 1.75, 0.3), GLASS));
    for (const s of [-1, 1]) {
      P.push(colored(new THREE.BoxGeometry(0.4, 0.15, 0.06).translate(s * 0.7, 1.0, -2.62), HEAD));
      P.push(colored(new THREE.BoxGeometry(0.18, 0.4, 0.06).translate(s * 0.9, 1.3, 2.52), TAIL));
      tWheel(P, s * 0.88, -1.6);
      tWheel(P, s * 0.88, 1.6);
    }
  } else if (type === 'bus') {
    const cream = 0xf5ecd7;
    P.push(colored(new THREE.BoxGeometry(2.6, 1.3, 11.5).translate(0, 1.05, 0), color));
    P.push(colored(new THREE.BoxGeometry(2.6, 1.6, 11.5).translate(0, 2.5, 0), cream));
    P.push(colored(new THREE.BoxGeometry(2.64, 1.0, 10.2).translate(0, 2.45, 0.5), GLASS));
    P.push(colored(new THREE.BoxGeometry(2.4, 1.3, 0.1).translate(0, 2.4, -5.76), GLASS));
    P.push(colored(new THREE.BoxGeometry(2.62, 0.18, 11.52).translate(0, 3.3, 0), color));
    for (const s of [-1, 1]) {
      P.push(colored(new THREE.BoxGeometry(0.4, 0.2, 0.06).translate(s * 0.9, 0.85, -5.78), HEAD));
      P.push(colored(new THREE.BoxGeometry(0.25, 0.5, 0.06).translate(s * 1.05, 1.1, 5.78), TAIL));
      tWheel(P, s * 1.08, -3.8, 0.5, 0.36);
      tWheel(P, s * 1.08, 3.4, 0.5, 0.36);
    }
  } else if (type === 'truck') {
    P.push(colored(new THREE.BoxGeometry(2.5, 2.4, 2.2).translate(0, 1.7, -3.7), color));
    P.push(colored(new THREE.BoxGeometry(2.3, 0.9, 0.08).translate(0, 2.2, -4.82), GLASS));
    P.push(colored(new THREE.BoxGeometry(2.6, 3.0, 7.0).translate(0, 2.2, 1.2), [0xe0e0e0, 0x8d6e63, 0x546e7a, 0xfbc02d][Math.abs(color) % 4]));
    P.push(colored(new THREE.BoxGeometry(2.62, 0.35, 7.02).translate(0, 0.75, 1.2), DARK));
    for (const s of [-1, 1]) {
      P.push(colored(new THREE.BoxGeometry(0.35, 0.2, 0.06).translate(s * 0.85, 0.95, -4.82), HEAD));
      P.push(colored(new THREE.BoxGeometry(0.3, 0.3, 0.06).translate(s * 1.05, 0.9, 4.72), TAIL));
      tWheel(P, s * 1.05, -3.7, 0.5, 0.34);
      tWheel(P, s * 1.05, 2.4, 0.5, 0.34);
      tWheel(P, s * 1.05, 3.6, 0.5, 0.34);
    }
  } else if (type === 'auto') {
    // Auto-rickshaw: yellow-green body, black canopy, 3 wheels
    P.push(colored(new THREE.BoxGeometry(1.3, 0.7, 2.4).translate(0, 0.75, 0.1), 0x2e7d32));
    P.push(colored(new THREE.BoxGeometry(1.32, 0.25, 2.42).translate(0, 1.2, 0.1), color));
    P.push(colored(new THREE.BoxGeometry(1.35, 0.12, 2.3).translate(0, 2.05, 0.15), 0x111111));
    P.push(colored(new THREE.BoxGeometry(1.2, 0.7, 0.06).translate(0, 1.65, -1.0), GLASS));
    for (const s of [-1, 1]) P.push(colored(new THREE.BoxGeometry(0.06, 0.8, 0.06).translate(s * 0.64, 1.65, -1.05), 0x111111));
    P.push(colored(new THREE.BoxGeometry(1.25, 0.75, 0.08).translate(0, 1.65, 1.25), 0x111111));
    P.push(colored(new THREE.BoxGeometry(0.25, 0.15, 0.06).translate(0, 1.05, -1.12), HEAD));
    tWheel(P, 0, -0.95, 0.27, 0.16);
    tWheel(P, -0.55, 0.85, 0.27, 0.16);
    tWheel(P, 0.55, 0.85, 0.27, 0.16);
  }
  const geo = mergeGeometries(P);
  geo.computeBoundingSphere();
  cache.set(key, geo);
  return geo;
}

export function buildTraffic(type, color) {
  const mesh = new THREE.Mesh(trafficGeometry(type, color), mats().traffic);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const T = TRAFFIC_TYPES[type];
  mesh.userData = { length: T.len, width: T.wid };
  return mesh;
}

/** Small preview turntable model for the car-select screen. */
export function preloadModels() {
  mats();
}
