/**
 * Nissan Skyline GT-R (R34) — ficha de desenho em tamanho real: 4,600 m × 1,785 m × 1,360 m, entre-eixos de 2,665 m.
 * Desenhado do zero em curvas de medida: cupê de cantos marcados, faróis angulosos, boca grande com tomadas laterais,
 * lâmina preta sob o para-choque, para-lamas largos, quatro lanternas redondas e asa alta.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening } from './Surface.js';
import { patches, handle, badge, recess, lens, stripe, splitter } from './Detail.js';
import { body, cabin } from './Form.js';
import { blade } from './HeroKit.js';
import { shape, bars, steps, headlamp, hole, doorLine, fuelLid, wipers, marker, block } from './Street.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };

const F = {
  side: {
    z: [1.78, 1.60, 1.3325, 1.10, 0.90, 0.55, 0.10, -0.34, -0.70, -0.95, -1.14, -1.3325, -1.58, -1.86],
    w: [[1.78, 0.856], [1.3325, 0.888], [0.86, 0.866], [0, 0.866], [-0.74, 0.870], [-1.3325, 0.892], [-1.86, 0.868]],
    yw: [[1.78, 0.655], [1.3325, 0.700], [0.70, 0.730], [-0.50, 0.765], [-1.3325, 0.802], [-1.86, 0.822]],
    xt: [[1.78, 0.735], [1.3325, 0.756], [0.90, 0.766], [0.55, 0.788], [0.10, 0.800], [-0.34, 0.800], [-0.95, 0.790], [-1.3325, 0.770], [-1.58, 0.752], [-1.86, 0.738]],
    yt: [[1.78, 0.772], [1.3325, 0.838], [0.90, 0.886], [0.55, 0.905], [0.10, 0.920], [-0.34, 0.932], [-0.95, 0.955], [-1.3325, 0.972], [-1.58, 0.984], [-1.86, 0.992]],
    sill: [[1.78, 0.182], [0.95, 0.165], [-0.95, 0.165], [-1.86, 0.250]], tuck: 0.022, waist: [[1.3325, 0.004], [0.55, 0.014], [-0.55, 0.014], [-1.3325, 0.004]], cap: [[0.26, 0.64], [0.64, 0.92]],
  },
  nose: { prof: [[0.150, 2.090], [0.170, 2.168], [0.290, 2.214], [0.420, 2.2325], [0.522, 2.230], [0.588, 2.206], [0.672, 2.184], [0.718, 2.148], [0.750, 2.055]], xs: [0, 0.30, 0.58, 0.750, 0.842], bow: [0, 0.010, 0.044, 0.108, 0.235], gy: [0, 0.01, 0.04, 0.22, 0.68], gz: [0, 0, 0, 0.12, 0.52] },
  tail: { prof: [[0.250, -2.210], [0.270, -2.300], [0.400, -2.354], [0.540, -2.3675], [0.630, -2.356], [0.684, -2.318], [0.850, -2.310], [0.962, -2.298], [1.000, -2.215]], xs: [0, 0.31, 0.60, 0.768, 0.846], bow: [0, 0.006, 0.026, 0.066, 0.165], gy: [0, 0.01, 0.03, 0.18, 0.62], gz: [0, 0, 0, 0.10, 0.48] },
};
const CABIN = cabin(F, [
  [0, 0.936, 0.965, 0, 1.314, 0.270], [0.390, 0.934, 0.944, 0.330, 1.311, 0.260], [0.665, 0.926, 0.868, 0.510, 1.300, 0.226], [0.760, 0.912, 0.735, 0.582, 1.281, 0.168],
  [0.420, 0.608, 1.279, 0.045], [0.020, 0.620, 1.290, -0.170], [-0.400, 0.620, 1.290, -0.520], [-0.780, 0.604, 1.278, -0.780], [-1.140, 0.578, 1.254, -0.990],
  [0.692, 0.978, -1.440, 0.530, 1.250, -1.060], [0.460, 0.990, -1.565, 0.345, 1.271, -1.080], [0, 0.994, -1.595, 0, 1.280, -1.086],
], [0.010, 0.024]);

export const r34 = {
  lite: true,
  crease: { t: { 1: 0.4, 4: 0.45, 5: 0.60, 7: 0.55 }, s: { 3: 0.35, 20: 0.45 } },
  arch: 0.366, archLip: 1.1, flare: 0.060, cowlZ: 0.885, deckZ: -1.42, beltY: 0.916, sillY: 0.166, xF: 0.76, xR: 0.77, lowR: 0.25, tipR: 0.052, deckW: 0.70,
  side: { z0: 1.73, z1: -1.82 }, door: { z0: 0.725, z1: -0.530, y: 0.262 }, roofPeak: [0.38, 1.352],
  cabS: { A0: 2.62, A1: 3.20, B0: 6.34, C0: 7.80, C1: 9.24, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'r34', lite: true, rim: 0.728, spokes: 6, fork: 0.03, arm: 1.7, dish: 0.030, disc: 0.78, plain: true, lugs: 5, inset: 0.012, face0: [0.30, 0.305, 0.315, 0.34, 0.6], edge0: [0.36, 0.365, 0.38, 0.30, 0.65] },
  shape: { doors: 2, seats: 4, head: 'round', bench: { dz: 0.82, h: 0.42, lean: 0.30 } }, cover: [0.02, 0.02, 0.024],
  lip: { y: 0.155, x: 0.70 }, sill: [0.022, 0.085, K.paint],
  exhaust: [[-0.520, 0.292, -2.300]], single: true,
  mirror: { x: 0.930, y: 0.985, z: 0.470, w: 0.178, h: 0.112, d: 0.110, fx: 0.790, fy: 0.920, fz: 0.530, kind: K.paint, k: 0.62 },
  hood: { s: 2.0, zc: 0.640, gap: 0.042, crown: 0.010, relief: (x, z, u) => { const w = lerp(0.330, 0.470, clamp((2.10 - z) / 1.1, 0, 1)); return 0.016 * sm(0, 0.12, 1 - u) * sm(2.05, 1.72, z) * (1 - sm(w - 0.015, w + 0.045, x)); } },
  deck: { z: -1.460, s: 9.30, sr: 20.0, crown: 0.004, relief: () => 0 },
  net: (kit) => body(F, 1.3325, kit), cabin: () => CABIN,
  /** Vidro de trás curto, com a base subindo na coluna larga. */
  window: () => ({ lo: (s) => lerp(0.12, 0.55, sm(7.2, 7.8, s)), hi: (s) => lerp(2.80, 2.20, sm(6.9, 7.8, s) ** 1.3), knots: [6.9, 7.2, 7.5, 7.7], frame: 0.10, band: 0.12 }),
  details(c) { front(c); side(c); rear(c); },
  /** Asa alta: lâmina sobre dois suportes largos nas pontas. */
  wing(c) {
    const { B, hi } = c, y = 1.215, z = -2.190, w = 0.700, y0 = c.deck(0, 1)[1] - 0.012; blade(B, w, 0.235, 0.030, 0.10, () => y, (x) => z - 0.018 * (x / w) ** 2, K.paint, hi ? 14 : 6, hi ? 12 : 6);
    for (const m of [1, -1]) for (const s of [0.011, -0.011]) B.grid(2, 1, (i, j) => { const v = j, u = i / 2; return [m * (lerp(0.640, 0.672, v) + s), lerp(y0, y - 0.004, v), lerp(lerp(-1.985, -2.235, u), lerp(-2.105, -2.275, u), v)]; }, K.paint, { ref: [m * (0.656 - s * 20), 1.12, -2.18] });
    if (hi) for (const m of [1, -1]) for (const e of [0, 1]) B.grid(1, 1, (i, j) => [m * (lerp(0.640, 0.672, j) + (i ? 0.011 : -0.011)), lerp(y0, y - 0.004, j), lerp(e ? -2.235 : -1.985, e ? -2.275 : -2.105, j)], K.paint, { ref: [m * 0.656, 1.12, e ? -2.0 : -2.4] });
  },
  extras(c) { wipers(c); fuelLid(c, -1.480, 0.800, 0.066); if (!c.kit.frontBumper) splitter(c, 0.132, 0.022, 0.030, c.aF + c.Ra + 0.03, K.trim); },
};

