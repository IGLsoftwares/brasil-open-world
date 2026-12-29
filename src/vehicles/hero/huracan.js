/**
 * Lamborghini Huracán LP 610-4 — ficha de desenho em tamanho real: 4,459 m × 1,924 m × 1,165 m,
 * entre-eixos de 2,62 m. Modelado do zero por medidas; cunha única do bico ao teto, faróis com
 * filetes em Y, entradas de ar atrás das portas, lâminas sobre o motor central e difusor alto.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, outline, panel, span, sweep, sheet } from './Surface.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };

/** Seções da lateral: z e nove pontos [x, y] da soleira até a borda do capô/janela. */
const SIDE = [
  [1.67, [0.860, 0.12], [0.885, 0.14], [0.912, 0.25], [0.927, 0.40], [0.925, 0.52], [0.908, 0.615], [0.862, 0.685], [0.770, 0.718], [0.620, 0.722]],
  [1.49, [0.868, 0.115], [0.892, 0.135], [0.924, 0.25], [0.941, 0.41], [0.941, 0.56], [0.924, 0.668], [0.878, 0.742], [0.785, 0.774], [0.630, 0.768]],
  [1.31, [0.868, 0.11], [0.894, 0.13], [0.928, 0.25], [0.946, 0.42], [0.948, 0.58], [0.932, 0.698], [0.888, 0.774], [0.795, 0.806], [0.640, 0.798]],
  [1.10, [0.862, 0.11], [0.890, 0.13], [0.921, 0.25], [0.936, 0.42], [0.939, 0.59], [0.928, 0.708], [0.888, 0.788], [0.800, 0.825], [0.652, 0.822]],
  [0.90, [0.855, 0.11], [0.885, 0.13], [0.908, 0.25], [0.911, 0.42], [0.917, 0.59], [0.914, 0.690], [0.882, 0.797], [0.805, 0.839], [0.672, 0.843]],
  [0.50, [0.845, 0.105], [0.878, 0.125], [0.894, 0.24], [0.874, 0.41], [0.892, 0.60], [0.902, 0.733], [0.874, 0.817], [0.802, 0.858], [0.720, 0.866]],
  [0.05, [0.848, 0.105], [0.880, 0.125], [0.896, 0.24], [0.866, 0.41], [0.893, 0.61], [0.910, 0.748], [0.884, 0.836], [0.816, 0.878], [0.737, 0.887]],
  [-0.40, [0.855, 0.105], [0.888, 0.125], [0.904, 0.24], [0.876, 0.41], [0.912, 0.62], [0.932, 0.768], [0.904, 0.857], [0.832, 0.901], [0.740, 0.912]],
  [-0.70, [0.865, 0.11], [0.900, 0.13], [0.921, 0.25], [0.915, 0.42], [0.942, 0.63], [0.952, 0.783], [0.923, 0.876], [0.848, 0.921], [0.735, 0.932]],
  [-0.92, [0.872, 0.11], [0.908, 0.13], [0.935, 0.25], [0.948, 0.43], [0.962, 0.64], [0.963, 0.793], [0.936, 0.890], [0.858, 0.936], [0.720, 0.947]],
  [-1.12, [0.872, 0.11], [0.910, 0.13], [0.940, 0.255], [0.956, 0.44], [0.967, 0.65], [0.966, 0.800], [0.940, 0.899], [0.862, 0.946], [0.708, 0.956]],
  [-1.31, [0.872, 0.115], [0.910, 0.135], [0.941, 0.26], [0.958, 0.45], [0.968, 0.65], [0.965, 0.803], [0.939, 0.903], [0.862, 0.951], [0.700, 0.961]],
  [-1.50, [0.866, 0.13], [0.903, 0.15], [0.933, 0.27], [0.951, 0.46], [0.960, 0.65], [0.956, 0.802], [0.930, 0.902], [0.855, 0.951], [0.690, 0.961]],
  [-1.69, [0.852, 0.155], [0.890, 0.175], [0.919, 0.295], [0.937, 0.475], [0.944, 0.65], [0.940, 0.800], [0.915, 0.898], [0.844, 0.947], [0.678, 0.958]],
];
/** Frente: x fixo e nove pontos [z, y]; cantos com [x, y, z]. */
const FRONT = [
  [0, [2.19, 0.115], [2.255, 0.135], [2.286, 0.22], [2.300, 0.32], [2.305, 0.41], [2.282, 0.485], [2.215, 0.535], [2.12, 0.566], [1.99, 0.596]],
  [0.30, [2.17, 0.115], [2.235, 0.135], [2.266, 0.22], [2.280, 0.32], [2.284, 0.41], [2.260, 0.487], [2.190, 0.538], [2.095, 0.570], [1.965, 0.600]],
  [0.58, [2.10, 0.115], [2.166, 0.135], [2.196, 0.22], [2.208, 0.32], [2.207, 0.41], [2.180, 0.492], [2.110, 0.546], [2.015, 0.580], [1.89, 0.612]],
];
const CORNER_F = [
  [[0.74, 0.115, 1.98], [0.778, 0.135, 2.045], [0.803, 0.225, 2.075], [0.813, 0.33, 2.078], [0.808, 0.43, 2.055], [0.788, 0.515, 2.005], [0.746, 0.580, 1.925], [0.690, 0.617, 1.845], [0.605, 0.640, 1.79]],
  [[0.815, 0.12, 1.83], [0.850, 0.14, 1.872], [0.879, 0.24, 1.890], [0.891, 0.365, 1.888], [0.886, 0.475, 1.862], [0.863, 0.565, 1.825], [0.815, 0.634, 1.78], [0.735, 0.669, 1.745], [0.615, 0.681, 1.725]],
];
const CORNER_R = [
  [[0.80, 0.20, -1.85], [0.838, 0.22, -1.87], [0.873, 0.35, -1.898], [0.893, 0.52, -1.910], [0.899, 0.66, -1.905], [0.895, 0.795, -1.890], [0.873, 0.891, -1.880], [0.810, 0.941, -1.875], [0.655, 0.953, -1.85]],
  [[0.73, 0.22, -2.00], [0.768, 0.24, -2.045], [0.804, 0.37, -2.090], [0.826, 0.53, -2.105], [0.830, 0.655, -2.090], [0.826, 0.775, -2.050], [0.808, 0.880, -2.046], [0.755, 0.942, -2.055], [0.630, 0.954, -1.995]],
];
const REAR = [
  [0.58, [-2.05, 0.23], [-2.105, 0.25], [-2.160, 0.38], [-2.178, 0.54], [-2.160, 0.655], [-2.108, 0.770], [-2.104, 0.880], [-2.120, 0.947], [-2.03, 0.958]],
  [0.30, [-2.06, 0.23], [-2.118, 0.25], [-2.176, 0.38], [-2.196, 0.54], [-2.176, 0.655], [-2.122, 0.770], [-2.119, 0.880], [-2.138, 0.949], [-2.045, 0.960]],
  [0, [-2.065, 0.23], [-2.122, 0.25], [-2.182, 0.38], [-2.202, 0.54], [-2.182, 0.655], [-2.127, 0.770], [-2.124, 0.880], [-2.144, 0.949], [-2.05, 0.960]],
];
/** Cabine: base, dois pontos do vidro e borda do teto; a última parte é o vidro sobre o motor. */
const CABIN = [
  [[0.000, 0.860, 1.00], [0, 0.960, 0.71], [0, 1.055, 0.42], [0, 1.138, 0.13]],
  [[0.350, 0.858, 0.975], [0.345, 0.958, 0.69], [0.330, 1.052, 0.405], [0.310, 1.133, 0.12]],
  [[0.590, 0.852, 0.89], [0.565, 0.950, 0.62], [0.530, 1.043, 0.345], [0.485, 1.120, 0.075]],
  [[0.672, 0.846, 0.78], [0.652, 0.942, 0.52], [0.605, 1.034, 0.26], [0.555, 1.104, 0.02]],
  [[0.700, 0.852, 0.57], [0.690, 0.945, 0.37], [0.638, 1.032, 0.15], [0.580, 1.098, -0.06]],
  [[0.718, 0.870, 0.18], [0.710, 0.955, 0.07], [0.655, 1.036, -0.06], [0.592, 1.100, -0.19]],
  [[0.722, 0.895, -0.22], [0.712, 0.967, -0.27], [0.655, 1.035, -0.33], [0.588, 1.092, -0.40]],
  [[0.690, 0.917, -0.55], [0.695, 0.975, -0.53], [0.635, 1.030, -0.53], [0.568, 1.075, -0.545]],
  [[0.690, 0.938, -0.98], [0.655, 0.983, -0.85], [0.595, 1.024, -0.74], [0.530, 1.060, -0.65]],
  [[0.610, 0.950, -1.28], [0.570, 0.990, -1.07], [0.515, 1.028, -0.87], [0.460, 1.060, -0.70]],
  [[0.400, 0.955, -1.38], [0.375, 0.997, -1.14], [0.345, 1.036, -0.92], [0.310, 1.071, -0.73]],
  [[0.000, 0.957, -1.41], [0, 1.001, -1.165], [0, 1.042, -0.935], [0, 1.079, -0.74]],
];
/** Filete reto ou quebrado sobre a lataria, a uma profundidade d. */
const line = (c, view, pts, w, k, d) => sweep(c.L, c.net, { pts: c.net.path(view, pts, 0.03), open: true, noSnap: true }, [[-w / 2, d], [w / 2, d, k]]);

