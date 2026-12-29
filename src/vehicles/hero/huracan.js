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
  [1.67, [0.855, 0.12], [0.884, 0.137], [0.905, 0.235], [0.917, 0.385], [0.918, 0.520], [0.908, 0.600], [0.868, 0.668], [0.772, 0.701], [0.572, 0.704]],
  [1.49, [0.866, 0.115], [0.893, 0.132], [0.922, 0.24], [0.937, 0.395], [0.940, 0.545], [0.928, 0.634], [0.887, 0.706], [0.792, 0.742], [0.590, 0.737]],
  [1.31, [0.868, 0.11], [0.895, 0.127], [0.927, 0.24], [0.944, 0.41], [0.948, 0.565], [0.936, 0.660], [0.897, 0.738], [0.804, 0.775], [0.608, 0.767]],
  [1.10, [0.862, 0.11], [0.891, 0.127], [0.918, 0.235], [0.932, 0.41], [0.939, 0.575], [0.931, 0.680], [0.898, 0.761], [0.811, 0.800], [0.632, 0.792]],
  [0.90, [0.855, 0.11], [0.888, 0.127], [0.908, 0.23], [0.894, 0.395], [0.908, 0.560], [0.918, 0.676], [0.890, 0.768], [0.811, 0.814], [0.662, 0.812]],
  [0.50, [0.848, 0.105], [0.886, 0.122], [0.902, 0.215], [0.852, 0.360], [0.882, 0.556], [0.910, 0.695], [0.880, 0.787], [0.806, 0.834], [0.718, 0.840]],
  [0.05, [0.852, 0.105], [0.891, 0.122], [0.906, 0.222], [0.843, 0.372], [0.882, 0.574], [0.919, 0.716], [0.888, 0.809], [0.816, 0.856], [0.737, 0.863]],
  [-0.40, [0.858, 0.105], [0.897, 0.122], [0.914, 0.232], [0.857, 0.39], [0.903, 0.600], [0.942, 0.743], [0.909, 0.838], [0.834, 0.884], [0.742, 0.888]],
  [-0.70, [0.866, 0.11], [0.904, 0.127], [0.918, 0.24], [0.904, 0.415], [0.932, 0.618], [0.953, 0.761], [0.922, 0.861], [0.852, 0.908], [0.736, 0.906]],
  [-0.92, [0.872, 0.11], [0.909, 0.127], [0.929, 0.245], [0.938, 0.43], [0.955, 0.630], [0.960, 0.772], [0.934, 0.874], [0.862, 0.920], [0.722, 0.914]],
  [-1.12, [0.872, 0.11], [0.910, 0.127], [0.933, 0.25], [0.949, 0.44], [0.962, 0.638], [0.963, 0.777], [0.937, 0.880], [0.864, 0.926], [0.712, 0.917]],
  [-1.31, [0.872, 0.115], [0.909, 0.132], [0.933, 0.255], [0.950, 0.45], [0.963, 0.640], [0.961, 0.776], [0.934, 0.878], [0.862, 0.924], [0.704, 0.915]],
  [-1.50, [0.866, 0.13], [0.902, 0.147], [0.924, 0.265], [0.942, 0.455], [0.953, 0.638], [0.949, 0.768], [0.920, 0.866], [0.850, 0.911], [0.694, 0.905]],
  [-1.69, [0.852, 0.155], [0.886, 0.172], [0.916, 0.29], [0.926, 0.465], [0.935, 0.634], [0.927, 0.754], [0.904, 0.845], [0.828, 0.891], [0.682, 0.892]],
];
/** Frente: do eixo do carro até o canto, [x, y, z]. A quinta coluna é a aresta do bico: embaixo dela a frente recua. */
const FRONT = [
  [[0, 0.115, 2.16], [0, 0.130, 2.268], [0, 0.22, 2.254], [0, 0.325, 2.250], [0, 0.420, 2.312], [0, 0.492, 2.240], [0, 0.545, 2.130], [0, 0.580, 2.015], [0, 0.610, 1.900]],
  [[0.27, 0.115, 2.145], [0.27, 0.130, 2.255], [0.27, 0.22, 2.241], [0.27, 0.328, 2.236], [0.27, 0.428, 2.296], [0.262, 0.499, 2.225], [0.25, 0.551, 2.118], [0.235, 0.585, 2.005], [0.215, 0.614, 1.890]],
  [[0.54, 0.115, 2.085], [0.552, 0.131, 2.196], [0.552, 0.22, 2.184], [0.55, 0.335, 2.178], [0.545, 0.446, 2.228], [0.532, 0.514, 2.162], [0.505, 0.564, 2.066], [0.470, 0.597, 1.965], [0.420, 0.622, 1.865]],
  [[0.742, 0.116, 1.965], [0.772, 0.133, 2.045], [0.775, 0.225, 2.044], [0.775, 0.350, 2.044], [0.776, 0.468, 2.070], [0.762, 0.536, 2.012], [0.722, 0.586, 1.936], [0.645, 0.621, 1.860], [0.500, 0.647, 1.790]],
  [[0.805, 0.118, 1.82], [0.834, 0.135, 1.862], [0.852, 0.23, 1.872], [0.865, 0.366, 1.878], [0.872, 0.494, 1.884], [0.861, 0.566, 1.846], [0.822, 0.625, 1.792], [0.727, 0.661, 1.742], [0.545, 0.675, 1.715]],
];
/** Traseira, do canto até o eixo do carro: lábio em cima, faixa preta recuada e para-choque saliente. */
const REAR = [
  [[0.800, 0.20, -1.84], [0.834, 0.217, -1.862], [0.866, 0.335, -1.890], [0.885, 0.485, -1.905], [0.889, 0.630, -1.908], [0.878, 0.736, -1.893], [0.853, 0.815, -1.884], [0.790, 0.868, -1.882], [0.655, 0.877, -1.850]],
  [[0.730, 0.225, -1.96], [0.762, 0.242, -2.000], [0.790, 0.355, -2.040], [0.803, 0.500, -2.058], [0.804, 0.636, -2.052], [0.792, 0.722, -2.012], [0.776, 0.794, -2.016], [0.732, 0.858, -2.038], [0.620, 0.870, -1.985]],
  [[0.550, 0.235, -2.02], [0.565, 0.252, -2.072], [0.575, 0.365, -2.120], [0.580, 0.510, -2.140], [0.580, 0.640, -2.130], [0.575, 0.718, -2.080], [0.570, 0.788, -2.088], [0.555, 0.855, -2.112], [0.510, 0.870, -2.035]],
  [[0.280, 0.235, -2.035], [0.290, 0.252, -2.088], [0.295, 0.365, -2.138], [0.300, 0.512, -2.158], [0.300, 0.641, -2.148], [0.300, 0.717, -2.096], [0.300, 0.787, -2.104], [0.290, 0.855, -2.128], [0.270, 0.871, -2.050]],
  [[0, 0.235, -2.04], [0, 0.252, -2.094], [0, 0.365, -2.144], [0, 0.512, -2.164], [0, 0.641, -2.154], [0, 0.717, -2.102], [0, 0.787, -2.110], [0, 0.855, -2.134], [0, 0.871, -2.055]],
];
/** Cabine: base, dois pontos do vidro e borda do teto; a última parte é o vidro sobre o motor. */
const CABIN = [
  [[0.000, 0.842, 1.03], [0, 0.944, 0.720], [0, 1.045, 0.410], [0, 1.137, 0.110]],
  [[0.350, 0.840, 1.005], [0.345, 0.941, 0.695], [0.330, 1.042, 0.390], [0.310, 1.134, 0.095]],
  [[0.590, 0.834, 0.910], [0.565, 0.934, 0.620], [0.532, 1.033, 0.325], [0.490, 1.123, 0.040]],
  [[0.672, 0.826, 0.790], [0.650, 0.926, 0.510], [0.608, 1.024, 0.235], [0.560, 1.109, -0.025]],
  [[0.700, 0.832, 0.570], [0.686, 0.928, 0.355], [0.638, 1.022, 0.120], [0.584, 1.103, -0.115]],
  [[0.718, 0.850, 0.180], [0.706, 0.938, 0.055], [0.652, 1.026, -0.095], [0.594, 1.103, -0.245]],
  [[0.724, 0.876, -0.220], [0.709, 0.951, -0.285], [0.652, 1.026, -0.365], [0.590, 1.093, -0.450]],
  [[0.700, 0.896, -0.560], [0.688, 0.957, -0.555], [0.630, 1.017, -0.565], [0.568, 1.071, -0.590]],
  [[0.680, 0.911, -0.980], [0.640, 0.958, -0.870], [0.584, 1.003, -0.775], [0.528, 1.045, -0.695]],
  [[0.600, 0.916, -1.290], [0.558, 0.960, -1.100], [0.508, 1.003, -0.915], [0.456, 1.044, -0.745]],
  [[0.395, 0.920, -1.390], [0.370, 0.967, -1.170], [0.342, 1.011, -0.960], [0.308, 1.053, -0.775]],
  [[0.000, 0.922, -1.420], [0, 0.970, -1.195], [0, 1.016, -0.975], [0, 1.060, -0.785]],
];
/** Coordenada (s, t) do ponto da lataria visto de cima em (x, z): serve para os faróis, que ficam deitados sobre o bico. */
function above(net, x, z, s = 3, t = net.T(6)) { for (let k = 0; k < 30; k++) { const e = 1e-3, p = net.p(s, t), a = net.p(s + e, t), b = net.p(s, t + e), xs = (a[0] - p[0]) / e, zs = (a[2] - p[2]) / e, xt = (b[0] - p[0]) / e, zt = (b[2] - p[2]) / e, D = xs * zt - xt * zs || 1e-9, dx = x - p[0], dz = z - p[2]; s = clamp(s + clamp((dx * zt - dz * xt) / D, -0.8, 0.8), 0, net.S(9)); t = clamp(t + clamp((dz * xs - dx * zs) / D, -0.8, 0.8), net.T(4), net.J); } return [s, t]; }
/** Abertura a partir de pontos (s, t): borda de baixo e de cima, na ordem de s. */
function cutout(low, high) { const at = (P) => (s) => { let k = 0; while (k < P.length - 2 && P[k + 1][0] < s) k++; const [a, b] = P[k], [c, d] = P[k + 1]; return lerp(b, d, clamp((s - a) / (c - a || 1e-9), 0, 1)); }; return { a: Math.min(low[0][0], high[0][0]), b: Math.max(low[low.length - 1][0], high[high.length - 1][0]), lo: at(low), hi: at(high), knots: [...low, ...high].slice(1, -1).map((p) => p[0]) }; }
/** Filete reto ou quebrado sobre a lataria, a uma profundidade d. */
const line = (c, view, pts, w, k, d) => sweep(c.L, c.net, { pts: c.net.path(view, pts, 0.03), open: true, noSnap: true }, [[-w / 2, d], [w / 2, d, k]]);

