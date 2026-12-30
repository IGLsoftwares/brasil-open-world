/**
 * Mercedes-AMG One — ficha de desenho em tamanho real: 4,756 m × 2,010 m × 1,261 m, entre-eixos de 2,720 m. Desenhado do
 * zero em curvas de medida: bico baixo com boca larga, faróis finos, saídas de ar no capô e sobre as rodas, cintura
 * estreita, tomada de ar no teto, barbatana do teto à cauda, três losangos de luz de cada lado e escape redondo no centro.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, panel, sheet, span, sweep } from './Surface.js';
import { smooth, recess, patches, stripe, splitter, pill } from './Detail.js';
import { body, cabin } from './Form.js';
import { blade, tip } from './HeroKit.js';
import { outlet, gills, sideVent, fins, ribbon, scoop } from './Aero.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };

const F = {
  side: {
    z: [1.74, 1.56, 1.36, 1.15, 0.95, 0.56, 0.12, -0.34, -0.68, -0.93, -1.16, -1.36, -1.57, -1.82],
    w: [[1.74, 0.955], [1.36, 0.985], [0.98, 0.966], [0.50, 0.918], [-0.10, 0.908], [-0.55, 0.946], [-0.95, 0.986], [-1.36, 1.005], [-1.82, 0.968]],
    yw: [[1.74, 0.592], [1.36, 0.698], [0.95, 0.704], [0.40, 0.722], [-0.20, 0.775], [-0.70, 0.825], [-1.36, 0.835], [-1.82, 0.800]],
    xt: [[1.74, 0.600], [1.36, 0.632], [0.95, 0.680], [0.56, 0.715], [0.12, 0.730], [-0.34, 0.706], [-0.68, 0.655], [-0.93, 0.608], [-1.36, 0.535], [-1.82, 0.485]],
    yt: [[1.74, 0.672], [1.36, 0.772], [0.95, 0.812], [0.56, 0.830], [0.12, 0.845], [-0.34, 0.865], [-0.68, 0.885], [-0.93, 0.895], [-1.36, 0.888], [-1.82, 0.848]],
    sill: [[1.74, 0.112], [0.90, 0.095], [-0.90, 0.095], [-1.82, 0.172]], tuck: 0.030, waist: [[1.30, 0.004], [0.85, 0.026], [0.30, 0.046], [-0.30, 0.038], [-0.85, 0.008], [-1.30, 0.004]],
    hump: [[1.74, 0.030], [1.36, 0.062], [1.00, 0.030], [0.50, 0.004], [-0.60, 0.004], [-1.00, 0.026], [-1.36, 0.046], [-1.82, 0.026]],
  },
  nose: { prof: [[0.112, 2.180], [0.128, 2.300], [0.205, 2.334], [0.300, 2.340], [0.395, 2.330], [0.475, 2.300], [0.535, 2.230], [0.580, 2.120], [0.615, 1.990]], xs: [0, 0.30, 0.60, 0.820, 0.915], bow: [0, 0.022, 0.105, 0.250, 0.405] },
  tail: { prof: [[0.292, -2.120], [0.312, -2.210], [0.410, -2.265], [0.530, -2.300], [0.640, -2.325], [0.735, -2.336], [0.795, -2.322], [0.832, -2.280], [0.852, -2.140]], xs: [0, 0.30, 0.60, 0.825, 0.918], bow: [0, 0.018, 0.080, 0.195, 0.340] },
};
const CABIN = cabin(F, [
  [0, 0.792, 1.060, 0, 1.180, 0.270], [0.360, 0.790, 1.030, 0.305, 1.176, 0.252], [0.605, 0.790, 0.925, 0.460, 1.163, 0.195], [0.682, 0.798, 0.790, 0.526, 1.145, 0.110],
  [0.560, 0.552, 1.138, 0.010], [0.140, 0.560, 1.143, -0.150], [-0.280, 0.543, 1.135, -0.360], [-0.620, 0.494, 1.115, -0.540], [-0.950, 0.424, 1.084, -0.700],
  [0.480, 0.904, -1.200, 0.345, 1.066, -0.800], [0.310, 0.910, -1.340, 0.225, 1.078, -0.845], [0, 0.914, -1.390, 0, 1.090, -0.860],
]);

export const amgone = {
  midEngine: true, glassBay: false,
  crease: { t: { 1: 0.5, 5: 0.35, 7: 0.35 }, s: { 3: 0.20, 20: 0.35 } },
  arch: 0.382, archLip: 0.7, dashIn: true, cowlZ: 0.930, deckZ: -1.24, bayZ: -0.84, beltY: 0.836, sillY: 0.095, xF: 0.83, xR: 0.835, lowR: 0.28, tipR: 0.050, deckW: 0.52,
  side: { z0: 1.69, z1: -1.77 }, door: { z0: 0.800, z1: -0.525, y: 0.215 }, roofPeak: [0.42, 1.206],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.5, C0: 7.55, C1: 9.32, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'amgone', rim: 0.745, spokes: 5, fork: 0.36, arm: 0.56, dish: 0.024, disc: 0.86, lugs: 0, inset: 0.026, rear: [1.18, 1.030], face0: [0.05, 0.052, 0.056, 0.34, 0.8], edge0: [0.36, 0.37, 0.39, 0.26, 1] },
  shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.03, 0.03, 0.035],
  lip: { y: 0.128, x: 0.76, stock: null }, sill: [0.045, 0.050, K.carbon, 0.4],
  exhaust: [[0, 0.500, -2.290]], single: true, ownTips: true, exhaustKit: [[0.300, 0.300, -2.270]],
  mirror: { x: 1.000, y: 0.930, z: 0.540, w: 0.205, h: 0.095, d: 0.125, fx: 0.735, fy: 0.825, fz: 0.590, kind: K.gloss, k: 0.45 },
  hood: { s: 2.0, zc: 0.79, gap: 0.045, crown: 0.010, relief: (x, z, u) => 0.014 * sm(0, 0.10, 1 - u) * sm(1.95, 1.55, z) * (1 - sm(0.08, 0.20, x)) },
  deck: { z: -1.24, s: 9.02, sr: 20.0, crown: 0.0, relief: () => 0 },
  net: (kit) => body(F, 1.36, kit), cabin: () => CABIN,
  window: () => ({ lo: () => 0.1, hi: (s) => { const u = clamp((s - 6.45) / 1.10, 0, 1); return lerp(0.24, 2.80, (1 - u ** 2.0) ** 0.72); }, knots: [6.6, 6.8, 7.0, 7.15, 7.3, 7.4, 7.47, 7.52], frame: 0.12 }),
  details(c) { front(c); side(c); rear(c); cover(c); },
  /** Asa de dois estágios, sobre dois braços baixos, cortada no meio pela barbatana. */
  wing(c) {
    const { B, hi, mid } = c, w = 0.800, y = (x) => 0.985 - 0.040 * Math.abs(x / w) ** 3, z = (x) => -2.190 + 0.080 * (x / w) ** 2; blade(B, w, 0.270, 0.024, 0.11, y, z, K.gloss, hi ? 24 : 8, hi ? 12 : 6);
    if (mid) { blade(B, w * 0.94, 0.090, 0.012, 0.42, (x) => y(x) + 0.044, (x) => z(x) - 0.155, K.paint, hi ? 20 : 8, hi ? 8 : 5); ribbon(B, 0.340, [[0.820, -2.060, 0.060], [0.900, -2.110, 0.050], [0.980, -2.160, 0.056]], 0.020, K.gloss); }
  },
  extras(c) {
    const { B, hi, mid, kit } = c; if (!kit.frontBumper) splitter(c, 0.098, 0.016, 0.046, 1.76, K.carbon); if (!mid) return;
    // barbatana do teto até a cauda
    ribbon(B, 0, [[1.092, -0.700, 0.010], [1.075, -0.960, 0.070], [1.030, -1.300, 0.115], [0.985, -1.680, 0.128], [0.955, -2.000, 0.120], [0.945, -2.200, 0.085]], 0.012, K.gloss, false);
    scoop(c, c.roof, -0.080, -0.560, 0.135, 0.062, { k: K.gloss });
    // escape: um tubo grande no centro e dois pequenos embaixo
    if (!kit.exhaustTip && !kit.ev) { const z = c.f.rearZ(0, 0.5) - 0.010; tip(B, 0, 0.512, z, 0.066, hi); for (const s of [1, -1]) tip(B, s * 0.060, 0.424, z + 0.004, 0.026, hi); }
  },
};

