/**
 * McLaren P1 — ficha de desenho em tamanho real: 4,588 m × 1,946 m × 1,188 m, entre-eixos de 2,670 m.
 * Desenhado do zero em curvas de medida: cabine em gota adiantada com teto preto e tomada de ar em cima, duas saídas
 * de ar grandes no capô, porta escavada que vira a entrada do motor, traseira aberta com um fio de luz que contorna
 * a borda da carroceria, escape único no meio, difusor alto e asa que fica acima da tampa.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, outline, panel, sheet, span, sweep } from './Surface.js';
import { smooth, recess, patches, stripe, splitter } from './Detail.js';
import { body, cabin } from './Form.js';
import { blade } from './HeroKit.js';
import { outlet, sideVent, fins, scoop, ribbon } from './Aero.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };

const F = {
  side: {
    z: [1.70, 1.53, 1.335, 1.12, 0.92, 0.52, 0.06, -0.40, -0.72, -0.94, -1.14, -1.335, -1.52, -1.70],
    w: [[1.70, 0.912], [1.335, 0.950], [0.95, 0.928], [0.45, 0.908], [-0.30, 0.916], [-0.80, 0.950], [-1.20, 0.973], [-1.45, 0.970], [-1.70, 0.940]],
    yw: [[1.70, 0.560], [1.335, 0.640], [0.92, 0.655], [0.40, 0.690], [-0.30, 0.745], [-0.80, 0.782], [-1.30, 0.790], [-1.70, 0.775]],
    xt: [[1.70, 0.585], [1.335, 0.610], [0.92, 0.655], [0.52, 0.690], [0.06, 0.700], [-0.40, 0.680], [-0.72, 0.650], [-0.94, 0.622], [-1.335, 0.585], [-1.70, 0.560]],
    yt: [[1.70, 0.640], [1.335, 0.722], [0.92, 0.768], [0.52, 0.806], [0.06, 0.838], [-0.40, 0.862], [-0.72, 0.876], [-0.94, 0.884], [-1.335, 0.888], [-1.70, 0.872]],
    sill: [[1.70, 0.112], [0.90, 0.100], [-0.90, 0.100], [-1.70, 0.150]], tuck: 0.036, waist: [[1.30, 0.004], [0.88, 0.050], [0.35, 0.078], [-0.35, 0.070], [-0.85, 0.016], [-1.30, 0.004]],
    hump: [[1.65, 0.020], [1.30, 0.050], [0.95, 0.036], [0.45, 0.008], [-0.60, 0.006], [-1.10, 0.038], [-1.40, 0.044], [-1.70, 0.030]],
  },
  nose: { prof: [[0.112, 2.190], [0.128, 2.318], [0.205, 2.332], [0.300, 2.354], [0.384, 2.374], [0.446, 2.336], [0.502, 2.246], [0.546, 2.128], [0.586, 1.995]], xs: [0, 0.28, 0.56, 0.785, 0.876], bow: [0, 0.028, 0.118, 0.275, 0.440] },
  tail: { prof: [[0.255, -1.960], [0.275, -2.040], [0.370, -2.085], [0.500, -2.118], [0.625, -2.148], [0.735, -2.178], [0.812, -2.206], [0.862, -2.213], [0.884, -2.090]], xs: [0, 0.30, 0.60, 0.815, 0.902], bow: [0, 0.020, 0.085, 0.200, 0.350] },
};
const CABIN = cabin(F, [
  [0, 0.782, 1.130, 0, 1.148, 0.270], [0.345, 0.780, 1.100, 0.290, 1.144, 0.250], [0.575, 0.780, 0.990, 0.440, 1.132, 0.190], [0.655, 0.786, 0.850, 0.505, 1.114, 0.110],
  [0.60, 0.530, 1.106, 0.010], [0.16, 0.540, 1.110, -0.150], [-0.28, 0.520, 1.100, -0.360], [-0.62, 0.474, 1.078, -0.530], [-0.94, 0.415, 1.050, -0.670],
  [0.480, 0.900, -1.180, 0.355, 1.046, -0.760], [0.310, 0.906, -1.320, 0.240, 1.052, -0.800], [0, 0.908, -1.360, 0, 1.062, -0.815],
]);

export const p1 = {
  midEngine: true, glassBay: false, roofK: K.gloss, pillarK: K.gloss, pillarC: K.gloss,
  crease: { t: { 1: 0.5, 4: 0.35, 7: 0.25 }, s: { 3: 0.25, 20: 0.35 } },
  arch: 0.374, archTop: true, dashIn: true, cowlZ: 1.000, deckZ: -1.20, bayZ: -0.80, beltY: 0.838, sillY: 0.100, xF: 0.80, xR: 0.82, lowR: 0.24, tipR: 0.075, deckW: 0.60,
  side: { z0: 1.65, z1: -1.65 }, door: { z0: 0.84, z1: -0.46, y: 0.200 }, roofPeak: [0.42, 1.176],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.5, C0: 7.75, C1: 9.32, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'p1', rim: 0.752, spokes: 10, fork: 0.022, arm: 0.95, dish: 0.045, disc: 0.86, inset: 0.022, rear: [1.18, 1.060], face0: [0.30, 0.305, 0.32, 0.28, 1], edge0: [0.10, 0.102, 0.108, 0.38, 0.9] },
  shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.02, 0.02, 0.022],
  lip: { y: 0.128, x: 0.70, stock: null }, sill: [0.030, 0.070, K.gloss],
  exhaust: [[0, 0.560, -2.115]], single: true,
  mirror: { x: 0.985, y: 0.930, z: 0.62, w: 0.20, h: 0.095, d: 0.13, fx: 0.700, fy: 0.812, fz: 0.66, kind: K.paint, k: 0.40 },
  hood: {
    s: 2.0, zc: 0.86, gap: 0.045, crown: 0.012,
    /** Espinha central entre as duas saídas de ar, que ficam rebaixadas. */
    relief: (x, z, u) => sm(0, 0.10, 1 - u) * sm(1.85, 1.45, z) * sm(0.92, 1.12, z) * -0.030 * sm(0.03, 0.13, x) * (1 - sm(0.36, 0.52, x)),
  },
  deck: { z: -1.20, s: 9.02, sr: 20.0, crown: 0.0, relief: (x, z, u, v) => 0.010 * sm(0.6, 1, v) * (1 - u ** 6) },
  net: (kit) => body(F, 1.335, kit), cabin: () => CABIN,
  window: () => ({ lo: () => 0.1, hi: (s) => (s < 5.6 ? 2.78 : lerp(2.78, 0.75, ((s - 5.6) / 2.15) ** 1.25)), knots: [5.6, 6.2, 7.0], frame: 0.12 }),
  details(c) { front(c); side(c); rear(c); cover(c); },
  /** Asa ativa: na posição de pista, um palmo acima da tampa, em dois braços. */
  wing(c) {
    const { B, hi, mid } = c, w = 0.700, y = (x) => 1.060 - 0.030 * (x / w) ** 2 - 0.028 * Math.max(0, Math.abs(x / w) - 0.88) / 0.12, z = (x) => -2.015 + 0.055 * (x / w) ** 2; blade(B, w, 0.33, 0.024, 0.13, y, z, K.paint, hi ? 24 : 8, hi ? 12 : 6);
    if (mid) ribbon(B, 0.285, [[0.870, -1.930, 0.050], [0.950, -1.960, 0.042], [1.052, -1.990, 0.055]], 0.020, K.gloss);
  },
  extras(c) {
    const { B, hi, mid, kit, f } = c; if (!kit.frontBumper) splitter(c, 0.100, 0.016, 0.038, 1.72, K.gloss); if (!kit.roof && mid) scoop(c, c.roof, -0.235, -0.80, 0.150, 0.052);
    if (mid && !kit.exhaustTip) B.rbox(0, 0.560, f.rearZ(0, 0.56) + 0.060, 0.215, 0.150, 0.16, 0.035, K.gloss, { seg: hi ? 3 : 1 });
    if (mid && !kit.rearBumper) { const y0 = 0.150, z0 = -1.72, z1 = f.rearZ(0, 0.3) + 0.010; B.grid(hi ? 8 : 3, 2, (i, j) => { const t = i / (hi ? 8 : 3); return [[-0.62, 0, 0.62][j], y0 + 0.115 * t ** 1.6, lerp(z0, z1, t)]; }, K.gloss, { ref: [0, 1.0, -1.9] }); }
  },
};

