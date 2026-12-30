/**
 * Dodge Charger R/T 1970 — ficha de desenho em tamanho real: 5,296 m × 1,946 m × 1,346 m, entre-eixos de 2,972 m.
 * Desenhado do zero em curvas de medida: aro cromado em volta de toda a frente, grade funda com quatro faróis redondos
 * nas pontas, porta com vinco duplo, colunas traseiras que descem até o fim da tampa e lanternas largas de lado a lado.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, outline, sweep } from './Surface.js';
import { patches, handle, recess, lens, pill } from './Detail.js';
import { body, cabin } from './Form.js';
import { shape, bars, steps, strip, hole, doorLine, wipers, marker, block } from './Street.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
const STEEL = [0.46, 0.47, 0.49, 0.26, 0.55];

const F = {
  side: {
    z: [2.02, 1.80, 1.486, 1.22, 1.00, 0.62, 0.14, -0.30, -0.66, -0.92, -1.16, -1.486, -1.80, -2.14],
    w: [[2.02, 0.930], [1.486, 0.958], [0.90, 0.950], [0.20, 0.938], [-0.50, 0.948], [-1.10, 0.970], [-1.486, 0.973], [-2.14, 0.938]],
    yw: [[2.02, 0.720], [1.486, 0.760], [0.80, 0.760], [0.10, 0.752], [-0.60, 0.795], [-1.10, 0.850], [-1.486, 0.862], [-2.14, 0.840]],
    xt: [[2.02, 0.815], [1.486, 0.825], [1.00, 0.822], [0.62, 0.830], [0.14, 0.838], [-0.30, 0.840], [-0.92, 0.838], [-1.486, 0.815], [-1.80, 0.800], [-2.14, 0.785]],
    yt: [[2.02, 0.838], [1.486, 0.886], [1.00, 0.912], [0.62, 0.920], [0.14, 0.926], [-0.30, 0.936], [-0.66, 0.952], [-0.92, 0.976], [-1.16, 0.996], [-1.486, 1.006], [-1.80, 1.002], [-2.14, 0.986]],
    sill: [[2.02, 0.250], [1.10, 0.205], [-1.10, 0.208], [-2.14, 0.330]], tuck: 0.040, waist: [[1.486, 0.006], [0.60, 0.030], [-0.30, 0.030], [-1.486, 0.006]], cap: [[0.34, 0.60], [0.70, 0.90]],
  },
  nose: { prof: [[0.260, 2.250], [0.285, 2.345], [0.365, 2.392], [0.440, 2.406], [0.560, 2.420], [0.680, 2.424], [0.782, 2.418], [0.826, 2.376], [0.848, 2.250]], xs: [0, 0.32, 0.64, 0.835, 0.908], bow: [0, 0.006, 0.026, 0.056, 0.130], gy: [0, 0, 0.02, 0.10, 0.52], gz: [0, 0, 0, 0.06, 0.42] },
  tail: { prof: [[0.330, -2.700], [0.350, -2.780], [0.450, -2.830], [0.530, -2.846], [0.610, -2.852], [0.690, -2.838], [0.800, -2.842], [0.930, -2.866], [0.972, -2.800]], xs: [0, 0.32, 0.64, 0.830, 0.905], bow: [0, 0.004, 0.018, 0.046, 0.150], gy: [0, 0, 0.02, 0.10, 0.52], gz: [0, 0, 0, 0.08, 0.45] },
};
const CABIN = cabin(F, [
  [0, 0.958, 0.960, 0, 1.300, 0.330], [0.420, 0.956, 0.930, 0.340, 1.297, 0.316], [0.710, 0.948, 0.835, 0.525, 1.286, 0.272], [0.806, 0.934, 0.690, 0.590, 1.268, 0.200],
  [0.400, 0.614, 1.266, 0.070], [-0.020, 0.624, 1.276, -0.170], [-0.430, 0.620, 1.273, -0.520], [-0.860, 0.602, 1.258, -0.820], [-1.340, 0.575, 1.236, -1.060],
  [0.690, 1.012, -1.640, 0.520, 1.244, -1.120], [0.460, 1.018, -1.720, 0.340, 1.262, -1.140], [0, 1.020, -1.745, 0, 1.270, -1.146],
], [0.012, 0.026]);

export const charger = {
  crease: { t: { 5: 0.35, 7: 0.45 }, s: { 3: 0.45, 20: 0.50 } },
  arch: 0.392, archLip: 0.6, flare: 0.030, cowlZ: 0.880, deckZ: -1.62, beltY: 0.926, sillY: 0.210, xF: 0.84, xR: 0.84, lowR: 0.33, tipR: 0.036, deckW: 0.72,
  side: { z0: 1.96, z1: -2.10 }, door: { z0: 0.740, z1: -0.520, y: 0.300 }, roofPeak: [0.40, 1.338],
  cabS: { A0: 2.62, A1: 3.18, B0: 6.21, C0: 7.98, C1: 9.24, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'charger', rim: 0.560, spokes: 5, fork: 0.02, arm: 2.1, dish: 0.036, disc: 0.62, plain: true, lugs: 5, inset: 0.030, face0: [0.50, 0.51, 0.53, 0.26, 0.6], edge0: [0.09, 0.092, 0.096, 0.42, 0.5] },
  shape: { doors: 2, seats: 4, head: 'round', bench: { dz: 0.88, h: 0.42, lean: 0.28 } }, cover: [0.03, 0.03, 0.034],
  lip: { y: 0.270, x: 0.74 }, sill: [0.006, 0.040, K.gloss], inW: 0.03,
  exhaust: [[0.560, 0.345, -2.780]],
  mirror: { x: 0.985, y: 1.000, z: 0.520, w: 0.130, h: 0.105, d: 0.120, fx: 0.830, fy: 0.930, fz: 0.560, kind: K.chrome, k: 0.95 },
  hood: { s: 2.0, bay: 0.12, zc: 0.590, gap: 0.052, crown: 0.012, relief: (x, z, u) => { const w = lerp(0.300, 0.420, clamp((2.20 - z) / 1.2, 0, 1)); return 0.018 * sm(0, 0.10, 1 - u) * sm(2.30, 2.00, z) * (1 - sm(w - 0.02, w + 0.045, x)); } },
  deck: { z: -1.560, s: 9.50, sr: 20.0, crown: 0.0, relief: () => 0 },
  net: (kit) => body(F, 1.486, kit), cabin: () => CABIN,
  /** Vidro de trás triangular, que morre na coluna comprida. */
  window: () => ({ lo: () => 0.12, hi: (s) => { const u = clamp((s - 6.55) / 1.43, 0, 1); return lerp(0.55, 2.78, (1 - u ** 1.35) ** 0.95); }, knots: [6.8, 7.1, 7.4, 7.65, 7.85], frame: 0.12 }),
  details(c) { front(c); side(c); rear(c); },
  extras(c) {
    wipers(c); const { B, hi } = c; if (!c.mid) return;
    // colunas em arcobotante: descem do teto até o fim da tampa, ao lado do vidro de trás
    const n = hi ? 14 : 6, top = (v) => { const z = lerp(-1.120, -2.300, v), a = lerp(1.240, 0.992, v ** 0.82); return [z, a]; };
    for (const m of [1, -1]) { B.grid(n, 1, (i, j) => { const v = i / n, [z, y] = top(v), xo = lerp(0.535, 0.765, Math.min(1, v * 1.55) ** 0.9); return j ? [m * xo, y - 0.006, z] : [m * (xo - 0.050), y, z]; }, K.paint, { ref: [0, 0.6, -1.7] }); B.grid(n, 1, (i, j) => { const v = i / n, [z, y] = top(v), xo = lerp(0.535, 0.765, Math.min(1, v * 1.55) ** 0.9) - 0.050; return [m * xo, j ? Math.min(y, 0.985) : y, z]; }, K.paint, { ref: [m * 1.5, 0.9, -1.7] }); }
    // tampa do tanque cromada em cima do para-lama esquerdo
    const p = c.net.p(c.net.sz(-1.760, c.net.T(7)), c.net.T(7)); B.lathe(p[0] - 0.004, p[1] - 0.004, p[2], [[0, 0.066], [0.008, 0.064], [0.012, 0.054], [0.010, 0.046], [0.013, 0.020], [0.013, 0.001]], hi ? 22 : 10, K.chrome, { axis: 'y' });
  },
};