export const huracan = {
  midEngine: true,
  crease: { t: { 1: 0.6, 2: 0.5, 4: 0.72, 5: 0.82, 6: 0.45, 7: 0.74 }, s: { 3: 0.6, 20: 0.7 } },
  arch: 0.372, cowlZ: 0.89, deckZ: -1.25, bayZ: -0.80, beltY: 0.848, sillY: 0.108, xF: 0.79, xR: 0.81, lowR: 0.23, tipR: 0.046, deckW: 0.70,
  side: { z0: 1.62, z1: -1.65 }, door: { z0: 0.76, z1: -0.56, y: 0.185 }, roofPeak: [0.40, 1.165],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.5, C0: 7.75, C1: 9.32, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'huracan', rim: 0.756, spokes: 5, fork: 0.24, dish: 0.03, face0: [0.30, 0.305, 0.32, 0.28, 1] },
  shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.02, 0.02, 0.022],
  lip: { y: 0.128, x: 0.70, stock: [0.03, 0.108, 0.018, K.gloss, 1.02] }, sill: [0.022, 0.06, K.gloss],
  exhaust: [[0.655, 0.315, -2.030], [0.530, 0.315, -2.065]],
  mirror: { x: 0.990, y: 0.948, z: 0.50, w: 0.21, h: 0.105, d: 0.13, fx: 0.745, fy: 0.838, fz: 0.56, kind: K.paint, k: 0.42 },
  hood: {
    s: 2.0, zc: 0.75, gap: 0.04, crown: 0.008,
    /** Vincos em V que saem do bico e abrem até as colunas. */
    relief: (x, z, u) => { const t = clamp((z - 0.9) / 1.1, 0, 1), w = lerp(0.50, 0.22, t); return sm(0, 0.12, u < 1 ? 1 - u : 0) * sm(2.0, 1.7, z) * sm(0.86, 1.15, z) * -0.009 * (1 - sm(w - 0.05, w + 0.05, x)); },
  },
  deck: { z: -1.25, s: 8.98, sr: 20.0, crown: 0.0, relief: (x, z, u, v) => 0.012 * sm(0.6, 1, v) * (1 - u ** 6) },
  net(kit) {
    const wd = [0, 0.035, 0.07][kit.fenders || 0], g = (z) => Math.exp(-(((z - 1.31) / 0.44) ** 6)) + Math.exp(-(((z + 1.31) / 0.46) ** 6)), wj = [0.7, 1, 1, 1, 1, 0.9, 0.6, 0.25, 0], mouth = kit.frontBumper === 3 ? 0.012 : 0;
    return [...FRONT.map((r) => r.map(([x, y, z], j) => [x, y, z + (j > 0 && j < 4 ? mouth : 0)])), ...SIDE.map(([z, ...r]) => r.map(([x, y], j) => [x + wd * g(z) * wj[j], y, z])), ...REAR.map((r) => r.map((p) => [...p]))];
  },
  cabin: () => CABIN,
  window: () => ({ lo: () => 0.1, hi: (s) => (s < 6.0 ? 2.78 : lerp(2.78, 1.45, (s - 6.0) / 1.75)), knots: [6.0, 7.0], frame: 0.12 }),

  details(c) { front(c); side(c); rear(c); louvers(c); },
  wing() {},
};

