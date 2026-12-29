/**
 * Detail — detalhes que se repetem nos carros feitos em código: aberturas de contorno livre ou de cantos
 * redondos, frisos que seguem a lataria e lentes de farol e lanterna. Trabalha sobre a Net de Surface.js.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, outline, panel, span, sweep } from './Surface.js';

/** Coordenada (s, t) do ponto da lataria visto de cima em (x, z): serve para os faróis, que ficam deitados sobre o bico. */
export function above(net, x, z, s = 3, t = net.T(6)) { for (let k = 0; k < 30; k++) { const e = 1e-3, p = net.p(s, t), a = net.p(s + e, t), b = net.p(s, t + e), xs = (a[0] - p[0]) / e, zs = (a[2] - p[2]) / e, xt = (b[0] - p[0]) / e, zt = (b[2] - p[2]) / e, D = xs * zt - xt * zs || 1e-9, dx = x - p[0], dz = z - p[2]; s = clamp(s + clamp((dx * zt - dz * xt) / D, -0.8, 0.8), 0, net.S(9)); t = clamp(t + clamp((dz * xs - dx * zs) / D, -0.8, 0.8), net.T(4), net.J); } return [s, t]; }

/** Abertura a partir de pontos (s, t): borda de baixo e de cima, na ordem de s. */
export function cutout(low, high) { const at = (P) => (s) => { let k = 0; while (k < P.length - 2 && P[k + 1][0] < s) k++; const [a, b] = P[k], [c, d] = P[k + 1]; return lerp(b, d, clamp((s - a) / (c - a || 1e-9), 0, 1)); }; return { a: Math.min(low[0][0], high[0][0]), b: Math.max(low[low.length - 1][0], high[high.length - 1][0]), lo: at(low), hi: at(high), knots: [...low, ...high].slice(1, -1).map((p) => p[0]) }; }

/** Curva suave que passa por todos os pontos (Catmull-Rom), com n trechos entre cada par. */
export function smooth(P, n = 4) { const o = [], g = (i) => P[clamp(i, 0, P.length - 1)]; for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; o.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } o.push(P[P.length - 1]); return o; }

/** Retângulo de cantos redondos visto de frente ('f'), de trás ('r') ou de lado ('s'). c0 é a ponta que aparece primeiro na volta do carro; r: raio do canto. */
export function pill(net, view, c0, c1, y0, y1, r, n = 4) {
  const d = Math.sign(c1 - c0), h = (y1 - y0) / 2, m = (y0 + y1) / 2; r = Math.min(r, h, Math.abs(c1 - c0) / 2);
  const side = (k) => { const P = [[c0, m]], y = (a) => m + k * (h - r + r * Math.sin(a)); for (let i = r < h ? 0 : 1; i <= n; i++) { const a = (i / n) * Math.PI / 2; P.push([c0 + d * r * (1 - Math.cos(a)) + d * 1e-4, y(a)]); } for (let i = n; i >= (r < h ? 0 : 1); i--) { const a = (i / n) * Math.PI / 2; P.push([c1 - d * r * (1 - Math.cos(a)) - d * 1e-4, y(a)]); } P.push([c1, m]); return P; };
  return opening(net, view, side(-1), side(1), 0.05);
}

/** Junta posições quase iguais (borda de baixo e de cima): cada uma vira uma coluna inteira de triângulos na lataria. */
const thin = (K0, d) => K0.slice().sort((a, b) => a - b).filter((k, i, A) => { if (i && k - A.last < d) return false; A.last = k; return true; });

/** Moldura e fundo de uma abertura: prof como em sweep; o fundo fica na profundidade do último ponto. */
export function recess(c, G, h, prof, back, n, { nt = 2, m = Math.round(n * 0.7) } = {}) { h.knots = thin(h.knots, (h.b - h.a) * (h.knots.length > 24 ? 0.045 : 0.018)); c.holes.push(h); sweep(G, c.net, outline(c.net, h, n), prof); panel(G, c.net, span(h.a, h.b, m, false, h.knots), h.lo, h.hi, nt, back, { off: -prof[prof.length - 1][1] }); }

/** Filete reto ou quebrado sobre a lataria, a uma profundidade d (negativa = saltado). */
export const stripe = (c, view, pts, w, k, d) => sweep(c.L, c.net, { pts: c.net.path(view, pts, 0.03), open: true, noSnap: true }, [[-w / 2, d], [w / 2, d, k]]);

