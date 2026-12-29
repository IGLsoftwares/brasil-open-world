/**
 * CharacterModel — personagem com malha contínua e esqueleto (SkinnedMesh): tronco, braços, pernas
 * e mãos com dedos deformam nas juntas; cabeça esculpida por fórmulas (nariz, olhos, boca, orelhas).
 *
 * Animação procedural: parado, caminhada, corrida, pulo e ao volante. Dirigindo, braços e pernas
 * usam cinemática inversa: as mãos seguram o aro e acompanham o giro, a direita vai ao câmbio nas
 * trocas e os pés pisam nos pedais. Convenção: olha para +Z; raiz nos pés (sentado: no assento).
 */
import * as THREE from 'three';
import { withLamps } from '../render/worldLight.js';
import { lerp, damp, clamp } from '../core/MathUtils.js';

export const SKIN_TONES = [0xf1c8a5, 0xe0ac83, 0xc68863, 0xa86b46, 0x8a5233, 0x5e3a22];
export const HAIR_STYLES = [
  { id: 'curto', label: 'Curto' }, { id: 'raspado', label: 'Raspado' }, { id: 'black', label: 'Black power' }, { id: 'longo', label: 'Longo' },
  { id: 'coque', label: 'Coque' }, { id: 'moicano', label: 'Moicano' }, { id: 'rabo', label: 'Rabo de cavalo' }, { id: 'careca', label: 'Careca' },
];
export const ACCESSORIES = [
  { id: 'nenhum', label: 'Nenhum' }, { id: 'bone', label: 'Boné' }, { id: 'oculos', label: 'Óculos escuros' }, { id: 'chapeu', label: 'Chapéu de palha' }, { id: 'capacete', label: 'Capacete de corrida' },
];
export const CLOTH_COLORS = [0xf5f5f5, 0x1d1d1f, 0xd62828, 0x1e6091, 0x2a9d8f, 0xf4a261, 0xffd166, 0x6a4c93, 0x009c3b, 0x8d99ae, 0x7f5539, 0xef476f];
export const HAIR_COLORS = [0x1b1209, 0x3b2314, 0x6b4423, 0xa0703f, 0xd9b76c, 0x8c8c8c];

export function defaultAppearance() {
  return { name: 'Jogador', skin: 2, hairStyle: 'curto', hairColor: 0, shirt: 0x009c3b, pants: 0x1e3a5f, shoes: 0x222222, accessory: 'nenhum' };
}

const UA = 0.285, FA = 0.25, TH = 0.43, SH = 0.42, HIP = 0.94; // braço, antebraço, coxa, canela, altura do quadril
const BONES = ['hips', 'spine', 'chest', 'neck', 'shL', 'elL', 'haL', 'f1L', 'f2L', 'thL', 'shR', 'elR', 'haR', 'f1R', 'f2R', 'thR', 'lgL', 'knL', 'ftL', 'lgR', 'knR', 'ftR'];
const B = Object.fromEntries(BONES.map((b, i) => [b, i]));

