/**
 * Dodge Challenger R/T Scat Pack — desenhado do zero em curvas de medida, com o tamanho e o visual do Challenger do
 * repositório indicado pelo autor (sem as barras de batida e o aerofólio alto): 5,03 m × 1,92 m × 1,47 m, entre-eixos de
 * 2,955 m. Quatro faróis redondos na faixa preta, tomada de ar no capô, faixa lateral larga e lanternas de ponta a ponta.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, outline, panel, span, sweep, sheet } from './Surface.js';
import { pill, recess, stripe, lens, patches, handle, region, splitter } from './Detail.js';
import { body, cabin, curve } from './Form.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };

const F = {
  side: {
    z: [1.84, 1.68, 1.4775, 1.27, 1.05, 0.70, 0.24, -0.20, -0.56, -0.80, -1.04, -1.34, -1.62, -1.92],
    w: [[1.84, 0.945], [1.4775, 0.965], [0.90, 0.962], [0, 0.965], [-0.90, 0.970], [-1.4775, 0.966], [-1.92, 0.940]],
    yw: [[1.84, 0.790], [1.4775, 0.815], [0.60, 0.845], [-0.50, 0.868], [-0.80, 0.905], [-1.10, 0.955], [-1.50, 0.970], [-1.92, 0.965]],
    xt: [[1.84, 0.780], [1.4775, 0.790], [1.05, 0.805], [0.70, 0.842], [0.24, 0.862], [-0.20, 0.868], [-0.56, 0.866], [-0.80, 0.856], [-1.04, 0.838], [-1.34, 0.800], [-1.92, 0.765]],
    yt: [[1.84, 0.918], [1.4775, 0.965], [1.05, 1.000], [0.70, 1.014], [0.24, 1.026], [-0.20, 1.038], [-0.56, 1.055], [-0.80, 1.108], [-1.04, 1.152], [-1.34, 1.166], [-1.62, 1.158], [-1.92, 1.135]],
    sill: [[1.84, 0.235], [1.10, 0.200], [-1.10, 0.212], [-1.92, 0.300]], tuck: 0.030, waist: [[1.4775, 0.004], [0.30, 0.014], [-0.50, 0.014], [-1.4775, 0.004]], cap: [[0.24, 0.62], [0.60, 0.90]],
  },
  nose: { prof: [[0.215, 2.300], [0.235, 2.400], [0.330, 2.462], [0.465, 2.482], [0.600, 2.488], [0.700, 2.478], [0.800, 2.490], [0.842, 2.440], [0.868, 2.300]], xs: [0, 0.30, 0.60, 0.800, 0.905], bow: [0, 0.018, 0.055, 0.115, 0.240], gy: [0, 0.01, 0.03, 0.15, 0.60], gz: [0, 0, 0, 0.12, 0.55] },
  tail: { prof: [[0.300, -2.400], [0.320, -2.480], [0.470, -2.532], [0.640, -2.562], [0.780, -2.558], [0.850, -2.490], [0.980, -2.462], [1.070, -2.445], [1.105, -2.330]], xs: [0, 0.32, 0.63, 0.815, 0.900], bow: [0, 0.008, 0.032, 0.080, 0.215], gy: [0, 0.01, 0.03, 0.15, 0.60], gz: [0, 0, 0, 0.12, 0.55] },
};
const CABIN = cabin(F, [
  [0, 1.050, 1.020, 0, 1.440, 0.275], [0.420, 1.048, 0.985, 0.320, 1.437, 0.262], [0.715, 1.042, 0.875, 0.515, 1.424, 0.222], [0.815, 1.032, 0.725, 0.592, 1.404, 0.150],
  [0.390, 0.624, 1.400, 0.030], [0.000, 0.636, 1.410, -0.180], [-0.420, 0.632, 1.406, -0.520], [-0.800, 0.614, 1.392, -0.800], [-1.240, 0.580, 1.372, -1.010],
  [0.745, 1.174, -1.545, 0.540, 1.388, -1.085], [0.500, 1.186, -1.680, 0.350, 1.410, -1.105], [0, 1.190, -1.715, 0, 1.424, -1.112],
], [0.010, 0.026]);
/** Faixa lateral: bordas de baixo e de cima ao longo do carro. */
const LOW = curve([[2.24, 0.768], [1.90, 0.800], [1.50, 0.822], [0.90, 0.834], [0.40, 0.846], [-0.50, 0.866], [-0.72, 0.896], [-0.98, 0.944], [-1.25, 0.962], [-2.40, 0.962]]), TOP = curve([[2.24, 0.805], [2.05, 0.848], [1.50, 0.905], [0.80, 0.950], [0.10, 0.978], [-0.50, 1.000], [-0.75, 1.050], [-1.00, 1.096], [-1.35, 1.108], [-2.00, 1.082], [-2.40, 1.045]]);

