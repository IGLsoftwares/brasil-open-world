/**
 * Terrain — relevo em blocos de 200 m (o que está fora da tela não é desenhado), com seis pisos reais
 * misturados por vértice: grama, terra, areia, rocha, folhas e saibro. Rocha aparece sozinha nas encostas.
 */
import * as THREE from 'three';
import { CITY, HEIGHTFIELD as HF } from './CityLayout.js';
import { roadAt, roadById, desertK, forestK, serraK, padAt } from './Regions.js';
import { fbm, hash2, smoothstep, clamp } from '../core/MathUtils.js';
import { patchMaterial, withLamps } from '../render/worldLight.js';
import { NOISE_GLSL } from '../render/groundShader.js';

export const TERRAIN_LAYERS = ['grama', 'terra', 'areia', 'rocha', 'floresta', 'deserto'];

function material(colors, normals, tunnel) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
  const T = roadById('serra'), pts = tunnel ? T.pts.filter((p) => p.s >= T.tunnel[0] - 6 && p.s <= T.tunnel[1] + 6).filter((p, i, a) => i % 4 === 0 || i === a.length - 1).map((p) => new THREE.Vector3(p.x, p.y, p.z)) : null;
  patchMaterial(m, `terrain-${tunnel ? pts.length : 0}`, (s) => {
    s.uniforms.tTc = { value: colors }; s.uniforms.tTn = { value: normals }; if (pts) s.uniforms.uTun = { value: pts };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aW1; attribute vec3 aW2; varying vec3 vW1; varying vec3 vW2; varying vec3 vGw; varying vec3 vGn;').replace('#include <project_vertex>', '#include <project_vertex>\nvW1 = aW1; vW2 = aW2; vGw = (modelMatrix * vec4(transformed, 1.0)).xyz; vGn = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray tTc; uniform sampler2DArray tTn; varying vec3 vW1; varying vec3 vW2; varying vec3 vGw; varying vec3 vGn;\n${pts ? `uniform vec3 uTun[${pts.length}];` : ''}\n${NOISE_GLSL}
      void lay(inout vec3 c, inout vec2 n, float w, float l, vec2 u, vec2 dx, vec2 dy, vec3 tint){ if (w < 0.02) return; vec3 a = textureGrad(tTc, vec3(u, l), dx, dy).rgb, b = textureGrad(tTc, vec3(u.yx * vec2(0.19, -0.19) + 0.3, l), dx * 0.19, dy * 0.19).rgb; c += a * (0.35 + 0.65 * b / max(textureLod(tTc, vec3(u, l), 9.0).rgb, vec3(0.04))) * tint * w; n += (textureGrad(tTn, vec3(u, l), dx, dy).xy * 2.0 - 1.0) * w; }`)
      .replace('#include <clipping_planes_fragment>', pts ? `for (int i = 0; i < ${pts.length - 1}; i++) { vec3 a = uTun[i], b = uTun[i + 1]; vec2 u = b.xz - a.xz; float t = dot(vGw.xz - a.xz, u) / dot(u, u); if (t < 0.0 || t > 1.0) continue; vec3 q = mix(a, b, t); if (length(vGw.xz - q.xz) < ${(T.w / 2 + 0.9).toFixed(2)} && vGw.y < q.y + 6.4) discard; }\n#include <clipping_planes_fragment>` : '#include <clipping_planes_fragment>')
      .replace('#include <color_fragment>', `vec3 gn3 = normalize(vGn); float st = smoothstep(0.86, 0.66, gn3.y + (gnoise(vGw.xz * 0.3) - 0.5) * 0.12) * (1.0 - vW1.z) * (1.0 - vW2.z); vec3 w1 = vW1, w2 = vW2; w1 *= 1.0 - st; w2 *= 1.0 - st; w2.x += st; float md = (gnoise(vGw.xz * 0.35) - 0.5) * 0.7; w1.y = clamp(w1.y + md * w1.y * (1.0 - w1.y) * 3.0, 0.0, 1.0); w1.x = clamp(w1.x - md * w1.y, 0.0, 1.0); float sm = 1.0 / max(dot(w1, vec3(1.0)) + dot(w2, vec3(1.0)), 0.01); w1 *= sm; w2 *= sm;
        vec2 tu = st > 0.5 && abs(gn3.x) > abs(gn3.z) ? vGw.zy * 0.16 : st > 0.5 ? vGw.xy * 0.16 : vGw.xz * 0.24, tx = dFdx(vGw.xz * 0.24), ty = dFdy(vGw.xz * 0.24); vec3 tc = vec3(0.0); vec2 tn = vec2(0.0);
        lay(tc, tn, w1.x, 0.0, tu, tx, ty, vec3(0.85, 1.5, 0.75)); lay(tc, tn, w1.y, 1.0, tu, tx, ty, vec3(1.25)); lay(tc, tn, w1.z, 2.0, tu, tx, ty, vec3(1.75, 1.6, 1.3)); { vec3 rc = vec3(0.0); lay(rc, tn, w2.x, 3.0, tu, tx, ty, vec3(1.35)); tc += mix(vec3(dot(rc, vec3(0.33))), rc, 0.35); } lay(tc, tn, w2.y, 4.0, tu, tx, ty, vec3(0.85, 0.95, 0.7)); lay(tc, tn, w2.z, 5.0, tu, tx, ty, vec3(1.0));
        tc *= vColor * mix(0.76, 1.12, gnoise(vGw.xz * 0.028) * 0.6 + gnoise(vGw.xz * 0.15) * 0.4); diffuseColor.rgb = tc;`)
      .replace('#include <normal_fragment_maps>', 'float nf = smoothstep(120.0, 15.0, length(vGw - cameraPosition)); vec3 wn = normalize(inverseTransformDirection(normal, viewMatrix) + vec3(tn.x, 0.0, tn.y) * nf); normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);');
  }); return withLamps(m);
}