// ------------------------------------------------------------------ construtor de malha
class Skin {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.si = []; this.sw = []; this.idx = [[], [], [], []]; }
  /** Tubo por anéis. ring: { c:[x,y,z], rx, rz, w:[[osso,peso]…], sq? (0 elíptico…1 quadrado), ox? } */
  loft(rings, mat, seg = 14, { cap0 = false, cap1 = false, col = null } = {}) {
    const base = this.p.length / 3, P = [];
    rings.forEach((r, i) => {
      for (let j = 0; j <= seg; j++) {
        const a = (j / seg) * Math.PI * 2, sq = r.sq || 0, ca = Math.cos(a), sa = Math.sin(a), e = 1 - sq * 0.55, x = Math.sign(ca) * Math.abs(ca) ** e * r.rx, z = Math.sign(sa) * Math.abs(sa) ** e * r.rz * (sa < 0 && r.back ? r.back : 1);
        P.push([r.c[0] + x, r.c[1] + (r.ty ? r.ty * z : 0), r.c[2] + z]); this.uv.push((j / seg) * 2, i * 0.35);
        const w = r.w.slice(0, 4); for (let k = 0; k < 4; k++) { this.si.push(w[k] ? B[w[k][0]] : 0); this.sw.push(w[k] ? w[k][1] : 0); }
        const cc = r.col || col || [1, 1, 1]; this.c.push(...cc);
      }
    });
    const W = seg + 1, N = rings.length, at = (i, j) => i * W + j;
    for (let i = 0; i < N; i++) for (let j = 0; j <= seg; j++) {
      const a = P[at(Math.min(N - 1, i + 1), j)], b = P[at(Math.max(0, i - 1), j)], c = P[at(i, (j + 1) % seg)], d = P[at(i, (j - 1 + seg) % seg)];
      const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const o = P[at(i, j)], ce = rings[i].c, s = (o[0] - ce[0]) * n[0] + (o[2] - ce[2]) * n[2] + (o[1] - ce[1]) * n[1] < 0 ? -1 : 1, l = Math.hypot(...n) || 1;
      this.p.push(...o); this.n.push((n[0] / l) * s, (n[1] / l) * s, (n[2] / l) * s);
    }
    const up = rings[N - 1].c[1] > rings[0].c[1];
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < seg; j++) { const a = base + at(i, j), b = base + at(i, j + 1), c = base + at(i + 1, j), d = base + at(i + 1, j + 1); up ? this.idx[mat].push(a, c, b, b, c, d) : this.idx[mat].push(a, b, c, b, d, c); }
    for (const [on, i] of [[cap0, 0], [cap1, N - 1]]) if (on) { const c = this.p.length / 3, r = rings[i], top = (i === 0) !== up; this.p.push(...r.c); this.n.push(0, top ? 1 : -1, 0); this.uv.push(0, 0); this.c.push(...(r.col || col || [1, 1, 1])); for (let k = 0; k < 4; k++) { this.si.push(r.w[k] ? B[r.w[k][0]] : 0); this.sw.push(r.w[k] ? r.w[k][1] : 0); } for (let j = 0; j < seg; j++) top ? this.idx[mat].push(base + at(i, j + 1), base + at(i, j), c) : this.idx[mat].push(base + at(i, j), base + at(i, j + 1), c); }
  }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    const I = []; this.idx.forEach((x, m) => { g.addGroup(I.length, x.length, m); for (const v of x) I.push(v); }); g.setIndex(I); return g;
  }
}
const SKIN = 0, SHIRT = 1, PANTS = 2, SHOES = 3;
let bodyGeo = null;
/** Corpo inteiro em pé, braços soltos (pose de ligação). */
function buildBody() {
  if (bodyGeo) return bodyGeo;
  const S = new Skin(), y = HIP;
  // tronco (camiseta)
  const T = [[-0.06, 0.158, 0.112, [['hips', 1]], 0.3], [-0.075, 0.17, 0.126, [['hips', 1]], 0.3], [-0.03, 0.171, 0.127, [['hips', 1]], 0.3], [0.05, 0.162, 0.117, [['hips', 0.6], ['spine', 0.4]], 0.25], [0.14, 0.152, 0.106, [['spine', 1]], 0.2], [0.24, 0.162, 0.114, [['spine', 0.5], ['chest', 0.5]], 0.25], [0.34, 0.182, 0.126, [['chest', 1]], 0.3], [0.42, 0.19, 0.122, [['chest', 1]], 0.3], [0.475, 0.184, 0.104, [['chest', 1]], 0.2], [0.505, 0.158, 0.09, [['chest', 1]], 0.1], [0.53, 0.112, 0.077, [['chest', 1]], 0.05], [0.545, 0.084, 0.07, [['chest', 0.9], ['neck', 0.1]]], [0.555, 0.07, 0.064, [['chest', 0.7], ['neck', 0.3]]], [0.55, 0.062, 0.057, [['chest', 0.7], ['neck', 0.3]]]];
  S.loft(T.map(([h, rx, rz, w, sq]) => ({ c: [0, y + h, h > 0.3 && h < 0.5 ? 0.008 : 0], rx, rz, w, sq: sq || 0 })), SHIRT, 22);
  // pescoço
  S.loft([[0.5, 0.062, 0.06, [['chest', 0.8], ['neck', 0.2]]], [0.56, 0.053, 0.056, [['chest', 0.4], ['neck', 0.6]]], [0.61, 0.05, 0.053, [['neck', 1]]], [0.66, 0.046, 0.05, [['neck', 1]]]].map(([h, rx, rz, w]) => ({ c: [0, y + h, h > 0.55 ? 0.006 : 0], rx, rz, w })), SKIN, 14);
  // cintura (calça) + cinto
  S.loft([[-0.13, 0.148, 0.104], [-0.06, 0.155, 0.108], [0.03, 0.146, 0.102], [0.045, 0.14, 0.098]].map(([h, rx, rz]) => ({ c: [0, y + h, 0], rx, rz, w: [['hips', 1]], sq: 0.3 })), PANTS, 20);
  for (const [s, L] of [[1, 'L'], [-1, 'R']]) {
    const sh = 'sh' + L, el = 'el' + L, ha = 'ha' + L, X = s * 0.2, Y = y + 0.455, lg = 'lg' + L, kn = 'kn' + L, ft = 'ft' + L;
    // manga
    S.loft([[0.036, 0.012, 0.024, [['chest', 0.75], [sh, 0.25]], -0.05], [0.034, 0.034, 0.048, [['chest', 0.6], [sh, 0.4]], -0.034], [0.018, 0.054, 0.063, [['chest', 0.35], [sh, 0.65]], -0.014], [-0.03, 0.066, 0.07, [[sh, 0.9], ['chest', 0.1]]], [-0.1, 0.062, 0.066, [[sh, 1]]], [-0.165, 0.061, 0.064, [[sh, 1]]], [-0.17, 0.056, 0.059, [[sh, 1]]], [-0.15, 0.05, 0.053, [[sh, 1]]]].map(([h, rx, rz, w, dx]) => ({ c: [X + s * (dx || 0), Y + h, 0], rx, rz, w })), SHIRT, 14, { cap0: true });
    // braço
    S.loft([[-0.09, 0.05, 0.052, [[sh, 1]]], [-0.18, 0.045, 0.049, [[sh, 1]]], [-UA + 0.05, 0.039, 0.043, [[sh, 0.85], [el, 0.15]]], [-UA, 0.039, 0.042, [[sh, 0.5], [el, 0.5]]], [-UA - 0.05, 0.041, 0.044, [[sh, 0.12], [el, 0.88]]], [-UA - 0.1, 0.038, 0.042, [[el, 1]]], [-UA - 0.18, 0.029, 0.035, [[el, 1]]], [-UA - FA + 0.01, 0.022, 0.03, [[el, 0.7], [ha, 0.3]]], [-UA - FA - 0.01, 0.022, 0.031, [[el, 0.2], [ha, 0.8]]]].map(([h, rx, rz, w]) => ({ c: [X, Y + h, 0], rx, rz, w })), SKIN, 12);
    // mão: palma + dedos + polegar
    const hy = Y - UA - FA; S.loft([[0, 0.021, 0.03], [-0.03, 0.02, 0.04], [-0.06, 0.018, 0.044], [-0.088, 0.015, 0.042], [-0.096, 0.01, 0.038]].map(([h, rx, rz]) => ({ c: [X - s * 0.002, hy + h, 0.002], rx, rz, w: [[ha, 1]], sq: 0.5 })), SKIN, 12, { cap1: true });
    for (let f = 0; f < 4; f++) { const fz = 0.031 - f * 0.0205, l = [0.066, 0.075, 0.07, 0.056][f], r = 0.0092 - f * 0.0004, y0 = hy - 0.086; S.loft([[0, r * 1.05, 1, 0], [-l * 0.45, r * 1.05, 0.8, 0.2], [-l * 0.55, r, 0.2, 0.8], [-l * 0.92, r * 0.88, 0, 1], [-l, r * 0.5, 0, 1]].map(([h, q, a, b]) => ({ c: [X, y0 + h, fz], rx: q, rz: q, w: [['f1' + L, a], ['f2' + L, b]] })), SKIN, 7, { cap1: true }); }
    S.loft([[-0.018, 0.03, 0.013], [-0.045, 0.052, 0.012], [-0.07, 0.06, 0.0105], [-0.088, 0.061, 0.006]].map(([h, dz, r]) => ({ c: [X - s * 0.012, hy + h, dz], rx: r, rz: r, w: [['th' + L, 1]] })), SKIN, 8, { cap0: true, cap1: true });
    // perna da calça
    const px = s * 0.092, py = y - 0.05; S.loft([[0.03, 0.06, 0.088, [['hips', 0.75], [lg, 0.25]]], [-0.04, 0.084, 0.1, [['hips', 0.4], [lg, 0.6]]], [-0.12, 0.086, 0.096, [[lg, 1]]], [-0.25, 0.073, 0.082, [[lg, 1]]], [-TH + 0.06, 0.06, 0.068, [[lg, 0.85], [kn, 0.15]]], [-TH, 0.058, 0.067, [[lg, 0.5], [kn, 0.5]]], [-TH - 0.06, 0.057, 0.065, [[lg, 0.12], [kn, 0.88]]], [-TH - 0.15, 0.057, 0.066, [[kn, 1]]], [-TH - 0.3, 0.052, 0.058, [[kn, 1]]], [-TH - SH + 0.035, 0.054, 0.06, [[kn, 1]]], [-TH - SH + 0.03, 0.047, 0.052, [[kn, 1]]]].map(([h, rx, rz, w]) => ({ c: [px, py + h, h < -TH ? -0.004 : 0.002], rx, rz, w })), PANTS, 14);
    // tênis: cano, corpo e sola branca
    const fy = py - TH - SH; S.loft([[0.055, 0.036, 0.042, -0.002], [0.03, 0.043, 0.058, 0.006], [0.005, 0.045, 0.085, 0.03], [-0.015, 0.046, 0.115, 0.045], [-0.03, 0.047, 0.128, 0.05]].map(([h, rx, rz, dz]) => ({ c: [px, fy + h, dz], rx, rz, w: [[ft, 1]], sq: 0.25 })), SHOES, 16, { cap0: true });
    S.loft([[-0.028, 0.05, 0.133], [-0.048, 0.049, 0.131], [-0.05, 0.044, 0.125]].map(([h, rx, rz]) => ({ c: [px, fy + h, 0.05], rx, rz, w: [[ft, 1]], sq: 0.25, col: [2.4, 2.4, 2.4] })), SHOES, 16, { cap1: true });
  }
  return (bodyGeo = S.geometry());
}