function front(c) {
  const { net, L, hi, mid, f, kit } = c, big = kit.frontBumper === 3;
  // a frente inteira é um quadro: aro cromado, grade funda e faróis duplos nas pontas
  const face = opening(net, 'f', [[0, 0.522], [0.780, 0.528], [0.846, 0.560]], [[0, 0.768], [0.780, 0.766], [0.846, 0.744]], 0.06), low = opening(net, 'f', [[0, big ? 0.290 : 0.312], [0.440, big ? 0.290 : 0.312], [0.480, 0.330]], [[0, 0.398], [0.440, 0.398], [0.480, 0.384]], 0.06), X = [[0.752, 0.650, 0.072], [0.592, 0.650, 0.072]];
  f.badgeF = null; f.plateF = [0, 0.448, f.frontZ(0, 0.448) + 0.020]; c.hoodFrom = net.S(2.0);
  if (!mid) { block(c, opening(net, 'f', [[0, 0.480], [0.800, 0.486], [0.880, 0.540]], [[0, 0.806], [0.800, 0.804], [0.880, 0.764]], 0.2), 0, 1, 0, 1, K.gloss, 0.006, STEEL); block(c, face, 0, 1, 0, 1, K.trim, 0.014); patches(c, [[low, K.trim, 3]]); for (const [x, y, r] of X) block(c, opening(net, 'f', [[x - r * 0.8, y - r * 0.8], [x + r * 0.7, y - r * 0.8]], [[x - r * 0.8, y + r * 0.8], [x + r * 0.7, y + r * 0.8]], 0.2), 0, 1, 0, 1, K.head, 0.018); return; }
  hole(c, face, 0.085, { edge: K.gloss, back: K.trim, r: 0.004, n: [30, 14] });
  sweep(L, net, outline(net, face, hi ? 30 : 14), [[-0.046, -0.001], [-0.042, -0.016, K.gloss], [-0.024, -0.026, K.gloss], [-0.004, -0.018, K.gloss], [0.004, 0.010, K.gloss]], { col: STEEL });
  bars(c, 'f', 0, 0.505, steps(0.548, 0.744, hi ? 8 : 4), hi ? 0.006 : 0.012, K.gloss, 0.040); if (hi) for (const x of steps(0.05, 0.50, 7)) strip(c, 'f', [[x, 0.530], [x, 0.762]], 0.005, K.gloss, 0.042); bars(c, 'f', 0, 0.505, [0.646], 0.014, K.gloss, 0.030, STEEL); strip(c, 'f', [[0.508, 0.530], [0.508, 0.764]], 0.016, K.gloss, 0.030, STEEL);
  for (const [x, y, r] of X) lens(L, net, net.loc('f', x, y), 0.060, [[0, r * 1.16], [0.030, r * 1.16], [0.036, r * 1.08], [0.030, r * 1.0], [0.034, r * 0.94], [0.044, r * 0.60], [0.048, r * 0.25], [0.049, 0.001]], [K.gloss, K.chrome, K.chrome, K.head, K.head, K.head, K.head], hi ? 28 : 12, [0.10, 0]);
  hole(c, low, 0.050); bars(c, 'f', 0, 0.470, steps(0.334, 0.378, hi ? 3 : 2), 0.009, K.gloss, 0.020);
  lens(L, net, net.loc('f', 0.640, 0.370), 0.006, [[0, 0.044], [0.018, 0.044], [0.024, 0.036], [0.030, 0.020], [0.032, 0.001]], [K.chrome, K.chrome, K.signal, K.signal], hi ? 18 : 8, [0.2, 0]);
  c.seams.push(['f', [[0, 0.822], [0.40, 0.822], [0.74, 0.818]], 0.005]);
}

