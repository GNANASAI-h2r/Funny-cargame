// Daylight sky dome, sun, distant mountains and lighting.
import * as THREE from 'three';
import { mountainTexture } from './textures.js';

export const FOG_COLOR = new THREE.Color('#cfe3f2');

export class Sky {
  constructor(scene, renderer, quality) {
    this.scene = scene;

    // Gradient sky with a soft sun glow
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color('#2f7fe0') },
        horizon: { value: FOG_COLOR.clone() },
        sunDir: { value: new THREE.Vector3(0.45, 0.35, -0.8).normalize() },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; varying vec3 vDir;
        void main(){
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 col = mix(horizon, top, pow(h, 0.55));
          float s = max(dot(normalize(vDir), sunDir), 0.0);
          col += vec3(1.0,0.92,0.75) * (pow(s, 600.0) * 2.5 + pow(s, 12.0) * 0.25);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), skyMat);
    this.dome.renderOrder = -10;
    scene.add(this.dome);

    // Mountains band
    const mt = mountainTexture();
    mt.repeat.set(3, 1);
    const mMat = new THREE.MeshBasicMaterial({ map: mt, transparent: true, fog: false, depthWrite: false });
    const band = new THREE.CylinderGeometry(1500, 1500, 260, 64, 1, true);
    this.mountains = new THREE.Mesh(band, mMat);
    this.mountains.material.side = THREE.BackSide;
    this.mountains.position.y = 60;
    this.mountains.renderOrder = -9;
    scene.add(this.mountains);

    // Lights
    this.hemi = new THREE.HemisphereLight(0xcfe8ff, 0x5b6b3a, 1.15);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
    this.sunOffset = new THREE.Vector3(-35, 70, 25);
    this.sun.castShadow = true;
    const s = quality === 'high' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(s, s);
    const cam = this.sun.shadow.camera;
    cam.left = -32;
    cam.right = 32;
    cam.top = 60;
    cam.bottom = -60;
    cam.near = 10;
    cam.far = 220;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    scene.add(this.sun);
    scene.add(this.sun.target);

    scene.fog = new THREE.Fog(FOG_COLOR, 160, 820);
    scene.background = FOG_COLOR;
  }

  update(camera, focusZ) {
    this.dome.position.copy(camera.position);
    this.mountains.position.x = camera.position.x;
    this.mountains.position.z = camera.position.z;
    // shadow box follows the player (snapped to avoid shimmering)
    const z = Math.round(focusZ / 2) * 2;
    this.sun.target.position.set(0, 0, z - 25);
    this.sun.position.set(this.sunOffset.x, this.sunOffset.y, z - 25 + this.sunOffset.z);
  }
}
