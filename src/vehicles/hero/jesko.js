/**
 * Koenigsegg Jesko — ficha de desenho em tamanho real: 4,610 m × 2,030 m × 1,210 m, entre-eixos de 2,700 m.
 * Desenhado do zero em curvas de medida: para-brisa em viseira com colunas pretas, faróis em pé sobre o para-lama, grelhas
 * em cima das rodas, bico aberto com lâmina de carbono, entrada de ar grande atrás da porta e asa alta presa por cima.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, panel, sheet, span, sweep } from './Surface.js';
import { smooth, recess, patches, stripe, splitter, region } from './Detail.js';
import { body, cabin } from './Form.js';
import { ribbon, sideVent, fins, gills } from './Aero.js';
import { blade } from './HeroKit.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };

const F = {
  side: {
    z: [1.72, 1.55, 1.35, 1.13, 0.93, 0.53, 0.06, -0.40, -0.72, -0.95, -1.15, -1.35, -1.54, -1.72],
    w: [[1.72, 0.944], [1.35, 0.990], [0.95, 0.958], [0.45, 0.934], [-0.30, 0.946], [-0.80, 0.986], [-1.20, 1.014], [-1.45, 1.012], [-1.72, 0.976]],
    yw: [[1.72, 0.560], [1.35, 0.655], [0.93, 0.668], [0.40, 0.695], [-0.30, 0.758], [-0.80, 0.806], [-1.35, 0.824], [-1.72, 0.808]],
    xt: [[1.72, 0.600], [1.35, 0.630], [0.93, 0.680], [0.53, 0.715], [0.06, 0.725], [-0.40, 0.705], [-0.72, 0.672], [-0.95, 0.640], [-1.35, 0.600], [-1.72, 0.575]],
    yt: [[1.72, 0.646], [1.35, 0.730], [0.93, 0.780], [0.53, 0.815], [0.06, 0.846], [-0.40, 0.876], [-0.72, 0.896], [-0.95, 0.908], [-1.35, 0.918], [-1.72, 0.906]],
    sill: [[1.72, 0.116], [0.92, 0.104], [-0.92, 0.104], [-1.72, 0.165]], tuck: 0.036, waist: [[1.32, 0.004], [0.90, 0.052], [0.35, 0.088], [-0.35, 0.080], [-0.86, 0.018], [-1.32, 0.004]],
    hump: [[1.68, 0.030], [1.35, 0.066], [0.98, 0.044], [0.45, 0.008], [-0.60, 0.006], [-1.10, 0.042], [-1.40, 0.048], [-1.72, 0.030]],
  },
  nose: { prof: [[0.112, 2.170], [0.128, 2.286], [0.205, 2.262], [0.300, 2.274], [0.396, 2.330], [0.458, 2.304], [0.512, 2.224], [0.556, 2.110], [0.598, 1.985]], xs: [0, 0.30, 0.60, 0.812, 0.905], bow: [0, 0.026, 0.108, 0.262, 0.432] },
  tail: { prof: [[0.300, -1.900], [0.320, -1.980], [0.410, -2.030], [0.530, -2.076], [0.660, -2.120], [0.780, -2.166], [0.866, -2.214], [0.908, -2.236], [0.924, -2.120]], xs: [0, 0.31, 0.62, 0.840, 0.930], bow: [0, 0.018, 0.080, 0.196, 0.345] },
};
const CABIN = cabin(F, [
  [0, 0.794, 1.160, 0, 1.168, 0.265], [0.360, 0.792, 1.126, 0.300, 1.164, 0.245], [0.600, 0.794, 1.005, 0.455, 1.152, 0.185], [0.682, 0.798, 0.860, 0.526, 1.134, 0.100],
  [0.600, 0.550, 1.126, -0.005], [0.150, 0.560, 1.130, -0.170], [-0.300, 0.540, 1.120, -0.385], [-0.640, 0.492, 1.100, -0.565], [-0.960, 0.430, 1.076, -0.720],
  [0.495, 0.926, -1.240, 0.366, 1.076, -0.815], [0.320, 0.940, -1.440, 0.246, 1.090, -0.865], [0, 0.944, -1.500, 0, 1.100, -0.885],
]);

export const jesko = {
  midEngine: true, glassBay: false, roofK: K.paint, pillarK: K.gloss, railK: K.gloss,
  crease: { t: { 1: 0.5, 4: 0.35, 7: 0.25 }, s: { 3: 0.25, 20: 0.35 } },
  arch: 0.382, rearArch: [0.400, 0.364], archTop: true, flare: 0.060, flareTop: 6, dashIn: true, cowlZ: 1.030, deckZ: -1.260, bayZ: -0.860, beltY: 0.846, sillY: 0.104, xF: 0.82, xR: 0.84, lowR: 0.29, tipR: 0.090, deckW: 0.62,
  side: { z0: 1.67, z1: -1.67 }, door: { z0: 0.860, z1: -0.480, y: 0.200 }, roofPeak: [0.40, 1.210],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.5, C0: 7.75, C1: 9.32, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'jesko', rim: 0.740, spokes: 5, fork: 0.10, arm: 1.55, dish: 0.040, disc: 0.88, inset: 0.022, rear: [1.226, 1.050], face0: [0.060, 0.062, 0.066, 0.30, 0.8], edge0: [0.34, 0.345, 0.36, 0.30, 0.85] },
  shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.02, 0.02, 0.022],
  lip: { y: 0.128, x: 0.72, stock: null }, sill: [0.044, 0.080, K.gloss],
  exhaust: [[0, 0.520, -2.050]], single: true,
  mirror: { x: 1.000, y: 0.960, z: 0.640, w: 0.20, h: 0.100, d: 0.13, fx: 0.730, fy: 0.826, fz: 0.680, kind: K.paint, k: 0.36 },
  hood: { s: 2.0, zc: 0.880, gap: 0.045, crown: 0.012, relief: (x, z, u) => sm(0, 0.10, 1 - u) * sm(1.80, 1.40, z) * sm(0.94, 1.16, z) * -0.014 * (1 - sm(0.30, 0.52, x)) },
  deck: { z: -1.260, s: 9.02, sr: 20.0, crown: 0.0, bay: 0.29, relief: (x, z, u, v) => 0.010 * sm(0.6, 1, v) * (1 - u ** 6) },
  net: (kit) => body(F, 1.35, kit), cabin: () => CABIN,
  window: () => ({ lo: () => 0.1, hi: (s) => (s < 5.8 ? 2.78 : lerp(2.78, 0.70, ((s - 5.8) / 1.95) ** 1.35)), knots: [5.8, 6.4, 7.1], frame: 0.12 }),
  details(c) { front(c); side(c); rear(c); cover(c); },
  /** Asa em bumerangue, na altura do teto: pontas recuadas e viradas, presa por cima por dois braços que saem de trás da cabine. */
  wing(c) {
    const { B, hi, mid } = c, w = 0.900, ch = 0.330, y = 1.108, q = (x) => Math.abs(x) / w, yy = (x) => y + 0.030 * q(x) ** 2, zz = (x) => -1.990 - 0.110 * q(x) ** 1.6;
    blade(B, w, ch, 0.026, 0.10, yy, zz, K.carbon, hi ? 22 : 10, hi ? 12 : 6);
    // pontas: chapa que sobe para trás
    const P = [[1.082, -1.930], [1.120, -1.905], [1.208, -2.215], [1.208, -2.298], [1.060, -2.262], [1.060, -1.990]], n = P.length; for (const o of [0, 0.012]) B.grid(n - 1, 1, (i, k) => { const p = k ? P[i] : P[(n - 1 - i + n) % n]; return [w + o + (p[0] - 1.06) * 0.10, p[0], p[1]]; }, K.gloss, { mirror: true, ref: [o ? 0 : 2, 1.1, -2.1] });
    if (!mid) return; ribbon(B, 0.250, [[0.930, -1.300, 0.085], [1.015, -1.420, 0.070], [1.105, -1.590, 0.055], [1.160, -1.760, 0.044], [1.170, -1.880, 0.040], [1.150, -1.985, 0.040], [1.118, -2.030, 0.044]], 0.018, K.gloss);
  },
  extras(c) {
    const { B, hi, mid, kit, f, aF, Ra } = c; if (!kit.frontBumper) splitter(c, 0.092, 0.016, 0.040, 1.76, K.gloss);
    if (mid && !kit.canards && !kit.frontBumper) for (const y of [0.250, 0.385]) B.grid(hi ? 5 : 3, 1, (i, j) => { const t = i / (hi ? 5 : 3), z = aF + Ra + 0.300 - 0.280 * t, yy = y + 0.060 * t * t; return [f.xSide(z, yy) + (j ? 0.050 * Math.min(1, t * 2.5) : -0.02), yy, z]; }, K.gloss, { mirror: true, ref: [0, 0, 0] });
    if (mid && !kit.exhaustTip) B.rbox(0, 0.520, f.rearZ(0, 0.52) + 0.060, 0.330, 0.150, 0.16, 0.050, K.gloss, { seg: hi ? 3 : 1 });
    if (mid && !kit.rearBumper) { const y0 = 0.145, z0 = -1.74, z1 = f.rearZ(0, 0.34) + 0.010; B.grid(hi ? 8 : 3, 2, (i, j) => { const t = i / (hi ? 8 : 3); return [[-0.66, 0, 0.66][j], y0 + 0.160 * t ** 1.6, lerp(z0, z1, t)]; }, K.gloss, { ref: [0, 1.0, -1.9] }); }
  },
};

