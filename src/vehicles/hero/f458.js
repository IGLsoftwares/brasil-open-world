/**
 * Ferrari 458 Italia — ficha de desenho em tamanho real: 4,527 m × 1,937 m × 1,213 m, entre-eixos de 2,650 m.
 * Desenhada do zero em curvas de medida: bico baixo com uma boca só, faróis finos que sobem pelo para-lama, janela que
 * fecha em ponta, vidro sobre o V8, quadris altos, uma lanterna redonda de cada lado e três escapes juntos no meio.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, panel, span, sweep } from './Surface.js';
import { cutout, smooth, recess, patches, stripe, lens, handle } from './Detail.js';
import { body, cabin } from './Form.js';
import { sideVent, fins } from './Aero.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };

const F = {
  side: {
    z: [1.70, 1.52, 1.325, 1.11, 0.91, 0.52, 0.06, -0.40, -0.72, -0.94, -1.14, -1.325, -1.51, -1.69],
    w: [[1.70, 0.910], [1.325, 0.952], [0.95, 0.930], [0.45, 0.912], [-0.30, 0.922], [-0.80, 0.950], [-1.20, 0.9675], [-1.42, 0.966], [-1.69, 0.936]],
    yw: [[1.70, 0.560], [1.325, 0.640], [0.92, 0.668], [0.40, 0.705], [-0.30, 0.748], [-0.80, 0.780], [-1.30, 0.792], [-1.69, 0.780]],
    xt: [[1.70, 0.590], [1.325, 0.622], [0.91, 0.680], [0.52, 0.722], [0.06, 0.742], [-0.40, 0.735], [-0.72, 0.712], [-0.94, 0.690], [-1.325, 0.640], [-1.69, 0.600]],
    yt: [[1.70, 0.672], [1.325, 0.758], [0.91, 0.806], [0.52, 0.836], [0.06, 0.860], [-0.40, 0.886], [-0.72, 0.906], [-0.94, 0.920], [-1.325, 0.936], [-1.69, 0.934]],
    sill: [[1.70, 0.120], [0.90, 0.108], [-0.90, 0.108], [-1.69, 0.160]], tuck: 0.036, waist: [[1.28, 0.004], [0.86, 0.030], [0.30, 0.050], [-0.35, 0.052], [-0.86, 0.014], [-1.28, 0.004]],
    hump: [[1.65, 0.016], [1.30, 0.036], [0.95, 0.022], [0.45, 0.006], [-0.60, 0.006], [-1.10, 0.030], [-1.40, 0.030], [-1.69, 0.014]],
  },
  nose: { prof: [[0.118, 2.211], [0.134, 2.323], [0.205, 2.327], [0.300, 2.339], [0.392, 2.356], [0.462, 2.333], [0.524, 2.251], [0.572, 2.133], [0.616, 1.996]], xs: [0, 0.29, 0.58, 0.790, 0.876], bow: [0, 0.022, 0.092, 0.226, 0.390] },
  tail: { prof: [[0.235, -1.950], [0.255, -2.040], [0.370, -2.108], [0.500, -2.158], [0.620, -2.180], [0.735, -2.170], [0.845, -2.148], [0.926, -2.164], [0.944, -2.050]], xs: [0, 0.30, 0.60, 0.815, 0.900], bow: [0, 0.014, 0.062, 0.165, 0.310] },
};
const CABIN = cabin(F, [
  [0, 0.812, 1.110, 0, 1.166, 0.215], [0.370, 0.810, 1.080, 0.315, 1.162, 0.198], [0.608, 0.814, 0.970, 0.480, 1.150, 0.140], [0.694, 0.822, 0.830, 0.556, 1.132, 0.060],
  [0.585, 0.582, 1.126, -0.040], [0.150, 0.592, 1.130, -0.190], [-0.300, 0.580, 1.120, -0.380], [-0.660, 0.540, 1.098, -0.540], [-1.040, 0.486, 1.066, -0.670],
  [0.612, 0.937, -1.335, 0.424, 1.064, -0.735], [0.380, 0.945, -1.580, 0.292, 1.074, -0.775], [0, 0.948, -1.640, 0, 1.084, -0.790],
]);

export const f458 = {
  midEngine: true, pillarK: K.paint,
  crease: { t: { 1: 0.4, 4: 0.40, 7: 0.28 }, s: { 3: 0.25, 20: 0.35 } },
  arch: 0.372, archLip: 0.7, archTop: true, flare: 0.060, flareTop: 6, dashIn: true, cowlZ: 0.985, deckZ: -1.340, bayZ: -0.82, beltY: 0.858, sillY: 0.108, xF: 0.80, xR: 0.82, lowR: 0.25, tipR: 0.044, deckW: 0.66,
  side: { z0: 1.65, z1: -1.64 }, door: { z0: 0.800, z1: -0.500, y: 0.200 }, roofPeak: [0.40, 1.213],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.5, C0: 7.75, C1: 9.32, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'f458', rim: 0.752, spokes: 5, fork: 0.03, arm: 1.45, dish: 0.040, disc: 0.86, inset: 0.022, face0: [0.56, 0.565, 0.58, 0.28, 0.85], edge0: [0.46, 0.465, 0.48, 0.30, 0.85] },
  shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.30, 0.018, 0.016],
  lip: { y: 0.134, x: 0.70, stock: [0.012, 0.116, 0.014, K.gloss, 1.00] }, sill: [0.020, 0.058, K.gloss],
  exhaust: [[-0.108, 0.356, -2.092], [0, 0.366, -2.100], [0.108, 0.356, -2.092]], single: true,
  mirror: { x: 0.985, y: 0.955, z: 0.560, w: 0.200, h: 0.110, d: 0.130, fx: 0.745, fy: 0.842, fz: 0.610, kind: K.paint, k: 0.42 },
  /** Capô liso com a parte do meio saltada, que abre do bico até as colunas. */
  hood: { s: 2.0, zc: 0.835, gap: 0.042, crown: 0.010, relief: (x, z, u) => { const w = lerp(0.140, 0.480, clamp((1.95 - z) / 0.95, 0, 1)); return 0.012 * sm(0, 0.10, 1 - u) * sm(2.02, 1.55, z) * (1 - sm(w - 0.030, w + 0.055, x)); } },
  deck: { z: -1.340, hug: 40, s: 9.00, sr: 20.0, crown: 0.0, bay: 0.20, relief: (x, z, u, v) => 0.014 * sm(0.55, 1, v) * (1 - u ** 6) },
  net: (kit) => body(F, 1.325, kit), cabin: () => CABIN,
  window: () => ({ lo: (s) => lerp(0.10, 0.62, sm(6.9, 7.75, s)), hi: (s) => (s < 5.9 ? 2.78 : lerp(2.78, 0.80, ((s - 5.9) / 1.85) ** 1.3)), knots: [5.9, 6.5, 6.9, 7.3], frame: 0.10, band: 0.10 }),
  details(c) { front(c); side(c); rear(c); glass(c); },
  wing() {},
  /** Rampa do difusor, que liga o assoalho às aletas. */
  extras(c) { const { B, hi, mid, kit, f } = c; if (!mid || kit.rearBumper) return; const n = hi ? 8 : 3, z1 = f.rearZ(0, 0.3) + 0.010; B.grid(n, 2, (i, j) => { const t = i / n; return [[-0.66, 0, 0.66][j], 0.150 + 0.125 * t ** 1.6, lerp(-1.71, z1, t)]; }, K.gloss, { ref: [0, 1.0, -1.9] }); },
};

