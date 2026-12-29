/**
 * Volkswagen Gol GTI 2.0 "quadrado" (1989–1994) — ficha de desenho em tamanho real:
 * 3,849 m × 1,601 m × 1,350 m, entre-eixos de 2,358 m, bitolas de 1,364 / 1,384 m, pneus 185/60 R14.
 * Modelado do zero por medidas: capô plano, faróis retangulares, lanterna de seta no canto, para-choques
 * envolventes prata, laterais em dois tons, vidro traseiro inclinado, lanternas fumê e aerofólio na tampa.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, outline, panel, span, sweep } from './Surface.js';

/** Plástico pintado e acetinado dos para-choques e das laterais (a cor é a segunda cor do carro), cinza das molduras, filete azul-cobalto e fumê das lanternas. */
const SATIN = [1, 1, 1, 0.62, 0.35], RUBBER = [0.022, 0.022, 0.024, 0.7, 0], COBALT = [0.01, 0.035, 0.30, 0.35, 0.2], SMOKE = [0.12, 0.004, 0.006, 0.1, 0], AMBER = [0.13, 0.035, 0.004, 0.1, 0], LENS = [0.72, 0.76, 0.80, 0.1, 0];

/** Frente: x fixo e nove pontos [z, y], da saia do para-choque à borda do capô. */
const FRONT = [
  [0, [1.893, 0.185], [1.950, 0.2], [1.992, 0.3], [1.992, 0.523], [1.933, 0.546], [1.926, 0.6], [1.914, 0.7], [1.898, 0.768], [1.850, 0.792]],
  [0.36, [1.888, 0.185], [1.944, 0.2], [1.986, 0.3], [1.986, 0.523], [1.928, 0.546], [1.920, 0.6], [1.908, 0.7], [1.892, 0.768], [1.844, 0.792]],
  [0.635, [1.856, 0.185], [1.912, 0.2], [1.954, 0.3], [1.955, 0.523], [1.900, 0.546], [1.892, 0.6], [1.880, 0.7], [1.864, 0.768], [1.818, 0.792]],
];
const CORNER_F = [
  [[0.705, 0.185, 1.810], [0.742, 0.2, 1.854], [0.762, 0.3, 1.886], [0.765, 0.523, 1.888], [0.741, 0.546, 1.854], [0.739, 0.6, 1.848], [0.733, 0.7, 1.838], [0.716, 0.768, 1.824], [0.664, 0.793, 1.794]],
  [[0.744, 0.185, 1.710], [0.776, 0.2, 1.730], [0.796, 0.3, 1.750], [0.799, 0.523, 1.752], [0.772, 0.546, 1.740], [0.771, 0.6, 1.736], [0.766, 0.7, 1.730], [0.746, 0.772, 1.724], [0.672, 0.797, 1.716]],
];
/** Lateral: z e nove pontos [x, y]; o quarto ponto é a linha que separa o prata da cor do carro. */
const SIDE = [
  [1.64, [0.748, 0.185], [0.776, 0.2], [0.794, 0.3], [0.797, 0.523], [0.777, 0.546], [0.776, 0.6], [0.772, 0.7], [0.752, 0.778], [0.677, 0.803]],
  [1.44, [0.746, 0.185], [0.774, 0.2], [0.793, 0.3], [0.796, 0.515], [0.785, 0.545], [0.785, 0.61], [0.781, 0.71], [0.762, 0.793], [0.683, 0.819]],
  [1.179, [0.745, 0.183], [0.775, 0.198], [0.794, 0.3], [0.797, 0.475], [0.795, 0.545], [0.796, 0.62], [0.793, 0.722], [0.774, 0.814], [0.691, 0.842]],
  [0.92, [0.741, 0.18], [0.773, 0.195], [0.791, 0.3], [0.795, 0.438], [0.796, 0.53], [0.799, 0.62], [0.797, 0.728], [0.778, 0.834], [0.698, 0.864]],
  [0.64, [0.736, 0.18], [0.770, 0.195], [0.788, 0.3], [0.793, 0.432], [0.796, 0.52], [0.800, 0.62], [0.799, 0.732], [0.781, 0.852], [0.722, 0.888]],
  [0.2, [0.734, 0.18], [0.768, 0.195], [0.787, 0.3], [0.793, 0.432], [0.797, 0.52], [0.801, 0.62], [0.800, 0.737], [0.784, 0.866], [0.740, 0.903]],
  [-0.3, [0.734, 0.18], [0.768, 0.195], [0.787, 0.3], [0.793, 0.432], [0.797, 0.52], [0.801, 0.62], [0.800, 0.741], [0.784, 0.876], [0.742, 0.914]],
  [-0.75, [0.736, 0.18], [0.770, 0.195], [0.788, 0.3], [0.793, 0.432], [0.797, 0.52], [0.800, 0.62], [0.799, 0.744], [0.783, 0.884], [0.739, 0.923]],
  [-0.95, [0.741, 0.18], [0.773, 0.195], [0.791, 0.3], [0.795, 0.438], [0.797, 0.53], [0.799, 0.62], [0.797, 0.745], [0.781, 0.887], [0.735, 0.927]],
  [-1.179, [0.745, 0.183], [0.775, 0.198], [0.794, 0.3], [0.797, 0.475], [0.795, 0.545], [0.795, 0.62], [0.793, 0.746], [0.776, 0.889], [0.727, 0.931]],
  [-1.42, [0.747, 0.235], [0.775, 0.25], [0.794, 0.33], [0.797, 0.515], [0.786, 0.545], [0.785, 0.62], [0.782, 0.747], [0.765, 0.89], [0.713, 0.934]],
  [-1.6, [0.746, 0.262], [0.774, 0.277], [0.793, 0.345], [0.796, 0.523], [0.776, 0.546], [0.774, 0.62], [0.770, 0.747], [0.753, 0.89], [0.698, 0.936]],
];
const CORNER_R = [
  [[0.740, 0.266, -1.654], [0.770, 0.28, -1.674], [0.790, 0.348, -1.692], [0.793, 0.523, -1.692], [0.769, 0.546, -1.668], [0.767, 0.62, -1.662], [0.762, 0.747, -1.654], [0.745, 0.89, -1.642], [0.686, 0.936, -1.632]],
  [[0.702, 0.268, -1.744], [0.735, 0.283, -1.780], [0.756, 0.35, -1.804], [0.759, 0.523, -1.804], [0.738, 0.546, -1.764], [0.735, 0.62, -1.756], [0.728, 0.747, -1.744], [0.711, 0.888, -1.724], [0.655, 0.932, -1.692]],
];
const REAR = [
  [0.62, [-1.760, 0.268], [-1.804, 0.283], [-1.834, 0.35], [-1.834, 0.523], [-1.784, 0.546], [-1.776, 0.62], [-1.762, 0.747], [-1.742, 0.886], [-1.704, 0.93]],
  [0.34, [-1.768, 0.268], [-1.812, 0.283], [-1.842, 0.35], [-1.842, 0.523], [-1.792, 0.546], [-1.784, 0.62], [-1.770, 0.747], [-1.750, 0.886], [-1.712, 0.931]],
  [0, [-1.770, 0.268], [-1.814, 0.283], [-1.844, 0.35], [-1.844, 0.523], [-1.794, 0.546], [-1.786, 0.62], [-1.772, 0.747], [-1.752, 0.886], [-1.714, 0.931]],
];
/** Cabine: base, dois pontos do vidro e borda do teto, do centro do para-brisa ao centro do vidro traseiro. */
const CABIN = [
  [[0.000, 0.906, 0.735], [0, 1.046, 0.560], [0, 1.181, 0.388], [0, 1.314, 0.205]],
  [[0.350, 0.906, 0.715], [0.345, 1.044, 0.542], [0.335, 1.179, 0.370], [0.320, 1.311, 0.188]],
  [[0.600, 0.903, 0.665], [0.577, 1.041, 0.495], [0.548, 1.175, 0.326], [0.508, 1.304, 0.150]],
  [[0.678, 0.901, 0.612], [0.648, 1.038, 0.448], [0.610, 1.170, 0.284], [0.558, 1.295, 0.112]],
  [[0.712, 0.902, 0.530], [0.684, 1.039, 0.385], [0.643, 1.168, 0.228], [0.588, 1.290, 0.060]],
  [[0.722, 0.905, 0.300], [0.696, 1.041, 0.200], [0.655, 1.169, 0.080], [0.598, 1.293, -0.060]],
  [[0.728, 0.913, -0.150], [0.702, 1.045, -0.180], [0.661, 1.172, -0.220], [0.603, 1.300, -0.280]],
  [[0.730, 0.920, -0.600], [0.704, 1.049, -0.600], [0.662, 1.173, -0.600], [0.604, 1.299, -0.600]],
  [[0.725, 0.926, -1.000], [0.699, 1.051, -0.955], [0.657, 1.170, -0.910], [0.598, 1.292, -0.870]],
  [[0.710, 0.932, -1.360], [0.683, 1.053, -1.255], [0.641, 1.167, -1.155], [0.583, 1.284, -1.070]],
  [[0.666, 0.937, -1.555], [0.639, 1.053, -1.428], [0.599, 1.163, -1.308], [0.545, 1.275, -1.190]],
  [[0.565, 0.940, -1.625], [0.541, 1.053, -1.490], [0.506, 1.161, -1.362], [0.462, 1.270, -1.238]],
  [[0.300, 0.942, -1.652], [0.290, 1.055, -1.515], [0.272, 1.163, -1.384], [0.250, 1.272, -1.258]],
  [[0.000, 0.943, -1.660], [0, 1.056, -1.523], [0, 1.164, -1.391], [0, 1.273, -1.265]],
];