function front(c) {
  const { net, L, hi, mid, f, kit, GL } = c, y0 = kit.frontBumper === 3 ? 0.146 : 0.156, IN = (h, v) => (s) => lerp(h.lo(s), h.hi(s), v);
  // boca larga em trapézio, duto alto em cada canto e farol fino
  const mouth = opening(net, 'f', [[0, y0], [0.560, y0], [0.612, y0 + 0.020]], smooth([[0, 0.336], [0.420, 0.334], [0.540, 0.300], [0.612, 0.210]], 1), 0.045), duct = opening(net, 'f', [[0.660, y0 + 0.006], [0.780, y0 + 0.014], [0.838, y0 + 0.050]], [[0.660, 0.300], [0.760, 0.372], [0.838, 0.384]], 0.05), lamp = opening(net, 'f', [[0.520, 0.440], [0.680, 0.444], [0.852, 0.480]], [[0.520, 0.470], [0.680, 0.500], [0.852, 0.546]], 0.05);
  { const t = net.ty(0, 0.500), p = net.p(0, t), n = net.n(0, t); f.badgeF = [0, p[1] + n[1] * 0.006, p[2] + n[2] * 0.006]; f.badgeTilt = Math.asin(n[1]); f.badgeScale = 0.7; } f.plateF = [0, 0.206, f.frontZ(0, 0.206) + 0.012]; c.hoodFrom = net.S(2.0);
  if (!mid) { patches(c, [[mouth, K.trim, 4], [duct, K.trim, 1], [lamp, K.head, 3]]); f.badgeF = null; return; }
  recess(c, L, mouth, [[0, 0], [0.004, 0.005, K.paint], [0.013, 0.010, K.gloss], [0.020, 0.090, K.trim]], K.trim, hi ? 28 : 13); for (const y of hi ? [0.182, 0.206, 0.230, 0.300, 0.320] : [0.20, 0.30]) stripe(c, 'f', [[0, y], [y > 0.29 ? 0.520 : 0.590, y]], hi ? 0.005 : 0.010, K.gloss, 0.055);
  stripe(c, 'f', [[0, 0.268], [0.300, 0.268], [0.585, 0.262]], 0.018, K.disc, 0.012); // lâmina que atravessa a boca
  recess(c, L, duct, [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.014, K.gloss], [0.018, 0.080, K.trim]], K.trim, hi ? 14 : 7); for (const v of hi ? [0.30, 0.58, 0.84] : [0.5]) panel(L, net, span(lerp(duct.a, duct.b, 0.05), lerp(duct.a, duct.b, 0.95), hi ? 6 : 3), IN(duct, v), IN(duct, v + 0.030), 1, K.gloss, { off: -0.040 });
  recess(c, L, lamp, [[0, 0], [0.003, 0.003, K.paint], [0.006, 0.010, K.gloss], [0.008, 0.028, K.gloss]], K.gloss, hi ? 22 : 11); const at = (v) => lerp(lamp.a, lamp.b, v);
  for (const [a, b] of [[0.30, 0.48], [0.53, 0.71], [0.76, 0.93]]) { panel(L, net, span(at(a), at(b), hi ? 4 : 2), IN(lamp, 0.16), IN(lamp, 0.62), 1, K.head, { off: -0.010 }); if (hi) panel(L, net, span(at(a + 0.05), at(b - 0.05), 2), IN(lamp, 0.28), IN(lamp, 0.50), 1, K.chrome, { off: -0.006 }); }
  panel(L, net, span(at(0.03), at(0.97), hi ? 12 : 6), IN(lamp, 0.76), IN(lamp, 0.92), 1, K.head, { off: -0.006 }); panel(L, net, span(at(0.04), at(0.27), hi ? 4 : 2), IN(lamp, 0.20), IN(lamp, 0.52), 1, K.signal, { off: -0.010 }); panel(GL, net, span(lamp.a, lamp.b, hi ? 16 : 8, false, lamp.knots), lamp.lo, lamp.hi, hi ? 2 : 1, K.glass, { off: -0.0005 });
  // duas saídas grandes no capô e guelras sobre a roda
  outlet(c, c.hood, 1.700, 1.180, (z) => lerp(0.110, 0.200, clamp((1.70 - z) / 0.52, 0, 1)), (z) => lerp(0.330, 0.440, clamp((1.70 - z) / 0.52, 0, 1)), { n: 4, lip: 0.010 }); gills(c, 0.750, 0.875, 1.370, 1.080, 5, { slat: K.gloss });
}

