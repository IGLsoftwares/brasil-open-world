/**
 * Nissan GT-R — ficha de desenho em tamanho real: 4,71 m × 1,90 m × 1,37 m, entre-eixos de 2,78 m.
 * Modelado do zero por medidas; capô longo, cabine recuada, para-lamas traseiros largos, quatro
 * lanternas redondas, difusor preto com quatro saídas e aerofólio sobre dois suportes.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, circle, opening, outline, panel, span, sweep, sheet, seam } from './Surface.js';
import { blade } from './HeroKit.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };

/** Seções da lateral: z e nove pontos [x, y] da soleira até a borda do capô/janela. */
const SIDE = [
  [1.80, [0.86, 0.14], [0.878, 0.16], [0.900, 0.30], [0.912, 0.48], [0.905, 0.62], [0.882, 0.715], [0.836, 0.78], [0.755, 0.82], [0.632, 0.834]],
  [1.58, [0.868, 0.135], [0.885, 0.152], [0.912, 0.30], [0.926, 0.49], [0.924, 0.645], [0.905, 0.75], [0.860, 0.82], [0.778, 0.862], [0.648, 0.868]],
  [1.39, [0.866, 0.13], [0.888, 0.15], [0.916, 0.30], [0.932, 0.50], [0.932, 0.66], [0.917, 0.772], [0.876, 0.845], [0.792, 0.888], [0.660, 0.892]],
  [1.18, [0.860, 0.13], [0.888, 0.15], [0.914, 0.30], [0.929, 0.50], [0.930, 0.67], [0.916, 0.788], [0.878, 0.862], [0.798, 0.906], [0.668, 0.910]],
  [0.98, [0.855, 0.13], [0.884, 0.15], [0.903, 0.30], [0.910, 0.50], [0.912, 0.68], [0.904, 0.802], [0.870, 0.875], [0.798, 0.918], [0.672, 0.922]],
  [0.62, [0.850, 0.125], [0.880, 0.145], [0.888, 0.29], [0.882, 0.48], [0.889, 0.68], [0.891, 0.815], [0.864, 0.890], [0.800, 0.930], [0.712, 0.940]],
  [0.15, [0.852, 0.125], [0.882, 0.145], [0.887, 0.29], [0.878, 0.47], [0.890, 0.68], [0.896, 0.828], [0.872, 0.907], [0.812, 0.946], [0.738, 0.956]],
  [-0.35, [0.855, 0.125], [0.885, 0.145], [0.892, 0.29], [0.885, 0.47], [0.901, 0.69], [0.909, 0.842], [0.885, 0.923], [0.822, 0.963], [0.745, 0.973]],
  [-0.75, [0.862, 0.125], [0.893, 0.145], [0.905, 0.30], [0.906, 0.49], [0.923, 0.70], [0.932, 0.857], [0.909, 0.939], [0.843, 0.978], [0.746, 0.988]],
  [-0.98, [0.868, 0.13], [0.900, 0.15], [0.922, 0.30], [0.933, 0.50], [0.944, 0.71], [0.947, 0.872], [0.930, 0.948], [0.868, 0.988], [0.738, 0.998]],
  [-1.18, [0.870, 0.13], [0.905, 0.15], [0.932, 0.30], [0.947, 0.50], [0.953, 0.71], [0.955, 0.880], [0.938, 0.956], [0.874, 0.998], [0.716, 1.009]],
  [-1.39, [0.870, 0.13], [0.905, 0.15], [0.934, 0.30], [0.950, 0.50], [0.955, 0.71], [0.957, 0.886], [0.940, 0.963], [0.874, 1.006], [0.698, 1.018]],
  [-1.60, [0.866, 0.14], [0.900, 0.16], [0.928, 0.31], [0.944, 0.51], [0.949, 0.71], [0.950, 0.886], [0.932, 0.965], [0.866, 1.010], [0.686, 1.024]],
  [-1.80, [0.850, 0.17], [0.885, 0.19], [0.914, 0.33], [0.931, 0.52], [0.935, 0.71], [0.934, 0.884], [0.916, 0.965], [0.850, 1.012], [0.672, 1.028]],
];
/** Frente: x fixo e nove pontos [z, y]; cantos com [x, y, z]. */
const FRONT = [
  [0, [2.26, 0.13], [2.325, 0.15], [2.350, 0.28], [2.360, 0.45], [2.348, 0.59], [2.325, 0.672], [2.272, 0.722], [2.205, 0.744], [2.11, 0.760]],
  [0.30, [2.25, 0.13], [2.315, 0.15], [2.341, 0.28], [2.350, 0.45], [2.336, 0.59], [2.312, 0.672], [2.258, 0.724], [2.188, 0.747], [2.09, 0.764]],
  [0.58, [2.20, 0.13], [2.268, 0.15], [2.298, 0.28], [2.304, 0.45], [2.284, 0.59], [2.252, 0.674], [2.190, 0.730], [2.110, 0.760], [2.01, 0.782]],
];
const CORNER_F = [
  [[0.74, 0.13, 2.08], [0.776, 0.15, 2.148], [0.800, 0.28, 2.186], [0.808, 0.45, 2.182], [0.798, 0.59, 2.148], [0.778, 0.686, 2.092], [0.744, 0.756, 2.012], [0.694, 0.798, 1.935], [0.612, 0.814, 1.88]],
  [[0.812, 0.135, 1.93], [0.852, 0.155, 1.972], [0.880, 0.29, 1.995], [0.890, 0.462, 1.99], [0.883, 0.605, 1.965], [0.858, 0.704, 1.925], [0.812, 0.774, 1.88], [0.738, 0.816, 1.845], [0.628, 0.832, 1.82]],
];
const CORNER_R = [
  [[0.80, 0.20, -1.98], [0.835, 0.22, -2.00], [0.870, 0.35, -2.035], [0.888, 0.53, -2.05], [0.890, 0.71, -2.03], [0.886, 0.876, -2.01], [0.868, 0.962, -1.995], [0.806, 1.012, -1.985], [0.650, 1.029, -1.975]],
  [[0.72, 0.21, -2.13], [0.755, 0.23, -2.178], [0.790, 0.36, -2.232], [0.812, 0.545, -2.250], [0.814, 0.70, -2.214], [0.808, 0.860, -2.180], [0.792, 0.954, -2.170], [0.738, 1.018, -2.172], [0.625, 1.031, -2.115]],
];
const REAR = [
  [0.58, [-2.18, 0.21], [-2.240, 0.23], [-2.312, 0.38], [-2.335, 0.56], [-2.292, 0.70], [-2.244, 0.858], [-2.246, 0.955], [-2.268, 1.022], [-2.17, 1.034]],
  [0.30, [-2.19, 0.21], [-2.252, 0.23], [-2.334, 0.38], [-2.360, 0.56], [-2.312, 0.70], [-2.262, 0.858], [-2.264, 0.955], [-2.288, 1.024], [-2.185, 1.036]],
  [0, [-2.195, 0.21], [-2.258, 0.23], [-2.340, 0.38], [-2.366, 0.56], [-2.318, 0.70], [-2.268, 0.858], [-2.270, 0.955], [-2.294, 1.024], [-2.19, 1.036]],
];
/** Cabine: base, dois pontos do vidro e borda do teto, do centro do para-brisa ao centro do vidro traseiro. */
const CABIN = [
  [[0.000, 0.950, 0.93], [0, 1.085, 0.675], [0, 1.215, 0.42], [0, 1.334, 0.16]],
  [[0.350, 0.950, 0.90], [0.345, 1.083, 0.653], [0.332, 1.212, 0.404], [0.315, 1.329, 0.148]],
  [[0.590, 0.946, 0.80], [0.568, 1.078, 0.575], [0.538, 1.206, 0.342], [0.500, 1.318, 0.105]],
  [[0.668, 0.940, 0.69], [0.662, 1.072, 0.472], [0.624, 1.199, 0.258], [0.578, 1.303, 0.045]],
  [[0.697, 0.946, 0.48], [0.697, 1.070, 0.305], [0.658, 1.196, 0.130], [0.608, 1.297, -0.05]],
  [[0.711, 0.958, 0.05], [0.716, 1.076, -0.055], [0.677, 1.197, -0.165], [0.620, 1.300, -0.28]],
  [[0.717, 0.975, -0.45], [0.724, 1.086, -0.485], [0.681, 1.196, -0.535], [0.618, 1.290, -0.60]],
  [[0.714, 0.989, -0.88], [0.712, 1.086, -0.845], [0.662, 1.181, -0.825], [0.598, 1.266, -0.825]],
  [[0.693, 1.003, -1.25], [0.676, 1.087, -1.135], [0.621, 1.171, -1.035], [0.557, 1.244, -0.965]],
  [[0.624, 1.018, -1.53], [0.592, 1.092, -1.335], [0.538, 1.166, -1.175], [0.480, 1.236, -1.035]],
  [[0.420, 1.031, -1.67], [0.390, 1.101, -1.445], [0.358, 1.176, -1.245], [0.325, 1.246, -1.075]],
  [[0.000, 1.036, -1.71], [0, 1.108, -1.475], [0, 1.186, -1.265], [0, 1.258, -1.09]],
];

