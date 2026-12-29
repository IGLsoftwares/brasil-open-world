/**
 * Ford Mustang GT 5.0 (geração S550) — ficha de desenho em tamanho real: 4,784 m × 1,916 m × 1,381 m,
 * entre-eixos de 2,72 m. Modelado do zero por medidas; capô longo com dois vincos, grade trapezoidal,
 * faróis estreitos com três filetes, traseira alta e lanternas em três barras verticais.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, outline, panel, span, sweep, sheet } from './Surface.js';
import { blade } from './HeroKit.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };

/** Seções da lateral: z e nove pontos [x, y] da soleira até a borda do capô/janela. */
const SIDE = [
  [1.72, [0.855, 0.165], [0.872, 0.185], [0.895, 0.32], [0.906, 0.50], [0.901, 0.64], [0.884, 0.742], [0.845, 0.812], [0.765, 0.852], [0.640, 0.866]],
  [1.55, [0.862, 0.16], [0.880, 0.178], [0.908, 0.32], [0.922, 0.51], [0.922, 0.665], [0.910, 0.778], [0.870, 0.850], [0.788, 0.888], [0.655, 0.898]],
  [1.36, [0.862, 0.155], [0.884, 0.175], [0.914, 0.32], [0.930, 0.52], [0.933, 0.685], [0.923, 0.805], [0.884, 0.878], [0.802, 0.916], [0.668, 0.926]],
  [1.15, [0.858, 0.155], [0.884, 0.175], [0.912, 0.32], [0.927, 0.52], [0.931, 0.695], [0.922, 0.820], [0.886, 0.893], [0.806, 0.932], [0.680, 0.942]],
  [0.94, [0.853, 0.155], [0.880, 0.175], [0.902, 0.32], [0.909, 0.52], [0.915, 0.705], [0.911, 0.832], [0.878, 0.906], [0.806, 0.946], [0.692, 0.956]],
  [0.55, [0.850, 0.15], [0.878, 0.17], [0.892, 0.31], [0.884, 0.50], [0.898, 0.71], [0.903, 0.848], [0.876, 0.923], [0.812, 0.961], [0.735, 0.971]],
  [0.10, [0.852, 0.15], [0.880, 0.17], [0.892, 0.31], [0.878, 0.49], [0.899, 0.71], [0.908, 0.861], [0.884, 0.938], [0.824, 0.975], [0.756, 0.984]],
  [-0.40, [0.855, 0.15], [0.884, 0.17], [0.898, 0.31], [0.888, 0.49], [0.910, 0.72], [0.921, 0.876], [0.898, 0.953], [0.834, 0.991], [0.762, 1.000]],
  [-0.78, [0.862, 0.15], [0.892, 0.17], [0.912, 0.32], [0.913, 0.51], [0.932, 0.73], [0.943, 0.892], [0.921, 0.969], [0.852, 1.006], [0.760, 1.015]],
  [-1.00, [0.868, 0.155], [0.900, 0.175], [0.927, 0.32], [0.939, 0.52], [0.953, 0.74], [0.958, 0.906], [0.940, 0.982], [0.872, 1.019], [0.750, 1.029]],
  [-1.18, [0.870, 0.155], [0.905, 0.175], [0.935, 0.32], [0.952, 0.52], [0.963, 0.745], [0.965, 0.914], [0.947, 0.990], [0.876, 1.030], [0.728, 1.041]],
  [-1.36, [0.870, 0.155], [0.905, 0.175], [0.937, 0.32], [0.955, 0.52], [0.965, 0.745], [0.966, 0.918], [0.948, 0.997], [0.876, 1.038], [0.708, 1.050]],
  [-1.60, [0.866, 0.17], [0.900, 0.19], [0.930, 0.33], [0.948, 0.53], [0.957, 0.745], [0.957, 0.916], [0.938, 0.999], [0.866, 1.044], [0.692, 1.058]],
  [-1.84, [0.850, 0.20], [0.885, 0.22], [0.915, 0.35], [0.933, 0.54], [0.940, 0.735], [0.938, 0.900], [0.918, 0.992], [0.850, 1.046], [0.676, 1.062]],
];
/** Frente: x fixo e nove pontos [z, y]; cantos com [x, y, z]. */
const FRONT = [
  [0, [2.20, 0.16], [2.258, 0.18], [2.292, 0.29], [2.302, 0.43], [2.314, 0.56], [2.328, 0.680], [2.305, 0.768], [2.225, 0.808], [2.11, 0.826]],
  [0.30, [2.19, 0.16], [2.248, 0.18], [2.281, 0.29], [2.291, 0.43], [2.302, 0.56], [2.314, 0.680], [2.290, 0.767], [2.208, 0.807], [2.09, 0.826]],
  [0.58, [2.13, 0.16], [2.192, 0.18], [2.226, 0.29], [2.236, 0.43], [2.243, 0.56], [2.246, 0.676], [2.212, 0.760], [2.130, 0.802], [2.02, 0.824]],
];
const CORNER_F = [
  [[0.73, 0.16, 2.00], [0.768, 0.18, 2.070], [0.795, 0.29, 2.108], [0.806, 0.43, 2.114], [0.803, 0.56, 2.104], [0.787, 0.676, 2.068], [0.752, 0.756, 1.995], [0.70, 0.802, 1.915], [0.62, 0.824, 1.86]],
  [[0.81, 0.165, 1.86], [0.848, 0.185, 1.905], [0.875, 0.305, 1.928], [0.886, 0.465, 1.928], [0.880, 0.60, 1.905], [0.858, 0.710, 1.866], [0.812, 0.784, 1.825], [0.738, 0.828, 1.795], [0.63, 0.845, 1.775]],
];
const CORNER_R = [
  [[0.80, 0.23, -2.05], [0.835, 0.25, -2.07], [0.873, 0.38, -2.10], [0.894, 0.55, -2.115], [0.899, 0.70, -2.105], [0.896, 0.845, -2.085], [0.878, 0.972, -2.075], [0.815, 1.046, -2.07], [0.655, 1.065, -2.04]],
  [[0.74, 0.25, -2.24], [0.775, 0.27, -2.285], [0.812, 0.40, -2.340], [0.834, 0.56, -2.362], [0.836, 0.69, -2.345], [0.830, 0.805, -2.290], [0.814, 0.955, -2.285], [0.762, 1.052, -2.300], [0.635, 1.068, -2.22]],
];
const REAR = [
  [0.58, [-2.31, 0.26], [-2.370, 0.28], [-2.432, 0.41], [-2.456, 0.57], [-2.438, 0.695], [-2.365, 0.798], [-2.362, 0.955], [-2.392, 1.058], [-2.29, 1.071]],
  [0.30, [-2.33, 0.26], [-2.392, 0.28], [-2.458, 0.41], [-2.484, 0.57], [-2.465, 0.695], [-2.388, 0.798], [-2.386, 0.955], [-2.418, 1.060], [-2.31, 1.073]],
  [0, [-2.335, 0.26], [-2.398, 0.28], [-2.466, 0.41], [-2.492, 0.57], [-2.473, 0.695], [-2.395, 0.798], [-2.393, 0.955], [-2.425, 1.060], [-2.315, 1.073]],
];
/** Cabine: base, dois pontos do vidro e borda do teto, do centro do para-brisa ao centro do vidro traseiro. */
const CABIN = [
  [[0.000, 0.982, 0.80], [0, 1.108, 0.53], [0, 1.232, 0.245], [0, 1.345, -0.04]],
  [[0.350, 0.982, 0.775], [0.345, 1.106, 0.508], [0.332, 1.229, 0.228], [0.315, 1.340, -0.052]],
  [[0.600, 0.978, 0.685], [0.575, 1.101, 0.432], [0.543, 1.222, 0.165], [0.503, 1.329, -0.095]],
  [[0.690, 0.972, 0.575], [0.672, 1.094, 0.335], [0.632, 1.214, 0.09], [0.582, 1.313, -0.15]],
  [[0.722, 0.976, 0.36], [0.712, 1.092, 0.175], [0.668, 1.210, -0.025], [0.612, 1.307, -0.235]],
  [[0.738, 0.985, -0.06], [0.733, 1.095, -0.17], [0.690, 1.209, -0.29], [0.628, 1.310, -0.42]],
  [[0.745, 0.998, -0.55], [0.738, 1.101, -0.59], [0.692, 1.205, -0.64], [0.625, 1.300, -0.71]],
  [[0.738, 1.012, -0.98], [0.722, 1.103, -0.945], [0.668, 1.190, -0.925], [0.602, 1.273, -0.925]],
  [[0.715, 1.028, -1.34], [0.685, 1.105, -1.23], [0.625, 1.180, -1.14], [0.558, 1.250, -1.065]],
  [[0.640, 1.045, -1.62], [0.600, 1.112, -1.43], [0.543, 1.178, -1.27], [0.483, 1.243, -1.135]],
  [[0.430, 1.060, -1.76], [0.397, 1.122, -1.54], [0.362, 1.188, -1.34], [0.328, 1.252, -1.175]],
  [[0.000, 1.066, -1.80], [0, 1.129, -1.57], [0, 1.197, -1.36], [0, 1.263, -1.19]],
];

