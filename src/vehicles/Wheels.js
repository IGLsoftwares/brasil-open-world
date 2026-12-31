/** Wheels — rodas (13 estilos), pneus, discos e pinças, no mesmo material dos carros. Eixo X; face externa em +X. */
import { CarGeo, K } from './CarGeo.js';
const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t;
export const DEFAULT_RIM = { lfa: 3, raptor: 9, laferrari: 1, camaro: 3, ftype: 3, ora: 1, fusca: 7, kombi: 7, celta: 7, civic: 3, f458: 1, jesko: 1, x6: 3, m6: 3, hatch: 7, hothatch: 1, van: 7, sedan: 2, limo: 3, suv: 3, jeep: 9, pickup: 9, sport: 3, muscle: 1, classic: 5, midus: 3, driftcoupe: 5, rotor: 1, rally: 2, gt: 3, gtr: 2, gol: 7, golg4: 7, uno: 7, jetta: 3, ram: 9, r34: 3, rx7: 1, brz: 3, m4: 3, charger: 1, mustang: 1, huracan: 3, carrera: 1, gt3rs: 3, p1: 3, chiron: 1, dragster: 1, amggt3: 3, amgone: 3, f599: 1, c037: 1, supra: 11, challenger: 1, roadster: 3, rearcoupe: 3, fastback: 2, berlinetta: 8, supercar: 8, hyper: 8, ev: 6, truck: 7, bus: 7 };
const cache = new Map();

/** Raio da roda: do cubo (r0) ao aro (r1). */
function spoke(G, a, r0, r1, w0, w1, x0, x1, dep, col, twist = 0, n = 4) {
  G.grid(n, 3, (i, j) => { const t = i / n, r = lerp(r0, r1, t), w = lerp(w0, w1, t) / 2, x = lerp(x0, x1, t * t * 0.7 + t * 0.3), A = a + twist * t, s = [-1.25, -1, 1, 1.25][j] * w, d = j === 0 || j === 3 ? dep : 0, ca = Math.cos(A), sa = Math.sin(A); return [x - d, r * ca - s * sa, r * sa + s * ca]; }, K.rim, { col, ref: [-1, (r0 + r1) / 2 * Math.cos(a), (r0 + r1) / 2 * Math.sin(a)] });
}

const MARK = [null, [0.72, 0.72, 0.7, 0.6, 0], [0.8, 0.52, 0.015, 0.6, 0], [0.55, 0.012, 0.012, 0.6, 0], [0.72, 0.72, 0.7, 0.6, 0]];
const FONT = { A: '69F99', U: '99996', R: 'E9E99', O: '69996', S: '7861E', P: 'E9E88', T: 'F6666', C: '78887', W: '99FF9', I: 'E444E', E: 'F8E8F', H: '99F99' }; // letras 4×5, uma linha por dígito hexadecimal
/** Faixa colorida ou letras em relevo no flanco do pneu (lado de fora). */
export function tireMark(G, id, hw, r0, r1, rT, xT, q) {
  const col = MARK[id]; if (!col) return; const X = (r) => lerp(hw, xT, (r - lerp(r0, r1, 0.45)) / (rT - lerp(r0, r1, 0.45))) + 0.0022;
  if (id < 4) { const a = lerp(r0, r1, 0.62), b = lerp(r0, r1, 0.76); G.lathe(0, 0, 0, [[X(b), b], [X(a), a]], q === 2 ? 40 : 24, K.tire, { col }); return; }
  const a = lerp(r0, r1, 0.5), b = lerp(r0, r1, 0.8), px = (b - a) / 5, da = (px * 1.05) / ((a + b) / 2);
  [['WISETECH', 0], ['SPORT', PI]].forEach(([w, off]) => [...w].forEach((ch, k) => { const c0 = off - ((k - w.length / 2) * 5 + 0.5) * da; [...FONT[ch]].forEach((h, row) => { const v = parseInt(h, 16); for (let c = 0; c < 4; c++) { if (!(v & (8 >> c))) continue; let e = c; if (q < 2) while (e < 3 && v & (4 >> e)) e++; const t0 = c0 - c * da, t1 = c0 - (e + 1) * da, ra = b - row * px, rb = ra - px; G.grid(1, 1, (i, j) => { const t = i ? t1 : t0, r = j ? rb : ra; return [X(r), r * Math.cos(t), r * Math.sin(t)]; }, K.tire, { col, ref: [0, 0, 0] }); c = e; } }); }));
}

