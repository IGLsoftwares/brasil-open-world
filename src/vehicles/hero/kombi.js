/**
 * Volkswagen Kombi "Corujinha" (primeira geração, 1967–1975) — ficha de desenho em tamanho real: 4,290 m × 1,750 m × 1,940 m,
 * entre-eixos de 2,400 m. Desenhada do zero em curvas de medida: frente reta com o V em duas cores, para-brisa partido,
 * faróis redondos, seis janelas laterais, teto alto e motor boxer embaixo do porta-malas.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, panel, span } from './Surface.js';
import { handle, lens, recess, pill, smooth } from './Detail.js';
import { body, cabin } from './Form.js';
import { doorLine, strip } from './Street.js';
import { CHROME, blade2, roundLamp } from './Classic.js';
const AMBER = [0.42, 0.15, 0.012, 0.14, 0], CLEAR = [0.62, 0.62, 0.62, 0.1, 0];
const BELT = 1.080; // altura do friso que separa as duas cores

const F = {
  side: {
    z: [1.64, 1.45, 1.20, 0.98, 0.76, 0.45, 0.05, -0.36, -0.76, -1.00, -1.20, -1.42, -1.62, -1.76],
    w: [[1.64, 0.838], [1.20, 0.864], [0.50, 0.868], [-0.80, 0.868], [-1.20, 0.866], [-1.76, 0.836]],
    yw: [[1.64, 0.800], [-1.76, 0.800]],
    xt: [[1.64, 0.806], [1.20, 0.832], [0.50, 0.838], [-0.80, 0.838], [-1.20, 0.832], [-1.76, 0.802]],
    yt: [[1.64, 1.135], [-1.76, 1.135]],
    sill: [[1.64, 0.300], [0.95, 0.285], [-0.95, 0.285], [-1.76, 0.310]], tuck: 0.026, waist: [[1.20, 0.002], [0.40, 0.008], [-0.40, 0.008], [-1.20, 0.002]], cap: [[0.10, 0.34], [0.42, 0.70]],
  },
  nose: { prof: [[0.300, 1.985], [0.318, 2.060], [0.410, 2.098], [0.550, 2.114], [0.700, 2.112], [0.830, 2.096], [0.950, 2.068], [1.055, 2.030], [1.135, 1.990]], xs: [0, 0.270, 0.520, 0.705, 0.806], bow: [0, 0.014, 0.060, 0.148, 0.290], gy: [0, 0.03, 0.12, 0.45, 0.82], gz: [0, 0, 0.02, 0.12, 0.40] },
  tail: { prof: [[0.310, -1.900], [0.328, -1.958], [0.420, -1.986], [0.560, -1.998], [0.700, -1.998], [0.840, -1.988], [0.960, -1.966], [1.060, -1.938], [1.135, -1.908]], xs: [0, 0.280, 0.535, 0.715, 0.808], bow: [0, 0.010, 0.046, 0.126, 0.262], gy: [0, 0.03, 0.12, 0.45, 0.82], gz: [0, 0, 0.02, 0.12, 0.40] },
};
/** Linha do V da frente, que vira a faixa embaixo das janelas: t da divisa para cada s em volta do carro. */
function vee(net) {
  const V = smooth([[0, 0.470], [0.060, 0.520], [0.200, 0.735], [0.380, 0.930], [0.560, 1.036], [0.700, 1.074], [0.790, BELT]], 3).filter((p) => p[0] < 0.705), P = V.map(([x, y]) => net.loc('f', x, y)), last = P[P.length - 1][0];
  const at = (s) => { if (s >= last) return net.ty(s, lerp(V[V.length - 1][1], BELT, clamp((s - last) / 0.5, 0, 1))); let i = 0; while (i < P.length - 2 && P[i + 1][0] < s) i++; return lerp(P[i][1], P[i + 1][1], clamp((s - P[i][0]) / (P[i + 1][0] - P[i][0] || 1), 0, 1)); };
  const pick = (n) => P.slice(1).filter((_, i, a) => i % n === n - 1 || i === a.length - 1).map((p) => p[0]); at.cuts = [pick(5), pick(3), pick(1)]; return at;
}
const CABIN = cabin(F, [
  [0, 1.143, 1.962, 0, 1.700, 1.748], [0.380, 1.143, 1.930, 0.345, 1.696, 1.720], [0.660, 1.143, 1.806, 0.590, 1.684, 1.612], [0.780, 1.143, 1.600, 0.692, 1.668, 1.440],
  [1.220, 0.726, 1.668, 1.130], [0.680, 0.738, 1.676, 0.640], [0.100, 0.740, 1.678, 0.090], [-0.560, 0.740, 1.676, -0.540], [-1.180, 0.728, 1.668, -1.130],
  [0.774, 1.143, -1.610, 0.690, 1.662, -1.500], [0.520, 1.143, -1.820, 0.462, 1.682, -1.672], [0, 1.143, -1.880, 0, 1.690, -1.722],
], [0.010, 0.016]);

