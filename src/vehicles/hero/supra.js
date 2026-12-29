/**
 * Toyota Supra (geração A80) preparado — desenhado do zero em curvas de medida, com o tamanho e o visual do Supra do
 * repositório indicado pelo autor: 4,50 m × 1,85 m × 1,24 m, entre-eixos de 2,527 m. Para-choque aberto com intercooler,
 * lâmina e abas pretas, capô com janela escura, quatro lanternas redondas de cada lado e aerofólio curto na tampa.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, panel, span, sweep, sheet } from './Surface.js';
import { smooth, pill, recess, stripe, lens, patches, handle, badge, region, splitter } from './Detail.js';
import { body, cabin } from './Form.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };

const F = {
  side: {
    z: [1.60, 1.44, 1.264, 1.08, 0.88, 0.52, 0.08, -0.36, -0.70, -0.92, -1.10, -1.28, -1.50, -1.72],
    w: [[1.60, 0.888], [1.264, 0.912], [0.95, 0.898], [0.45, 0.886], [-0.30, 0.892], [-0.75, 0.908], [-1.12, 0.930], [-1.35, 0.928], [-1.72, 0.894]],
    yw: [[1.60, 0.600], [1.264, 0.690], [0.90, 0.715], [0, 0.755], [-0.70, 0.785], [-1.25, 0.785], [-1.72, 0.735]],
    xt: [[1.60, 0.610], [1.264, 0.630], [0.88, 0.665], [0.52, 0.705], [0.08, 0.732], [-0.36, 0.738], [-0.70, 0.735], [-1.00, 0.712], [-1.28, 0.683], [-1.72, 0.625]],
    yt: [[1.60, 0.745], [1.264, 0.802], [0.88, 0.835], [0.52, 0.858], [0.08, 0.872], [-0.36, 0.880], [-0.70, 0.888], [-1.00, 0.903], [-1.30, 0.925], [-1.72, 0.940]],
    sill: [[1.60, 0.165], [0.90, 0.150], [-0.90, 0.150], [-1.72, 0.215]], tuck: 0.040, waist: [[1.40, 0.012], [0.45, 0.030], [-0.50, 0.032], [-1.20, 0.008]],
  },
  nose: { prof: [[0.170, 2.060], [0.186, 2.140], [0.275, 2.170], [0.385, 2.185], [0.485, 2.205], [0.552, 2.204], [0.612, 2.138], [0.652, 2.040], [0.688, 1.925]], xs: [0, 0.28, 0.55, 0.765, 0.852], bow: [0, 0.022, 0.110, 0.250, 0.405] },
  tail: { prof: [[0.300, -2.170], [0.320, -2.240], [0.410, -2.282], [0.520, -2.296], [0.655, -2.290], [0.742, -2.242], [0.800, -2.180], [0.866, -2.150], [0.908, -2.040]], xs: [0, 0.29, 0.57, 0.775, 0.868], bow: [0, 0.018, 0.090, 0.215, 0.400] },
};
const CABIN = cabin(F, [
  [0, 0.893, 0.665, 0, 1.196, 0.030], [0.350, 0.891, 0.642, 0.305, 1.191, 0.022], [0.605, 0.884, 0.560, 0.490, 1.178, -0.006], [0.694, 0.872, 0.450, 0.568, 1.160, -0.050],
  [0.245, 0.603, 1.156, -0.140], [-0.090, 0.620, 1.170, -0.345], [-0.500, 0.612, 1.162, -0.640], [-0.900, 0.585, 1.142, -0.870], [-1.260, 0.545, 1.122, -0.985],
  [0.605, 0.950, -1.540, 0.505, 1.128, -1.040], [0.430, 0.968, -1.790, 0.340, 1.150, -1.012], [0, 0.976, -1.860, 0, 1.163, -1.000],
]);

export const supra = {
  crease: { t: { 1: 0.5, 5: 0.25, 7: 0.3 }, s: { 20: 0.3 } },
  arch: 0.384, flare: 0.052, cowlZ: 0.560, deckZ: -1.62, beltY: 0.868, sillY: 0.150, xF: 0.77, xR: 0.79, lowR: 0.27, tipR: 0.058, deckW: 0.62,
  side: { z0: 1.55, z1: -1.67 }, door: { z0: 0.56, z1: -0.70, y: 0.300 }, roofPeak: [0.36, 1.237],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.36, C0: 7.34, C1: 9.24, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'supra', rim: 0.735, spokes: 5, fork: 0.055, arm: 1.95, dish: 0.050, plain: true, face0: [0.16, 0.162, 0.17, 0.26, 1], edge0: [0.06, 0.06, 0.066, 0.35, 0.9] },
  shape: { doors: 2, seats: 4, head: 'projector', bench: { dz: 0.74, h: 0.38, lean: 0.34 } }, cover: [0.03, 0.03, 0.035],
  lip: { y: 0.172, x: 0.72 }, sill: [0.042, 0.050, K.gloss],
  exhaust: [[0.530, 0.290, -2.215]], single: true,
  mirror: { x: 0.868, y: 0.920, z: 0.215, w: 0.150, h: 0.098, d: 0.115, fx: 0.752, fy: 0.846, fz: 0.330, kind: K.paint, k: 0.55 },
  hood: {
    s: 2.0, pin: true, bay: 0.22, zc: 0.425, gap: 0.050, crown: 0.010,
    /** Ressalto central que nasce de uma vez perto do bico e segue até o para-brisa. */
    relief: (x, z, u) => { const w = lerp(0.480, 0.330, clamp((z - 0.80) / 0.82, 0, 1)); return 0.028 * sm(0, 0.10, 1 - u) * sm(1.735, 1.600, z) * (1 - sm(w - 0.005, w + 0.120, x)); },
  },
  deck: { z: -1.60, s: 9.12, sr: 20.0, crown: 0.0, relief: () => 0 },
  net: (kit) => body(F, 1.264, kit), cabin: () => CABIN,
  /** Vidro lateral que termina em curva fechada, depois da coluna da porta. */
  window: () => ({ lo: (s) => { const u = clamp((s - 6.70) / 0.64, 0, 1); return lerp(1.02, 0.1, (1 - u ** 2.2) ** 0.6); }, hi: (s) => { const u = clamp((s - 6.05) / 1.29, 0, 1); return lerp(1.02, 2.80, (1 - u ** 1.9) ** 0.72); }, knots: [6.5, 6.7, 6.86, 7.0, 7.1, 7.18, 7.25, 7.30], frame: 0.13, band: 0.1 }),

  details(c) { front(c); side(c); rear(c); },
  /** Aerofólio curto: nasce na tampa e sobe até uma ponta fina; por trás é preto. */
  wing(c) {
    const { B, hi, mid } = c, W = 0.655, n = hi ? 22 : 8, e = (x) => Math.abs(x / W), top = (x) => 1.018 - 0.085 * e(x) ** 3, zt = (x) => -2.212 + 0.150 * e(x) ** 2.4, d = c.deck, on = (x, v) => { const p = d(clamp(Math.abs(x) / d(1, v)[0], 0, 1), v); return [x, p[1], p[2]]; };
    const row = (x) => { const a = on(x, 0.40), m = on(x, 0.60), b = on(x, 0.94); return [[x, a[1] - 0.004, a[2]], [x, a[1] + 0.008, a[2] - 0.012], [x, Math.max(m[1] + 0.012, lerp(a[1], top(x), 0.42)), m[2]], [x, lerp(m[1], top(x), 0.52) + 0.004, lerp(m[2], zt(x), 0.60)], [x, top(x), zt(x)], [x, top(x) - 0.010, zt(x) - 0.004], [x, lerp(b[1], top(x), 0.35), lerp(b[2], zt(x), 0.15)], [x, b[1] - 0.012, b[2]]]; }, P = Array.from({ length: n + 1 }, (_, i) => row(lerp(-W, W, i / n)));
    for (const [a, b, k] of [[0, 4, K.paint], [4, 7, K.gloss]]) B.grid(n, b - a, (i, j) => P[i][a + j], k, { ref: [0, 0.90, -2.02] });
    if (mid) B.grid(4, 1, (i, j) => { const x = lerp(-0.17, 0.17, i / 4), r = row(x); return [x, lerp(r[7][1], r[5][1], j ? 0.62 : 0.44), lerp(r[6][2], r[5][2], j ? 0.42 : 0.12) - 0.006]; }, K.brake, { ref: [0, 0.95, -1.9] });
  },
  /** Abas de canto do para-choque e aba preta no fim do teto. */
  extras(c) {
    const { B, L, f, hi, mid, kit, aF, Ra } = c; if (mid) sheet(L, c.roof, hi ? 8 : 4, 2, K.gloss, { sub: [0, 0.99, 0.905, 0.995], off: 0.011 }); if (kit.frontBumper) return; splitter(c, 0.134, 0.022, 0.050, aF + Ra + 0.03); if (!mid) return;
    for (const [y0, y1, k] of [[0.345, 0.205, 1], [0.255, 0.175, 0.7]]) { const n = hi ? 9 : 4; B.grid(n, 2, (i, j) => { const t = i / n, z = lerp(aF + Ra + 0.008, aF + Ra + 0.36 * k, t), y = lerp(y0, y1, t ** 0.75), x = f.xSide(Math.min(z, 1.98), y); return [x + [-0.02, 0.060 * k * (1 - 0.5 * t), 0.058 * k * (1 - 0.5 * t)][j], y + [0, 0, 0.012][j], z]; }, K.gloss, { mirror: true, ref: [0, 1.2, 1.2] }); }
  },
};

