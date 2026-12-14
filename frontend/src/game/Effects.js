// Visual effects: particles (sparks, smoke, code bits), lightning bolts, circuit rings, speed lines.
import * as THREE from 'three';
import { bendMaterial, bendUniforms } from '../environments/curveWorld.js';

// ---------------------------------------------------------------------------
// GPU particle system with per-particle colour/size/alpha (bent with the world)
// ---------------------------------------------------------------------------
class Particles {
  constructor(scene, max, additive) {
    this.max = max;
    this.n = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.grow = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.grav = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    this.geo = g;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uBend: bendUniforms.uBend, uBendOrigin: bendUniforms.uBendOrigin, uScale: { value: 600 }, uSquare: { value: 0 } },
      vertexShader: `
        attribute float size; attribute float alpha; attribute vec3 color;
        uniform vec2 uBend; uniform float uBendOrigin; uniform float uScale;
        varying vec3 vCol; varying float vA;
        void main(){
          vec4 w = modelMatrix * vec4(position,1.0);
          float d = max(0.0, uBendOrigin - w.z); d*=d;
          w.x += uBend.x*d; w.y += uBend.y*d;
          vec4 mv = viewMatrix * w;
          gl_Position = projectionMatrix * mv;
          gl_PointSize = size * uScale / max(1.0, -mv.z);
          vCol = color;
          vA = alpha * smoothstep(1.5, 7.0, -mv.z); // fade out right in front of the lens
        }`,
      fragmentShader: `
        varying vec3 vCol; varying float vA; uniform float uSquare;
        void main(){
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          float a = uSquare > 0.5 ? step(max(abs(p.x),abs(p.y)), 0.42) : smoothstep(0.5, 0.15, d);
          if (a <= 0.0) discard;
          gl_FragColor = vec4(vCol, a * vA);
        }`,
    });
    this.mat = mat;
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  emit(x, y, z, vx, vy, vz, color, size, life, { grow = 0, drag = 0, grav = 0 } = {}) {
    let i = this.n < this.max ? this.n++ : Math.floor(Math.random() * this.max);
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.col.set([color.r, color.g, color.b], i * 3);
    this.size[i] = size;
    this.alpha[i] = 1;
    this.life[i] = this.maxLife[i] = life;
    this.grow[i] = grow;
    this.drag[i] = drag;
    this.grav[i] = grav;
  }

  update(dt) {
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        // swap-remove
        const j = --this.n;
        if (i !== j) {
          for (const arr of [this.pos, this.vel, this.col]) arr.copyWithin(i * 3, j * 3, j * 3 + 3);
          for (const arr of [this.size, this.alpha, this.life, this.maxLife, this.grow, this.drag, this.grav]) arr[i] = arr[j];
        }
        i--;
        continue;
      }
      const k = i * 3;
      const dr = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[k] *= dr;
      this.vel[k + 1] = this.vel[k + 1] * dr - this.grav[i] * dt;
      this.vel[k + 2] *= dr;
      this.pos[k] += this.vel[k] * dt;
      this.pos[k + 1] += this.vel[k + 1] * dt;
      this.pos[k + 2] += this.vel[k + 2] * dt;
      this.size[i] += this.grow[i] * dt;
      this.alpha[i] = Math.min(1, (this.life[i] / this.maxLife[i]) * 1.6);
    }
    this.geo.setDrawRange(0, this.n);
    for (const a of ['position', 'color', 'size', 'alpha']) this.geo.attributes[a].needsUpdate = true;
  }

  clear() {
    this.n = 0;
  }
}

// ---------------------------------------------------------------------------
function circuitTexture(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = 3;
  g.shadowColor = color;
  g.shadowBlur = 8;
  for (let i = 0; i < 26; i++) {
    let x = 128,
      y = 128;
    const a = (i / 26) * Math.PI * 2;
    g.beginPath();
    g.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      const len = 18 + Math.random() * 28;
      const ang = a + (s % 2 ? (Math.random() < 0.5 ? 0.8 : -0.8) : 0);
      x += Math.cos(ang) * len;
      y += Math.sin(ang) * len;
      g.lineTo(Math.round(x / 6) * 6, Math.round(y / 6) * 6);
    }
    g.stroke();
    g.beginPath();
    g.arc(x, y, 4, 0, Math.PI * 2);
    g.fill();
  }
  g.lineWidth = 5;
  g.beginPath();
  g.arc(128, 128, 118, 0, Math.PI * 2);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const tmpC = new THREE.Color();