export const gol = {
  crease: { t: { 1: 0.6, 3: 0.86, 4: 0.86, 6: 0.55, 7: 0.5 }, s: { 3: 0.3, 18: 0.4 } },
  arch: 0.338, cowlZ: 0.665, deckZ: -1.5, beltY: 0.905, sillY: 0.178, xF: 0.74, xR: 0.74, lowR: 0.27, tipR: 0.021, deckW: 0.64,
  lower: { side: 3, ends: 4, kind: K.paint2, col: SATIN }, archK: K.trim, single: true,
  side: { z0: 1.62, z1: -1.58 }, door: { z0: 0.655, z1: -0.50, y: 0.235 }, roofPeak: [0.38, 1.349],
  cabS: { A0: 2.62, A1: 3.62, B0: 6.72, C0: 8.42, C1: 10.98, roofA: 3.0, roofC: 10.55 },
  wheel: { id: 'gol', rim: 0.616, face: 'drops', spokes: 10, dish: 0.012, inset: 0.021, disc: 0.74, plain: true, lugs: 4, face0: [0.74, 0.75, 0.77, 0.30, 0.62], edge0: [0.27, 0.275, 0.29, 0.42, 0.8] },
  shape: { doors: 2, seats: 4, head: 'rect', bench: { dz: 0.80, h: 0.50, lean: 0.30 } }, cover: [0.02, 0.02, 0.022],
  lip: { y: 0.19, x: 0.62 }, sill: [0.010, 0.05, K.trim],
  exhaust: [[0.455, 0.238, -1.806], [0.395, 0.238, -1.808]],
  mirror: { x: 0.845, y: 0.985, z: 0.44, w: 0.165, h: 0.105, d: 0.085, fx: 0.715, fy: 0.945, fz: 0.47, kind: K.trim },
  hood: { s: 2.0, zc: 0.60, gap: 0.03, crown: 0.010, relief: (x, z) => 0.004 * Math.exp(-(((x - 0.44) / 0.03) ** 2)) * clamp((1.80 - z) / 0.2, 0, 1) * clamp((z - 0.72) / 0.2, 0, 1) },
  deck: { z: -1.52, s: 9.95, sr: 18.0, crown: 0.0, relief: () => 0 },
  net(kit) {
    const wd = [0, 0.035, 0.07][kit.fenders || 0], g = (z) => Math.exp(-(((z - 1.179) / 0.44) ** 6)) + Math.exp(-(((z + 1.179) / 0.44) ** 6)), wj = [0.7, 1, 1, 1, 1, 0.9, 0.7, 0.25, 0], out = kit.frontBumper === 3 ? 0.012 : 0;
    return [...FRONT.map(([x, ...r]) => r.map(([z, y], j) => [x, y, z + (j > 0 && j < 4 ? out : 0)])), ...CORNER_F, ...SIDE.map(([z, ...r]) => r.map(([x, y], j) => [x + wd * g(z) * wj[j], y, z])), ...CORNER_R, ...REAR.map(([x, ...r]) => r.map(([z, y]) => [x, y, z]))];
  },
  cabin: () => CABIN,
  /** Janelas de linhas retas: porta comprida, coluna preta e vigia traseira fixa. */
  window: () => ({ lo: () => 0.12, hi: () => 2.74, knots: [], frame: 0.10 }),

  details(c) { front(c); side(c); rear(c); cabin(c); },
  /** Aerofólio original: lâmina baixa na borda da tampa, com as pontas descendo até a lataria. */
  wing(c) {
    const { B, hi } = c, n = hi ? 26 : 10, m = hi ? 10 : 6, w = 0.672, up = (x) => { const u = Math.abs(x) / w; return 0.060 * (1 - clamp((u - 0.78) / 0.22, 0, 1) ** 2); }, zc = (x) => -1.706 + 0.085 * (Math.abs(x) / w) ** 5;
    B.grid(n, m, (i, j) => { const x = lerp(-w, w, i / n), a = (j / m) * Math.PI * 2, k = Math.cos(a), y0 = 0.944 - 0.012 * (x / w) ** 4; return [x, y0 + up(x) + Math.sin(a) * 0.019 * (0.62 + 0.38 * k) - k * 0.016, zc(x) + k * 0.076]; }, K.paint, { ref: [0, 0.99, -1.70] });
    // base contínua: fecha o vão entre a lâmina e a tampa
    B.grid(n, 3, (i, j) => { const x = lerp(-0.60, 0.60, i / n), y0 = 0.944 - 0.012 * (x / w) ** 4, e = 1 - clamp((Math.abs(x) - 0.52) / 0.08, 0, 1); return [x, [0.925, y0 + up(x) - 0.006, y0 + up(x) - 0.006, 0.925][j], zc(x) + [0.030, 0.030, -0.030, -0.034][j] * (0.4 + 0.6 * e)]; }, K.paint, { ref: [0, 0.95, -1.703] });
  },
  extras(c) { extras(c); },
};