function side(c) {
  const { net, hi, mid } = c, d = c.D.door, S = c.seams;
  sideVent(c, [[-0.560, 0.330], [-0.720, 0.390], [-0.845, 0.520]], [[-0.560, 0.640], [-0.720, 0.735], [-0.845, 0.752]], { depth: 0.11, rim: K.gloss }); sideVent(c, [[0.905, 0.200], [0.850, 0.200]], [[0.905, 0.520], [0.850, 0.560]], { depth: 0.05 });
  if (!mid) return; stripe(c, 's', smooth([[0.830, 0.300], [0.300, 0.245], [-0.250, 0.250], [-0.560, 0.310]], 1), 0.016, K.gloss, -0.010); if (!hi) return; gills(c, 0.800, 0.910, -1.180, -1.440, 4, { depth: 0.020, slat: K.gloss });
  S.push(['s', [[d.z0, 0.780], [d.z0 + 0.010, 0.60], [d.z0 - 0.02, 0.34], [d.z0 - 0.09, d.y], [d.z1 + 0.120, d.y + 0.010], [d.z1 + 0.015, 0.34], [d.z1, 0.58], [d.z1 + 0.015, 0.860]], 0.006]); S.push(['s', [[1.760, 0.380], [1.860, 0.410], [1.950, 0.440]], 0.005], ['s', [[-1.760, 0.500], [-1.900, 0.530], [-2.000, 0.550]], 0.005]);
  { const a = net.loc('s', -0.27, 0.690)[0], b = net.loc('s', -0.44, 0.700)[0]; panel(c.DL, net, span(a, b, 5), (s) => net.ty(s, 0.682), (s) => net.ty(s, 0.704), 1, K.gloss, { off: 0.002 }); }
}

