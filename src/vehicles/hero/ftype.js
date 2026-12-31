/**
 * Jaguar F-Type R (cupê, 2014–2019) — ficha de desenho em tamanho real: 4,470 m × 1,923 m × 1,311 m, entre-eixos de 2,622 m.
 * Desenhado do zero em curvas de medida: capô muito longo com ressalto e duas saídas de ar, boca única de cantos
 * redondos, guelras no para-choque, faróis que sobem pelo para-lama, teto que cai até a tampa, lanternas finas e quatro escapes.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, sheet, sweep } from './Surface.js';
import { cutout, smooth, patches, handle, recess, stripe, lens, splitter, region } from './Detail.js';
import { body, cabin } from './Form.js';
import { shape, strip, bars, steps, headlamp, tailLamp, hole, doorLine, fuelLid, wipers, marker, block } from './Street.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
const AMBER = [0.42, 0.15, 0.012, 0.14, 0], DARK = [0.10, 0.006, 0.007, 0.16, 0], CLEAR = [0.62, 0.62, 0.62, 0.1, 0], SILVER = [0.50, 0.51, 0.53, 0.18, 0.5];

const F = {
  side: {
    z: [1.72, 1.54, 1.311, 1.08, 0.86, 0.46, 0.00, -0.42, -0.74, -0.96, -1.14, -1.311, -1.55, -1.82],
    w: [[1.72, 0.905], [1.311, 0.938], [0.80, 0.900], [0.10, 0.888], [-0.60, 0.908], [-1.00, 0.942], [-1.311, 0.9545], [-1.82, 0.908]],
    yw: [[1.72, 0.640], [1.311, 0.722], [0.70, 0.735], [0, 0.762], [-0.70, 0.815], [-1.311, 0.862], [-1.82, 0.850]],
    xt: [[1.72, 0.660], [1.311, 0.704], [0.86, 0.738], [0.46, 0.764], [0, 0.782], [-0.42, 0.776], [-0.74, 0.756], [-0.96, 0.732], [-1.311, 0.682], [-1.82, 0.625]],
    yt: [[1.72, 0.782], [1.311, 0.852], [0.86, 0.884], [0.46, 0.896], [0, 0.906], [-0.42, 0.920], [-0.96, 0.950], [-1.311, 0.962], [-1.55, 0.962], [-1.82, 0.946]],
    hump: [[1.72, 0.010], [1.311, 0.020], [0.85, 0.004], [0.40, 0], [-0.70, 0.002], [-1.18, 0.024], [-1.50, 0.020], [-1.82, 0.008]],
    sill: [[1.72, 0.152], [1.00, 0.134], [-1.00, 0.136], [-1.82, 0.208]], tuck: 0.034, waist: [[1.30, 0.004], [0.60, 0.034], [-0.45, 0.036], [-1.30, 0.004]], cap: [[0.22, 0.60], [0.58, 0.89]],
  },
  nose: { prof: [[0.138, 2.050], [0.158, 2.128], [0.265, 2.168], [0.390, 2.188], [0.510, 2.191], [0.610, 2.172], [0.690, 2.115], [0.742, 2.025], [0.772, 1.900]], xs: [0, 0.30, 0.59, 0.788, 0.878], bow: [0, 0.018, 0.078, 0.190, 0.360], gy: [0, 0.01, 0.05, 0.24, 0.66], gz: [0, 0, 0.10, 0.36, 0.76] },
  tail: { prof: [[0.218, -2.060], [0.240, -2.158], [0.370, -2.232], [0.520, -2.272], [0.640, -2.279], [0.740, -2.264], [0.836, -2.226], [0.908, -2.196], [0.934, -2.100]], xs: [0, 0.31, 0.61, 0.800, 0.884], bow: [0, 0.016, 0.068, 0.168, 0.318], gy: [0, 0.01, 0.04, 0.22, 0.65], gz: [0, 0, 0.05, 0.28, 0.72] },
};
const CABIN = cabin(F, [
  [0, 0.922, 0.700, 0, 1.262, -0.060], [0.380, 0.919, 0.676, 0.325, 1.259, -0.072], [0.650, 0.911, 0.588, 0.494, 1.247, -0.110], [0.748, 0.899, 0.445, 0.560, 1.226, -0.175],
  [0.180, 0.590, 1.224, -0.265], [-0.180, 0.603, 1.239, -0.410], [-0.520, 0.600, 1.238, -0.620], [-0.860, 0.578, 1.214, -0.850], [-1.150, 0.538, 1.172, -1.030],
  [0.590, 0.966, -1.530, 0.466, 1.148, -1.130], [0.395, 0.978, -1.790, 0.318, 1.178, -1.160], [0, 0.982, -1.860, 0, 1.190, -1.170],
], [0.012, 0.026]);

export const ftype = {
  crease: { t: { 5: 0.35, 7: 0.30 }, s: { 3: 0.18, 20: 0.30 } },
  arch: 0.386, archLip: 0.6, flare: 0.050, dashIn: true, cowlZ: 0.620, deckZ: -1.560, beltY: 0.905, sillY: 0.136, xF: 0.79, xR: 0.80, lowR: 0.218, tipR: 0.044, deckW: 0.62,
  side: { z0: 1.67, z1: -1.78 }, door: { z0: 0.500, z1: -0.700, y: 0.240 }, roofPeak: [0.34, 1.307],
  cabS: { A0: 2.62, A1: 3.18, B0: 6.30, C0: 8.05, C1: 9.24, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'ftype', rim: 0.742, spokes: 5, fork: 0.17, arm: 1.5, dish: 0.034, disc: 0.82, lugs: 5, inset: 0.012, face0: [0.50, 0.51, 0.53, 0.26, 0.85], edge0: [0.028, 0.029, 0.032, 0.32, 0.6] },
  shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.02, 0.02, 0.024],
  lip: { y: 0.146, x: 0.72 }, sill: [0.024, 0.070, K.gloss],
  exhaust: [[0.640, 0.326, -2.140], [0.536, 0.322, -2.158]],
  mirror: { x: 0.985, y: 1.000, z: 0.200, w: 0.190, h: 0.118, d: 0.130, fx: 0.782, fy: 0.915, fz: 0.250, kind: K.paint, k: 0.50 },
  /** Ressalto central entre dois vincos que abrem em direção ao para-brisa. */
  hood: { s: 2.0, zc: 0.400, gap: 0.044, crown: 0.022, relief: (x, z, u) => { const w = lerp(0.150, 0.330, clamp((2.02 - z) / 1.45, 0, 1)); return 0.018 * sm(0, 0.10, 1 - u) * sm(2.02, 1.62, z) * (1 - sm(w - 0.020, w + 0.050, x)); } },
  deck: { z: -1.545, hug: 40, s: 9.00, sr: 20.0, crown: 0.002, relief: () => 0 },
  net: (kit) => body(F, 1.311, kit), cabin: () => CABIN,
  /** Janela em gota, que fecha em ponta junto com a queda do teto. */
  window: () => ({ lo: (s) => lerp(0.12, 0.90, sm(7.30, 8.05, s) ** 1.3), hi: (s) => (s < 6.6 ? 2.80 : lerp(2.80, 1.45, ((s - 6.6) / 1.45) ** 1.5)), knots: [6.6, 7.0, 7.35, 7.65, 7.9], frame: 0.08, band: 0.12 }),
  details(c) { front(c); side(c); rear(c); vents(c); },
  /** Aba fina na borda da tampa. */
  wing(c) { const { B, hi } = c, W = 0.600, n = hi ? 16 : 6; B.grid(n, 3, (i, j) => { const x = lerp(-W, W, i / n), e = Math.abs(x / W), z = -2.150 + 0.110 * e ** 2.4, y = 0.934 - 0.012 * e ** 4; return [x, y + [-0.004, 0.008, 0.020, -0.012][j] * (1 - e ** 8) - 0.004 * e ** 8, z + [0.110, 0.030, -0.050, -0.036][j]]; }, K.paint, { ref: [0, 0.86, -2.08] }); },
  extras(c) { wipers(c); fuelLid(c, -1.440, 0.800, 0.064); if (!c.kit.frontBumper) splitter(c, 0.126, 0.016, 0.012, c.aF + c.Ra + 0.03, K.gloss); },
};