export const mustang = {
  crease: { t: { 1: 0.5, 5: 0.55, 6: 0.35, 7: 0.45 }, s: { 3: 0.35, 20: 0.6 } },
  arch: 0.385, cowlZ: 0.685, deckZ: -1.59, beltY: 0.985, sillY: 0.155, xF: 0.79, xR: 0.82, lowR: 0.26, tipR: 0.052, deckW: 0.72,
  side: { z0: 1.68, z1: -1.80 }, door: { z0: 0.60, z1: -0.74, y: 0.225 }, roofPeak: [0.36, 1.381],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.1, C0: 8.12, C1: 9.32, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'mustang', rim: 0.705, spokes: 5, fork: 0.20, dish: 0.03, face0: [0.40, 0.41, 0.43, 0.24, 1] },
  shape: { doors: 2, seats: 4, head: 'led' }, cover: [0.03, 0.03, 0.035],
  lip: { y: 0.172, x: 0.70, stock: [0.02, 0.150, 0.024, K.gloss, 1.0] }, sill: [0.014, 0.06, K.gloss],
  exhaust: [[0.625, 0.315, -2.325]],
  mirror: { x: 0.945, y: 1.065, z: 0.36, w: 0.20, h: 0.135, d: 0.125, fx: 0.748, fy: 0.990, fz: 0.40 },
  hood: {
    s: 2.0, zc: 0.545, gap: 0.045, crown: 0.012,
    /** Domo central entre dois vincos que abrem em direção ao para-brisa. */
    relief: (x, z, u) => { const t = clamp((z - 0.8) / 1.3, 0, 1), w = lerp(0.44, 0.30, t), e = sm(0, 0.12, u < 1 ? 1 - u : 0) * sm(2.14, 1.75, z); return e * (0.016 * (1 - sm(w - 0.02, w + 0.025, x)) + 0.007 * Math.exp(-(((x - w + 0.03) / 0.035) ** 2))); },
  },
  deck: { z: -1.59, s: 9.35, sr: 20.0, crown: 0.0, relief: (x, z, u, v) => -0.006 * sm(0.2, 0.6, v) * (1 - sm(0.75, 1, v)) * (1 - u ** 4) },
  net(kit) {
    const wd = [0, 0.04, 0.075][kit.fenders || 0], g = (z) => Math.exp(-(((z - 1.36) / 0.46) ** 6)) + Math.exp(-(((z + 1.36) / 0.48) ** 6)), wj = [0.7, 1, 1, 1, 1, 0.9, 0.6, 0.25, 0];
    const mouth = kit.frontBumper === 3 ? 0.012 : 0;
    return [...FRONT.map(([x, ...r]) => r.map(([z, y], j) => [x, y, z + (j > 0 && j < 4 ? mouth : 0)])), ...CORNER_F, ...SIDE.map(([z, ...r]) => r.map(([x, y], j) => [x + wd * g(z) * wj[j], y, z])), ...CORNER_R, ...REAR.map(([x, ...r]) => r.map(([z, y]) => [x, y, z]))];
  },
  cabin: () => CABIN,
  /** Vidro da porta comprido e janelinha traseira que fecha em ponta. */
  window: () => ({ lo: (s) => (s < 7.0 ? 0.1 : lerp(0.1, 1.1, ((s - 7.0) / 1.12) ** 1.8)), hi: (s) => (s < 6.5 ? 2.78 : lerp(2.78, 1.1, ((s - 6.5) / 1.62) ** 1.4)), knots: [6.5, 7.0, 7.6], frame: 0.12 }),

  details(c) { front(c); side(c); rear(c); },
  /** Aerofólio baixo de fábrica, sobre a borda da tampa. */
  wing(c) {
    const { B, hi, mid } = c, w = 0.70, y = (x) => 1.122 - 0.026 * Math.abs(x / w) ** 3, z = (x) => -2.30 + 0.075 * (x / w) ** 2; blade(B, w, 0.17, 0.016, 0.10, y, z, K.paint, hi ? 24 : 10, hi ? 12 : 6);
    if (mid) for (const x of [0.56]) B.rbox(x, 1.09, -2.255, 0.05, 0.06, 0.09, 0.012, K.paint, { mirror: true, seg: 1 });
  },
};