/** Fio de luz: tira saltada que segue uma linha da lataria. */
const led = (c, view, pts, w, k, d) => sweep(c.L, c.net, { pts: c.net.path(view, pts, 0.02), open: true, noSnap: true }, [[-w / 2, d], [w / 2, d, k]]);

function front(c) {
  const { net, L, hi, mid, f, kit, GL } = c, y0 = kit.frontBumper === 3 ? 0.140 : 0.150;
  // bico aberto de ponta a ponta, com a travessa no meio, e farol em gota sobre o para-lama
  const mouth = opening(net, 'f', [[0, y0], [0.560, y0], [0.720, y0 + 0.012], [0.836, y0 + 0.060]], [[0, 0.318], [0.300, 0.322], [0.600, 0.342], [0.836, 0.372]], 0.05);
  const lamp = opening(net, 'f', smooth([[0.590, 0.430], [0.660, 0.426], [0.740, 0.456], [0.800, 0.506], [0.846, 0.574]], 2), smooth([[0.590, 0.442], [0.624, 0.486], [0.672, 0.522], [0.730, 0.546], [0.790, 0.566], [0.846, 0.584]], 2), 0.045);
  { const t = net.ty(0, 0.500), p = net.p(0, t), n = net.n(0, t); f.badgeF = [0, p[1] + n[1] * 0.006, p[2] + n[2] * 0.006]; f.badgeTilt = Math.asin(n[1]); f.badgeScale = 0.8; } f.plateF = [0, 0.236, f.frontZ(0, 0.236) + 0.016];
  if (!mid) { patches(c, [[mouth, K.trim, 6], [lamp, K.head, 4]]); f.badgeF = null; return; }
  recess(c, L, mouth, [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.016, K.gloss], [0.020, 0.10, K.trim]], K.trim, hi ? 26 : 12); const IN = (h, v) => (s) => lerp(h.lo(s), h.hi(s), v);
  for (const v of hi ? [0.22, 0.42, 0.62, 0.82] : [0.35, 0.70]) panel(L, net, span(lerp(mouth.a, mouth.b, 0.01), lerp(mouth.a, mouth.b, 0.97), hi ? 14 : 6), IN(mouth, v), IN(mouth, v + 0.024), 1, K.gloss, { off: -0.05 });
  for (const x of [0.330, 0.640]) stripe(c, 'f', [[x, y0 + 0.006], [x + 0.030, 0.318]], 0.014, K.gloss, 0.012);
  recess(c, L, lamp, [[0, 0], [0.003, 0.003, K.paint], [0.006, 0.010, K.gloss], [0.010, 0.034, K.gloss]], K.gloss, hi ? 26 : 12);
  led(c, 'f', smooth([[0.622, 0.440], [0.690, 0.446], [0.764, 0.484], [0.816, 0.544]], hi ? 4 : 2), 0.014, K.head, 0.008); led(c, 'f', smooth([[0.640, 0.486], [0.690, 0.518], [0.780, 0.550]], hi ? 4 : 2), 0.007, K.head, 0.010); led(c, 'f', [[0.796, 0.540], [0.826, 0.572]], 0.006, K.signal, 0.012);
  for (const [x, y] of [[0.680, 0.480], [0.744, 0.508]]) { const [s, t] = net.loc('f', x, y), p = net.p(s, t), n = net.n(s, t), r = 0.022, o = 0.026; L.lathe(p[0] - n[0] * o, p[1] - n[1] * o, p[2] - n[2] * o, [[-0.012, r * 1.12], [0.010, r * 1.12], [0.012, r], [0.008, r * 0.6], [0.013, 0.001]], hi ? 16 : 8, K.chrome, { axis: 'z', rot: [0, n[0] * 0.5, 0], kinds: [K.gloss, K.chrome, K.head, K.head] }); }
  panel(GL, net, span(lamp.a, lamp.b, hi ? 18 : 8, false, lamp.knots), lamp.lo, lamp.hi, hi ? 3 : 1, K.glass, { off: -0.0005 });
  // grelhas em cima das rodas e painel de carbono em V no capô
  gills(c, 0.735, 0.885, 1.440, 1.180, 6, { depth: 0.030, slat: K.gloss });
  { const w = (z) => lerp(0.100, 0.500, sm(1.66, 1.12, z) ** 0.7), d = region(c.hood, 1.620, 1.110, 0, w); sheet(L, d, hi ? 8 : 4, hi ? 8 : 4, K.gloss, { off: hi ? 0.003 : 0.006 }); }
  c.hoodFrom = net.S(3.0); c.seams.push(['f', [[0, 0.470], [0.30, 0.468], [0.560, 0.440]], 0.005], ['f', [[0, 0.336], [0, 0.470]], 0.006]);
}