/** Duas saídas de ar no capô, ao lado do ressalto. */
function vents(c) {
  if (!c.mid) return; const G = c.HL || c.L, { hi } = c, z0 = 1.330, z1 = 1.060, x0 = (z) => lerp(0.300, 0.345, (z0 - z) / (z0 - z1)), x1 = (z) => x0(z) + lerp(0.030, 0.105, sm(z0, z1 + 0.05, z)); sheet(G, region(c.hood, z0, z1, x0, x1), hi ? 4 : 2, hi ? 6 : 3, K.trim, { off: 0.004 });
  if (hi) for (const v of [0.35, 0.62, 0.88]) { const z = lerp(z0, z1, v); sheet(G, region(c.hood, z + 0.012, z - 0.012, (q) => x0(q) + 0.006, (q) => x1(q) - 0.006), 3, 1, K.gloss, { off: 0.010 }); }
}

function front(c) {
  const { net, hi, mid, f, kit } = c, big = kit.frontBumper === 3, y0 = big ? 0.236 : 0.258;
  // boca única de cantos redondos e as guelras de cada lado
  const R = 0.080, X = 0.440, Y = 0.566, arc = (y, k) => Array.from({ length: (hi ? 5 : 2) + 1 }, (_, i, A) => { const a = (i / (hi ? 5 : 2)) * Math.PI / 2; return [X - R + R * Math.sin(a), y + k * (R - R * Math.cos(a))]; }), mouth = opening(net, 'f', [[0, y0], ...arc(y0, 1)], [[0, Y], ...arc(Y, -1)], 0.05), gill = shape(net, 'f', [[0.540, 0.262], [0.575, 0.222], [0.740, 0.232], [0.820, 0.330], [0.842, 0.440]], [[0.540, 0.300], [0.590, 0.400], [0.700, 0.462], [0.790, 0.500], [0.842, 0.470]], hi ? 2 : 1);
  // farol marcado direto na malha (volta, altura): nasce no para-choque e sobe pelo para-lama
  const q = hi ? 3 : 2, lamp = cutout(smooth([[2.75, 5.10], [3.50, 4.45], [4.60, 4.35], [5.80, 4.95], [6.90, 6.10], [7.80, 7.40], [8.55, 8.55]], q), smooth([[2.75, 5.10], [3.30, 6.20], [4.30, 7.05], [5.50, 7.60], [6.70, 8.00], [7.80, 8.40], [8.55, 8.55]], q));
  f.badgeF = [0, 0.418, f.frontZ(0, 0.418) + 0.004]; f.badgeTilt = 0; f.badgeScale = 0.9; f.plateF = [0, 0.205, f.frontZ(0, 0.205) + 0.020]; c.hoodFrom = net.S(2.60);
  if (!mid) { patches(c, [[mouth, K.trim, 4], [gill, K.trim, 3], [lamp, K.head, 6, 0.030]]); f.badgeF = null; return; }
  hole(c, mouth, 0.050, { edge: K.gloss, r: 0.012, n: [30, 13] }); bars(c, 'f', 0, 0.418, steps(y0 + 0.045, 0.530, hi ? 8 : 4), hi ? 0.007 : 0.013, K.gloss, 0.022); if (hi) for (const x of steps(0.050, 0.390, 8)) stripe(c, 'f', [[x, y0 + 0.012], [x, 0.552]], 0.006, K.gloss, 0.023);
  hole(c, gill, 0.055, { n: [24, 10] }); for (const [a, b] of [[0.268, 0.330], [0.330, 0.392]]) strip(c, 'f', [[0.560, a], [0.700, a + 0.020], [0.822, b + 0.050]], hi ? 0.022 : 0.026, K.gloss, 0.010);
  headlamp(c, lamp, [], { depth: 0.034, n: [40, 18] });
  // canhão de luz, luz diurna em J pelo lado de fora e a seta
  { const at = (u, v) => { const g = lerp(lamp.a, lamp.b, u); return [g, lerp(lamp.lo(g), lamp.hi(g), v)]; }, led = (P, w, k, col = null) => sweep(c.L, net, { pts: P.map(([u, v]) => at(u, v)), open: true, noSnap: true }, [[-w / 2, 0.010], [w / 2, 0.010, k]], { col }); lens(c.L, net, at(0.30, 0.50), 0.034, hi ? [[-0.010, 0.046], [0.014, 0.046], [0.019, 0.042], [0.006, 0.034], [0.014, 0.020], [0.019, 0.001]] : [[0.010, 0.046], [0.004, 0.036], [0.019, 0.001]], hi ? [K.gloss, K.chrome, K.chrome, K.head, K.head] : [K.chrome, K.head], hi ? 20 : 8, [0.35, 0.25]); led([[0.10, 0.30], [0.18, 0.12], [0.30, 0.10], [0.42, 0.10], [0.54, 0.12], [0.66, 0.16], [0.78, 0.22], [0.90, 0.34]], hi ? 0.012 : 0.016, K.head); led([[0.42, 0.80], [0.52, 0.80], [0.62, 0.80]], 0.012, K.signal, AMBER); }
  c.seams.push(['f', [[0, 0.640], [0.30, 0.632], [0.500, 0.606], [0.600, 0.585]], 0.005], ['f', [[0.500, 0.500], [0.60, 0.512], [0.76, 0.532], [1.800, 0.590, 's']], 0.004]);
}