function front(c) {
  const { net, L, hi, mid, f, kit, GL } = c, big = kit.frontBumper === 3, y0 = big ? 0.225 : 0.243, J = net.J;
  // vão grande do intercooler; ao lado, seta comprida e entrada triangular embaixo dela
  const mouth = opening(net, 'f', [[0, y0], [0.300, y0], [0.365, y0 + 0.030], [0.462, 0.400]], [[0, 0.420], [0.445, 0.420], [0.462, 0.410]], 0.05), sig = pill(net, 'f', 0.525, 0.718, 0.398, 0.462, 0.022, 3), duct = opening(net, 'f', [[0.560, 0.372], [0.605, 0.296], [0.665, 0.284], [0.702, 0.325]], [[0.560, 0.380], [0.702, 0.380]], 0.05);
  const lamp = opening(net, 'f', smooth([[0.306, 0.592], [0.316, 0.562], [0.350, 0.548], [0.500, 0.541], [0.670, 0.545], [0.710, 0.562], [0.724, 0.604]], 3), smooth([[0.306, 0.592], [0.325, 0.622], [0.375, 0.650], [0.480, 0.669], [0.600, 0.676], [0.680, 0.670], [0.712, 0.648], [0.724, 0.604]], 3), 0.05);
  badge(c, 0.606); f.plateF = [0, 0.342, f.frontZ(0, 0.342) + 0.014]; badge(c, 0.850, true);
  if (!mid) { patches(c, [[mouth, K.trim, 4], [duct, K.trim, 1], [sig, K.signal, 2], [lamp, K.head, 5, 0.02]]); f.badgeF = null; return; }
  recess(c, L, mouth, [[0, 0], [0.006, 0.004, K.paint], [0.030, 0.060, K.paint], [0.036, 0.130, K.trim]], K.trim, hi ? 22 : 10); { const n = hi ? 11 : 5; for (let k = 0; k < n; k++) stripe(c, 'f', [[0, lerp(y0 + 0.018, 0.400, k / (n - 1))], [0.298, lerp(y0 + 0.018, 0.400, k / (n - 1))]], hi ? 0.0085 : 0.016, K.chrome, 0.085); }
  recess(c, L, duct, [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.075, K.trim]], K.trim, hi ? 12 : 6, { nt: 1 }); recess(c, L, sig, [[0, 0], [0.004, 0.005, K.gloss], [0.010, 0.012, K.chrome]], K.chrome, hi ? 12 : 7, { nt: 1 });
  { const s = (u) => lerp(sig.a, sig.b, u), v = (k) => (q) => lerp(sig.lo(q), sig.hi(q), k); panel(L, net, span(s(0.20), s(0.80), hi ? 6 : 3), v(0.18), v(0.82), hi ? 2 : 1, K.signal, { off: -0.002 }); }
  // farol de cantos redondos: três canhões do menor (fora) ao maior (dentro), sob lente única
  recess(c, L, lamp, [[0, 0], [0.003, 0.003, K.paint], [0.008, 0.010, K.gloss], [0.015, 0.050, K.gloss]], K.gloss, hi ? 34 : 16, { m: hi ? 22 : 11 });
  const seg = hi ? 22 : 10; for (const [x, y, r, k] of [[0.398, 0.602, 0.060, K.chrome], [0.528, 0.600, 0.043, K.gloss], [0.630, 0.596, 0.037, K.gloss]]) lens(L, net, net.loc('f', x, y), 0.034, [[-0.020, r * 1.06], [0.012, r * 1.06], [0.017, r * 0.97], [0.002, r * 0.80], [0.010, r * 0.55], [0.017, r * 0.28], [0.019, 0.001]], [K.gloss, K.chrome, k, K.head, K.head, K.head], seg, [0.35, 0.2]);
  panel(GL, net, span(lamp.a, lamp.b, hi ? 24 : 12, false, lamp.knots), lamp.lo, lamp.hi, hi ? 3 : 1, K.glass, { off: 0.0015 });
  c.hoodFrom = net.S(2.55); c.seams.push(['f', [[0, 0.652], [0.22, 0.650], [0.352, 0.640]], 0.005], ['f', [[0, 0.520], [0.45, 0.521], [0.72, 0.528], [1.72, 0.545, 's'], [1.655, 0.556, 's']], 0.005], ['st', [0, 0.25, 0.5, 0.75, 1].map((k) => [c.hoodFrom, lerp(J - 0.02, lamp.hi(c.hoodFrom), k)]), 0.005]);
  // janela escura do capô e as duas saídas de ar
  const G = c.HL || L; sheet(G, region(c.hood, 1.520, 0.72, 0, (z) => lerp(0.415, 0.268, clamp((z - 0.80) / 0.72, 0, 1))), hi ? 6 : 3, hi ? 8 : 4, K.gloss, { off: 0.006 });
  sheet(G, region(c.hood, 1.170, 1.105, 0.490, 0.625), 3, 1, K.trim, { off: 0.004 }); if (hi) { const e = region(c.hood, 1.105, 0.93, 0.480, 0.635); G.grid(6, 5, (i, j) => { const p = e(i / 6, j / 5), k = Math.sin(Math.PI * clamp(i / 6, 0.02, 0.98)) ** 0.4 * (1 - j / 5) ** 1.4; return [p[0], p[1] + 0.002 + 0.022 * k, p[2]]; }, K.paint, { ref: [0.55, 0.5, 1.0] }); }
}