/** Painel retangular na frente ('f') ou na traseira ('r'), em medidas do mundo. */
function cell(c, G, view, x0, x1, y0, y1, kind, off, { col = null, n = 5, nt = 1 } = {}) {
  const { net } = c, ym = (y0 + y1) / 2, a = net.loc(view, x0, ym)[0], b = net.loc(view, x1, ym)[0], lo = view === 'r' ? (x1 < 1e-4 ? net.I : b) : (x0 < 1e-4 ? 0 : a), hi = view === 'r' ? a : b;
  panel(G, net, span(Math.min(lo, hi), Math.max(lo, hi), n), (s) => net.ty(s, y0), (s) => net.ty(s, y1), nt, kind, { off, col });
}
const rect = (net, view, x0, x1, y0, y1, step = 0.06) => (view === 'r' ? opening(net, view, [[x1, y0], [x0, y0]], [[x1, y1], [x0, y1]], step) : opening(net, view, [[x0, y0], [x1, y0]], [[x0, y1], [x1, y1]], step));

function front(c) {
  const { net, L, hi, mid, holes, f, GL, kit } = c, big = kit.frontBumper === 3, y0 = 0.584, y1 = 0.750;
  f.badgeF = [0, 0.668, f.frontZ(0, 0.668) - 0.004]; f.badgeScale = 0.9; f.plateF = [0, 0.412, f.frontZ(0, 0.412) + 0.014];
  if (!mid) { cell(c, L, 'f', 0, 0.40, y0, y1, K.trim, 0.012, { n: 2 }); cell(c, L, 'f', 0.41, 0.64, y0, y1, K.head, 0.012, { n: 1 }); cell(c, L, 'f', 0.66, 0.755, y0, y1, K.signal, 0.014, { n: 2 }); f.badgeF = null; return; }
  // uma só moldura preta reúne grade, farol e seta, e dobra para a lateral
  const band = opening(net, 'f', [[0, y0], [0.65, y0], [1.765, y0 + 0.004, 's']], [[0, y1], [0.65, y1], [1.765, y1 - 0.004, 's']], hi ? 0.05 : 0.12); holes.push(band);
  sweep(L, net, outline(net, band, hi ? 30 : 14), [[0, 0], [0.004, 0.003, K.paint], [0.007, 0.012, K.trim], [0.008, 0.05, K.trim]]); panel(L, net, span(band.a, band.b, hi ? 24 : 12, false, band.knots), band.lo, band.hi, 2, K.trim, { off: -0.048 });
  // grade: lâminas horizontais e aro central
  const slats = hi ? 7 : 4; for (let k = 0; k < slats; k++) { const y = lerp(y0 + 0.016, y1 - 0.016, k / (slats - 1)); cell(c, L, 'f', 0, 0.398, y - 0.0035, y + 0.0035, K.gloss, -0.012, { n: hi ? 8 : 4 }); if (hi) { const S = span(0, net.loc('f', 0.398, y)[0], 8); panel(L, net, S, (s) => net.ty(s, y + 0.0035), (s) => net.ty(s, y + 0.0036), 1, K.trim, { off: (u, v) => (v ? -0.034 : -0.012) }); } }
  if (hi) for (let k = 1; k < 5; k++) cell(c, L, 'f', k * 0.0795 - 0.002, k * 0.0795 + 0.002, y0 + 0.006, y1 - 0.006, K.gloss, -0.018, { n: 1 });
  for (const [a, b] of [[0.396, 0.408], [0.640, 0.656]]) cell(c, L, 'f', a, b, y0 + 0.004, y1 - 0.004, K.trim, -0.004, { n: 1 });
  // farol retangular: caixa, refletor, lente canelada e vidro
  { const h = rect(net, 'f', 0.409, 0.639, y0 + 0.007, y1 - 0.007), S = span(h.a, h.b, hi ? 10 : 4); sweep(L, net, { ...outline(net, h, 8), hole: false }, [[0, 0.004], [0.005, 0.002, K.gloss], [0.009, 0.004, K.chrome], [0.014, 0.032, K.chrome]]); panel(L, net, S, h.lo, h.hi, 1, K.chrome, { off: -0.032 });
    const q = (u0, u1, v0, v1, k, off, col = null, n = 6) => panel(L, net, span(lerp(h.a, h.b, u0), lerp(h.a, h.b, u1), n), (s) => lerp(h.lo(s), h.hi(s), v0), (s) => lerp(h.lo(s), h.hi(s), v1), 2, k, { off, col });
    q(0.05, 0.95, 0.08, 0.92, K.head, (u, v) => -0.020 + 0.014 * Math.sin(Math.PI * u) ** 0.5 * Math.sin(Math.PI * v) ** 0.5, LENS, hi ? 14 : 5);
    if (hi) { for (let k = 1; k < 20; k++) q(0.05 + k * 0.045, 0.054 + k * 0.045, 0.14, 0.86, K.chrome, -0.0045, [0.40, 0.43, 0.47, 0.15, 0.4], 1); q(0.05, 0.95, 0.49, 0.51, K.chrome, -0.004, [0.40, 0.43, 0.47, 0.15, 0.4], 8); }
    panel(GL, net, S, h.lo, h.hi, 1, K.glass, { off: -0.0015 }); }
  // seta: começa na frente e dobra o canto
  { const h = opening(net, 'f', [[0.659, y0 + 0.007], [1.772, y0 + 0.010, 's']], [[0.659, y1 - 0.007], [1.772, y1 - 0.010, 's']], 0.03), S = span(h.a, h.b, hi ? 12 : 6); panel(L, net, S, h.lo, h.hi, 2, K.signal, { off: -0.003 }); if (hi) for (let k = 1; k < 7; k++) { const v = k / 7; panel(L, net, S, (s) => lerp(h.lo(s), h.hi(s), v - 0.012), (s) => lerp(h.lo(s), h.hi(s), v + 0.012), 1, K.signal, { off: -0.0016, col: [0.30, 0.10, 0.006, 0.2, 0] }); } }
  // faróis de longo alcance apoiados no para-choque
  if (!big) { const x = 0.262, y = 0.606, z = f.frontZ(x, y) + 0.030; L.rbox(x, y, z, 0.190, 0.086, 0.058, 0.012, K.gloss, { seg: hi ? 2 : 1 }); L.rbox(x, y, z + 0.0275, 0.166, 0.064, 0.012, 0.005, K.head, { seg: 1, col: LENS }); if (hi) { for (let k = -3; k <= 3; k++) L.rbox(x + k * 0.022, y, z + 0.0335, 0.0022, 0.056, 0.0012, 0.0005, K.chrome, { seg: 1, col: [0.40, 0.43, 0.47, 0.15, 0.4] }); L.rbox(x, y - 0.045, z - 0.006, 0.05, 0.02, 0.035, 0.004, K.trim, { seg: 1 }); } }
  // para-choque: tomada de ar, farol de neblina e friso de borracha com filete azul
  const mouth = opening(net, 'f', [[0, big ? 0.222 : 0.245], [0.330, big ? 0.222 : 0.245], [0.352, 0.268]], [[0, 0.332], [0.330, 0.332], [0.352, 0.310]], 0.06), fog = rect(net, 'f', 0.420, 0.590, 0.285, 0.372); holes.push(mouth, fog);
  sweep(L, net, outline(net, mouth, hi ? 14 : 8), [[0, 0], [0.006, 0.006, K.trim], [0.010, 0.05, K.trim]]); panel(L, net, span(mouth.a, mouth.b, hi ? 8 : 4, false, mouth.knots), mouth.lo, mouth.hi, 1, K.trim, { off: -0.05 }); for (let k = 1; k < (hi ? 4 : 2); k++) cell(c, L, 'f', 0, 0.335, 0.245 + k * 0.0215 - 0.003, 0.245 + k * 0.0215 + 0.003, K.gloss, -0.014, { n: 5 });
  sweep(L, net, outline(net, fog, 8), [[0, 0], [0.004, 0.003, K.trim], [0.008, 0.022, K.gloss]]); panel(L, net, span(fog.a, fog.b, hi ? 8 : 3), fog.lo, fog.hi, 2, K.head, { off: (u, v) => -0.020 + 0.010 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v), col: [0.70, 0.70, 0.62, 0.1, 0] });
  if (hi) for (let k = 1; k < 7; k++) cell(c, L, 'f', 0.420 + k * 0.0243 - 0.001, 0.420 + k * 0.0243 + 0.001, 0.294, 0.363, K.chrome, -0.0085, { n: 1, col: [0.40, 0.43, 0.47, 0.15, 0.4] });
  strip(c, L, 'f', [[0, 0.497], [0.735, 0.497], [1.475, 0.497, 's']]);
  // capô: recorte na frente e nas pontas
  { const s = net.S(2.25), e = net.S(3.1), J = net.J; c.hoodFrom = e; c.seams.push(['f', [[0, 0.763], [0.40, 0.763], [net.p(s, net.ty(s, 0.763))[0], 0.763]], 0.005], ['st', [0, 0.25, 0.5, 0.75, 1].map((k) => { const q = lerp(s, e, 1 - (1 - k) ** 1.6); return [q, lerp(net.ty(q, 0.763), J - 0.02, k ** 1.6)]; }), 0.005]); }
}

