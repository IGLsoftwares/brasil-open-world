/**
 * Bisão Arrancada — carro de arrancada do jogo, sem modelo real por trás: um cupê de portas no estilo da categoria Pro Mod.
 * 5,08 m × 2,00 m × 1,25 m, entre-eixos de 2,92 m (115 polegadas, o máximo da categoria). Teto rebaixado, compressor saindo
 * do capô, oito descargas nos para-lamas, roda dianteira fina, slick traseiro de quase 90 cm de altura, chapa de apoio na
 * traseira, barras antiempino e paraquedas que abre de verdade ao frear acima de 160 km/h.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, panel, sheet, span } from './Surface.js';
import { smooth, pill, recess, stripe, lens, patches, handle, region, splitter } from './Detail.js';
import { body, cabin } from './Form.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
const ALU = [0.56, 0.57, 0.60, 0.30, 0.85], IRON = [0.10, 0.10, 0.11, 0.50, 0.6], HOT = [0.42, 0.30, 0.24, 0.34, 0.9], RUB = [0.02, 0.02, 0.022, 0.7, 0], RED = [0.55, 0.02, 0.03, 0.36, 0.2], CLOTH = [0.60, 0.50, 0.06, 0.9, 0];

const F = {
  side: {
    z: [1.88, 1.68, 1.46, 1.25, 1.03, 0.66, 0.20, -0.22, -0.54, -0.80, -1.06, -1.46, -1.78, -2.06],
    w: [[1.88, 0.925], [1.46, 0.955], [0.90, 0.945], [0.20, 0.945], [-0.50, 0.955], [-1.00, 0.985], [-1.46, 1.000], [-2.06, 0.985]],
    yw: [[1.88, 0.640], [1.46, 0.735], [0.90, 0.772], [0, 0.805], [-0.60, 0.850], [-1.00, 0.915], [-1.46, 0.965], [-2.06, 0.960]],
    xt: [[1.88, 0.760], [1.46, 0.770], [1.03, 0.782], [0.66, 0.795], [0.20, 0.800], [-0.22, 0.796], [-0.54, 0.786], [-0.80, 0.772], [-1.06, 0.755], [-1.46, 0.735], [-2.06, 0.740]],
    yt: [[1.88, 0.735], [1.46, 0.815], [1.03, 0.870], [0.66, 0.900], [0.20, 0.918], [-0.22, 0.930], [-0.54, 0.950], [-0.80, 0.985], [-1.06, 1.018], [-1.46, 1.052], [-2.06, 1.050]],
    sill: [[1.88, 0.135], [1.00, 0.100], [-0.95, 0.105], [-2.06, 0.270]], tuck: 0.020, waist: [[1.46, 0.004], [0.30, 0.014], [-0.50, 0.012], [-1.46, 0.003]], hump: [[1.88, 0.010], [1.46, 0.022], [1.00, 0.008], [0, 0.002], [-1.46, 0.006]], cap: [[0.24, 0.62], [0.60, 0.90]],
  },
  nose: { prof: [[0.115, 2.290], [0.135, 2.410], [0.240, 2.458], [0.350, 2.470], [0.460, 2.462], [0.545, 2.436], [0.606, 2.380], [0.645, 2.290], [0.680, 2.160]], xs: [0, 0.30, 0.60, 0.800, 0.890], bow: [0, 0.020, 0.075, 0.175, 0.320], gz: [0, 0, 0.03, 0.20, 0.60] },
  tail: { prof: [[0.310, -2.440], [0.330, -2.520], [0.460, -2.555], [0.610, -2.580], [0.750, -2.600], [0.860, -2.610], [0.945, -2.608], [1.010, -2.590], [1.045, -2.480]], xs: [0, 0.32, 0.63, 0.830, 0.930], bow: [0, 0.008, 0.032, 0.080, 0.200], gy: [0, 0.01, 0.03, 0.15, 0.60], gz: [0, 0, 0, 0.12, 0.55] },
};
const CABIN = cabin(F, [
  [0, 0.905, 0.985, 0, 1.222, 0.240], [0.400, 0.903, 0.950, 0.290, 1.219, 0.228], [0.665, 0.900, 0.845, 0.465, 1.208, 0.190], [0.755, 0.905, 0.705, 0.535, 1.192, 0.120],
  [0.360, 0.570, 1.190, 0.000], [0.000, 0.582, 1.196, -0.190], [-0.360, 0.574, 1.193, -0.420], [-0.700, 0.548, 1.182, -0.640], [-1.020, 0.510, 1.168, -0.800],
  [0.665, 1.046, -1.420, 0.465, 1.180, -0.880], [0.440, 1.058, -1.560, 0.300, 1.200, -0.900], [0, 1.062, -1.600, 0, 1.212, -0.910],
], [0.010, 0.024]);

export const dragster = {
  crease: { t: { 5: 0.35, 7: 0.40 }, s: { 3: 0.20, 20: 0.35 } },
  arch: 0.372, rearArch: [0.488, 0.440], archLip: 0.6, flare: 0.075, cowlZ: 0.895, deckZ: -1.36, beltY: 0.920, sillY: 0.105, xF: 0.82, xR: 0.85, lowR: 0.30, tipR: 0.045, deckW: 0.72,
  side: { z0: 1.82, z1: -2.02 }, door: { z0: 0.700, z1: -0.530, y: 0.235 }, roofPeak: [0.42, 1.246],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.46, C0: 7.34, C1: 9.24, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'dragster', rim: 0.600, spokes: 5, fork: 0.080, arm: 1.7, dish: 0.052, disc: 0.70, rear: [2.42, 1.310, 0.112], inset: 0.020, face0: [0.40, 0.405, 0.42, 0.24, 1], edge0: [0.5, 0.505, 0.52, 0.2, 1] },
  shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.42, 0.02, 0.03], cage: 2,
  lip: { y: 0.128, x: 0.72 }, sill: [0.012, 0.050, K.gloss, 0.4], inW: 0.02,
  /** Descargas nos para-lamas; as ponteiras da oficina saem por trás, como nos outros carros. */
  exhaust: [[1.020, 0.420, 0.880]], ownTips: true, exhaustKit: [[0.560, 0.330, -2.560]],
  mirror: { x: 0.930, y: 0.985, z: 0.400, w: 0.130, h: 0.085, d: 0.110, fx: 0.800, fy: 0.905, fz: 0.440, kind: K.paint, k: 0.6 },
  hood: { s: 2.0, fit: true, bay: 0.16, zc: 0.670, gap: 0.060, crown: 0.012, relief: (x, z, u) => 0.012 * sm(0, 0.12, 1 - u) * sm(2.20, 1.80, z) * (1 - sm(0.40, 0.56, x)) },
  deck: { z: -1.50, s: 9.12, sr: 20.0, crown: 0.004, relief: () => 0 },
  net: (kit) => body(F, 1.46, kit), cabin: () => CABIN,
  window: () => ({ lo: () => 0.1, hi: (s) => { const u = clamp((s - 6.55) / 0.79, 0, 1); return lerp(0.22, 2.80, (1 - u ** 2.0) ** 0.8); }, knots: [6.60, 6.75, 6.9, 7.0, 7.1, 7.2, 7.28], frame: 0.12 }),
  details(c) { front(c); side(c); rear(c); if (!c.kit.ev && c.kit.hood !== 1 && c.kit.hood !== 4) blower(c); },
  /** Chapa de apoio: sobe reta da tampa para trás, com um fecho em cada ponta. */
  wing(c) {
    const { B, hi, mid } = c, W = 0.780, n = hi ? 10 : 4, A = c.deck(0, 1), z0 = A[2] + 0.02, y0 = A[1], z1 = z0 - 0.330, y1 = y0 + 0.165, yz = (t) => [lerp(y0, y1, t) + 0.02 * Math.sin(t * Math.PI), lerp(z0, z1, t)];
    B.grid(n, 4, (i, j) => { const x = lerp(-W, W, i / n), [y, z] = yz([0, 1, 1, 0.5, 0][j]); return [x, y - [0.012, 0, 0.012, 0.012, 0.05][j], z + (j === 0 ? 0.05 : 0)]; }, K.paint, { ref: [0, y0 - 0.2, (z0 + z1) / 2] });
    B.grid(2, 2, (i, j) => { const [y, z] = yz(i / 2); return [W + 0.004, lerp(y + 0.05 * (i / 2) + 0.012, y0 - 0.17 + 0.12 * (i / 2), j / 2), z]; }, K.gloss, { mirror: true, ref: [0, y0, z0 - 0.15] }); B.grid(2, 2, (i, j) => { const [y, z] = yz(i / 2); return [W - 0.004, lerp(y + 0.05 * (i / 2) + 0.012, y0 - 0.17 + 0.12 * (i / 2), j / 2), z]; }, K.gloss, { mirror: true, ref: [2, y0, z0 - 0.15] });
    if (mid) for (const x of [0.22, 0.56]) B.tube([[x, y0 - 0.26, z0 - 0.02], [x, y1 - 0.02, z1 + 0.03]], 0.009, hi ? 8 : 5, K.disc, { mirror: true, col: ALU });
  },
  extras(c) {
    const { B, hi, mid, kit, f } = c; if (!kit.frontBumper) splitter(c, 0.106, 0.018, 0.030, 1.86, K.gloss); if (!mid) return; const sg = hi ? 10 : 6;
    // barras antiempino: duas de cada lado, travessa e rodinhas quase no chão
    const x = 0.235, zr = f.zR; B.tube([[x, 0.235, zr + 0.35], [x, 0.150, zr - 0.05], [x, 0.108, zr - 0.40]], 0.015, sg, K.disc, { mirror: true, col: ALU }); B.tube([[x, 0.420, zr + 0.10], [x, 0.140, zr - 0.38]], 0.013, sg, K.disc, { mirror: true, col: ALU }); B.tube([[-x, 0.150, zr - 0.05], [x, 0.150, zr - 0.05]], 0.012, sg, K.disc, { col: ALU }); B.tube([[-x - 0.05, 0.082, zr - 0.42], [x + 0.05, 0.082, zr - 0.42]], 0.010, sg, K.disc, { col: ALU });
    B.lathe(x + 0.035, 0.082, zr - 0.42, [[-0.020, 0.012], [-0.020, 0.052], [-0.012, 0.058], [0.012, 0.058], [0.020, 0.052], [0.020, 0.012]], hi ? 18 : 9, K.trim, { axis: 'x', mirror: true, col: RUB });
    // duas bolsas do paraquedas, com o cordão de cada uma
    for (const s of [1, -1]) { B.lathe(s * 0.125, 0.800, zr - 0.02, [[0.06, 0.02], [0.06, 0.078], [-0.17, 0.084], [-0.20, 0.070], [-0.205, 0.002]], hi ? 20 : 10, K.trim, { axis: 'z', col: CLOTH }); if (hi) { B.lathe(s * 0.125, 0.800, zr - 0.13, [[-0.008, 0.083], [-0.008, 0.088], [0.008, 0.088], [0.008, 0.083]], 20, K.trim, { axis: 'z', col: RUB }); B.tube([[s * 0.125, 0.740, zr - 0.20], [s * 0.22, 0.700, zr - 0.10], [s * 0.300, 0.560, zr - 0.02]], 0.007, 6, K.trim, { col: RED }); } }
    // quatro descargas de cada lado, viradas para cima e para trás
    if (!kit.ev && !kit.exhaustTip) for (let k = 0; k < 4; k++) { const z = 0.945 - k * 0.082, xs = f.xSide(z, 0.36); B.tube([[xs - 0.10, 0.300, z + 0.03], [xs + 0.002, 0.310, z + 0.012], [xs + 0.045, 0.350, z - 0.012], [xs + 0.066, 0.430, z - 0.050]], 0.030, hi ? 14 : 7, K.disc, { mirror: true, col: HOT }); B.lathe(xs + 0.0665, 0.4305, z - 0.0505, [[0, 0.029], [0.001, 0.024], [-0.012, 0.002]], hi ? 14 : 7, K.trim, { axis: 'y', mirror: true, col: RUB }); }
  },
};

