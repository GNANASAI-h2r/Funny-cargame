// Infinite highway built from recycled segments.
// Forward = -Z. Segment n covers z ∈ [-(n+1)·L, -n·L].
// When a segment falls behind the camera it jumps to the front and re-decorates itself.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROAD } from '../game/settings.js';
import { bendMaterial } from './curveWorld.js';
import { roadTexture, grassTexture, facadeTexture, signTexture, checkerTexture, SHOULDER, ROAD_TILE_M } from './textures.js';

const L = ROAD.segmentLength;
const EDGE = ROAD.halfWidth + SHOULDER; // outer edge of tarmac

function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const std = (o) => bendMaterial(new THREE.MeshStandardMaterial(o));
const MAX_TREES = 26;
const MAX_BLD = 6;
const BILLBOARDS = [
  ['CSE H', 'INFINITE RUSH'],
  ['NITRO = LIFE', 'hold SHIFT'],
  ['NO BRAKES CLUB', 'est. 2026'],
  ['DRIVE FAST', 'pass FASTER'],
  ['TRAFFIC?', 'what traffic 😎'],
];

export class Highway {
  constructor(scene, renderer, quality = 'high') {
    this.scene = scene;
    this.quality = quality;
    this.root = new THREE.Group();
    scene.add(this.root);

    // ---------- shared materials ----------
    const roadTex = roadTexture(renderer);
    roadTex.repeat.set(1, L / ROAD_TILE_M);
    this.mRoad = std({ map: roadTex, roughness: 0.92, metalness: 0.0 });
    const gTex = grassTexture(renderer);
    gTex.repeat.set(20, L / 8);
    this.mGrass = std({ map: gTex, roughness: 1 });
    this.mRail = std({ color: 0xc7ccd3, metalness: 0.75, roughness: 0.35 });
    this.mPole = std({ color: 0x8a9099, metalness: 0.6, roughness: 0.45 });
    this.mLamp = std({ color: 0xffffff, emissive: 0xfff3c4, emissiveIntensity: 0.6 });
    this.mTrunk = std({ color: 0x6b4a2b, roughness: 1 });
    this.mLeaf = std({ color: 0xffffff, roughness: 0.9, flatShading: true });
    this.mBoardBack = std({ color: 0x2b2f36, metalness: 0.4, roughness: 0.6 });
    this.mRoof = std({ color: 0x6d737c, roughness: 0.9 });
    this.mFacade = [
      facadeTexture(renderer, '#a9b4c2', '#22344d'),
      facadeTexture(renderer, '#d8c7a8', '#2e3e55'),
      facadeTexture(renderer, '#7d8a99', '#1b2b40'),
    ].map((t) => std({ map: t, roughness: 0.7, metalness: 0.15 }));
    this.mBill = BILLBOARDS.map((lines, i) =>
      std({
        map: signTexture(lines, { bg: ['#ff1744', '#111827', '#ffb300', '#00b8d4', '#7c4dff'][i], fg: i === 2 ? '#111' : '#fff', border: '#fff' }),
        roughness: 0.6,
        emissive: 0xffffff,
        emissiveIntensity: 0.08,
      })
    );
    this.mBill.forEach((m) => (m.emissiveMap = m.map));

    // ---------- shared geometries ----------
    this.gRoad = new THREE.PlaneGeometry(EDGE * 2, L).rotateX(-Math.PI / 2);
    this.gGrass = new THREE.PlaneGeometry(400, L).rotateX(-Math.PI / 2);

    const railParts = [];
    for (const side of [-1, 1]) {
      const x = side * (EDGE + 0.35);
      railParts.push(new THREE.BoxGeometry(0.1, 0.32, L).translate(x, 0.62, 0));
      for (let z = -L / 2; z < L / 2; z += 4) railParts.push(new THREE.BoxGeometry(0.14, 0.75, 0.14).translate(x + side * 0.12, 0.37, z));
    }
    this.gRail = mergeGeometries(railParts);

    const poleParts = [],
      lampParts = [];
    for (const [side, z] of [
      [-1, -L / 4],
      [1, L / 4],
    ]) {
      const x = side * (EDGE + 1.4);
      poleParts.push(new THREE.CylinderGeometry(0.1, 0.16, 9, 8).translate(x, 4.5, z));
      poleParts.push(new THREE.BoxGeometry(3.2, 0.14, 0.18).translate(x - side * 1.5, 8.9, z));
      lampParts.push(new THREE.BoxGeometry(0.9, 0.16, 0.42).translate(x - side * 3.0, 8.8, z));
    }
    this.gPole = mergeGeometries(poleParts);
    this.gLampHead = mergeGeometries(lampParts);

    this.gTrunk = new THREE.CylinderGeometry(0.22, 0.32, 3, 6).translate(0, 1.5, 0);
    this.gRound = mergeGeometries([
      new THREE.IcosahedronGeometry(2.2, 0).translate(0, 4.4, 0),
      new THREE.IcosahedronGeometry(1.6, 0).translate(0.8, 5.6, 0.3),
    ]);
    this.gCone = mergeGeometries([new THREE.ConeGeometry(2.1, 4.5, 7).translate(0, 4.2, 0), new THREE.ConeGeometry(1.5, 3.2, 7).translate(0, 6.4, 0)]);

    this.gBld = [
      [14, 24, 14],
      [18, 38, 16],
      [12, 60, 12],
    ].map(([w, h, d]) => {
      const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
      const uv = g.attributes.uv;
      for (let f = 0; f < 6; f++) {
        if (f === 2 || f === 3) continue; // roof / floor
        const su = (f < 2 ? d : w) / 12,
          sv = h / 12;
        for (let k = 0; k < 4; k++) uv.setXY(f * 4 + k, uv.getX(f * 4 + k) * su, uv.getY(f * 4 + k) * sv);
      }
      g.userData.size = [w, h, d];
      return g;
    });

    this.gBoard = new THREE.PlaneGeometry(12, 5);
    this.gBoardPost = mergeGeometries([new THREE.BoxGeometry(0.3, 6, 0.3).translate(-4, 3, 0), new THREE.BoxGeometry(0.3, 6, 0.3).translate(4, 3, 0), new THREE.BoxGeometry(12.4, 5.4, 0.25).translate(0, 8.5, -0.15)]);
    this.gGantry = mergeGeometries([
      new THREE.BoxGeometry(0.5, 8, 0.5).translate(-(EDGE + 0.8), 4, 0),
      new THREE.BoxGeometry(0.5, 8, 0.5).translate(EDGE + 0.8, 4, 0),
      new THREE.BoxGeometry(EDGE * 2 + 2, 0.45, 0.45).translate(0, 7.8, 0),
    ]);
    this.gSign = new THREE.PlaneGeometry(9, 3.2);

    // ---------- segments ----------
    this.segments = [];
    for (let i = 0; i < ROAD.segmentCount; i++) this.segments.push(this.makeSegment());

    // start / finish decorations
    this.checker = checkerTexture();
    this.mChecker = std({ map: this.checker, roughness: 0.8 });
    this.startLine = this.makeLine('START', '#ff1744');
    this.finishLine = this.makeLine('FINISH', '#00c853');
    this.raceLength = 5000;
  }

