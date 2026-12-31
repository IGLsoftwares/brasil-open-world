/**
 * Ferrari LaFerrari — ficha de desenho em tamanho real: 4,702 m × 1,992 m × 1,116 m, entre-eixos de 2,650 m.
 * Desenhada do zero em curvas de medida: ponta do bico solta sobre a boca, para-lamas altos, cabine em gota com teto e
 * colunas pretos, tomada de ar funda atrás da porta, traseira aberta com uma lanterna redonda por lado e quatro escapes.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, panel, span, sweep } from './Surface.js';
import { cutout, smooth, recess, patches, stripe, lens, handle } from './Detail.js';
import { body, cabin } from './Form.js';
import { sideVent, fins } from './Aero.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };

const F = {
  side: {
    z: [1.74, 1.54, 1.325, 1.11, 0.91, 0.54, 0.06, -0.40, -0.74, -0.98, -1.16, -1.325, -1.51, -1.72],
    w: [[1.74, 0.918], [1.325, 0.968], [0.95, 0.940], [0.45, 0.902], [-0.25, 0.912], [-0.80, 0.968], [-1.20, 0.994], [-1.45, 0.994], [-1.72, 0.956]],
    yw: [[1.74, 0.540], [1.325, 0.630], [0.92, 0.640], [0.40, 0.655], [-0.30, 0.700], [-0.80, 0.752], [-1.30, 0.780], [-1.72, 0.764]],
    xt: [[1.74, 0.600], [1.325, 0.640], [0.91, 0.686], [0.52, 0.706], [0.06, 0.712], [-0.40, 0.698], [-0.74, 0.676], [-0.98, 0.660], [-1.325, 0.634], [-1.72, 0.600]],
    yt: [[1.74, 0.634], [1.325, 0.724], [0.91, 0.764], [0.52, 0.788], [0.06, 0.808], [-0.40, 0.832], [-0.74, 0.852], [-0.98, 0.868], [-1.325, 0.888], [-1.72, 0.892]],
    sill: [[1.74, 0.112], [0.90, 0.098], [-0.90, 0.098], [-1.72, 0.170]], tuck: 0.040, waist: [[1.28, 0.004], [0.86, 0.036], [0.30, 0.064], [-0.35, 0.062], [-0.86, 0.014], [-1.28, 0.004]],
    hump: [[1.70, 0.022], [1.30, 0.058], [0.95, 0.032], [0.45, 0.008], [-0.60, 0.008], [-1.10, 0.036], [-1.40, 0.040], [-1.72, 0.018]],
  },
  nose: { prof: [[0.108, 2.270], [0.122, 2.374], [0.190, 2.386], [0.285, 2.404], [0.372, 2.425], [0.436, 2.404], [0.492, 2.320], [0.538, 2.190], [0.580, 2.040]], xs: [0, 0.28, 0.57, 0.796, 0.882], bow: [0, 0.040, 0.132, 0.262, 0.420] },
  tail: { prof: [[0.262, -2.040], [0.284, -2.130], [0.390, -2.186], [0.510, -2.234], [0.620, -2.258], [0.725, -2.264], [0.815, -2.258], [0.884, -2.277], [0.902, -2.150]], xs: [0, 0.31, 0.62, 0.836, 0.918], bow: [0, 0.016, 0.066, 0.170, 0.316] },
};
const CABIN = cabin(F, [
  [0, 0.768, 1.180, 0, 1.068, 0.222], [0.358, 0.766, 1.148, 0.296, 1.064, 0.204], [0.590, 0.770, 1.030, 0.452, 1.052, 0.144], [0.676, 0.780, 0.880, 0.526, 1.034, 0.062],
  [0.600, 0.550, 1.028, -0.040], [0.150, 0.558, 1.032, -0.190], [-0.300, 0.544, 1.022, -0.380], [-0.680, 0.502, 1.000, -0.545], [-1.090, 0.446, 0.968, -0.680],
  [0.586, 0.890, -1.400, 0.386, 0.966, -0.750], [0.362, 0.899, -1.660, 0.266, 0.976, -0.792], [0, 0.902, -1.730, 0, 0.986, -0.808],
]);

export const laferrari = {
  midEngine: true, pillarK: K.gloss, roofK: K.gloss,
  crease: { t: { 1: 0.4, 4: 0.40, 7: 0.28 }, s: { 3: 0.25, 20: 0.35 } },
  arch: 0.368, rearArch: [0.392, 0.352], archLip: 0.7, archTop: true, flare: 0.062, flareTop: 6, dashIn: true, cowlZ: 1.055, deckZ: -1.405, bayZ: -0.86, beltY: 0.806, sillY: 0.098, xF: 0.80, xR: 0.83, lowR: 0.26, tipR: 0.040, deckW: 0.66,
  side: { z0: 1.69, z1: -1.67 }, door: { z0: 0.840, z1: -0.480, y: 0.190 }, roofPeak: [0.40, 1.113],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.5, C0: 7.75, C1: 9.32, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'laferrari', rim: 0.762, spokes: 5, fork: 0.16, arm: 1.30, dish: 0.044, disc: 0.88, inset: 0.022, face0: [0.030, 0.031, 0.034, 0.30, 0.7], edge0: [0.34, 0.345, 0.36, 0.28, 0.85] },
  shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.30, 0.018, 0.016],
  lip: { y: 0.122, x: 0.72, stock: [0.014, 0.104, 0.014, K.gloss, 1.00] }, sill: [0.028, 0.066, K.gloss],
  exhaust: [[0.470, 0.448, -2.150], [0.372, 0.448, -2.166]],
  mirror: { x: 0.985, y: 0.915, z: 0.610, w: 0.190, h: 0.092, d: 0.120, fx: 0.740, fy: 0.790, fz: 0.660, kind: K.gloss, k: 0.36 },
  /** Capô com a saída de ar da boca marcada de cada lado de uma quilha central. */
  hood: { s: 2.0, zc: 0.905, gap: 0.042, crown: 0.012, relief: (x, z, u) => { const w = lerp(0.060, 0.200, clamp((2.06 - z) / 1.05, 0, 1)), o = lerp(0.340, 0.520, clamp((2.06 - z) / 1.05, 0, 1)); return sm(0, 0.10, 1 - u) * (-0.026 * sm(2.12, 1.86, z) * sm(1.12, 1.46, z) * sm(w - 0.02, w + 0.05, x) * (1 - sm(o - 0.05, o + 0.03, x)) + 0.008 * sm(1.90, 1.40, z) * (1 - sm(o, o + 0.07, x))); } },
  deck: { z: -1.405, hug: 40, s: 9.00, sr: 20.0, crown: 0.0, bay: 0.20, relief: (x, z, u, v) => 0.018 * sm(0.60, 1, v) * (1 - u ** 6) },
  net: (kit) => body(F, 1.325, kit), cabin: () => CABIN,
  window: () => ({ lo: (s) => lerp(0.10, 0.70, sm(6.7, 7.75, s)), hi: (s) => (s < 5.6 ? 2.78 : lerp(2.78, 0.88, ((s - 5.6) / 2.15) ** 1.3)), knots: [5.6, 6.1, 6.6, 7.1], frame: 0.10, band: 0.10 }),
  details(c) { front(c); side(c); rear(c); glass(c); },
  wing() {},
  /** Saídas de ar do capô e rampa do difusor, que liga o assoalho às aletas. */
  extras(c) {
    const { B, hi, mid, kit, f } = c; if (!mid || kit.rearBumper) return; const n = hi ? 8 : 3, z1 = f.rearZ(0, 0.32) + 0.010;
    B.grid(n, 2, (i, j) => { const t = i / n; return [[-0.70, 0, 0.70][j], 0.140 + 0.165 * t ** 1.5, lerp(-1.74, z1, t)]; }, K.gloss, { ref: [0, 1.0, -1.9] });
  },
};

