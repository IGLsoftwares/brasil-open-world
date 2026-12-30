/**
 * Bugatti Chiron Super Sport — ficha de desenho em tamanho real: cerca de 4,79 m × 2,038 m × 1,212 m, entre-eixos de
 * 2,711 m. É o Chiron de cauda longa. Desenhado do zero em curvas de medida: grade em ferradura, farol de quatro blocos,
 * nove furos sobre cada para-lama, a linha em C que contorna a porta e vira a entrada do motor, espinha central do capô à
 * tampa, um fio de luz de ponta a ponta atrás e dois escapes empilhados de cada lado.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, panel, sheet, span, sweep } from './Surface.js';
import { smooth, recess, patches, stripe, splitter } from './Detail.js';
import { body, cabin } from './Form.js';
import { blade } from './HeroKit.js';
import { sideVent, fins, ribbon, dots, spine } from './Aero.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };

const F = {
  side: {
    z: [1.72, 1.545, 1.3555, 1.14, 0.94, 0.54, 0.08, -0.38, -0.70, -0.94, -1.16, -1.3555, -1.56, -1.80],
    w: [[1.72, 0.955], [1.3555, 0.988], [0.95, 0.972], [0.45, 0.958], [-0.30, 0.966], [-0.80, 1.000], [-1.25, 1.019], [-1.50, 1.012], [-1.80, 0.965]],
    yw: [[1.72, 0.600], [1.3555, 0.678], [0.94, 0.702], [0.40, 0.735], [-0.30, 0.785], [-0.80, 0.820], [-1.30, 0.826], [-1.80, 0.798]],
    xt: [[1.72, 0.610], [1.3555, 0.645], [0.94, 0.690], [0.54, 0.728], [0.08, 0.746], [-0.38, 0.735], [-0.70, 0.705], [-0.94, 0.675], [-1.3555, 0.625], [-1.80, 0.575]],
    yt: [[1.72, 0.704], [1.3555, 0.775], [0.94, 0.814], [0.54, 0.843], [0.08, 0.867], [-0.38, 0.889], [-0.70, 0.905], [-0.94, 0.914], [-1.3555, 0.918], [-1.80, 0.896]],
    sill: [[1.72, 0.125], [0.90, 0.112], [-0.90, 0.112], [-1.80, 0.165]], tuck: 0.034, waist: [[1.30, 0.004], [0.88, 0.026], [0.35, 0.038], [-0.35, 0.034], [-0.85, 0.008], [-1.30, 0.004]],
    hump: [[1.65, 0.012], [1.30, 0.030], [0.95, 0.018], [0.45, 0.004], [-0.60, 0.004], [-1.10, 0.022], [-1.40, 0.026], [-1.80, 0.014]],
  },
  nose: { prof: [[0.128, 2.160], [0.145, 2.262], [0.230, 2.284], [0.345, 2.302], [0.470, 2.320], [0.572, 2.300], [0.636, 2.214], [0.676, 2.104], [0.706, 1.985]], xs: [0, 0.30, 0.60, 0.820, 0.912], bow: [0, 0.024, 0.112, 0.270, 0.438] },
  tail: { prof: [[0.285, -2.150], [0.305, -2.240], [0.395, -2.296], [0.515, -2.346], [0.640, -2.402], [0.748, -2.456], [0.822, -2.474], [0.872, -2.440], [0.894, -2.290]], xs: [0, 0.30, 0.60, 0.825, 0.920], bow: [0, 0.024, 0.100, 0.230, 0.390] },
};
const CABIN = cabin(F, [
  [0, 0.828, 1.060, 0, 1.170, 0.240], [0.360, 0.826, 1.030, 0.315, 1.165, 0.222], [0.612, 0.824, 0.925, 0.478, 1.152, 0.165], [0.694, 0.830, 0.790, 0.548, 1.134, 0.085],
  [0.56, 0.575, 1.126, -0.010], [0.14, 0.584, 1.132, -0.165], [-0.28, 0.566, 1.124, -0.375], [-0.62, 0.522, 1.104, -0.545], [-0.95, 0.460, 1.078, -0.680],
  [0.520, 0.928, -1.200, 0.392, 1.074, -0.770], [0.335, 0.934, -1.340, 0.262, 1.082, -0.810], [0, 0.938, -1.390, 0, 1.094, -0.825],
]);
/** Alumínio escovado da linha em C. */
const ALU = [0.70, 0.72, 0.75, 0.30, 0.55];
/** Contorno em C na lataria: do fim da janela, por trás da porta, até a soleira. */
const CLINE = [[-0.690, 0.900], [-0.752, 0.862], [-0.815, 0.780], [-0.848, 0.640], [-0.800, 0.430], [-0.680, 0.290], [-0.500, 0.226], [-0.240, 0.200], [0.300, 0.188], [0.880, 0.186]];

