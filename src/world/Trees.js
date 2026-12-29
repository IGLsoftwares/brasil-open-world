/**
 * Trees — vegetação instanciada, em cor lisa e poucas faces: nada de folhas recortadas nem ruído por ponto da tela.
 * Tipos: árvore de rua, coqueiro e araucária. De longe, tronco e copa trocam por versões ainda mais simples.
 * O vento balança tudo no shader.
 */
import * as THREE from 'three';
import { MeshBatch } from './MeshBatch.js';
import { hash2 } from '../core/MathUtils.js';
import { flat, patchMaterial, LIGHT } from '../render/worldLight.js';

const SECTOR = 288;
const WIND = (amp) => (s) => { s.uniforms.uTime = LIGHT.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n{ vec2 ip = instanceMatrix[3].xz; float k = max(0.0, position.y - 1.5) * ${amp.toFixed(3)}; transformed.x += (sin(uTime * 1.3 + ip.x * 0.2 + ip.y * 0.13) + 0.5 * sin(uTime * 3.7 + ip.x + position.z * 2.0)) * k; transformed.z += cos(uTime * 1.1 + ip.y * 0.23 + position.x) * k * 0.7; }\n#endif`); };

/** Miolo: bolotas deformadas com sombra própria (mais escuro embaixo e por dentro). */
function blob(lobes, seed, det = 1) {
  const parts = lobes.map(([x, y, z, r, sy = 0.85], q) => { const g = new THREE.IcosahedronGeometry(r, det), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), k = 0.86 + 0.28 * hash2(Math.round(vx * 40) + seed, Math.round(vy * 40) + Math.round(vz * 40) * 7, q); p.setXYZ(i, vx * k + x, vy * k * sy + y, vz * k + z); } return g; });
  const N = parts.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3); let o = 0, lo = 1e9, hi = -1e9; const c = [0, 0, 0]; for (const g of parts) { pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; } for (let i = 0; i < N; i++) { lo = Math.min(lo, pos[i * 3 + 1]); hi = Math.max(hi, pos[i * 3 + 1]); for (let k = 0; k < 3; k++) c[k] += pos[i * 3 + k] / N; }
  for (let i = 0; i < N; i++) { const v = [pos[i * 3] - c[0], (pos[i * 3 + 1] - c[1]) * 1.2 + 0.4, pos[i * 3 + 2] - c[2]], L = Math.hypot(...v) || 1, t = (pos[i * 3 + 1] - lo) / (hi - lo), s = 0.42 + 0.58 * t; nor.set([v[0] / L, v[1] / L, v[2] / L], i * 3); col.set([s, s, s], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
function trunk(h, r0, r1, bend = 0, seg = 6, rings = 5) { const g = new THREE.CylinderGeometry(r1, r0, h, seg, rings); g.translate(0, h / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h, k = 1 + (hash2(Math.round(p.getX(i) * 90), Math.round(t * 9)) - 0.5) * 0.16 + (t < 0.05 ? 0.25 : 0); p.setX(i, p.getX(i) * k + bend * t * t); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; }
/** Folhas do coqueiro: 13 lâminas em arco que afinam na ponta, dobradas ao meio. */
function palmLeaves(top, bend, cuts = 4) {
  const b = new MeshBatch(); for (let k = 0; k < 13; k++) {
    const a = (k / 13) * 6.283 + (k % 2) * 0.2, L = 3 + (k % 3) * 0.35, up = 0.7 - (k % 4) * 0.35, ca = Math.cos(a), sa = Math.sin(a), at = (i, s) => { const t = i / cuts, r = L * t * (1 - t * 0.12), w = 0.5 * Math.sqrt(1 - t) * Math.min(1, 0.25 + t * 5) * s; return [ca * r - sa * w + bend, top + up * t * 1.5 - t * t * (2.1 + (k % 4) * 0.35) - Math.abs(s) * 0.3 * (1 - t), sa * r + ca * w]; };
    for (let i = 0; i < cuts; i++) for (const s of [-1, 1]) { const c = (0.62 + 0.3 * (i / cuts)) * (s > 0 ? 1 : 0.86), q = [at(i, 0), at(i + 1, 0), at(i + 1, s), at(i, s)]; if (s < 0) q.reverse(); b.quad(...q, [c, c, c]); }
  }
  return b.toGeometry();
}
const LOBES = { tree: [[0.1, 4.75, 0, 1.75], [1.15, 4.05, 0.55, 1.3], [-0.95, 4.15, -0.7, 1.4]], pine: [[0, 8.6, 0, 2.3, 0.24], [0, 7.5, 0, 1.7, 0.2], [0, 9.7, 0, 1.5, 0.3]] };

export class Trees {
  constructor(root, settings) {
    this.root = root; this.settings = settings; this.group = new THREE.Group(); this.group.name = 'Vegetação'; root.add(this.group); this.meshes = [];
    const leaf = (key, amp, o = {}) => patchMaterial(flat({ vertexColors: true, ...o }), key, WIND(amp)), copa = leaf('copa', 0.012, { flatShading: true });
    this.T = {
      tree: { trunk: trunk(3.6, 0.27, 0.15, 0.12), stick: trunk(3.6, 0.27, 0.15, 0.12, 4, 1), top: blob(LOBES.tree, 3), low: blob(LOBES.tree, 3, 0), mat: copa, bark: flat({ color: 0x6e5a48 }), hue: [0.225, 0.06, 0.42, 0.3] },
      pine: { trunk: trunk(9, 0.3, 0.14, 0, 6, 3), stick: trunk(9, 0.3, 0.14, 0, 4, 1), top: blob(LOBES.pine, 9), low: blob(LOBES.pine, 9, 0), mat: copa, hue: [0.29, 0.04, 0.34, 0.2] },
      palm: { trunk: trunk(7.4, 0.24, 0.14, 0.7, 7, 8), stick: trunk(7.4, 0.24, 0.14, 0.7, 4, 3), top: palmLeaves(7.35, 0.7), low: palmLeaves(7.35, 0.7, 2), mat: leaf('palma', 0.014, { side: THREE.DoubleSide }), bark: flat({ color: 0x8d7d66 }), hue: [0.23, 0.04, 0.42, 0.33] },
    }; this.T.pine.bark = this.T.tree.bark;
  }
  build(trees) {
    const dens = this.settings.preset.trees, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(), sec = new Map(); trees.forEach((t, i) => { if (t.s <= 0) return; const T = this.T[t.type] || this.T.tree, k = t.s * (0.85 + hash2(i, 3) * 0.3); e.set((hash2(i, 1) - 0.5) * 0.08, hash2(i, 7) * 6.283, (hash2(i, 4) - 0.5) * 0.08); m4.compose(p.set(t.x, t.y, t.z), q.setFromEuler(e), s.set(k, k * (0.9 + hash2(i, 5) * 0.25), k)); const [h, dh, sat, li] = T.hue; col.setHSL(h + (hash2(i, 9) - 0.5) * dh, sat + hash2(i, 11) * 0.12, li + (hash2(i, 12) - 0.5) * 0.12); const o = { m: m4.clone(), c: col.getHex() }, key = `${this.T[t.type] ? t.type : 'tree'},${Math.floor(t.x / SECTOR)},${Math.floor(t.z / SECTOR)}`; let a = sec.get(key); if (!a) sec.set(key, (a = [])); a.push(o); });
    const inst = (geo, mat, L, tint) => { const im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((o, i) => { im.setMatrixAt(i, o.m); if (tint) im.setColorAt(i, col.set(o.c)); }); im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); im.matrixAutoUpdate = false; this.group.add(im); this.meshes.push(im); return im; };
    const swap = dens >= 1 ? 110 : dens > 0.6 ? 45 : 25, pair = (a, low) => { const b = new THREE.InstancedMesh(low, a.material, a.count); b.instanceMatrix = a.instanceMatrix; b.instanceColor = a.instanceColor; b.receiveShadow = true; b.computeBoundingSphere(); b.matrixAutoUpdate = false; a.userData.cull = { lod: 'perto', near: swap }; b.userData.cull = { lod: 'longe', near: swap }; this.group.add(b); this.meshes.push(b); }; // de longe, tronco e copa simples e sem sombra
    for (const [key, L] of sec) { const T = this.T[key.split(',')[0]]; pair(inst(T.trunk, T.bark, L), T.stick); pair(inst(T.top, T.mat, L, true), T.low); }
  }
  rebuild(trees) { for (const m of this.meshes) { this.group.remove(m); m.dispose(); } this.meshes = []; this.build(trees); }
}