function front(c) {
  const { net, L, hi, mid, f, kit, GL, B } = c, y0 = kit.frontBumper === 3 ? 0.142 : 0.156;
  // boca larga: baixa no meio, por baixo da ponta do bico, e alta dos dois lados
  const mouth = opening(net, 'f', [[0, y0], [0.520, y0], [0.690, y0 + 0.012], [0.760, y0 + 0.070]], [[0, 0.232], [0.100, 0.240], [0.210, 0.318], [0.360, 0.352], [0.600, 0.372], [0.760, 0.380]], 0.05);
  // farol em lâmina: em pé na quina do para-choque e deitado pelo para-lama
  const q = hi ? 3 : 2, lamp = cutout(smooth([[3.05, 8.30], [3.70, 8.55], [4.70, 9.30], [5.80, 10.00], [7.00, 10.70], [8.00, 11.50]], q), smooth([[3.05, 8.30], [3.35, 9.70], [4.10, 10.85], [5.20, 11.65], [6.60, 12.05], [8.00, 11.50]], q));
  { const t = net.ty(0, 0.484), p = net.p(0, t), n = net.n(0, t); f.badgeF = [0, p[1] + n[1] * 0.006, p[2] + n[2] * 0.006]; f.badgeTilt = Math.asin(n[1]); f.badgeScale = 0.75; } f.plateF = [0, 0.196, f.frontZ(0, 0.196) + 0.014]; c.hoodFrom = net.S(3.0);
  if (!mid) { patches(c, [[mouth, K.trim, 6], [lamp, K.head, 4, 0.02]]); f.badgeF = null; return; }
  recess(c, L, mouth, [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.016, K.gloss], [0.020, 0.11, K.trim]], K.trim, hi ? 26 : 12); const IN = (h, v) => (s) => lerp(h.lo(s), h.hi(s), v);
  for (const v of hi ? [0.30, 0.52, 0.74] : [0.50]) panel(L, net, span(lerp(mouth.a, mouth.b, 0.16), lerp(mouth.a, mouth.b, 0.97), hi ? 12 : 6), IN(mouth, v), IN(mouth, v + 0.03), 1, K.gloss, { off: -0.055 });
  // haste no meio e asa preta que passa por baixo do bico
  stripe(c, 'f', [[0, y0 + 0.004], [0, 0.236]], 0.050, K.gloss, 0.004); stripe(c, 'f', [[0.735, 0.262], [0.560, 0.236], [0.300, 0.214], [0, 0.206]], 0.018, K.gloss, 0.012); if (hi) stripe(c, 'f', [[0.470, y0 + 0.004], [0.500, 0.360]], 0.012, K.gloss, -0.004);
  recess(c, L, lamp, [[0, 0], [0.003, 0.003, K.paint], [0.006, 0.010, K.gloss], [0.010, 0.036, K.gloss]], K.gloss, hi ? 26 : 12);
  const at = (u, v) => { const g = lerp(lamp.a, lamp.b, u); return [g, lerp(lamp.lo(g), lamp.hi(g), v)]; }, led = (P, w, k, d) => sweep(L, net, { pts: P.map(([u, v]) => at(u, v)), open: true, noSnap: true }, [[-w / 2, d], [w / 2, d, k]]);
  for (const [u, v] of [[0.27, 0.46], [0.46, 0.46]]) { const r = 0.028; lens(L, net, at(u, v), 0.036, hi ? [[0, r * 1.10], [0.028, r * 1.10], [0.032, r], [0.020, r * 0.78], [0.028, r * 0.45], [0.032, 0.001]] : [[0.020, r], [0.032, r * 0.7], [0.030, 0.001]], hi ? [K.gloss, K.chrome, K.head, K.chrome, K.head] : [K.chrome, K.head], hi ? 18 : 8, [0.4, 0.3]); }
  led([[0.05, 0.80], [0.12, 0.86], [0.24, 0.88], [0.40, 0.88], [0.58, 0.88], [0.76, 0.86], [0.90, 0.76]], hi ? 0.012 : 0.018, K.head, 0.012); led([[0.62, 0.42], [0.74, 0.44], [0.86, 0.48]], 0.010, K.signal, 0.012);
  panel(GL, net, span(lamp.a, lamp.b, hi ? 18 : 8, false, lamp.knots), lamp.lo, lamp.hi, hi ? 3 : 1, K.glass, { off: -0.0005 });
  // saídas de ar no fundo do capô, dos dois lados da quilha
  if (c.hood) { const n = hi ? 6 : 3, P = (i, j) => { const x0 = lerp(0.130, 0.430, i / n), z = 1.935 - 0.070 * (x0 - 0.130) / 0.300 - (j ? 0.115 * Math.sin(Math.PI * lerp(0.12, 0.95, i / n)) ** 0.5 : 0), p = c.hood(x0 / Math.max(1e-6, c.hood(1, clamp((2.04 - z) / 1.14, 0, 1))[0]), clamp((2.04 - z) / 1.14, 0, 1)); return [p[0], p[1] + 0.004, p[2]]; }; L.grid(n, 1, P, K.trim, { mirror: true, ref: [0, 0, 1.8] }); }
}