export const chiron = {
  midEngine: true, glassBay: false,
  crease: { t: { 1: 0.5, 5: 0.30, 7: 0.30 }, s: { 3: 0.20, 20: 0.30 } },
  arch: 0.392, archTop: true, dashIn: true, cowlZ: 0.930, deckZ: -1.24, bayZ: -0.84, beltY: 0.866, sillY: 0.112, xF: 0.83, xR: 0.835, lowR: 0.27, tipR: 0.048, deckW: 0.62,
  side: { z0: 1.67, z1: -1.75 }, door: { z0: 0.80, z1: -0.525, y: 0.215 }, roofPeak: [0.42, 1.206],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.5, C0: 7.32, C1: 9.32, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'chiron', rim: 0.762, spokes: 5, fork: 0.33, arm: 0.62, dish: 0.030, disc: 0.88, inset: 0.022, rear: [1.24, 1.046], face0: [0.42, 0.425, 0.44, 0.26, 1], edge0: [0.05, 0.052, 0.058, 0.38, 0.85] },
  shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.02, 0.03, 0.07],
  lip: { y: 0.142, x: 0.74, stock: null }, sill: [0.026, 0.060, K.gloss],
  exhaust: [[0.505, 0.500, -2.262], [0.505, 0.388, -2.222]],
  mirror: { x: 1.040, y: 0.962, z: 0.56, w: 0.21, h: 0.100, d: 0.135, fx: 0.745, fy: 0.850, fz: 0.60, kind: K.paint, k: 0.42 },
  hood: {
    s: 2.0, zc: 0.79, gap: 0.045, crown: 0.012,
    /** Dorso alto no meio, que desce para as laterais antes do para-lama. */
    relief: (x, z, u) => 0.016 * sm(0, 0.10, 1 - u) * sm(1.95, 1.55, z) * (1 - sm(0.10, 0.34, x)),
  },
  deck: { z: -1.24, s: 9.02, sr: 20.0, crown: 0.0, relief: (x, z, u, v) => 0.010 * sm(0.6, 1, v) * (1 - u ** 6) },
  net: (kit) => body(F, 1.3555, kit), cabin: () => CABIN,
  /** A janela fecha em curva, seguindo a linha em C. */
  window: () => ({ lo: (s) => { const u = clamp((s - 6.72) / 0.60, 0, 1); return lerp(0.95, 0.1, (1 - u ** 2.4) ** 0.6); }, hi: (s) => { const u = clamp((s - 5.8) / 1.52, 0, 1); return lerp(0.95, 2.78, (1 - u ** 2) ** 0.62); }, knots: [6.2, 6.5, 6.72, 6.9, 7.05, 7.16, 7.24, 7.29], frame: 0.12, band: 0.1 }),
  details(c) { front(c); side(c); rear(c); cover(c); },
  /** Asa ativa: aberta, um palmo acima da ponta da cauda. */
  wing(c) {
    const { B, hi, mid } = c, w = 0.775, y = (x) => 1.052 - 0.030 * (x / w) ** 2 - 0.030 * Math.max(0, Math.abs(x / w) - 0.88) / 0.12, z = (x) => -2.245 + 0.075 * (x / w) ** 2; blade(B, w, 0.31, 0.024, 0.12, y, z, K.paint, hi ? 24 : 8, hi ? 12 : 6);
    if (mid) ribbon(B, 0.310, [[0.880, -2.130, 0.062], [0.960, -2.170, 0.052], [1.046, -2.215, 0.060]], 0.022, K.gloss);
  },
  extras(c) { const { kit } = c; if (!kit.frontBumper) splitter(c, 0.114, 0.018, 0.034, 1.74, K.gloss); },
};

