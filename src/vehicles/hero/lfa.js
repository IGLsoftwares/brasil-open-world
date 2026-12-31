/**
 * Lexus LFA (2010–2012) — ficha de desenho em tamanho real: 4,505 m × 1,895 m × 1,220 m, entre-eixos de 2,605 m.
 * Desenhado do zero em curvas de medida: boca baixa e larga, tomadas em triângulo nos cantos, faróis em ponta, duas saídas
 * de ar no pé do capô, tomada na frente da roda de trás, outra atrás da janela, telas sob as lanternas e três escapes no centro.
 * Orçamento igual ao da Ferrari 599: até 45 mil triângulos sem rodas de perto, três níveis e nenhuma textura de imagem.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, sheet, sweep } from './Surface.js';
import { patches, handle, recess, stripe, lens, splitter, region } from './Detail.js';
import { body, cabin } from './Form.js';
import { fins } from './Aero.js';
import { shape, strip, bars, steps, headlamp, tailLamp, hole, doorLine, fuelLid, wipers } from './Street.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
const AMBER = [0.42, 0.15, 0.012, 0.14, 0], DARK = [0.10, 0.006, 0.007, 0.16, 0], CLEAR = [0.62, 0.62, 0.62, 0.1, 0];

const F = {
  side: {
    z: [1.72, 1.54, 1.3025, 1.08, 0.86, 0.46, 0.00, -0.42, -0.74, -0.96, -1.14, -1.3025, -1.54, -1.80],
    w: [[1.72, 0.892], [1.3025, 0.928], [0.80, 0.892], [0.10, 0.882], [-0.55, 0.904], [-0.95, 0.938], [-1.3025, 0.9475], [-1.80, 0.905]],
    yw: [[1.72, 0.590], [1.3025, 0.668], [0.70, 0.690], [0, 0.722], [-0.70, 0.778], [-1.3025, 0.815], [-1.80, 0.806]],
    xt: [[1.72, 0.655], [1.3025, 0.700], [0.86, 0.738], [0.46, 0.756], [0, 0.768], [-0.42, 0.758], [-0.74, 0.732], [-0.96, 0.706], [-1.3025, 0.660], [-1.80, 0.610]],
    yt: [[1.72, 0.722], [1.3025, 0.790], [0.86, 0.828], [0.46, 0.846], [0, 0.862], [-0.42, 0.882], [-0.96, 0.914], [-1.3025, 0.926], [-1.54, 0.928], [-1.80, 0.918]],
    hump: [[1.72, 0.010], [1.3025, 0.022], [0.85, 0.006], [0.40, 0], [-0.70, 0.002], [-1.18, 0.016], [-1.50, 0.014], [-1.80, 0.006]],
    sill: [[1.72, 0.140], [1.00, 0.122], [-1.00, 0.124], [-1.80, 0.200]], tuck: 0.036, waist: [[1.28, 0.004], [0.60, 0.034], [-0.45, 0.058], [-1.28, 0.004]], cap: [[0.20, 0.60], [0.58, 0.89]],
  },
  nose: { prof: [[0.128, 2.140], [0.148, 2.232], [0.222, 2.242], [0.345, 2.238], [0.460, 2.250], [0.556, 2.230], [0.632, 2.164], [0.680, 2.056], [0.712, 1.920]], xs: [0, 0.30, 0.59, 0.785, 0.868], bow: [0, 0.022, 0.092, 0.214, 0.385], gy: [0, 0.01, 0.05, 0.24, 0.66], gz: [0, 0, 0.10, 0.36, 0.76] },
  tail: { prof: [[0.220, -2.040], [0.244, -2.130], [0.370, -2.186], [0.500, -2.214], [0.610, -2.228], [0.710, -2.234], [0.806, -2.238], [0.886, -2.243], [0.914, -2.120]], xs: [0, 0.31, 0.61, 0.805, 0.884], bow: [0, 0.014, 0.058, 0.150, 0.300], gy: [0, 0.01, 0.04, 0.22, 0.65], gz: [0, 0, 0.05, 0.28, 0.72] },
};
const CABIN = cabin(F, [
  [0, 0.868, 0.810, 0, 1.172, -0.010], [0.380, 0.866, 0.780, 0.330, 1.169, -0.024], [0.648, 0.860, 0.668, 0.492, 1.157, -0.070], [0.742, 0.853, 0.500, 0.552, 1.138, -0.140],
  [0.200, 0.578, 1.136, -0.235], [-0.170, 0.588, 1.148, -0.390], [-0.520, 0.580, 1.145, -0.600], [-0.840, 0.552, 1.124, -0.800], [-1.120, 0.508, 1.090, -0.960],
  [0.560, 0.930, -1.590, 0.436, 1.078, -1.060], [0.385, 0.940, -1.810, 0.300, 1.108, -1.100], [0, 0.945, -1.870, 0, 1.118, -1.112],
], [0.012, 0.026]);

export const lfa = {
  lite: true, crease: { t: { 1: 0.40, 5: 0.46, 7: 0.34 }, s: { 3: 0.30, 20: 0.40 } },
  arch: 0.386, archLip: 0.6, flare: 0.050, dashIn: true, cowlZ: 0.730, deckZ: -1.610, beltY: 0.856, sillY: 0.124, xF: 0.79, xR: 0.80, lowR: 0.220, deckW: 0.62,
  side: { z0: 1.67, z1: -1.76 }, door: { z0: 0.560, z1: -0.600, y: 0.225 }, roofPeak: [0.36, 1.216],
  cabS: { A0: 2.62, A1: 3.18, B0: 6.30, C0: 7.80, C1: 9.24, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'lfa', rim: 0.748, spokes: 5, fork: 0.24, arm: 1.15, dish: 0.036, disc: 0.86, lugs: 5, inset: 0.014, face0: [0.115, 0.118, 0.125, 0.28, 0.85], edge0: [0.03, 0.031, 0.034, 0.32, 0.6] },
  shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.03, 0.03, 0.034],
  lip: { y: 0.136, x: 0.72 }, sill: [0.026, 0.066, K.gloss],
  /** Três saídas em triângulo; na oficina, as opções partem da ponteira de fora. */
  single: true, exhaust: [[0.074, 0.408, -2.196], [-0.074, 0.408, -2.196], [0, 0.312, -2.182]], exhaustKit: [[0.560, 0.330, -2.140]], tipR: 0.043,
  mirror: { x: 0.978, y: 0.945, z: 0.280, w: 0.200, h: 0.108, d: 0.124, fx: 0.772, fy: 0.865, fz: 0.330, kind: K.paint, k: 0.50 },
  /** Capô longo com dois vincos suaves que correm das pontas dos faróis até o para-brisa. */
  hood: { s: 2.0, zc: 0.480, gap: 0.044, crown: 0.018, relief: (x, z, u) => { const w = lerp(0.300, 0.420, clamp((2.05 - z) / 1.40, 0, 1)); return -0.010 * sm(0, 0.10, 1 - u) * sm(2.05, 1.62, z) * (1 - sm(w - 0.060, w + 0.040, x)); } },
  deck: { z: -1.600, hug: 40, s: 9.00, sr: 20.0, crown: 0.002, relief: () => 0 },
  net: (kit) => body(F, 1.3025, kit), cabin: () => CABIN,
  /** Janela curta: a coluna de trás, larga, guarda a tomada de ar do ombro. */
  window: () => ({ lo: (s) => lerp(0.12, 0.62, sm(6.90, 7.80, s) ** 1.2), hi: (s) => (s < 6.4 ? 2.80 : lerp(2.80, 1.05, ((s - 6.4) / 1.40) ** 1.4)), knots: [6.4, 6.8, 7.15, 7.45, 7.65], frame: 0.08, band: 0.12 }),
  details(c) { front(c); side(c); rear(c); vents(c); },
  /** Aerofólio recolhido na tampa: lâmina fina na borda da tampa. */
  wing(c) { const { B, hi } = c, W = 0.560, n = hi ? 14 : 6; B.grid(n, 3, (i, j) => { const x = lerp(-W, W, i / n), e = Math.abs(x / W), z = -2.130 + 0.070 * e ** 2.4, y = 0.920 - 0.008 * e ** 4; return [x, y + [-0.004, 0.006, 0.014, -0.010][j] * (1 - e ** 8), z + [0.200, 0.060, -0.078, -0.066][j]]; }, K.paint, { ref: [0, 0.84, -2.06] }); },
  extras(c) { wipers(c); fuelLid(c, -1.440, 0.766, 0.062); if (!c.kit.frontBumper) splitter(c, 0.114, 0.012, 0.012, c.aF + c.Ra + 0.03, K.gloss);
    // assoalho em rampa, que esconde o silenciador atrás do difusor
    if (c.mid && !c.kit.rearBumper) { const n = c.hi ? 6 : 3, z1 = c.f.rearZ(0, 0.25) + 0.03; c.B.grid(n, 2, (i, j) => [[-0.66, 0, 0.66][j], 0.126 + 0.112 * (i / n) ** 1.5, lerp(-1.72, z1, i / n)], K.gloss, { ref: [0, 1, -1.9] }); }
  },
};

