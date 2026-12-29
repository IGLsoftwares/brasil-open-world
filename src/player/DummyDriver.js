/**
 * DummyDriver — piloto simples que se vê pelo vidro dos carros em movimento (uma malha compartilhada, uma chamada de desenho):
 * cabeça, tronco e braços já na posição de dirigir. As cores variam por carro.
 */
import * as THREE from 'three';
import { withLamps } from '../render/worldLight.js';

const SKIN_TONES = [0xf1c8a5, 0xe0ac83, 0xc68863, 0xa86b46, 0x8a5233, 0x5e3a22], CLOTH_COLORS = [0xf5f5f5, 0x1d1d1f, 0xd62828, 0x1e6091, 0x2a9d8f, 0xf4a261, 0xffd166, 0x6a4c93, 0x009c3b, 0x8d99ae, 0x7f5539, 0xef476f];

/** Do assento ao alto da cabeça, com as costas retas. */
const TALL = 0.875;
let geo = null; const mats = new Map();
function build() {
  if (geo) return geo;
  const P = [], N = [], C = [], I = [], add = (g, part) => { const b = P.length / 3, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(part); } for (const k of g.index.array) I.push(b + k); };
  const lim = (a, b, r0, r1) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b), d = D.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), 7, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...A.lerp(D, 0.5).toArray()); return g; };
  const t = new THREE.CapsuleGeometry(0.15, 0.28, 4, 10); t.scale(1.2, 1, 0.75); t.rotateX(-0.2); t.translate(0, 0.32, -0.05); add(t, 1);
  add(lim([0, 0.52, -0.1], [0, 0.66, -0.1], 0.055, 0.05), 0); const h = new THREE.SphereGeometry(0.1, 12, 9); h.scale(0.85, 1.15, 1); h.translate(0, 0.74, -0.085); add(h, 0); const k = new THREE.SphereGeometry(0.106, 12, 6, 0, 7, 0, 1.55); k.scale(0.86, 1.15, 1.02); k.rotateX(-0.25); k.translate(0, 0.75, -0.095); add(k, 2);
  for (const s of [1, -1]) { add(lim([s * 0.2, 0.47, -0.08], [s * 0.23, 0.28, 0.13], 0.055, 0.045), 1); add(lim([s * 0.23, 0.28, 0.13], [s * 0.16, 0.42, 0.42], 0.04, 0.032), 0); add(lim([s * 0.1, 0.06, 0], [s * 0.13, 0.14, 0.42], 0.08, 0.065), 3); }
  geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('part', new THREE.Float32BufferAttribute(C, 1)); geo.setIndex(I); geo.userData.shared = true; return geo;
}
/** Malha do motorista pronta para entrar em `model.body`. */
export function dummyDriver(v) {
  let h = 0; for (const c of v.id) h = (h * 31 + c.charCodeAt(0)) >>> 0; const skin = SKIN_TONES[h % SKIN_TONES.length], cloth = CLOTH_COLORS[(h >> 4) % CLOTH_COLORS.length], key = skin + ':' + cloth; let m = mats.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial({ roughness: 0.8 }); const S = new THREE.Color(skin), T = new THREE.Color(cloth); m.onBeforeCompile = (sh) => { sh.uniforms.uS = { value: S }; sh.uniforms.uT = { value: T }; sh.vertexShader = 'attribute float part; varying float vPart;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = part;'); sh.fragmentShader = 'uniform vec3 uS, uT; varying float vPart;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vPart < 0.5 ? uS : vPart < 1.5 ? uT : vPart < 2.5 ? vec3(0.02,0.014,0.01) : vec3(0.03,0.045,0.08);'); }; m.customProgramCacheKey = () => 'dummy'; withLamps(m, 0.3); mats.set(key, m); }
  const o = new THREE.Mesh(build(), m), mo = v.spec.style === 'moto'; o.position.copy(v.model.seat); if (mo) o.rotation.x = 0.35;
  const r = v.model.headroom; if (r && r < TALL) { const a = Math.min(0.5, (TALL - r) * 2.6), top = TALL * Math.cos(a) - 0.095 * Math.sin(a); o.rotation.x = -a; o.scale.setScalar(Math.min(1, r / top)); } // carro muito baixo: o motorista vai deitado, como no de verdade
  return o;
}