let headGeo = null;
const G2 = (x, y, a, b) => Math.exp(-((x / a) ** 2) - (y / b) ** 2);
/** Cabeça: elipsoide com feições esculpidas; cores nos lábios e olheiras. */
function buildHead() {
  if (headGeo) return headGeo;
  const nu = 48, nv = 40, P = [], C = [], I = [];
  for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
    const th = (i / nv) * Math.PI, ph = (j / nu) * Math.PI * 2 + Math.PI, sy = Math.cos(th), sr = Math.sin(th); let x = sr * Math.sin(ph), z = sr * Math.cos(ph), y = sy;
    let X = x * 0.078, Y = y * 0.118, Z = z * 0.096 + (y > 0 ? -0.008 * y : 0);
    const low = clamp(-y, 0, 1); X *= 1 - 0.22 * low ** 1.6; Z *= z < 0 ? 1 - 0.34 * low : 1 - 0.06 * low; if (z > 0) Z += 0.006 * low; // maxilar
    if (z > 0) { // rosto (coordenadas em metros)
      const f = z, d = (dx, dy, a, b, k) => { Z += k * G2(Math.abs(X) - dx, Y - dy, a, b) * f; };
      Z -= 0.004 * f; d(0, -0.022, 0.0105, 0.014, 0.0165); d(0, 0.002, 0.008, 0.026, 0.0085); d(0.011, -0.029, 0.007, 0.007, 0.005); // nariz
      d(0.031, 0.014, 0.017, 0.012, -0.0085); d(0.028, 0.034, 0.022, 0.0075, 0.005); // órbita e supercílio
      d(0, -0.051, 0.021, 0.0055, 0.0055); d(0, -0.064, 0.018, 0.006, 0.0062); d(0, -0.0575, 0.024, 0.003, -0.0045); d(0, -0.092, 0.016, 0.014, 0.007); d(0.044, -0.022, 0.018, 0.018, 0.003); // lábios, queixo, maçãs
    }
    P.push(X, Y, Z);
    const lip = z > 0 ? G2(X, Y + 0.057, 0.022, 0.0095) : 0, eye = z > 0 ? G2(Math.abs(X) - 0.031, Y - 0.012, 0.018, 0.012) : 0; C.push(1 - lip * 0.12 - eye * 0.16, 1 - lip * 0.42 - eye * 0.2, 1 - lip * 0.38 - eye * 0.2);
  }
  const W = nu + 1; for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * W + j; I.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  const add = (geo, col = [1, 1, 1]) => { const b = P.length / 3, p = geo.attributes.position; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); C.push(...col); } for (const k of geo.index.array) I.push(b + k); };
  for (const s of [1, -1]) { const e = new THREE.SphereGeometry(1, 10, 8); e.scale(0.009, 0.029, 0.018); e.rotateY(s * 0.35); e.rotateX(-0.15); e.translate(s * 0.0775, -0.002, -0.008); add(e, [1, 0.9, 0.88]); const e2 = new THREE.SphereGeometry(1, 8, 6); e2.scale(0.005, 0.016, 0.009); e2.translate(s * 0.0835, 0, -0.004); add(e2, [0.8, 0.62, 0.58]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  return (headGeo = g);
}
/** Casca de cabelo: envolve o crânio, com linha frontal e textura de mechas. */
function hairShell({ thick = 0.012, front = 0.35, side = -0.1, back = -0.75, puff = 0, wave = 0.12, freq = 26 }) {
  const nu = 56, nv = 26, P = [], I = []; const lim = (ph) => { const c = Math.cos(ph); return c > 0 ? lerp(side, front, c ** 0.5) : lerp(side, back, (-c) ** 1.2); };
  for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
    const ph = (j / nu) * Math.PI * 2, yEnd = lim(ph), th = (i / nv) * Math.acos(clamp(yEnd, -0.98, 0.98)), y = Math.cos(th), r = Math.sin(th), e = i / nv, t = thick * (e > 0.86 ? clamp((1 - e) / 0.14, 0, 1) : 1) + puff * Math.sin(Math.PI * Math.min(1, 0.35 + e * 0.6)) + thick * wave * Math.sin(ph * freq + Math.sin(e * 9) * 1.5) * (e < 0.9 ? 1 : 0);
    const low = clamp(-y, 0, 1); P.push(r * Math.sin(ph) * (0.0785 + t) * (1 - 0.22 * low ** 1.6), y * (0.1185 + t) + 0.0005, r * Math.cos(ph) * (0.0965 + t) - (y > 0 ? 0.008 * y : 0) + (Math.cos(ph) > 0 ? 0 : 0.0));
  }
  const W = nu + 1; for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * W + j; I.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
let fabric = null;
function fabricTexture() { if (fabric) return fabric; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const v = 128 + (((x + y) % 4 < 2 ? 1 : -1) * 26 + (Math.random() - 0.5) * 40); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1); } fabric = new THREE.CanvasTexture(c); fabric.wrapS = fabric.wrapT = THREE.RepeatWrapping; fabric.repeat.set(9, 9); return fabric; }

