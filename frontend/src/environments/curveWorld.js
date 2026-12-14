// Curved-world effect.
// The game logic uses a perfectly straight road (simple + fast collisions),
// but every material is bent in the vertex shader so the road *looks* like it
// sweeps left/right and over hills ahead of you – like Subway Surfers / Asphalt.
import * as THREE from 'three';

export const bendUniforms = {
  uBend: { value: new THREE.Vector2(0, 0) }, // x = left/right curve, y = hill
  uBendOrigin: { value: 0 }, // camera z
};

const target = new THREE.Vector2();
let timer = 0;

/** Patch a material so it follows the curve. Returns the same material. */
export function bendMaterial(mat) {
  if (mat.userData.bent) return mat;
  mat.userData.bent = true;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prev) prev(shader, renderer);
    shader.uniforms.uBend = bendUniforms.uBend;
    shader.uniforms.uBendOrigin = bendUniforms.uBendOrigin;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uBend;\nuniform float uBendOrigin;')
      .replace(
        '#include <project_vertex>',
        `vec4 bentPos = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  bentPos = instanceMatrix * bentPos;
#endif
  bentPos = modelMatrix * bentPos;
  float bendD = max( 0.0, uBendOrigin - bentPos.z );
  bendD *= bendD;
  bentPos.x += uBend.x * bendD;
  bentPos.y += uBend.y * bendD;
  vec4 mvPosition = viewMatrix * bentPos;
  gl_Position = projectionMatrix * mvPosition;`
      );
  };
  mat.customProgramCacheKey = () => 'bend-' + (mat.type || '');
  return mat;
}

/** Same maths in JS, for placing HTML labels on screen. Mutates & returns v. */
export function bendPoint(v) {
  const d = Math.max(0, bendUniforms.uBendOrigin.value - v.z);
  v.x += bendUniforms.uBend.value.x * d * d;
  v.y += bendUniforms.uBend.value.y * d * d;
  return v;
}

/** Slowly drift between random curves/hills. */
export function updateBend(dt, cameraZ, enabled = true) {
  bendUniforms.uBendOrigin.value = cameraZ;
  timer -= dt;
  if (timer <= 0) {
    timer = 6 + Math.random() * 8;
    const r = Math.random();
    if (r < 0.2) target.set(0, 0); // straight
    else target.set((Math.random() * 2 - 1) * 0.00032, (Math.random() * 2 - 1) * 0.00009);
  }
  if (!enabled) target.set(0, 0);
  const k = Math.min(1, dt * 0.35);
  bendUniforms.uBend.value.lerp(target, k);
}

export function resetBend() {
  bendUniforms.uBend.value.set(0, 0);
  target.set(0, 0);
  timer = 4;
}
