/**
 * Porsche 911 Carrera (geração 992) — ficha de desenho em tamanho real: 4,519 m × 1,852 m × 1,298 m,
 * entre-eixos de 2,45 m. Modelado do zero por medidas; faróis redondos em pé nos para-lamas,
 * teto que desce numa curva só até a traseira, ancas largas, faixa de luz fina e motor atrás do eixo.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, outline, panel, span, sweep, sheet, circle } from './Surface.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };

/** Seções da lateral: z e nove pontos [x, y] da soleira até a borda do capô/janela. O para-lama fica acima do capô. */
export const SIDE = [
  [1.58, [0.845, 0.155], [0.870, 0.175], [0.893, 0.29], [0.905, 0.43], [0.903, 0.565], [0.882, 0.690], [0.834, 0.778], [0.745, 0.814], [0.615, 0.776]],
  [1.42, [0.850, 0.15], [0.875, 0.17], [0.900, 0.29], [0.913, 0.44], [0.912, 0.59], [0.895, 0.718], [0.847, 0.804], [0.752, 0.839], [0.625, 0.799]],
  [1.225, [0.850, 0.15], [0.876, 0.17], [0.902, 0.29], [0.915, 0.45], [0.916, 0.61], [0.901, 0.738], [0.854, 0.822], [0.757, 0.855], [0.637, 0.820]],
  [1.05, [0.846, 0.15], [0.872, 0.17], [0.896, 0.29], [0.907, 0.45], [0.909, 0.615], [0.897, 0.748], [0.852, 0.829], [0.760, 0.862], [0.650, 0.836]],
  [0.86, [0.840, 0.15], [0.866, 0.17], [0.885, 0.29], [0.888, 0.45], [0.893, 0.62], [0.887, 0.755], [0.848, 0.835], [0.768, 0.869], [0.668, 0.854]],
  [0.50, [0.832, 0.145], [0.862, 0.165], [0.874, 0.28], [0.864, 0.44], [0.874, 0.63], [0.878, 0.769], [0.848, 0.849], [0.780, 0.884], [0.712, 0.884]],
  [0.10, [0.832, 0.145], [0.862, 0.165], [0.875, 0.28], [0.859, 0.44], [0.874, 0.64], [0.882, 0.783], [0.856, 0.864], [0.792, 0.900], [0.728, 0.904]],
  [-0.30, [0.838, 0.145], [0.868, 0.165], [0.882, 0.28], [0.866, 0.44], [0.885, 0.65], [0.894, 0.798], [0.867, 0.880], [0.802, 0.917], [0.734, 0.923]],
  [-0.62, [0.846, 0.15], [0.878, 0.17], [0.897, 0.29], [0.893, 0.45], [0.910, 0.665], [0.913, 0.813], [0.884, 0.895], [0.813, 0.932], [0.730, 0.939]],
  [-0.84, [0.852, 0.15], [0.886, 0.17], [0.911, 0.29], [0.918, 0.455], [0.929, 0.675], [0.926, 0.823], [0.896, 0.907], [0.818, 0.944], [0.718, 0.950]],
  [-1.04, [0.855, 0.15], [0.891, 0.17], [0.919, 0.295], [0.931, 0.465], [0.939, 0.68], [0.934, 0.829], [0.902, 0.915], [0.818, 0.953], [0.700, 0.958]],
  [-1.225, [0.855, 0.155], [0.892, 0.175], [0.921, 0.30], [0.935, 0.47], [0.941, 0.68], [0.935, 0.829], [0.902, 0.916], [0.814, 0.955], [0.682, 0.956]],
  [-1.42, [0.848, 0.17], [0.886, 0.19], [0.914, 0.31], [0.928, 0.475], [0.933, 0.675], [0.925, 0.821], [0.891, 0.908], [0.801, 0.945], [0.660, 0.944]],
  [-1.62, [0.832, 0.19], [0.870, 0.21], [0.898, 0.325], [0.912, 0.485], [0.914, 0.665], [0.904, 0.803], [0.868, 0.887], [0.776, 0.921], [0.635, 0.918]],
];
/** Frente: x fixo e nove pontos [z, y]; cantos com [x, y, z]. */
export const FRONT = [
  [0, [2.12, 0.15], [2.185, 0.165], [2.230, 0.26], [2.247, 0.38], [2.243, 0.49], [2.200, 0.578], [2.120, 0.630], [2.02, 0.664], [1.88, 0.697]],
  [0.30, [2.105, 0.15], [2.168, 0.165], [2.212, 0.26], [2.229, 0.38], [2.224, 0.49], [2.181, 0.579], [2.101, 0.632], [2.00, 0.667], [1.86, 0.701]],
  [0.56, [2.035, 0.15], [2.100, 0.165], [2.145, 0.26], [2.160, 0.38], [2.152, 0.49], [2.112, 0.590], [2.040, 0.655], [1.93, 0.677], [1.80, 0.712]],
];
export const CORNER_F = [
  [[0.72, 0.15, 1.92], [0.755, 0.165, 1.985], [0.782, 0.26, 2.024], [0.793, 0.38, 2.028], [0.789, 0.49, 2.000], [0.774, 0.605, 1.970], [0.738, 0.712, 1.908], [0.672, 0.770, 1.800], [0.585, 0.742, 1.72]],
  [[0.80, 0.155, 1.77], [0.835, 0.175, 1.812], [0.862, 0.28, 1.830], [0.874, 0.41, 1.828], [0.870, 0.53, 1.806], [0.851, 0.655, 1.772], [0.805, 0.752, 1.715], [0.724, 0.798, 1.655], [0.603, 0.760, 1.62]],
];
export const CORNER_R = [
  [[0.775, 0.22, -1.85], [0.812, 0.24, -1.875], [0.845, 0.35, -1.905], [0.861, 0.50, -1.918], [0.861, 0.65, -1.905], [0.849, 0.770, -1.875], [0.812, 0.847, -1.850], [0.727, 0.882, -1.830], [0.592, 0.884, -1.80]],
  [[0.68, 0.24, -2.02], [0.715, 0.26, -2.065], [0.750, 0.37, -2.110], [0.767, 0.515, -2.122], [0.763, 0.640, -2.100], [0.749, 0.738, -2.055], [0.714, 0.812, -2.020], [0.645, 0.848, -1.990], [0.530, 0.856, -1.93]],
];
export const REAR = [
  [0.50, [-2.12, 0.25], [-2.175, 0.27], [-2.225, 0.38], [-2.241, 0.53], [-2.214, 0.645], [-2.160, 0.730], [-2.125, 0.800], [-2.090, 0.843], [-1.99, 0.856]],
  [0.26, [-2.155, 0.25], [-2.212, 0.27], [-2.262, 0.38], [-2.279, 0.53], [-2.252, 0.645], [-2.196, 0.730], [-2.160, 0.802], [-2.122, 0.848], [-2.01, 0.862]],
  [0, [-2.165, 0.25], [-2.222, 0.27], [-2.274, 0.38], [-2.291, 0.53], [-2.264, 0.645], [-2.207, 0.730], [-2.170, 0.803], [-2.132, 0.850], [-2.015, 0.864]],
];
/** Cabine: base, dois pontos do vidro e borda do teto. O vidro traseiro continua a linha do teto. */
export const CABIN = [
  [[0.000, 0.892, 0.82], [0, 1.020, 0.585], [0, 1.145, 0.345], [0, 1.250, 0.10]],
  [[0.350, 0.890, 0.795], [0.345, 1.017, 0.565], [0.330, 1.141, 0.327], [0.312, 1.245, 0.087]],
  [[0.585, 0.884, 0.71], [0.560, 1.009, 0.49], [0.525, 1.130, 0.265], [0.485, 1.232, 0.04]],
  [[0.668, 0.878, 0.605], [0.650, 1.001, 0.395], [0.608, 1.120, 0.185], [0.558, 1.216, -0.02]],
  [[0.696, 0.884, 0.40], [0.686, 1.001, 0.23], [0.640, 1.117, 0.06], [0.585, 1.211, -0.11]],
  [[0.712, 0.898, 0.02], [0.704, 1.008, -0.08], [0.656, 1.118, -0.18], [0.596, 1.213, -0.28]],
  [[0.716, 0.918, -0.40], [0.704, 1.016, -0.42], [0.653, 1.114, -0.46], [0.588, 1.201, -0.51]],
  [[0.708, 0.934, -0.80], [0.688, 1.015, -0.745], [0.630, 1.096, -0.72], [0.562, 1.169, -0.715]],
  [[0.682, 0.946, -1.18], [0.645, 1.018, -1.05], [0.588, 1.090, -0.94], [0.522, 1.158, -0.84]],
  [[0.600, 0.942, -1.50], [0.562, 1.017, -1.28], [0.508, 1.090, -1.08], [0.450, 1.158, -0.89]],
  [[0.400, 0.940, -1.62], [0.372, 1.023, -1.38], [0.340, 1.101, -1.145], [0.305, 1.170, -0.92]],
  [[0.000, 0.940, -1.66], [0, 1.028, -1.41], [0, 1.108, -1.165], [0, 1.179, -0.93]],
];
export const RL = [0.712, 0.655, 0.108]; // farol: centro x, y e raio, vistos de frente