export const huracan = {
  midEngine: true,
  crease: { t: { 1: 0.6, 3: 0.35, 5: 0.7, 6: 0.6, 7: 0.5 }, s: { 3: 0.5, 20: 0.65 } },
  arch: 0.372, cowlZ: 0.89, deckZ: -1.25, bayZ: -0.80, beltY: 0.875, sillY: 0.108, xF: 0.79, xR: 0.81, lowR: 0.23, tipR: 0.046, deckW: 0.70,
  side: { z0: 1.62, z1: -1.65 }, door: { z0: 0.76, z1: -0.56, y: 0.185 }, roofPeak: [0.36, 1.165],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.5, C0: 7.75, C1: 9.32, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'huracan', rim: 0.756, spokes: 5, fork: 0.24, dish: 0.03, face0: [0.30, 0.305, 0.32, 0.28, 1] },
  shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.02, 0.02, 0.022],
  lip: { y: 0.128, x: 0.70, stock: [0.03, 0.108, 0.018, K.gloss, 1.02] }, sill: [0.022, 0.06, K.gloss],
  exhaust: [[0.590, 0.345, -2.105], [0.475, 0.345, -2.115]],
  mirror: { x: 0.995, y: 0.960, z: 0.50, w: 0.20, h: 0.115, d: 0.12, fx: 0.735, fy: 0.870, fz: 0.53 },
  hood: {
    s: 2.0, zc: 0.75, gap: 0.04, crown: 0.008,
    /** Vincos em V que saem do bico e abrem até as colunas. */
    relief: (x, z, u) => { const t = clamp((z - 0.9) / 1.1, 0, 1), w = lerp(0.50, 0.22, t); return sm(0, 0.12, u < 1 ? 1 - u : 0) * sm(2.0, 1.7, z) * sm(0.86, 1.15, z) * -0.009 * (1 - sm(w - 0.05, w + 0.05, x)); },
  },
  deck: { z: -1.25, s: 9.35, sr: 20.0, crown: 0.0, relief: (x, z, u, v) => 0.012 * sm(0.6, 1, v) * (1 - u ** 6) },
  net(kit) {
    const wd = [0, 0.035, 0.07][kit.fenders || 0], g = (z) => Math.exp(-(((z - 1.31) / 0.44) ** 6)) + Math.exp(-(((z + 1.31) / 0.46) ** 6)), wj = [0.7, 1, 1, 1, 1, 0.9, 0.6, 0.25, 0], mouth = kit.frontBumper === 3 ? 0.012 : 0;
    const fall = (y, z, j) => y - (j > 4 ? [0.012, 0.024, 0.034, 0.036][j - 5] * sm(-1.25, -2.0, z) : 0); // a traseira desce em direção ao aerofólio
    return [...FRONT.map(([x, ...r]) => r.map(([z, y], j) => [x, y, z + (j > 0 && j < 4 ? mouth : 0)])), ...CORNER_F, ...SIDE.map(([z, ...r]) => r.map(([x, y], j) => [x + wd * g(z) * wj[j], fall(y, z, j), z])), ...CORNER_R.map((r) => r.map(([x, y, z], j) => [x, fall(y, z, j), z])), ...REAR.map(([x, ...r]) => r.map(([z, y], j) => [x, fall(y, z, j), z]))];
  },
  cabin: () => CABIN,
  window: () => ({ lo: (s) => (s < 6.6 ? 0.1 : lerp(0.1, 1.0, ((s - 6.6) / 1.15) ** 1.6)), hi: (s) => (s < 6.0 ? 2.78 : lerp(2.78, 1.0, ((s - 6.0) / 1.75) ** 1.5)), knots: [6.0, 6.6, 7.2], frame: 0.12 }),

  details(c) { front(c); side(c); rear(c); louvers(c); },
  wing() {},
};

