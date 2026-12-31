/**
 * Street — peças de desenho dos carros de rua feitos em código: faróis e lanternas em bloco, barras de grade,
 * contorno de portas, tampa do tanque, limpadores e antena. Só geometria sobre a lataria; quem decide a forma é a ficha.
 */
import { K } from '../CarGeo.js';
import { lerp, panel, span, sweep } from './Surface.js';
import { recess, stripe, lens, pill, smooth, cutout, region } from './Detail.js';

/**
 * Abertura de contorno curvo que pode dobrar o canto do carro: pontos [x ou z, y, vista] de baixo e de cima, no sentido
 * da volta (frente: do centro para fora; lateral: da frente para trás; traseira: de fora para o centro).
 */
export function shape(net, view, low, high, n = 3) {
  const st = (P) => { let Q = P.map(([a, b, v = view]) => [net.loc(v, a, b)[0], b]).sort((p, q) => p[0] - q[0]); Q = Q.filter((p, i) => !i || i === Q.length - 1 || (p[0] - Q[i - 1][0] > 0.05 && Q[Q.length - 1][0] - p[0] > 0.05)); if (n > 1) Q = smooth(Q, n).map((p, i, A) => { if (i) p[0] = Math.max(p[0], A[i - 1][0] + 1e-5); return p; }); return Q.map(([a, y]) => [a, net.ty(a, y)]); };
  return cutout(st(low), st(high));
}

/**
 * Abertura redonda deitada sobre a chapa: vista de frente para o farol (meio caminho entre a chapa e a direção dir) é um
 * círculo de raio r em volta do ponto [s, t], mesmo onde a chapa dobra. ky: achata ou estica na altura.
 */
export function disc(net, [s0, t0], r, n = 14, { ky = 1, dir = 1, k = 0.6 } = {}) {
  const o = net.p(s0, t0), m = net.n(s0, t0), A = [m[0], m[1], m[2] + dir * k], l = Math.hypot(...A), a = A.map((v) => v / l), d = (s, t) => { const p = net.p(s, t), v = [p[0] - o[0], (p[1] - o[1]) / ky, p[2] - o[2]], q = v[0] * a[0] + v[1] * a[1] + v[2] * a[2]; return Math.hypot(v[0] - q * a[0], v[1] - q * a[1], v[2] - q * a[2]); };
  const mid = (s) => { let u = t0 - 4, v = t0 + 4; for (let i = 0; i < 26; i++) { const g = u + (v - u) / 3, h = v - (v - u) / 3; if (d(s, g) < d(s, h)) v = h; else u = g; } return (u + v) / 2; }, bis = (f, u, v) => { for (let i = 0; i < 22; i++) { const g = (u + v) / 2; if (f(g) < r) u = g; else v = g; } return (u + v) / 2; }, end = (e) => bis((s) => d(s, mid(s)), s0, s0 + e * 5), S0 = end(-1), S1 = end(1);
  const side = (e) => Array.from({ length: n + 1 }, (_, i) => { const s = lerp(S0, S1, (1 - Math.cos((Math.PI * i) / n)) / 2), c = mid(s); return [s, i % n ? bis((t) => d(s, t), c, c + e * 6) : c]; }); return cutout(side(-1), side(1));
}

/** Barra fina sobre a chapa; col troca a cor do material. */
export const strip = (c, view, pts, w, k, d, col = null) => sweep(c.L, c.net, { pts: c.net.path(view, pts, 0.03), open: true, noSnap: true }, [[-w / 2, d], [w / 2, d, k]], { col });

/** Barras horizontais: x0 e x1 podem depender da altura. */
export function bars(c, view, x0, x1, ys, w, k, d, col = null) { const f = (v) => (typeof v === 'function' ? v : () => v), a = f(x0), b = f(x1); for (const y of ys) strip(c, view, view === 'r' ? [[b(y), y], [a(y), y]] : [[a(y), y], [b(y), y]], w, k, d, col); }

/** n alturas (ou posições) entre a e b. */
export const steps = (a, b, n) => Array.from({ length: n }, (_, i) => lerp(a, b, n > 1 ? i / (n - 1) : 0.5));

