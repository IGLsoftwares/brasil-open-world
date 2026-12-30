/**
 * Terrain — relevo em blocos de 200 m (o que está fora da tela não é desenhado). Cor lisa por vértice: grama, terra,
 * areia, rocha, folhas e saibro misturados na montagem, sem textura. Rocha aparece sozinha nas encostas.
 */
import * as THREE from 'three';
import { CITY, HEIGHTFIELD as HF } from './CityLayout.js';
import { roadAt, roadById, desertK, serraK, padAt } from './Regions.js';
import { fbm, hash2, smoothstep, clamp } from '../core/MathUtils.js';
import { flat, patchMaterial } from '../render/worldLight.js';

/** Cor de cada piso (luz linear): grama, terra, areia, rocha, folhas, saibro. */
const FLOOR = [[0.133, 0.178, 0.036], [0.157, 0.107, 0.061], [0.392, 0.274, 0.139], [0.172, 0.15, 0.114], [0.124, 0.098, 0.041], [0.218, 0.102, 0.061]];

/** tunnel: variante que abre passagem para a estrada dentro do morro. */
function material(tunnel) {
  const m = flat({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }); if (!tunnel) return m;
  const T = roadById('serra'), pts = T.pts.filter((p) => p.s >= T.tunnel[0] - 6 && p.s <= T.tunnel[1] + 6).filter((p, i, a) => i % 4 === 0 || i === a.length - 1).map((p) => new THREE.Vector3(p.x, p.y, p.z));
  return patchMaterial(m, `terrain-${pts.length}`, (s) => {
    s.uniforms.uTun = { value: pts }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw;').replace('#include <project_vertex>', '#include <project_vertex>\nvGw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vGw; uniform vec3 uTun[${pts.length}];`)
      .replace('#include <clipping_planes_fragment>', `for (int i = 0; i < ${pts.length - 1}; i++) { vec3 a = uTun[i], b = uTun[i + 1]; vec2 u = b.xz - a.xz; float t = dot(vGw.xz - a.xz, u) / dot(u, u); if (t < 0.0 || t > 1.0) continue; vec3 q = mix(a, b, t); if (length(vGw.xz - q.xz) < ${(T.w / 2 + 0.9).toFixed(2)} && vGw.y < q.y + 6.4) discard; }\n#include <clipping_planes_fragment>`);
  });
}

/** Pesos dos pisos e tom em um ponto: [grama, terra, areia, rocha, folhas, saibro], [r, g, b]. */
function paint(x, z, h) {
  const w = [1, 0, 0, 0, 0, 0], c = [1, 1, 1], d = Math.max(Math.abs(x), z < 0 ? -z : 0); if (z > CITY.COAST_Z - 2) return [[0, 0, 1, 0, 0, 0], h < -0.4 ? [0.62, 0.6, 0.55] : [1, 0.97, 0.88]]; const n = fbm(x * 0.012, z * 0.012, 3, 4);
  if (d > 662 && d < 800 && Math.abs(z) < 470 && desertK(x, z) < 0.05 && !(x > 640 && z < 90)) { const f = hash2(Math.floor(x / 70), Math.floor(z / 70), 5); if (f < 0.33) { c[0] = 1.05; c[1] = 1.12; c[2] = 0.6; } else if (f < 0.6) { w[0] = 0.45; w[1] = 0.55; c[0] = 1.3; c[1] = 1.15; } else { w[0] = 0.1; w[1] = 0.9; c[0] = 1.15; c[1] = 0.9; c[2] = 0.75; } }
  const K = (k, i, v) => { if (k <= 0) return; for (let j = 0; j < 6; j++) w[j] *= 1 - k; w[i] += k * v; w[(i + 1) % 6] += k * (1 - v); }, D = desertK(x, z), S = serraK(x, z);
  if (D > 0) { K(D, 2, 1); c[0] = 1 + D * 0.06; c[1] = 1 - D * 0.1; c[2] = 1 - D * 0.24; } if (S > 0) { const k = S * smoothstep(0.4, 0.62, n) * 0.8; for (let j = 0; j < 6; j++) w[j] *= 1 - k; w[4] += k; c[1] *= 1 - S * 0.06; }
  const r = roadAt(x, z, 22); if (r) { const e = r.road.w / 2, k = smoothstep(e + 9, e + 1, r.d) * (r.road.surf === 'terra' ? 1 : 0.55); if (k > 0 && !r.p.bridge) { if (D > 0.5) K(k * 0.5, 5, 1); else K(k, 1, 1); } } if (padAt(x, z)) K(0.8, 1, 1); return [w, c];
}