export const gtr = {
  crease: { t: { 1: 0.5, 5: 0.5, 6: 0.5, 7: 0.4 }, s: { 3: 0.35, 20: 0.6 } },
  arch: 0.392, cowlZ: 0.80, deckZ: -1.5, beltY: 0.955, sillY: 0.128, xF: 0.79, xR: 0.80, lowR: 0.21, tipR: 0.06, deckW: 0.72,
  side: { z0: 1.75, z1: -1.78 }, door: { z0: 0.70, z1: -0.62, y: 0.205 }, roofPeak: [0.36, 1.368],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.1, C0: 8.12, C1: 9.32, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'gtr', rim: 0.735, spokes: 7, fork: 0.135, dish: 0.034 },
  shape: { doors: 2, seats: 4, head: 'led' }, cover: [0.45, 0.03, 0.02],
  lip: { y: 0.148, x: 0.70, stock: [0.03, 0.128, 0.026, K.gloss, 1.0] }, sill: [0.018, 0.062, K.gloss],
  exhaust: [[0.632, 0.312, -2.235], [0.482, 0.312, -2.255]],
  mirror: { x: 0.965, y: 1.045, z: 0.47, w: 0.215, h: 0.135, d: 0.125, fx: 0.735, fy: 0.965, fz: 0.50 },
  hood: {
    s: 2.0, zc: 0.66, gap: 0.045, crown: 0.012,
    /** Ressalto central e vincos que descem até a grade. */
    relief: (x, z, u) => { const t = clamp((z - 0.9) / 1.2, 0, 1), w = lerp(0.43, 0.30, t), e = sm(0, 0.12, u < 1 ? 1 - u : 0); return e * sm(2.12, 1.75, z) * (0.017 * (1 - sm(w - 0.03, w + 0.02, x)) + 0.006 * Math.exp(-(((x - 0.12) / 0.05) ** 2)) * -0.5); },
  },
  deck: { z: -1.5, s: 9.35, sr: 20.0, crown: 0.0, relief: (x, z, u, v) => 0.008 * sm(0.45, 0.8, v) * (1 - sm(0.8, 1, v)) * (1 - u ** 4) },
  net(kit) {
    const wd = [0, 0.04, 0.075][kit.fenders || 0], g = (z) => Math.exp(-(((z - 1.39) / 0.46) ** 6)) + Math.exp(-(((z + 1.39) / 0.48) ** 6)), wj = [0.7, 1, 1, 1, 1, 0.9, 0.6, 0.25, 0];
    const mouth = kit.frontBumper === 3 ? 0.012 : 0;
    return [...FRONT.map(([x, ...r]) => r.map(([z, y], j) => [x, y, z + (j > 0 && j < 4 ? mouth : 0)])), ...CORNER_F, ...SIDE.map(([z, ...r]) => r.map(([x, y], j) => [x + wd * g(z) * wj[j], y, z])), ...CORNER_R, ...REAR.map(([x, ...r]) => r.map(([z, y]) => [x, y, z]))];
  },
  cabin: () => CABIN,
  /** Janela lateral que afina para trás, com o corte característico na coluna. */
  window: () => ({ lo: (s) => (s < 7.0 ? 0.1 : lerp(0.1, 1.55, ((s - 7.0) / 1.12) ** 1.7)), hi: (s) => (s < 6.7 ? 2.78 : lerp(2.78, 1.55, ((s - 6.7) / 1.42) ** 1.5)), knots: [6.7, 7.0, 7.6], frame: 0.12 }),

  details(c) { front(c); side(c); rear(c); },
  wing(c) {
    const { B, hi, mid } = c, y0 = 1.158, w = 0.735, z0 = -2.155, y = (x) => y0 - 0.012 * (x / w) ** 2 - 0.045 * Math.max(0, Math.abs(x / w) - 0.86) / 0.14, z = (x) => z0 + 0.075 * (x / w) ** 2; blade(B, w, 0.235, 0.02, 0.1, y, z, K.paint, hi ? 26 : 10, hi ? 12 : 6);
    if (!mid) return; B.grid(hi ? 4 : 2, hi ? 10 : 6, (i, j) => { const t = i / (hi ? 4 : 2), a = (j / (hi ? 10 : 6)) * Math.PI * 2; return [lerp(0.60, 0.645, t) + Math.cos(a) * 0.014, lerp(1.015, y(0.645) - 0.004, t), lerp(-2.02, -2.10, t) + Math.sin(a) * 0.065]; }, K.paint, { mirror: true, ref: [0.62, 1.08, -2.06] });
    B.grid(8, 1, (i, j) => { const x = lerp(-0.14, 0.14, i / 8); return [x, y(x) - 0.002 + j * 0.011, z(x) - 0.1185]; }, K.brake, { ref: [0, 1.15, 0] });
  },
};