function front(c) {
  const { net, L, hi, mid, f, kit } = c, big = kit.frontBumper === 3, y0 = big ? 0.236 : 0.258;
  const lamp = shape(net, 'f', [[0.392, 0.606], [0.470, 0.590], [0.640, 0.584], [1.930, 0.600, 's'], [1.790, 0.680, 's']], [[0.392, 0.668], [0.470, 0.690], [0.640, 0.712], [1.930, 0.745, 's'], [1.790, 0.752, 's']], hi ? 2 : 1);
  const grille = opening(net, 'f', [[0, 0.606], [0.300, 0.606], [0.330, 0.622]], [[0, 0.678], [0.305, 0.678], [0.330, 0.668]], 0.05), mouth = opening(net, 'f', [[0, y0], [0.330, y0], [0.392, y0 + 0.030]], [[0, 0.462], [0.392, 0.462], [0.410, 0.440]], 0.05), duct = opening(net, 'f', [[0.470, y0 + 0.055], [0.640, y0 + 0.060], [0.690, 0.360]], [[0.470, 0.424], [0.640, 0.430], [0.690, 0.424]], 0.05), turn = shape(net, 'f', [[0.560, 0.478], [0.690, 0.482]], [[0.560, 0.520], [0.690, 0.524]], 1);
  badge(c, 0.645); f.badgeScale = 0.85; f.plateF = [0, 0.535, f.frontZ(0, 0.535) + 0.012]; c.hoodFrom = net.S(2.55);
  if (!mid) { patches(c, [[grille, K.trim, 2], [mouth, K.trim, 3], [duct, K.trim, 1], [lamp, K.head, 4, 0.02]]); f.badgeF = null; return; }
  hole(c, grille, 0.034); bars(c, 'f', 0, 0.324, steps(0.622, 0.662, hi ? 3 : 1), hi ? 0.006 : 0.012, K.gloss, 0.014);
  hole(c, mouth, 0.070); { const I2 = opening(net, 'f', [[0, y0 + 0.022], [0.330, y0 + 0.022], [0.370, y0 + 0.042]], [[0, 0.440], [0.370, 0.440]], 0.06); block(c, I2, 0, 1, 0, 1, K.gloss, -0.058, [0.20, 0.205, 0.215, 0.42, 0.6]); if (hi) bars(c, 'f', 0, 0.365, steps(y0 + 0.040, 0.425, 6), 0.004, K.trim, 0.054); } // intercooler no fundo
  hole(c, duct, 0.050, { n: [14, 8] }); recess(c, L, turn, [[0, 0], [0.003, 0.004, K.gloss]], K.signal, hi ? 10 : 6, { nt: 1 });
  headlamp(c, lamp, [[0.480, 0.642, 0.036, K.chrome], [0.595, 0.648, 0.050, K.chrome], [0.705, 0.660, 0.044, K.chrome]], { back: K.gloss, depth: 0.045, n: [32, 14], set: 0.032 });
  c.seams.push(['f', [[0, 0.716], [0.30, 0.715], [0.50, 0.722], [0.690, 0.738]], 0.005], ['f', [[0, 0.556], [0.38, 0.556], [0.68, 0.560], [1.900, 0.572, 's']], 0.004]);
}