function front(c) {
  const { net, L, hi, mid, holes, f, kit, GL } = c, big = kit.frontBumper === 3, J = net.J, y0 = big ? 0.14 : 0.152;
  // boca de lado a lado, embaixo da aresta do bico; as lâminas da cor do carro separam as entradas dos cantos
  const mouth = opening(net, 'f', [[0, y0], [0.40, y0], [0.70, y0 + 0.018], [0.80, 0.425]], [[0, 0.398], [0.30, 0.405], [0.60, 0.428], [0.80, 0.440]], 0.05);
  // farol: quadrilátero deitado sobre o bico, com a ponta de trás subindo pelo para-lama
  const A = above(net, 0.445, 1.935, 2), B = above(net, 0.560, 2.095, 2.2), C = above(net, 0.735, 1.950, 3.5), E = above(net, 0.822, 1.500, 6), lamp = cutout([[A[0], B[1]], C, E], [A, E]);
  f.badgeR = [0, 0.600, f.rearZ(0, 0.600) - 0.006]; { const t = net.ty(0, 0.530), p = net.p(0, t), n = net.n(0, t); f.badgeF = [0, p[1] + n[1] * 0.006, p[2] + n[2] * 0.006]; f.badgeTilt = Math.asin(n[1]); } f.plateF = [0, 0.275, f.frontZ(0, 0.275) + 0.012];
  if (!mid) { const S = (h, n) => span(h.a, h.b, n); panel(L, net, S(mouth, 6), mouth.lo, mouth.hi, 1, K.trim, { off: 0.02 }); panel(L, net, S(lamp, 4), lamp.lo, lamp.hi, 1, K.head, { off: 0.02 }); f.badgeF = null; return; }
  holes.push(mouth, lamp); const IN = (h, v) => (s) => lerp(h.lo(s), h.hi(s), v), SM = (a, b, n) => span(lerp(mouth.a, mouth.b, a), lerp(mouth.a, mouth.b, b), n);
  sweep(L, net, outline(net, mouth, hi ? 26 : 12), [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.014, K.gloss], [0.02, 0.10, K.trim]]); panel(L, net, span(mouth.a, mouth.b, hi ? 14 : 7, false, mouth.knots), mouth.lo, mouth.hi, 2, K.trim, { off: -0.10 });
  for (const v of hi ? [0.26, 0.42, 0.58, 0.74, 0.88] : [0.35, 0.65]) panel(L, net, SM(0, 0.96, hi ? 12 : 5), IN(mouth, v - 0.012), IN(mouth, v + 0.012), 1, K.gloss, { off: -0.05 }); // tela
  { const P = net.path('f', [[0.735, 0.205], [0.665, 0.172], [0.475, 0.158], [0.262, 0.392]], 0.04), w = 0.05; sweep(L, net, { pts: P, open: true, noSnap: true }, [[-w / 2, 0.055], [-w / 2, -0.004, K.paint], [w / 2, -0.004, K.paint], [w / 2, 0.055, K.paint]]); } // lâmina
  // farol: fundo preto, dois Y de LED e projetor
  sweep(L, net, outline(net, lamp, hi ? 28 : 14), [[0, 0], [0.003, 0.003, K.paint], [0.006, 0.012, K.gloss], [0.010, 0.04, K.gloss]]); const SL = span(lamp.a, lamp.b, hi ? 24 : 12, false, lamp.knots); panel(L, net, SL, lamp.lo, lamp.hi, 2, K.gloss, { off: -0.04 });
  const at = (u, v) => { const s = lerp(lamp.a, lamp.b, u); return [s, lerp(lamp.lo(s), lamp.hi(s), v)]; }, led = (P, w, k, d) => sweep(L, net, { pts: P.slice(1).flatMap((b, i) => Array.from({ length: 6 }, (_, j) => at(lerp(P[i][0], b[0], j / 5), lerp(P[i][1], b[1], j / 5)))), open: true, noSnap: true }, [[-w / 2, d], [w / 2, d, k]]);
  for (const o of [0, 0.26]) { led([[0.05 + o, 0.50], [0.19 + o, 0.50]], 0.016, K.head, -0.002); led([[0.19 + o, 0.50], [0.33 + o, 0.86]], 0.014, K.head, -0.002); led([[0.19 + o, 0.50], [0.33 + o, 0.14]], 0.014, K.head, -0.002); } led([[0.10, 0.95], [0.86, 0.95]], 0.006, K.signal, 0.014);
  { const [s, t] = at(0.36, 0.5), p = net.p(s, t), n = net.n(s, t), r = 0.024, o = 0.03, d = [n[0] * 0.45, n[1] * 0.3, 1], l = Math.hypot(...d); L.lathe(p[0] - n[0] * o, p[1] - n[1] * o, p[2] - n[2] * o, [[-0.015, r * 1.12], [0.008, r * 1.12], [0.012, r], [0.006, r * 0.9], [0.014, r * 0.6], [0.018, 0.001]], hi ? 18 : 10, K.chrome, { axis: 'z', rot: [-Math.asin(d[1] / l), Math.atan2(d[0], d[2]), 0], kinds: [K.gloss, K.chrome, K.chrome, K.head, K.head] }); }
  panel(GL, net, SL, lamp.lo, lamp.hi, hi ? 3 : 1, K.glass, { off: -0.0005 });
  { const s = lamp.a, e = net.p(s, lamp.hi(s)); c.hoodFrom = s; c.seams.push(['f', [[0, 0.566], [0.075, 0.566], [0.115, 0.550], [e[0] - 0.004, e[1] - 0.006]], 0.005], ['st', [0, 0.25, 0.5, 0.75, 1].map((k) => [s, lerp(J - 0.02, lamp.hi(s), k)]), 0.005]); }
}