/** Lente redonda voltada para fora: prof = [[avanço, raio], …], kinds = tipo de cada anel. aim: quanto ela acompanha a inclinação da lataria. */
export function lens(G, net, [s, t], depth, prof, kinds, seg, aim = [0.45, 0.3], back = false) { const p = net.p(s, t), n = net.n(s, t), d = [n[0] * aim[0], n[1] * aim[1], back ? -1 : 1], l = Math.hypot(...d); G.lathe(p[0] - n[0] * depth, p[1] - n[1] * depth, p[2] - n[2] * depth, prof, seg, K.chrome, { axis: 'z', rot: [-Math.asin(d[1] / l), Math.atan2(d[0], d[2]), 0], kinds }); }

/** Visto de longe: cada abertura vira um remendo de cor sobre a lataria. list = [[abertura, cor, colunas], …] */
export function patches(c, list) { for (const [h, k, n = 3, off = 0.018] of list) panel(c.L, c.net, span(h.a, h.b, n), h.lo, h.hi, 1, k, { off }); }

/** Maçaneta: concha escura com a aba da cor do carro. */
export function handle(c, z0, z1, y0, y1, k = K.paint, G = c.DL) { const h = pill(c.net, 's', z0, z1, y0, y1, (y1 - y0) / 2, 3), at = (v) => (s) => lerp(h.lo(s), h.hi(s), v); panel(G, c.net, span(h.a, h.b, 8, false, h.knots), h.lo, h.hi, 1, K.gloss, { off: 0.0015 }); panel(G, c.net, span(lerp(h.a, h.b, 0.05), lerp(h.a, h.b, 0.84), 7), at(0.16), at(0.90), 2, k, { off: (u, v) => 0.003 + 0.011 * Math.sin(Math.PI * v) * Math.min(1, 5 * Math.min(u, 1 - u)) }); }

/** Emblema apoiado na lataria: frente (inclinação da chapa) ou traseira. */
export function badge(c, y, rear = false) { const { net, f } = c, s = rear ? net.I : 0, t = net.ty(s, y), p = net.p(s, t), n = net.n(s, t); if (rear) f.badgeR = [0, y, p[2] - 0.006]; else { f.badgeF = [0, p[1] + n[1] * 0.006, p[2] + n[2] * 0.006]; f.badgeTilt = Math.asin(clamp(n[1], -1, 1)); } }

/** Trecho do capô, da tampa ou do teto entre dois z e meias larguras (x0(z)…x1(z)), como superfície própria: serve para vãos, entradas e listras. */
export function region(g, z0, z1, x0, x1) { const A = g(0, 0)[2], B = g(0, 1)[2], X0 = typeof x0 === 'function' ? x0 : () => x0, X1 = typeof x1 === 'function' ? x1 : () => x1, uv = (u, v) => { const z = lerp(z0, z1, v); let w = clamp((A - z) / (A - B), 0, 1), x = lerp(X0(z), X1(z), u), q = 0; for (let k = 0; k < 4; k++) { q = clamp(x / Math.max(1e-6, g(1, w)[0]), 0, 1); const e = g(q, w)[2] - z; w = clamp(w + e / (A - B), 0, 1); } return [q, w]; }, d = (u, v) => g(...uv(u, v)); d.n = (u, v) => g.n(...uv(u, v)); return d; }

/** Lâmina que acompanha o para-choque do meio até a roda (z1): y: base, th: espessura, out: quanto avança. */
export function splitter(c, y, th, out, z1, k = K.gloss) { const { net, B, hi, mid } = c, n = hi ? 24 : mid ? 12 : 6, s1 = net.sz(z1, net.T(2)), P = span(0, s1, n).map((s) => { const t = net.ty(s, y + 0.15), p = net.p(s, t), m = net.n(s, t), l = Math.hypot(m[0], m[2]) || 1; return s === 0 ? [0, p[2], 0, 1] : [p[0], p[2], m[0] / l, m[2] / l]; }), sec = [[-0.12, th], [out, th], [out + 0.005, th / 2], [out, 0], [-0.10, 0]]; B.grid(n, 4, (i, j) => { const [x, z, a, b] = P[i], [o, h] = sec[j], e = o > 0 ? o * lerp(1, 0.75, i / n) : o; return [Math.max(0, x + a * e), y + h, z + b * e]; }, k, { mirror: true, ref: [0, y + th / 2, z1 - 0.6] }); if (mid) B.grid(1, 1, (i, j) => { const [x, z, a, b] = P[n]; return [x + a * (i ? out * 0.75 : -0.05), y + (j ? th : 0), z + b * (i ? out * 0.75 : -0.05)]; }, k, { mirror: true, ref: [0.5, y, z1 + 0.5] }); }
