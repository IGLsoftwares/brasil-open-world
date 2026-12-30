/**
 * EngineBench — bancada 3D onde o motor é montado do zero, peça por peça.
 * Cada etapa de ENGINE_STEPS vira um grupo de malhas; a próxima peça aparece como silhueta,
 * a peça encaixada desce até o lugar e os parafusos são apertados um a um (torque na faixa verde).
 */
import * as THREE from 'three';
import { BLOCKS, ENGINE_STEPS, stepCount } from '../vehicles/Tuning.js';

const M = {
  iron: { color: 0x6f757a, metalness: 0.75, roughness: 0.52 }, alu: { color: 0xb9bfc4, metalness: 0.85, roughness: 0.36 }, steel: { color: 0xd4d8db, metalness: 1, roughness: 0.2 },
  dark: { color: 0x1f2326, metalness: 0.3, roughness: 0.6 }, red: { color: 0xa81c17, metalness: 0.35, roughness: 0.38 }, hot: { color: 0x8a6b52, metalness: 0.9, roughness: 0.42 }, copper: { color: 0xc47a45, metalness: 0.9, roughness: 0.35 }, blue: { color: 0x1f5fa8, metalness: 0.3, roughness: 0.5 }, gold: { color: 0xd2a13a, metalness: 0.9, roughness: 0.3 },
};
const mats = {}; const mat = (k) => mats[k] || (mats[k] = new THREE.MeshStandardMaterial(M[k]));
const ghostMat = new THREE.MeshBasicMaterial({ color: 0xffc51f, transparent: true, opacity: 0.2, depthWrite: false }), hotBolt = new THREE.MeshStandardMaterial({ color: 0xffc51f, emissive: 0xffa000, emissiveIntensity: 0.8, metalness: 0.5, roughness: 0.4 });

