/**
 * Mercedes-AMG GT3 — ficha de desenho em tamanho real: 4,746 m × 2,049 m × 1,238 m, entre-eixos de 2,625 m. Desenhado do
 * zero em curvas de medida: capô comprido com a grande abertura central, grade de barras verticais que avança no alto,
 * guelras em cima dos para-lamas, aletas nos cantos, cabine recuada com gaiola, traseira vazada, difusor e asa de corrida.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, panel, span } from './Surface.js';
import { smooth, recess, patches, stripe, splitter } from './Detail.js';
import { body, cabin } from './Form.js';
import { canards } from '../RaceParts.js';
import { swan, outlet, gills, sideVent, fins, scoop } from './Aero.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
const HOT = [0.42, 0.34, 0.30, 0.32, 0.9], DARK = [0.02, 0.02, 0.022, 0.8, 0];

const F = {
  side: {
    z: [1.70, 1.52, 1.3125, 1.10, 0.86, 0.50, 0.14, -0.22, -0.50, -0.76, -1.02, -1.3125, -1.54, -1.78],
    w: [[1.70, 0.985], [1.3125, 1.006], [1.00, 0.988], [0.75, 0.940], [0.10, 0.925], [-0.45, 0.945], [-0.85, 0.996], [-1.3125, 1.0245], [-1.78, 1.000]],
    yw: [[1.70, 0.655], [1.3125, 0.742], [0.86, 0.758], [0.20, 0.778], [-0.40, 0.812], [-0.90, 0.862], [-1.3125, 0.882], [-1.78, 0.852]],
    xt: [[1.70, 0.640], [1.3125, 0.680], [0.86, 0.715], [0.50, 0.745], [0.14, 0.760], [-0.22, 0.752], [-0.50, 0.735], [-0.76, 0.708], [-1.02, 0.680], [-1.3125, 0.655], [-1.78, 0.620]],
    yt: [[1.70, 0.748], [1.3125, 0.838], [0.86, 0.884], [0.50, 0.906], [0.14, 0.916], [-0.22, 0.926], [-0.50, 0.940], [-0.76, 0.958], [-1.02, 0.974], [-1.3125, 0.980], [-1.78, 0.948]],
    sill: [[1.70, 0.118], [0.90, 0.095], [-0.90, 0.095], [-1.78, 0.170]], tuck: 0.016, waist: [[1.3125, 0.003], [0.60, 0.018], [-0.40, 0.018], [-1.3125, 0.003]],
    hump: [[1.70, 0.022], [1.3125, 0.046], [0.95, 0.020], [0.50, 0.002], [-0.60, 0.002], [-1.00, 0.016], [-1.3125, 0.030], [-1.78, 0.012]],
  },
  nose: { prof: [[0.112, 2.130], [0.130, 2.225], [0.225, 2.250], [0.345, 2.262], [0.465, 2.272], [0.565, 2.266], [0.628, 2.205], [0.668, 2.105], [0.703, 1.975]], xs: [0, 0.32, 0.63, 0.850, 0.945], bow: [0, 0.020, 0.085, 0.215, 0.395] },
  tail: { prof: [[0.270, -2.040], [0.290, -2.130], [0.385, -2.180], [0.520, -2.215], [0.650, -2.240], [0.765, -2.256], [0.845, -2.252], [0.896, -2.222], [0.925, -2.090]], xs: [0, 0.32, 0.63, 0.845, 0.935], bow: [0, 0.018, 0.080, 0.195, 0.345] },
};
const CABIN = cabin(F, [
  [0, 0.910, 0.525, 0, 1.206, -0.115], [0.380, 0.908, 0.492, 0.300, 1.203, -0.130], [0.630, 0.905, 0.398, 0.458, 1.192, -0.180], [0.716, 0.914, 0.270, 0.528, 1.176, -0.250],
  [-0.020, 0.560, 1.173, -0.340], [-0.280, 0.566, 1.175, -0.465], [-0.500, 0.556, 1.171, -0.600], [-0.760, 0.528, 1.158, -0.760], [-1.020, 0.482, 1.136, -0.930],
  [0.565, 0.986, -1.540, 0.420, 1.138, -1.040], [0.380, 1.000, -1.690, 0.280, 1.160, -1.070], [0, 1.008, -1.735, 0, 1.172, -1.080],
], [0.010, 0.026]);

export const amggt3 = {
  crease: { t: { 1: 0.4, 5: 0.25, 7: 0.25 }, s: { 3: 0.15, 20: 0.30 } },
  arch: 0.392, archLip: 0.8, flare: 0.075, cowlZ: 0.445, deckZ: -1.500, beltY: 0.905, sillY: 0.095, xF: 0.85, xR: 0.85, lowR: 0.27, tipR: 0.045, deckW: 0.60,
  side: { z0: 1.66, z1: -1.74 }, door: { z0: 0.330, z1: -0.620, y: 0.215 }, roofPeak: [0.40, 1.232],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.46, C0: 7.70, C1: 9.24, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'amggt3', rim: 0.715, spokes: 5, fork: 0.30, arm: 0.70, dish: 0.036, disc: 0.86, lugs: 0, inset: 0.026, rear: [1.06, 1.0], face0: [0.035, 0.036, 0.040, 0.38, 0.7], edge0: [0.03, 0.03, 0.034, 0.4, 0.7] },
  shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.03, 0.03, 0.035], cage: 2,
  lip: { y: 0.128, x: 0.80 }, sill: [0.050, 0.050, K.gloss, 0.5], inW: 0.03,
  /** Saída de escape dos dois lados, na soleira, antes da roda de trás. */
  exhaust: [[1.010, 0.165, -0.800]], ownTips: true, exhaustKit: [[0.360, 0.235, -2.215]],
  mirror: { x: 0.995, y: 0.990, z: 0.180, w: 0.185, h: 0.105, d: 0.120, fx: 0.760, fy: 0.900, fz: 0.240, kind: K.paint, k: 0.5 },
  hood: {
    s: 2.0, fit: true, bay: 0.16, zc: 0.235, gap: 0.050, crown: 0.012,
    /** Dois dorsos ao longo do capô, com o miolo mais baixo. */
    relief: (x, z, u) => 0.018 * sm(0, 0.12, 1 - u) * sm(2.00, 1.65, z) * sm(0.10, 0.30, x) * (1 - sm(0.42, 0.56, x)),
  },
  deck: { z: -1.620, s: 9.12, sr: 20.0, crown: 0.006, relief: () => 0 },
  net: (kit) => body(F, 1.3125, kit), cabin: () => CABIN,
  window: () => ({ lo: () => 0.1, hi: (s) => { const u = clamp((s - 6.60) / 1.10, 0, 1); return lerp(0.24, 2.80, (1 - u ** 2.0) ** 0.75); }, knots: [6.7, 6.9, 7.1, 7.25, 7.4, 7.5, 7.6, 7.66], frame: 0.12 }),
  details(c) { front(c); side(c); rear(c); },
  wing(c) { swan(c, { w: 0.905, y: 1.105, z: -2.205, ch: 0.300, flap: 0.13, ang: 0.11, x: 0.36, foot: [0.930, -1.930], plate: [0.215, 0.44], bow: 0.004 }); },
  extras(c) {
    const { B, f, kit, hi, mid } = c; if (!kit.frontBumper) splitter(c, 0.098, 0.016, 0.075, 1.72, K.carbon); if (!mid) return;
    if (!kit.canards && !kit.frontBumper) canards(B, f, 2, 1.985, 1.735, [0.285, 0.430]);
    // escape lateral: dois tubos ovais dentro de um escudo, dos dois lados
    if (!kit.ev && !kit.exhaustTip) { const z = -0.800, xs = f.xSide(z, 0.20); for (const d of [0, 0.075]) { B.lathe(xs + 0.022, 0.166, z + d, [[-0.10, 0.026], [0.026, 0.030], [0.030, 0.033], [0.026, 0.035], [-0.10, 0.034]], hi ? 18 : 8, K.disc, { axis: 'x', mirror: true, col: HOT }); B.lathe(xs + 0.020, 0.166, z + d, [[0, 0.029], [0.001, 0.002]], hi ? 14 : 8, K.trim, { axis: 'x', mirror: true, col: DARK }); } B.rbox(xs + 0.002, 0.166, z + 0.0375, 0.030, 0.092, 0.170, 0.012, K.gloss, { mirror: true, seg: 1 }); }
    scoop(c, c.roof, -0.300, -0.560, 0.120, 0.045, { k: K.gloss }); if (hi) { const y = c.roof(0, 0.75)[1]; B.tube([[0.18, y - 0.004, -0.86], [0.18, y + 0.140, -0.90]], 0.003, 5, K.trim); }
    // gancho de reboque
    if (hi) B.tube([[0.470, 0.420, f.frontZ(0.47, 0.42) - 0.04], [0.470, 0.420, f.frontZ(0.47, 0.42) + 0.040], [0.470, 0.375, f.frontZ(0.47, 0.42) + 0.050], [0.470, 0.375, f.frontZ(0.47, 0.42) - 0.04]], 0.008, 6, K.trim, { col: [0.55, 0.03, 0.03, 0.6, 0] });
  },
};