/** Cor final do vértice: pisos misturados, rocha onde a encosta é íngreme e manchas largas de tom. */
function shade(w, c, x, z, up) {
  const st = (1 - smoothstep(0.66, 0.86, up + (hash2(x, z, 3) - 0.5) * 0.08)) * (1 - w[2]) * (1 - w[5]), out = [0, 0, 0], k = 0.76 + 0.36 * clamp(fbm(x * 0.028, z * 0.028, 2, 17) * 1.5 - 0.25, 0, 1); let sum = 0;
  for (let j = 0; j < 6; j++) { const q = w[j] * (1 - st) + (j === 3 ? st : 0); sum += q; for (let i = 0; i < 3; i++) out[i] += FLOOR[j][i] * q; } return out.map((v, i) => (v / Math.max(sum, 0.01)) * c[i] * k);
}

export function buildTerrain(root) {
  const G = new THREE.Group(), B = 20, n = HF.n - 1, plain = material(false), tun = material(true), T = roadById('serra'), mid = T.pts.find((p) => p.s >= (T.tunnel[0] + T.tunnel[1]) / 2); G.name = 'Terreno'; const tc = new Float32Array(HF.n * HF.n * 3), nr = new Float32Array(HF.n * HF.n * 3);
  for (let j = 0; j < HF.n; j++) for (let i = 0; i < HF.n; i++) { const k = j * HF.n + i, x = HF.origin + i * HF.step, z = HF.origin + j * HF.step, [a, c] = Math.abs(x) < 470 && Math.abs(z) < 470 ? [[1, 0, 0, 0, 0, 0], [1, 1, 1]] : paint(x, z, HF.data[k]); const E = HF.east, dx = (i === HF.n - 1 && j >= E.j0 && j < E.j0 + E.nz ? E.at(i + 1, j) : HF.at(i + 1, j)) - HF.at(i - 1, j), dz = HF.at(i, j + 1) - HF.at(i, j - 1), L = Math.hypot(dx, 2 * HF.step, dz); nr.set([-dx / L, (2 * HF.step) / L, -dz / L], k * 3); tc.set(shade(a, c, x, z, (2 * HF.step) / L), k * 3); }
  for (let bj = 0; bj < n; bj += B) for (let bi = 0; bi < n; bi += B) {
    const x0 = HF.origin + bi * HF.step, z0 = HF.origin + bj * HF.step; if (x0 >= -480 && x0 + 200 <= 490 && z0 >= -480 && z0 + 200 <= 490) continue; const ni = Math.min(B, n - bi), nj = Math.min(B, n - bj), N = (ni + 1) * (nj + 1), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), idx = [];
    for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) { const k = (bj + j) * HF.n + bi + i, o = (j * (ni + 1) + i) * 3; pos[o] = x0 + i * HF.step; pos[o + 1] = HF.data[k]; pos[o + 2] = z0 + j * HF.step; for (let q = 0; q < 3; q++) { nor[o + q] = nr[k * 3 + q]; col[o + q] = tc[k * 3 + q]; } if (i < ni && j < nj) { const a = j * (ni + 1) + i, b = a + ni + 1, c = b + 1, d = a + 1; idx.push(a, b, d, b, c, d); } }
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3)); g.setIndex(idx); const t = Math.abs(x0 + 100 - mid.x) < 260 && Math.abs(z0 + 100 - mid.z) < 260, m = new THREE.Mesh(g, t ? tun : plain); m.receiveShadow = true; m.matrixAutoUpdate = false; G.add(m);
  }
  // faixa a leste do mapa (dragódromo): mesma grade e mesmas cores, só com a cor lisa
  { const E = HF.east, W = E.nx - 1, H = E.nz - 1, shadeAt = (i, j) => { const x = HF.origin + (E.i0 + i) * HF.step, z = HF.origin + (E.j0 + j) * HF.step, dx = E.at(E.i0 + i + 1, E.j0 + j) - E.at(E.i0 + i - 1, E.j0 + j), dz = E.at(E.i0 + i, E.j0 + j + 1) - E.at(E.i0 + i, E.j0 + j - 1), L = Math.hypot(dx, 2 * HF.step, dz), up = (2 * HF.step) / L, h = E.at(E.i0 + i, E.j0 + j), [a, c] = paint(x, z, h); return { p: [x, h, z], n: [-dx / L, up, -dz / L], c: shade(a, c, x, z, up) }; };
    for (let bj = 0; bj < H; bj += B) for (let bi = 0; bi < W; bi += B) { const ni = Math.min(B, W - bi), nj = Math.min(B, H - bj), pos = [], nor = [], col = [], idx = []; for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) { const v = shadeAt(bi + i, bj + j); pos.push(...v.p); nor.push(...v.n); col.push(...v.c); if (i < ni && j < nj) { const a = j * (ni + 1) + i, b = a + ni + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
      const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, plain); m.receiveShadow = true; m.matrixAutoUpdate = false; G.add(m); } }
  root.add(G); return { group: G, materials: [plain, tun] };
}
export { clamp };