export const carrera = {
  midEngine: true, glassBay: false,
  crease: { t: { 1: 0.5, 7: 0.25 }, s: { 20: 0.3 } },
  arch: 0.380, cowlZ: 0.725, deckZ: -1.57, bayZ: -1.42, beltY: 0.90, sillY: 0.148, xF: 0.79, xR: 0.81, lowR: 0.25, tipR: 0.050, deckW: 0.66,
  side: { z0: 1.56, z1: -1.58 }, door: { z0: 0.66, z1: -0.58, y: 0.215 }, roofPeak: [0.30, 1.298],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.2, C0: 8.12, C1: 9.32, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'carrera', rim: 0.730, spokes: 5, fork: 0.28, dish: 0.03, face0: [0.66, 0.67, 0.69, 0.24, 1] },
  shape: { doors: 2, seats: 4, head: 'led' }, cover: [0.03, 0.03, 0.035],
  lip: { y: 0.160, x: 0.62, stock: [0.012, 0.142, 0.018, K.trim, 0.95] }, sill: [0.010, 0.055, K.gloss],
  exhaust: [[0.520, 0.305, -2.120]],
  mirror: { x: 0.915, y: 0.985, z: 0.44, w: 0.195, h: 0.125, d: 0.12, fx: 0.735, fy: 0.900, fz: 0.47 },
  hood: {
    s: 2.0, zc: 0.605, gap: 0.04, crown: 0.012,
    /** Dois vincos discretos que acompanham os para-lamas. */
    relief: (x, z, u) => { const t = clamp((z - 0.8) / 1.0, 0, 1), w = lerp(0.42, 0.30, t); return sm(0, 0.12, u < 1 ? 1 - u : 0) * sm(1.92, 1.65, z) * sm(0.74, 0.95, z) * -0.006 * (1 - sm(w - 0.03, w + 0.03, x)); },
  },
  deck: { z: -1.57, s: 9.35, sr: 20.0, crown: 0.004, relief: (x, z, u, v) => 0.014 * sm(0.62, 1, v) * (1 - u ** 6) },
  net(kit) {
    const wd = [0, 0.035, 0.07][kit.fenders || 0], g = (z) => Math.exp(-(((z - 1.225) / 0.44) ** 6)) + Math.exp(-(((z + 1.225) / 0.46) ** 6)), wj = [0.7, 1, 1, 1, 1, 0.9, 0.6, 0.25, 0], mouth = kit.frontBumper === 3 ? 0.012 : 0;
    return [...FRONT.map(([x, ...r]) => r.map(([z, y], j) => [x, y, z + (j > 0 && j < 4 ? mouth : 0)])), ...CORNER_F, ...SIDE.map(([z, ...r]) => r.map(([x, y], j) => [Math.min(x, 0.9 + (x - 0.9) * 0.6) + wd * g(z) * wj[j], y, z])), ...CORNER_R, ...REAR.map(([x, ...r]) => r.map(([z, y]) => [x, y, z]))];
  },
  cabin: () => CABIN,
  /** Janela da porta e vidro traseiro lateral que fecha em ponta junto à coluna. */
  window: () => ({ lo: (s) => (s < 7.0 ? 0.1 : lerp(0.1, 1.15, ((s - 7.0) / 1.12) ** 1.8)), hi: (s) => (s < 6.4 ? 2.78 : lerp(2.78, 1.15, ((s - 6.4) / 1.72) ** 1.5)), knots: [6.4, 7.0, 7.6], frame: 0.11 }),

  details(c) { front(c); side(c); rear(c); lid(c); },
  wing() {},
};