function side(c) {
  const { net, cab, L, hi, mid, holes } = c; if (!mid) return; const D = c.D.door, S = c.seams, J = net.J, C = c.D.cabS;
  // entrada baixa dos radiadores, no fim da soleira
  const v = opening(net, 's', [[-0.62, 0.262], [-0.90, 0.250]], [[-0.62, 0.300], [-0.71, 0.400], [-0.90, 0.440]], 0.05); holes.push(v); sweep(L, net, outline(net, v, 10), [[0, 0], [0.004, 0.003, K.paint], [0.009, 0.075, K.trim]]); panel(L, net, span(v.a, v.b, 5, false, v.knots), v.lo, v.hi, 1, K.trim, { off: -0.075 });
  // entrada do motor: vão preto entre o fim do vidro lateral e o para-lama traseiro
  const at = (z, t) => [net.sz(z, t), t], w = cutout([at(-0.50, J - 0.04), at(-0.70, net.T(7.12)), at(-0.94, net.T(7.18)), at(-1.14, J - 0.04)], [at(-0.50, J - 0.02), at(-1.14, J - 0.02)]); holes.push(w);
  sweep(L, net, outline(net, w, hi ? 16 : 8), [[0, 0], [0.004, 0.004, K.paint], [0.008, 0.045, K.trim]]); panel(L, net, span(w.a, w.b, hi ? 8 : 5, false, w.knots), w.lo, w.hi, 1, K.trim, { off: -0.045 });
  panel(L, cab, span(C.C0 - 0.02, 8.75, hi ? 7 : 4), 0, (s) => lerp(1.45, 0.02, clamp((s - C.C0) / (8.75 - C.C0), 0, 1)), 2, K.trim, { off: 0.003 });
  { const n = 4, P = span(net.sz(-0.74, J), net.sz(-1.10, J), n).map((s) => { const a = net.p(s, J), b = cab.p(cab.sz(a[2], 0), 0); return [a, b]; }); L.grid(n, 1, (i, j) => { const p = P[i][j]; return [p[0], p[1] + 0.003, p[2]]; }, K.trim, { ref: [0, 0, 0] }); } // emenda do vão
  if (!hi) return;
  S.push(['s', [[D.z0, 0.810], [D.z0 + 0.01, 0.60], [D.z0 - 0.04, 0.30], [D.z0 - 0.10, D.y], [D.z1 + 0.10, D.y], [D.z1 + 0.02, 0.36], [D.z1 - 0.02, 0.60], [D.z1 - 0.01, 0.890]], 0.006]);
  S.push(['s', [[1.67, 0.42], [1.78, 0.44], [1.88, 0.47]], 0.005]);
  const a = net.loc('s', -0.30, 0.665), b = net.loc('s', -0.50, 0.682), y = (s) => lerp(0.665, 0.682, (s - a[0]) / (b[0] - a[0])); panel(c.DL, net, span(a[0], b[0], 5), (s) => net.ty(s, y(s) - 0.012), (s) => net.ty(s, y(s) + 0.012), 2, K.gloss, { off: 0.002 });
}

