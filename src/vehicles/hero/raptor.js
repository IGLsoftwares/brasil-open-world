/**
 * Ford F-150 Raptor cabine dupla (3ª geração, 2021) — ficha de desenho em tamanho real: 5,908 m × 2,200 m × 2,027 m,
 * entre-eixos de 3,693 m. Desenhada do zero em curvas de medida: grade preta com o nome por extenso e três luzes âmbar,
 * faróis em C, para-lamas largos de plástico, saídas de ar no capô e no para-lama, pneu alto, caçamba e dois escapes.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, sheet } from './Surface.js';
import { pill, patches, handle, recess, stripe, region } from './Detail.js';
import { body, cabin } from './Form.js';
import { sideVent } from './Aero.js';
import { shape, bars, steps, headlamp, tailLamp, hole, doorLine, wipers, sharkFin, marker, block, post, fuelLid } from './Street.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
const AMBER = [0.42, 0.15, 0.012, 0.14, 0], CLEAR = [0.62, 0.62, 0.62, 0.1, 0], GREY = [0.20, 0.205, 0.21, 0.45, 0.3], PLASTIC = [0.022, 0.022, 0.024, 0.72, 0];

const F = {
  side: {
    z: [2.36, 2.10, 1.8465, 1.59, 1.32, 0.92, 0.42, 0.02, -0.44, -0.88, -1.02, -1.44, -1.8465, -2.42],
    w: [[2.36, 1.010], [1.8465, 1.052], [1.30, 1.012], [0.90, 0.990], [-0.80, 0.990], [-1.10, 1.006], [-1.8465, 1.052], [-2.42, 1.012]],
    yw: [[2.36, 1.060], [1.8465, 1.090], [1.30, 1.130], [0, 1.140], [-1.0, 1.140], [-1.8465, 1.120], [-2.42, 1.170]],
    xt: [[2.36, 0.838], [1.8465, 0.862], [1.32, 0.872], [0.92, 0.890], [0.42, 0.906], [0.02, 0.910], [-0.88, 0.910], [-1.02, 0.930], [-1.8465, 0.940], [-2.42, 0.926]],
    yt: [[2.36, 1.296], [1.8465, 1.330], [1.32, 1.342], [0.92, 1.346], [0.42, 1.350], [0.02, 1.354], [-0.88, 1.366], [-1.02, 1.426], [-1.8465, 1.440], [-2.42, 1.440]],
    sill: [[2.36, 0.640], [1.30, 0.545], [-1.30, 0.550], [-2.42, 0.680]], tuck: 0.040, waist: [[1.84, 0.004], [0.90, 0.024], [-0.60, 0.024], [-1.84, 0.004]], cap: [[0.24, 0.58], [0.64, 0.89]],
  },
  nose: { prof: [[0.590, 2.600], [0.620, 2.700], [0.720, 2.776], [0.830, 2.812], [0.915, 2.800], [0.960, 2.756], [1.130, 2.750], [1.316, 2.716], [1.378, 2.600]], xs: [0, 0.34, 0.68, 0.900, 0.994], bow: [0, 0.012, 0.060, 0.150, 0.300], gy: [0, 0.01, 0.04, 0.18, 0.60], gz: [0, 0, 0.02, 0.18, 0.60] },
  tail: { prof: [[0.660, -2.820], [0.680, -2.930], [0.750, -2.972], [0.850, -2.972], [0.900, -2.910], [0.930, -2.800], [1.150, -2.796], [1.370, -2.800], [1.440, -2.768]], xs: [0, 0.34, 0.68, 0.880, 0.976], bow: [0, 0.003, 0.012, 0.030, 0.095], gy: [0, 0.01, 0.02, 0.10, 0.50], gz: [0, 0, 0, 0.08, 0.45] },
};
const CABIN = cabin(F, [
  [0, 1.410, 1.460, 0, 1.976, 0.660], [0.450, 1.404, 1.430, 0.430, 1.973, 0.650], [0.770, 1.380, 1.330, 0.650, 1.962, 0.615], [0.862, 1.352, 1.175, 0.744, 1.940, 0.550],
  [0.800, 0.772, 1.938, 0.380], [0.400, 0.786, 1.948, 0.130], [0.010, 0.790, 1.951, -0.140], [-0.420, 0.786, 1.948, -0.440], [-0.770, 0.776, 1.938, -0.700],
  [0.872, 1.378, -0.920, 0.736, 1.918, -0.806], [0.550, 1.392, -0.948, 0.480, 1.942, -0.836], [0, 1.396, -0.954, 0, 1.950, -0.842],
], [0.010, 0.020]);
/** Nome por extenso na grade: letras de traço reto, sem usar o desenho do logotipo. */
const LETTERS = { F: [[[0.9, 1], [0, 1], [0, 0]], [[0, 0.52], [0.7, 0.52]]], O: [[[0.2, 0], [0.8, 0], [1, 0.25], [1, 0.75], [0.8, 1], [0.2, 1], [0, 0.75], [0, 0.25], [0.2, 0]]], R: [[[0, 0], [0, 1], [0.8, 1], [1, 0.85], [1, 0.62], [0.8, 0.48], [0, 0.48]], [[0.55, 0.48], [1, 0]]], D: [[[0, 0], [0, 1], [0.7, 1], [1, 0.75], [1, 0.25], [0.7, 0], [0, 0]]] };