function side(c) {
  const { net, L, hi, mid } = c; if (!mid) return; const D = c.D.door, S = c.seams;
  recess(c, L, pill(net, 's', -0.752, -0.822, 0.352, 0.462, 0.035, hi ? 4 : 2), [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.055, K.trim]], K.trim, hi ? 12 : 7, { nt: 1 }); // entrada de ar dos freios de trás
  for (const [a, b, y, k] of [[1.745, 1.625, 0.455, K.head], [-1.795, -1.950, 0.520, K.brake]]) recess(c, L, pill(net, 's', a, b, y - 0.021, y + 0.021, 0.012, 2), [[0, 0], [0.003, 0.004, K.gloss]], k, hi ? 8 : 5, { nt: 1 });
  if (!hi) return;
  S.push(['s', [[D.z0 - 0.02, 0.860], [D.z0 + 0.035, 0.72], [D.z0 + 0.040, 0.48], [D.z0 - 0.02, 0.330], [D.z0 - 0.07, D.y], [D.z1 + 0.13, D.y], [D.z1 + 0.07, 0.330], [D.z1 - 0.01, 0.56], [D.z1 - 0.045, 0.76], [D.z1 - 0.025, 0.884]], 0.006]);
  S.push(['s', [[-0.73, 0.530], [-0.86, 0.530]], 0.004]);
  // degrau da parte de baixo, que sobe em curva até a entrada de ar
  { const P = smooth([[0.84, 0.236], [0.20, 0.244], [-0.35, 0.262], [-0.62, 0.290], [-0.755, 0.340]], 4).map(([z, y]) => net.loc('s', z, y)); sweep(L, net, { pts: P, open: true, noSnap: true }, [[-0.016, -0.0005], [-0.002, 0.010, K.paint], [0.004, 0.010, K.trim], [0.007, -0.0005, K.paint]]); }
  handle(c, -0.415, -0.610, 0.728, 0.775);
}

