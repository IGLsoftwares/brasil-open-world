/**
 * Dodge Ram 3500 cabine dupla — ficha de desenho em tamanho real: 6,06 m × 2,02 m × 2,03 m, entre-eixos de 3,797 m.
 * Desenhada do zero em curvas de medida: capô alto com ressalto, grade enorme com barras cromadas, para-choques
 * cromados, quatro portas, caçamba aberta com caixas de roda e as cinco luzes âmbar no teto.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening } from './Surface.js';
import { pill, patches, handle, recess, stripe } from './Detail.js';
import { body, cabin } from './Form.js';
import { shape, bars, steps, headlamp, tailLamp, hole, doorLine, wipers, sharkFin, marker, block, post, fuelLid } from './Street.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
const STEEL = [0.46, 0.47, 0.49, 0.26, 0.55], AMBER = [0.42, 0.15, 0.012, 0.14, 0], CLEAR = [0.62, 0.62, 0.62, 0.1, 0];

const F = {
  side: {
    z: [2.42, 2.16, 1.8985, 1.64, 1.36, 0.95, 0.42, 0.02, -0.46, -0.92, -1.06, -1.48, -1.8985, -2.62],
    w: [[2.42, 0.976], [1.8985, 0.998], [1.30, 0.984], [0, 0.984], [-0.96, 0.986], [-1.8985, 1.002], [-2.62, 0.984]],
    yw: [[2.42, 1.050], [1.8985, 1.105], [1.30, 1.120], [0, 1.130], [-1.0, 1.145], [-2.62, 1.170]],
    xt: [[2.42, 0.800], [1.8985, 0.822], [1.36, 0.856], [0.95, 0.888], [0.42, 0.906], [0.02, 0.910], [-0.92, 0.910], [-1.06, 0.930], [-1.8985, 0.936], [-2.62, 0.926]],
    yt: [[2.42, 1.262], [1.8985, 1.310], [1.36, 1.330], [0.95, 1.338], [0.42, 1.344], [0.02, 1.349], [-0.92, 1.362], [-1.06, 1.412], [-1.8985, 1.424], [-2.62, 1.424]],
    sill: [[2.42, 0.560], [1.30, 0.500], [-1.30, 0.505], [-2.62, 0.600]], tuck: 0.040, waist: [[1.90, 0.004], [0.90, 0.016], [-0.60, 0.016], [-1.90, 0.004]], cap: [[0.24, 0.58], [0.64, 0.89]],
  },
  nose: { prof: [[0.500, 2.780], [0.525, 2.860], [0.640, 2.900], [0.760, 2.914], [0.850, 2.900], [0.900, 2.862], [1.090, 2.856], [1.290, 2.826], [1.352, 2.720]], xs: [0, 0.34, 0.66, 0.862, 0.956], bow: [0, 0.012, 0.056, 0.130, 0.275], gy: [0, 0.01, 0.04, 0.18, 0.60], gz: [0, 0, 0, 0.12, 0.50] },
  tail: { prof: [[0.580, -3.010], [0.600, -3.100], [0.680, -3.138], [0.780, -3.138], [0.830, -3.080], [0.865, -2.985], [1.100, -2.982], [1.350, -2.982], [1.424, -2.952]], xs: [0, 0.34, 0.66, 0.870, 0.960], bow: [0, 0.003, 0.012, 0.030, 0.095], gy: [0, 0.01, 0.02, 0.10, 0.50], gz: [0, 0, 0, 0.08, 0.45] },
};
const CABIN = cabin(F, [
  [0, 1.408, 1.500, 0, 1.978, 0.710], [0.450, 1.402, 1.470, 0.430, 1.975, 0.700], [0.770, 1.376, 1.370, 0.650, 1.964, 0.665], [0.862, 1.345, 1.215, 0.744, 1.942, 0.600],
  [0.840, 0.772, 1.940, 0.420], [0.420, 0.786, 1.950, 0.160], [0.020, 0.790, 1.953, -0.120], [-0.420, 0.786, 1.950, -0.440], [-0.800, 0.776, 1.940, -0.720],
  [0.872, 1.372, -0.960, 0.736, 1.920, -0.836], [0.550, 1.386, -0.988, 0.480, 1.944, -0.866], [0, 1.390, -0.994, 0, 1.952, -0.872],
], [0.010, 0.020]);

export const ram = {
  lite: true, lower: { y: 0.882, side: 0, z: [2.50, -2.70], kind: K.gloss, col: STEEL }, // para-choques cromados na própria chapa
  crease: { t: { 1: 0.4, 5: 0.40, 7: 0.45 }, s: { 3: 0.30, 20: 0.45 } },
  arch: 0.500, archLip: 1.1, flare: 0.045, cowlZ: 1.440, deckZ: -1.02, beltY: 1.342, sillY: 0.500, xF: 0.88, xR: 0.89, lowR: 0.58, tipR: 0.040, deckW: 0.84,
  side: { z0: 2.36, z1: -2.58 }, door: { z0: 1.190, z1: 0.030, y: 0.590 }, roofPeak: [0.42, 2.004],
  cabS: { A0: 2.62, A1: 3.20, B0: 5.97, C0: 7.92, C1: 9.16, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'ram', lite: true, rim: 0.580, spokes: 8, fork: 0.02, arm: 1.9, dish: 0.030, disc: 0.70, plain: true, lugs: 8, inset: 0.030, face0: [0.58, 0.59, 0.61, 0.30, 0.65], edge0: [0.30, 0.305, 0.32, 0.40, 0.6] },
  shape: { doors: 4, seats: 5, head: 'round', bench: { dz: 1.00, h: 0.56, lean: 0.20 } }, cover: [0.03, 0.03, 0.034],
  lip: { y: 0.505, x: 0.80 }, sill: [0.060, 0.060, K.gloss], inW: 0,
  exhaust: [[-0.780, 0.520, -2.760]], single: true,
  mirror: { x: 1.155, y: 1.500, z: 0.880, w: 0.235, h: 0.290, d: 0.130, fx: 0.895, fy: 1.370, fz: 0.950, kind: K.gloss, k: 0.62 },
  hood: { s: 2.0, zc: 1.130, gap: 0.052, crown: 0.016, relief: (x, z, u) => { const w = lerp(0.430, 0.540, clamp((2.72 - z) / 1.2, 0, 1)); return 0.034 * sm(0, 0.10, 1 - u) * sm(2.78, 2.40, z) * (1 - sm(w - 0.03, w + 0.070, x)); } },
  deck: { z: -1.060, s: 9.60, sr: 20.0, crown: 0.0, relief: () => 0 }, bed: { floor: 0.930, rail: 0.075, front: -1.090, tail: 0.075, wheel: [-1.8985, 0.46, 0.24, 0.24] },
  net: (kit) => body(F, 1.8985, kit), cabin: () => CABIN,
  window: () => ({ lo: () => 0.12, hi: () => 2.78, knots: [7.0], frame: 0.09 }),
  details(c) { front(c); side(c); rear(c); },
  extras(c) {
    wipers(c); sharkFin(c, 0.93, K.gloss); fuelLid(c, -2.480, 1.130, 0.085); post(c, 5.80, 6.14);
    // cinco luzes âmbar na testeira do teto, marca das picapes pesadas
    const n = c.hi ? 6 : 3; if (c.mid) for (const [x, v] of [[0, 0.055], [0.185, 0.058], [0.610, 0.085]]) for (const m of x ? [1, -1] : [1]) { const p = c.roof(x / 0.74, v); c.B.lathe(m * x, p[1] - 0.004, p[2], [[0, 0.040], [0.012, 0.034], [0.020, 0.018], [0.023, 0.001]], n * 2, K.signal, { axis: 'y', col: AMBER }); }
  },
};

function front(c) {
  const { net, L, hi, mid, f, kit } = c, big = kit.frontBumper === 3, y0 = big ? 0.545 : 0.565;
  const grille = opening(net, 'f', [[0, 0.925], [0.500, 0.925], [0.560, 0.975], [0.600, 1.080]], [[0, 1.262], [0.560, 1.262], [0.600, 1.230]], 0.06), lamp = shape(net, 'f', [[0.640, 1.030], [0.655, 1.012], [0.780, 1.012], [2.560, 1.030, 's'], [2.480, 1.110, 's']], [[0.640, 1.170], [0.655, 1.190], [0.780, 1.196], [2.560, 1.200, 's'], [2.480, 1.110, 's']], hi ? 2 : 1), mouth = opening(net, 'f', [[0, y0 + 0.020], [0.420, y0 + 0.020], [0.460, y0 + 0.040]], [[0, 0.720], [0.430, 0.720], [0.460, 0.700]], 0.05), fog = pill(net, 'f', 0.600, 0.800, 0.640, 0.740, 0.030, 2);
  f.badgeF = null; f.plateF = [0, 0.795, f.frontZ(0, 0.795) + 0.012]; c.hoodFrom = net.S(2.60);
  if (!mid) { patches(c, [[grille, K.gloss, 3], [mouth, K.trim, 2], [lamp, K.head, 3, 0.02]]); return; }
  hole(c, grille, 0.075, { edge: K.chrome, back: K.trim, r: 0.016 });
  // grade: barras horizontais cromadas, duas largas, e uma cruz fina no meio
  bars(c, 'f', 0, (y) => (y < 0.99 ? 0.535 : y < 1.08 ? 0.565 : 0.585), hi ? [0.968, 1.010, 1.052, 1.138, 1.180, 1.222] : [0.990, 1.180], hi ? 0.014 : 0.022, K.gloss, 0.018, [0.10, 0.102, 0.106, 0.24, 0.5]); bars(c, 'f', 0, 0.590, [1.095], 0.046, K.gloss, 0.004, STEEL); if (hi) { for (const x of [0.300, 0.460]) stripe(c, 'f', [[x, 0.935], [x + 0.02, 1.254]], 0.020, K.gloss, 0.018); }
  hole(c, mouth, 0.060, { edge: K.chrome }); bars(c, 'f', 0, 0.450, steps(y0 + 0.050, 0.695, hi ? 4 : 2), hi ? 0.010 : 0.018, K.gloss, 0.024);
  hole(c, fog, 0.040, { edge: K.chrome, back: K.gloss, n: [14, 8] }); block(c, fog, 0.16, 0.70, 0.22, 0.78, K.head, -0.018);
  if (hi) for (const x of [0.510]) L.rbox(x, 0.590, f.frontZ(x, 0.600) + 0.010, 0.028, 0.060, 0.060, 0.012, K.gloss, { seg: 2 }); // gancho
  headlamp(c, lamp, [[0.715, 1.122, 0.046, K.chrome, K.head, 0.044], [0.815, 1.122, 0.046, K.chrome, K.head, 0.044]], { depth: 0.060, n: [28, 13] }); block(c, lamp, 0.03, 0.97, 0.06, 0.15, K.head, -0.010); block(c, lamp, 0.70, 0.95, 0.22, 0.88, K.signal, -0.014, AMBER);
  c.seams.push(['f', [[0, 1.300], [0.40, 1.300], [0.72, 1.290]], 0.006], ['f', [[0.620, 0.905], [0.80, 0.905], [2.500, 0.905, 's']], 0.005]);
}

function side(c) {
  const { hi, mid } = c; if (!mid) return; const D = c.D.door; marker(c, 2.400, 2.300, 0.960, 0.016, K.signal, 0.010); marker(c, -2.560, -2.660, 0.980, 0.016, K.brake, 0.010); if (!hi) return;
  doorLine(c, 1.312, 1.352, { f: 0.020 }); c.seams.push(['s', [[D.z1 - 0.004, 1.352], [D.z1 - 0.010, 0.70], [D.z1 - 0.070, D.y], [-0.780, D.y], [-0.880, D.y + 0.08], [-0.925, 0.95], [-0.930, 1.350]], 0.006]);
  c.seams.push(['s', [[-0.996, 0.510], [-0.996, 0.90], [-0.996, 1.375]], 0.014]); // vão entre a cabine e a caçamba
  handle(c, D.z1 + 0.255, D.z1 + 0.060, 1.170, 1.215, K.gloss); handle(c, -0.660, -0.855, 1.182, 1.227, K.gloss, c.L);
}

function rear(c) {
  const { net, L, hi, mid, f } = c; f.badgeR = null; f.nameR = [0, 1.120, f.rearZ(0, 1.120) - 0.006]; f.plateR = [0, 0.720, f.rearZ(0, 0.720) - 0.010];
  const lamp = shape(net, 'r', [[-2.800, 0.965, 's'], [0.900, 0.955], [0.790, 0.955]], [[-2.800, 1.370, 's'], [0.900, 1.385], [0.790, 1.385]], 1);
  if (!mid) { patches(c, [[lamp, K.brake, 3, 0.02]]); return; }
  { const n = pill(net, 'r', 0.270, 0.0, 0.645, 0.800, 0.02, 2); block(c, n, 0, 1, 0, 1, K.gloss, 0.007); }
  tailLamp(c, lamp, [[0.05, 0.95, 0.04, 0.32, K.brake], [0.05, 0.95, 0.35, 0.50, K.reverse, CLEAR], [0.05, 0.95, 0.53, 0.68, K.signal, AMBER], [0.05, 0.95, 0.71, 0.96, K.brake]], { depth: 0.022 });
  // tampa da caçamba: moldura estampada e maçaneta
  const g = opening(net, 'r', [[0.620, 1.030], [0.590, 1.000], [0, 1.000]], [[0.620, 1.210], [0.590, 1.240], [0, 1.240]], 0.05); recess(c, L, g, [[0, 0], [0.010, 0.006, K.paint], [0.024, 0.008, K.paint]], K.paint, hi ? 14 : 8, { nt: 1 });
  { const h = pill(net, 'r', 0.120, 0.0, 1.290, 1.345, 0.02, 2); block(c, h, 0, 1, 0, 1, K.gloss, 0.006); }
  c.seams.push(['r', [[0.765, 1.420], [0.765, 1.15], [0.765, 0.880]], 0.008], ['r', [[0.765, 0.880], [0.40, 0.880], [0, 0.880]], 0.008]);
}