export const challenger = {
  crease: { t: { 5: 0.45, 7: 0.45 }, s: { 3: 0.25, 20: 0.35 } }, topK: K.paint2,
  arch: 0.420, archLip: 0.5, flare: 0.075, cowlZ: 0.930, deckZ: -1.46, beltY: 1.030, sillY: 0.205, xF: 0.83, xR: 0.84, lowR: 0.29, tipR: 0.040, deckW: 0.74,
  side: { z0: 1.78, z1: -1.87 }, door: { z0: 0.800, z1: -0.605, y: 0.310 }, roofPeak: [0.42, 1.472],
  cabS: { A0: 2.62, A1: 3.22, B0: 6.46, C0: 7.34, C1: 9.24, roofA: 3.02, roofC: 9.02 },
  wheel: { id: 'challenger', rim: 0.700, spokes: 5, fork: 0.070, arm: 2.0, dish: 0.030, face0: [0.035, 0.036, 0.038, 0.42, 0.6], edge0: [0.02, 0.02, 0.022, 0.5, 0.5], barrel: [0.075, 0.077, 0.082, 0.36, 0.75] },
  shape: { doors: 2, seats: 4, head: 'round', bench: { dz: 0.86, h: 0.42, lean: 0.30 } }, cover: [0.03, 0.03, 0.035],
  lip: { y: 0.215, x: 0.76 }, sill: [0.020, 0.150, K.gloss, 0.45], inW: 0.02,
  exhaust: [[0.583, 0.352, -2.455], [0.492, 0.352, -2.455]],
  mirror: { x: 0.985, y: 1.085, z: 0.385, w: 0.175, h: 0.120, d: 0.125, fx: 0.875, fy: 0.990, fz: 0.440, kind: K.gloss, k: 0.62 },
  hood: {
    s: 2.0, pin: true, fit: true, bay: 0.16, zc: 0.700, gap: 0.060, crown: 0.020,
    /** Miolo do capô mais alto, entre dois vincos que abrem para trás. */
    relief: (x, z, u) => { const w = lerp(0.60, 0.50, clamp((z - 1.05) / 1.25, 0, 1)); return 0.018 * sm(0, 0.12, 1 - u) * sm(2.34, 1.96, z) * (1 - sm(w - 0.02, w + 0.120, x)); },
  },
  deck: { z: -1.60, s: 9.12, sr: 20.0, crown: 0.004, relief: () => 0 },
  net: (kit) => body(F, 1.4775, kit), cabin: () => CABIN,
  /** Janela de trás em bico: o topo desce em curva até a lataria que sobe. */
  window: () => ({ lo: () => 0.1, hi: (s) => { const u = clamp((s - 6.55) / 0.79, 0, 1); return lerp(0.22, 2.80, (1 - u ** 2.0) ** 0.85); }, knots: [6.60, 6.75, 6.9, 7.0, 7.1, 7.2, 7.28], frame: 0.12 }),

  details(c) { front(c); side(c); rear(c); },
  /** Defletor baixo colado na borda da tampa. */
  wing(c) { const { B, hi } = c, W = 0.80, n = hi ? 18 : 8, y0 = c.deck(0, 1)[1]; B.grid(n, 4, (i, j) => { const x = lerp(-W, W, i / n), e = Math.abs(x / W), z = -2.425 + 0.085 * e ** 3, y = y0 - 0.004 - 0.010 * e ** 2; return [x, y + [-0.012, 0.016, 0.036, 0.026, -0.030][j], z + [0.230, 0.110, -0.012, -0.030, -0.006][j]]; }, K.gloss, { ref: [0, y0 - 0.06, -2.33] }); },
  extras(c) {
    const { B, net, hi } = c; if (!c.kit.frontBumper) splitter(c, 0.197, 0.020, 0.004, c.aF + c.Ra + 0.03); if (!c.mid) return;
    // tampa do tanque, só do lado do motorista: um disco que acompanha a curva da chapa
    const g = pill(net, 's', -1.468, -1.622, 0.958, 1.112, 0.0769, hi ? 6 : 3); sweep(B, net, outline(net, g, hi ? 12 : 6), [[0.002, 0], [0, -0.012, K.chrome], [0.010, -0.014, K.chrome], [0.016, -0.008, K.gloss], [0.026, -0.008, K.gloss], [0.030, -0.012, K.gloss]]); panel(B, net, span(g.a, g.b, hi ? 8 : 4, false, g.knots), (q) => lerp(g.lo(q), g.hi(q), 0.17), (q) => lerp(g.lo(q), g.hi(q), 0.83), hi ? 3 : 1, K.gloss, { off: 0.011 });
  },
};