function side(c) {
  const { net, hi, mid } = c; if (!mid) return; const D = c.D.door;
  // guelra do para-lama com a barra brilhante
  const g = shape(net, 's', [[0.900, 0.700], [0.820, 0.640], [0.660, 0.655], [0.560, 0.690]], [[0.900, 0.712], [0.820, 0.735], [0.660, 0.735], [0.560, 0.722]], hi ? 2 : 1); hole(c, g, 0.026, { back: K.trim, n: [18, 8], edge: K.gloss }); strip(c, 's', [[0.880, 0.704], [0.580, 0.706]], 0.012, K.gloss, 0.004, SILVER); marker(c, 1.700, 1.640, 0.560, 0.011, K.signal, 0.008); if (!hi) return;
  doorLine(c, 0.880, 0.930, { f: 0.030, r: 0.060 }); c.seams.push(['s', [[1.730, 0.590], [1.690, 0.470], [1.680, 0.330]], 0.004], ['s', [[-1.690, 0.400], [-1.720, 0.560], [-1.830, 0.680], [-1.980, 0.720]], 0.004]); handle(c, D.z1 + 0.235, D.z1 + 0.055, 0.795, 0.830);
}

function rear(c) {
  const { net, L, hi, mid, f } = c; f.badgeR = [0, 0.850, f.rearZ(0, 0.850) - 0.005]; f.badgeScale = 0.9; f.nameR = [-0.330, 0.660, f.rearZ(0.33, 0.660) - 0.018]; f.plateR = [0, 0.520, f.rearZ(0, 0.520) - 0.004];
  // lanternas finas com o meio círculo embaixo
  const drop = (r, y, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (Math.PI * i) / n; return [0.706 + r * Math.cos(a), y - r * Math.sin(a)]; }), lamp = shape(net, 'r', [[-1.880, 0.800, 's'], [-2.030, 0.768, 's'], ...drop(0.074, 0.756, hi ? 8 : 4), [0.440, 0.782]], [[-1.880, 0.812, 's'], [-2.030, 0.832, 's'], [0.780, 0.838], [0.706, 0.836], [0.632, 0.830], [0.440, 0.800]], 1), dif = opening(net, 'r', [[0.760, 0.380], [0.700, 0.262], [0.560, 0.234], [0, 0.234]], [[0.760, 0.410], [0.660, 0.420], [0.420, 0.420], [0, 0.404]], 0.05);
  if (!mid) { patches(c, [[lamp, K.brake, 5, 0.02], [dif, K.trim, 3]]); return; }
  tailLamp(c, lamp, [[0.03, 0.97, 0.03, 0.97, K.gloss, DARK], [0.05, 0.96, 0.70, 0.88, K.brake, null, -0.0035]], { depth: 0.022, n: [36, 16] });
  { const D0 = shape(net, 'r', drop(0.060, 0.750, hi ? 8 : 4), [[0.766, 0.757], [0.706, 0.757], [0.646, 0.757]], 1); block(c, D0, 0, 1, 0, 1, K.brake, -0.004); strip(c, 'r', [[0.752, 0.770], [0.670, 0.772]], 0.012, K.signal, 0.0035, AMBER); }
  strip(c, 'r', [[0.600, 0.786], [0.500, 0.792]], 0.014, K.reverse, 0.0035, CLEAR);
  block(c, dif, 0, 1, 0, 1, K.gloss, 0.006); if (hi) for (const x of [0.110, 0.240, 0.370]) stripe(c, 'r', [[x, 0.400], [x, 0.242]], 0.010, K.trim, -0.022);
  { const n = opening(net, 'r', [[0.290, 0.476], [0.265, 0.452], [0, 0.452]], [[0.290, 0.572], [0.265, 0.594], [0, 0.594]], 0.05); recess(c, L, n, [[0, 0], [0.005, 0.004, K.paint], [0.018, 0.022, K.paint]], K.paint, hi ? 12 : 7, { nt: 1 }); f.plateR = [0, 0.524, f.rearZ(0, 0.480) + 0.004]; }
  c.seams.push(['r', [[0.800, 0.640], [0.500, 0.622], [0, 0.622]], 0.005], ['r', [[0.560, 0.832], [0.548, 0.930]], 0.005]);
}