/** Farol: caixa funda, canhões redondos e vidro. cells: [[x, y, raio, cor do anel, tipo da lente], …]; back: cor do fundo. */
export function headlamp(c, h, cells, { depth = 0.050, back = K.gloss, n = [30, 14], set = 0.034, glass = true, aim = [0.3, 0.15] } = {}) {
  const { net, L, GL, hi } = c, m = hi ? 20 : 9; recess(c, L, h, [[0, 0], [0.003, 0.003, K.paint], [0.007, 0.008, K.gloss], [0.013, depth, back]], back, n[hi ? 0 : 1], { m });
  for (const [x, y, r, ring = K.chrome, core = K.head, sd = set] of cells) lens(L, net, net.loc('f', x, y), sd, hi ? [[-0.016, r * 1.06], [0.012, r * 1.06], [0.017, r * 0.97], [0.002, r * 0.80], [0.010, r * 0.55], [0.017, r * 0.28], [0.019, 0.001]] : [[0.012, r * 1.06], [0.002, r * 0.80], [0.017, r * 0.30], [0.019, 0.001]], hi ? [K.gloss, K.chrome, ring, core, core, core] : [ring, core, core], hi ? 20 : 8, aim);
  if (glass) panel(GL, net, span(h.a, h.b, m, false, h.knots), h.lo, h.hi, hi ? 3 : 1, K.glass, { off: 0.0015 });
}

/** Lanterna: caixa rasa e blocos de cor. cells: [[u0, u1, v0, v1, tipo, cor], …] em frações da abertura (u da lateral para o centro, v de baixo para cima). */
export function tailLamp(c, h, cells, { depth = 0.024, back = K.gloss, n = [26, 12], glass = true, off = -0.006 } = {}) {
  const { net, L, GL, hi } = c; recess(c, L, h, [[0, 0], [0.003, 0.003, K.paint], [0.007, 0.005, K.gloss], [0.010, depth, back]], back, n[hi ? 0 : 1], { m: hi ? 16 : 8, nt: hi ? 2 : 1 });
  const at = level(net, h); for (const [u0, u1, v0, v1, k, col = null, o = off] of cells) { const s0 = lerp(h.a, h.b, u0), s1 = lerp(h.a, h.b, u1); panel(L, net, span(s0, s1, Math.max(1, Math.round((u1 - u0) * (hi ? 14 : 6))), false, h.knots.filter((q) => q > s0 && q < s1)), at(v0), at(v1), hi ? 2 : 1, k, { off: o, col }); }
  if (glass && hi) panel(GL, net, span(h.a, h.b, 16, false, h.knots), h.lo, h.hi, 2, K.glass, { off: 0.0008 });
}

/** Linha horizontal dentro de uma abertura: v é a fração da altura total; nunca passa da borda. */
export function level(net, h) { let a = 1e9, b = -1e9; for (let i = 0; i <= 12; i++) { const s = lerp(h.a + 1e-3, h.b - 1e-3, i / 12); a = Math.min(a, net.p(s, h.lo(s))[1]); b = Math.max(b, net.p(s, h.hi(s))[1]); } return (v) => (s) => { const l = h.lo(s), u = h.hi(s), e = Math.min(0.02, (u - l) * 0.04); return Math.min(Math.max(net.ty(s, lerp(a, b, v)), l + e), Math.max(l + e, u - e)); }; }

/** Bloco de cor dentro (ou por cima) de uma abertura; u ao longo dela, v de baixo para cima. */
export function block(c, h, u0, u1, v0, v1, k, off = -0.010, col = null) { const s0 = lerp(h.a, h.b, u0), s1 = lerp(h.a, h.b, u1), at = (v) => (s) => lerp(h.lo(s), h.hi(s), v); panel(c.L, c.net, span(s0, s1, Math.max(2, Math.round((s1 - s0) * (c.hi ? 6 : c.mid ? 2.4 : 1.2))), false, (h.knots || []).filter((q) => q > s0 && q < s1)), at(v0), at(v1), c.hi ? 3 : 1, k, { off: c.mid || off < 0 ? off : off + 0.012, col }); }

