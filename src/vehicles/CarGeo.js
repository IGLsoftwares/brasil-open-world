/**
 * CarGeo — construtor de malhas dos carros. Cada vértice leva cor + "tipo" de material
 * (pintura, vidro, farol, roda, couro…), então o carro inteiro usa UM material
 * (CarMaterial) e poucos draw calls.
 */
import * as THREE from 'three';

export const K = { trim: 0, paint: 1, paint2: 2, glass: 3, head: 4, brake: 5, signal: 6, reverse: 7, chrome: 8, accent: 9, interior: 10, mirror: 11, dash: 12, carbon: 13, plate: 14, caliper: 15, rim: 16, tire: 17, disc: 18, gloss: 19 };
const LOOK = {
  [K.trim]: [0.025, 0.025, 0.028, 0.62, 0], [K.paint]: [1, 1, 1, 0.3, 0.5], [K.paint2]: [1, 1, 1, 0.3, 0.5], [K.glass]: [1, 1, 1, 0.05, 0], [K.head]: [0.9, 0.94, 1, 0.08, 0], [K.brake]: [0.42, 0.012, 0.016, 0.15, 0], [K.signal]: [0.62, 0.26, 0.02, 0.18, 0], [K.reverse]: [0.8, 0.8, 0.82, 0.15, 0],
  [K.chrome]: [0.72, 0.73, 0.75, 0.16, 1], [K.accent]: [1, 1, 1, 0.55, 0], [K.interior]: [0.05, 0.05, 0.055, 0.7, 0], [K.mirror]: [0.9, 0.92, 0.95, 0.03, 1], [K.dash]: [0.015, 0.015, 0.02, 0.3, 0], [K.carbon]: [0.05, 0.05, 0.055, 0.3, 0.2], [K.plate]: [0.9, 0.9, 0.9, 0.5, 0], [K.caliper]: [1, 1, 1, 0.35, 0.3], [K.rim]: [1, 1, 1, 0.2, 0.95], [K.tire]: [0.018, 0.018, 0.019, 0.88, 0], [K.disc]: [0.42, 0.42, 0.44, 0.34, 1], [K.gloss]: [0.008, 0.008, 0.01, 0.06, 0.1],
};

export class CarGeo {
  constructor() { this.p = []; this.n = []; this.c = []; this.r = []; this.i = []; }
  get tris() { return this.i.length / 3; }

  _v(x, y, z, nx, ny, nz, kind, col) {
    const L = LOOK[kind]; this.p.push(x, y, z); this.n.push(nx, ny, nz);
    this.c.push(col ? col[0] : L[0], col ? col[1] : L[1], col ? col[2] : L[2], kind); this.r.push(col && col.length > 3 ? col[3] : L[3], col && col.length > 4 ? col[4] : L[4]);
    return this.p.length / 3 - 1;
  }