// ------------------------------------------------------------------ cinemática inversa
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3(), m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
function setWorldBasis(bone, down, axisX) { Y.copy(down).negate(); X.copy(axisX).addScaledVector(Y, -axisX.dot(Y)).normalize(); Z.crossVectors(X, Y); m4.makeBasis(X, Y, Z); q1.setFromRotationMatrix(m4); bone.parent.getWorldQuaternion(q2).invert(); bone.quaternion.copy(q2.multiply(q1)); bone.updateMatrixWorld(true); }
/** Leva a ponta do membro ao alvo (mundo), dobrando a junta na direção do polo. */
function solve(upper, lower, L1, L2, target, pole, sign) {
  upper.getWorldPosition(v1); v2.copy(target).sub(v1); let d = v2.length(); const max = (L1 + L2) * 0.999; if (d > max) d = max; v2.normalize();
  const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)); v3.copy(pole).addScaledVector(v2, -pole.dot(v2)).normalize();
  v4.copy(v2).multiplyScalar(Math.cos(a)).addScaledVector(v3, Math.sin(a)).normalize(); // direção do osso de cima
  const ax = new THREE.Vector3().crossVectors(v4, v3).multiplyScalar(sign).normalize(); setWorldBasis(upper, v4, ax);
  v5.copy(v2).multiplyScalar(d).addScaledVector(v4, -L1).normalize(); setWorldBasis(lower, v5, ax);
}