function rear(c) {
  const { net, L, hi, mid, f, GL } = c, I = net.I, X = [[0.552, K.signal], [0.458, K.brake], [0.364, K.brake], [0.270, K.reverse]], ym = 0.808; f.plateR = [0, 0.585, f.rearZ(0, 0.585) - 0.010]; f.nameR = [-0.42, 0.700, f.rearZ(0.42, 0.700) - 0.014]; f.nameLean = 0.004;
  if (!mid) { const s0 = net.sx(0.65, net.T(6), true), s1 = net.sx(0.19, net.T(6), true); panel(L, net, span(s0, s1, 3), (s) => net.ty(s, 0.756), (s) => net.ty(s, 0.860), 1, K.gloss, { off: 0.012 }); for (const [x, k] of X) { const s = net.sx(x, net.T(6), true); panel(L, net, span(s - 0.10, s + 0.10, 1), (q) => net.ty(q, 0.772), (q) => net.ty(q, 0.846), 1, k, { off: 0.022 }); } panel(L, net, span(net.sx(0.76, net.T(2), true), I, 4), 0, (s) => net.ty(s, 0.375), 1, K.trim, { off: 0.016 }); return; }
  // conjunto escuro com quatro lentes redondas de cada lado
  const g = pill(net, 'r', 0.655, 0.190, ym - 0.054, ym + 0.054, 0.046, hi ? 4 : 3); recess(c, L, g, [[0, 0], [0.004, 0.004, K.paint], [0.009, 0.010, K.gloss], [0.014, 0.040, K.gloss]], K.gloss, hi ? 30 : 14, { m: hi ? 18 : 9 });
  for (const [x, k] of X) { const r = 0.044; lens(L, net, net.loc('r', x, ym - 0.002), 0.036, [[-0.012, r * 1.10], [0.016, r * 1.10], [0.020, r * 1.0], [0.012, r * 0.92], [0.020, r * 0.55], [0.022, 0.001]], [K.gloss, K.chrome, K.gloss, k, k], hi ? 22 : 10, [0.35, 0.3], true); }
  panel(GL, net, span(g.a, g.b, hi ? 18 : 9, false, g.knots), g.lo, g.hi, hi ? 3 : 1, K.glass, { off: 0.001 });
  c.seams.push(['r', [[0.78, 0.735], [0.55, 0.738], [0, 0.738]], 0.006], ['s', [[-1.62, 0.532], [-1.76, 0.545]], 0.004]);
  // nicho da placa e barra preta de baixo
  { const n = opening(net, 'r', [[0.372, 0.520], [0.340, 0.505], [0, 0.505]], [[0.372, 0.530], [0.300, 0.665], [0, 0.668]], 0.05); recess(c, L, n, [[0, 0], [0.005, 0.004, K.paint], [0.016, 0.024, K.paint]], K.paint, hi ? 12 : 7, { nt: 1 }); f.plateR = [0, 0.588, f.rearZ(0, 0.588) + 0.012]; }
  panel(L, net, span(net.sx(0.80, net.T(1), true), I, hi ? 12 : 6), 0, (s) => net.ty(s, 0.378), hi ? 3 : 2, K.trim, { off: 0.006 });
}