/** Fio de luz: tira saltada que segue uma linha da lataria. */
const led = (c, view, pts, w, k, d) => sweep(c.L, c.net, { pts: c.net.path(view, pts, 0.02), open: true, noSnap: true }, [[-w / 2, d], [w / 2, d, k]]);

function front(c) {
  const { net, L, hi, mid, f, kit, GL } = c, y0 = kit.frontBumper === 3 ? 0.140 : 0.152;
  // entrada grande de cada lado do bico, embaixo do farol, e farol em gota que sobe pelo para-lama
  const duct = opening(net, 'f', [[0.215, y0], [0.640, y0 + 0.004], [0.800, y0 + 0.034]], [[0.215, y0 + 0.070], [0.330, 0.310], [0.470, 0.366], [0.800, 0.384]], 0.05);
  const lamp = opening(net, 'f', [[0.440, 0.424], [0.560, 0.398], [0.700, 0.404], [0.800, 0.434]], smooth([[0.440, 0.430], [0.560, 0.474], [0.680, 0.530], [0.760, 0.562], [0.800, 0.560]], 2), 0.045);
  { const t = net.ty(0, 0.488), p = net.p(0, t), n = net.n(0, t); f.badgeF = [0, p[1] + n[1] * 0.006, p[2] + n[2] * 0.006]; f.badgeTilt = Math.asin(n[1]); f.badgeScale = 0.8; } f.plateF = [0, 0.262, f.frontZ(0, 0.262) + 0.012];
  if (!mid) { patches(c, [[duct, K.trim, 4], [lamp, K.head, 4]]); f.badgeF = null; return; }
  recess(c, L, duct, [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.016, K.gloss], [0.020, 0.11, K.trim]], K.trim, hi ? 20 : 10); const IN = (h, v) => (s) => lerp(h.lo(s), h.hi(s), v);
  for (const v of hi ? [0.16, 0.34, 0.52, 0.70, 0.86] : [0.3, 0.65]) panel(L, net, span(lerp(duct.a, duct.b, 0.04), lerp(duct.a, duct.b, 0.96), hi ? 10 : 5), IN(duct, v), IN(duct, v + 0.022), 1, K.gloss, { off: -0.06 });
  // lâmina da cor do carro que atravessa a entrada e segura a ponta do bico
  { const P = net.path('f', [[0.805, 0.214], [0.690, 0.198], [0.560, 0.232], [0.420, 0.345]], 0.04), w = 0.034; sweep(L, net, { pts: P, open: true, noSnap: true }, [[-w / 2, 0.045], [-w / 2, 0.002, K.paint], [w / 2, 0.002, K.paint], [w / 2, 0.045, K.paint]]); }
  recess(c, L, lamp, [[0, 0], [0.003, 0.003, K.paint], [0.006, 0.010, K.gloss], [0.010, 0.036, K.gloss]], K.gloss, hi ? 26 : 12);
  // a curva de luz e o projetor
  { const P = smooth([[0.460, 0.433], [0.560, 0.424], [0.680, 0.440], [0.752, 0.488], [0.782, 0.540]], hi ? 4 : 2); led(c, 'f', P, 0.018, K.head, 0.008); led(c, 'f', P.map(([x, y]) => [x - 0.006, y + 0.018]), 0.005, K.signal, 0.010); for (const [x, y] of [[0.640, 0.474], [0.700, 0.500]]) { const [s, t] = net.loc('f', x, y), p = net.p(s, t), n = net.n(s, t), r = 0.021, o = 0.028; L.lathe(p[0] - n[0] * o, p[1] - n[1] * o, p[2] - n[2] * o, [[-0.012, r * 1.12], [0.010, r * 1.12], [0.012, r], [0.008, r * 0.6], [0.013, 0.001]], hi ? 16 : 8, K.chrome, { axis: 'z', rot: [0, n[0] * 0.5, 0], kinds: [K.gloss, K.chrome, K.head, K.head] }); } }
  panel(GL, net, span(lamp.a, lamp.b, hi ? 18 : 8, false, lamp.knots), lamp.lo, lamp.hi, hi ? 3 : 1, K.glass, { off: -0.0005 });
  // saídas de ar do capô: abrem para os lados perto do para-brisa
  outlet(c, c.hood, 1.62, 1.03, 0.060, (z) => lerp(0.235, 0.430, sm(1.62, 1.10, z)), { n: 3, lip: 0.010, slat: K.gloss });
  c.hoodFrom = net.S(3.0); c.seams.push(['f', [[0, 0.500], [0.30, 0.506], [0.44, 0.470]], 0.005]);
}