function side(c) {
  const { hi, mid } = c; if (!mid) return; const D = c.D.door; marker(c, 0.905, 0.845, 0.600, 0.013, K.signal, 0.008); if (!hi) return;
  doorLine(c, 0.888, 0.936, { f: 0.020 }); c.seams.push(['s', [[1.755, 0.560], [1.730, 0.480], [1.720, 0.400]], 0.004], ['s', [[-1.720, 0.420], [-1.745, 0.560], [-1.900, 0.660], [-2.080, 0.676]], 0.004]);
  handle(c, D.z1 + 0.185, D.z1 + 0.045, 0.782, 0.820);
}

function rear(c) {
  const { net, L, hi, mid, f } = c; f.badgeR = null; f.nameR = [-0.560, 0.915, f.rearZ(0.56, 0.915) - 0.005]; f.plateR = [0, 0.775, f.rearZ(0, 0.775) - 0.008];
  // quatro lanternas redondas: a de fora é a maior
  const X = [[0.655, 0.792, 0.080], [0.462, 0.792, 0.068]], skirt = opening(net, 'r', [[0.560, 0.300], [0.500, 0.272], [0, 0.272]], [[0.560, 0.318], [0.500, 0.368], [0, 0.368]], 0.05);
  if (!mid) { patches(c, [[skirt, K.trim, 2]]); for (const [x, y, r] of X) block(c, opening(net, 'r', [[x + r * 0.8, y - r * 0.8], [x - r * 0.8, y - r * 0.8]], [[x + r * 0.8, y + r * 0.8], [x - r * 0.8, y + r * 0.8]], 0.2), 0, 1, 0, 1, K.brake, 0.006); return; }
  for (const [x, y, r] of X) lens(L, net, net.loc('r', x, y), 0.004, [[0.001, r * 1.06], [0.006, r * 1.05], [0.007, r * 0.97], [0.002, r * 0.95], [0.012, r * 0.62], [0.010, r * 0.58], [0.011, r * 0.30], [0.012, 0.001]], [K.gloss, K.gloss, K.brake, K.brake, K.gloss, x > 0.6 ? K.brake : K.signal, x > 0.6 ? K.brake : K.reverse], hi ? 28 : 12, [0.15, 0.05], true);
  { const n = opening(net, 'r', [[0.268, 0.722], [0.244, 0.700], [0, 0.700]], [[0.268, 0.830], [0.244, 0.852], [0, 0.852]], 0.05); recess(c, L, n, [[0, 0], [0.005, 0.004, K.paint], [0.016, 0.018, K.paint]], K.paint, hi ? 12 : 7, { nt: 1 }); f.plateR = [0, 0.775, f.rearZ(0, 0.775) + 0.008]; }
  block(c, skirt, 0, 1, 0, 1, K.gloss, 0.003); if (hi) stripe(c, 'r', [[0.60, 0.480], [0.30, 0.480], [0, 0.480]], 0.006, K.trim, 0.002); marker(c, -2.120, -2.200, 0.560, 0.012, K.brake, 0.008);
  c.seams.push(['r', [[0.720, 0.676], [0.42, 0.674], [0, 0.674]], 0.005], ['r', [[0.740, 0.985], [0.745, 0.900], [0.745, 0.680]], 0.005]);
}