export const raptor = {
  lite: true, lower: { y: 0.938, side: 0, z: [2.44, -2.56], kind: K.gloss, col: PLASTIC }, // para-choques de aço preto na própria chapa
  crease: { t: { 1: 0.4, 5: 0.40, 7: 0.45 }, s: { 3: 0.30, 20: 0.45 } },
  arch: 0.530, archLip: 1.5, archK: K.trim, flare: 0.052, cowlZ: 1.400, deckZ: -0.98, beltY: 1.348, sillY: 0.545, xF: 0.92, xR: 0.90, lowR: 0.66, tipR: 0.046, deckW: 0.84,
  side: { z0: 2.30, z1: -2.38 }, door: { z0: 1.150, z1: 0.020, y: 0.635 }, roofPeak: [0.40, 2.003],
  cabS: { A0: 2.62, A1: 3.20, B0: 5.97, C0: 7.92, C1: 9.16, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'raptor', lite: true, rim: 0.500, spokes: 6, fork: 0.22, arm: 1.7, dish: 0.022, disc: 0.70, plain: true, lugs: 6, inset: 0.026, face0: [0.045, 0.046, 0.049, 0.42, 0.6], edge0: [0.40, 0.405, 0.42, 0.34, 0.8] },
  shape: { doors: 4, seats: 5, head: 'led', bench: { dz: 1.00, h: 0.56, lean: 0.20 } }, cover: [0.03, 0.03, 0.034],
  lip: { y: 0.600, x: 0.80 }, sill: [0.060, 0.060, K.gloss], inW: 0,
  exhaust: [[0.560, 0.640, -2.860]],
  mirror: { x: 1.170, y: 1.480, z: 0.850, w: 0.245, h: 0.220, d: 0.140, fx: 0.895, fy: 1.372, fz: 0.920, kind: K.gloss, k: 0.62 },
  /** Ressalto largo no meio do capô, com a saída de ar em cima. */
  hood: { s: 2.0, zc: 1.080, gap: 0.052, crown: 0.014, relief: (x, z, u) => { const w = lerp(0.460, 0.560, clamp((2.62 - z) / 1.2, 0, 1)); return 0.036 * sm(0, 0.10, 1 - u) * sm(2.66, 2.30, z) * (1 - sm(w - 0.03, w + 0.070, x)); } },
  deck: { z: -1.020, s: 9.60, sr: 20.0, crown: 0.0, relief: () => 0 }, bed: { floor: 0.980, rail: 0.075, front: -1.050, tail: 0.075, wheel: [-1.8465, 0.48, 0.24, 0.24] },
  net: (kit) => body(F, 1.8465, kit), cabin: () => CABIN,
  window: () => ({ lo: () => 0.12, hi: () => 2.78, knots: [7.0], frame: 0.09 }),
  details(c) { front(c); side(c); rear(c); vent(c); },
  extras(c) { wipers(c); sharkFin(c, 0.93, K.gloss); fuelLid(c, 1.380, 1.170, 0.085); post(c, 5.80, 6.14); skid(c); steps2(c); name(c); },
};