function front(c) {
  const { net, L, hi, mid, holes, f, kit, GL } = c, big = kit.frontBumper === 3, J = net.J;
  const grille = opening(net, 'f', [[0, 0.468], [0.47, 0.468], [0.575, 0.565]], [[0, 0.722], [0.505, 0.722], [0.575, 0.672]], mid ? 0.05 : 0.3);
  const low = opening(net, 'f', [[0, big ? 0.198 : 0.218], [0.56, big ? 0.198 : 0.218], [0.625, 0.265]], [[0, 0.372], [0.50, 0.372], [0.625, 0.305]], mid ? 0.05 : 0.3);
  const fog = opening(net, 'f', [[0.655, 0.285], [0.785, 0.305]], [[0.655, 0.355], [0.785, 0.435]], 0.05);
  // farol estreito, com a "sobrancelha" do capô descendo sobre ele
  const lamp = opening(net, 'f', [[0.608, 0.628], [0.72, 0.622], [0.782, 0.632], [1.96, 0.668, 's'], [1.86, 0.728, 's']], [[0.608, 0.705], [0.68, 0.732], [0.755, 0.738], [1.96, 0.752, 's'], [1.86, 0.752, 's']], 0.045);
  f.badgeR = [0, 0.885, f.rearZ(0, 0.885) - 0.006];
  if (!mid) { const S = (h, n) => span(h.a, h.b, n); for (const h of [grille, low]) panel(L, net, S(h, 4), h.lo, h.hi, 1, K.trim, { off: 0.03 }); panel(L, net, S(lamp, 4), lamp.lo, lamp.hi, 1, K.head, { off: 0.024 }); f.badgeF = null; f.plateF = [0, 0.42, f.frontZ(0, 0.42) + 0.016]; return; }
  holes.push(grille, low, fog, lamp);
  // grade: moldura preta, túnel e colmeia recuada
  for (const [h, d] of [[grille, 0.06], [low, 0.075]]) { sweep(L, net, outline(net, h, hi ? 20 : 10), [[0, 0], [0.005, 0.004, K.paint], [0.014, 0.012, K.gloss], [0.02, d, K.trim]]); panel(L, net, span(h.a, h.b, hi ? 14 : 6, false, h.knots), h.lo, h.hi, 2, K.trim, { off: -d }); }
  const rows = (h, y0, y1, n, off) => { for (let k = 1; k < n; k++) { const y = lerp(y0, y1, k / n); let e = h.b; for (let i = 0; i < 40 && !(h.lo(e) < net.ty(e, y) - 0.02 && h.hi(e) > net.ty(e, y) + 0.02); i++) e -= h.b / 40; panel(L, net, span(0, e, hi ? 12 : 5), (s) => net.ty(s, y - 0.0045), (s) => net.ty(s, y + 0.0045), 1, K.gloss, { off }); } };
  rows(grille, 0.468, 0.722, hi ? 9 : 5, -0.026); rows(low, 0.218, 0.372, hi ? 6 : 3, -0.03);
  if (hi) for (const [h, n, tm] of [[grille, 14, 4], [low, 14, 2]]) for (let k = 1; k < n; k++) { const x = k * 0.042, s = net.sx(x, net.T(tm)); if (s > h.b - 0.05) break; panel(L, net, [net.sx(x - 0.003, net.T(tm)), net.sx(x + 0.003, net.T(tm))], (q) => h.lo(q) + 0.02, (q) => h.hi(q) - 0.02, 1, K.gloss, { off: -0.03 }); }
  // farol de neblina em moldura preta
  sweep(L, net, outline(net, fog, 6), [[0, 0], [0.004, 0.003, K.paint], [0.008, 0.04, K.gloss]]); panel(L, net, span(fog.a, fog.b, 3), fog.lo, fog.hi, 1, K.trim, { off: -0.04 }); { const s = (u) => lerp(fog.a, fog.b, u); panel(L, net, span(s(0.18), s(0.82), 4), (q) => net.ty(q, 0.318), (q) => net.ty(q, 0.348), 1, K.head, { off: -0.012 }); }
  // farol: fundo, projetor e os três filetes
  sweep(L, net, outline(net, lamp, hi ? 28 : 14), [[0, 0], [0.003, 0.003, K.paint], [0.006, 0.012, K.gloss], [0.010, 0.04, K.gloss]]); const SL = span(lamp.a, lamp.b, hi ? 24 : 12, false, lamp.knots); panel(L, net, SL, lamp.lo, lamp.hi, 2, K.gloss, { off: -0.04 });
  const cell = (u0, u1, v0, v1, k, off, sk = 0) => { const a = lerp(lamp.a, lamp.b, u0), b = lerp(lamp.a, lamp.b, u1), at = (v) => (s) => lerp(lamp.lo(s), lamp.hi(s), v); void sk; panel(L, net, span(a, b, 3), at(v0), at(v1), 1, k, { off }); };
  for (let k = 0; k < 3; k++) cell(0.60 + k * 0.105, 0.655 + k * 0.105, 0.10, 0.92, K.head, -0.008); cell(0.02, 0.56, 0.86, 0.97, K.chrome, -0.02); cell(0.03, 0.56, 0.04, 0.14, K.signal, -0.018);
  for (const [u, r] of [[0.17, 0.034], [0.42, 0.034]]) { const s = lerp(lamp.a, lamp.b, u), t = lerp(lamp.lo(s), lamp.hi(s), 0.52), p = net.p(s, t), n = net.n(s, t), d = [n[0] * 0.45, n[1] * 0.3, 1], l = Math.hypot(...d), dir = d.map((x) => x / l), rot = [-Math.asin(dir[1]), Math.atan2(dir[0], dir[2]), 0], o = 0.03; L.lathe(p[0] - n[0] * o, p[1] - n[1] * o, p[2] - n[2] * o, [[-0.015, r * 1.12], [0.008, r * 1.12], [0.012, r * 1.02], [0.004, r * 0.92], [0.012, r * 0.72], [0.018, r * 0.4], [0.02, 0.001]], hi ? 20 : 10, K.chrome, { axis: 'z', rot, kinds: [K.gloss, K.chrome, K.chrome, K.head, K.head, K.head] }); }
  panel(GL, net, SL, lamp.lo, lamp.hi, hi ? 3 : 1, K.glass, { off: -0.0005 });
  // recorte do capô e saídas de ar
  { const s = net.S(2.9); c.hoodFrom = s; c.seams.push(['f', [[0, 0.752], [0.30, 0.752], [0.545, 0.752]], 0.005], ['st', [0, 0.25, 0.5, 0.75, 1].map((k) => [s, lerp(J - 0.02, lamp.hi(s), k)]), 0.006]); }
  if (hi) { const g = c.hood, at = (u, v) => [lerp(0.30 + 0.05 * v, 0.50 - 0.01 * v, u), lerp(0.60, 0.50, v)], d = (u, v) => g(...at(u, v)); d.n = (u, v) => g.n(...at(u, v)); sheet(c.HL || L, d, 6, 6, K.trim, { off: 0.0035 }); }
  f.badgeF = [0, 0.595, f.frontZ(0, 0.595) - 0.012]; f.badgeScale = 1.15; f.plateF = [0, 0.418, f.frontZ(0, 0.418) + 0.016];
}