  /**
   * Superfície paramétrica: fn(i, j) devolve [x,y,z] em uma malha (nu+1)×(nv+1).
   * ref: ponto interno para orientar as normais para fora; mirror: duplica espelhado em X;
   * mask(i,j): omite o quadrado; smooth: normais suaves dentro da superfície.
   */
  grid(nu, nv, fn, kind, { ref = [0, 0.6, 0], mirror = false, mask = null, col = null, flip = null, inward = false, nrm = null } = {}) {
    const P = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) P.push(fn(i, j));
    const at = (i, j) => i * (nv + 1) + j, N = P.map(() => [0, 0, 0]), T = [];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { if (mask && mask(i, j)) continue; T.push([at(i, j), at(i + 1, j), at(i + 1, j + 1)], [at(i, j), at(i + 1, j + 1), at(i, j + 1)]); }
    let out = 0;
    for (const [a, b, c] of T) {
      const A = P[a], B = P[b], C = P[c], ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [a, b, c]) { N[k][0] += nx; N[k][1] += ny; N[k][2] += nz; }
      out += nx * ((A[0] + B[0] + C[0]) / 3 - ref[0]) + ny * ((A[1] + B[1] + C[1]) / 3 - ref[1]) + nz * ((A[2] + B[2] + C[2]) / 3 - ref[2]);
    }
    let f = flip !== null ? flip : out < 0; if (inward) f = !f;
    if (nrm) for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = nrm(i, j); if (q) { const k = f ? -1 : 1; N[at(i, j)] = [q[0] * k, q[1] * k, q[2] * k]; } } // normal analítica (apontando para fora)
    for (const m of mirror ? [1, -1] : [1]) {
      const base = [], s = f ? -1 : 1;
      for (let k = 0; k < P.length; k++) { const l = Math.hypot(...N[k]) || 1; base.push(this._v(P[k][0] * m, P[k][1], P[k][2], (N[k][0] / l) * s * m, (N[k][1] / l) * s, (N[k][2] / l) * s, kind, col)); }
      const rev = (m < 0) !== f;
      for (const [a, b, c] of T) rev ? this.i.push(base[a], base[c], base[b]) : this.i.push(base[a], base[b], base[c]);
    }
    return this;
  }

  /** Caixa com cantos arredondados (superelipsoide de baixa contagem). rot: [rx, ry, rz]. */
  rbox(cx, cy, cz, w, h, d, r, kind, { mirror = false, rot = null, col = null, seg = 2 } = {}) {
    const E = rot ? new THREE.Euler(...rot) : null, q = E ? new THREE.Quaternion().setFromEuler(E) : null, v = new THREE.Vector3(), nn = new THREE.Vector3();
    r = Math.min(r, w / 2, h / 2, d / 2); const S = seg * 2 + 1, hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
    const faces = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]];
    const co = (k) => { const h2 = seg; if (k <= h2) return [-1, -1 + k / h2]; return [1, (k - h2 - 1) / h2]; }; // [lado, posição no canto -1..0 / 0..1]
    for (const m of mirror ? [1, -1] : [1]) for (const [ax, ay, az, sg] of faces) {
      const b = [];
      for (let i = 0; i <= S; i++) for (let j = 0; j <= S; j++) {
        const [su, tu] = co(i), [sv, tv] = co(j); const dir = [0, 0, 0]; dir[ax] = Math.tan(tu * Math.PI / 4); dir[ay] = Math.tan(tv * Math.PI / 4); dir[az] = sg; const l = Math.hypot(...dir);
        const core = [0, 0, 0]; core[ax] = su * [hx, hy, hz][ax]; core[ay] = sv * [hx, hy, hz][ay]; core[az] = sg * [hx, hy, hz][az];
        v.set(core[0] + (dir[0] / l) * r, core[1] + (dir[1] / l) * r, core[2] + (dir[2] / l) * r); nn.set(dir[0] / l, dir[1] / l, dir[2] / l); if (q) { v.applyQuaternion(q); nn.applyQuaternion(q); }
        b.push(this._v((v.x + cx) * m, v.y + cy, v.z + cz, nn.x * m, nn.y, nn.z, kind, col));
      }
      const cc = (sg > 0) === (m > 0);
      for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) { const a = b[i * (S + 1) + j], c = b[(i + 1) * (S + 1) + j], d2 = b[(i + 1) * (S + 1) + j + 1], e = b[i * (S + 1) + j + 1]; cc ? this.i.push(a, c, d2, a, d2, e) : this.i.push(a, d2, c, a, e, d2); }
    }
    return this;
  }

  /** Superfície de revolução em torno do eixo X local (rodas, faróis redondos…) ou outro eixo. profile: [[eixo, raio], …] */
  lathe(cx, cy, cz, profile, seg, kind, { axis = 'x', mirror = false, col = null, kinds = null, rot = null } = {}) {
    const q = rot ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)) : null, v = new THREE.Vector3(), w = new THREE.Vector3();
    const map = axis === 'x' ? (a, r, s, c) => [a, r * c, r * s] : axis === 'z' ? (a, r, s, c) => [r * s, r * c, a] : (a, r, s, c) => [r * s, a, r * c];
    for (const m of mirror ? [1, -1] : [1]) for (let k = 0; k < profile.length - 1; k++) {
      const [a0, r0] = profile[k], [a1, r1] = profile[k + 1], l = Math.hypot(a1 - a0, r1 - r0) || 1, na = -(r1 - r0) / l, nr = (a1 - a0) / l, kd = kinds ? kinds[k] : kind, b = [];
      for (let s = 0; s <= seg; s++) { const t = (s / seg) * Math.PI * 2, si = Math.sin(t), co = Math.cos(t); for (const [a, r] of [[a0, r0], [a1, r1]]) { v.set(...map(a, r, si, co)); w.set(...map(na, nr, si, co)); if (q) { v.applyQuaternion(q); w.applyQuaternion(q); } b.push(this._v((v.x + cx) * m, v.y + cy, v.z + cz, w.x * m, w.y, w.z, kd, col)); } }
      const base = this.p; const A = b[0] * 3, B = b[1] * 3, C = b[2] * 3; // orienta pela normal calculada
      let f = false; for (const [ia, ib, ic] of [[b[0], b[1], b[2]], [b[1], b[3], b[2]]]) { const p0 = ia * 3, p1 = ib * 3, p2 = ic * 3, ux = base[p1] - base[p0], uy = base[p1 + 1] - base[p0 + 1], uz = base[p1 + 2] - base[p0 + 2], vx = base[p2] - base[p0], vy = base[p2 + 1] - base[p0 + 1], vz = base[p2 + 2] - base[p0 + 2]; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (Math.hypot(nx, ny, nz) > 1e-9) { f = nx * this.n[p0] + ny * this.n[p0 + 1] + nz * this.n[p0 + 2] < 0; break; } }
      void A; void B; void C;
      for (let s = 0; s < seg; s++) { const a = b[s * 2], c = b[s * 2 + 1], d = b[s * 2 + 2], e = b[s * 2 + 3]; f ? this.i.push(a, d, c, c, d, e) : this.i.push(a, c, d, c, e, d); }
    }
    return this;
  }

  /** Tubo ao longo de pontos. */
  tube(pts, r, seg, kind, { mirror = false, col = null } = {}) {
    const V = pts.map((p) => new THREE.Vector3(...p)), up = new THREE.Vector3(0.13, 0.98, 0.11), n = V.length;
    const dirs = V.map((_, i) => V[Math.min(n - 1, i + 1)].clone().sub(V[Math.max(0, i - 1)]).normalize());
    this.grid(n - 1, seg, (i, j) => { const d = dirs[i], a = new THREE.Vector3().crossVectors(d, up).normalize(), b = new THREE.Vector3().crossVectors(d, a), t = (j / seg) * Math.PI * 2; const q = V[i].clone().addScaledVector(a, Math.cos(t) * r).addScaledVector(b, Math.sin(t) * r); return [q.x, q.y, q.z]; }, kind, { mirror, col, ref: [V[0].x, V[0].y, V[0].z], flip: true });
    return this;
  }

  add(o, m = null) {
    const b = this.p.length / 3, v = new THREE.Vector3(), nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null, neg = m ? m.determinant() < 0 : false;
    for (let k = 0; k < o.p.length; k += 3) { v.set(o.p[k], o.p[k + 1], o.p[k + 2]); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.set(o.n[k], o.n[k + 1], o.n[k + 2]); if (m) v.applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); }
    for (const x of o.c) this.c.push(x); for (const x of o.r) this.r.push(x);
    for (let k = 0; k < o.i.length; k += 3) neg ? this.i.push(o.i[k] + b, o.i[k + 2] + b, o.i[k + 1] + b) : this.i.push(o.i[k] + b, o.i[k + 1] + b, o.i[k + 2] + b);
    return this;
  }

  /** Suaviza as normais entre superfícies vizinhas da pintura (até `deg` graus de vinco). */
  weld(deg = 48, kinds = [K.paint, K.paint2]) {
    const map = new Map(), cos = Math.cos((deg * Math.PI) / 180), set = new Set(kinds);
    for (let i = 0; i < this.p.length / 3; i++) { if (!set.has(this.c[i * 4 + 3])) continue; const k = `${Math.round(this.p[i * 3] * 400)},${Math.round(this.p[i * 3 + 1] * 400)},${Math.round(this.p[i * 3 + 2] * 400)}`; (map.get(k) || map.set(k, []).get(k)).push(i); }
    const N = this.n, out = [];
    for (const l of map.values()) { if (l.length < 2) continue; for (const a of l) { let x = 0, y = 0, z = 0; for (const b of l) if (N[a * 3] * N[b * 3] + N[a * 3 + 1] * N[b * 3 + 1] + N[a * 3 + 2] * N[b * 3 + 2] > cos) { x += N[b * 3]; y += N[b * 3 + 1]; z += N[b * 3 + 2]; } const q = Math.hypot(x, y, z) || 1; out.push([a, x / q, y / q, z / q]); } }
    for (const [a, x, y, z] of out) { N[a * 3] = x; N[a * 3 + 1] = y; N[a * 3 + 2] = z; }
    return this;
  }

  geometry() {
    const g = new THREE.BufferGeometry(), nv = this.p.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    const n = new Int8Array(nv * 4), c = new Uint8Array(nv * 4), r = new Uint8Array(nv * 4);
    for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) { n[i * 4 + k] = Math.round(this.n[i * 3 + k] * 127); c[i * 4 + k] = Math.round(Math.pow(Math.min(1, Math.max(0, this.c[i * 4 + k])), 1 / 2.2) * 255); } c[i * 4 + 3] = this.c[i * 4 + 3]; r[i * 4] = Math.round(this.r[i * 2] * 255); r[i * 4 + 1] = Math.round(this.r[i * 2 + 1] * 255); }
    g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(c, 4)); g.setAttribute('aP', new THREE.BufferAttribute(r, 4, true));
    g.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