function front(c) {
  const { net, L, hi, mid, f, kit, GL } = c, y0 = kit.frontBumper === 3 ? 0.150 : 0.166;
  // boca única: larga embaixo, com os cantos subindo; aletas pretas de cada lado do meio
  const mouth = opening(net, 'f', [[0, y0], [0.460, y0], [0.640, y0 + 0.014], [0.724, y0 + 0.074]], [[0, 0.318], [0.300, 0.326], [0.560, 0.352], [0.724, 0.366]], 0.05);
  // farol comprido e fino, marcado direto na malha (volta, altura): nasce no bico e sobe pelo para-lama até perto do eixo
  const lamp = cutout(smooth([[1.825, 10.30], [2.980, 9.92], [4.100, 10.20], [5.600, 10.35], [6.900, 10.60], [7.800, 11.35]], 2), smooth([[1.825, 10.30], [2.700, 11.15], [3.600, 11.62], [4.800, 11.95], [6.000, 12.00], [7.000, 11.80], [7.800, 11.35]], 2));
  { const t = net.ty(0, 0.520), p = net.p(0, t), n = net.n(0, t); f.badgeF = [0, p[1] + n[1] * 0.006, p[2] + n[2] * 0.006]; f.badgeTilt = Math.asin(n[1]); f.badgeScale = 0.8; } f.plateF = [0, 0.244, f.frontZ(0, 0.244) + 0.014];
  if (!mid) { patches(c, [[mouth, K.trim, 6], [lamp, K.head, 4]]); f.badgeF = null; return; }
  recess(c, L, mouth, [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.016, K.gloss], [0.020, 0.10, K.trim]], K.trim, hi ? 26 : 12); const IN = (h, v) => (s) => lerp(h.lo(s), h.hi(s), v);
  for (const v of hi ? [0.20, 0.40, 0.60, 0.80] : [0.35, 0.70]) panel(L, net, span(lerp(mouth.a, mouth.b, 0.01), lerp(mouth.a, mouth.b, 0.97), hi ? 14 : 6), IN(mouth, v), IN(mouth, v + 0.024), 1, K.gloss, { off: -0.05 });
  stripe(c, 'f', [[0.655, 0.236], [0.420, 0.226], [0.270, 0.200], [0.215, y0 + 0.004]], 0.026, K.gloss, 0.010); stripe(c, 'f', [[0.640, 0.292], [0.400, 0.276]], 0.016, K.gloss, 0.020);
  // farol: projetor na frente e a fileira de pontos de luz que sobe pelo para-lama
  recess(c, L, lamp, [[0, 0], [0.003, 0.003, K.paint], [0.006, 0.010, K.gloss], [0.010, 0.036, K.gloss]], K.gloss, hi ? 26 : 12);
  const at = (u, v) => { const q = lerp(lamp.a, lamp.b, u); return [q, lerp(lamp.lo(q), lamp.hi(q), v)]; }, led = (a, b, w, k, d) => sweep(L, net, { pts: (hi ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.5, 1]).map((t) => at(lerp(a[0], b[0], t), lerp(a[1], b[1], t))), open: true, noSnap: true }, [[-w / 2, d], [w / 2, d, k]]);
  { const r = 0.030; lens(L, net, at(0.36, 0.52), 0.036, [[0, r * 1.10], [0.028, r * 1.10], [0.032, r], [0.020, r * 0.78], [0.028, r * 0.45], [0.032, 0.001]], [K.gloss, K.chrome, K.head, K.chrome, K.head], hi ? 20 : 10, [0.4, 0.3]); }
  for (let k = 0; k < (hi ? 7 : 3); k++) { const u = 0.52 + k * (hi ? 0.058 : 0.13); led([u, 0.40], [u + (hi ? 0.034 : 0.08), 0.46], 0.020, K.head, 0.010); } led([0.50, 0.80], [0.88, 0.80], 0.007, K.signal, 0.012); led([0.10, 0.5], [0.24, 0.45], 0.008, K.head, 0.010);
  panel(GL, net, span(lamp.a, lamp.b, hi ? 18 : 8, false, lamp.knots), lamp.lo, lamp.hi, hi ? 3 : 1, K.glass, { off: -0.0005 });
  c.hoodFrom = net.S(3.0); c.seams.push(['f', [[0, 0.560], [0.30, 0.552], [0.480, 0.494]], 0.005]);
}