function front(c) {
  const { net, L, hi, mid, f, kit, GL } = c, y0 = kit.frontBumper === 3 ? 0.150 : 0.160, IN = (h, v) => (s) => lerp(h.lo(s), h.hi(s), v);
  // grade alta que abre para baixo, bocas laterais e farol em gota subindo pelo para-lama
  const g = opening(net, 'f', [[0, 0.258], [0.440, 0.258], [0.492, 0.300]], smooth([[0, 0.560], [0.300, 0.554], [0.380, 0.528], [0.440, 0.440], [0.492, 0.330]], 1), 0.045), low = opening(net, 'f', [[0, y0], [0.480, y0], [0.520, y0 + 0.012]], [[0, 0.228], [0.480, 0.228], [0.520, 0.214]], 0.05);
  const duct = opening(net, 'f', [[0.560, y0 + 0.005], [0.760, y0 + 0.012], [0.850, y0 + 0.050]], [[0.560, 0.330], [0.700, 0.400], [0.850, 0.420]], 0.05), lamp = opening(net, 'f', [[0.585, 0.500], [0.720, 0.490], [0.862, 0.540]], smooth([[0.585, 0.556], [0.720, 0.618], [0.862, 0.668]], 1), 0.045);
  { const t = net.ty(0, 0.612), p = net.p(0, t), n = net.n(0, t); f.badgeF = [0, p[1] + n[1] * 0.006, p[2] + n[2] * 0.006]; f.badgeTilt = Math.asin(n[1]); f.badgeScale = 0.8; } f.plateF = [0, 0.194, f.frontZ(0, 0.194) + 0.014]; c.hoodFrom = net.S(2.0);
  if (!mid) { patches(c, [[g, K.trim, 4, 0.016], [low, K.trim, 3], [duct, K.trim, 2], [lamp, K.head, 3]]); f.badgeF = null; return; }
  recess(c, L, g, [[0, 0], [0.003, 0.005, K.paint], [0.012, 0.006, K.gloss], [0.018, 0.070, K.trim]], K.trim, hi ? 30 : 14);
  // quinze barras verticais: oito por metade, a do meio inteira
  { const n = hi ? 8 : 5; for (let k = 0; k < n; k++) { const x = (k / (n - 0.35)) * 0.462, top = x < 0.300 ? 0.548 : lerp(0.542, 0.360, clamp((x - 0.300) / 0.175, 0, 1) ** 1.6), w = hi ? 0.011 : 0.017, s = (y) => net.loc('f', Math.max(x, 0.0001), y); const A = s(0.268), B2 = s(top), hw = (s(0.4)[0] - net.loc('f', x + w / 2, 0.4)[0]) || -0.01, m = hi ? 5 : 2, at = (v) => lerp(A[0], B2[0], v); L.grid(2, m, (i, j) => { const v = j / m, q = at(v) + (i - 1) * Math.abs(hw), sv = Math.max(k ? 0 : 0, q), t = lerp(A[1], B2[1], v), p = net.p(sv, t), nn = net.n(sv, t), o = i === 1 ? -0.012 : -0.026; return [p[0] + nn[0] * o, p[1] + nn[1] * o, p[2] + nn[2] * o]; }, K.chrome, { ref: [0, 0.4, 0] }); } }
  recess(c, L, low, [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.070, K.trim]], K.trim, hi ? 18 : 9); if (hi) for (const y of [0.183, 0.206]) stripe(c, 'f', [[0, y], [0.480, y]], 0.005, K.gloss, 0.050);
  recess(c, L, duct, [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.014, K.gloss], [0.020, 0.090, K.trim]], K.trim, hi ? 16 : 8); for (const v of hi ? [0.22, 0.44, 0.66, 0.86] : [0.35, 0.70]) panel(L, net, span(lerp(duct.a, duct.b, 0.04), lerp(duct.a, duct.b, 0.96), hi ? 8 : 4), IN(duct, v), IN(duct, v + 0.030), 1, K.gloss, { off: -0.045 });
  // farol: gota escura, dois projetores e o fio de luz por baixo
  recess(c, L, lamp, [[0, 0], [0.003, 0.003, K.paint], [0.007, 0.010, K.gloss], [0.010, 0.032, K.gloss]], K.gloss, hi ? 20 : 10);
  for (const [a, b] of [[0.20, 0.42], [0.50, 0.74]]) { const S = span(lerp(lamp.a, lamp.b, a), lerp(lamp.a, lamp.b, b), hi ? 5 : 2); panel(L, net, S, IN(lamp, 0.34), IN(lamp, 0.76), 1, K.head, { off: -0.012 }); if (hi) panel(L, net, span(lerp(lamp.a, lamp.b, a + 0.06), lerp(lamp.a, lamp.b, b - 0.06), 3), IN(lamp, 0.44), IN(lamp, 0.66), 1, K.chrome, { off: -0.008 }); }
  panel(L, net, span(lerp(lamp.a, lamp.b, 0.03), lerp(lamp.a, lamp.b, 0.96), hi ? 12 : 6), IN(lamp, 0.08), IN(lamp, 0.20), 1, K.head, { off: -0.006 }); panel(L, net, span(lerp(lamp.a, lamp.b, 0.10), lerp(lamp.a, lamp.b, 0.92), hi ? 10 : 5), IN(lamp, 0.86), IN(lamp, 0.94), 1, K.signal, { off: -0.006 }); panel(GL, net, span(lamp.a, lamp.b, hi ? 16 : 8, false, lamp.knots), lamp.lo, lamp.hi, hi ? 2 : 1, K.glass, { off: -0.0005 });
  // abertura central do capô, duas saídas menores atrás e guelras sobre a roda
  if (!kit.hood) { const G = c.HL || L; outlet(c, c.hood, 1.720, 1.330, 0, (z) => lerp(0.400, 0.330, clamp((1.72 - z) / 0.39, 0, 1)), { n: 4, lip: 0.016, G }); outlet(c, c.hood, 1.080, 0.800, 0.200, 0.400, { n: 4, lip: 0.010, G }); }
  gills(c, 0.780, 0.905, 1.480, 1.120, 6);
}

