/**
 * Chevrolet Camaro SS (6ª geração, 2016–2018) — ficha de desenho em tamanho real: 4,784 m × 1,897 m × 1,348 m,
 * entre-eixos de 2,812 m. Desenhado do zero em curvas de medida: cintura alta e janelas baixas, fenda estreita entre os
 * faróis, boca grande embaixo, capô com ressalto e grelha, quadris largos, lanternas em dois quadros e quatro escapes.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, sheet } from './Surface.js';
import { patches, handle, recess, stripe, splitter, region } from './Detail.js';
import { body, cabin } from './Form.js';
import { shape, strip, bars, steps, headlamp, tailLamp, hole, doorLine, fuelLid, wipers, sharkFin, marker, block } from './Street.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
const AMBER = [0.42, 0.15, 0.012, 0.14, 0], DARK = [0.10, 0.006, 0.007, 0.16, 0], CLEAR = [0.62, 0.62, 0.62, 0.1, 0];

const F = {
  side: {
    z: [1.86, 1.66, 1.406, 1.15, 0.92, 0.54, 0.06, -0.40, -0.78, -1.04, -1.24, -1.406, -1.66, -1.98],
    w: [[1.86, 0.892], [1.406, 0.930], [0.85, 0.898], [0.10, 0.886], [-0.60, 0.900], [-1.05, 0.934], [-1.406, 0.9415], [-1.98, 0.902]],
    yw: [[1.86, 0.752], [1.406, 0.822], [0.70, 0.834], [-0.30, 0.856], [-1.00, 0.906], [-1.406, 0.946], [-1.98, 0.936]],
    xt: [[1.86, 0.742], [1.406, 0.764], [0.92, 0.776], [0.54, 0.792], [0.06, 0.800], [-0.40, 0.796], [-0.78, 0.782], [-1.04, 0.764], [-1.406, 0.724], [-1.98, 0.678]],
    yt: [[1.86, 0.862], [1.406, 0.934], [0.92, 0.972], [0.54, 0.984], [0.06, 0.996], [-0.40, 1.010], [-1.04, 1.044], [-1.406, 1.062], [-1.66, 1.068], [-1.98, 1.062]],
    hump: [[1.86, 0.010], [1.406, 0.020], [0.90, 0.005], [0.45, 0], [-0.70, 0.002], [-1.25, 0.020], [-1.60, 0.016], [-1.98, 0.005]],
    sill: [[1.86, 0.182], [1.05, 0.150], [-1.05, 0.152], [-1.98, 0.232]], tuck: 0.032, waist: [[1.40, 0.004], [0.62, 0.032], [-0.45, 0.034], [-1.40, 0.004]], cap: [[0.22, 0.60], [0.58, 0.89]],
  },
  nose: { prof: [[0.150, 2.205], [0.172, 2.278], [0.285, 2.318], [0.420, 2.334], [0.560, 2.336], [0.690, 2.326], [0.780, 2.292], [0.828, 2.215], [0.850, 2.095]], xs: [0, 0.30, 0.60, 0.792, 0.876], bow: [0, 0.016, 0.066, 0.150, 0.300], gy: [0, 0.01, 0.05, 0.24, 0.68], gz: [0, 0, 0.05, 0.30, 0.72] },
  tail: { prof: [[0.246, -2.240], [0.268, -2.340], [0.400, -2.412], [0.560, -2.441], [0.680, -2.436], [0.775, -2.404], [0.900, -2.394], [1.020, -2.418], [1.060, -2.330]], xs: [0, 0.31, 0.60, 0.788, 0.870], bow: [0, 0.012, 0.050, 0.124, 0.272], gy: [0, 0.01, 0.04, 0.22, 0.66], gz: [0, 0, 0, 0.18, 0.58] },
};
const CABIN = cabin(F, [
  [0, 1.002, 0.790, 0, 1.304, 0.020], [0.385, 0.999, 0.766, 0.325, 1.301, 0.008], [0.665, 0.990, 0.680, 0.500, 1.289, -0.030], [0.766, 0.976, 0.530, 0.574, 1.268, -0.100],
  [0.260, 0.602, 1.266, -0.195], [-0.120, 0.615, 1.280, -0.345], [-0.500, 0.613, 1.279, -0.600], [-0.880, 0.594, 1.260, -0.870], [-1.210, 0.556, 1.224, -1.075],
  [0.648, 1.072, -1.590, 0.492, 1.200, -1.190], [0.436, 1.083, -1.780, 0.330, 1.223, -1.215], [0, 1.087, -1.835, 0, 1.232, -1.223],
], [0.012, 0.028]);

export const camaro = {
  crease: { t: { 1: 0.45, 5: 0.60, 7: 0.40 }, s: { 3: 0.35, 20: 0.45 } },
  arch: 0.394, archLip: 0.7, flare: 0.048, dashIn: true, cowlZ: 0.700, deckZ: -1.620, beltY: 0.994, sillY: 0.152, xF: 0.79, xR: 0.79, lowR: 0.246, tipR: 0.047, deckW: 0.70,
  side: { z0: 1.81, z1: -1.94 }, door: { z0: 0.570, z1: -0.690, y: 0.255 }, roofPeak: [0.34, 1.342],
  cabS: { A0: 2.62, A1: 3.18, B0: 6.18, C0: 8.02, C1: 9.24, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'camaro', rim: 0.728, spokes: 5, fork: 0.19, arm: 1.45, dish: 0.032, disc: 0.82, lugs: 5, inset: 0.012, face0: [0.42, 0.43, 0.45, 0.26, 0.85], edge0: [0.030, 0.031, 0.034, 0.34, 0.6] },
  shape: { doors: 2, seats: 4, head: 'led', bench: { dz: 0.86, h: 0.40, lean: 0.32 } }, cover: [0.05, 0.05, 0.054],
  lip: { y: 0.156, x: 0.72 }, sill: [0.024, 0.075, K.gloss],
  exhaust: [[0.590, 0.330, -2.315], [0.478, 0.330, -2.330]],
  mirror: { x: 0.985, y: 1.085, z: 0.300, w: 0.190, h: 0.120, d: 0.125, fx: 0.800, fy: 1.000, fz: 0.350, kind: K.paint, k: 0.55 },
  /** Ressalto largo no meio do capô, que abre em direção ao para-brisa. */
  hood: { s: 2.0, zc: 0.480, gap: 0.046, crown: 0.012, relief: (x, z, u) => { const w = lerp(0.210, 0.360, clamp((2.16 - z) / 1.55, 0, 1)); return 0.022 * sm(0, 0.10, 1 - u) * sm(2.16, 1.80, z) * (1 - sm(w - 0.012, w + 0.036, x)); } },
  deck: { z: -1.590, hug: 40, s: 9.00, sr: 20.0, crown: 0.002, relief: () => 0 },
  net: (kit) => body(F, 1.406, kit), cabin: () => CABIN,
  /** Janela baixa que fecha subindo, com a coluna de trás larga. */
  window: () => ({ lo: (s) => lerp(0.12, 1.05, sm(7.05, 8.02, s) ** 1.4), hi: (s) => (s < 6.7 ? 2.80 : lerp(2.80, 1.75, ((s - 6.7) / 1.32) ** 1.6)), knots: [6.7, 7.05, 7.35, 7.6, 7.85], frame: 0.10, band: 0.12 }),
  details(c) { front(c); side(c); rear(c); vent(c); },
  /** Lâmina na borda da tampa. */
  wing(c) { const { B, hi } = c, W = 0.690, n = hi ? 16 : 6; B.grid(n, 3, (i, j) => { const x = lerp(-W, W, i / n), e = Math.abs(x / W), z = -2.352 + 0.105 * e ** 2.4, y = 1.062 - 0.010 * e ** 4, k = 1 - e ** 10; return [x, y + [-0.006, 0.014, 0.036, -0.012][j] * k - 0.006 * (1 - k), z + [0.130, 0.040, -0.062, -0.040][j]]; }, K.paint, { ref: [0, 1.00, -2.29] }); },
  extras(c) { wipers(c); sharkFin(c, 0.92, K.gloss); fuelLid(c, -1.560, 0.880, 0.070); if (!c.kit.frontBumper) splitter(c, 0.136, 0.018, 0.014, c.aF + c.Ra + 0.03, K.gloss); },
};