/** Moldura funda com o fundo escuro: grades e tomadas de ar. */
export const hole = (c, h, depth = 0.05, { edge = K.paint, back = K.trim, n = [20, 9], r = 0.006 } = {}) => recess(c, c.L, h, [[0, 0], [r, 0.004, edge], [r + 0.008, depth, back]], back, n[c.hi ? 0 : 1], { nt: c.hi ? 2 : 1 });

/** Contorno da porta da frente: segue D.door; yF e yR são as alturas onde ela encontra a janela. */
export function doorLine(c, yF, yR, { f = 0.030, r = 0.035, foot = 0.055 } = {}) { const { z0, z1, y } = c.D.door; c.seams.push(['s', [[z0 - 0.010, yF], [z0 + f, lerp(yF, y, 0.35)], [z0 + f, lerp(yF, y, 0.70)], [z0 - 0.010, y + foot * 0.7], [z0 - foot, y], [z1 + foot + r, y], [z1 + r, y + foot * 0.7], [z1, lerp(y, yR, 0.45)], [z1 - 0.004, lerp(y, yR, 0.75)], [z1, yR]], 0.006]); }

/** Contorno da porta de trás, recortada pela caixa de roda. */
export function rearDoorLine(c, z1, yR, { r = 0.03 } = {}) { const { z1: z0, y } = c.D.door, a = c.aR, R = (c.RaR ?? c.Ra) + r, Q = []; for (let k = 0; k <= 5; k++) { const g = lerp(0.10, 1.15, k / 5); Q.push([a + R * Math.cos(g), c.R + R * Math.sin(g)]); } const P = Q.filter((p) => p[0] > z1 + 0.01); c.seams.push(['s', [[z0 - 0.055, y], [P[0][0] + 0.02, y], ...P, [z1, Math.min(yR - 0.02, P[P.length - 1][1] + 0.12)], [z1 - 0.012, yR]], 0.006]); }

/** Friso lateral saliente entre dois z; parte dele abre junto com a porta. */
export function moulding(c, z0, z1, y, w, k = K.trim, d = 0.008) {
  if (!c.mid) return; const { net, hi, L, DL } = c, D = c.D.door, Y = typeof y === 'function' ? y : () => y, run = (G, a, b) => { if (a - b < 0.02) return; const n = Math.max(2, Math.round((a - b) / (hi ? 0.12 : 0.4))), P = Array.from({ length: n + 1 }, (_, i) => { const z = lerp(a, b, i / n); return net.loc('s', z, Y(z)); }); sweep(G, net, { pts: P, open: true, noSnap: true }, [[-w, -0.0005], [-w + 0.004, -d, k], [w - 0.004, -d, k], [w, -0.0005, k]]); };
  if (!hi) return run(L, z0, z1); run(L, z0, Math.min(z0, D.z0 + 0.003)); run(DL, Math.min(z0, D.z0 - 0.003), Math.max(z1, D.z1 + 0.003)); run(L, Math.min(z0, D.z1 - 0.003), z1);
}

/** Tampa do tanque: risco redondo, só do lado direito. */
export function fuelLid(c, z, y, r = 0.066) { if (!c.hi) return; const { B, f } = c, n = 24; B.grid(n, 1, (i, j) => { const a = (i / n) * Math.PI * 2, k = j ? 0.94 : 1, zz = z + Math.cos(a) * r * k, yy = y + Math.sin(a) * r * k; return [-(f.xSide(zz, yy) + 0.0012), yy, zz]; }, K.trim, { ref: [0, y, z] }); }