/** Friso de borracha saliente, com o filete azul-cobalto da série. */
function strip(c, G, view, pts, w = 0.024, filete = true) {
  const { net, hi, mid } = c; if (!mid) return; const P = net.path(view, pts, hi ? 0.06 : 0.16);
  sweep(G, net, { pts: P, open: true, noSnap: true }, [[-w, -0.0005], [-w + 0.003, -0.008, K.trim], [w - 0.003, -0.008, K.trim], [w, -0.0005, K.trim]], { col: RUBBER });
  if (filete && hi) sweep(G, net, { pts: P, open: true, noSnap: true }, [[-0.004, -0.0088], [0.004, -0.0088, K.trim]], { col: COBALT });
}

function side(c) {
  const { net, hi, mid, L, DL, D } = c; if (!mid) return; const d = D.door, y = 0.458, w = 0.026, zf = 1.179 - 0.338 - 0.012, zr = -1.179 + 0.338 + 0.012;
  // moldura lateral larga: três peças, a do meio abre com a porta
  strip(c, L, 's', [[zf, y], [d.z0 + 0.004, y]], w); strip(c, hi ? DL : L, 's', [[d.z0 - 0.004, y], [d.z1 + 0.004, y]], w); strip(c, L, 's', [[d.z1 - 0.004, y], [zr, y]], w);
  if (!hi) return;
  c.seams.push(['s', [[d.z0, 0.882], [d.z0, 0.60], [d.z0 - 0.004, 0.36], [d.z0 - 0.045, d.y], [d.z1 + 0.05, d.y], [d.z1 + 0.004, 0.33], [d.z1, 0.60], [d.z1, 0.908]], 0.006]);
  c.seams.push(['s', [[1.515, 0.553], [1.62, 0.555], [1.755, 0.556]], 0.004], ['s', [[-1.515, 0.553], [-1.60, 0.555], [-1.655, 0.556]], 0.004]);
  // maçaneta preta de puxar
  const a = net.loc('s', -0.335, 0.800)[0], b = net.loc('s', -0.465, 0.800)[0], S = span(a, b, 6), hy = (v) => (s) => net.ty(s, v); panel(DL, net, S, hy(0.781), hy(0.819), 2, K.trim, { off: 0.002 }); panel(DL, net, span(lerp(a, b, 0.06), lerp(a, b, 0.80), 6), hy(0.790), hy(0.813), 3, K.gloss, { off: (u, v) => 0.004 + 0.012 * Math.sin(Math.PI * Math.min(1, v * 1.15)) });
}