/** Grelha preta no meio do capô, com três lâminas. */
function vent(c) {
  if (!c.mid) return; const G = c.HL || c.L, { hi } = c, z0 = 1.300, z1 = 1.080, w = (z) => lerp(0.150, 0.205, (z0 - z) / (z0 - z1)); sheet(G, region(c.hood, z0, z1, 0, w), hi ? 5 : 2, hi ? 5 : 2, K.gloss, { off: 0.004 });
  if (hi) for (const v of [0.22, 0.50, 0.78]) { const z = lerp(z0, z1, v); sheet(G, region(c.hood, z + 0.016, z - 0.016, 0.012, (q) => w(q) - 0.014), 4, 1, K.trim, { off: 0.012 }); }
}

function front(c) {
  const { net, hi, mid, f, kit } = c, big = kit.frontBumper === 3, y0 = big ? 0.226 : 0.246;
  // fenda estreita entre os faróis e boca grande embaixo
  const slot = opening(net, 'f', [[0, 0.606], [0.120, 0.608], [0.470, 0.640], [0.498, 0.658]], [[0, 0.684], [0.120, 0.688], [0.470, 0.714], [0.498, 0.700]], 0.05), mouth = opening(net, 'f', [[0, y0], [0.440, y0], [0.505, y0 + 0.055], [0.570, 0.470]], [[0, 0.540], [0.530, 0.540], [0.570, 0.512]], 0.05), slit = shape(net, 'f', [[0.690, 0.300], [0.715, 0.268], [0.790, 0.292], [0.815, 0.360]], [[0.690, 0.420], [0.730, 0.510], [0.790, 0.530], [0.815, 0.510]], 1);
  const lamp = shape(net, 'f', [[0.520, 0.656], [0.545, 0.628], [0.680, 0.626], [0.790, 0.650], [2.040, 0.694, 's'], [1.900, 0.762, 's']], [[0.520, 0.690], [0.550, 0.720], [0.680, 0.742], [0.790, 0.762], [2.040, 0.784, 's'], [1.900, 0.772, 's']], hi ? 3 : 1);
  { const p = f.frontZ(0, 0.646); f.badgeF = [0, 0.646, p + 0.004]; f.badgeTilt = 0.05; f.badgeScale = 0.85; } f.plateF = [0, 0.330, f.frontZ(0, 0.330) + 0.014]; c.hoodFrom = net.S(2.55);
  if (!mid) { patches(c, [[slot, K.gloss, 3], [mouth, K.trim, 3], [slit, K.trim, 2], [lamp, K.head, 5, 0.03]]); f.badgeF = null; return; }
  hole(c, slot, 0.040, { edge: K.gloss, r: 0.008 }); if (hi) for (const v of [0.030, 0.052]) strip(c, 'f', [[0.075, 0.606 + v], [0.120, 0.608 + v], [0.470, 0.640 + v]], 0.007, K.gloss, 0.018); strip(c, 'f', [[0.060, 0.686], [0.120, 0.690], [0.470, 0.716]], 0.006, K.chrome, -0.003, [0.40, 0.41, 0.43, 0.2, 0.5]);
  const wide = (y) => (y < y0 + 0.055 ? lerp(0.430, 0.500, clamp((y - y0) / 0.055, 0, 1)) : lerp(0.500, 0.556, clamp((y - y0 - 0.055) / 0.17, 0, 1)));
  hole(c, mouth, 0.055, { edge: K.gloss, r: 0.010, n: [26, 11] }); bars(c, 'f', 0, wide, steps(y0 + 0.032, 0.512, hi ? 7 : 4), hi ? 0.010 : 0.018, K.gloss, 0.022); if (hi) for (const x of [0.180, 0.360]) stripe(c, 'f', [[x, y0 + 0.010], [x + 0.03, 0.530]], 0.010, K.gloss, 0.023);
  hole(c, slit, 0.040, { edge: K.gloss, back: K.gloss, r: 0.010, n: [18, 8] }); strip(c, 'f', [[0.722, 0.300], [0.735, 0.400], [0.758, 0.500]], 0.014, K.head, 0.006); // luz diurna em pé
  headlamp(c, lamp, [[0.612, 0.680, 0.042, K.chrome, K.head, 0.030], [0.728, 0.694, 0.042, K.chrome, K.head, 0.030]], { depth: 0.040, n: [36, 15], set: 0.030 }); block(c, lamp, 0.05, 0.62, 0.84, 0.94, K.head, -0.006); block(c, lamp, 0.84, 0.95, 0.24, 0.76, K.signal, -0.010, AMBER);
  c.seams.push(['f', [[0, 0.756], [0.30, 0.764], [0.560, 0.784], [0.700, 0.804]], 0.005], ['f', [[0.590, 0.566], [0.70, 0.578], [0.80, 0.594], [2.020, 0.634, 's']], 0.004]);
}