function front(c) {
  const { net, L, hi, mid, f, kit, GL } = c, y0 = kit.frontBumper === 3 ? 0.158 : 0.170;
  // ferradura no meio, entradas largas dos lados e faixa fina de faróis em quatro blocos
  const shoe = opening(net, 'f', [[0, 0.222], [0.196, 0.222], [0.216, 0.300]], smooth([[0, 0.604], [0.070, 0.597], [0.132, 0.570], [0.180, 0.516], [0.206, 0.430], [0.216, 0.310]], 2), 0.045);
  const duct = opening(net, 'f', [[0.262, y0], [0.640, y0 + 0.004], [0.836, y0 + 0.040]], [[0.262, 0.400], [0.520, 0.412], [0.836, 0.398]], 0.05), lamp = opening(net, 'f', [[0.392, 0.500], [0.640, 0.512], [0.862, 0.538]], [[0.392, 0.552], [0.640, 0.580], [0.862, 0.608]], 0.05);
  { const t = net.ty(0, 0.640), p = net.p(0, t), n = net.n(0, t); f.badgeF = [0, p[1] + n[1] * 0.006, p[2] + n[2] * 0.006]; f.badgeTilt = Math.asin(n[1]); f.badgeScale = 0.7; } f.plateF = [0, 0.206, f.frontZ(0, 0.206) + 0.012];
  if (!mid) { patches(c, [[shoe, K.trim, 3, 0.02], [duct, K.trim, 3], [lamp, K.head, 3]]); f.badgeF = null; return; }
  recess(c, L, shoe, [[0, 0], [0.002, 0.006, K.chrome], [0.016, 0.008, K.chrome], [0.022, 0.060, K.trim]], K.trim, hi ? 30 : 14); const IN = (h, v) => (s) => lerp(h.lo(s), h.hi(s), v);
  for (let k = 1; k < (hi ? 11 : 5); k++) stripe(c, 'f', [[0, 0.222 + (k * 0.375) / (hi ? 11 : 5)], [Math.min(0.194, 0.206 * Math.sqrt(1 - Math.max(0, (k / (hi ? 11 : 5) - 0.35) / 0.68) ** 2.4)), 0.222 + (k * 0.375) / (hi ? 11 : 5)]], 0.007, K.gloss, 0.030); if (hi) for (const x of [0.035, 0.070, 0.105, 0.140]) stripe(c, 'f', [[x, 0.236], [x, 0.585 - x * 0.62]], 0.006, K.gloss, 0.032);
  recess(c, L, duct, [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.014, K.gloss], [0.020, 0.10, K.trim]], K.trim, hi ? 20 : 10); for (const v of hi ? [0.15, 0.32, 0.49, 0.66, 0.83] : [0.33, 0.66]) panel(L, net, span(lerp(duct.a, duct.b, 0.04), lerp(duct.a, duct.b, 0.96), hi ? 10 : 5), IN(duct, v), IN(duct, v + 0.022), 1, K.gloss, { off: -0.05 });
  { const s = lerp(duct.a, duct.b, 0.72); panel(L, net, [s - 0.045, s + 0.045], IN(duct, 0.02), IN(duct, 0.98), 3, K.paint, { off: 0.003 }); }
  recess(c, L, lamp, [[0, 0], [0.003, 0.003, K.paint], [0.006, 0.008, K.gloss], [0.009, 0.030, K.gloss]], K.gloss, hi ? 24 : 12);
  for (let k = 0; k < 4; k++) { const a = lerp(lamp.a, lamp.b, 0.06 + k * 0.235), b = lerp(lamp.a, lamp.b, 0.06 + k * 0.235 + 0.185); panel(L, net, span(a, b, hi ? 4 : 2), IN(lamp, 0.22), IN(lamp, 0.80), 1, K.head, { off: -0.010 }); if (hi) panel(L, net, span(lerp(a, b, 0.28), lerp(a, b, 0.72), 2), IN(lamp, 0.36), IN(lamp, 0.66), 1, K.chrome, { off: -0.006 }); }
  panel(L, net, span(lerp(lamp.a, lamp.b, 0.03), lerp(lamp.a, lamp.b, 0.97), hi ? 10 : 5), IN(lamp, 0.86), IN(lamp, 0.94), 1, K.signal, { off: -0.004 }); panel(GL, net, span(lamp.a, lamp.b, hi ? 16 : 8, false, lamp.knots), lamp.lo, lamp.hi, hi ? 2 : 1, K.glass, { off: -0.0005 });
  // nove furos em cima de cada para-lama
  dots(c, [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => [0.735 + 0.056 * i, 1.420 - 0.062 * j - 0.012 * i])), 0.019);
  c.hoodFrom = net.S(3.0); c.seams.push(['f', [[0.235, 0.610], [0.330, 0.612], [0.480, 0.610]], 0.005]); spine(c, c.hood, 0.02, 0.98, 0.014, 0.005);
}