export class EngineBench {
  constructor(project) {
    this.p = project; this.root = new THREE.Group(); this.parts = {}; this.bolts = {}; this.t = 0; this.angle = 0; this.rev = 0; this._build(); this.sync(true);
  }
  _mesh(g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(geo, mat(m)); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; o.userData.m = o.material; g.add(o); return o; }
  _build() {
    const B = BLOCKS[this.p.block], R = this.root, box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r, h, n = 20, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n), P = Math.PI;
    // bancos de cilindros: em linha 1, V 2 (±45°), W 4 (±25° e ±67°), boxer 2 (±90°)
    const banks = B.layout === 'I' ? [0] : B.layout === 'V' ? [P / 4, -P / 4] : B.layout === 'W' ? [0.43, -0.43, 1.17, -1.17] : [P / 2, -P / 2], per = B.cyl / banks.length, pitch = 0.105, len = per * pitch + 0.05, bore = 0.041, deck = 0.21; this.len = len; const Y = 1.02;
    const zc = (k) => (k - (per - 1) / 2) * pitch, grp = (id) => { const g = new THREE.Group(); g.position.y = Y; R.add(g); this.parts[id] = g; this.bolts[id] = []; return g; };
    const bank = (g, a) => { const b = new THREE.Group(); b.rotation.z = a; g.add(b); return b; };
    const bolt = (id, parent, x, y, z, rx = 0, rz = 0, s = 1) => { const b = new THREE.Mesh(cyl(0.0085 * s, 0.013, 6), mat('steel')); b.position.set(x, y, z); b.rotation.set(rx, 0, rz); b.userData = { base: b.position.clone(), dir: new THREE.Vector3(0, 1, 0).applyEuler(b.rotation) }; b.castShadow = true; parent.add(b); this.bolts[id].push(b); };
    // cavalete
    const st = new THREE.Group(); R.add(st); this._mesh(st, box(0.08, 0.95, 0.08), 'red', 0, 0.55, -len / 2 - 0.32); this._mesh(st, box(0.9, 0.07, 0.08), 'red', 0, 0.09, -len / 2 - 0.32); this._mesh(st, box(0.08, 0.07, 0.95), 'red', 0, 0.09, -len / 2 + 0.12); this._mesh(st, cyl(0.05, 0.22), 'steel', 0, Y, -len / 2 - 0.2, P / 2); this._mesh(st, box(0.3, 0.3, 0.025), 'dark', 0, Y, -len / 2 - 0.085);
    for (const [x, z] of [[-0.42, -len / 2 - 0.32], [0.42, -len / 2 - 0.32], [0, len / 2 + 0.26]]) this._mesh(st, cyl(0.045, 0.04, 14), 'dark', x, 0.045, z, 0, 0, P / 2);
    // 1 bloco
    { const g = grp('block'); const c = this._mesh(g, cyl(0.105, len, 24), 'iron', 0, 0, 0, P / 2); c.scale.y = 1; for (const a of banks) { const b = bank(g, a); for (const s of [1, -1]) this._mesh(b, box(0.016, deck - 0.05, len), 'iron', s * 0.064, 0.05 + (deck - 0.05) / 2, 0); for (const z of [-len / 2 + 0.008, len / 2 - 0.008]) this._mesh(b, box(0.144, deck - 0.05, 0.016), 'iron', 0, 0.05 + (deck - 0.05) / 2, z);
        for (let k = 0; k < per; k++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(bore + 0.004, bore + 0.004, deck - 0.055, 26, 1, true), mat('steel')); t.position.set(0, 0.05 + (deck - 0.05) / 2, zc(k)); t.userData.m = t.material; g.userData; b.add(t); const ring = this._mesh(b, new THREE.RingGeometry(bore + 0.003, 0.058, 26), 'iron', 0, deck, zc(k), -P / 2); ring.castShadow = false; }
        for (let k = 0; k <= per; k++) this._mesh(b, box(0.112, 0.004, 0.012), 'iron', 0, deck - 0.002, zc(k) - pitch / 2); for (let k = 0; k < 4; k++) this._mesh(b, box(0.01, 0.1, 0.012), 'iron', 0.076, 0.13, zc(0) + (k / 3) * (per - 1) * pitch); } }
    // 2 virabrequim (gira)
    { const g = grp('crank'); this.crank = new THREE.Group(); g.add(this.crank); this._mesh(this.crank, cyl(0.022, len + 0.1), 'steel', 0, 0, 0.02, P / 2); for (let k = 0; k < per; k++) { const a = (k / per) * P * 2; this._mesh(this.crank, box(0.034, 0.12, 0.018), 'steel', 0, 0, zc(k) - 0.026, 0, 0, a); this._mesh(this.crank, box(0.034, 0.12, 0.018), 'steel', 0, 0, zc(k) + 0.026, 0, 0, a); this._mesh(this.crank, cyl(0.017, 0.05), 'steel', -Math.sin(a) * 0.043, Math.cos(a) * 0.043, zc(k), P / 2); }
      for (let k = 0; k < 5; k++) { const z = -len / 2 + 0.03 + (k / 4) * (len - 0.06); this._mesh(g, box(0.12, 0.03, 0.022), 'dark', 0, -0.112, z); bolt('crank', g, 0, -0.134, z, P); } }
    // 3 pistões e 4 bielas (movem com o virabrequim)
    { const g = grp('pistons'), h = grp('rods'); this.pist = []; let n = 0; banks.forEach((a, bi) => { const b = bank(g, a), c = bank(h, a); for (let k = 0; k < per; k++) { const p = new THREE.Group(); b.add(p); this._mesh(p, cyl(bore, 0.042, 28), 'alu', 0, 0, 0); this._mesh(p, new THREE.TorusGeometry(bore, 0.0014, 6, 28), 'dark', 0, 0.012, 0, P / 2); this._mesh(p, new THREE.TorusGeometry(bore, 0.0014, 6, 28), 'dark', 0, 0.005, 0, P / 2);
          const r = new THREE.Group(); c.add(r); this._mesh(r, box(0.018, 0.1, 0.012), 'steel', 0, 0.05, 0); this._mesh(r, new THREE.TorusGeometry(0.024, 0.008, 8, 20), 'steel', 0, 0, 0); this._mesh(r, new THREE.TorusGeometry(0.013, 0.005, 8, 16), 'steel', 0, 0.105, 0); for (const s of [1, -1]) bolt('rods', r, s * 0.027, -0.012, 0, P, 0, 0.55); this.pist.push({ p, r, z: zc(k), a, ph: (k / per) * P * 2, bi, n: n++ }); } }); }
    { const g = grp('oil'); this._mesh(g, box(0.2, 0.085, len - 0.01), 'dark', 0, -0.15, 0); this._mesh(g, box(0.17, 0.05, len * 0.45), 'dark', 0, -0.21, -len * 0.2); this._mesh(g, box(0.23, 0.01, len), 'alu', 0, -0.108, 0); for (let k = 0; k < 6; k++) bolt('oil', g, k % 2 ? 0.105 : -0.105, -0.118, -len / 2 + 0.03 + Math.floor(k / 2) * (len / 2 - 0.03), P); }
    const G = grp('gasket'), H = grp('head'), V = grp('valves'), C = grp('cam'), T = grp('timing'), I = grp('intake'), J = grp('inject'), S = grp('plugs'), E = grp('exman');
    banks.forEach((a, bi) => {
      const out = B.layout === 'I' ? 1 : a > 0 ? -1 : 1, g = bank(G, a); this._mesh(g, box(0.146, 0.004, len), 'copper', 0, deck + 0.002, 0); const h = bank(H, a); this._mesh(h, box(0.15, 0.062, len), 'alu', 0, deck + 0.036, 0); for (let k = 0; k < per; k++) for (const s of [1, -1]) this._mesh(h, cyl(0.016, 0.02, 14), 'dark', s * 0.074, deck + 0.03, zc(k), 0, 0, P / 2);
      const hb = Math.ceil(8 / banks.length); for (let k = 0; k < hb; k++) bolt('head', h, k % 2 ? 0.058 : -0.058, deck + 0.072, -len / 2 + 0.03 + (Math.floor(k / 2) / Math.max(1, Math.ceil(hb / 2) - 1)) * (len - 0.06));
      const v = bank(V, a); for (let k = 0; k < per; k++) for (const [x, z] of [[-0.03, -0.018], [-0.03, 0.018], [0.03, -0.018], [0.03, 0.018]]) { this._mesh(v, cyl(0.0035, 0.06, 8), 'steel', x, deck + 0.09, zc(k) + z); this._mesh(v, cyl(0.009, 0.026, 10), 'gold', x, deck + 0.083, zc(k) + z); }
      const c = bank(C, a); for (const x of [-0.03, 0.03]) { this._mesh(c, cyl(0.009, len + 0.03), 'steel', x, deck + 0.128, 0.015, P / 2); for (let k = 0; k < per; k++) for (const s of [1, -1]) this._mesh(c, cyl(0.017, 0.011, 14), 'steel', x, deck + 0.131, zc(k) + s * 0.018, P / 2); this._mesh(c, cyl(0.034, 0.014, 24), 'dark', x, deck + 0.128, len / 2 + 0.036, P / 2); } this._mesh(c, box(0.142, 0.05, len), 'red', 0, deck + 0.165, 0).userData.cover = true; const cb = Math.ceil(4 / banks.length); for (let k = 0; k < cb; k++) bolt('cam', c, 0, deck + 0.194, -len / 2 + 0.04 + (k / Math.max(1, cb - 1)) * (len - 0.08));
      const e = bank(E, a), inner = B.layout === 'W' && Math.abs(a) < 0.6; /* no W, só as bancadas de fora mostram os canos */ if (!inner) for (let k = 0; k < per; k++) { const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(out * 0.08, deck + 0.03, zc(k)), new THREE.Vector3(out * 0.14, deck + 0.02, zc(k)), new THREE.Vector3(out * 0.17, deck - 0.05, zc(k) * 0.6), new THREE.Vector3(out * 0.172, deck - 0.13, zc(k) * 0.16)]); this._mesh(e, new THREE.TubeGeometry(cv, 16, 0.0135, 10), 'hot'); } if (!inner) this._mesh(e, cyl(0.026, 0.09, 16), 'hot', out * 0.172, deck - 0.17, 0); this._mesh(e, box(0.008, 0.035, len - 0.02), 'hot', out * 0.08, deck + 0.03, 0); const eb = Math.ceil(6 / banks.length); for (let k = 0; k < eb; k++) bolt('exman', e, out * 0.088, deck + 0.03 + (k % 2 ? 0.022 : -0.022), -len / 2 + 0.03 + (k / Math.max(1, eb - 1)) * (len - 0.06), 0, -out * P / 2, 0.8);
      const s = bank(S, a); for (let k = 0; k < per; k++) { this._mesh(s, box(0.026, 0.045, 0.026), 'dark', 0, deck + 0.205, zc(k)); this._mesh(s, cyl(0.007, 0.05, 8), 'dark', 0.0, deck + 0.17, zc(k)); bolt('plugs', s, 0.02, deck + 0.2, zc(k), 0, 0, 0.6); }
      void bi;
    });
    { // admissão: em V fica no vale; em linha/boxer, do lado/por cima
      const vee = B.layout !== 'I', yy = B.layout === 'V' ? 0.3 : B.layout === 'W' ? 0.42 : B.layout === 'B' ? 0.2 : deck + 0.06, xx = vee ? 0 : -0.24; this._mesh(I, cyl(0.045, len * 0.95, 20), 'alu', xx, yy + (vee ? 0.07 : 0.05), 0, P / 2); this._mesh(I, cyl(0.036, 0.07, 20), 'dark', xx, yy + (vee ? 0.07 : 0.05), len * 0.5 + 0.03, P / 2);
      for (let k = 0; k < per; k++) for (const a of banks) { const e = new THREE.Vector3(vee ? 0.075 * Math.sign(a) * -1 : -0.08, deck + 0.03, 0); const w = B.layout === 'I' ? e : new THREE.Vector3(Math.sign(a) * 0.08, deck + 0.03, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), a); const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(w.x, w.y, zc(k)), new THREE.Vector3(lerp(w.x, xx, 0.6), Math.max(w.y, yy) + 0.02, zc(k)), new THREE.Vector3(xx, yy + 0.06, zc(k))]); this._mesh(I, new THREE.TubeGeometry(cv, 12, 0.0165, 10), 'alu'); }
      for (let k = 0; k < 6; k++) bolt('intake', I, xx + (k % 2 ? 0.05 : -0.05), yy + 0.03, -len / 2 + 0.05 + Math.floor(k / 2) * (len / 2 - 0.05), 0, 0, 0.8); const jx = xx + (vee ? 0 : 0.09), jy = yy + 0.135; this._mesh(J, cyl(0.008, len, 10), 'blue', jx, jy, 0, P / 2); for (let k = 0; k < per; k++) this._mesh(J, cyl(0.006, 0.04, 8), 'gold', jx, jy - 0.022, zc(k)); for (const s of [1, -1]) bolt('inject', J, jx, jy + 0.012, s * (len / 2 - 0.02), 0, 0, 0.7);
      this.inlet = new THREE.Vector3(xx, yy + (vee ? 0.07 : 0.05), len * 0.5 + 0.07);
    }
    { const z = len / 2 + 0.036; this._mesh(T, cyl(0.045, 0.02, 26), 'dark', 0, 0, z, P / 2); this._mesh(T, cyl(0.024, 0.026, 18), 'steel', 0.09, 0.09, z, P / 2); for (const a of banks) { const d = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0), L = deck + 0.128; for (const s of [1, -1]) { const q = new THREE.Vector3(d.y, -d.x, 0).multiplyScalar(s * 0.05), m = d.clone().multiplyScalar(L / 2).add(q.multiplyScalar(0.9)); this._mesh(T, box(0.006, L, 0.017), 'dark', m.x, m.y, z, 0, 0, a + s * -0.03); } } for (let k = 0; k < 3; k++) bolt('timing', T, [0, 0.09, -0.05][k], [0, 0.09, 0.06][k], z + 0.018, P / 2); }
    { const g = grp('water'), z = len / 2 + 0.05; this._mesh(g, cyl(0.042, 0.04, 20), 'alu', -0.1, 0.05, z, P / 2); this._mesh(g, cyl(0.018, 0.1, 14), 'alu', -0.15, 0.09, z, 0, 0, 0.7); for (let k = 0; k < 4; k++) { const a = (k / 4) * P * 2 + 0.7; bolt('water', g, -0.1 + Math.cos(a) * 0.034, 0.05 + Math.sin(a) * 0.034, z + 0.024, P / 2, 0, 0.7); } }
    { const g = grp('charger'), one = (x, y, z, s) => { const h = new THREE.Group(); h.position.set(x, y, z); h.scale.setScalar(s); g.add(h); this._mesh(h, new THREE.TorusGeometry(0.05, 0.026, 12, 28), 'hot', 0, 0, -0.045); this._mesh(h, new THREE.TorusGeometry(0.052, 0.026, 12, 28), 'alu', 0, 0, 0.045); this._mesh(h, cyl(0.03, 0.09), 'iron', 0, 0, 0, P / 2); this._mesh(h, cyl(0.033, 0.05, 20), 'alu', 0, 0, 0.085, P / 2); this._mesh(h, cyl(0.022, 0.012, 9), 'gold', 0, 0, 0.112, P / 2); return h; };
      const side = B.layout === 'I' ? 1 : -1, ex = B.layout === 'I' ? 0.21 : 0.3, ey = B.layout === 'W' ? -0.17 : 0.03; if (this.p.charger === 'super') { const y = this.inlet.y + 0.1; this._mesh(g, box(0.16, 0.11, len * 0.8), 'alu', this.inlet.x, y, 0); for (let k = 0; k < 6; k++) this._mesh(g, box(0.165, 0.006, len * 0.78), 'iron', this.inlet.x, y - 0.045 + k * 0.018, 0); this._mesh(g, cyl(0.035, 0.03, 22), 'dark', this.inlet.x, y, len * 0.4 + 0.05, P / 2); } else if (this.p.charger === 'quad') for (const [k, z] of [[0, 0.09], [1, 0.09], [0, -0.13], [1, -0.13]]) one(B.layout === 'I' ? ex : (k ? -1 : 1) * side * ex, B.layout === 'I' ? ey + k * 0.17 : ey, z, 0.8); else { one(side * ex, ey, 0.02, 1.05); if (this.p.charger === 'biturbo') one(B.layout === 'I' ? ex : -side * ex, B.layout === 'I' ? 0.2 : ey, B.layout === 'I' ? -0.12 : 0.02, 0.9); } const bx = this.p.charger === 'super' ? this.inlet.x : side * ex, by = this.p.charger === 'super' ? this.inlet.y + 0.165 : ey; for (let k = 0; k < 4; k++) { const a = (k / 4) * P * 2 + 0.78; this.p.charger === 'super' ? bolt('charger', g, bx + (k % 2 ? 0.06 : -0.06), by, k < 2 ? -0.08 : 0.08) : bolt('charger', g, bx + Math.cos(a) * 0.04, by + Math.sin(a) * 0.04, 0.0, P / 2, 0, 0.8); } }
    { const g = grp('cooler'), z = len / 2 + 0.24; this._mesh(g, box(0.52, 0.15, 0.05), 'alu', 0, -0.02, z); for (let k = 0; k < 9; k++) this._mesh(g, box(0.47, 0.004, 0.054), 'iron', 0, -0.08 + k * 0.016, z); for (const s of [1, -1]) { this._mesh(g, box(0.045, 0.16, 0.06), 'alu', s * 0.275, -0.02, z); const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.28, 0.06, z), new THREE.Vector3(s * 0.26, 0.17, z - 0.03), s > 0 ? new THREE.Vector3(0.22, 0.1, 0.14) : this.inlet.clone()]); this._mesh(g, new THREE.TubeGeometry(cv, 18, 0.021, 12), 'blue'); } for (let k = 0; k < 4; k++) bolt('cooler', g, k % 2 ? 0.24 : -0.24, k < 2 ? 0.065 : -0.1, z + 0.03, P / 2, 0, 0.9); }
    { const g = grp('fly'), z = -len / 2 - 0.045; this.fly = new THREE.Group(); this.fly.position.z = z; g.add(this.fly); this._mesh(this.fly, cyl(0.135, 0.022, 48), 'steel', 0, 0, 0, P / 2); this._mesh(this.fly, new THREE.TorusGeometry(0.136, 0.006, 6, 60), 'iron', 0, 0, 0); for (let k = 0; k < 6; k++) { const a = (k / 6) * P * 2; bolt('fly', this.fly, Math.cos(a) * 0.045, Math.sin(a) * 0.045, -0.016, -P / 2); } }
    { const g = grp('ecu'); this._mesh(g, box(0.16, 0.035, 0.12), 'dark', -0.3, -0.05, -len * 0.2); this._mesh(g, box(0.1, 0.002, 0.07), 'blue', -0.3, -0.031, -len * 0.2); for (let k = 0; k < 3; k++) { const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.24, -0.04, -len * 0.2 + k * 0.02), new THREE.Vector3(-0.17, 0.1 + k * 0.03, 0), new THREE.Vector3(-0.08, deck + 0.02, zc(Math.min(k, per - 1)))]); this._mesh(g, new THREE.TubeGeometry(cv, 14, 0.005, 6), 'dark'); } for (const s of [1, -1]) bolt('ecu', g, -0.3 + s * 0.07, -0.03, -len * 0.2, 0, 0, 0.7); }
    this._pose(0);
  }
  /** Posição de pistões, bielas e virabrequim para um ângulo. */
  _pose(ang) {
    this.crank.rotation.z = ang; if (this.fly) this.fly.rotation.z = ang; const r = 0.043, L = 0.105;
    for (const q of this.pist) { const th = ang + q.ph - q.a, x = -Math.sin(th) * r, y = Math.cos(th) * r, py = y + Math.sqrt(L * L - x * x); q.r.position.set(x, y, q.z); q.r.rotation.z = Math.atan2(x, py - y); q.p.position.set(0, py, q.z); }
  }
  /** Atualiza a visibilidade conforme o projeto (peças montadas, em encaixe e a próxima). */
  sync(first = false) {
    const p = this.p, next = ENGINE_STEPS.find((s) => !p.installed[s.id] && !p.skipped?.[s.id]); this.next = next?.id || null;
    for (const s of ENGINE_STEPS) {
      const g = this.parts[s.id], on = !!p.installed[s.id] || p.fitting === s.id, ghost = !on && this.next === s.id; g.visible = on || ghost;
      g.traverse((o) => { if (o.isMesh && o.userData.m) { o.material = ghost ? ghostMat : o.userData.m; o.castShadow = !ghost; if (o.userData.cover) o.visible = s.id !== 'cam' || p.installed.plugs || this.next === 'plugs' || p.installed.cam; } });
      if (on && !g.userData.on && !first) { g.userData.drop = 1; } g.userData.on = on;
      const n = p.bolts?.[s.id] || 0, total = this.bolts[s.id].length, done = !!p.installed[s.id], need = Math.max(1, s.bolts * stepCount(s, p.block)); this.bolts[s.id].forEach((b, i) => { const ok = done || i < Math.floor((n / need) * total + 1e-6), cur = !done && on && i === Math.floor((n / need) * total + 1e-6); b.visible = on; b.userData.out = ok ? 0 : cur ? 0.35 : 1; b.material = cur ? hotBolt : mat('steel'); if (first) this._bolt(b, b.userData.out); });
    }
  }
  _bolt(b, k) { b.userData.k = k; b.position.copy(b.userData.base).addScaledVector(b.userData.dir, k * 0.05); }
  /** Ponto que a câmera deve enquadrar para a peça atual. */
  focus() {
    const id = this.p.fitting || this.next || 'block', bx = new THREE.Box3().setFromObject(this.parts[id]), c = bx.getCenter(new THREE.Vector3()), s = bx.getSize(new THREE.Vector3()).length(); const V = { oil: [0.6, -0.1], crank: [0.7, 0.05], fly: [2.6, 0.2], ecu: [-1.2, 0.35], cooler: [0.35, 0.25], timing: [0.3, 0.2], water: [-0.3, 0.2] }[id] || [0.75, 0.42];
    return { target: [c.x * 0.6, c.y, c.z * 0.6], yaw: V[0], pitch: V[1], dist: Math.max(0.95, s * 1.15 + 0.55) };
  }
  spin(k) { this.torqueK = k; }
  start() { this.running = 4; }
  update(dt) {
    this.t += dt; this.running = Math.max(0, (this.running || 0) - dt); this.rev += ((this.running ? 16 : this.next ? 0 : 0.7) - this.rev) * Math.min(1, dt * 2); this.angle += this.rev * dt; if (this.rev > 0.01) this._pose(this.angle);
    ghostMat.opacity = 0.16 + 0.1 * Math.sin(this.t * 4);
    for (const s of ENGINE_STEPS) { const g = this.parts[s.id]; if (g.userData.drop > 0) { g.userData.drop = Math.max(0, g.userData.drop - dt * 1.6); const e = g.userData.drop ** 2; g.position.y = 1.02 + e * (s.id === 'oil' || s.id === 'crank' ? -0.5 : 0.55); } for (const b of this.bolts[s.id]) { const k = b.userData.k ?? 1, o = b.userData.out; if (Math.abs(k - o) > 0.002) { this._bolt(b, k + (o - k) * Math.min(1, dt * 9)); b.rotateY(-dt * 14); } else if (b.material === hotBolt && this.torqueK) b.rotateY(-dt * this.torqueK * 5); } }
  }
  close() { this.root.traverse((o) => o.geometry?.dispose()); }
}
const lerp = (a, b, t) => a + (b - a) * t;