/** Calhas do teto, grelha de ventilação na coluna traseira e limpadores. */
function cabin(c) {
  const { cab, L, hi, mid, D, J } = c, S = D.cabS, T = cab.J; void J; if (!mid) return;
  sweep(L, cab, { pts: span(S.A0 + 0.18, S.roofC, hi ? 26 : 12).map((s) => [s, T - 0.05]), open: true, noSnap: true }, [[-0.008, -0.0005], [-0.006, -0.006, K.trim], [0.004, -0.006, K.trim], [0.007, -0.0005, K.trim]]);
  if (!hi) return; const a = S.C0 + 0.10, b = S.C0 + 0.36; panel(L, cab, span(a, b, 3), 0.30, 2.30, 3, K.trim, { off: 0.003 }); for (let k = 0; k < 11; k++) { const t = lerp(0.42, 2.14, k / 10); panel(L, cab, span(a + 0.03, b - 0.03, 2), t - 0.035, t + 0.035, 1, K.gloss, { off: (u, v) => 0.004 + 0.007 * v }); }
}

function rear(c) {
  const { net, L, hi, mid, holes, f, kit } = c, I = net.I, y0 = 0.662, y1 = 0.842;
  f.plateR = [0, 0.742, f.rearZ(0, 0.742) + 0.012]; f.badgeR = [0, 0.876, f.rearZ(0, 0.84) - 0.006]; f.nameR = [-0.345, 0.612, f.rearZ(0.345, 0.612) - 0.005];
  if (!mid) { cell(c, L, 'r', 0.455, 0.70, y0, y1, K.brake, 0.012, { n: 2 }); cell(c, L, 'r', 0, 0.22, 0.67, 0.81, K.trim, 0.01, { n: 1 }); return; }
  // lanternas fumê: vermelho por fora, seta e ré por dentro, com nervuras
  const lamp = opening(net, 'r', [[-1.672, y0 + 0.004, 's'], [0.70, y0], [0.455, y0]], [[-1.664, y1 - 0.004, 's'], [0.69, y1], [0.455, y1]], 0.035); holes.push(lamp);
  sweep(L, net, outline(net, lamp, hi ? 26 : 12), [[0, 0], [0.004, 0.003, K.paint], [0.007, 0.004, K.trim], [0.009, 0.026, K.trim]]); const inner = net.loc('r', 0.562, 0.75)[0], q = (s0, s1, v0, v1, k, off, col, n = 6) => panel(L, net, span(s0, s1, n), (s) => lerp(lamp.lo(s), lamp.hi(s), v0), (s) => lerp(lamp.lo(s), lamp.hi(s), v1), 1, k, { off, col });
  q(lamp.a, inner, 0.02, 0.98, K.brake, -0.006, SMOKE, hi ? 12 : 6); q(inner, lamp.b, 0.5, 0.98, K.signal, -0.006, AMBER, 4); q(inner, lamp.b, 0.02, 0.5, K.reverse, -0.006, [0.16, 0.15, 0.15, 0.1, 0], 4);
  if (hi) { for (let k = 1; k < 9; k++) q(lamp.a, lamp.b, k / 9 - 0.008, k / 9 + 0.008, K.gloss, -0.0045, [0.012, 0.004, 0.005, 0.12, 0], 14); q(inner - 0.012, inner + 0.012, 0.02, 0.98, K.gloss, -0.004, null, 1); }
  // suporte da placa com moldura preta
  const pl = rect(net, 'r', 0, 0.238, 0.662, 0.822); holes.push(pl); sweep(L, net, outline(net, pl, 8), [[0, 0], [0.004, 0.002, K.paint], [0.006, -0.006, K.trim], [0.022, -0.006, K.trim], [0.026, 0.022, K.trim]]); panel(L, net, span(pl.a, pl.b, 4), pl.lo, pl.hi, 1, K.trim, { off: -0.022 }); f.plateR = [0, 0.742, f.rearZ(0, 0.742) + 0.016]; f.plateScale = 0.98;
  strip(c, L, 'r', [[-1.475, 0.497, 's'], [0.74, 0.497], [0, 0.497]]);
  if (hi) c.seams.push(['r', [[0.672, 0.915], [0.674, 0.858], [0.44, 0.858], [0.438, 0.596], [0, 0.594]], 0.006]);
  void I; void kit;
}