function side(c) {
  const { net, L, DL, hi, mid, D } = c, d = D.door, S = c.seams;
  // entrada de ar grande atrás da porta: ponta para a frente e boca alta junto da roda
  const A = opening(net, 's', [[-0.200, 0.540], [-0.480, 0.462]], [[-0.200, 0.552], [-0.480, 0.636]], 0.05), G = hi ? DL : L;
  sideVent(c, [[-0.505, 0.452], [-0.660, 0.372], [-0.840, 0.372], [-0.915, 0.460]], [[-0.505, 0.648], [-0.660, 0.712], [-0.840, 0.744], [-0.915, 0.700]], { depth: 0.10, bars: 3 }); if (!mid) { patches(c, [[A, K.gloss, 3, 0.012]]); return; }
  panel(G, net, span(A.a, A.b, hi ? 10 : 5), A.lo, A.hi, hi ? 3 : 1, K.gloss, { off: 0.0022 });
  sideVent(c, [[0.930, 0.300], [0.880, 0.290]], [[0.930, 0.560], [0.880, 0.600]], { depth: 0.04 }); // saída atrás da roda da frente
  if (!hi) return; S.push(['s', [[d.z0, 0.790], [d.z0 + 0.006, 0.60], [d.z0 - 0.03, 0.32], [d.z0 - 0.12, d.y], [d.z1 + 0.14, d.y], [d.z1 + 0.03, 0.34], [d.z1, 0.55], [d.z1 + 0.01, 0.874]], 0.006]);
  S.push(['s', [[1.735, 0.40], [1.82, 0.42], [1.90, 0.45]], 0.005], ['s', [[-1.66, 0.54], [-1.75, 0.58], [-1.83, 0.62]], 0.005]);
}