function side(c) {
  const { net, hi, mid, D } = c, d = D.door, S = c.seams;
  // tomada de ar em cima do ombro, atrás da janela, e saída fina atrás da roda da frente
  const at = (z, t) => [net.sz(z, t), t], w = cutout([at(-0.900, 13.30), at(-1.030, 12.10), at(-1.160, 11.80)], [at(-0.900, 13.40), at(-1.030, 13.90), at(-1.160, 14.00)]);
  if (!mid) { patches(c, [[w, K.trim, 2, 0.012]]); return; } recess(c, c.L, w, [[0, 0], [0.004, 0.003, K.paint], [0.009, 0.012, K.gloss], [0.014, 0.045, K.trim]], K.trim, hi ? 12 : 7);
  sideVent(c, [[-0.660, 0.196], [-0.850, 0.192]], [[-0.660, 0.214], [-0.850, 0.300]], { depth: 0.05 });
  if (!hi) return; S.push(['s', [[d.z0, 0.790], [d.z0 + 0.006, 0.60], [d.z0 - 0.03, 0.32], [d.z0 - 0.12, d.y], [d.z1 + 0.14, d.y], [d.z1 + 0.03, 0.34], [d.z1, 0.60], [d.z1 + 0.01, 0.886]], 0.006]);
  handle(c, d.z1 + 0.200, d.z1 + 0.040, 0.742, 0.776); S.push(['s', [[1.690, 0.40], [1.78, 0.42], [1.87, 0.44]], 0.005], ['s', [[-1.63, 0.50], [-1.72, 0.54], [-1.81, 0.56]], 0.005]);
}