function front(c) {
  const { net, L, hi, mid, f, kit, GL } = c, y0 = kit.frontBumper === 3 ? 0.176 : 0.190;
  const band = opening(net, 'f', [[0, 0.452], [0.560, 0.456], [0.800, 0.478]], smooth([[0, 0.532], [0.560, 0.536], [0.800, 0.556]], 1), 0.045), low = opening(net, 'f', [[0, y0], [0.420, y0], [0.560, y0 + 0.030]], [[0, 0.332], [0.430, 0.332], [0.560, 0.300]], 0.05), X = [0.725, 0.600];
  { const t = net.ty(0, 0.592), p = net.p(0, t), n = net.n(0, t); f.badgeF = [0, p[1] + n[1] * 0.006, p[2] + n[2] * 0.006]; f.badgeTilt = Math.asin(n[1]); f.badgeScale = 0.8; } f.plateF = [0, 0.392, f.frontZ(0, 0.392) + 0.010]; c.hoodFrom = net.S(2.0);
  if (!mid) { patches(c, [[band, K.gloss, 4], [low, K.trim, 3]]); for (const x of X) { const s = net.loc('f', x, 0.504)[0]; panel(L, net, span(s - 0.11, s + 0.11, 1), (q) => net.ty(q, 0.478), (q) => net.ty(q, 0.532), 1, K.head, { off: 0.024 }); } f.badgeF = null; return; }
  recess(c, L, band, [[0, 0], [0.005, 0.004, K.paint], [0.010, 0.040, K.gloss]], K.trim, hi ? 26 : 14); const seg = hi ? 24 : 12;
  for (const x of X) lens(L, net, net.loc('f', x, 0.504 + (x - 0.6) * 0.10), 0.036, [[0, 0.040], [0.026, 0.040], [0.031, 0.037], [0.028, 0.032], [0.016, 0.024], [0.024, 0.014], [0.026, 0.001]], [K.gloss, K.chrome, K.head, K.chrome, K.head, K.head], seg, [0.12, 0]);
  for (let k = 0; k < (hi ? 3 : 1); k++) stripe(c, 'f', [[0, hi ? 0.472 + k * 0.021 : 0.493], [0.530, hi ? 0.475 + k * 0.021 : 0.496]], hi ? 0.006 : 0.012, K.gloss, 0.024); stripe(c, 'f', [[0.560, 0.462], [0.780, 0.484]], 0.008, K.signal, 0.010);
  panel(GL, net, span(band.a, band.b, hi ? 18 : 9, false, band.knots), band.lo, band.hi, hi ? 2 : 1, K.glass, { off: 0.0005 });
  recess(c, L, low, [[0, 0], [0.005, 0.004, K.paint], [0.014, 0.070, K.gloss]], K.trim, hi ? 20 : 10); for (let k = 0; k < (hi ? 4 : 2); k++) stripe(c, 'f', [[0, y0 + 0.028 + k * (hi ? 0.030 : 0.06)], [0.440, y0 + 0.028 + k * (hi ? 0.030 : 0.06)]], hi ? 0.007 : 0.012, K.gloss, 0.052);
  if (hi) for (const [x, z] of [[0.60, 2.02], [0.64, 1.10]]) { const p = c.hood(clamp(x / c.hood(1, 0.5)[0], 0, 1), clamp((c.hood(0, 0)[2] - z) / (c.hood(0, 0)[2] - c.hood(0, 1)[2]), 0, 1)); (c.HL || L).lathe(p[0], p[1] - 0.002, p[2], [[0, 0.018], [0.005, 0.018], [0.006, 0.007], [0.014, 0.006], [0.015, 0.001]], 14, K.chrome, { axis: 'y' }); } // pinos do capô
}