function front(c) {
  const { net, L, hi, mid, holes, f, kit, GL } = c, big = kit.frontBumper === 3, J = net.J, y0 = big ? 0.155 : 0.168;
  // duas bocas laterais, separadas por uma cunha da cor do carro
  const mouth = opening(net, 'f', [[0.13, y0], [0.42, y0], [0.735, y0 + 0.012]], [[0.13, 0.205], [0.33, 0.352], [0.66, 0.392], [0.735, 0.365]], 0.05);
  const lamp = opening(net, 'f', [[0.495, 0.462], [0.66, 0.438], [0.775, 0.450], [1.85, 0.495, 's'], [1.70, 0.612, 's']], [[0.495, 0.474], [0.60, 0.535], [0.735, 0.565], [1.82, 0.600, 's'], [1.70, 0.632, 's']], 0.045);
  f.badgeR = [0, 0.695, f.rearZ(0, 0.695) - 0.006]; f.badgeF = [0, 0.512, f.frontZ(0, 0.512) + 0.004]; f.badgeTilt = 0.95; f.plateF = [0, 0.30, f.frontZ(0, 0.30) + 0.012];
  if (!mid) { const S = (h, n) => span(h.a, h.b, n); panel(L, net, S(mouth, 4), mouth.lo, mouth.hi, 1, K.trim, { off: 0.02 }); panel(L, net, S(lamp, 4), lamp.lo, lamp.hi, 1, K.head, { off: 0.02 }); f.badgeF = null; return; }
  holes.push(mouth, lamp);
  sweep(L, net, outline(net, mouth, hi ? 24 : 12), [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.014, K.gloss], [0.02, 0.10, K.trim]]); panel(L, net, span(mouth.a, mouth.b, hi ? 12 : 6, false, mouth.knots), mouth.lo, mouth.hi, 2, K.trim, { off: -0.10 });
  const IN = (h, v) => (s) => lerp(h.lo(s), h.hi(s), v); panel(L, net, span(lerp(mouth.a, mouth.b, 0.12), lerp(mouth.a, mouth.b, 0.97), hi ? 12 : 5), IN(mouth, 0.46), IN(mouth, 0.53), 1, K.gloss, { off: -0.012 }); // lâmina horizontal
  { const s = (u) => lerp(mouth.a, mouth.b, u); for (const u of [0.42, 0.72]) panel(L, net, [s(u), s(u + 0.022)], mouth.lo, mouth.hi, 1, K.gloss, { off: -0.02 }); } if (hi) for (let k = 1; k < 7; k++) panel(L, net, span(lerp(mouth.a, mouth.b, 0.1), mouth.b, 10), IN(mouth, k / 7), IN(mouth, k / 7 + 0.018), 1, K.gloss, { off: -0.05 });
  // farol: fundo preto, dois Y de LED e projetor
  sweep(L, net, outline(net, lamp, hi ? 28 : 14), [[0, 0], [0.003, 0.003, K.paint], [0.006, 0.012, K.gloss], [0.010, 0.04, K.gloss]]); const SL = span(lamp.a, lamp.b, hi ? 24 : 12, false, lamp.knots); panel(L, net, SL, lamp.lo, lamp.hi, 2, K.gloss, { off: -0.04 });
  const at = (u, v) => { const s = lerp(lamp.a, lamp.b, u); return [s, lerp(lamp.lo(s), lamp.hi(s), v)]; }, led = (P, w, k, d) => sweep(L, net, { pts: P.slice(1).flatMap((b, i) => Array.from({ length: 6 }, (_, j) => at(lerp(P[i][0], b[0], j / 5), lerp(P[i][1], b[1], j / 5)))), open: true, noSnap: true }, [[-w / 2, d], [w / 2, d, k]]);
  for (const o of [0, 0.36]) { led([[0.16 + o, 0.50], [0.30 + o, 0.50]], 0.020, K.head, -0.002); led([[0.30 + o, 0.50], [0.44 + o, 0.86]], 0.018, K.head, -0.002); led([[0.30 + o, 0.50], [0.44 + o, 0.14]], 0.018, K.head, -0.002); } led([[0.30, 0.95], [0.92, 0.95]], 0.006, K.signal, 0.014);
  { const [s, t] = at(0.42, 0.5), p = net.p(s, t), n = net.n(s, t), r = 0.028, o = 0.03, d = [n[0] * 0.45, n[1] * 0.3, 1], l = Math.hypot(...d); L.lathe(p[0] - n[0] * o, p[1] - n[1] * o, p[2] - n[2] * o, [[-0.015, r * 1.12], [0.008, r * 1.12], [0.012, r], [0.006, r * 0.9], [0.014, r * 0.6], [0.018, 0.001]], hi ? 18 : 10, K.chrome, { axis: 'z', rot: [-Math.asin(d[1] / l), Math.atan2(d[0], d[2]), 0], kinds: [K.gloss, K.chrome, K.chrome, K.head, K.head] }); }
  panel(GL, net, SL, lamp.lo, lamp.hi, hi ? 3 : 1, K.glass, { off: -0.0005 });
  { const s = net.S(2.9); c.hoodFrom = s; c.seams.push(['f', [[0, 0.555], [0.30, 0.558], [0.50, 0.562]], 0.005], ['st', [0, 0.25, 0.5, 0.75, 1].map((k) => [s, lerp(J - 0.02, lamp.hi(s), k)]), 0.005]); }
}