function side(c) {
  const { net, L, DL, hi, mid, D } = c, d = D.door, S = c.seams;
  // porta escavada: faixa preta que nasce no meio da porta e termina na entrada do motor, embaixo do ombro
  const lo = [[0.30, 0.470], [-0.10, 0.430], [-0.46, 0.420]], up = [[0.30, 0.480], [-0.10, 0.560], [-0.46, 0.668]], A = opening(net, 's', lo, up, 0.05), G = hi ? DL : L;
  sideVent(c, [[-0.485, 0.418], [-0.700, 0.436], [-0.840, 0.505]], [[-0.485, 0.676], [-0.700, 0.728], [-0.840, 0.735]], { depth: 0.10, bars: 0 }); if (!mid) { patches(c, [[A, K.gloss, 4, 0.012]]); return; }
  panel(G, net, span(A.a, A.b, hi ? 12 : 6), A.lo, A.hi, hi ? 4 : 2, K.gloss, { off: (u, v) => 0.0022 + 0 * u * v });
  // tendão da cor do carro que separa a faixa preta em duas
  { const y = (z) => lerp(0.475, 0.545, clamp((0.20 - z) / 0.66, 0, 1)), P = Array.from({ length: hi ? 9 : 4 }, (_, i, a) => { const z = lerp(0.18, -0.455, i / (hi ? 8 : 3)); void a; return [z, y(z)]; }); sweep(G, net, { pts: net.path('s', P, 0.04), open: true, noSnap: true }, [[-0.013, -0.002], [-0.007, -0.012, K.paint], [0.007, -0.012, K.paint], [0.013, -0.002, K.paint]]); }
  // saída fina atrás da roda da frente
  sideVent(c, [[0.905, 0.330], [0.862, 0.330]], [[0.905, 0.560], [0.862, 0.590]], { depth: 0.04 });
  if (!hi) return; S.push(['s', [[d.z0, 0.780], [d.z0 + 0.004, 0.60], [d.z0 - 0.03, 0.32], [d.z0 - 0.12, d.y], [d.z1 + 0.14, d.y], [d.z1 + 0.03, 0.34], [d.z1, 0.55], [d.z1 + 0.01, 0.862]], 0.006]);
  S.push(['s', [[1.70, 0.36], [1.80, 0.38], [1.90, 0.41]], 0.005], ['s', [[-1.62, 0.52], [-1.72, 0.56], [-1.80, 0.60]], 0.005]);
}