function side(c) {
  const { net, hi, mid, L } = c, D = c.D.door; if (!mid) return;
  // recorte de onde saem as descargas e respiro atrás da roda
  const cut = pill(net, 's', 1.005, 0.655, 0.262, 0.350, 0.040, hi ? 4 : 2); if (!c.kit.ev && !c.kit.exhaustTip) recess(c, L, cut, [[0, 0], [0.004, 0.004, K.paint], [0.010, 0.030, K.gloss]], K.trim, hi ? 14 : 7, { nt: 1 });
  if (!hi) return; const S = c.seams;
  S.push(['s', [[D.z0 - 0.04, 0.880], [D.z0 - 0.050, 0.76], [D.z0 - 0.065, 0.50], [D.z0 - 0.085, D.y], [D.z1 + 0.060, D.y + 0.012], [D.z1 + 0.028, 0.50], [D.z1 + 0.005, 0.78], [D.z1 + 0.020, 0.925]], 0.006]); S.push(['s', [[1.830, 0.430], [1.930, 0.440], [2.060, 0.470]], 0.005], ['s', [[-1.955, 0.560], [-2.120, 0.590], [-2.200, 0.600]], 0.005]);
  handle(c, -0.300, -0.455, 0.760, 0.812);
}

function rear(c) {
  const { net, L, hi, mid, f, GL } = c, I = net.I; f.badgeR = null; f.nameR = [0, 0.905, f.rearZ(0, 0.905) - 0.004]; f.nameLean = 0.02; f.plateR = [0, 0.520, f.rearZ(0, 0.520) - 0.006];
  const val = [span(net.sx(0.86, net.T(2), true), I, hi ? 12 : mid ? 6 : 3), 0, (s) => net.ty(s, 0.405)];
  if (!mid) { panel(L, net, span(net.sx(0.80, net.T(5), true), I, 5), (s) => net.ty(s, 0.655), (s) => net.ty(s, 0.770), 1, K.gloss, { off: 0.014 }); panel(L, net, span(net.sx(0.78, net.T(5), true), net.sx(0.34, net.T(5), true), 3), (s) => net.ty(s, 0.678), (s) => net.ty(s, 0.748), 1, K.brake, { off: 0.024 }); panel(L, net, ...val, 1, K.trim, { off: 0.016 }); return; }
  const band = opening(net, 'r', [[0.820, 0.672], [0.780, 0.650], [0, 0.650]], [[0.820, 0.752], [0.780, 0.775], [0, 0.775]], 0.05); recess(c, L, band, [[0, 0], [0.005, 0.004, K.paint], [0.010, 0.034, K.gloss]], K.gloss, hi ? 22 : 12);
  // três blocos de lanterna de cada lado
  for (const [a, b, k] of [[0.790, 0.655, K.brake], [0.635, 0.500, K.brake], [0.480, 0.345, K.signal]]) { const g = pill(net, 'r', a, b, 0.668, 0.757, 0.012, hi ? 3 : 1); panel(L, net, span(g.a, g.b, hi ? 6 : 3, false, g.knots), g.lo, g.hi, 1, k, { off: -0.020 }); if (hi) { const g2 = pill(net, 'r', a - 0.030, b + 0.030, 0.693, 0.732, 0.008, 2); panel(L, net, span(g2.a, g2.b, 4, false, g2.knots), g2.lo, g2.hi, 1, k === K.signal ? K.reverse : K.gloss, { off: -0.016 }); } }
  panel(GL, net, span(band.a, band.b, hi ? 14 : 7, false, band.knots), band.lo, band.hi, hi ? 2 : 1, K.glass, { off: 0.0005 }); panel(L, net, ...val, 2, K.trim, { off: hi ? 0.006 : 0.016 });
}