  makeSegment() {
    const g = new THREE.Group();
    const road = new THREE.Mesh(this.gRoad, this.mRoad);
    road.receiveShadow = true;
    g.add(road);
    for (const s of [-1, 1]) {
      const grass = new THREE.Mesh(this.gGrass, this.mGrass);
      grass.position.set(s * (EDGE + 200), -0.03, 0);
      grass.receiveShadow = true;
      g.add(grass);
    }
    const rail = new THREE.Mesh(this.gRail, this.mRail);
    rail.castShadow = true;
    rail.receiveShadow = true;
    g.add(rail);
    const pole = new THREE.Mesh(this.gPole, this.mPole);
    pole.castShadow = true;
    g.add(pole, new THREE.Mesh(this.gLampHead, this.mLamp));

    const inst = (geo, mat, n, shadow) => {
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.castShadow = shadow;
      m.receiveShadow = false;
      m.count = 0;
      g.add(m);
      return m;
    };
    const seg = {
      group: g,
      n: 0,
      trunks: inst(this.gTrunk, this.mTrunk, MAX_TREES, true),
      rounds: inst(this.gRound, this.mLeaf, MAX_TREES, true),
      cones: inst(this.gCone, this.mLeaf, MAX_TREES, true),
      blds: this.gBld.map((geo, i) => inst(geo, [this.mFacade[i], this.mFacade[i], this.mRoof, this.mRoof, this.mFacade[i], this.mFacade[i]], MAX_BLD, false)),
      board: null,
      gantry: null,
    };
    // billboard (shown on some segments)
    const board = new THREE.Group();
    const face = new THREE.Mesh(this.gBoard, this.mBill[0]);
    face.position.set(0, 8.5, 0.01);
    board.add(face, new THREE.Mesh(this.gBoardPost, this.mBoardBack));
    board.children[1].castShadow = true;
    board.userData.face = face;
    g.add(board);
    seg.board = board;
    // overhead gantry sign (shown on some segments)
    const gantry = new THREE.Group();
    const gm = new THREE.Mesh(this.gGantry, this.mPole);
    gm.castShadow = true;
    const signMat = std({ color: 0xffffff, roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0.1 });
    const sign = new THREE.Mesh(this.gSign, signMat);
    sign.position.set(3.5, 6.2, 0.3);
    gantry.add(gm, sign);
    gantry.userData.sign = sign;
    g.add(gantry);
    seg.gantry = gantry;
    this.root.add(g);
    return seg;
  }