function side(c) {
  const { net, hi, mid, D, L } = c, d = D.door, S = c.seams;
  // tomada de ar funda entre a porta e a roda de trás e a entrada em cima do ombro
  const at = (z, t) => [net.sz(z, t), t], w = cutout([at(-0.900, 13.30), at(-1.030, 12.10), at(-1.160, 11.80)], [at(-0.900, 13.40), at(-1.030, 13.90), at(-1.160, 14.00)]);
  if (!mid) { patches(c, [[w, K.trim, 2, 0.012]]); sideVent(c, [[-0.520, 0.210], [-0.700, 0.180], [-0.860, 0.180]], [[-0.520, 0.230], [-0.700, 0.420], [-0.860, 0.520]]); return; }
  recess(c, L, w, [[0, 0], [0.004, 0.003, K.paint], [0.009, 0.012, K.gloss], [0.014, 0.045, K.trim]], K.trim, hi ? 12 : 7);
  sideVent(c, [[-0.520, 0.210], [-0.700, 0.176], [-0.880, 0.176]], [[-0.520, 0.232], [-0.700, 0.440], [-0.880, 0.560]], { depth: 0.075 });
  sideVent(c, [[0.930, 0.190], [0.880, 0.186]], [[0.930, 0.470], [0.880, 0.500]], { depth: 0.045 }); // saída de ar da roda da frente
  if (!hi) return; S.push(['s', [[d.z0, 0.750], [d.z0 + 0.006, 0.58], [d.z0 - 0.02, 0.32], [d.z0 - 0.10, d.y], [d.z1 + 0.16, d.y], [d.z1 + 0.05, 0.34], [d.z1, 0.56], [d.z1 + 0.01, 0.838]], 0.006]);
  handle(c, d.z1 + 0.200, d.z1 + 0.040, 0.700, 0.730); S.push(['s', [[1.740, 0.38], [1.82, 0.40], [1.90, 0.42]], 0.005], ['s', [[-1.70, 0.48], [-1.80, 0.52], [-1.88, 0.54]], 0.005]);
}