function rear(c) {
  const { net, L, hi, mid, f, kit } = c;
  const vent = opening(net, 'r', [[0.846, 0.770], [0.790, 0.730], [0.560, 0.730], [0.440, 0.780]], [[0.846, 0.822], [0.800, 0.862], [0.560, 0.872], [0.440, 0.862]], 0.05), dif = opening(net, 'r', [[0.800, 0.370], [0.740, 0.275], [0, 0.270]], [[0.800, 0.388], [0.620, 0.432], [0.380, 0.452], [0, 0.452]], 0.05);
  f.plateR = [0, 0.665, f.rearZ(0, 0.665) - 0.008]; if (!mid) { patches(c, [[vent, K.trim, 2, 0.012], [dif, K.trim, 4, 0.014]]); stripe(c, 'r', [[0.740, 0.800], [0.640, 0.800]], 0.110, K.brake, -0.024); return; }
  recess(c, L, vent, [[0, 0], [0.004, 0.004, K.paint], [0.010, 0.014, K.gloss], [0.016, 0.040, K.trim]], K.trim, hi ? 24 : 12); if (hi) for (const y of [0.766, 0.790, 0.814, 0.838]) stripe(c, 'r', [[0.590, y], [0.465, y + 0.004]], 0.005, K.gloss, 0.022);
  // lanterna redonda: aro vermelho em volta do miolo escuro, com o pisca por dentro (a ré fica no difusor)
  { const r = 0.066; lens(L, net, net.loc('r', 0.694, 0.798), 0.040, hi ? [[0, r * 1.05], [0.040, r * 1.05], [0.048, r], [0.050, r * 0.86], [0.046, r * 0.58], [0.036, r * 0.54], [0.038, r * 0.40], [0.036, r * 0.30], [0.037, 0.001]] : [[0, r], [0.046, r], [0.050, r * 0.60], [0.040, r * 0.40], [0.041, 0.001]], hi ? [K.gloss, K.gloss, K.brake, K.brake, K.gloss, K.signal, K.gloss, K.gloss] : [K.gloss, K.brake, K.signal, K.gloss], hi ? 28 : 12, [0.30, 0], true); }
  recess(c, L, dif, [[0, 0], [0.006, 0.006, K.paint], [0.014, 0.016, K.gloss], [0.022, 0.060, K.trim]], K.trim, hi ? 28 : 14); if (hi) for (const y of [0.305, 0.335, 0.365, 0.395, 0.425]) stripe(c, 'r', [[0.66 - Math.max(0, y - 0.39) * 5, y], [0.22, y]], 0.005, K.gloss, 0.040);
  stripe(c, 'r', [[0.050, 0.300], [0, 0.300]], 0.024, K.reverse, 0.010); f.badgeR = [0, 0.850, f.rearZ(0, 0.850) - 0.005]; f.nameR = [-0.330, 0.802, f.rearZ(0.330, 0.802) - 0.016];
  c.seams.push(['r', [[0.800, 0.690], [0.500, 0.560], [0, 0.548]], 0.005], ['r', [[0.430, 0.880], [0, 0.884]], 0.005]); if (!kit.rearBumper) fins(c, [0.200, 0.340, 0.480, 0.620], 0.172, 0.130, 0.24, 0.020);
}

/** Vidro sobre o motor: aletas de ventilação no fim do vidro e a borracha que fecha a emenda com a tampa. */
function glass(c) {
  const { L, cab, hi, mid } = c, C = c.D.cabS, gI = cab.I; if (!mid) return; const n = hi ? 8 : 4;
  for (const t of hi ? [0.32, 0.52] : [0.42]) panel(L, cab, span(C.C1 + 0.14, gI, n), t, t + 0.10, 1, K.gloss, { off: 0.004 });
  { const S = span(8.96, gI, hi ? 22 : 8); L.grid(S.length - 1, 1, (i, j) => { const p = cab.p(S[i], 0); return [p[0], p[1] + (j ? -0.030 : 0.002), p[2] + (j ? 0.006 : 0)]; }, K.gloss, { ref: [0, 0.9, -1.0] }); }
}