export const kombi = {
  lite: true, fixedHood: true, dashIn: true, wallW: 0.700, backZ: -1.640, inW: 0,
  lower: { kind: K.paint, up: K.paint2, at: (net) => vee(net) }, // saia na cor do carro, blusa na segunda cor
  crease: { t: {}, s: {} }, roofK: K.paint2, topK: K.paint2, pillarK: K.paint2, pillarC: K.paint2, railK: K.paint2,
  arch: 0.372, archLip: 0.9, flare: 0.045, cowlZ: 1.930, deckZ: -1.840, beltY: 1.135, sillY: 0.285, xF: 0.72, xR: 0.72, lowR: 0.310, tipR: 0.020, deckW: 0.62, wheelTilt: 0.95,
  side: { z0: 1.62, z1: -1.74 }, door: { z0: 1.500, z1: 0.560, y: 0.745 }, roofPeak: [0.50, 1.940],
  cabS: { A0: 2.42, A1: 3.10, B0: 5.21, C0: 8.42, C1: 9.45, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'kombi', lite: true, rim: 0.590, face: 'steel', spokes: 10, cap: 0.56, disc: 0.62, plain: true, inset: 0.034, face0: [0.80, 0.77, 0.68, 0.36, 0.05] },
  shape: { doors: 2, seats: 9, wins: 3, head: 'round', floor: 0.700, front: 1.740, cush: 0.930, bench: { dz: 0.98, h: 0.50, lean: 0.20 } }, cover: [0.02, 0.02, 0.022],
  lip: { y: 0.305, x: 0.66 }, sill: null,
  exhaust: [[0.400, 0.285, -1.990]], single: true,
  mirror: { x: 1.000, y: 1.360, z: 1.500, w: 0.130, h: 0.130, d: 0.040, fx: 0.800, fy: 1.180, fz: 1.440, kind: K.chrome, k: 1.0 },
  hood: { s: 2.0, zc: 1.640, gap: 0.012, crown: 0, relief: () => 0 },
  deck: { z: -1.640, s: 9.20, sr: 20.0, crown: 0, relief: () => 0 },
  net: (kit) => body(F, 1.20, kit), cabin: () => CABIN,
  window: () => ({ lo: () => 0.16, hi: () => 2.74, knots: [6.0, 6.3, 6.9, 7.2, 7.8], frame: 0.07 }),
  details(c) {
    const { net, L, DL, cab, f, hi, mid } = c, I = net.I; c.hoodFrom = net.S(2.2);
    f.plateF = [0, 0.555, 2.128]; f.plateScale = 0.92; f.plateR = [0, 0.700, -2.010]; f.badgeF = [0, 0.860, 2.112]; f.badgeTilt = 0.20; f.badgeScale = 2.70; f.nameR = [-0.440, 0.950, -1.985];
    // ---- friso na divisa das duas cores
    if (mid) { const e = c.D.lower.at(net), dz = c.D.door, a = net.sz(dz.z0, net.T(3)), b = net.sz(dz.z1, net.T(3)), run = (G, s0, s1, n) => strip({ ...c, L: G }, 'st', span(s0, s1, n, false, e.cuts[c.q]).map((s) => [s, e(s)]), 0.018, K.chrome, -0.0040, CHROME); if (hi) { run(L, 0, a, 14); run(DL, a, b, 5); run(L, b, I, 16); } else run(L, 0, I, 22); }
    // ---- para-brisa partido e colunas das janelas na segunda cor
    const post = (G, s0, s1, lo = 0.05, up = cab.J - 0.06, k = K.paint2, off = 0.0045) => panel(G, cab, [s0, s1], lo, up, hi ? 6 : mid ? 3 : 1, k, { off });
    post(L, 0, 0.085); if (mid) { post(L, 0.085, 0.125, 0.05, cab.J - 0.06, K.gloss, 0.0035); for (const z of [0.560, 0.020, -0.520, -1.060]) { const s = cab.sz(z, 1.5); post(L, s - 0.085, s + 0.085); } }
    // ---- faróis, piscas e lanternas
    roundLamp(c, [0.592, 0.700, 2.052], 0.092, { tilt: 0.02, side: 0.22, depth: 0.05 });
    const dot = (x, y, r, k, col, back) => { const [s, t] = net.loc(back ? 'r' : 'f', x, y); lens(L, net, [s, t], 0.004, hi ? [[-0.004, r * 1.16], [0.008, r * 1.12], [0.010, r], [0.022, r * 0.72], [0.028, r * 0.30], [0.029, 0.001]] : [[0, r], [0.022, r * 0.5], [0.026, 0.001]], hi ? [K.chrome, K.chrome, k, k, k] : [k, k], hi ? 20 : 8, back ? [0.8, 0.6] : [0.8, 0.6], back); };
    dot(0.590, 0.868, 0.040, K.signal, AMBER, false); dot(0.690, 0.700, 0.046, K.brake, null, true); dot(0.690, 0.580, 0.038, K.signal, AMBER, true); if (mid) dot(0.690, 0.480, 0.028, K.reverse, CLEAR, true);
    // ---- para-choques largos na segunda cor
    const fr = [[0, 2.182], [0.420, 2.168], [0.660, 2.100], [0.800, 1.985], [0.872, 1.800]], re = [[0, -2.072], [0.420, -2.060], [0.660, -1.998], [0.800, -1.890], [0.872, -1.720]];
    blade2(c, fr, 0.405, 0.125, { k: K.paint2, gx: mid ? [0.330] : [] }); blade2(c, re, 0.405, 0.125, { k: K.paint2, gx: mid ? [0.330] : [] });
    if (!mid) return; for (const [z0, z1] of [[2.160, 1.98], [-2.050, -1.86]]) L.rbox(0.330, 0.395, (z0 + z1) / 2, 0.030, 0.050, Math.abs(z0 - z1), 0.008, K.trim, { seg: 1 });
    if (!hi) return;
    const dz = c.D.door;
    // ---- porta, maçanetas, porta lateral dupla, tampa do motor, porta traseira e respiros
    doorLine(c, 1.130, 1.130, { f: 0.006, r: 0.014, foot: 0.030 }); handle(c, dz.z1 + 0.175, dz.z1 + 0.045, 0.952, 0.984, K.chrome);
    c.seams.push(['r', [[0.360, 0.420], [0.375, 0.440], [0.375, 0.770], [0.345, 0.800], [0, 0.800]], 0.006], ['r', [[0.360, 0.420], [0, 0.418]], 0.006], ['r', [[0.560, 1.120], [0.570, 0.900], [0.540, 0.868], [0, 0.866]], 0.006]);
    for (let k = 0; k < 8; k++) { const z = -1.500 - k * 0.030; recess(c, L, pill(net, 's', z, z - 0.013, 0.890, 1.040, 0.006, 2), [[0, 0], [0.002, 0.006, K.paint]], K.trim, 6, { nt: 1 }); }
    L.lathe(0, 0.830, -2.004, [[0.006, 0.034], [-0.026, 0.030], [-0.034, 0.014], [-0.034, 0.001]], 14, K.chrome, { axis: 'z' }); lens(L, net, net.loc('r', 0.0001, 0.905), -0.006, [[0, 0.020], [0.016, 0.018], [0.022, 0.001]], [K.chrome, K.chrome], 12, [0.5, 0.4], true);
  },
  wing() {},
  extras(c) {
    const { B, hi, cab, mid } = c; if (mid) { const n = hi ? 30 : 12, gJ = cab.J, S = span(0.02, cab.I - 0.02, n * 2); /* calha em volta do teto */ B.grid(S.length - 1, 2, (i, j) => { const p = cab.p(S[i], gJ), q = cab.n(S[i], gJ - 0.3), l = Math.hypot(q[0], q[2]) || 1, o = [0, 0.018, 0.004][j]; return [p[0] + (q[0] / l) * o, p[1] + [-0.012, -0.004, 0.010][j], p[2] + (q[2] / l) * o]; }, K.paint2, { mirror: true, ref: [0, 1.6, 0] }); }
    if (!hi) return; const on = (s, t, o, m = 1) => { const p = cab.p(s, t), n = cab.n(s, t); return [m * (p[0] + n[0] * o), p[1] + n[1] * o, p[2] + n[2] * o]; };
    for (const m of [1, -1]) { B.tube([on(0.35, 0.06, 0.012, m), on(0.62, 0.60, 0.018, m), on(0.95, 1.10, 0.014, m)], 0.0045, 5, K.trim); B.tube([on(0.55, 0.72, 0.011, m), on(1.05, 1.02, 0.012, m), on(1.50, 1.30, 0.011, m)], 0.0045, 5, K.trim); }
    // porta lateral dupla, do lado direito
    const { net } = c, line = (P) => B.grid(P.length - 1, 1, (i, j) => { const [z, y] = P[i], v = P[Math.min(P.length - 1, i + 1)], u = P[Math.max(0, i - 1)], l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, m = (j - 0.5) * 0.006, zz = z - ((v[1] - u[1]) / l) * m, yy = y + ((v[0] - u[0]) / l) * m, [s, t] = net.loc('s', zz, yy), p = net.p(s, t), q = net.n(s, t); return [-(p[0] + q[0] * 0.0022), p[1] + q[1] * 0.0022, p[2] + q[2] * 0.0022]; }, K.trim, { ref: [0, 0.7, 0] });
    const vert = (z) => line([[z, 0.340], [z, 0.55], [z, 0.80], [z, 1.060]]); vert(0.480); vert(-0.010); vert(-0.500); line([[0.480, 0.340], [0.20, 0.340], [-0.20, 0.340], [-0.500, 0.340]]);
    B.rbox(-0.876, 0.860, 0.055, 0.020, 0.024, 0.105, 0.008, K.chrome, { seg: 1 });
  },
};