/** Duas saídas de ar curtas no fim do capô, perto do para-brisa. */
function vents(c) {
  if (!c.mid) return; const G = c.HL || c.L, { hi } = c, z0 = 1.080, z1 = 0.905, k = (z) => clamp((z0 - z) / (z0 - z1), 0, 1), x0 = (z) => lerp(0.300, 0.276, k(z)), x1 = (z) => lerp(0.430, 0.462, k(z)) - 0.030 * (1 - sm(0, 0.25, k(z)));
  sheet(G, region(c.hood, z0, z1, x0, x1), hi ? 4 : 2, hi ? 5 : 2, K.trim, { off: 0.004 }); if (hi) for (const v of [0.30, 0.62, 0.92]) { const z = lerp(z0, z1, v); sheet(G, region(c.hood, z + 0.010, z - 0.012, (q) => x0(q) + 0.008, (q) => x1(q) - 0.008), 3, 1, K.gloss, { off: 0.010 }); }
}

function front(c) {
  const { net, hi, mid, f, kit } = c, big = kit.frontBumper === 3, y0 = big ? 0.176 : 0.196;
  // boca em trapézio, mais larga embaixo, e as tomadas em triângulo dos cantos
  const mouth = opening(net, 'f', [[0, y0], [0.440, y0], [0.500, y0 + 0.022]], [[0, 0.372], [0.360, 0.374], [0.430, 0.352], [0.500, y0 + 0.052]], 0.05), duct = shape(net, 'f', [[0.585, 0.394], [0.680, 0.306], [0.775, 0.216], [0.840, 0.222]], [[0.585, 0.410], [0.680, 0.434], [0.775, 0.452], [0.840, 0.466]], 1);
  // farol em ponta: nasce no para-choque, engorda no canto e termina em cima do para-lama
  const lamp = shape(net, 'f', [[0.570, 0.530], [0.680, 0.508], [0.790, 0.510], [1.850, 0.546, 's'], [1.710, 0.618, 's'], [1.570, 0.696, 's']], [[0.570, 0.544], [0.680, 0.606], [0.790, 0.652], [1.850, 0.682, 's'], [1.710, 0.706, 's'], [1.570, 0.708, 's']], hi ? 3 : 2);
  f.badgeF = [0, 0.500, f.frontZ(0, 0.500) + 0.004]; f.badgeTilt = 0.1; f.badgeScale = 1; f.plateF = [0, 0.290, f.frontZ(0, 0.290) + 0.014]; c.hoodFrom = net.S(2.60);
  if (!mid) { patches(c, [[mouth, K.trim, 4], [duct, K.trim, 3], [lamp, K.head, 6, 0.030]]); f.badgeF = null; return; }
  hole(c, mouth, 0.060, { r: 0.010, n: [26, 12] }); bars(c, 'f', 0, (y) => lerp(0.470, 0.390, clamp((y - 0.22) / 0.13, 0, 1)), steps(y0 + 0.026, 0.348, hi ? 7 : 3), hi ? 0.006 : 0.013, K.gloss, 0.026); if (hi) for (const x of steps(0.048, 0.384, 8)) stripe(c, 'f', [[x, y0 + 0.010], [x, 0.360]], 0.005, K.gloss, 0.029);
  hole(c, duct, 0.065, { r: 0.010, n: [22, 10] }); if (hi) for (const [x, a, b] of [[0.690, 0.312, 0.430], [0.745, 0.262, 0.440], [0.798, 0.226, 0.450]]) stripe(c, 'f', [[x, a], [x, b]], 0.006, K.gloss, 0.030);
  headlamp(c, lamp, [], { depth: 0.036, n: [34, 16] });
  { const at = (u, v) => { const g = lerp(lamp.a, lamp.b, u); return [g, lerp(lamp.lo(g), lamp.hi(g), v)]; }, led = (P, w, k, col = null) => sweep(c.L, net, { pts: P.map(([u, v]) => at(u, v)), open: true, noSnap: true }, [[-w / 2, 0.010], [w / 2, 0.010, k]], { col });
    for (const [u, v, r] of hi ? [[0.34, 0.52, 0.044], [0.56, 0.50, 0.026]] : [[0.36, 0.52, 0.044]]) lens(c.L, net, at(u, v), 0.034, hi ? [[-0.010, r], [0.014, r], [0.019, r * 0.9], [0.006, r * 0.72], [0.014, r * 0.42], [0.019, 0.001]] : [[0.010, r], [0.004, r * 0.76], [0.019, 0.001]], hi ? [K.gloss, K.chrome, K.chrome, K.head, K.head] : [K.chrome, K.head], hi ? 20 : 8, [0.35, 0.25]);
    led([[0.10, 0.22], [0.22, 0.11], [0.36, 0.09], [0.50, 0.11], [0.64, 0.16], [0.76, 0.24]], hi ? 0.010 : 0.015, K.head); led([[0.62, 0.72], [0.72, 0.72], [0.82, 0.66]], 0.012, K.signal, AMBER); }
  c.seams.push(['f', [[0, 0.604], [0.30, 0.600], [0.480, 0.584], [0.560, 0.566]], 0.005]);
}