export class CharacterModel {
  constructor(appearance = defaultAppearance()) {
    this.root = new THREE.Group(); this.root.name = 'Personagem';
    const fab = fabricTexture();
    this.mats = {
      skin: new THREE.MeshStandardMaterial({ roughness: 0.58, vertexColors: true }), shirt: new THREE.MeshStandardMaterial({ roughness: 0.9, bumpMap: fab, bumpScale: 0.5 }), pants: new THREE.MeshStandardMaterial({ roughness: 0.92, bumpMap: fab, bumpScale: 0.9 }), shoes: new THREE.MeshStandardMaterial({ roughness: 0.6, vertexColors: true }),
      hair: new THREE.MeshStandardMaterial({ roughness: 0.62 }), acc: new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.15, metalness: 0.4 }), straw: new THREE.MeshStandardMaterial({ color: 0xd8b56a, roughness: 1 }), eye: new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 0.25 }), iris: new THREE.MeshStandardMaterial({ color: 0x2a160b, roughness: 0.12 }),
    };
    for (const m of Object.values(this.mats)) withLamps(m);
    this._build();
    this.phase = 0; this.pose = { walk: 0, run: 0, air: 0, sit: 0, moto: 0 }; this.shiftHand = 0; this.pedal = { r: 0, l: 0 };
    this.setAppearance(appearance);
  }

  _mesh(geo, mat, parent, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; }

  _build() {
    const b = (this.bones = {}); for (const n of BONES) { b[n] = new THREE.Bone(); b[n].name = n; }
    const link = (n, p, x, y, z) => { b[n].position.set(x, y, z); if (p) b[p].add(b[n]); };
    link('hips', null, 0, HIP, 0); link('spine', 'hips', 0, 0.08, 0); link('chest', 'spine', 0, 0.19, 0); link('neck', 'chest', 0, 0.27, 0);
    for (const [s, L] of [[1, 'L'], [-1, 'R']]) {
      link('sh' + L, 'chest', s * 0.2, 0.185, 0); link('el' + L, 'sh' + L, 0, -UA, 0); link('ha' + L, 'el' + L, 0, -FA, 0); link('f1' + L, 'ha' + L, 0, -0.086, 0); link('f2' + L, 'f1' + L, 0, -0.034, 0); link('th' + L, 'ha' + L, -s * 0.012, -0.018, 0.03);
      link('lg' + L, 'hips', s * 0.092, -0.05, 0); link('kn' + L, 'lg' + L, 0, -TH, 0); link('ft' + L, 'kn' + L, 0, -SH, 0);
    }
    const M = this.mats, mesh = new THREE.SkinnedMesh(buildBody(), [M.skin, M.shirt, M.pants, M.shoes]); mesh.castShadow = true; mesh.frustumCulled = false; mesh.add(b.hips); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(BONES.map((n) => b[n]))); this.mesh = mesh; this.root.add(mesh);
    // cabeça (rígida no pescoço)
    this.head = new THREE.Group(); this.head.position.set(0, 0.182, 0.018); b.neck.add(this.head); this._mesh(buildHead(), M.skin, this.head);
    const eg = new THREE.SphereGeometry(0.0132, 16, 12), ig = new THREE.SphereGeometry(0.0072, 12, 8), lid = new THREE.SphereGeometry(0.0143, 16, 8, 0, Math.PI * 2, 0, 1.18); lid.rotateX(0.32); { const n = lid.attributes.position.count, c = new Float32Array(n * 3).fill(0.86); lid.setAttribute('color', new THREE.BufferAttribute(c, 3)); } this.eyes = [];
    for (const s of [1, -1]) { const e = new THREE.Group(); e.position.set(s * 0.0305, 0.012, 0.0716); this.head.add(e); this._mesh(lid, M.skin, this.head, s * 0.0305, 0.012, 0.0716); this._mesh(eg, M.eye, e); const i = this._mesh(ig, M.iris, e, 0, 0, 0.0076); i.scale.z = 0.86; this.eyes.push(e); }
    const brow = new THREE.CapsuleGeometry(0.0042, 0.026, 3, 6); brow.rotateZ(Math.PI / 2); brow.scale(1, 0.75, 0.8); this.brows = [1, -1].map((s) => { const m = this._mesh(brow, M.hair, this.head, s * 0.031, 0.037, 0.0905); m.rotation.set(0, s * 0.32, -s * 0.1); return m; });
    this.hairGroup = new THREE.Group(); this.accGroup = new THREE.Group(); this.head.add(this.hairGroup, this.accGroup);
  }

  setAppearance(a) {
    this.appearance = { ...a }; const M = this.mats, H = M.hair, hg = this.hairGroup, ag = this.accGroup;
    M.skin.color.set(SKIN_TONES[a.skin] ?? SKIN_TONES[2]); M.shirt.color.set(a.shirt); M.pants.color.set(a.pants); M.shoes.color.set(a.shoes ?? 0x222222); H.color.set(HAIR_COLORS[a.hairColor] ?? HAIR_COLORS[0]);
    for (const g of [hg, ag]) { for (const m of g.children) m.geometry.dispose(); g.clear(); }
    const st = a.hairStyle, helmet = a.accessory === 'capacete', hat = a.accessory === 'bone' || a.accessory === 'chapeu';
    if (!helmet) {
      if (st === 'curto') this._mesh(hairShell({ thick: 0.013, front: 0.6, side: 0.04, back: -0.6, wave: 0.42, freq: 38 }), H, hg);
      if (st === 'raspado') this._mesh(hairShell({ thick: 0.004, front: 0.48, side: 0.05, back: -0.6, wave: 0.5, freq: 90 }), H, hg);
      if (st === 'black') this._mesh(hairShell({ thick: 0.03, front: 0.42, side: -0.02, back: -0.5, puff: hat ? 0.01 : 0.055, wave: 0.12, freq: 34 }), H, hg);
      if (st === 'longo') { this._mesh(hairShell({ thick: 0.017, front: 0.5, side: -0.5, back: -0.97, wave: 0.2, freq: 22 }), H, hg); const g = new THREE.CapsuleGeometry(0.066, 0.16, 6, 18); g.scale(1.12, 1, 0.5); this._mesh(g, H, hg, 0, -0.1, -0.075); }
      if (st === 'coque' || st === 'rabo') { this._mesh(hairShell({ thick: 0.011, front: 0.5, side: 0, back: -0.72, wave: 0.3, freq: 40 }), H, hg); if (st === 'coque') this._mesh(new THREE.TorusKnotGeometry(0.02, 0.014, 40, 8, 2, 3), H, hg, 0, 0.1, -0.075); else { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.05, -0.095), new THREE.Vector3(0, 0.05, -0.15), new THREE.Vector3(0, -0.06, -0.165), new THREE.Vector3(0, -0.18, -0.14)]); this._mesh(new THREE.TubeGeometry(c, 16, 0.022, 10), H, hg); } }
      if (st === 'moicano') { this._mesh(hairShell({ thick: 0.004, front: 0.5, side: 0.1, back: -0.55, wave: 0.5, freq: 90 }), H, hg); for (let i = 0; i < 9; i++) { const t = i / 8, an = lerp(0.62, -1.15, t), g = new THREE.ConeGeometry(0.02, 0.075, 7); const m = this._mesh(g, H, hg, 0, Math.cos(an) * 0.14, Math.sin(an) * 0.115 - 0.006); m.rotation.x = an; m.scale.x = 0.6; } }
    }
    if (a.accessory === 'bone') { const cap = new THREE.MeshStandardMaterial({ color: a.shirt === 0x1d1d1f ? 0xd62828 : 0x1d1d1f, roughness: 0.85, bumpMap: fabricTexture(), bumpScale: 0.6 }); this._mesh(hairShell({ thick: 0.022, front: 0.38, side: 0.24, back: 0.18, wave: 0 }), cap, ag); const v = new THREE.CylinderGeometry(0.085, 0.085, 0.006, 20, 1, false, -Math.PI / 2, Math.PI); v.scale(0.95, 1, 1.05); const m = this._mesh(v, cap, ag, 0, 0.049, 0.068); m.rotation.x = 0.14; }
    if (a.accessory === 'oculos') { for (const s of [1, -1]) { const g = new THREE.CapsuleGeometry(0.0165, 0.012, 4, 12); g.rotateZ(Math.PI / 2); g.scale(1, 1, 0.28); const m = this._mesh(g, M.acc, ag, s * 0.031, 0.011, 0.0935); m.rotation.y = s * 0.16; const t = new THREE.BoxGeometry(0.003, 0.004, 0.09); this._mesh(t, M.acc, ag, s * 0.076, 0.018, 0.045).rotation.y = s * 0.14; } this._mesh(new THREE.BoxGeometry(0.016, 0.004, 0.004), M.acc, ag, 0, 0.016, 0.097); }
    if (a.accessory === 'chapeu') { const br = new THREE.CylinderGeometry(0.2, 0.205, 0.008, 32); this._mesh(br, M.straw, ag, 0, 0.068, -0.004); const cr = new THREE.CylinderGeometry(0.083, 0.099, 0.095, 24); this._mesh(cr, M.straw, ag, 0, 0.115, -0.004); this._mesh(new THREE.CylinderGeometry(0.0985, 0.1005, 0.018, 24), M.acc, ag, 0, 0.078, -0.004); }
    if (helmet) { const hm = new THREE.MeshStandardMaterial({ color: a.shirt, roughness: 0.18, metalness: 0.1 }), g = new THREE.SphereGeometry(0.142, 32, 24); g.scale(0.94, 1.02, 1.06); this._mesh(g, hm, ag, 0, 0.01, -0.006); const v = new THREE.SphereGeometry(0.1445, 28, 10, Math.PI / 2 - 1.15, 2.3, 1.12, 0.62); v.scale(0.94, 1.02, 1.06); this._mesh(v, M.acc, ag, 0, 0.01, -0.006); const cb = new THREE.TorusGeometry(0.115, 0.014, 8, 24); cb.rotateX(Math.PI / 2); this._mesh(cb, M.acc, ag, 0, -0.095, -0.004); }
  }

  /** Primeira pessoa ao volante: corpo visível, cabeça oculta. */
  /** Dentro de um carro fechado o teto barra quase toda a luz dos postes. */
  setInside(on) { if (this._in === on) return; this._in = on; for (const m of Object.values(this.mats)) if (m.userData.lampM) m.userData.lampM.value = on ? 0.14 : 1; }
  setFirstPerson(on) { if (this._fp === on) return; this._fp = on; this.head.visible = !on; this.bones.neck.scale.setScalar(on ? 0.01 : 1); }

  /**
   * Atualiza a pose. state: { dt, speed, grounded, sitting, moto, steer, lean, drive? }
   * drive: { wheel:Vector3, tilt, r, angle, pedals:Vector3, thr, brk, clutch, shift:bool, shifter:Vector3|null, grip:Vector3|null, body:Object3D }
   */
  animate(state) {
    const dt = state.dt, P = this.pose, b = this.bones, sp = state.speed || 0, D = state.drive;
    P.walk = damp(P.walk, state.sitting ? 0 : Math.min(1, sp / 2.2), 10, dt); P.run = damp(P.run, state.sitting ? 0 : clamp((sp - 2.6) / 3.5, 0, 1), 8, dt); P.air = damp(P.air, !state.grounded && !state.sitting ? 1 : 0, 12, dt); P.sit = damp(P.sit, state.sitting ? 1 : 0, state.sitting ? 9 : 7, dt); P.moto = state.moto ? 1 : 0; if (D) P.sit = 1;
    this.phase += dt * Math.PI * 2 * lerp(1.7, 2.6, P.run) * clamp(sp / lerp(1.5, 3.4, P.run), 0.2, 1.6);
    const s = Math.sin(this.phase), c = Math.cos(this.phase), amp = P.walk * lerp(0.45, 0.95, P.run) * (1 - P.air) * (1 - P.sit), t = performance.now() * 0.001, br = Math.sin(t * 1.7) * 0.012;
    let lL = -s * amp, lR = s * amp, kL = Math.max(0, -c) * amp * 1.3 + 0.05, kR = Math.max(0, c) * amp * 1.3 + 0.05;
    lL = lerp(lL, -0.6, P.air); lR = lerp(lR, -0.2, P.air); kL = lerp(kL, 1.1, P.air); kR = lerp(kR, 0.6, P.air); lL = lerp(lL, -1.4, P.sit); lR = lerp(lR, -1.4, P.sit); kL = lerp(kL, 1.2, P.sit); kR = lerp(kR, 1.2, P.sit);
    b.lgL.rotation.set(lL, 0, 0.02); b.lgR.rotation.set(lR, 0, -0.02); b.knL.rotation.set(kL, 0, 0); b.knR.rotation.set(kR, 0, 0);
    // pé acompanha o passo: calcanhar no contato, ponta na saída
    b.ftL.rotation.set(lerp(clamp(-(lL + kL) * 0.55, -0.35, 0.6), 0.1, P.sit), 0, 0); b.ftR.rotation.set(lerp(clamp(-(lR + kR) * 0.55, -0.35, 0.6), 0.1, P.sit), 0, 0);
    const aa = amp * 0.85, eb = -(0.18 + P.run * 1.05 + br); let aL = lerp(s * aa, -2.2, P.air * 0.5), aR = lerp(-s * aa, -2.2, P.air * 0.5); aL = lerp(aL, -0.9, P.sit); aR = lerp(aR, -0.9, P.sit);
    b.shL.rotation.set(aL, 0, 0.1); b.shR.rotation.set(aR, 0, -0.1); b.elL.rotation.set(lerp(eb, -0.6, P.sit), 0, 0); b.elR.rotation.set(lerp(eb, -0.6, P.sit), 0, 0); b.haL.rotation.set(0, 0, 0); b.haR.rotation.set(0, 0, 0);
    this._curl('L', 0.35 + P.run * 0.8); this._curl('R', 0.35 + P.run * 0.8);
    const lean = P.moto ? (D ? 0.32 - (state.lean || 0) * 0.9 : 0.3) : -(state.lean ?? 0.2), tx = lerp(0.03 + P.run * 0.22, lean, P.sit);
    b.hips.position.y = lerp(HIP + Math.abs(c) * 0.045 * amp - P.air * 0.05, 0.075, P.sit); b.hips.rotation.set(lerp(0, P.moto ? 0.12 : -0.1, P.sit), -s * 0.1 * amp, 0);
    b.spine.rotation.set(tx * 0.5 + br * 0.4, s * 0.1 * amp, 0); b.chest.rotation.set(tx * 0.5 + br, s * 0.1 * amp, 0); b.neck.rotation.set(lerp(-tx * 0.6, -tx * 0.85, P.sit), 0, 0);
    // olhar vivo e piscadas
    const look = D ? clamp(-(D.angle || 0) * 0.12, -0.35, 0.35) : 0; this._look = damp(this._look || 0, look, 5, dt); b.neck.rotation.y = -this._look; const bl = Math.sin(t * 0.9) > 0.995 || (t % 4.3) < 0.09 ? 0.12 : 1; for (const e of this.eyes) e.scale.y = bl;
    b.hips.position.z = lerp(0, P.moto ? 0 : 0.07, P.sit);
    if (D) { this._reach(D); this._drive(D, dt); }
  }

  _curl(L, a) { const s = L === 'L' ? -1 : 1, b = this.bones; b['f1' + L].rotation.set(0, 0, s * a); b['f2' + L].rotation.set(0, 0, s * a * 1.05); b['th' + L].rotation.set(-0.2 - a * 0.25, 0, s * a * 0.35); }

  /** Aproxima o tronco do volante quando o braço não alcança. */
  _reach(D) {
    const b = this.bones, t = D.body.localToWorld(v5.copy(D.wheel)); for (let i = 0; i < 2; i++) { this.root.updateMatrixWorld(true); const d = Math.min(b.shL.getWorldPosition(v1).distanceTo(t), b.shR.getWorldPosition(v2).distanceTo(t)) - 0.055, ex = d - (D.grip ? 0.44 : 0.47); if (ex <= 0.002) return; const a = Math.min(0.42, ex / 0.42); b.spine.rotation.x += a * 0.55; b.chest.rotation.x += a * 0.45; b.neck.rotation.x -= a * 0.8; }
  }

  /** Mãos no volante/guidão e pés nos pedais (cinemática inversa no espaço do carro). */
  _drive(D, dt) {
    const b = this.bones, B0 = D.body; this.root.updateMatrixWorld(true); const W = (v) => B0.localToWorld(v), dir = (v) => v.transformDirection(B0.matrixWorld);
    this.shiftHand = damp(this.shiftHand, D.shift && D.shifter ? 1 : 0, 14, dt); this.pedal.r = damp(this.pedal.r, D.brk > 0.05 ? 1 : 0, 16, dt); this.pedal.l = damp(this.pedal.l, D.clutch || 0, 14, dt);
    const ct = Math.cos(D.tilt), st = Math.sin(D.tilt), up = new THREE.Vector3(0, ct, st), nrm = new THREE.Vector3(0, -st, ct); // aro: "para cima" e normal (para a frente)
    for (const [s, L] of [[1, 'L'], [-1, 'R']]) {
      const wrist = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(); let curl = 1.25;
      if (D.grip) { // moto: guidão gira com a direção
        const a = D.angle, g = new THREE.Vector3(s * D.grip.x, D.grip.y, D.grip.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), a).add(D.wheel); z.set(-s, 0, 0.08).applyAxisAngle(new THREE.Vector3(0, 1, 0), a).normalize(); y.set(0, 0.35, -1).normalize(); wrist.copy(g).addScaledVector(y, 0.075).add(new THREE.Vector3(0, 0.028, 0));
        // palma para baixo: X = Y×Z
      } else {
        const th = (s > 0 ? Math.PI - 0.28 : 0.28) + 1.15 * Math.tanh((D.angle || 0) / 1.15), rad = new THREE.Vector3(-1, 0, 0).multiplyScalar(Math.cos(th)).addScaledVector(up, Math.sin(th)); // posição no aro (x para a direita do motorista = −X)
        z.set(1, 0, 0).multiplyScalar(Math.sin(th)).addScaledVector(up, Math.cos(th)).multiplyScalar(s > 0 ? -1 : 1).normalize(); y.copy(nrm).multiplyScalar(-1).addScaledVector(rad, 0.35).normalize(); wrist.copy(D.wheel).addScaledVector(rad, D.r + 0.024).addScaledVector(y, 0.066);
      }
      if (L === 'R' && this.shiftHand > 0.02 && D.shifter) { const k = this.shiftHand; wrist.lerp(new THREE.Vector3(D.shifter.x, D.shifter.y + 0.075, D.shifter.z - 0.03), k); wrist.y += Math.sin(k * Math.PI) * 0.05; y.lerp(new THREE.Vector3(0, 0.95, -0.3), k).normalize(); z.lerp(new THREE.Vector3(0.2, 0.2, 1), k).normalize(); curl = lerp(curl, 0.95, k); }
      const tgt = W(wrist), pole = dir(new THREE.Vector3(s * 0.55, -0.8, -0.35)); solve(b['sh' + L], b['el' + L], UA, FA, tgt, pole, 1);
      // orientação da mão: Y para o punho, Z no sentido do polegar
      const yw = dir(y), zw = dir(z), xw = new THREE.Vector3().crossVectors(yw, zw).normalize(); setWorldBasis(b['ha' + L], yw.clone().negate(), xw); this._curl(L, curl);
      // pernas
      const ped = D.pedals, moto = !!D.grip, off = moto ? s * ped.x : L === 'L' ? 0.13 : lerp(-0.085, 0.0, this.pedal.r), press = moto ? 0 : L === 'L' ? this.pedal.l * 0.06 : (D.thr * (1 - this.pedal.r) + D.brk * this.pedal.r) * 0.055;
      const ank = moto ? new THREE.Vector3(off, ped.y + 0.06, ped.z - 0.05) : new THREE.Vector3(ped.x + off, ped.y + 0.075 + (L === 'L' && !D.clutch ? -0.02 : 0), ped.z - 0.09 + press), kp = dir(new THREE.Vector3(s * (moto ? 0.45 : 0.22), 0.75, 0.62)); solve(b['lg' + L], b['kn' + L], TH, SH, W(ank), kp, -1);
      const fd = dir(moto ? new THREE.Vector3(0, -1, 0.12).normalize() : new THREE.Vector3(0, -0.74, 0.67 - 0).normalize()), fx = dir(new THREE.Vector3(1, 0, 0)); if (moto) setWorldBasis(b['ft' + L], fd, fx); else setWorldBasis(b['ft' + L], dir(new THREE.Vector3(0, -0.62, 0.78)), fx);
    }
  }
}