function front(c) {
  const { net, L, hi, mid, f, kit, GL } = c, big = kit.frontBumper === 3, y0 = big ? 0.250 : 0.268, J = net.J;
  const band = opening(net, 'f', [[0, 0.628], [0.780, 0.628], [0.822, 0.650]], [[0, 0.796], [0.775, 0.796], [0.822, 0.768]], 0.05), mouth = opening(net, 'f', [[0, y0], [0.455, y0], [0.520, y0 + 0.045], [0.562, 0.395]], [[0, 0.428], [0.540, 0.428], [0.562, 0.408]], 0.05), fog = pill(net, 'f', 0.662, 0.758, 0.284, 0.380, 0.048, 4), X = [[0.744, 0.074], [0.578, 0.074]];
  f.badgeF = null; f.plateF = [0, 0.525, f.frontZ(0, 0.525) + 0.012]; c.hoodFrom = net.S(2.0);
  if (!mid) { patches(c, [[band, K.gloss, 5], [mouth, K.trim, 4], [fog, K.trim, 1]]); for (const [x] of X) { const s = net.loc('f', x, 0.712)[0]; panel(L, net, span(s - 0.16, s + 0.16, 1), (q) => net.ty(q, 0.655), (q) => net.ty(q, 0.768), 1, K.head, { off: 0.024 }); } return; }
  recess(c, L, band, [[0, 0], [0.005, 0.004, K.paint], [0.010, 0.050, K.gloss]], K.trim, hi ? 26 : 14);
  // dois quadros de grade no meio, com malha de barras
  for (const [a, b] of [[0.014, 0.460]]) { const g = pill(net, 'f', a, b, 0.664, 0.760, 0.020, 2), v = (k) => (q) => lerp(g.lo(q), g.hi(q), k), n = hi ? 5 : 2; panel(L, net, span(g.a, g.b, hi ? 10 : 5, false, g.knots), v(0), v(0.13), 1, K.gloss, { off: -0.018 }); panel(L, net, span(g.a, g.b, hi ? 10 : 5, false, g.knots), v(0.87), v(1), 1, K.gloss, { off: -0.018 }); for (const [p, q] of [[g.a, g.a + 0.05], [g.b - 0.04, g.b]]) panel(L, net, span(p, q, 1), v(0), v(1), 1, K.gloss, { off: -0.018 }); for (let k = 0; k < n; k++) { const y = lerp(0.684, 0.740, k / (n - 1)); stripe(c, 'f', [[a, y], [b, y]], 0.0055, K.gloss, 0.034); } }
  if (hi) for (const y of [0.645, 0.778]) stripe(c, 'f', [[0, y], [0.500, y]], 0.006, K.gloss, 0.036);
  // quatro faróis redondos com aro claro
  const seg = hi ? 28 : 12; for (const [x, r] of X) lens(L, net, net.loc('f', x, 0.712), 0.048, [[0, r * 1.06], [0.036, r * 1.06], [0.041, r * 1.0], [0.038, r * 0.90], [0.030, r * 0.80], [0.014, r * 0.62], [0.024, r * 0.44], [0.032, r * 0.20], [0.033, 0.001]], [K.gloss, K.gloss, K.head, K.gloss, K.chrome, K.gloss, K.head, K.head], seg, [0.12, 0]);
  panel(GL, net, span(net.loc('f', 0.490, 0.71)[0], band.b, hi ? 14 : 7, false, band.knots), band.lo, band.hi, hi ? 2 : 1, K.glass, { off: 0.0005 });
  recess(c, L, mouth, [[0, 0], [0.006, 0.004, K.paint], [0.014, 0.060, K.gloss]], K.trim, hi ? 22 : 10); { const n = hi ? 6 : 3; for (let k = 0; k < n; k++) { const y = lerp(y0 + 0.022, 0.408, k / (n - 1)), x = y < y0 + 0.045 ? 0.470 : 0.535; stripe(c, 'f', [[0, y], [x, y]], hi ? 0.008 : 0.014, K.gloss, 0.046); } }
  recess(c, L, fog, [[0, 0], [0.004, 0.004, K.paint], [0.010, 0.030, K.gloss]], K.trim, hi ? 16 : 8, { nt: 1 }); lens(L, net, net.loc('f', 0.710, 0.332), 0.030, [[0, 0.028], [0.016, 0.028], [0.010, 0.022], [0.016, 0.001]], [K.gloss, K.chrome, K.head], hi ? 16 : 8, [0.2, 0]);
  c.seams.push(['f', [[0, 0.842], [0.45, 0.842], [0.70, 0.838]], 0.005], ['s', [[1.900, 0.552], [2.060, 0.556], [2.150, 0.640], [2.185, 0.752]], 0.004]); void J;
  if (kit.hood === 1 || kit.hood === 4) return; // a oficina põe a dela no lugar
  // tomada de ar que sai do capô: moldura preta, corpo alto e duas bocas na frente
  const G = c.HL || L, H = c.hood, n = hi ? 7 : 4, w = (v) => 0.250 * (1 - 0.40 * (1 - v) ** 1.6), zs = (u, v) => lerp(1.880 - 0.150 * u ** 1.5, 1.390, v), on = (x, z) => { const R = region(H, z, z - 0.001, 0, Math.max(0.01, x)); return R(1, 0)[1]; }, hp = [1, 1, 0.985, 0.94, 0.70, 0.30, -0.03], xs = [0, 0.35, 0.70, 0.85, 0.94, 0.985, 1];
  sheet(G, region(H, 1.960, 1.330, 0, (z) => 0.300 * Math.min(1, ((1.962 - z) / 0.17) ** 0.8)), hi ? 4 : 2, hi ? 7 : 4, K.gloss, { off: 0.0035 });
  G.grid(6, n, (i, j) => { const v = j / n, u = xs[i], x = w(v) * u, z = zs(u, v), h = 0.066 * hp[i] * (v < 0.02 ? 1 : 1 - 0.75 * sm(0.55, 1, v)); return [x, on(x, z) + h, z]; }, K.paint2, { ref: [0, 0.90, 1.60] });
  G.grid(6, 1, (i, j) => { const u = xs[i], x = w(0) * u, z = zs(u, 0); return [x, on(x, z) + (j ? 0.066 * hp[i] : -0.006), z + (j ? 0 : 0.012)]; }, K.paint2, { ref: [0, 1.0, 1.60] });
  G.grid(3, 1, (i, j) => { const x = lerp(0.012, 0.118, i / 3), u = x / w(0), z = zs(u, 0); return [x, on(x, z) + (j ? 0.052 : 0.012), z + (j ? 0.006 : 0.014)]; }, K.trim, { ref: [0, 1.0, 1.60] });
}