function side(c) {
  const { net, L, hi, mid, holes } = c; if (!mid) return; void L; void holes;
  const D = c.D.door, S = c.seams; if (!hi) return;
  S.push(['s', [[D.z0, 0.950], [D.z0 + 0.004, 0.72], [D.z0 - 0.03, 0.37], [D.z0 - 0.09, D.y], [D.z1 + 0.10, D.y], [D.z1 + 0.012, 0.40], [D.z1 - 0.05, 0.72], [D.z1 - 0.02, 0.995]], 0.007]);
  // vinco inferior que sobe para a roda traseira
  S.push(['s', [[0.50, 0.335], [-0.20, 0.345], [-0.62, 0.40], [-0.90, 0.52]], 0.004]); S.push(['s', [[1.74, 0.56], [1.83, 0.585], [1.90, 0.615]], 0.005]);
  const a = net.loc('s', -0.42, 0.835), b = net.loc('s', -0.64, 0.845), y = (s) => lerp(0.835, 0.845, (s - a[0]) / (b[0] - a[0])); panel(c.DL, net, span(a[0], b[0], 6), (s) => net.ty(s, y(s) - 0.018), (s) => net.ty(s, y(s) + 0.018), 2, K.gloss, { off: 0.0012 }); panel(c.DL, net, span(a[0], b[0], 8), (s) => net.ty(s, y(s) - 0.011), (s) => net.ty(s, y(s) + 0.013), 2, K.paint, { off: (u, v) => 0.004 + 0.02 * Math.sin(Math.PI * v) * Math.min(1, 5 * Math.min(u, 1 - u)) });
}