/** Nome na barra da grade; vai no corpo inteiro porque a chapa da lateral é espelhada e viraria as letras. */
function name(c) {
  if (!c.mid) return; const { B, f } = c, W = 0.120, G = 0.052, H = 0.080, X0 = -(4 * W + 3 * G) / 2, z = (x) => f.frontZ(Math.abs(x), 1.13) + 0.008;
  [...'FORD'].forEach((ch, k) => { for (const P of LETTERS[ch]) for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]].map(([u, v]) => [X0 + k * (W + G) + u * W, 1.090 + v * H]), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
    B.grid(1, 1, (e, w) => { const p = e ? b : a, m = e ? 0.008 : -0.008, n = w ? 0.011 : -0.011, x = p[0] + ux * m - uy * n; return [x, p[1] + uy * m + ux * n, z(x)]; }, K.chrome, { ref: [0, 1.13, 0], col: [0.55, 0.555, 0.57, 0.34, 0.5] });
  } });
}
/** Chapa de proteção clara embaixo do para-choque da frente e os dois ganchos de reboque. */
function skid(c) {
  const { B, hi, mid, kit, f } = c; if (!mid || kit.frontBumper) return; const n = hi ? 8 : 3, zf = (x) => f.frontZ(x, 0.640);
  B.grid(n, hi ? 4 : 2, (i, j) => { const x = lerp(-0.560, 0.560, i / n), t = j / (hi ? 4 : 2), e = Math.abs(x / 0.56) ** 3; return [x * (1 - 0.18 * t), 0.690 - 0.250 * t ** 0.8, zf(Math.abs(x)) + 0.012 - 0.020 * e - 0.330 * t ** 1.6]; }, K.gloss, { ref: [0, 1.0, 1.9], col: GREY });
  for (const m of [1, -1]) B.rbox(m * 0.660, 0.690, f.frontZ(0.66, 0.70) + 0.030, 0.034, 0.075, 0.090, 0.014, K.gloss, { seg: hi ? 2 : 1, col: GREY });
}
/** Estribo tubular entre as rodas, com os suportes. */
function steps2(c) {
  const { B, hi, mid, kit } = c; if (!mid || kit.skirts) return;
  for (const m of [1, -1]) { B.rbox(m * 1.000, 0.470, 0.060, 0.150, 0.050, 2.360, 0.022, K.trim, { seg: hi ? 2 : 1 }); if (hi) for (const z of [0.90, 0.06, -0.78]) B.rbox(m * 0.900, 0.505, z, 0.180, 0.040, 0.060, 0.008, K.trim, { seg: 1 }); }
}
function vent(c) {
  if (!c.mid) return; const G = c.HL || c.L, { hi } = c, z0 = 1.960, z1 = 1.640, w = (z) => lerp(0.330, 0.390, (z0 - z) / (z0 - z1)); sheet(G, region(c.hood, z0, z1, 0, w), hi ? 6 : 2, hi ? 5 : 2, K.trim, { off: 0.005 });
  if (hi) for (const v of [0.22, 0.50, 0.78]) { const z = lerp(z0, z1, v); sheet(G, region(c.hood, z + 0.022, z - 0.022, 0.016, (q) => w(q) - 0.020), 4, 1, K.gloss, { off: 0.016 }); }
}

function front(c) {
  const { net, L, hi, mid, f, kit } = c, big = kit.frontBumper === 3, y0 = big ? 0.700 : 0.720;
  const grille = opening(net, 'f', [[0, 0.962], [0.540, 0.962], [0.600, 1.000], [0.622, 1.080]], [[0, 1.286], [0.590, 1.286], [0.622, 1.250]], 0.06);
  const lamp = shape(net, 'f', [[0.640, 1.060], [0.655, 1.026], [0.800, 1.026], [2.480, 1.050, 's'], [2.390, 1.120, 's']], [[0.640, 1.222], [0.655, 1.244], [0.800, 1.248], [2.480, 1.250, 's'], [2.390, 1.140, 's']], hi ? 2 : 1), mouth = opening(net, 'f', [[0, y0], [0.440, y0], [0.480, y0 + 0.020]], [[0, 0.880], [0.440, 0.880], [0.480, 0.860]], 0.05), fog = pill(net, 'f', 0.600, 0.820, 0.740, 0.870, 0.030, 2);
  f.badgeF = null; f.plateF = [0, 0.850, f.frontZ(0, 0.850) + 0.012]; c.hoodFrom = net.S(2.50);
  if (!mid) { patches(c, [[grille, K.trim, 3], [mouth, K.trim, 2], [lamp, K.head, 3, 0.02]]); return; }
  hole(c, grille, 0.075, { edge: K.gloss, back: K.trim, r: 0.020 });
  // barra larga no meio da grade com o nome e três luzes âmbar em cima
  bars(c, 'f', 0, (y) => (y < 1.01 ? 0.560 : 0.605), hi ? [0.996, 1.034, 1.222, 1.256] : [1.010, 1.240], hi ? 0.012 : 0.022, K.gloss, 0.022); if (hi) for (const x of [0.300, 0.500]) stripe(c, 'f', [[x, 0.972], [x + 0.012, 1.276]], 0.014, K.gloss, 0.024);
  bars(c, 'f', 0, 0.612, [1.130], 0.128, K.gloss, 0.004, PLASTIC);
  for (const x of [0, 0.170]) stripe(c, 'f', x ? [[x - 0.040, 1.240], [x + 0.040, 1.240]] : [[0, 1.240], [0.040, 1.240]], 0.020, K.signal, 0.006, AMBER);
  hole(c, mouth, 0.060, { edge: K.gloss }); bars(c, 'f', 0, 0.450, steps(y0 + 0.024, 0.858, hi ? 4 : 2), hi ? 0.010 : 0.018, K.gloss, 0.024);
  hole(c, fog, 0.045, { edge: K.gloss, back: K.gloss, n: [14, 8] }); block(c, fog, 0.12, 0.46, 0.20, 0.80, K.head, -0.018); block(c, fog, 0.54, 0.88, 0.20, 0.80, K.head, -0.018);
  // farol em C: duas caixas de LED e a luz diurna por fora
  headlamp(c, lamp, [[0.730, 1.166, 0.040, K.chrome, K.head, 0.040], [0.838, 1.166, 0.040, K.chrome, K.head, 0.040]], { depth: 0.060, n: [24, 11] }); block(c, lamp, 0.03, 0.96, 0.86, 0.95, K.head, -0.008); block(c, lamp, 0.03, 0.96, 0.06, 0.17, K.head, -0.008); block(c, lamp, 0.88, 0.955, 0.17, 0.86, K.head, -0.008); block(c, lamp, 0.10, 0.80, 0.24, 0.32, K.signal, -0.014, AMBER);
  c.seams.push(['f', [[0, 1.326], [0.40, 1.326], [0.74, 1.314]], 0.006]);
}