function side(c) {
  const { net, L, DL, hi, mid } = c, T5 = net.T(5), D = c.D.door, s0 = net.sz(D.z0, net.T(3)), s1 = net.sz(D.z1, net.T(3)), zAt = (s) => net.p(s, T5)[2], ra = c.Ra + 0.016, arch = (z) => { const d = Math.min(Math.abs(z - c.aF), Math.abs(z - c.aR)); return d < ra ? c.R + Math.sqrt(ra * ra - d * d) : 0; }, lo = (s) => net.ty(s, Math.max(LOW(zAt(s)), arch(zAt(s)))), up = (s) => net.ty(s, TOP(zAt(s))), a = net.sz(2.235, T5), b = net.sz(-2.395, T5), den = hi ? 3.4 : mid ? 1.9 : 1.5, S = (p, q) => span(p, q, Math.max(1, Math.ceil((q - p) * den)), false, hi ? kn : []), nt = hi ? 5 : mid ? 3 : 2, off = hi ? 0.0025 : mid ? 0.005 : 0.014, kn = [-0.30, -0.22, -0.14, -0.06, 0, 0.06, 0.14, 0.22, 0.30].map((d) => net.sz(c.aF + d, T5));
  if (hi) { panel(L, net, S(a, s0), lo, up, nt, K.paint2, { off }); panel(DL, net, S(s0, s1), lo, up, nt, K.paint2, { off }); panel(L, net, S(s1, b), lo, up, nt, K.paint2, { off }); } else panel(L, net, S(a, b), lo, up, nt, K.paint2, { off });
  const J = net.J, rim = (k) => (s) => lerp(up(s), J, k(zAt(s))), fr = rim((z) => lerp(1, 0.42, sm(0.82, 1.35, z))), bk = rim((z) => lerp(1, 0.42, sm(-0.98, -1.40, z) * (1 - sm(-2.20, -2.39, z)))); panel(L, net, S(a, net.sz(0.87, T5)), fr, J, hi ? 4 : 1, K.paint2, { off: off + 0.0015 }); panel(L, net, S(net.sz(-1.00, T5), b), bk, J, hi ? 4 : 1, K.paint2, { off: off + 0.0015 });
  if (!mid) return;
  for (const [p, q, y, k] of [[2.145, 1.965, 0.478, K.signal], [-1.985, -2.185, 0.592, K.brake]]) recess(c, L, pill(net, 's', p, q, y - 0.014, y + 0.014, 0.006, 2), [[0, 0], [0.003, 0.004, K.gloss]], k, hi ? 8 : 5, { nt: 1 });
  if (!hi) return;
  c.seams.push(['s', [[D.z0 - 0.06, 0.990], [D.z0 + 0.010, 0.86], [D.z0 + 0.015, 0.60], [D.z0 - 0.015, 0.40], [D.z0 - 0.055, D.y], [D.z1 + 0.075, D.y + 0.030], [D.z1 + 0.040, 0.50], [D.z1 + 0.005, 0.86], [D.z1 + 0.025, 1.035]], 0.006]);
  c.seams.push(['s', [[-1.905, 0.640], [-2.200, 0.660], [-2.275, 0.720], [-2.300, 0.930]], 0.004]);
  handle(c, -0.375, -0.545, 0.900, 0.965);
}