/** Traços retos sobre uma face: letras "GTi" da lateral. at(u, v) devolve o ponto no mundo. */
const GLYPHS = [[[0.92, 0.78], [0.78, 1], [0.24, 1], [0.06, 0.80], [0.06, 0.20], [0.24, 0], [0.76, 0], [0.92, 0.18], [0.92, 0.48], [0.56, 0.48]], [[1.12, 1], [2.02, 1]], [[1.57, 1], [1.57, 0]], [[2.30, 0.66], [2.30, 0]], [[2.30, 1.02], [2.30, 0.86]]];
function extras(c) {
  const { B, f, hi, net, cab, kit, D } = c; if (!hi) return;
  for (const s of [1, -1]) {
    const h = 0.052, at = (u, v) => { const z = s > 0 ? -0.655 - u * h : -0.655 - (2.4 - u) * h, y = 0.332 + v * h; return [s * (f.xSide(z, y) + 0.0022), y, z]; };
    for (const g of GLYPHS) for (let k = 0; k < g.length - 1; k++) { const [a, b] = [g[k], g[k + 1]], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), n = [(-d[1] / l) * 0.085, (d[0] / l) * 0.085], e = [(d[0] / l) * 0.06, (d[1] / l) * 0.06]; B.grid(1, 1, (i, j) => { const p = i ? b : a, m = j ? 1 : -1, o = i ? 1 : -1; return at(p[0] + n[0] * m + e[0] * o, p[1] + n[1] * m + e[1] * o); }, K.trim, { col: COBALT, ref: [0, 0.35, -0.7] }); }
  }
  // tampa do tanque (só do lado direito), antena e limpadores
  { const z = -1.36, y = 0.80, r = 0.062, n = 24, ring = (k) => { const a = (k / n) * Math.PI * 2, zz = z + Math.cos(a) * r, yy = y + Math.sin(a) * r; return [zz, yy]; }; B.grid(n, 1, (i, j) => { const [zz, yy] = ring(i), k = j ? 0.94 : 1, a = z + (zz - z) * k, b = y + (yy - y) * k; return [-(f.xSide(a, b) + 0.0012), b, a]; }, K.trim, { ref: [0, y, z] }); }
  { const p = cab.p(3.35, cab.J - 0.02), a = [p[0] - 0.01, p[1] + 0.004, p[2]]; B.lathe(a[0], a[1], a[2], [[0, 0.013], [0.014, 0.010], [0.02, 0.004]], 10, K.trim, { axis: 'y' }); B.tube([a, [a[0] + 0.004, a[1] + 0.24, a[2] - 0.16], [a[0] + 0.008, a[1] + 0.46, a[2] - 0.31]], 0.0022, 5, K.trim); }
  const on = (s, t, o, m = 1) => { const p = cab.p(s, t), n = cab.n(s, t); return [m * (p[0] + n[0] * o), p[1] + n[1] * o, p[2] + n[2] * o]; }, wipe = (pts, r = 0.005) => B.tube(pts, r, 5, K.trim);
  wipe([on(1.35, 0.06, 0.012), on(0.7, 0.22, 0.016), on(0.25, 0.42, 0.014)]); wipe([on(1.9, 0.20, 0.010), on(1.0, 0.33, 0.012), on(0.05, 0.47, 0.011)], 0.0045);
  wipe([on(0.35, 0.05, 0.012, -1), on(1.0, 0.18, 0.016, -1), on(1.55, 0.38, 0.014, -1)]); wipe([on(0.25, 0.20, 0.010, -1), on(1.1, 0.30, 0.012, -1), on(1.95, 0.42, 0.011, -1)], 0.0045);
  const I = cab.I; wipe([[0.0, 0.946, -1.668], on(I - 0.7, 0.55, 0.018), on(I - 1.25, 1.05, 0.014)]); wipe([on(I - 0.35, 0.62, 0.011), on(I - 1.2, 1.02, 0.012), on(I - 1.8, 1.42, 0.011)], 0.0045); B.lathe(0, 0.944, -1.668, [[0.012, 0.018], [-0.006, 0.016], [-0.012, 0.002]], 12, K.trim, { axis: 'z' });
  void net; void kit; void D;
}