function rear(c) {
  const { net, L, hi, mid, f, kit } = c;
  // painel preto de ponta a ponta com a lanterna redonda, tela embaixo com os escapes e o difusor
  const mesh = opening(net, 'r', [[0.872, 0.742], [0.820, 0.704], [0.500, 0.690], [0, 0.690]], [[0.872, 0.800], [0.830, 0.836], [0.500, 0.848], [0, 0.852]], 0.05), dif = opening(net, 'r', [[0.820, 0.400], [0.770, 0.306], [0, 0.298]], [[0.820, 0.430], [0.700, 0.510], [0.420, 0.524], [0, 0.512]], 0.05);
  f.plateR = [0, 0.604, f.rearZ(0, 0.604) - 0.008]; if (!mid) { patches(c, [[mesh, K.trim, 4, 0.012], [dif, K.trim, 4, 0.014]]); stripe(c, 'r', [[0.780, 0.772], [0.660, 0.772]], 0.120, K.brake, -0.026); return; }
  recess(c, L, mesh, [[0, 0], [0.004, 0.004, K.paint], [0.010, 0.014, K.gloss], [0.016, 0.050, K.trim]], K.trim, hi ? 24 : 12);
  if (hi) { for (const y of [0.722, 0.754, 0.786, 0.818]) stripe(c, 'r', [[0.600, y], [0, y]], 0.006, K.gloss, 0.030); for (const x of [0.12, 0.28, 0.44]) stripe(c, 'r', [[x, 0.698], [x, 0.844]], 0.006, K.gloss, 0.031); }
  { const r = 0.064; lens(L, net, net.loc('r', 0.716, 0.770), 0.044, hi ? [[0, r * 1.05], [0.044, r * 1.05], [0.052, r], [0.054, r * 0.86], [0.050, r * 0.58], [0.040, r * 0.54], [0.042, r * 0.40], [0.040, r * 0.30], [0.041, 0.001]] : [[0, r], [0.050, r], [0.054, r * 0.60], [0.044, r * 0.40], [0.045, 0.001]], hi ? [K.gloss, K.gloss, K.brake, K.brake, K.gloss, K.signal, K.gloss, K.gloss] : [K.gloss, K.brake, K.signal, K.gloss], hi ? 28 : 12, [0.30, 0], true); }
  recess(c, L, dif, [[0, 0], [0.006, 0.006, K.paint], [0.014, 0.016, K.gloss], [0.022, 0.070, K.trim]], K.trim, hi ? 24 : 12); if (hi) for (const y of [0.340, 0.385, 0.490]) stripe(c, 'r', [[0.68, y], [0, y]], 0.006, K.gloss, 0.045);
  stripe(c, 'r', [[0.055, 0.335], [0, 0.335]], 0.026, K.reverse, 0.010); f.nameR = [-0.420, 0.604, f.rearZ(0.420, 0.604) - 0.014]; f.badgeR = null;
  c.seams.push(['r', [[0.850, 0.640], [0.560, 0.548], [0, 0.540]], 0.005]); if (!kit.rearBumper) fins(c, [0.160, 0.320, 0.480, 0.640], 0.150, 0.190, 0.26, 0.010);
}

/** Vidro sobre o motor: aletas de ventilação e a borracha que fecha a emenda com a tampa. */
function glass(c) {
  const { L, cab, hi, mid } = c, C = c.D.cabS, gI = cab.I; if (!mid) return; const n = hi ? 8 : 4;
  for (const t of hi ? [0.32, 0.52] : [0.42]) panel(L, cab, span(C.C1 + 0.14, gI, n), t, t + 0.10, 1, K.gloss, { off: 0.004 });
  { const S = span(8.96, gI, hi ? 22 : 8); L.grid(S.length - 1, 1, (i, j) => { const p = cab.p(S[i], 0); return [p[0], p[1] + (j ? -0.030 : 0.002), p[2] + (j ? 0.006 : 0)]; }, K.gloss, { ref: [0, 0.9, -1.0] }); }
}