function rear(c) {
  const { net, L, hi, mid, f, GL } = c, I = net.I; f.badgeR = null; f.nameR = [0, 0.922, f.rearZ(0, 0.922) - 0.004]; f.nameLean = 0.02; f.plateR = [0, 0.600, f.rearZ(0, 0.600) - 0.006];
  const val = [span(net.sx(0.86, net.T(2), true), I, hi ? 12 : mid ? 6 : 3), 0, (s) => net.ty(s, 0.470)];
  if (!mid) { panel(L, net, span(net.sx(0.79, net.T(6), true), I, 5), (s) => net.ty(s, 0.868), (s) => net.ty(s, 0.982), 1, K.gloss, { off: 0.014 }); panel(L, net, span(net.sx(0.76, net.T(6), true), net.sx(0.22, net.T(6), true), 3), (s) => net.ty(s, 0.888), (s) => net.ty(s, 0.962), 1, K.brake, { off: 0.024 }); panel(L, net, ...val, 1, K.trim, { off: 0.016 }); return; }
  const band = opening(net, 'r', [[0.800, 0.890], [0.770, 0.864], [0, 0.864]], [[0.800, 0.962], [0.770, 0.988], [0, 0.988]], 0.05); recess(c, L, band, [[0, 0], [0.005, 0.004, K.paint], [0.010, 0.034, K.gloss]], K.gloss, hi ? 22 : 12);
  // cada lado: contorno vermelho em volta de um miolo escuro com outro filete vermelho
  for (const [d, k, off] of [[0, K.brake, -0.022], [0.018, K.gloss, -0.0195], [0.030, K.brake, -0.017], [0.040, K.reverse, -0.0145]]) { if (!hi && d === 0.018) continue; const g = pill(net, 'r', 0.782 - d, 0.200 + d, 0.876 + d, 0.976 - d, 0.05 - d, hi ? 4 : 2); panel(L, net, span(g.a, g.b, hi ? 14 : 7, false, g.knots), g.lo, g.hi, 1, k, { off }); }
  panel(GL, net, span(band.a, band.b, hi ? 14 : 7, false, band.knots), band.lo, band.hi, hi ? 2 : 1, K.glass, { off: 0.0005 });
  // nicho da placa, saia preta e bocais retangulares dos escapes
  { const n = opening(net, 'r', [[0.290, 0.535], [0.262, 0.515], [0, 0.515]], [[0.290, 0.660], [0.262, 0.682], [0, 0.682]], 0.05); recess(c, L, n, [[0, 0], [0.005, 0.004, K.paint], [0.014, 0.018, K.paint]], K.paint, hi ? 12 : 7, { nt: 1 }); f.plateR[2] = f.rearZ(0, 0.600) + 0.008; }
  const vo = hi ? 0.006 : 0.016, tip = pill(net, 'r', 0.655, 0.420, 0.305, 0.400, 0.030, 3); recess(c, L, tip, [[-0.034, -0.007], [-0.013, -0.008, K.trim], [-0.006, -0.012, K.chrome], [0.004, -0.010, K.chrome], [0.010, 0.050, K.chrome]], K.trim, hi ? 14 : 8, { nt: 1 });
  panel(L, net, span(val[0][0], tip.a - 0.06, hi ? 4 : 3), val[1], val[2], 3, K.trim, { off: vo }); panel(L, net, span(tip.b + 0.06, I, hi ? 6 : 4), val[1], val[2], 3, K.trim, { off: vo }); panel(L, net, span(tip.a - 0.06, tip.b + 0.06, hi ? 6 : 3), (s) => net.ty(s, 0.414), val[2], 1, K.trim, { off: vo }); panel(L, net, span(tip.a - 0.06, tip.b + 0.06, hi ? 6 : 3), 0, (s) => net.ty(s, 0.292), 1, K.trim, { off: vo }); 
}