function side(c) {
  const { hi, mid } = c; if (!mid) return; const D = c.D.door; marker(c, 2.330, 2.240, 1.010, 0.016, K.signal, 0.010, AMBER); marker(c, -2.400, -2.500, 1.040, 0.016, K.brake, 0.010);
  // saída de ar atrás da roda da frente
  sideVent(c, [[1.285, 1.000], [1.205, 0.985]], [[1.285, 1.240], [1.205, 1.250]], { depth: 0.035 }); if (!hi) return;
  doorLine(c, 1.318, 1.358, { f: 0.020 }); c.seams.push(['s', [[D.z1 - 0.004, 1.358], [D.z1 - 0.010, 0.74], [D.z1 - 0.070, D.y], [-0.740, D.y], [-0.840, D.y + 0.08], [-0.885, 0.98], [-0.890, 1.356]], 0.006]);
  c.seams.push(['s', [[-0.956, 0.556], [-0.956, 0.92], [-0.956, 1.385]], 0.014]); // vão entre a cabine e a caçamba
  handle(c, D.z1 + 0.255, D.z1 + 0.060, 1.176, 1.221, K.gloss); handle(c, -0.620, -0.815, 1.186, 1.231, K.gloss, c.L);
}

function rear(c) {
  const { net, L, hi, mid, f } = c; f.badgeR = null; f.nameR = [-0.440, 1.030, f.rearZ(0.440, 1.030) - 0.008]; f.plateR = [0, 0.795, f.rearZ(0, 0.795) - 0.010];
  const lamp = shape(net, 'r', [[-2.600, 1.020, 's'], [0.920, 1.000], [0.790, 1.000]], [[-2.600, 1.380, 's'], [0.920, 1.400], [0.790, 1.400]], 1);
  if (!mid) { patches(c, [[lamp, K.brake, 3, 0.02]]); return; }
  { const n = pill(net, 'r', 0.270, 0.0, 0.720, 0.870, 0.02, 2); block(c, n, 0, 1, 0, 1, K.gloss, 0.007); }
  tailLamp(c, lamp, [[0.05, 0.95, 0.04, 0.30, K.brake], [0.05, 0.95, 0.70, 0.96, K.brake], [0.05, 0.42, 0.33, 0.67, K.brake], [0.48, 0.95, 0.33, 0.48, K.reverse, CLEAR], [0.48, 0.95, 0.52, 0.67, K.signal, AMBER]], { depth: 0.022, back: K.gloss });
  // painel preto na tampa da caçamba e a maçaneta
  const g = opening(net, 'r', [[0.730, 1.110], [0.700, 1.090], [0, 1.090]], [[0.730, 1.290], [0.700, 1.310], [0, 1.310]], 0.05); recess(c, L, g, [[0, 0], [0.008, 0.005, K.paint], [0.016, 0.008, K.gloss]], K.gloss, hi ? 14 : 8, { nt: 1 });
  { const h = pill(net, 'r', 0.120, 0.0, 1.345, 1.392, 0.02, 2); block(c, h, 0, 1, 0, 1, K.trim, 0.006); }
  c.seams.push(['r', [[0.765, 1.436], [0.765, 1.20], [0.765, 0.945]], 0.008], ['r', [[0.765, 0.945], [0.40, 0.945], [0, 0.945]], 0.008]);
}