function rear(c) {
  const { net, L, hi, mid, holes, f, kit } = c, I = net.I, bar = (x0, x1, y0, y1, k, off = 0.003, n = 5, sl = 0) => { const m = (y0 + y1) / 2; panel(L, net, span(net.loc('r', x1, m)[0], x0 > 0 ? net.loc('r', x0, m)[0] : I, n), (s) => net.ty(s, y0), (s) => net.ty(s, y1), 1, k, { off }); void sl; };
  f.plateR = [0, 0.612, f.rearZ(0, 0.612) - 0.006]; const X = [[0.765, 0.822], [0.672, 0.730], [0.578, 0.636]];
  if (!mid) { bar(0, 0.835, 0.812, 0.965, K.gloss, 0.012, 5); for (const [a, b] of X) bar(a, b, 0.825, 0.955, K.brake, 0.02, 1); bar(0, 0.72, 0.285, 0.38, K.trim, 0.02, 4); return; }
  // painel preto de lanterna a lanterna, com três barras verticais de cada lado
  const pan = opening(net, 'r', [[0.840, 0.815], [0.55, 0.805], [0, 0.805]], [[0.840, 0.962], [0.55, 0.972], [0, 0.972]], 0.05); holes.push(pan);
  sweep(L, net, outline(net, pan, hi ? 20 : 10), [[0, 0], [0.004, 0.004, K.paint], [0.010, 0.022, K.gloss]]); panel(L, net, span(pan.a, pan.b, hi ? 18 : 9, false, pan.knots), pan.lo, pan.hi, 2, K.gloss, { off: -0.022 });
  for (const [a, b] of X) { bar(a - 0.008, b + 0.008, 0.822, 0.957, K.trim, -0.014, 2); const s0 = net.loc('r', b, 0.89)[0], s1 = net.loc('r', a, 0.89)[0]; panel(L, net, span(s0, s1, hi ? 6 : 2), (s) => net.ty(s, 0.830), (s) => net.ty(s, 0.949), hi ? 4 : 1, K.brake, { off: hi ? (u, v) => -0.006 + 0.012 * Math.sqrt(Math.max(0, Math.sin(Math.PI * u))) * Math.min(1, 6 * Math.min(v, 1 - v)) : 0.004 }); }
  bar(0.480, 0.545, 0.828, 0.852, K.reverse, -0.012, 2);
  // nicho da placa
  const plate = opening(net, 'r', [[0.272, 0.555], [0.245, 0.528], [0, 0.528]], [[0.272, 0.672], [0.245, 0.692], [0, 0.692]], 0.05); holes.push(plate); sweep(L, net, outline(net, plate, 8), [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.026, K.gloss]]); panel(L, net, span(plate.a, plate.b, 4), plate.lo, plate.hi, 1, K.trim, { off: -0.026 }); f.plateR = [0, 0.610, f.rearZ(0, 0.610) + 0.016];
  // saia preta com difusor e as duas saídas de escape
  const dif = opening(net, 'r', [[0.77, 0.300], [0.72, 0.275], [0, 0.275]], [[0.77, 0.345], [0.735, 0.392], [0.46, 0.392], [0.40, 0.432], [0, 0.432]], 0.05); holes.push(dif);
  sweep(L, net, outline(net, dif, hi ? 22 : 10), [[0, 0], [0.005, 0.005, K.paint], [0.012, 0.014, K.gloss], [0.018, 0.05, K.trim]]); panel(L, net, span(dif.a, dif.b, hi ? 14 : 7, false, dif.knots), dif.lo, dif.hi, 2, K.trim, { off: -0.05 });
  if (!kit.rearBumper) for (const x of hi ? [0.06, 0.18, 0.30] : [0.12, 0.3]) { const z = f.rearZ(x, 0.35) + 0.05; L.rbox(x, 0.345, z, 0.012, 0.13, 0.10, 0.004, K.gloss, { seg: 1 }); }
  bar(0.755, 0.815, 0.470, 0.490, K.brake);
  c.seams.push(['r', [[0.83, 0.772], [0.55, 0.768], [0, 0.768]], 0.006], ['s', [[-1.80, 0.72], [-2.02, 0.745], [-2.18, 0.765]], 0.006]);
  f.badgeScale = 1.15; f.nameR = [-0.34, 0.885, f.rearZ(0.34, 0.885) - 0.005]; f.nameLean = 0;
}