function side(c) {
  const { net, hi, mid } = c;
  // tomada na frente da roda de trás e a do ombro, atrás da janela
  const low = shape(net, 's', [[-0.630, 0.236], [-0.745, 0.252], [-0.810, 0.360], [-0.884, 0.560]], [[-0.630, 0.254], [-0.745, 0.440], [-0.810, 0.540], [-0.884, 0.612]], 1);
  if (!mid) { patches(c, [[low, K.trim, 2]]); return; }
  hole(c, low, 0.055, { n: [16, 8], r: 0.008 }); const top = shape(net, 's', [[-0.735, 0.822], [-0.860, 0.806], [-1.050, 0.838]], [[-0.735, 0.856], [-0.860, 0.886], [-1.050, 0.886]], hi ? 2 : 1); hole(c, top, 0.060, { n: [18, 8], r: 0.006 }); if (!hi) return;
  doorLine(c, 0.830, 0.880, { f: 0.030, r: 0.050 }); c.seams.push(['s', [[-1.648, 0.532], [-1.780, 0.640], [-1.925, 0.786]], 0.004]); handle(c, c.D.door.z1 + 0.215, c.D.door.z1 + 0.045, 0.742, 0.774);
}

function rear(c) {
  const { net, L, hi, mid, f } = c; f.badgeR = [0, 0.782, f.rearZ(0, 0.782) - 0.005]; f.badgeScale = 1; f.nameR = [-0.340, 0.700, f.rearZ(0.34, 0.700) - 0.006];
  // lanterna fina de canto, tela grande logo abaixo e o difusor
  const lamp = shape(net, 'r', [[-1.930, 0.800, 's'], [-2.040, 0.782, 's'], [0.780, 0.772], [0.640, 0.778], [0.500, 0.804]], [[-1.930, 0.812, 's'], [-2.040, 0.840, 's'], [0.780, 0.852], [0.640, 0.850], [0.500, 0.822]], 1), mesh = shape(net, 'r', [[0.812, 0.560], [0.770, 0.470], [0.660, 0.440], [0.560, 0.500], [0.490, 0.700]], [[0.812, 0.720], [0.770, 0.738], [0.640, 0.744], [0.560, 0.744], [0.490, 0.730]], 1), dif = opening(net, 'r', [[0.740, 0.330], [0.680, 0.256], [0.560, 0.240], [0, 0.240]], [[0.740, 0.352], [0.640, 0.386], [0.320, 0.396], [0.220, 0.470], [0, 0.474]], 0.05);
  if (!mid) { patches(c, [[lamp, K.brake, 5, 0.02], [mesh, K.trim, 3], [dif, K.trim, 4]]); f.plateR = [0, 0.580, f.rearZ(0, 0.580) - 0.004]; return; }
  tailLamp(c, lamp, [[0.03, 0.97, 0.05, 0.95, K.gloss, DARK], [0.05, 0.95, 0.56, 0.84, K.brake, null, -0.0035], [0.30, 0.90, 0.20, 0.40, K.brake, null, -0.0035], [0.06, 0.26, 0.20, 0.40, K.signal, AMBER, -0.0035]], { depth: 0.022, n: [28, 13] });
  hole(c, mesh, 0.050, { n: [24, 12], r: 0.008 }); bars(c, 'r', (y) => lerp(0.600, 0.520, clamp((y - 0.48) / 0.2, 0, 1)), 0.792, steps(0.510, 0.712, hi ? 6 : 3), hi ? 0.007 : 0.014, K.gloss, 0.018);
  hole(c, dif, 0.060, { edge: K.gloss, r: 0.008, n: [32, 14] }); if (!c.kit.rearBumper) fins(c, hi ? [0.230, 0.350, 0.470, 0.590] : [0.230, 0.470], 0.222, 0.084, 0.080, 0.016);
  { const n = opening(net, 'r', [[0.290, 0.522], [0.265, 0.502], [0, 0.502]], [[0.290, 0.632], [0.265, 0.654], [0, 0.654]], 0.05); recess(c, L, n, [[0, 0], [0.005, 0.004, K.paint], [0.018, 0.022, K.paint]], K.paint, hi ? 12 : 7, { nt: 1 }); f.plateR = [0, 0.578, f.rearZ(0, 0.560) + 0.006]; strip(c, 'r', [[0.250, 0.664], [0.170, 0.664]], 0.012, K.reverse, 0.003, CLEAR); }
  c.seams.push(['r', [[0.480, 0.742], [0, 0.742]], 0.005], ['r', [[0.490, 0.830], [0.480, 0.905]], 0.005]);
}