function rear(c) {
  const { net, L, hi, mid, f, kit } = c, I = net.I;
  // traseira aberta: tela preta de ponta a ponta, contornada pelo fio de luz
  const g = opening(net, 'r', [[0.846, 0.450], [0.790, 0.345], [0.660, 0.290], [0, 0.290]], [[0.846, 0.680], [0.815, 0.748], [0.735, 0.790], [0.500, 0.812], [0, 0.818]], 0.05), edge = [[0.822, 0.452], [0.838, 0.540], [0.834, 0.664], [0.804, 0.734], [0.730, 0.780], [0.500, 0.803], [0.250, 0.809]];
  f.plateR = [0, 0.400, f.rearZ(0, 0.400) - 0.006]; if (!mid) { patches(c, [[g, K.trim, 6, 0.012]]); stripe(c, 'r', [[0.80, 0.755], [0.40, 0.800]], 0.026, K.brake, -0.022); return; }
  recess(c, L, g, [[0, 0], [0.005, 0.005, K.paint], [0.014, 0.012, K.gloss], [0.022, 0.060, K.trim]], K.trim, hi ? 34 : 16); led(c, 'r', smooth(edge, hi ? 3 : 1), 0.019, K.brake, 0.002); led(c, 'r', [[0.812, 0.500], [0.822, 0.550], [0.820, 0.620]], 0.010, K.signal, 0.012);
  // telas: barras finas deitadas e quatro travessas em pé
  for (const y of hi ? [0.350, 0.385, 0.455, 0.490, 0.525, 0.595, 0.630, 0.665, 0.700, 0.735, 0.770] : [0.45, 0.60, 0.72]) stripe(c, 'r', [[y > 0.74 ? 0.70 : y < 0.40 ? 0.70 : 0.80, y], [0, y]], hi ? 0.006 : 0.010, K.gloss, 0.040); if (hi) for (const x of [0.12, 0.24, 0.36, 0.48, 0.60, 0.72]) stripe(c, 'r', [[x, 0.310], [x, 0.780]], 0.006, K.gloss, 0.042);
  stripe(c, 'r', [[0.80, 0.555], [0.30, 0.555]], 0.022, K.gloss, 0.018); stripe(c, 'r', [[0.055, 0.300], [0, 0.300]], 0.026, K.reverse, 0.010);
  f.plateR = [0, 0.405, f.rearZ(0, 0.405) + 0.016]; f.badgeR = null; f.nameR = [-0.42, 0.712, f.rearZ(0.42, 0.712) + 0.028]; f.nameLean = 0.03;
  if (!kit.rearBumper) fins(c, [0.105, 0.265, 0.425, 0.585], 0.165, 0.150, 0.26, 0.055);
}