function front(c) {
  const { net, L, hi, mid, holes, f, kit, GL } = c, big = kit.frontBumper === 3, y0 = big ? 0.185 : 0.202, [lx, ly, lr] = RL;
  const lamp = circle(net, 'f', lx, ly, lr);
  const mouth = opening(net, 'f', [[0, y0], [0.42, y0], [0.495, 0.228]], [[0, 0.322], [0.43, 0.322], [0.495, 0.300]], 0.05);
  const duct = opening(net, 'f', [[0.550, y0 + 0.004], [0.765, 0.218]], [[0.550, 0.315], [0.63, 0.352], [0.765, 0.360]], 0.05);
  f.badgeR = null; f.badgeF = [0, 0.655, f.frontZ(0, 0.655) + 0.004]; f.badgeTilt = 1.2; f.badgeScale = 0.8; f.plateF = [0, 0.425, f.frontZ(0, 0.425) + 0.012];
  if (!mid) { const S = (h, n) => span(h.a, h.b, n); for (const h of [mouth, duct]) panel(L, net, S(h, 4), h.lo, h.hi, 1, K.trim, { off: 0.02 }); panel(L, net, S(lamp, 5), lamp.lo, lamp.hi, 2, K.head, { off: 0.014 }); f.badgeF = null; return; }
  holes.push(lamp, mouth, duct);
  const IN = (h, v) => (s) => lerp(h.lo(s), h.hi(s), v);
  for (const [h, d] of [[mouth, 0.07], [duct, 0.08]]) { sweep(L, net, outline(net, h, hi ? 20 : 10), [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.014, K.trim], [0.018, d, K.trim]]); panel(L, net, span(h.a, h.b, hi ? 12 : 6, false, h.knots), h.lo, h.hi, 1, K.trim, { off: -d }); for (const v of hi ? [0.22, 0.48, 0.74] : [0.48]) panel(L, net, span(lerp(h.a, h.b, h === mouth ? 0 : 0.03), lerp(h.a, h.b, 0.96), hi ? 12 : 5), IN(h, v), IN(h, v + 0.07), 1, K.gloss, { off: -0.014 }); }
  // luz diurna e seta numa barra fina acima das entradas laterais
  { const bar = (y1, y2, k, o) => { const a = net.loc('f', 0.560, 0.388)[0], b = net.loc('f', 0.775, 0.402)[0], y = (s) => lerp(0.385, 0.402, (s - a) / (b - a)); panel(L, net, span(a, b, hi ? 8 : 4), (s) => net.ty(s, y(s) + y1), (s) => net.ty(s, y(s) + y2), 1, k, { off: o }); }; bar(-0.013, 0.013, K.gloss, 0.0015); bar(-0.007, 0.001, K.head, 0.003); bar(0.002, 0.008, K.signal, 0.003); }
  // farol redondo: aro, fundo preto, projetor e quatro pontos de luz
  sweep(L, net, outline(net, lamp, hi ? 36 : 18), [[0, 0], [0.002, 0.003, K.paint], [0.005, 0.004, K.gloss], [0.010, 0.030, K.gloss]]); const SL = span(lamp.a, lamp.b, hi ? 20 : 10, true); panel(L, net, SL, lamp.lo, lamp.hi, hi ? 4 : 2, K.gloss, { off: -0.03 });
  { const [s, t] = net.loc('f', lx, ly), p = net.p(s, t), n = net.n(s, t), d = [n[0] * 0.35, n[1] * 0.35, 1], l = Math.hypot(...d), rot = [-Math.asin(d[1] / l), Math.atan2(d[0], d[2]), 0], r = 0.044, o = 0.026; L.lathe(p[0] - n[0] * o, p[1] - n[1] * o, p[2] - n[2] * o, [[-0.015, r * 1.15], [0.008, r * 1.15], [0.012, r], [0.006, r * 0.9], [0.014, r * 0.6], [0.018, 0.001]], hi ? 20 : 10, K.chrome, { axis: 'z', rot, kinds: [K.gloss, K.chrome, K.chrome, K.head, K.head] });
    for (const [dx, dy] of [[-0.058, 0.050], [0.052, 0.054], [-0.062, -0.046], [0.050, -0.050]]) { const q = net.loc('f', lx + dx, ly + dy), a = net.sx(lx + dx - 0.015, q[1]), b = net.sx(lx + dx + 0.015, q[1]); panel(L, net, span(Math.min(a, b), Math.max(a, b), 3), (e) => net.ty(e, ly + dy - 0.008), (e) => net.ty(e, ly + dy + 0.008), 1, K.head, { off: -0.010 }); } }
  panel(GL, net, SL, lamp.lo, lamp.hi, hi ? 5 : 2, K.glass, { off: (u, v) => 0.001 + 0.006 * Math.sin(Math.PI * clamp(u, 0, 1)) * Math.sin(Math.PI * clamp(v, 0, 1)) });
  // recorte do porta-malas dianteiro e do para-choque
  c.hoodFrom = net.S(2.9); c.seams.push(['f', [[0, 0.617], [0.30, 0.622], [0.52, 0.640]], 0.005], ['f', [[0.52, 0.640], [0.575, 0.690]], 0.005]);
}