function front(c) {
  const { net, L, hi, mid, holes, f, kit, GL } = c, big = kit.frontBumper === 3, J = net.J;
  // boca: trapézio largo embaixo
  const mouth = opening(net, 'f', [[0, big ? 0.165 : 0.19], [0.555, big ? 0.165 : 0.19], [0.645, 0.30]], [[0, 0.632], [0.415, 0.632], [0.475, 0.612], [0.645, 0.325]], mid ? 0.05 : 0.3);
  // tomada lateral com os filetes de LED
  const duct = opening(net, 'f', [[0.70, 0.235], [0.765, 0.262]], [[0.70, 0.455], [0.765, 0.415]], 0.05);
  // farol: sobe da frente pelo para-lama, em forma de raio
  const lamp = opening(net, 'f', [[0.545, 0.672], [0.650, 0.612], [0.745, 0.606], [1.95, 0.640, 's'], [1.80, 0.715, 's'], [1.52, 0.848, 's']], [[0.545, 0.678], [0.590, 0.738], [0.655, 0.772], [1.86, 0.792, 's'], [1.72, 0.822, 's'], [1.52, 0.851, 's']], 0.045);
  if (!mid) { const S = (h, n) => span(h.a, h.b, n); panel(L, net, S(mouth, 4), mouth.lo, mouth.hi, 1, K.trim, { off: 0.03 }); panel(L, net, S(lamp, 5), lamp.lo, lamp.hi, 1, K.head, { off: 0.024 }); f.badgeF = null; f.plateF = [0, 0.3, f.frontZ(0, 0.3) + 0.012]; f.badgeR = [0, 0.95, f.rearZ(0, 0.95) - 0.006]; return; }
  holes.push(mouth, lamp, duct); const at = (h, u, v) => { const s = lerp(h.a, h.b, u); return [s, lerp(h.lo(s), h.hi(s), v)]; };
  // boca: borda, túnel, colmeia e intercooler ao fundo
  sweep(L, net, outline(net, mouth, hi ? 22 : 10), [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.014, K.gloss], [0.02, 0.085, K.trim]]); panel(L, net, span(mouth.a, mouth.b, hi ? 14 : 6, false, mouth.knots), mouth.lo, mouth.hi, 2, K.trim, { off: -0.085 });
  if (big || hi) panel(L, net, span(0, mouth.b * 0.72, 8), (s) => net.ty(s, 0.235), (s) => net.ty(s, 0.52), 1, K.disc, { off: -0.074, col: [0.16, 0.165, 0.17, 0.55, 0.7] });
  const bars = hi ? 9 : 5; for (let k = 1; k < bars; k++) { const y = lerp(0.215, 0.605, k / bars), sEnd = (() => { let s = mouth.b; for (let i = 0; i < 40 && !(mouth.lo(s) < net.ty(s, y) - 0.02 && mouth.hi(s) > net.ty(s, y) + 0.02); i++) s -= mouth.b / 40; return s; })(); const S = span(0, sEnd, hi ? 12 : 5); panel(L, net, S, (s) => net.ty(s, y - 0.0045), (s) => net.ty(s, y + 0.0045), 1, K.gloss, { off: -0.03 }); }
  if (hi) for (let k = 1; k < 15; k++) { const x = k * 0.041, s = net.sx(x, 3); if (s > mouth.b - 0.05) break; panel(L, net, [net.sx(x - 0.003, 3), net.sx(x + 0.003, 3)], (q) => mouth.lo(q) + 0.02, (q) => mouth.hi(q) - 0.02, 1, K.gloss, { off: -0.034 }); }
  // moldura acetinada em "V" acompanhando a boca por dentro
  { const V = [[0, 0.612], [0.40, 0.612], [0.452, 0.592], [0.535, 0.455], [0.44, 0.245]]; sweep(L, net, { pts: net.path('f', V, 0.05), open: true, noSnap: true }, [[-0.011, 0.03], [-0.011, 0.004, K.rim], [0.011, 0.004, K.rim], [0.011, 0.03, K.rim]], { col: [0.30, 0.305, 0.32, 0.34, 0.95] }); }
  // barra preta que atravessa a boca e apoia o emblema
  panel(L, net, span(0, net.sx(0.43, 4), hi ? 10 : 4), (s) => net.ty(s, 0.528), (s) => net.ty(s, 0.602), 2, K.gloss, { off: -0.012 });
  // dutos laterais
  sweep(L, net, outline(net, duct, 6), [[0, 0], [0.004, 0.003, K.paint], [0.008, 0.05, K.trim]]); panel(L, net, span(duct.a, duct.b, 3), duct.lo, duct.hi, 1, K.trim, { off: -0.05 });
  panel(L, net, span(...[0.12, 0.34].map((u) => lerp(duct.a, duct.b, u)), 2), (s) => net.ty(s, 0.275), (s) => net.ty(s, 0.43), 4, K.head, { off: -0.006 });
  // farol
  sweep(L, net, outline(net, lamp, hi ? 30 : 14), [[0, 0], [0.003, 0.003, K.paint], [0.006, 0.012, K.gloss], [0.011, 0.045, K.gloss]]); const SL = span(lamp.a, lamp.b, hi ? 26 : 12, false, lamp.knots); panel(L, net, SL, lamp.lo, lamp.hi, 2, K.gloss, { off: -0.045 });
  const strip = (u0, u1, v0, v1, k, off) => { const S = span(lerp(lamp.a, lamp.b, u0), lerp(lamp.a, lamp.b, u1), hi ? 18 : 8); panel(L, net, S, (s) => lerp(lamp.lo(s), lamp.hi(s), v0), (s) => lerp(lamp.lo(s), lamp.hi(s), v1), 1, k, { off }); };
  strip(0.04, 0.95, 0.10, 0.20, K.head, -0.010); strip(0.60, 0.95, 0.72, 0.84, K.head, -0.012); strip(0.66, 0.90, 0.36, 0.60, K.signal, -0.02); if (hi) { strip(0.04, 0.95, 0.02, 0.09, K.chrome, -0.016); strip(0.62, 0.93, 0.27, 0.33, K.chrome, -0.018); }
  for (const [u, v, r] of [[0.27, 0.58, 0.044], [0.46, 0.58, 0.040]]) { const [s, t] = at(lamp, u, v), p = net.p(s, t), n = net.n(s, t), d = [n[0] * 0.45, n[1] * 0.3, 1], l = Math.hypot(...d), dir = d.map((x) => x / l), rot = [-Math.asin(dir[1]), Math.atan2(dir[0], dir[2]), 0], o = 0.03; L.lathe(p[0] - n[0] * o, p[1] - n[1] * o, p[2] - n[2] * o, [[-0.02, r * 1.12], [0.008, r * 1.12], [0.012, r * 1.02], [0.004, r * 0.92], [0.012, r * 0.72], [0.018, r * 0.4], [0.02, 0.001]], hi ? 22 : 10, K.chrome, { axis: 'z', rot, kinds: [K.gloss, K.chrome, K.chrome, K.head, K.head, K.head] }); }
  panel(GL, net, SL, lamp.lo, lamp.hi, hi ? 3 : 1, K.glass, { off: -0.0005 });
  // capô: vinco de encaixe, entradas NACA e bicos
  { const s = net.S(2.9); c.hoodFrom = s; c.seams.push(['f', [[0, 0.655], [0.30, 0.656], [0.540, 0.668]], 0.005], ['st', [0, 0.25, 0.5, 0.75, 1].map((k) => [s, lerp(J - 0.02, lamp.hi(s), k)]), 0.006]); } // o recorte do capô desce até o farol
  if (hi) { const g = c.hood, at = (u, v) => [lerp(0.24 + 0.07 * v, 0.46 - 0.01 * v, u), lerp(0.62, 0.46, v)], duct = (u, v) => g(...at(u, v)); duct.n = (u, v) => g.n(...at(u, v)); sheet(c.HL || L, duct, 6, 8, K.trim, { off: 0.0035 }); }
  f.badgeF = [0, 0.566, f.frontZ(0, 0.566) + 0.002]; f.badgeScale = 1; f.plateF = [0, 0.272, f.frontZ(0, 0.272) + 0.014]; f.badgeR = [0, 0.952, f.rearZ(0, 0.952) - 0.006]; f.nameR = [-0.27, 0.80, f.rearZ(0.27, 0.80) - 0.007]; f.nameLean = 0.006; void J;
}