function side(c) {
  const { net, cab, L, hi, mid, D } = c, d = D.door, S = c.seams, C = D.cabS;
  // entrada do motor: tudo o que fica entre a porta e a linha em C
  sideVent(c, [[-0.548, 0.266], [-0.700, 0.362], [-0.810, 0.560]], [[-0.548, 0.872], [-0.700, 0.862], [-0.810, 0.710]], { depth: 0.11, rim: K.gloss }); const w = 0.024;
  if (!mid) { sweep(L, net, { pts: net.path('s', CLINE, 0.3), open: true, noSnap: true }, [[-0.013, -0.014], [0.013, -0.014, K.disc]], { col: ALU }); return; }
  sweep(L, net, { pts: net.path('s', smooth(CLINE, hi ? 3 : 1), hi ? 0.04 : 0.12), open: true, noSnap: true }, [[-w / 2, -0.001], [-w / 2, -0.014, K.disc], [w / 2, -0.014, K.disc], [w / 2, -0.001, K.disc]], { col: ALU });
  // a mesma linha segue por cima da janela
  { const n = hi ? 26 : 12, P = Array.from({ length: n + 1 }, (_, i) => { const s = lerp(C.A1 - 0.1, 7.44, Math.sin((i / n) * Math.PI / 2) ** 0.9), u = clamp((s - 5.8) / 1.64, 0, 1); return [s, lerp(0.02, 2.90, Math.max(0, 1 - u ** 2.6) ** 0.55)]; }); sweep(L, cab, { pts: P, open: true, noSnap: true }, [[-0.008, -0.0005], [-0.008, -0.009, K.disc], [0.008, -0.009, K.disc], [0.008, -0.0005, K.disc]], { col: ALU }); }
  if (!hi) return; S.push(['s', [[d.z0, 0.810], [d.z0 + 0.004, 0.62], [d.z0 - 0.02, 0.33], [d.z0 - 0.10, d.y], [d.z1 + 0.12, d.y + 0.010], [d.z1 + 0.02, 0.30], [d.z1, 0.55], [d.z1 + 0.01, 0.888]], 0.006]);
  S.push(['s', [[1.72, 0.42], [1.82, 0.45], [1.92, 0.49]], 0.005], ['s', [[-1.74, 0.55], [-1.90, 0.58], [-2.02, 0.60]], 0.005]);
  // saída de ar atrás da roda da frente e maçaneta embutida
  S.push(['s', [[0.905, 0.300], [0.890, 0.440], [0.900, 0.600]], 0.026, K.trim]); { const a = net.loc('s', -0.28, 0.742)[0], b = net.loc('s', -0.46, 0.752)[0]; panel(c.DL, net, span(a, b, 5), (s) => net.ty(s, 0.736), (s) => net.ty(s, 0.758), 1, K.gloss, { off: 0.002 }); }
}