function side(c) {
  const { net, hi, mid, L } = c, D = c.D.door, S = c.seams;
  // grande saída de ar atrás da roda da frente, com duas lâminas
  sideVent(c, [[0.885, 0.200], [0.640, 0.215], [0.560, 0.330]], [[0.885, 0.600], [0.690, 0.640], [0.560, 0.560]], { depth: 0.075, bars: 2 });
  if (!mid) return; gills(c, 0.815, 0.940, -1.120, -1.430, 5, { depth: 0.022 }); if (!hi) return;
  S.push(['s', [[D.z0 - 0.03, 0.885], [D.z0 + 0.020, 0.76], [D.z0 + 0.010, 0.46], [D.z0 - 0.060, D.y], [D.z1 + 0.100, D.y + 0.010], [D.z1 + 0.030, 0.44], [D.z1 + 0.004, 0.76], [D.z1 + 0.030, 0.930]], 0.006]); S.push(['s', [[1.745, 0.410], [1.850, 0.440], [1.930, 0.480]], 0.005]);
  { const a = net.loc('s', -0.36, 0.735)[0], b = net.loc('s', -0.53, 0.745)[0]; panel(c.DL, net, span(a, b, 5), (s) => net.ty(s, 0.726), (s) => net.ty(s, 0.752), 1, K.gloss, { off: 0.002 }); } void L;
}