function rear(c) {
  const { net, L, hi, mid, f, kit, GL } = c, band = opening(net, 'r', [[0.846, 0.640], [0.700, 0.632], [0, 0.632]], [[0.846, 0.722], [0.700, 0.732], [0, 0.738]], 0.05), mesh = opening(net, 'r', [[0.846, 0.345], [0.720, 0.330], [0, 0.330]], [[0.846, 0.560], [0.760, 0.596], [0, 0.596]], 0.05);
  f.badgeR = null; f.nameR = [-0.300, 0.775, f.rearZ(0.300, 0.775) - 0.004]; f.nameLean = 0.03; f.plateR = [0, 0.684, f.rearZ(0, 0.684) - 0.004]; f.plateScale = 0.86;
  if (!mid) { patches(c, [[mesh, K.trim, 5, 0.012], [band, K.gloss, 5, 0.012]]); stripe(c, 'r', [[0.820, 0.682], [0.440, 0.684]], 0.050, K.brake, -0.022); return; }
  recess(c, L, mesh, [[0, 0], [0.005, 0.005, K.paint], [0.014, 0.014, K.gloss], [0.022, 0.075, K.trim]], K.trim, hi ? 32 : 15); for (const y of hi ? [0.360, 0.392, 0.424, 0.456, 0.488, 0.520, 0.552] : [0.40, 0.50]) stripe(c, 'r', [[0.780, y], [0.090, y]], hi ? 0.006 : 0.010, K.gloss, 0.052); if (hi) for (const x of [0.14, 0.28, 0.42, 0.56, 0.70]) stripe(c, 'r', [[x, 0.342], [x, 0.584]], 0.006, K.gloss, 0.054);
  recess(c, L, band, [[0, 0], [0.003, 0.003, K.paint], [0.008, 0.012, K.gloss], [0.012, 0.030, K.gloss]], K.gloss, hi ? 28 : 13);
  // três losangos de luz de cada lado
  for (const x of [0.770, 0.630, 0.490]) { const s = net.loc('r', x, 0.684)[0], h = Math.abs(net.loc('r', x - 0.052, 0.684)[0] - s), S = span(s - h, s + h, hi ? 6 : 2), sl = 0.012, y = (q, k) => net.ty(q, 0.684 + sl * ((q - s) / h) * -1 + k * 0.032); panel(L, net, S, (q) => y(q, -1), (q) => y(q, 1), 1, K.brake, { off: -0.018 }); if (hi) panel(L, net, span(s - h * 0.62, s + h * 0.62, 3), (q) => y(q, -0.5), (q) => y(q, 0.5), 1, K.gloss, { off: -0.014 }); }
  stripe(c, 'r', [[0.400, 0.660], [0.310, 0.660]], 0.018, K.signal, 0.014); stripe(c, 'r', [[0.400, 0.706], [0.310, 0.706]], 0.018, K.reverse, 0.014); panel(GL, net, span(band.a, net.loc('r', 0.300, 0.684)[0], hi ? 12 : 6, false), band.lo, band.hi, 1, K.glass, { off: 0.0005 });
  f.plateR[2] = f.rearZ(0, 0.684) + 0.020; if (kit.rearBumper) return; fins(c, [0.110, 0.270, 0.430, 0.590, 0.730], 0.130, 0.175, 0.36, 0.090, K.carbon);
  L.grid(4, hi ? 6 : 2, (i, j) => { const t = j / (hi ? 6 : 2), x = 0.78 * (i / 4); return [x, lerp(0.110, 0.300, t ** 1.35), lerp(-1.800, f.rearZ(x, 0.31) + 0.015, t)]; }, K.trim, { ref: [0, 1, -2] });
}