function side(c) {
  const { net, L, hi, mid, holes, f } = c; if (!mid) return;
  // saída de ar atrás da roda dianteira, com aleta
  const vent = opening(net, 's', [[0.945, 0.50], [0.845, 0.535]], [[0.945, 0.735], [0.845, 0.79]], 0.05); holes.push(vent);
  sweep(L, net, outline(net, vent, 6), [[0, 0], [0.004, 0.003, K.paint], [0.007, 0.045, K.trim]]); panel(L, net, span(vent.a, vent.b, 2), vent.lo, vent.hi, 1, K.trim, { off: -0.045 }); if (hi) panel(L, net, span(lerp(vent.a, vent.b, 0.3), lerp(vent.a, vent.b, 0.62), 2), (s) => vent.lo(s) + 0.05, (s) => vent.hi(s) - 0.05, 3, K.paint, { off: (u) => -0.022 + 0.018 * u });
  const D = c.D.door, S = c.seams; if (hi) {
    S.push(['s', [[D.z0, 0.925], [D.z0 + 0.004, 0.70], [D.z0 - 0.03, 0.35], [D.z0 - 0.10, D.y], [D.z1 + 0.10, D.y], [D.z1 + 0.015, 0.38], [D.z1 - 0.045, 0.70], [D.z1 - 0.02, 0.965]], 0.007]);
    S.push(['s', [[1.775, 0.545], [1.85, 0.59], [1.895, 0.645]], 0.005]);
    // maçaneta embutida e tampa do tanque
    const h = [[-0.30, 0.812], [-0.52, 0.822]]; const a = net.loc('s', ...h[0]), b = net.loc('s', ...h[1]), H = span(a[0], b[0], 6), y = (s) => lerp(0.812, 0.822, (s - a[0]) / (b[0] - a[0])); panel(c.DL, net, H, (s) => net.ty(s, y(s) - 0.017), (s) => net.ty(s, y(s) + 0.017), 2, K.gloss, { off: 0.0012 }); panel(c.DL, net, span(a[0] + 0.04, b[0] - 0.12, 6), (s) => net.ty(s, y(s) - 0.011), (s) => net.ty(s, y(s) + 0.012), 2, K.paint, { off: (u, v) => 0.004 + 0.007 * Math.sin(Math.PI * v) });
    void L; void f;
  }
}