function rear(c) {
  const { net, L, hi, mid, f, kit, GL } = c, lamp = opening(net, 'r', [[0.858, 0.690], [0.700, 0.672], [0.430, 0.676]], [[0.858, 0.752], [0.700, 0.760], [0.430, 0.742]], 0.05);
  const mesh = opening(net, 'r', [[0.858, 0.335], [0.740, 0.300], [0, 0.300]], [[0.858, 0.560], [0.780, 0.590], [0, 0.590]], 0.05); f.badgeR = null; f.nameR = [0, 0.805, f.rearZ(0, 0.805) - 0.004]; f.nameLean = 0.04; f.plateR = [0, 0.480, f.rearZ(0, 0.480) - 0.006];
  if (!mid) { patches(c, [[mesh, K.trim, 5, 0.012], [lamp, K.brake, 3]]); return; }
  recess(c, L, mesh, [[0, 0], [0.005, 0.005, K.paint], [0.014, 0.014, K.gloss], [0.022, 0.085, K.trim]], K.trim, hi ? 32 : 15); for (const y of hi ? [0.335, 0.370, 0.405, 0.440, 0.475, 0.510, 0.545] : [0.38, 0.46, 0.54]) stripe(c, 'r', [[0.790, y], [0, y]], hi ? 0.006 : 0.010, K.gloss, 0.060); if (hi) for (const x of [0.14, 0.28, 0.42, 0.56, 0.70]) stripe(c, 'r', [[x, 0.312], [x, 0.578]], 0.006, K.gloss, 0.062);
  recess(c, L, lamp, [[0, 0], [0.003, 0.003, K.paint], [0.007, 0.010, K.gloss], [0.010, 0.026, K.gloss]], K.gloss, hi ? 18 : 9); const IN = (v) => (s) => lerp(lamp.lo(s), lamp.hi(s), v), at = (v) => lerp(lamp.a, lamp.b, v);
  panel(L, net, span(at(0.03), at(0.97), hi ? 12 : 6), IN(0.62), IN(0.88), 1, K.brake, { off: -0.010 }); panel(L, net, span(at(0.03), at(0.60), hi ? 8 : 4), IN(0.14), IN(0.40), 1, K.brake, { off: -0.010 }); panel(L, net, span(at(0.64), at(0.80), 2), IN(0.14), IN(0.40), 1, K.signal, { off: -0.010 }); panel(L, net, span(at(0.84), at(0.95), 2), IN(0.14), IN(0.40), 1, K.reverse, { off: -0.010 }); panel(GL, net, span(lamp.a, lamp.b, hi ? 14 : 7, false, lamp.knots), lamp.lo, lamp.hi, 1, K.glass, { off: 0.0005 });
  f.plateR = [0, 0.480, f.rearZ(0, 0.480) + 0.034]; if (!kit.rearBumper) fins(c, [0.120, 0.300, 0.480, 0.660], 0.135, 0.150, 0.34, 0.080, K.carbon);
  if (!kit.rearBumper) L.grid(4, hi ? 6 : 2, (i, j) => { const t = j / (hi ? 6 : 2), x = 0.74 * (i / 4); return [x, lerp(0.110, 0.275, t ** 1.35), lerp(-1.790, f.rearZ(x, 0.29) + 0.015, t)]; }, K.trim, { ref: [0, 1, -2] }); // rampa do difusor
}