function side(c) {
  const { net, L, hi, mid, holes } = c; if (!mid) return; const D = c.D.door, S = c.seams;
  // entrada de ar dos radiadores, atrás da porta
  const v = opening(net, 's', [[-0.635, 0.375], [-0.895, 0.315]], [[-0.635, 0.455], [-0.895, 0.700]], 0.05); holes.push(v); sweep(L, net, outline(net, v, 8), [[0, 0], [0.004, 0.003, K.paint], [0.009, 0.075, K.trim]]); panel(L, net, span(v.a, v.b, 4), v.lo, v.hi, 1, K.trim, { off: -0.075 }); if (hi) for (const u of [0.35, 0.65]) panel(L, net, span(lerp(v.a, v.b, 0.12), v.b, 4), (s) => lerp(v.lo(s), v.hi(s), u), (s) => lerp(v.lo(s), v.hi(s), u + 0.05), 1, K.gloss, { off: -0.03 });
  // tomada de cima, na base da coluna traseira
  const w = opening(net, 's', [[-0.64, 0.812], [-0.90, 0.800]], [[-0.64, 0.832], [-0.90, 0.868]], 0.05); holes.push(w); sweep(L, net, outline(net, w, 6), [[0, 0], [0.004, 0.003, K.paint], [0.008, 0.05, K.trim]]); panel(L, net, span(w.a, w.b, 3), w.lo, w.hi, 1, K.trim, { off: -0.05 });
  if (!hi) return;
  S.push(['s', [[D.z0, 0.835], [D.z0 + 0.01, 0.62], [D.z0 - 0.04, 0.30], [D.z0 - 0.10, D.y], [D.z1 + 0.10, D.y], [D.z1 + 0.02, 0.36], [D.z1 - 0.02, 0.62], [D.z1 - 0.01, 0.915]], 0.006]);
  S.push(['s', [[0.70, 0.29], [0.10, 0.31], [-0.50, 0.42]], 0.004]); S.push(['s', [[1.67, 0.42], [1.78, 0.44], [1.88, 0.47]], 0.005]);
  const a = net.loc('s', -0.30, 0.655), b = net.loc('s', -0.50, 0.670), y = (s) => lerp(0.655, 0.670, (s - a[0]) / (b[0] - a[0])); panel(c.DL, net, span(a[0], b[0], 5), (s) => net.ty(s, y(s) - 0.013), (s) => net.ty(s, y(s) + 0.013), 2, K.gloss, { off: 0.002 });
}

