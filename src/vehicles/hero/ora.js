/**
 * GWM Ora 03 GT — ficha de desenho em tamanho real: 4,254 m × 1,848 m × 1,603 m, entre-eixos de 2,650 m.
 * Desenhado do zero em curvas de medida: elétrico de formas redondas, faróis em círculo deitados no para-lama, frente
 * sem grade em cima, para-choque GT com tomadas grandes, teto preto, quatro portas e a lanterna em barra dentro do vidro.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, panel, span } from './Surface.js';
import { pill, patches, handle, badge, recess, stripe } from './Detail.js';
import { body, cabin } from './Form.js';
import { disc, strip, bars, steps, headlamp, hole, doorLine, rearDoorLine, wipers, sharkFin, marker, block, post } from './Street.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
const AMBER = [0.42, 0.15, 0.012, 0.14, 0], CLEAR = [0.62, 0.62, 0.62, 0.1, 0], RED = [0.42, 0.012, 0.016, 0.30, 0.1], SILVER = [0.50, 0.51, 0.53, 0.18, 0.5];

const F = {
  side: {
    z: [1.70, 1.52, 1.325, 1.13, 0.94, 0.56, 0.08, -0.38, -0.76, -1.00, -1.16, -1.325, -1.52, -1.72],
    w: [[1.70, 0.880], [1.325, 0.914], [0.85, 0.893], [0, 0.890], [-0.75, 0.899], [-1.325, 0.918], [-1.72, 0.886]],
    yw: [[1.70, 0.700], [1.325, 0.770], [0.70, 0.790], [-0.20, 0.815], [-1.00, 0.862], [-1.72, 0.890]],
    xt: [[1.70, 0.620], [1.325, 0.676], [0.94, 0.735], [0.56, 0.776], [0.08, 0.796], [-0.38, 0.796], [-1.00, 0.778], [-1.325, 0.752], [-1.72, 0.704]],
    yt: [[1.70, 0.905], [1.325, 0.972], [0.94, 0.996], [0.56, 1.000], [0.08, 1.006], [-0.38, 1.016], [-1.00, 1.044], [-1.325, 1.060], [-1.72, 1.070]],
    hump: [[1.70, 0.030], [1.325, 0.030], [0.90, 0.012], [0.50, 0], [-0.80, 0], [-1.325, 0.012], [-1.72, 0.004]],
    sill: [[1.70, 0.205], [1.00, 0.178], [-1.00, 0.180], [-1.72, 0.270]], tuck: 0.034, waist: [[1.40, 0.004], [0.62, 0.022], [-0.55, 0.022], [-1.40, 0.004]], cap: [[0.24, 0.60], [0.62, 0.89]],
  },
  nose: { prof: [[0.195, 2.075], [0.218, 2.140], [0.330, 2.176], [0.460, 2.185], [0.590, 2.178], [0.700, 2.150], [0.795, 2.090], [0.862, 2.000], [0.900, 1.880]], xs: [0, 0.30, 0.59, 0.772, 0.856], bow: [0, 0.022, 0.092, 0.215, 0.385], gy: [0, 0.01, 0.05, 0.26, 0.68], gz: [0, 0, 0.10, 0.36, 0.78] },
  tail: { prof: [[0.280, -1.940], [0.302, -2.012], [0.410, -2.054], [0.540, -2.069], [0.660, -2.062], [0.780, -2.040], [0.900, -2.004], [1.005, -1.944], [1.070, -1.856]], xs: [0, 0.31, 0.60, 0.784, 0.862], bow: [0, 0.016, 0.070, 0.175, 0.290], gy: [0, 0.01, 0.04, 0.22, 0.65], gz: [0, 0, 0.15, 0.50, 0.90] },
};
const CABIN = cabin(F, [
  [0, 1.024, 1.030, 0, 1.556, 0.300], [0.400, 1.022, 1.002, 0.345, 1.553, 0.286], [0.690, 1.012, 0.905, 0.532, 1.541, 0.240], [0.782, 1.000, 0.765, 0.606, 1.520, 0.170],
  [0.480, 0.642, 1.524, 0.040], [0.040, 0.656, 1.544, -0.200], [-0.400, 0.654, 1.545, -0.560], [-0.860, 0.638, 1.524, -0.920], [-1.320, 0.602, 1.486, -1.180],
  [0.690, 1.076, -1.690, 0.545, 1.462, -1.330], [0.462, 1.084, -1.818, 0.366, 1.490, -1.372], [0, 1.087, -1.858, 0, 1.500, -1.386],
], [0.014, 0.030]);

export const ora = {
  lite: true, dashIn: true, roofK: K.gloss, pillarK: K.gloss,
  crease: { t: { 1: 0.4, 5: 0.10, 7: 0.25 }, s: { 3: 0.10, 20: 0.20 } },
  arch: 0.382, archLip: 0.8, flare: 0.045, cowlZ: 0.900, deckZ: -1.690, beltY: 0.990, sillY: 0.178, xF: 0.77, xR: 0.78, lowR: 0.280, tipR: 0.030, deckW: 0.62,
  side: { z0: 1.65, z1: -1.68 }, door: { z0: 0.800, z1: -0.360, y: 0.275 }, roofPeak: [0.36, 1.580],
  cabS: { A0: 2.62, A1: 3.20, B0: 5.98, C0: 8.02, C1: 9.24, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'ora', lite: true, rim: 0.692, spokes: 5, fork: 0.16, arm: 1.55, dish: 0.022, disc: 0.68, plain: true, lugs: 5, inset: 0.014, face0: [0.028, 0.029, 0.032, 0.30, 0.5], edge0: [0.40, 0.014, 0.018, 0.34, 0.2] },
  shape: { doors: 4, seats: 5, head: 'round', bench: { dz: 0.90, h: 0.52, lean: 0.28 } }, cover: [0.02, 0.02, 0.022],
  lip: { y: 0.200, x: 0.66, stock: [0.010, 0.186, 0.018, K.gloss, 1.00] }, sill: [0.022, 0.085, K.gloss],
  exhaust: [], ownTips: true,
  mirror: { x: 0.985, y: 1.080, z: 0.560, w: 0.180, h: 0.130, d: 0.120, fx: 0.796, fy: 1.012, fz: 0.610, kind: K.gloss, k: 0.62 },
  hood: { fit: true, s: 2.0, zc: 0.720, gap: 0.042, crown: 0.026, relief: (x, z, u) => { const w = lerp(0.230, 0.470, clamp((1.95 - z) / 1.1, 0, 1)); return 0.012 * sm(0, 0.14, 1 - u) * sm(1.94, 1.60, z) * (1 - sm(w - 0.04, w + 0.08, x)); } },
  deck: { z: -1.690, hug: 40, s: 9.00, sr: 20.0, crown: 0.002, relief: () => 0 },
  net: (kit) => body(F, 1.325, kit), cabin: () => CABIN,
  /** Janelas de quatro portas; a de trás sobe e fecha antes da coluna larga. */
  window: () => ({ lo: (s) => lerp(0.12, 0.95, sm(7.35, 8.02, s) ** 1.3), hi: (s) => lerp(2.80, 2.10, sm(7.30, 8.02, s) ** 1.5), knots: [6.9, 7.2, 7.5, 7.75, 7.92], frame: 0.09, band: 0.12 }),
  details(c) { front(c); side(c); rear(c); },
  /** Aerofólio do teto, em duas pontas. */
  wing(c) { const { B, hi } = c, W = 0.575, n = hi ? 18 : 6; B.grid(n, 4, (i, j) => { const x = lerp(-W, W, i / n), e = Math.abs(x / W), z = -1.376 + 0.060 * e ** 3, y = 1.498 - 0.034 * e ** 3, d = 0.018 * (1 - sm(0.10, 0.26, e)); return [x, y + [0.012, 0.012, -0.014, -0.036, -0.040][j], z + [0.060, -0.050, -0.150 + d, -0.144 + d, -0.020][j]]; }, K.gloss, { ref: [0, 1.45, -1.40] }); },
  extras(c) {
    wipers(c); sharkFin(c, 0.88, K.gloss); post(c, 7.26, 7.40); if (!c.hi) return;
    // tomada de recarga no para-lama esquerdo da frente
    const { B, f } = c, n = 24, y = 0.815, z = 1.000; B.grid(n, 1, (i, j) => { const a = (i / n) * Math.PI * 2, k = j ? 0.94 : 1, zz = z + Math.cos(a) * 0.066 * k, yy = y + Math.sin(a) * 0.060 * k; return [f.xSide(zz, yy) + 0.0012, yy, zz]; }, K.trim, { ref: [0, y, z] });
  },
};