/** Tampa do motor: painel escuro com lâminas dos dois lados da barbatana. */
function cover(c) {
  const { L, cab, hi, mid } = c, C = c.D.cabS, gI = cab.I, gJ = cab.J; panel(L, cab, span(C.C1 + 0.05, gI, hi ? 10 : 4), 0.04, gJ - 0.04, hi ? 4 : 1, K.gloss, { off: 0.004 }); if (!mid) return; const n = hi ? 8 : 4, m = hi ? 5 : 2;
  for (let k = 0; k < m; k++) { const t = lerp(0.35, gJ - 0.35, (k + 0.5) / m), h = ((gJ - 0.7) / m) * 0.34; panel(L, cab, span(C.C1 + 0.18, gI - 0.16, n), t - h, t + h, 1, K.trim, { off: (u, v) => 0.007 + 0.014 * (1 - v) }); }
  const G = c.HL || L, d = c.deck; sheet(G, d, hi ? 6 : 3, 2, K.gloss, { sub: [0, 0.60, 0.03, 0.42], off: 0.003 }); for (let k = 0; k < m; k++) { const v0 = 0.06 + k * (0.34 / m); sheet(G, d, hi ? 5 : 3, 1, K.trim, { sub: [0.08, 0.54, v0, v0 + 0.19 / m], off: 0.009 }); } void sweep; void pill;
}