function rear(c) {
  const { net, L, hi, mid, holes, f, kit } = c, I = net.I, LAMPS = [[0.692, 0.862, 0.092], [0.482, 0.862, 0.083]], ctr = f.rearZ(0, 0.6);
  f.plateR = [0, 0.632, ctr + 0.004];
  if (!mid) { for (const [x, y, r] of LAMPS) L.lathe(x, y, f.rearZ(x, y) - 0.006, [[0, r], [-0.008, r * 0.6], [-0.01, 0.002]], 10, K.brake, { axis: 'z' }); const s0 = net.sx(0.78, 2, true); panel(L, net, span(s0, I, 4), (s) => net.ty(s, 0.235), (s) => net.ty(s, 0.40), 1, K.trim, { off: 0.02 }); return; }
  for (const [x, y, r] of LAMPS) {
    const h = circle(net, 'r', x, y, r); holes.push(h); const n = hi ? 28 : 14, z = f.rearZ(x, y), W = K; sweep(L, net, outline(net, h, hi ? 24 : 10), [[0, 0], [0.003, 0.003, K.paint], [0.007, 0.006, K.gloss], [0.010, 0.036, K.gloss]]);
    // copo recuado, anel de LED e centro, alinhados à curva da traseira
    const nn = net.n(...net.loc('r', x, y)), rot = [Math.asin(nn[1]) * 0.9, -Math.asin(nn[0]) * 0.9, 0], inner = x < 0.6, C = [x - nn[0] * 0.036, y - nn[1] * 0.036, z - nn[2] * 0.036], ring = (pr, k, m = n, o = {}) => L.lathe(...C, pr, m, k, { axis: 'z', rot, ...o }), RED = [0.30, 0.008, 0.012, 0.12, 0];
    ring([[-0.004, r], [0, r * 0.9], [0.004, r * 0.55], [0.002, 0.002]], W.gloss); ring([[0, r * 0.93], [-0.021, r * 0.89], [-0.025, r * 0.80], [-0.021, r * 0.70], [0, r * 0.66]], W.brake); ring([[0, r * 0.63], [-0.012, r * 0.61], [-0.012, r * 0.56], [0.002, r * 0.53]], W.chrome);
    ring([[0, r * 0.5], [-0.014, r * 0.46], [-0.02, r * 0.3], [-0.022, 0.002]], inner ? W.signal : W.brake, hi ? 20 : 10, { col: inner ? RED : null });
  }
  // nicho da placa
  const plate = opening(net, 'r', [[0.262, 0.585], [0.236, 0.548], [0, 0.548]], [[0.262, 0.69], [0.236, 0.715], [0, 0.715]], 0.05); holes.push(plate);
  sweep(L, net, outline(net, plate, 8), [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.03, K.gloss]]); panel(L, net, span(plate.a, plate.b, 4), plate.lo, plate.hi, 1, K.trim, { off: -0.03 }); f.plateR = [0, 0.632, f.rearZ(0, 0.632) + 0.022]; f.plateLean = 0.0;
  // difusor preto com aletas e as saídas de escape encaixadas
  const dif = opening(net, 'r', [[0.775, 0.262], [0.72, 0.226], [0, 0.226]], [[0.775, 0.33], [0.735, 0.405], [0.40, 0.405], [0.34, 0.362], [0, 0.362]], 0.05); holes.push(dif);
  sweep(L, net, outline(net, dif, hi ? 22 : 10), [[0, 0], [0.005, 0.005, K.paint], [0.012, 0.016, K.gloss], [0.018, 0.06, K.trim]]); panel(L, net, span(dif.a, dif.b, hi ? 14 : 7, false, dif.knots), dif.lo, dif.hi, 2, K.trim, { off: -0.06 });
  if (!kit.rearBumper) for (const x of hi ? [0.07, 0.21, 0.345] : [0.12, 0.3]) { const y0 = 0.188, y1 = 0.352, z0 = f.rearZ(x, 0.36) + 0.012; L.grid(1, 3, (i, j) => [x + (i - 0.5) * 0.012, j === 0 ? y1 : j === 1 ? y0 + 0.03 : y0, [z0 + 0.012, z0 + 0.03, z0 + 0.06, z0 + 0.32][j]], K.gloss, { ref: [x, 0.4, 0] }); for (const s of [-1, 1]) L.grid(1, 1, (i, j) => [x + s * 0.006, j ? y1 : y0 + 0.01, i ? z0 + 0.32 : z0 + (j ? 0.012 : 0.05)], K.gloss, { ref: [x - s, 0.25, z0] }); }
  // luz de ré, refletor e vinco da tampa
  const bar = (x0, x1, y0, y1, k, off = 0.003) => { const S = span(net.loc('r', x1, (y0 + y1) / 2)[0], net.loc('r', x0, (y0 + y1) / 2)[0], 5); panel(L, net, S, (s) => net.ty(s, y0), (s) => net.ty(s, y1), 1, k, { off }); }; bar(0.60, 0.70, 0.452, 0.472, K.reverse); bar(0.715, 0.775, 0.452, 0.472, K.brake);
  c.seams.push(['r', [[0.77, 0.738], [0.55, 0.742], [0.30, 0.744], [0, 0.744]], 0.006], ['s', [[-1.775, 0.70], [-1.95, 0.718], [-2.08, 0.735]], 0.006]); if (hi) c.seams.push(['s', [[-1.60, 1.018], [-1.80, 1.022], [-1.93, 1.022]], 0.004]);
  if (hi) for (const x of [0.27]) { void x; }
  void sheet; void seam;
}