export class Effects {
  constructor(scene, camera) {
    this.scene = scene;
    this.glow = new Particles(scene, 1500, true); // sparks, electricity, code bits
    this.smoke = new Particles(scene, 1200, false); // smoke & chemical clouds
    this.bits = new Particles(scene, 600, true); // square pixels (hacker / circuit)
    this.bits.mat.uniforms.uSquare.value = 1;
    this.clouds = []; // chemical smoke zones {x,z,r,t,owner}

    // lightning (dynamic line segments)
    this.boltMax = 40 * 8;
    this.boltPos = new Float32Array(this.boltMax * 2 * 3);
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(this.boltPos, 3));
    this.boltGeo = bg;
    this.bolts = new THREE.LineSegments(bg, bendMaterial(new THREE.LineBasicMaterial({ color: 0xfff7a8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })));
    this.bolts.frustumCulled = false;
    this.boltSegs = 0;
    scene.add(this.bolts);

    // circuit ring texture (Bhargav)
    this.circuitMat = bendMaterial(
      new THREE.MeshBasicMaterial({ map: circuitTexture('#4ff8ff'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    this.circuitGeo = new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2);

    // speed lines attached to the camera
    const N = 70;
    this.lineData = [];
    const lp = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) this.lineData.push(this.newLine());
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    this.speedLines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    this.speedLines.frustumCulled = false;
    camera.add(this.speedLines);
  }

  newLine(z) {
    const a = Math.random() * Math.PI * 2;
    const r = 2.2 + Math.random() * 3.5;
    return { x: Math.cos(a) * r * 1.6, y: Math.sin(a) * r, z: z ?? -5 - Math.random() * 60, len: 2 + Math.random() * 5 };
  }

  sparks(x, y, z, n = 14, color = 0xffc14d, speed = 7) {
    tmpC.set(color);
    for (let i = 0; i < n; i++)
      this.glow.emit(x, y, z, (Math.random() - 0.5) * speed * 2, Math.random() * speed, (Math.random() - 0.3) * speed, tmpC, 0.18 + Math.random() * 0.15, 0.3 + Math.random() * 0.4, { grav: 18 });
  }

  puff(x, y, z, color = 0x9aa0a6, size = 1.2, life = 1.2, vy = 1, grow = 2.5) {
    tmpC.set(color);
    this.smoke.emit(x, y, z, (Math.random() - 0.5) * 1.5, vy * (0.5 + Math.random()), (Math.random() - 0.5) * 1.5, tmpC, size, life, { grow, drag: 1.2 });
  }

  /** Bhargav – cyan pixels streaming off the car */
  techTrail(r) {
    tmpC.set(Math.random() < 0.5 ? 0x4ff8ff : 0x7cffcb);
    for (let i = 0; i < 2; i++)
      this.bits.emit(r.x + (Math.random() - 0.5) * 2.2, 0.3 + Math.random() * 1.2, r.z + r.halfL, (Math.random() - 0.5) * 2, Math.random() * 1.5, 4 + Math.random() * 4, tmpC, 0.16, 0.6, { drag: 0.5 });
  }

  /** Madhubabu – burst of green "code" squares */
  glitchBurst(x, z) {
    for (let i = 0; i < 70; i++) {
      tmpC.set(Math.random() < 0.7 ? 0x00ff6a : Math.random() < 0.5 ? 0xff00ff : 0x00e5ff);
      this.bits.emit(x + (Math.random() - 0.5) * 3, Math.random() * 2.2, z + (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6, tmpC, 0.14 + Math.random() * 0.14, 0.5 + Math.random() * 0.5, { drag: 2 });
    }
  }

  /** Prabhakar – rainbow chemical smoke that lingers on the road */
  chemSmoke(r, t, cloud = true) {
    const hues = [0xff1744, 0xffea00, 0x00e676, 0x2979ff, 0xd500f9, 0xff9100, 0x00e5ff];
    // puffs leave the exhaust moving almost as fast as the car, so they billow
    // around it on screen instead of instantly vanishing behind the camera
    for (let i = 0; i < 3; i++) {
      tmpC.set(hues[Math.floor(Math.random() * hues.length)]);
      const side = (Math.random() - 0.5) * 2;
      this.smoke.emit(
        r.x + side * 0.9, 0.5 + Math.random() * 0.4, r.z + r.halfL + 0.3,
        side * 3.5, 0.8 + Math.random() * 1.6, -r.speed * (0.78 + Math.random() * 0.12),
        tmpC, 0.7 + Math.random() * 0.4, 1.3 + Math.random() * 0.5, { grow: 2.1, drag: 0.6 }
      );
    }
    if (cloud) this.clouds.push({ x: r.x, z: r.z + r.halfL + 1, r: 3.2, t: 2.4, owner: r });
  }

  /** Srinivas – jagged lightning from a to b */
  bolt(ax, ay, az, bx, by, bz, segs = 7, jitter = 0.7) {
    let px = ax,
      py = ay,
      pz = az;
    for (let s = 1; s <= segs && this.boltSegs < this.boltMax; s++) {
      const f = s / segs;
      const j = s === segs ? 0 : jitter;
      const nx = ax + (bx - ax) * f + (Math.random() - 0.5) * j;
      const ny = ay + (by - ay) * f + (Math.random() - 0.5) * j;
      const nz = az + (bz - az) * f + (Math.random() - 0.5) * j;
      this.boltPos.set([px, py, pz, nx, ny, nz], this.boltSegs * 6);
      this.boltSegs++;
      if (Math.random() < 0.5) {
        tmpC.set(0xfff59d);
        this.glow.emit(nx, ny, nz, 0, 0, 0, tmpC, 0.22, 0.07);
      }
      px = nx;
      py = ny;
      pz = nz;
    }
  }

  electricAura(r) {
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * Math.PI * 2;
      this.bolt(r.x, 0.9, r.z, r.x + Math.cos(a) * 2.2, 0.2 + Math.random() * 1.6, r.z + Math.sin(a) * 3, 5, 0.5);
    }
    if (Math.random() < 0.5) {
      tmpC.set(0xfff59d);
      this.glow.emit(r.x + (Math.random() - 0.5) * 2, Math.random() * 1.4, r.z + (Math.random() - 0.5) * 4, 0, 1, 2, tmpC, 0.25, 0.25);
    }
  }

  makeCircuitRing() {
    const m = new THREE.Mesh(this.circuitGeo, this.circuitMat);
    m.position.y = 0.05;
    m.renderOrder = 2;
    return m;
  }

  update(dt, speedFrac, nitro) {
    this.glow.update(dt);
    this.smoke.update(dt);
    this.bits.update(dt);
    for (let i = this.clouds.length - 1; i >= 0; i--) if ((this.clouds[i].t -= dt) <= 0) this.clouds.splice(i, 1);
    // lightning is redrawn every frame
    this.boltGeo.setDrawRange(0, this.boltSegs * 2);
    this.boltGeo.attributes.position.needsUpdate = true;
    this.boltSegs = 0;
    // speed lines
    const op = Math.max(0, (speedFrac - 0.55) * 1.2) + (nitro ? 0.35 : 0);
    this.speedLines.material.opacity = Math.min(0.55, op);
    const arr = this.speedLines.geometry.attributes.position.array;
    const v = 40 + speedFrac * 120 + (nitro ? 60 : 0);
    this.lineData.forEach((l, i) => {
      l.z += v * dt;
      if (l.z > -1) Object.assign(l, this.newLine(-60));
      arr.set([l.x, l.y, l.z, l.x, l.y, l.z - l.len * (1 + speedFrac)], i * 6);
    });
    this.speedLines.geometry.attributes.position.needsUpdate = true;
  }

  clear() {
    this.glow.clear();
    this.smoke.clear();
    this.bits.clear();
    this.clouds.length = 0;
  }
}