function rear(c) {
  const { net, L, hi, mid, holes, f, kit } = c, I = net.I; f.plateR = [0, 0.425, f.rearZ(0, 0.425) - 0.008];
  if (!mid) { const s0 = net.sx(0.84, net.T(5), true), s1 = net.sx(0.42, net.T(5), true), sd = net.sx(0.76, net.T(2), true); panel(L, net, span(s0, I, 5), (s) => net.ty(s, 0.700), (s) => net.ty(s, 0.770), 1, K.trim, { off: 0.012 }); panel(L, net, span(s0, s1, 2), (s) => net.ty(s, 0.725), (s) => net.ty(s, 0.768), 1, K.brake, { off: 0.032 }); panel(L, net, span(sd, I, 4), (s) => net.ty(s, 0.255), (s) => net.ty(s, 0.40), 1, K.trim, { off: 0.02 }); return; }
  // faixa preta de lado a lado: tela embaixo, lanterna fina em cima, com a ponta virando para a lateral
  const g = opening(net, 'r', [[0.885, 0.712], [0.72, 0.684], [0, 0.690]], [[0.885, 0.720], [0.79, 0.796], [0.440, 0.806], [0.405, 0.764], [0, 0.764]], 0.05); holes.push(g); sweep(L, net, outline(net, g, hi ? 26 : 12), [[0, 0], [0.004, 0.004, K.paint], [0.010, 0.03, K.gloss]]); panel(L, net, span(g.a, g.b, hi ? 18 : 9, false, g.knots), g.lo, g.hi, 2, K.trim, { off: -0.03 });
  line(c, 'r', [[0.800, 0.783], [0.455, 0.793]], 0.012, K.brake, 0.002); for (const x of [0.46, 0.625]) { line(c, 'r', [[x + 0.15, 0.778], [x + 0.09, 0.757]], 0.014, K.brake, 0.004); line(c, 'r', [[x + 0.15, 0.735], [x + 0.09, 0.757]], 0.014, K.brake, 0.004); line(c, 'r', [[x + 0.09, 0.757], [x, 0.757]], 0.016, K.brake, 0.004); }
  line(c, 'r', [[0.840, 0.716], [0.44, 0.722]], 0.008, K.gloss, 0.004); if (hi) for (const y of [0.704, 0.725, 0.746]) line(c, 'r', [[0.42, y], [0, y]], 0.005, K.gloss, 0.012); line(c, 'r', [[0.36, 0.757], [0.29, 0.757]], 0.010, K.reverse, 0.006);
  // parte de baixo preta: placa no meio, escapes nos cantos e aletas do difusor
  const dif = opening(net, 'r', [[0.812, 0.275], [0.75, 0.252], [0, 0.252]], [[0.812, 0.372], [0.66, 0.392], [0.485, 0.505], [0, 0.505]], 0.05); holes.push(dif); sweep(L, net, outline(net, dif, hi ? 24 : 12), [[0, 0], [0.012, 0.014, K.gloss], [0.018, 0.07, K.trim]]); panel(L, net, span(dif.a, dif.b, hi ? 14 : 7, false, dif.knots), dif.lo, dif.hi, 2, K.trim, { off: -0.07 });
  panel(L, net, span(net.sx(0.80, net.T(1), true), I, hi ? 10 : 5), 0, (s) => net.ty(s, 0.262), 1, K.gloss, { off: 0.003 });
  f.plateR = [0, 0.428, f.rearZ(0, 0.428) + 0.030]; if (hi) for (const y of [0.485, 0.462, 0.439, 0.416]) line(c, 'r', [[0.47 - (0.485 - y) * -1.1, y], [0.27, y]], 0.005, K.gloss, 0.03);
  if (!kit.rearBumper) for (const x of hi ? [0.09, 0.25, 0.41] : [0.15, 0.40]) L.rbox(x, 0.285, f.rearZ(x, 0.33) + 0.075, 0.012, 0.17, 0.15, 0.004, K.gloss, { seg: 1 });
  f.nameR = [-0.46, 0.612, f.rearZ(0.46, 0.612) - 0.010]; f.nameLean = 0.012;
}