function side(c) {
  const { net, L, hi, mid } = c; if (!mid || !hi) return; const D = c.D.door, S = c.seams; void L;
  S.push(['s', [[D.z0, 0.865], [D.z0 + 0.008, 0.66], [D.z0 - 0.025, 0.34], [D.z0 - 0.08, D.y], [D.z1 + 0.13, D.y], [D.z1 + 0.03, 0.34], [D.z1 - 0.02, 0.62], [D.z1 + 0.01, 0.925]], 0.006]);
  S.push(['s', [[1.58, 0.45], [1.70, 0.475], [1.80, 0.52]], 0.004], ['s', [[-1.60, 0.62], [-1.76, 0.645], [-1.90, 0.665]], 0.005]);
  // maçaneta rente à porta
  const a = net.loc('s', -0.30, 0.752), b = net.loc('s', -0.50, 0.760), y = (s) => lerp(0.752, 0.760, (s - a[0]) / (b[0] - a[0])); panel(c.DL, net, span(a[0], b[0], 6), (s) => net.ty(s, y(s) - 0.016), (s) => net.ty(s, y(s) + 0.016), 2, K.gloss, { off: 0.0012 }); panel(c.DL, net, span(a[0], b[0], 8), (s) => net.ty(s, y(s) - 0.013), (s) => net.ty(s, y(s) + 0.013), 2, K.paint, { off: 0.0035 });
}