export function buildWheel(R, width, style, inc = 0, q = 2, concept = null, mark = 0) {
  const key = `${R}:${width}:${style}:${inc}:${q}:${mark}${concept && style === 8 ? ':c' : ''}`; if (cache.has(key)) return cache.get(key);
  const G = new CarGeo(), hw = width / 2, off = style === 9, rr = R * ((off ? 0.58 : 0.665) + 0.032 * inc), seg = [14, 24, 40][q], tk = [0.018, 0.018, 0.019, 0.88, 0], sw = [0.026, 0.026, 0.028, 0.72, 0];
  // pneu: flanco arredondado e sulcos
  const tr = R - 0.0, g = q === 2 ? 0.011 : 0, prof = [[-hw * 0.86, rr * 0.99], [-hw * 1.0, lerp(rr, tr, 0.45)], [-hw * 0.93, tr * 0.955], [-hw * 0.78, tr * 0.992]];
  if (q === 2) for (const k of [-0.42, 0, 0.42]) prof.push([hw * (k - 0.075), tr], [hw * (k - 0.06), tr - g], [hw * (k + 0.06), tr - g], [hw * (k + 0.075), tr]);
  prof.push([hw * 0.78, tr * 0.992], [hw * 0.93, tr * 0.955], [hw * 1.0, lerp(rr, tr, 0.45)], [hw * 0.86, rr * 0.99]);
  G.lathe(0, 0, 0, prof, seg, K.tire, { col: tk }); if (q === 2) G.lathe(0, 0, 0, [[hw * 1.004, lerp(rr, tr, 0.38)], [hw * 1.012, lerp(rr, tr, 0.45)], [hw * 1.004, lerp(rr, tr, 0.52)]], seg, K.tire, { col: sw });
  if (mark && q) tireMark(G, mark, hw, rr, tr, tr * 0.955, hw * 0.93, q);
  if (off && q) for (let k = 0; k < 22; k++) { const a = (k / 22) * PI * 2; for (const s of [-1, 1]) G.rbox(s * hw * 0.6, 0, 0, hw * 0.62, 0.02, 0.05, 0.004, K.tire, { seg: 1, rot: [a, 0, 0] }); const n = (q === 1 ? 1 : 1) * 2; for (let m = 0; m < n; m++) { const cnt = 16; const st = G.p.length / 3 - cnt * 6 * (m + 1); for (let i = Math.max(0, st); i < st + cnt * 6; i++) { G.p[i * 3 + 1] += Math.cos(a) * (R + 0.002); G.p[i * 3 + 2] += Math.sin(a) * (R + 0.002); } } }
  const deep = style === 5 ? 0.075 : style === 10 ? 0.055 : style === 6 ? 0.01 : 0.026, face = hw * 0.9 - deep, dark = [0.3, 0.3, 0.32, 0.4, 0.8], hub = R * 0.15;
  // aro: borda, bacia e fundo
  G.lathe(0, 0, 0, [[hw * 0.9, rr * 1.015], [hw * 0.93, rr * 0.99], [hw * 0.9, rr * 0.955], [face, rr * 0.93], [-hw * 0.8, rr * 0.9]], seg, K.rim, { kinds: style === 10 ? [K.chrome, K.chrome, K.chrome, K.rim] : [K.rim, K.rim, K.rim, K.rim] });
  if (q > 0) G.lathe(0, 0, 0, [[-hw * 0.55, rr * 0.9], [-hw * 0.56, 0.02]], seg, K.trim);
  G.lathe(0, 0, 0, [[-0.012, rr * 0.8], [0.012, rr * 0.8], [0.012, rr * 0.4], [0.05, rr * 0.38], [0.05, 0.03]], q === 2 ? 32 : 14, K.disc, { kinds: [K.disc, K.disc, K.trim, K.trim] });
  const S = (n, w0, w1, o = {}) => { for (let k = 0; k < n; k++) spoke(G, (k / n) * PI * 2 + (o.a || 0), o.r0 || hub * 0.8, rr * 0.95, w0, w1, face - (o.con ?? 0.035), face - 0.004, o.dep || 0.03, o.col, o.tw || 0); };
  if (concept && style === 8) { const k = rr / 0.3035; const o = concept, b = G.p.length / 3; for (let i = 0; i < o.p.length; i += 3) G.p.push(o.p[i] * (hw / 0.29), o.p[i + 1] * k, o.p[i + 2] * k); G.n.push(...o.n); G.c.push(...o.c); G.r.push(...o.r); for (const i of o.i) G.i.push(i + b); }
  else if (style === 1 || style === 8) S(5, R * 0.2, R * 0.24, { dep: 0.045, con: 0.03 });
  else if (style === 2) S(q ? 14 : 8, R * 0.05, R * 0.065, { con: 0.045 });
  else if (style === 3) for (let k = 0; k < 5; k++) for (const s of [-0.17, 0.17]) spoke(G, (k / 5) * PI * 2 + s, hub, rr * 0.95, R * 0.07, R * 0.08, face - 0.04, face - 0.004, 0.035);
  else if (style === 4) { for (const t of [0.42, -0.42]) S(10, R * 0.045, R * 0.045, { tw: t, a: t > 0 ? 0 : PI / 10, con: 0.03, dep: 0.02 }); }
  else if (style === 5) S(5, R * 0.17, R * 0.2, { dep: 0.05, con: -0.01 });
  else if (style === 6) { S(q ? 20 : 10, R * 0.1, R * 0.14, { tw: 0.22, con: 0.012, dep: 0.03 }); }
  else if (style === 7) { G.lathe(0, 0, 0, [[face - 0.005, rr * 0.93], [face - 0.05, rr * 0.7], [face - 0.012, rr * 0.45], [face - 0.0, rr * 0.36]], seg, K.rim); if (q === 2) for (let k = 0; k < 8; k++) { const a = (k / 8) * PI * 2; G.lathe(face - 0.043, Math.cos(a) * rr * 0.76, Math.sin(a) * rr * 0.76, [[0.004, 0.024], [0.004, 0.001]], 10, K.trim); } }
  else if (style === 9) { G.lathe(0, 0, 0, [[face + 0.01, rr * 0.99], [face + 0.014, rr * 0.86], [face - 0.01, rr * 0.85]], seg, K.rim, { col: dark }); S(8, R * 0.13, R * 0.14, { col: dark, con: 0.02, dep: 0.05 }); if (q === 2) for (let k = 0; k < 16; k++) { const a = (k / 16) * PI * 2; G.lathe(face + 0.01, Math.cos(a) * rr * 0.92, Math.sin(a) * rr * 0.92, [[0.012, 0.009], [0.014, 0.001]], 6, K.chrome); } }
  else if (style === 10) { // malha de corrida: raios finos cruzados presos por parafusos no aro
    const n = q === 2 ? 16 : q ? 12 : 6; for (const t of [0.34, -0.34]) for (let k = 0; k < n; k++) spoke(G, (k / n) * PI * 2 - t * 0.5, rr * 0.3, rr * 0.92, R * 0.03, R * 0.034, face - 0.012, face - 0.002, q === 2 ? 0.018 : 0, undefined, t, q === 2 ? 3 : 2);
    G.lathe(0, 0, 0, [[face + 0.004, rr * 0.945], [face + 0.007, rr * 0.87], [face - 0.012, rr * 0.865]], seg, K.rim); G.lathe(0, 0, 0, [[face - 0.02, rr * 0.36], [face - 0.004, rr * 0.34], [face - 0.004, rr * 0.2]], seg, K.rim); if (q === 2) for (let k = 0; k < 28; k++) { const a = (k / 28) * PI * 2; G.lathe(face + 0.004, Math.cos(a) * rr * 0.905, Math.sin(a) * rr * 0.905, [[0, 0.0062], [0.007, 0.0055], [0.0085, 0.001]], 6, K.chrome); } }
  else if (style === 11) { S(6, R * 0.15, R * 0.19, { dep: 0.05, con: 0.02 }); if (q === 2) for (let k = 0; k < 6; k++) { const a = (k / 6) * PI * 2; spoke(G, a, hub * 1.1, rr * 0.8, R * 0.05, R * 0.075, face - 0.026, face - 0.012, 0.004, [0.62, 0.62, 0.62, 0.3, 0.95]); } }
  else if (style === 12) { for (let k = 0; k < (q ? 10 : 5); k++) { const a = (k / (q ? 10 : 5)) * PI * 2; spoke(G, a, hub * 0.9, rr * 0.62, R * 0.062, R * 0.05, face - 0.062, face - 0.022, 0.034, undefined, 0, 3); if (q) for (const t of [0.12, -0.12]) spoke(G, a, rr * 0.58, rr * 0.95, R * 0.034, R * 0.04, face - 0.024, face - 0.003, 0.026, undefined, t, 2); } }
  else if (style === 13) S(q ? 10 : 7, R * 0.052, R * 0.066, { con: 0.02, dep: 0.045 });
  const hx = face - (style === 5 ? -0.01 : style === 10 ? 0.004 : style === 12 ? 0.055 : 0.035); G.lathe(0, 0, 0, [[hx - 0.03, hub * 1.15], [hx + 0.004, hub * 1.05], [hx + 0.008, hub * 0.55], [hx + 0.016, hub * 0.5], [hx + 0.018, 0.001]], q === 2 ? 20 : 10, K.rim, { kinds: [K.rim, K.rim, K.gloss, K.chrome] });
  if (style === 12) { G.lathe(hx, 0, 0, [[0.0, hub * 0.72], [0.034, hub * 0.6], [0.04, hub * 0.34], [0.02, hub * 0.32], [0.02, 0.002]], 6, K.trim, { col: [0.42, 0.02, 0.02, 0.28, 0.8] }); if (q === 2) G.lathe(hx, 0, 0, [[0.0, hub * 0.94], [0.012, hub * 0.9], [0.014, hub * 0.7]], 24, K.chrome); } // porca única no centro
  else if (q === 2) for (let k = 0; k < 5; k++) { const a = (k / 5) * PI * 2 + 0.3; G.lathe(hx + 0.005, Math.cos(a) * hub * 0.8, Math.sin(a) * hub * 0.8, [[0, 0.0095], [0.014, 0.0085], [0.016, 0.001]], 6, K.chrome); }
  const geo = G.geometry(); geo.userData.shared = true;
  // pinça de freio (não gira)
  const C = new CarGeo(), cr = rr * 0.66; C.grid(8, 5, (i, j) => { const a = lerp(-0.55, 0.55, i / 8) + PI * 0.5, r = [cr - 0.055, cr - 0.05, cr + 0.075, cr + 0.075, cr - 0.05, cr - 0.055][j], x = [-0.045, 0.045, 0.05, -0.05, -0.05, -0.045][j]; return [x, r * Math.cos(a), r * Math.sin(a)]; }, K.caliper, { ref: [0, 0, cr] });
  const cal = C.geometry(); cal.userData.shared = true; const out = { wheel: geo, caliper: cal }; cache.set(key, out); return out;
}
