/**
 * Trees — vegetação instanciada. Cada árvore tem um miolo simples, visível de longe, e uma casca de
 * folhas recortadas que só existe perto da câmera (um grupo pequeno de instâncias que acompanha o jogador).
 * Tipos: árvore de rua, coqueiro e araucária. O vento balança tudo no shader.
 */
import * as THREE from 'three';
import { MeshBatch } from './MeshBatch.js';
import { hash2, mulberry32 } from '../core/MathUtils.js';
import { patchMaterial, withLamps, LIGHT } from '../render/worldLight.js';

const SECTOR = 288, NEAR = 105;
/** Textura de folhas desenhada por código (sem arquivo). kind: folha | palma */
function leafTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = mulberry32(kind === 'folha' ? 5 : 9);
  if (kind === 'folha') for (let i = 0; i < 150; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 104, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = 13 + r() * 13, v = 105 + r() * 120; g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = `rgb(${v * 0.92},${v},${v * 0.72})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.62, l, 0); g.quadraticCurveTo(0, l * 0.62, -l, 0); g.fill(); g.strokeStyle = `rgba(255,255,220,.25)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); }
  else { g.strokeStyle = '#c9c58e'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 128); g.lineTo(250, 128); g.stroke(); for (let i = 0; i < 46; i++) { const x = 6 + i * 5.3, l = 112 * Math.sin(Math.min(1, 0.25 + i / 26) * 1.5) * (1 - (i / 46) ** 3 * 0.7); for (const s of [-1, 1]) { const v = 130 + r() * 90; g.strokeStyle = `rgb(${v * 0.9},${v},${v * 0.6})`; g.lineWidth = 4.2; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + 14, 128 + s * l * 0.5, x + 26 + r() * 6, 128 + s * l); g.stroke(); } } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const WIND = (amp) => (s) => { s.uniforms.uTime = LIGHT.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n{ vec2 ip = instanceMatrix[3].xz; float k = max(0.0, position.y - 1.5) * ${amp.toFixed(3)}; transformed.x += (sin(uTime * 1.3 + ip.x * 0.2 + ip.y * 0.13) + 0.5 * sin(uTime * 3.7 + ip.x + position.z * 2.0)) * k; transformed.z += cos(uTime * 1.1 + ip.y * 0.23 + position.x) * k * 0.7; }\n#endif`); };

/** Miolo: bolotas deformadas com sombra própria (mais escuro embaixo e por dentro). */
function blob(lobes, seed) {
  const parts = lobes.map(([x, y, z, r, sy = 0.85], q) => { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), k = 0.86 + 0.28 * hash2(Math.round(vx * 40) + seed, Math.round(vy * 40) + Math.round(vz * 40) * 7, q); p.setXYZ(i, vx * k + x, vy * k * sy + y, vz * k + z); } return g; });
  const N = parts.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3); let o = 0, lo = 1e9, hi = -1e9; const c = [0, 0, 0]; for (const g of parts) { pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; } for (let i = 0; i < N; i++) { lo = Math.min(lo, pos[i * 3 + 1]); hi = Math.max(hi, pos[i * 3 + 1]); for (let k = 0; k < 3; k++) c[k] += pos[i * 3 + k] / N; }
  for (let i = 0; i < N; i++) { const v = [pos[i * 3] - c[0], (pos[i * 3 + 1] - c[1]) * 1.2 + 0.4, pos[i * 3 + 2] - c[2]], L = Math.hypot(...v) || 1, t = (pos[i * 3 + 1] - lo) / (hi - lo), s = 0.42 + 0.58 * t; nor.set([v[0] / L, v[1] / L, v[2] / L], i * 3); col.set([s, s, s], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
/** Casca: cartões de folhas espalhados na superfície das bolotas. */
function shell(lobes, n, size, seed) {
  const b = new MeshBatch(), r = mulberry32(seed), nor = []; for (const [cx, cy, cz, R, sy = 0.85] of lobes) for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * 6.28, q = Math.sqrt(1 - u * u), d = [q * Math.cos(a), u, q * Math.sin(a)], k = R * (0.86 + r() * 0.24), p = [cx + d[0] * k, cy + d[1] * k * sy, cz + d[2] * k], t = r() * 6.28, ax = [Math.cos(t), (r() - 0.5) * 0.9, Math.sin(t)], ay = [-Math.sin(t) * (r() - 0.5), 1 - r() * 0.7, Math.cos(t) * (r() - 0.5) + (r() - 0.5) * 0.8], S = size * (0.75 + r() * 0.5) * 0.5, v = (e, f) => [p[0] + (ax[0] * e + ay[0] * f) * S, p[1] + (ax[1] * e + ay[1] * f) * S, p[2] + (ax[2] * e + ay[2] * f) * S], sh = 0.5 + 0.5 * (d[1] * 0.5 + 0.5) + (r() - 0.5) * 0.22; b.quad(v(-1, -1), v(1, -1), v(1, 1), v(-1, 1), [sh, sh, sh], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); for (let q2 = 0; q2 < 6; q2++) nor.push(d[0], d[1] * 0.9 + 0.35, d[2]); }
  const g = b.toGeometry(); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); return g;
}
function trunk(h, r0, r1, bend = 0, seg = 6, rings = 5) { const g = new THREE.CylinderGeometry(r1, r0, h, seg, rings); g.translate(0, h / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h, k = 1 + (hash2(Math.round(p.getX(i) * 90), Math.round(t * 9)) - 0.5) * 0.16 + (t < 0.05 ? 0.25 : 0); p.setX(i, p.getX(i) * k + bend * t * t); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; }
function palmLeaves(top, bend) {
  const b = new MeshBatch(); for (let k = 0; k < 13; k++) { const a = (k / 13) * 6.283 + (k % 2) * 0.2, L = 3 + (k % 3) * 0.35, up = 0.7 - (k % 4) * 0.35, w = 0.72, P = []; for (let i = 0; i <= 5; i++) { const t = i / 5; P.push([Math.cos(a) * L * t * (1 - t * 0.12), up * t * 1.5 - t * t * (2.1 + (k % 4) * 0.35), Math.sin(a) * L * t * (1 - t * 0.12)]); } const sx = -Math.sin(a) * w, sz = Math.cos(a) * w; for (let i = 0; i < 5; i++) { const p = P[i], q = P[i + 1], u0 = i / 5, u1 = (i + 1) / 5, c = 0.72 + 0.28 * (i / 5), v = (m, s) => [m[0] + sx * s + bend, m[1] + top - Math.abs(s) * 0.28, m[2] + sz * s]; for (const s of [-1, 1]) { const m0 = [p[0] + bend, p[1] + top, p[2]], m1 = [q[0] + bend, q[1] + top, q[2]], e0 = v(p, s), e1 = v(q, s), w0 = 0.5 + s * 0.5; if (s > 0) b.quad(m0, m1, e1, e0, [c, c, c], 1, 1, [[u0, 0.5], [u1, 0.5], [u1, w0], [u0, w0]]); else b.quad(e0, e1, m1, m0, [c, c, c], 1, 1, [[u0, w0], [u1, w0], [u1, 0.5], [u0, 0.5]]); } } }
  return b.toGeometry();
}
const LOBES = { tree: [[0.1, 4.75, 0, 1.75], [1.15, 4.05, 0.55, 1.3], [-0.95, 4.15, -0.7, 1.4]], pine: [[0, 8.6, 0, 2.3, 0.24], [0, 7.5, 0, 1.7, 0.2], [0, 9.7, 0, 1.5, 0.3]] };

export class Trees {
  constructor(root, settings) {
    this.root = root; this.settings = settings; this.group = new THREE.Group(); this.group.name = 'Vegetação'; root.add(this.group); const std = (o) => withLamps(new THREE.MeshStandardMaterial(o)), leaf = (map, amp, o = {}) => { const m = patchMaterial(new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.75, ...o }), `wind${amp}`, WIND(amp)); return withLamps(m); };
    const bark = 0x6e5a48, F = leafTexture('folha'); this.T = {
      tree: { trunk: trunk(3.6, 0.27, 0.15, 0.12), core: blob(LOBES.tree, 3), shell: shell(LOBES.tree, 40, 1.35, 8), leafMat: leaf(F, 0.012), hue: [0.225, 0.06, 0.42, 0.36] },
      pine: { trunk: trunk(9, 0.3, 0.14, 0, 6, 3), core: blob(LOBES.pine, 9), shell: shell(LOBES.pine, 34, 1.5, 4), leafMat: leaf(F, 0.006), hue: [0.29, 0.04, 0.34, 0.24] },
      palm: { trunk: trunk(7.4, 0.24, 0.14, 0.7, 7, 8), full: palmLeaves(7.35, 0.7), leafMat: leaf(leafTexture('palma'), 0.014), hue: [0.23, 0.04, 0.42, 0.42] },
    };
    this.barkMat = std({ color: bark, roughness: 1 }); this.palmBark = std({ color: 0x8d7d66, roughness: 1 }); this.coreMat = withLamps(patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), 'copa', (s) => { // folhagem de longe: manchas de luz e contorno recortado
      WIND(0.012)(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp; varying vec3 vLn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp = position; vLn = normalMatrix * mat3(instanceMatrix) * normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp; varying vec3 vLn;\nfloat lh(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }\nfloat ln3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(lh(i), lh(i + vec3(1,0,0)), f.x), mix(lh(i + vec3(0,1,0)), lh(i + vec3(1,1,0)), f.x), f.y), mix(mix(lh(i + vec3(0,0,1)), lh(i + vec3(1,0,1)), f.x), mix(lh(i + vec3(0,1,1)), lh(i + vec3(1,1,1)), f.x), f.y), f.z); }')
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat lf = ln3(vLp * 5.5) * 0.6 + ln3(vLp * 12.0) * 0.4; float le = abs(normalize(vLn).z); if (le < 0.42 && lf > 0.3 + le * 1.1) discard; diffuseColor.rgb *= 0.5 + lf * 1.0;'); })); this.meshes = []; this.at = new THREE.Vector3(1e9, 0, 0);
  }
  build(trees) {
    const dens = this.settings.preset.trees, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(), sec = new Map(); this.list = []; trees.forEach((t, i) => { if (t.s <= 0 || (dens < 1 && hash2(i, 91) > dens)) return; const T = this.T[t.type] || this.T.tree, k = t.s * (0.85 + hash2(i, 3) * 0.3); e.set((hash2(i, 1) - 0.5) * 0.08, hash2(i, 7) * 6.283, (hash2(i, 4) - 0.5) * 0.08); m4.compose(p.set(t.x, t.y, t.z), q.setFromEuler(e), s.set(k, k * (0.9 + hash2(i, 5) * 0.25), k)); const [h, dh, sat, li] = T.hue; col.setHSL(h + (hash2(i, 9) - 0.5) * dh, sat + hash2(i, 11) * 0.12, li + (hash2(i, 12) - 0.5) * 0.12); const o = { x: t.x, z: t.z, type: this.T[t.type] ? t.type : 'tree', m: m4.clone(), c: col.getHex() }; this.list.push(o); const key = `${o.type},${Math.floor(t.x / SECTOR)},${Math.floor(t.z / SECTOR)}`; let a = sec.get(key); if (!a) sec.set(key, (a = [])); a.push(o); });
    const inst = (geo, mat, L, tint) => { const im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((o, i) => { im.setMatrixAt(i, o.m); if (tint) im.setColorAt(i, col.set(o.c)); }); im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); im.matrixAutoUpdate = false; this.group.add(im); this.meshes.push(im); return im; };
    for (const [key, L] of sec) { const type = key.split(',')[0], T = this.T[type]; inst(T.trunk, type === 'palm' ? this.palmBark : this.barkMat, L); if (type === 'palm') inst(T.full, T.leafMat, L, true); else inst(T.core, this.coreMat, L, true); }
    this.near = {}; const cap = dens >= 1 ? 300 : dens > 0.6 ? 150 : 0; if (cap) for (const type of ['tree', 'pine']) { const T = this.T[type], im = new THREE.InstancedMesh(T.shell, T.leafMat, cap); im.setColorAt(0, col.set(0xffffff)); im.count = 0; im.castShadow = dens >= 1; im.receiveShadow = false; im.frustumCulled = false; this.group.add(im); this.meshes.push(im); this.near[type] = im; } this.at.x = 1e9;
  }
  rebuild(trees) { for (const m of this.meshes) { this.group.remove(m); m.dispose(); } this.meshes = []; this.build(trees); }
  /** Refaz o grupo de árvores detalhadas quando a câmera anda. */
  update(cam) {
    if (Math.hypot(cam.x - this.at.x, cam.z - this.at.z) < 9) return; this.at.copy(cam); const col = new THREE.Color(); for (const type in this.near) { const im = this.near[type], cap = im.instanceMatrix.count, L = []; for (const o of this.list) { if (o.type !== type) continue; const d = (o.x - cam.x) ** 2 + (o.z - cam.z) ** 2; if (d < NEAR * NEAR) L.push([d, o]); } L.sort((a, b) => a[0] - b[0]); im.count = Math.min(cap, L.length); for (let i = 0; i < im.count; i++) { im.setMatrixAt(i, L[i][1].m); im.setColorAt(i, col.set(L[i][1].c)); } im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.visible = im.count > 0; }
  }
}
