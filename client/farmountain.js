// Лысая гора seen from afar: the terrain is only loaded ~1 km round the camera and the fog hides the rest, but a mountain
// should stand on the horizon (as in GTA, where a coarse copy of the far map is always drawn). This is a coarse copy of the
// massif (16 m grid) with its own, much thinner haze. Where the real terrain is loaded (near the camera) it is cut away,
// so the two never fight; close to the mountain it is not drawn at all (main.js lets one see further there instead).
import * as THREE from 'three';

const col = hex => new THREE.Color().setHex(hex);
const ROCK = col(0x8a8270), CLIFF = col(0x7a7062), SNOW = col(0xeef2f7), GRASS = col(0x7d8a55);

export function farMountain(scene, W) {
  const M = W.mountain, R = M.R + 300, S = 16, N = Math.ceil((2 * R) / S) + 1, x0 = M.x - R, z0 = M.z - R;
  const H = new Float32Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = x0 + i * S, z = z0 + j * S, u = M.polar(x, z).u;
      // past the foot it sinks under the horizon, so only the mountain (and its high grounds) shows
      H[j * N + i] = W.heightAt(x, z) - 2.5 - 80 * Math.max(0, Math.min(1, (u - 1.2) / 0.25));
    }
  const pos = new Float32Array(N * N * 3), cs = new Float32Array(N * N * 3), idx = [], c = new THREE.Color();
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = j * N + i, h = H[k];
      pos.set([x0 + i * S, h, z0 + j * S], k * 3);
      const dx = (H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)]) / (2 * S);
      const dz = (H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i]) / (2 * S), sl = Math.hypot(dx, dz);
      c.copy(GRASS).lerp(ROCK, Math.min(1, sl * 1.2)).lerp(CLIFF, Math.max(0, Math.min(1, (sl - 0.6) * 1.2)));
      if (h > M.snow - 15) c.lerp(SNOW, Math.min(1, (h - M.snow + 15) / 20));
      cs.set([c.r, c.g, c.b], k * 3);
      if (i < N - 1 && j < N - 1) {
        const a = k, b = k + 1, cc = k + N, d = cc + 1;
        idx.push(a, cc, b, b, cc, d);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const uni = { uCam: { value: new THREE.Vector2() }, uHide: { value: 0 } };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldP;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldP;\nuniform vec2 uCam;\nuniform float uHide;')
      .replace('void main() {', 'void main() {\n  if (distance(vWorldP.xz, uCam) < uHide) discard;')
      // its own haze: thin, from 1.2 km to 9 km
      .replace('#include <fog_fragment>', '#ifdef USE_FOG\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(1200.0, 9000.0, vFogDepth) * 0.85);\n#endif');
  };
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    mesh,
    // cam: the camera position; loaded: how far round it the real terrain is loaded
    update(cam, loaded) {
      const d = Math.hypot(cam.x - M.x, cam.z - M.z);
      mesh.visible = d > M.R + 350;
      uni.uCam.value.set(cam.x, cam.z);
      uni.uHide.value = Math.max(0, loaded - 120);
    },
  };
}