function front(c) {
  const { net, hi, mid, f, kit } = c, big = kit.frontBumper === 3, y0 = big ? 0.236 : 0.252;
  // farol redondo deitado no para-lama
  const eye = net.loc('f', 0.640, 0.752), ring = (r, n) => disc(net, eye, r, n), lamp = ring(0.120, hi ? 14 : mid ? 8 : 4);
  const mouth = opening(net, 'f', [[0, y0], [0.380, y0], [0.450, y0 + 0.050]], [[0, 0.430], [0.330, 0.430], [0.450, 0.372]], 0.05), duct = opening(net, 'f', [[0.535, 0.300], [0.575, 0.262], [0.700, 0.268], [0.752, 0.340]], [[0.535, 0.350], [0.610, 0.480], [0.700, 0.512], [0.752, 0.500]], 0.05);
  badge(c, 0.735); f.badgeScale = 1.15; f.plateF = [0, 0.520, f.frontZ(0, 0.520) + 0.012]; c.hoodFrom = net.S(2.40);
  if (!mid) { patches(c, [[mouth, K.trim, 3], [duct, K.trim, 2], [lamp, K.head, 6, 0.045]]); f.badgeF = null; return; }
  hole(c, mouth, 0.055, { edge: K.gloss, r: 0.010 }); bars(c, 'f', 0, (y) => (y < 0.31 ? lerp(0.390, 0.440, clamp((y - y0) / 0.05, 0, 1)) : lerp(0.440, 0.340, clamp((y - 0.372) / 0.058, 0, 1))), steps(y0 + 0.036, 0.400, hi ? 5 : 3), hi ? 0.009 : 0.016, K.gloss, 0.022);
  hole(c, duct, 0.045, { edge: K.gloss, back: K.gloss, r: 0.010, n: [20, 9] }); if (hi) bars(c, 'f', 0.590, 0.735, [0.330, 0.380, 0.430], 0.008, K.trim, 0.020); strip(c, 'f', [[0.560, 0.268], [0.700, 0.276], [0.742, 0.322]], 0.011, K.gloss, -0.004, RED); strip(c, 'f', [[0, y0 - 0.012], [0.385, y0 - 0.012], [0.452, y0 + 0.030]], 0.010, K.gloss, -0.003, RED);
  headlamp(c, lamp, [[0.640, 0.752, 0.056, K.chrome, K.head, 0.030]], { depth: 0.036, back: K.gloss, n: [36, 16], set: 0.026, aim: [0.35, 0.35] });
  // aro de luz em volta do canhão
  { const g = ring(0.102, hi ? 14 : 8), i = ring(0.086, hi ? 14 : 8), S = span(g.a + 1e-3, g.b - 1e-3, hi ? 26 : 12), inn = (s, a, b) => (s <= i.a || s >= i.b ? (a(s) + b(s)) / 2 : null); for (const [u, v] of [[(s) => inn(s, g.lo, g.hi) ?? i.hi(s), g.hi], [g.lo, (s) => inn(s, g.lo, g.hi) ?? i.lo(s)]]) panel(c.L, net, S, u, v, 1, K.head, { off: -0.006 }); }
  block(c, pill(net, 'f', 0.604, 0.676, 0.671, 0.685, 0.007, 2), 0, 1, 0, 1, K.signal, -0.008, AMBER);
  c.seams.push(['f', [[0, 0.838], [0.22, 0.834], [0.420, 0.822], [0.500, 0.836]], 0.005], ['f', [[0, 0.600], [0.40, 0.600], [0.500, 0.618]], 0.004]);
}