/** Compressor sobre o capô: base, carcaça com nervuras, correia dentada e bandeja de admissão com três borboletas. Sobe junto com o capô. */
function blower(c) {
  const { hi, mid } = c, G = c.HL || c.L, H = c.hood, y = H(0, clamp((H(0, 0)[2] - 1.30) / (H(0, 0)[2] - H(0, 1)[2]), 0, 1))[1], at = (o, k = K.disc) => ({ col: o, k });
  /** Corpo com seção constante: P = meia seção [x, y], de z0 a z1, com tampas. */
  const ext = (P, z0, z1, o, taper = () => [1, 1, 0]) => { const n = P.length - 1, q = (p, t) => { const [sx, sy, dy] = taper(t); return [p[0] * sx, y + p[1] * sy + dy, lerp(z0, z1, t)]; }, yc = P.reduce((s, p) => s + p[1], 0) / P.length; G.grid(n, 1, (i, j) => q(P[i], j), o.k, { col: o.col, ref: [0, y + yc, (z0 + z1) / 2] }); for (const t of [0, 1]) G.grid(n, 1, (i, j) => { const p = q(P[i], t); return j ? [0, p[1], p[2]] : p; }, o.k, { col: o.col, ref: [0, y + yc, (z0 + z1) / 2] }); };
  if (mid) sheet(G, region(H, 1.640, 0.985, 0, () => 0.215), hi ? 4 : 2, hi ? 6 : 3, K.gloss, { off: 0.0035 });
  ext([[0, 0.052], [0.165, 0.052], [0.180, 0.040], [0.180, -0.03]], 1.570, 1.050, at(ALU)); // coletor
  ext(hi ? [[0, 0.245], [0.085, 0.245], [0.130, 0.225], [0.150, 0.180], [0.150, 0.105], [0.135, 0.060], [0.120, 0.050]] : [[0, 0.245], [0.110, 0.240], [0.150, 0.180], [0.130, 0.050]], 1.545, 1.075, at(ALU));
  if (hi) for (let k = 0; k < 9; k++) ext([[0, 0.251], [0.088, 0.251], [0.136, 0.229], [0.157, 0.180], [0.157, 0.110]], 1.515 - k * 0.050, 1.503 - k * 0.050, at(ALU));
  if (mid) { G.lathe(0, y + 0.145, 1.575, [[-0.03, 0.02], [-0.03, 0.074], [0.03, 0.074], [0.03, 0.05], [0.022, 0.001]], hi ? 24 : 10, K.trim, { axis: 'z', col: IRON }); G.grid(3, 2, (i, j) => [[0.074, 0.080, 0.080, 0.074][i], y + lerp(0.145, -0.03, j / 2), [1.552, 1.552, 1.602, 1.602][i]], K.trim, { col: RUB, ref: [0, y, 1.577] }); }
  // bandeja de admissão: boca larga virada para a frente
  const P = hi ? [[0, 0.395], [0.150, 0.395], [0.195, 0.378], [0.212, 0.335], [0.205, 0.285], [0.165, 0.252], [0, 0.248]] : [[0, 0.395], [0.185, 0.388], [0.212, 0.320], [0.165, 0.252]], tp = (t) => [lerp(1, 0.66, t * t), lerp(1, 0.80, t * t), 0.045 * t * t];
  G.grid(P.length - 1, hi ? 6 : 2, (i, j) => { const t = j / (hi ? 6 : 2), [sx, sy, dy] = tp(t); return [P[i][0] * sx, y + P[i][1] * sy + dy, lerp(1.560, 1.060, t)]; }, K.paint, { ref: [0, y + 0.31, 1.3] }); G.grid(P.length - 1, 1, (i, j) => { const [sx, sy, dy] = tp(1), p = P[i]; return [j ? 0 : p[0] * sx, y + p[1] * sy + dy, 1.060]; }, K.paint, { ref: [0, y + 0.31, 1.3] });
  G.grid(P.length - 1, 1, (i, j) => { const k = j ? 0.90 : 1; return [P[i][0] * k, y + 0.322 + (P[i][1] - 0.322) * k, 1.5605]; }, K.gloss, { ref: [0, y + 0.31, 1.3] }); G.grid(P.length - 1, 1, (i, j) => [j ? 0 : P[i][0] * 0.90, y + 0.322 + (P[i][1] - 0.322) * 0.90, 1.5595], K.trim, { ref: [0, y + 0.31, 1.3] });
  if (hi) for (const x of [0, 0.118]) G.lathe(x, y + 0.322, 1.561, [[0, 0.054], [0.006, 0.052], [0.006, 0.046], [0.002, 0.045], [0.003, 0.001]], 18, K.trim, { axis: 'z', col: RED });
}