  makeLine(text, color) {
    const g = new THREE.Group();
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(ROAD.halfWidth * 2, 2.4).rotateX(-Math.PI / 2), this.mChecker);
    stripe.position.y = 0.02;
    stripe.receiveShadow = true;
    const arch = new THREE.Mesh(this.gGantry, this.mPole);
    arch.castShadow = true;
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(EDGE * 2, 2.2),
      std({ map: signTexture([text], { w: 1024, h: 160, bg: color, border: '#ffffff' }), emissive: 0xffffff, emissiveIntensity: 0.15 })
    );
    banner.material.emissiveMap = banner.material.map;
    banner.position.set(0, 9.2, 0.3);
    g.add(stripe, arch, banner);
    this.root.add(g);
    return g;
  }

  /** Place everything for a new race. */
  reset(raceLength) {
    this.raceLength = raceLength;
    this.startLine.position.z = 0;
    this.finishLine.position.z = -raceLength;
    this.segments.forEach((s, i) => this.decorate(s, i - 2));
  }

  update(cameraZ) {
    for (const s of this.segments) {
      const farEdge = -(s.n + 1) * L;
      if (farEdge > cameraZ + 8) this.decorate(s, s.n + ROAD.segmentCount);
    }
  }

  decorate(seg, n) {
    seg.n = n;
    seg.group.position.z = -(n + 0.5) * L;
    const r = rng(n + 1000);
    const zone = n < 4 ? 0 : Math.floor(n / 9) % 3; // 0 countryside · 1 city · 2 forest
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    // --- trees
    let tc = 0,
      rc = 0,
      cc = 0;
    const want = zone === 2 ? MAX_TREES : zone === 1 ? 6 : 14;
    for (let i = 0; i < want; i++) {
      const side = r() < 0.5 ? -1 : 1;
      const minX = EDGE + 4 + (zone === 2 ? 0 : 2);
      const x = side * (minX + r() * (zone === 2 ? 40 : 55));
      const z = (r() - 0.5) * L;
      const s = 0.8 + r() * 0.7;
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, r() * Math.PI * 2, 0);
      dummy.scale.set(s, s * (0.9 + r() * 0.4), s);
      dummy.updateMatrix();
      seg.trunks.setMatrixAt(tc++, dummy.matrix);
      const cone = zone === 2 ? r() < 0.7 : r() < 0.3;
      col.setHSL(0.24 + r() * 0.1, 0.5 + r() * 0.2, 0.25 + r() * 0.13);
      if (cone) {
        seg.cones.setMatrixAt(cc, dummy.matrix);
        seg.cones.setColorAt(cc++, col);
      } else {
        seg.rounds.setMatrixAt(rc, dummy.matrix);
        seg.rounds.setColorAt(rc++, col);
      }
    }
    for (const [m, c] of [
      [seg.trunks, tc],
      [seg.rounds, rc],
      [seg.cones, cc],
    ]) {
      m.count = c;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    }

    // --- buildings
    seg.blds.forEach((m, k) => {
      const [w, h, d] = this.gBld[k].userData.size;
      let c = 0;
      const want = zone === 1 ? 2 + Math.floor(r() * 3) : r() < 0.25 ? 1 : 0;
      for (let i = 0; i < want; i++) {
        const side = r() < 0.5 ? -1 : 1;
        const near = zone === 1 ? 24 : 60;
        const x = side * (near + w / 2 + r() * 50);
        const z = (r() - 0.5) * (L - d);
        dummy.position.set(x, 0, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(w * (0.9 + r() * 0.2), h * (0.85 + r() * 0.3), d * (0.9 + r() * 0.2));
        dummy.updateMatrix();
        m.setMatrixAt(c, dummy.matrix);
        col.setHSL(0.55 + r() * 0.1, 0.1, 0.85 + r() * 0.15);
        m.setColorAt(c++, col);
      }
      m.count = c;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    });

    // --- billboard every few segments
    const showBoard = n >= 0 && n % 4 === 1;
    seg.board.visible = showBoard;
    if (showBoard) {
      const side = r() < 0.5 ? -1 : 1;
      seg.board.position.set(side * (EDGE + 9), 0, (r() - 0.5) * 20);
      seg.board.rotation.y = side * -0.35;
      seg.board.userData.face.material = this.mBill[Math.floor(r() * this.mBill.length)];
    }

    // --- distance gantry
    const zMid = seg.group.position.z;
    const remain = (this.raceLength + zMid) / 1000; // km to finish
    const showG = n > 2 && n % 7 === 3 && remain > 0.3;
    seg.gantry.visible = showG;
    if (showG) {
      const sign = seg.gantry.userData.sign;
      if (sign.material.map) sign.material.map.dispose();
      const t = signTexture(['FINISH ⟶', `${remain.toFixed(1)} KM`], { w: 512, h: 180 });
      sign.material.map = t;
      sign.material.emissiveMap = t;
      sign.material.needsUpdate = true;
    }
  }
}