/** Limpadores do para-brisa, da direita para a esquerda; rear: também o do vidro de trás. */
export function wipers(c, rear = false) {
  if (!c.hi) return; const { B, cab } = c, on = (s, t, o, m = 1) => { const p = cab.p(s, t), n = cab.n(s, t); return [m * (p[0] + n[0] * o), p[1] + n[1] * o, p[2] + n[2] * o]; }, w = (P, r = 0.0045) => B.tube(P, r, 5, K.trim);
  w([on(1.35, 0.05, 0.012), on(0.7, 0.18, 0.016), on(0.2, 0.36, 0.014)]); w([on(1.9, 0.18, 0.010), on(1.0, 0.29, 0.012), on(0.05, 0.41, 0.011)]); w([on(0.35, 0.05, 0.012, -1), on(1.0, 0.16, 0.016, -1), on(1.55, 0.33, 0.014, -1)]); w([on(0.25, 0.18, 0.010, -1), on(1.1, 0.27, 0.012, -1), on(1.95, 0.38, 0.011, -1)]);
  if (rear) { const I = cab.I, p = on(I, 0.10, 0.014); w([p, on(I - 0.7, 0.45, 0.018), on(I - 1.25, 0.85, 0.014)]); w([on(I - 0.35, 0.52, 0.011), on(I - 1.2, 0.84, 0.012), on(I - 1.8, 1.16, 0.011)]); B.lathe(p[0], p[1], p[2], [[0.012, 0.016], [-0.006, 0.014], [-0.012, 0.002]], 12, K.trim, { axis: 'z' }); }
}

/** Antena curta na parte de trás do teto. */
export function antenna(c, v = 0.93, len = 0.20, k = K.trim) { if (!c.hi) return; const p = c.roof(0, v); c.B.lathe(0, p[1] - 0.004, p[2], [[0, 0.016], [0.014, 0.011], [0.020, 0.004]], 10, k, { axis: 'y' }); c.B.tube([[0, p[1] + 0.01, p[2]], [0, p[1] + len * 0.75, p[2] - len * 0.6], [0, p[1] + len, p[2] - len * 0.8]], 0.0028, 5, k); }

/** Barbatana da antena no teto. */
export function sharkFin(c, v = 0.90, k = K.paint) { if (!c.mid) return; const p = c.roof(0, v), y = p[1], z = p[2], n = c.hi ? 8 : 4; for (const s of [1, -1]) c.B.grid(n, 2, (i, j) => { const t = i / n, h = 0.052 * Math.sin(Math.PI * Math.min(1, t * 0.62 + 0.02)) ** 1.2 * (t > 0.8 ? 1 - (t - 0.8) * 2.4 : 1), q = j / 2; return [s * 0.024 * (1 - q) * Math.sin(Math.PI * Math.min(0.98, t * 0.9 + 0.08)) ** 0.7, y - 0.004 + h * q * (2 - q), z + 0.075 - t * 0.16]; }, k, { ref: [0, y, z] }); }

/** Repetidor de seta (ou refletor) na lateral. */
export const marker = (c, z0, z1, y, h, k, r = 0.010) => { if (c.mid) recess(c, c.L, pill(c.net, 's', z0, z1, y - h, y + h, r, 2), [[0, 0], [0.003, 0.004, K.gloss]], k, c.hi ? 8 : 5, { nt: 1 }); };

/** Coluna escura sobre a vidraça (carro de quatro portas): entre s0 e s1 da cabine. */
export function post(c, s0, s1) { if (!c.mid) return; const w = c.D.window(c.cab, c); panel(c.L, c.cab, span(s0, s1, 2), w.lo, w.hi, c.hi ? 4 : 2, K.gloss, { off: 0.0022 }); }

/** Risco fino desenhado sobre o capô (ou outra superfície g): pontos [x, z]. */
export function lidLine(c, pts, { g = c.hood, w = 0.006, k = K.trim, G = c.HL || c.L, col = null } = {}) {
  if (!c.mid) return; const y = (x, z) => region(g, z, z - 0.001, 0, Math.max(0.01, x))(1, 0)[1], Q = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06)); for (let j = 0; j < n; j++) Q.push([lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]); } Q.push(pts[pts.length - 1]);
  G.grid(Q.length - 1, 1, (i, j) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = (j - 0.5) * w, x = Q[i][0] - ((b[1] - a[1]) / l) * m, z = Q[i][1] + ((b[0] - a[0]) / l) * m; return [x, y(x, z) + 0.0016, z]; }, k, { nrm: () => [0, 1, 0], col });
}