/** Pesos dos pisos e tom em um ponto: [grama, terra, areia, rocha, folhas, saibro], [r, g, b]. */
function paint(x, z, h) {
  const w = [1, 0, 0, 0, 0, 0], c = [1, 1, 1], d = Math.max(Math.abs(x), z < 0 ? -z : 0); if (z > CITY.COAST_Z - 2) return [[0, 0, 1, 0, 0, 0], h < -0.4 ? [0.62, 0.6, 0.55] : [1, 0.97, 0.88]]; const n = fbm(x * 0.012, z * 0.012, 3, 4);
  if (d > 662 && d < 800 && Math.abs(z) < 470 && desertK(x, z) < 0.05 && forestK(x, z) < 0.05 && !(x > 640 && z < 90)) { const f = hash2(Math.floor(x / 70), Math.floor(z / 70), 5); if (f < 0.33) { c[0] = 1.05; c[1] = 1.12; c[2] = 0.6; } else if (f < 0.6) { w[0] = 0.45; w[1] = 0.55; c[0] = 1.3; c[1] = 1.15; } else { w[0] = 0.1; w[1] = 0.9; c[0] = 1.15; c[1] = 0.9; c[2] = 0.75; } }
  const K = (k, i, v) => { if (k <= 0) return; for (let j = 0; j < 6; j++) w[j] *= 1 - k; w[i] += k * v; w[(i + 1) % 6] += k * (1 - v); }, D = desertK(x, z), F = forestK(x, z), S = serraK(x, z);
  if (D > 0) { K(D, 2, 1); c[0] = 1 + D * 0.06; c[1] = 1 - D * 0.1; c[2] = 1 - D * 0.24; } if (F > 0) { const k = F * smoothstep(0.35, 0.55, n + 0.12); for (let j = 0; j < 6; j++) w[j] *= 1 - k; w[4] += k; } if (S > 0) { const k = S * smoothstep(0.4, 0.62, n) * 0.8; for (let j = 0; j < 6; j++) w[j] *= 1 - k; w[4] += k; c[1] *= 1 - S * 0.06; }
  const r = roadAt(x, z, 22); if (r) { const e = r.road.w / 2, k = smoothstep(e + 9, e + 1, r.d) * (r.road.surf === 'terra' ? 1 : 0.55); if (k > 0 && !r.p.bridge) { if (D > 0.5) K(k * 0.5, 5, 1); else K(k, 1, 1); } } if (padAt(x, z)) K(0.8, 1, 1); return [w, c];
}

export function buildTerrain(root, colors, normals) {
  const G = new THREE.Group(), B = 20, n = HF.n - 1, plain = material(colors, normals, false), tun = material(colors, normals, true), T = roadById('serra'), mid = T.pts.find((p) => p.s >= (T.tunnel[0] + T.tunnel[1]) / 2); G.name = 'Terreno'; const w = new Float32Array(HF.n * HF.n * 6), tc = new Float32Array(HF.n * HF.n * 3), nr = new Float32Array(HF.n * HF.n * 3);
  for (let j = 0; j < HF.n; j++) for (let i = 0; i < HF.n; i++) { const k = j * HF.n + i, x = HF.origin + i * HF.step, z = HF.origin + j * HF.step, [a, c] = Math.abs(x) < 470 && Math.abs(z) < 470 ? [[1, 0, 0, 0, 0, 0], [1, 1, 1]] : paint(x, z, HF.data[k]); w.set(a, k * 6); tc.set(c, k * 3); const dx = HF.at(i + 1, j) - HF.at(i - 1, j), dz = HF.at(i, j + 1) - HF.at(i, j - 1), L = Math.hypot(dx, 2 * HF.step, dz); nr.set([-dx / L, (2 * HF.step) / L, -dz / L], k * 3); }
  for (let bj = 0; bj < n; bj += B) for (let bi = 0; bi < n; bi += B) {
    const x0 = HF.origin + bi * HF.step, z0 = HF.origin + bj * HF.step; if (x0 >= -480 && x0 + 200 <= 490 && z0 >= -480 && z0 + 200 <= 490) continue; const ni = Math.min(B, n - bi), nj = Math.min(B, n - bj), N = (ni + 1) * (nj + 1), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), w1 = new Float32Array(N * 3), w2 = new Float32Array(N * 3), idx = [];
    for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) { const k = (bj + j) * HF.n + bi + i, o = (j * (ni + 1) + i) * 3; pos[o] = x0 + i * HF.step; pos[o + 1] = HF.data[k]; pos[o + 2] = z0 + j * HF.step; for (let q = 0; q < 3; q++) { nor[o + q] = nr[k * 3 + q]; col[o + q] = tc[k * 3 + q]; w1[o + q] = w[k * 6 + q]; w2[o + q] = w[k * 6 + 3 + q]; } if (i < ni && j < nj) { const a = j * (ni + 1) + i, b = a + ni + 1, c = b + 1, d = a + 1; idx.push(a, b, d, b, c, d); } }
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col], ['aW1', w1], ['aW2', w2]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3)); g.setIndex(idx); const t = Math.abs(x0 + 100 - mid.x) < 260 && Math.abs(z0 + 100 - mid.z) < 260, m = new THREE.Mesh(g, t ? tun : plain); m.receiveShadow = true; m.matrixAutoUpdate = false; G.add(m);
  }
  root.add(G); return { group: G, materials: [plain, tun] };
}
export { clamp };