function rear(c) {
  const { net, L, hi, mid, holes, f, kit } = c, I = net.I; f.plateR = [0, 0.560, f.rearZ(0, 0.560) - 0.008];
  if (!mid) { const s0 = net.sx(0.80, net.T(5), true), s1 = net.sx(0.42, net.T(5), true), sd = net.sx(0.76, net.T(2), true); panel(L, net, span(s0, I, 4), (s) => net.ty(s, 0.765), (s) => net.ty(s, 0.885), 1, K.trim, { off: 0.012 }); panel(L, net, span(s0, s1, 2), (s) => net.ty(s, 0.80), (s) => net.ty(s, 0.85), 1, K.brake, { off: 0.02 }); panel(L, net, span(sd, I, 4), (s) => net.ty(s, 0.255), (s) => net.ty(s, 0.43), 1, K.trim, { off: 0.02 }); return; }
  // faixa preta vazada de lado a lado, com as lanternas em Y dentro dela
  const g = opening(net, 'r', [[0.812, 0.775], [0.74, 0.735], [0.30, 0.735], [0.24, 0.760], [0, 0.760]], [[0.812, 0.845], [0.74, 0.866], [0, 0.866]], 0.05); holes.push(g); sweep(L, net, outline(net, g, hi ? 22 : 10), [[0, 0], [0.004, 0.004, K.paint], [0.010, 0.03, K.gloss]]); panel(L, net, span(g.a, g.b, hi ? 18 : 9, false, g.knots), g.lo, g.hi, 2, K.trim, { off: -0.03 });
  for (const x of [0.44, 0.625]) { line(c, 'r', [[x + 0.16, 0.834], [x + 0.095, 0.802]], 0.018, K.brake, 0.004); line(c, 'r', [[x + 0.16, 0.770], [x + 0.095, 0.802]], 0.018, K.brake, 0.004); line(c, 'r', [[x + 0.095, 0.802], [x, 0.802]], 0.020, K.brake, 0.004); } if (hi) for (const y of [0.780, 0.804, 0.828, 0.850]) line(c, 'r', [[0.40, y], [0, y]], 0.006, K.gloss, 0.012); line(c, 'r', [[0.40, 0.752], [0.33, 0.752]], 0.014, K.reverse, 0.006);
  const plate = opening(net, 'r', [[0.262, 0.500], [0.235, 0.475], [0, 0.475]], [[0.262, 0.620], [0.235, 0.640], [0, 0.640]], 0.05); holes.push(plate); sweep(L, net, outline(net, plate, 8), [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.026, K.gloss]]); panel(L, net, span(plate.a, plate.b, 4), plate.lo, plate.hi, 1, K.trim, { off: -0.026 }); f.plateR = [0, 0.557, f.rearZ(0, 0.557) + 0.016];
  // saídas de ar verticais nos cantos e difusor alto com aletas
  const o = opening(net, 'r', [[0.800, 0.490], [0.60, 0.515], [0.40, 0.540]], [[0.800, 0.655], [0.60, 0.640], [0.40, 0.600]], 0.05); holes.push(o); sweep(L, net, outline(net, o, 10), [[0, 0], [0.004, 0.003, K.paint], [0.010, 0.05, K.trim]]); panel(L, net, span(o.a, o.b, 6, false, o.knots), o.lo, o.hi, 1, K.trim, { off: -0.05 }); if (hi) for (const v of [0.25, 0.5, 0.75]) panel(L, net, span(lerp(o.a, o.b, 0.04), lerp(o.a, o.b, 0.92), 6), (s) => lerp(o.lo(s), o.hi(s), v - 0.03), (s) => lerp(o.lo(s), o.hi(s), v + 0.03), 1, K.gloss, { off: -0.018 });
  const dif = opening(net, 'r', [[0.775, 0.275], [0.70, 0.250], [0, 0.250]], [[0.775, 0.345], [0.70, 0.430], [0, 0.430]], 0.05); holes.push(dif); sweep(L, net, outline(net, dif, hi ? 22 : 10), [[0, 0], [0.005, 0.005, K.paint], [0.012, 0.014, K.gloss], [0.018, 0.07, K.trim]]); panel(L, net, span(dif.a, dif.b, hi ? 14 : 7, false, dif.knots), dif.lo, dif.hi, 2, K.trim, { off: -0.07 });
  if (!kit.rearBumper) for (const x of hi ? [0.08, 0.22, 0.36] : [0.15, 0.36]) L.rbox(x, 0.315, f.rearZ(x, 0.33) + 0.075, 0.012, 0.17, 0.14, 0.004, K.gloss, { seg: 1 });
  f.nameR = [-0.55, 0.690, f.rearZ(0.55, 0.690) - 0.006]; f.nameLean = 0.012;
}

/** Lâminas pretas sobre o vidro do motor e na tampa que abre. */
function louvers(c) {
  const { L, cab, hi, mid } = c; if (!mid) return; const C = c.D.cabS, gI = cab.I, gJ = cab.J, n = hi ? 12 : 5, m = hi ? 4 : 2;
  for (let k = 0; k < m; k++) { const t = lerp(0.35, gJ - 0.45, (k + 0.5) / m), h = ((gJ - 0.8) / m) * 0.30; panel(L, cab, span(C.C1 + 0.10, gI, n), t - h, t + h, 1, K.trim, { off: (u, v) => 0.006 + 0.022 * (1 - v) }); }
  const G = c.HL || L, d = c.deck; for (let k = 0; k < m; k++) { const v0 = 0.08 + k * (0.5 / m), v1 = v0 + (0.5 / m) * 0.62; sheet(G, d, hi ? 8 : 4, 1, K.trim, { sub: [0, 0.70 - 0.05 * k, v0, v1], off: 0.006 }); }
}