function side(c) {
  const { hi, mid } = c; if (!mid) return; const D = c.D.door; marker(c, 1.030, 0.970, 0.690, 0.012, K.signal, 0.008); if (!hi) return;
  doorLine(c, 0.986, 1.010, { f: 0.040 }); rearDoorLine(c, -1.150, 1.040); c.seams.push(['s', [[1.700, 0.560], [1.690, 0.470], [1.680, 0.380]], 0.004], ['s', [[-1.700, 0.420], [-1.720, 0.560], [-1.800, 0.640], [-1.900, 0.660]], 0.004]);
  handle(c, D.z1 + 0.225, D.z1 + 0.050, 0.850, 0.890); handle(c, -0.880, -1.055, 0.878, 0.918, K.paint, c.L);
}

function rear(c) {
  const { net, L, cab, hi, mid, f } = c; f.rearTilt = 0.16; f.badgeR = [0, 0.850, f.rearZ(0, 0.850) - 0.005]; f.badgeScale = 1.15; f.nameR = [-0.440, 0.720, f.rearZ(0.440, 0.720) - 0.020]; f.plateR = [0, 0.520, f.rearZ(0, 0.520) + 0.006];
  const C = c.D.cabS, gI = cab.I, low = opening(net, 'r', [[0.740, 0.350], [0.640, 0.310], [0, 0.310]], [[0.740, 0.390], [0.620, 0.420], [0, 0.420]], 0.05), ref = pill(net, 'r', 0.755, 0.600, 0.470, 0.500, 0.015, 2);
  // barra de luz no pé do vidro traseiro
  const bar = (a, b, lo, up, k, off, col = null) => panel(L, cab, span(a, b, Math.max(1, Math.round((b - a) * (hi ? 7 : 3)))), lo, up, 1, k, { off, col }), a0 = C.C1 + 0.02;
  bar(a0, gI, 0.13, 0.72, K.gloss, 0.004); bar(a0 + 0.10, gI, 0.30, 0.52, K.brake, 0.008); if (!mid) { patches(c, [[low, K.trim, 3]]); return; }
  bar(a0 + 0.10, a0 + 0.55, 0.56, 0.66, K.signal, 0.008, AMBER); bar(a0 + 0.62, a0 + 0.95, 0.56, 0.66, K.reverse, 0.008, CLEAR);
  block(c, low, 0, 1, 0, 1, K.gloss, 0.003); if (hi) for (const x of [0.140, 0.300, 0.460]) stripe(c, 'r', [[x, 0.412], [x, 0.316]], 0.012, K.trim, -0.022); strip(c, 'r', [[0.735, 0.338], [0.640, 0.300], [0.30, 0.300], [0, 0.300]], 0.010, K.gloss, -0.003, RED);
  recess(c, L, ref, [[0, 0], [0.003, 0.004, K.gloss]], K.brake, hi ? 10 : 6, { nt: 1 });
  { const n = opening(net, 'r', [[0.290, 0.476], [0.265, 0.452], [0, 0.452]], [[0.290, 0.570], [0.265, 0.592], [0, 0.592]], 0.05); recess(c, L, n, [[0, 0], [0.006, 0.004, K.paint], [0.020, 0.018, K.paint]], K.paint, hi ? 12 : 7, { nt: 1 }); }
  strip(c, 'r', [[0.260, 0.790], [0, 0.790]], 0.010, K.chrome, -0.004, SILVER);
  c.seams.push(['r', [[0.690, 0.655], [0.42, 0.640], [0, 0.640]], 0.005], ['r', [[0.690, 1.040], [0.700, 0.900], [0.690, 0.655]], 0.005]);
}