/** Tampa preta sobre o motor, com lâminas, ligada ao teto. */
function cover(c) {
  const { L, cab, hi, mid } = c, C = c.D.cabS, gI = cab.I, gJ = cab.J; panel(L, cab, span(C.C1 + 0.02, gI, hi ? 10 : 4), 0.02, gJ - 0.02, hi ? 4 : 1, K.gloss, { off: 0.004 }); if (!mid) return; const n = hi ? 10 : 5, m = hi ? 4 : 2;
  for (let k = 0; k < m; k++) { const t = lerp(0.40, gJ - 0.40, (k + 0.5) / m), h = ((gJ - 0.8) / m) * 0.36; panel(L, cab, span(C.C1 + 0.12, gI, n), t - h, t + h, 1, K.trim, { off: (u, v) => 0.007 + 0.016 * (1 - v) }); }
  const G = c.HL || L, d = c.deck; sheet(G, d, hi ? 6 : 3, 2, K.gloss, { sub: [0, 0.72, 0.02, 0.60], off: 0.003 }); for (let k = 0; k < m; k++) { const v0 = 0.08 + k * (0.46 / m); sheet(G, d, hi ? 6 : 3, 1, K.trim, { sub: [0, 0.60, v0, v0 + 0.26 / m], off: 0.009 }); }
}