function rear(c) {
  const { net, L, hi, mid, f, kit } = c, I = net.I;
  // traseira aberta em tela, com o fio de luz de ponta a ponta no alto
  const g = opening(net, 'r', [[0.856, 0.520], [0.800, 0.360], [0.690, 0.315], [0, 0.315]], [[0.856, 0.700], [0.820, 0.762], [0.700, 0.788], [0, 0.796]], 0.05); f.plateR = [0, 0.490, f.rearZ(0, 0.490) - 0.006];
  if (!mid) { patches(c, [[g, K.trim, 6, 0.012]]); stripe(c, 'r', [[0.84, 0.745], [0, 0.752]], 0.024, K.brake, -0.022); return; }
  recess(c, L, g, [[0, 0], [0.005, 0.005, K.paint], [0.014, 0.012, K.gloss], [0.022, 0.075, K.trim]], K.trim, hi ? 34 : 16);
  stripe(c, 'r', [[0.836, 0.738], [0.50, 0.750], [0, 0.752]], 0.034, K.gloss, 0.004); stripe(c, 'r', [[0.832, 0.738], [0.50, 0.750], [0, 0.752]], 0.014, K.brake, -0.002); stripe(c, 'r', [[0.830, 0.700], [0.600, 0.712]], 0.009, K.signal, 0.010); stripe(c, 'r', [[0.090, 0.712], [0, 0.712]], 0.009, K.reverse, 0.012);
  for (const y of hi ? [0.350, 0.385, 0.420, 0.455, 0.490, 0.525, 0.560, 0.595, 0.630, 0.665] : [0.42, 0.52, 0.62]) stripe(c, 'r', [[y < 0.40 ? 0.76 : 0.80, y], [0, y]], hi ? 0.006 : 0.010, K.gloss, 0.052); if (hi) for (const x of [0.10, 0.22, 0.34, 0.66, 0.74]) stripe(c, 'r', [[x, 0.335], [x, 0.700]], 0.006, K.gloss, 0.054);
  // moldura dos escapes empilhados
  if (!kit.exhaustTip) L.rbox(0.505, 0.444, f.rearZ(0.505, 0.444) + 0.060, 0.135, 0.255, 0.12, 0.030, K.gloss, { seg: hi ? 3 : 1 });
  f.plateR = [0, 0.490, f.rearZ(0, 0.490) + 0.026]; f.badgeR = null; f.nameR = [-0.30, 0.640, f.rearZ(0.30, 0.640) + 0.028]; f.nameLean = 0.03; if (!kit.rearBumper) fins(c, [0.090, 0.240, 0.390, 0.630], 0.180, 0.150, 0.26, 0.070);
}

/** Motor à mostra: moldura preta, duas tomadas de ar e lâminas, com a espinha do carro no meio. */
function cover(c) {
  const { L, cab, hi, mid } = c, C = c.D.cabS, gI = cab.I, gJ = cab.J; panel(L, cab, span(C.C1 + 0.05, gI, hi ? 10 : 4), 0.04, gJ - 0.04, hi ? 4 : 1, K.gloss, { off: 0.004 }); if (!mid) return; const n = hi ? 10 : 5, m = hi ? 5 : 2;
  for (let k = 0; k < m; k++) { const t = lerp(0.35, gJ - 0.35, (k + 0.5) / m), h = ((gJ - 0.7) / m) * 0.34; panel(L, cab, span(C.C1 + 0.16, gI - 0.10, n), t - h, t + h, 1, K.trim, { off: (u, v) => 0.007 + 0.014 * (1 - v) }); }
  sweep(L, cab, { pts: Array.from({ length: 7 }, (_, i) => [gI, lerp(0.02, gJ, i / 6)]), open: true, noSnap: true }, [[-0.010, -0.003], [0.010, -0.010, K.paint]]);
  const G = c.HL || L, d = c.deck; sheet(G, d, hi ? 6 : 3, 2, K.gloss, { sub: [0.03, 0.66, 0.03, 0.46], off: 0.003 }); for (let k = 0; k < m; k++) { const v0 = 0.06 + k * (0.38 / m); sheet(G, d, hi ? 6 : 3, 1, K.trim, { sub: [0.06, 0.62, v0, v0 + 0.22 / m], off: 0.009 }); }
}