/** Lâminas pretas sobre o vidro do motor e na tampa que abre. */
function louvers(c) {
  const { L, cab, hi, mid } = c; if (!mid) return; const C = c.D.cabS, gI = cab.I, gJ = cab.J, n = hi ? 12 : 5, m = hi ? 4 : 2;
  for (let k = 0; k < m; k++) { const t = lerp(0.35, gJ - 0.45, (k + 0.5) / m), h = ((gJ - 0.8) / m) * 0.42; panel(L, cab, span(C.C1 + 0.10, gI, n), t - h, t + h, 1, K.trim, { off: (u, v) => 0.006 + 0.022 * (1 - v) }); }
  { const n = hi ? 8 : 4, gs = (u) => cab.p(lerp(gI, c.D.deck.s, u), 0); L.grid(n, 1, (i, j) => { const u = lerp(0.4, 1, i / n); return j ? c.deck(u, 0) : gs(u); }, K.paint, { ref: [0, 0, -1] }); } // pé dos pilares: fecha o canto entre o vidro e a tampa
  const G = c.HL || L, d = c.deck; sheet(G, d, hi ? 6 : 3, 2, K.trim, { sub: [0, 0.74, 0.0, 0.52], off: 0.003 }); for (let k = 0; k < m; k++) { const v0 = 0.04 + k * (0.46 / m), v1 = v0 + (0.46 / m) * 0.62; sheet(G, d, hi ? 6 : 3, 1, K.trim, { sub: [0, 0.71, v0, v1], off: 0.010 }); }
}