function side(c) {
  const { net, hi, mid } = c; if (!mid) return; const D = c.D.door; marker(c, 2.130, 2.010, 0.560, 0.022, K.signal, 0.008); marker(c, -2.420, -2.540, 0.640, 0.022, K.brake, 0.008);
  // vinco duplo na porta, a marca do carro
  for (const [a, b, z1] of [[0.780, 0.700, 0.110], [0.560, 0.480, 0.110]]) recess(c, hi ? c.DL : c.L, shape(net, 's', [[0.690, (a + b) / 2 - 0.030], [z1, a - 0.052]], [[0.690, (a + b) / 2 + 0.030], [z1, a - 0.036]], 1), [[0, 0], [0.012, 0.010, K.paint]], K.paint, hi ? 12 : 7, { nt: 1 });
  if (!hi) return; doorLine(c, 0.905, 0.942, { f: 0.010, r: 0.030 }); handle(c, D.z1 + 0.190, D.z1 + 0.060, 0.820, 0.850, K.chrome); strip(c, 's', [[1.080, 0.232], [0, 0.222], [-1.080, 0.234]], 0.022, K.gloss, -0.004, STEEL);
}

function rear(c) {
  const { net, L, hi, mid, f } = c; f.badgeR = null; f.nameR = [0, 0.900, f.rearZ(0, 0.900) - 0.006]; f.plateR = [0, 0.424, f.rearZ(0, 0.500) - 0.016];
  const band = opening(net, 'r', [[0.845, 0.720], [0.810, 0.690], [0, 0.690]], [[0.845, 0.810], [0.810, 0.846], [0, 0.846]], 0.06), bum = opening(net, 'r', [[-2.560, 0.500, 's'], [0.800, 0.498], [0.40, 0.496], [0, 0.496]], [[-2.560, 0.628, 's'], [0.800, 0.630], [0.40, 0.630], [0, 0.630]], 0.07);
  block(c, bum, 0, 1, 0, 1, K.gloss, 0.010, STEEL);
  if (!mid) { patches(c, [[band, K.gloss, 5]]); block(c, opening(net, 'r', [[0.800, 0.722], [0.120, 0.722]], [[0.800, 0.816], [0.120, 0.816]], 0.2), 0, 1, 0, 1, K.brake, 0.014); return; }
  recess(c, L, band, [[-0.010, -0.002], [-0.006, -0.010, K.gloss], [0.004, -0.006, K.gloss], [0.008, 0.034, K.gloss]], K.gloss, hi ? 24 : 12);
  // duas lanternas compridas por lado, com aro claro
  for (const [a, b] of [[0.798, 0.110]]) for (const [d, k, o, col] of [[0, K.gloss, -0.026, STEEL], [0.010, K.brake, -0.022], [0.034, K.gloss, -0.019], [0.044, K.brake, -0.016]]) { if (!hi && d === 0.034) continue; const g = pill(net, 'r', a - d, b + d, 0.712 + d, 0.824 - d, 0.046 - d * 0.8, hi ? 3 : 2); block(c, g, 0, 1, 0, 1, k, o, col); }
  { const r = opening(net, 'r', [[0.640, 0.540], [0.560, 0.540]], [[0.640, 0.590], [0.560, 0.590]], 0.1); block(c, r, 0, 1, 0, 1, K.reverse, 0.014); }
  c.seams.push(['r', [[0.780, 0.862], [0.780, 0.930], [0.765, 0.968]], 0.005]);
}