function rear(c) {
  const { net, L, hi, mid, holes, f, kit } = c, I = net.I; f.plateR = [0, 0.505, f.rearZ(0, 0.505) - 0.008];
  if (!mid) { const sa = net.sx(0.735, net.T(5), true), sd = net.sx(0.70, net.T(2), true); panel(L, net, span(sa, I, 6), (s) => net.ty(s, 0.712), (s) => net.ty(s, 0.752), 1, K.brake, { off: 0.012 }); panel(L, net, span(sd, I, 4), (s) => net.ty(s, 0.265), (s) => net.ty(s, 0.365), 1, K.trim, { off: 0.016 }); return; }
  // faixa de luz de lado a lado, mais alta nas pontas
  const b = opening(net, 'r', [[0.757, 0.692], [0.50, 0.710], [0, 0.714]], [[0.757, 0.768], [0.50, 0.750], [0, 0.744]], 0.05); holes.push(b); sweep(L, net, outline(net, b, hi ? 28 : 12), [[0, 0], [0.003, 0.003, K.paint], [0.007, 0.018, K.gloss]]); panel(L, net, span(b.a, b.b, hi ? 24 : 12, false, b.knots), b.lo, b.hi, 1, K.gloss, { off: -0.018 });
  panel(L, net, span(lerp(b.a, b.b, 0.03), b.b, hi ? 28 : 12, false, b.knots), (s) => lerp(b.lo(s), b.hi(s), 0.30), (s) => lerp(b.lo(s), b.hi(s), 0.76), hi ? 3 : 1, K.brake, { off: hi ? (u, v) => -0.004 + 0.007 * Math.sin(Math.PI * v) : 0 });
  // moldura preta abaixo da faixa
  panel(L, net, span(net.sx(0.60, net.T(4), true), I, hi ? 14 : 7), (s) => net.ty(s, 0.668), (s) => net.ty(s, 0.700), 1, K.gloss, { off: 0.002 }); for (const [x0, x1] of [[0.40, 0.46]]) panel(L, net, span(net.loc('r', x1, 0.684)[0], net.loc('r', x0, 0.684)[0], 3), (s) => net.ty(s, 0.676), (s) => net.ty(s, 0.691), 1, K.reverse, { off: 0.004 });
  const plate = opening(net, 'r', [[0.272, 0.450], [0.245, 0.425], [0, 0.425]], [[0.272, 0.565], [0.245, 0.585], [0, 0.585]], 0.05); holes.push(plate); sweep(L, net, outline(net, plate, 8), [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.026, K.gloss]]); panel(L, net, span(plate.a, plate.b, 4), plate.lo, plate.hi, 1, K.trim, { off: -0.026 }); f.plateR = [0, 0.503, f.rearZ(0, 0.503) + 0.016];
  // saídas de ar verticais nos cantos
  const v = opening(net, 'r', [[0.765, 0.455], [0.728, 0.445]], [[0.765, 0.605], [0.728, 0.612]], 0.05); holes.push(v); sweep(L, net, outline(net, v, 6), [[0, 0], [0.004, 0.003, K.paint], [0.008, 0.035, K.trim]]); panel(L, net, span(v.a, v.b, 3), v.lo, v.hi, 1, K.trim, { off: -0.035 });
  // parte de baixo preta, com as ponteiras dentro dela
  const dif = opening(net, 'r', [[0.72, 0.285], [0.66, 0.266], [0, 0.266]], [[0.72, 0.330], [0.66, 0.372], [0.38, 0.372], [0.33, 0.340], [0, 0.340]], 0.05); holes.push(dif); sweep(L, net, outline(net, dif, hi ? 22 : 10), [[0, 0], [0.005, 0.005, K.paint], [0.012, 0.014, K.gloss], [0.018, 0.05, K.trim]]); panel(L, net, span(dif.a, dif.b, hi ? 14 : 7, false, dif.knots), dif.lo, dif.hi, 1, K.trim, { off: -0.05 });
  if (!kit.rearBumper) for (const x of hi ? [0.07, 0.19] : [0.13]) L.rbox(x, 0.300, f.rearZ(x, 0.30) + 0.045, 0.010, 0.07, 0.08, 0.004, K.gloss, { seg: 1 });
  f.nameR = [-0.10, 0.630, f.rearZ(0.10, 0.630) - 0.006]; f.nameLean = 0.012;
}

/** Tampa do motor: grade preta com lâminas verticais e terceira luz de freio. */
export function lid(c) {
  const { hi, mid } = c; if (!mid) return; const G = c.HL || c.L, d = c.deck, n = hi ? 9 : 4; sheet(G, d, hi ? 10 : 5, hi ? 5 : 2, K.trim, { sub: [0, 0.70, 0.07, 0.56], off: 0.004 });
  for (let k = 0; k < n; k++) { const u = 0.05 + (k * 0.62) / n; sheet(G, d, 1, hi ? 5 : 2, K.gloss, { sub: [u, u + 0.34 / n, 0.09, 0.54], off: 0.013 }); } if (hi) sheet(G, d, 3, 1, K.brake, { sub: [0, 0.10, 0.575, 0.60], off: 0.005 });
}