function side(c) {
  const { hi, mid } = c; if (!mid) return; const D = c.D.door; marker(c, 1.920, 1.860, 0.560, 0.012, K.signal, 0.008); marker(c, -2.000, -2.080, 0.560, 0.012, K.brake, 0.008); if (!hi) return;
  doorLine(c, 0.966, 1.022, { f: 0.030, r: 0.060 }); c.seams.push(['s', [[1.830, 0.640], [1.795, 0.500], [1.785, 0.360]], 0.004], ['s', [[-1.800, 0.430], [-1.830, 0.600], [-1.960, 0.740], [-2.110, 0.780]], 0.004]); handle(c, D.z1 + 0.245, D.z1 + 0.055, 0.870, 0.910);
}

function rear(c) {
  const { net, L, hi, mid, f } = c; f.badgeR = [0, 0.930, f.rearZ(0, 0.930) - 0.005]; f.badgeScale = 0.95; f.nameR = [-0.300, 0.812, f.rearZ(0.30, 0.812) - 0.014]; f.plateR = [0, 0.660, f.rearZ(0, 0.660) - 0.004];
  // duas lanternas quadradas de cada lado, dentro de uma moldura escura
  const lamp = shape(net, 'r', [[0.808, 0.852], [0.790, 0.838], [0.480, 0.834], [0.448, 0.850]], [[0.808, 0.950], [0.790, 0.966], [0.480, 0.972], [0.448, 0.958]], hi ? 2 : 1), dif = opening(net, 'r', [[0.720, 0.420], [0.680, 0.276], [0.560, 0.262], [0, 0.262]], [[0.720, 0.436], [0.650, 0.462], [0.420, 0.462], [0, 0.446]], 0.05);
  if (!mid) { patches(c, [[lamp, K.brake, 3, 0.03], [dif, K.trim, 3]]); return; }
  tailLamp(c, lamp, [[0.02, 0.98, 0.03, 0.97, K.gloss, DARK], [0.07, 0.47, 0.14, 0.86, K.brake, null, -0.0035], [0.53, 0.93, 0.14, 0.86, K.brake, null, -0.0035]], { depth: 0.024, back: K.gloss });
  for (const [u, k, col] of [[0.27, K.signal, AMBER], [0.73, K.reverse, CLEAR]]) block(c, lamp, u - 0.10, u + 0.10, 0.36, 0.64, k, -0.002, col);
  block(c, dif, 0, 1, 0, 1, K.gloss, 0.008); if (hi) for (const x of [0.110, 0.240, 0.360]) stripe(c, 'r', [[x, 0.440], [x, 0.268]], 0.010, K.trim, -0.022);
  { const n = opening(net, 'r', [[0.310, 0.590], [0.280, 0.564], [0, 0.564]], [[0.310, 0.720], [0.280, 0.744], [0, 0.744]], 0.05); recess(c, L, n, [[0, 0], [0.005, 0.004, K.paint], [0.018, 0.026, K.gloss]], K.gloss, hi ? 12 : 7, { nt: 1 }); f.plateR = [0, 0.654, f.rearZ(0, 0.600) + 0.004]; }
  hole(c, opening(net, 'r', [[0.790, 0.470], [0.752, 0.430]], [[0.790, 0.620], [0.752, 0.650]], 0.04), 0.024, { back: K.gloss, n: [10, 6] });
  c.seams.push(['r', [[0.780, 0.790], [0.40, 0.784], [0, 0.784]], 0.005], ['r', [[0.625, 0.976], [0.622, 1.050]], 0.005]);
}