function rear(c) {
  const { net, L, hi, mid, f, kit } = c;
  const g = opening(net, 'r', [[0.872, 0.500], [0.815, 0.385], [0.680, 0.335], [0, 0.335]], [[0.872, 0.700], [0.842, 0.774], [0.760, 0.818], [0.500, 0.842], [0, 0.848]], 0.05);
  f.plateR = [0, 0.690, f.rearZ(0, 0.690) + 0.016]; if (!mid) { patches(c, [[g, K.trim, 6, 0.012]]); stripe(c, 'r', [[0.830, 0.560], [0.812, 0.740]], 0.034, K.brake, -0.022); return; }
  recess(c, L, g, [[0, 0], [0.005, 0.005, K.paint], [0.014, 0.012, K.gloss], [0.022, 0.060, K.trim]], K.trim, hi ? 34 : 16);
  // lanternas: dois arcos em pé de cada lado
  led(c, 'r', smooth([[0.846, 0.500], [0.856, 0.600], [0.846, 0.690], [0.806, 0.752], [0.720, 0.786]], hi ? 4 : 2), 0.024, K.brake, 0.002); led(c, 'r', smooth([[0.780, 0.520], [0.792, 0.600], [0.782, 0.680], [0.740, 0.728]], hi ? 4 : 2), 0.014, K.brake, 0.014); led(c, 'r', [[0.812, 0.520], [0.822, 0.600], [0.814, 0.670]], 0.009, K.signal, 0.012);
  for (const y of hi ? [0.375, 0.410, 0.445, 0.480, 0.600, 0.635, 0.670, 0.705, 0.740, 0.775, 0.808] : [0.45, 0.62, 0.74]) stripe(c, 'r', [[y > 0.72 ? 0.62 : y < 0.42 ? 0.70 : 0.72, y], [0, y]], hi ? 0.006 : 0.010, K.gloss, 0.040); if (hi) for (const x of [0.12, 0.24, 0.36, 0.48, 0.60]) stripe(c, 'r', [[x, 0.352], [x, 0.830]], 0.006, K.gloss, 0.042);
  stripe(c, 'r', [[0.70, 0.560], [0.20, 0.560]], 0.020, K.gloss, 0.018); stripe(c, 'r', [[0.055, 0.350], [0, 0.350]], 0.026, K.reverse, 0.010);
  f.badgeR = null; f.nameR = [-0.440, 0.700, f.rearZ(0.44, 0.700) + 0.028]; f.nameLean = 0.03;
  if (!kit.rearBumper) fins(c, [0.115, 0.285, 0.455, 0.620], 0.170, 0.170, 0.28, 0.055);
}

/** Tampa sobre o motor: lâminas pretas que descem do teto até a traseira. */
function cover(c) {
  const { L, cab, hi, mid } = c, C = c.D.cabS, gI = cab.I, gJ = cab.J; panel(L, cab, span(C.C1 + 0.02, gI, hi ? 10 : 4), 0.02, gJ - 0.02, hi ? 4 : 1, K.gloss, { off: 0.004 }); if (!mid) return; const n = hi ? 10 : 5, m = hi ? 5 : 2;
  for (let k = 0; k < m; k++) { const t = lerp(0.36, gJ - 0.36, (k + 0.5) / m), h = ((gJ - 0.72) / m) * 0.34; panel(L, cab, span(C.C1 + 0.12, gI, n), t - h, t + h, 1, K.trim, { off: (u, v) => 0.007 + 0.016 * (1 - v) }); }
  sheet(c.HL || L, c.deck, hi ? 6 : 3, 2, K.gloss, { sub: [0, 0.46, 0.02, 0.70], off: 0.003 });
}
