/**
 * Aero — peças de pista que se repetem nas carrocerias realistas mais bravas: asa presa por cima
 * (pescoço de cisne), saídas de ar no capô e no para-lama, aletas de teto, lâminas e difusor.
 * Cada peça segue a superfície do carro e custa poucos triângulos nos níveis de longe.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, outline, panel, sheet, span, sweep } from './Surface.js';
import { cutout, region, recess } from './Detail.js';
import { blade } from './HeroKit.js';

/** Fita com espessura no plano YZ: pts = [[y, z, meia largura], …]; x: posição; th: espessura. Serve para suportes de asa. */
export function ribbon(G, x, pts, th, k = K.gloss, mirror = true) {
  const n = pts.length - 1, E = pts.map(([y, z, w], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dy = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dy, dz) || 1; return [[y - (dz / l) * w, z + (dy / l) * w], [y + (dz / l) * w, z - (dy / l) * w]]; }), m = pts[n >> 1];
  for (const s of [-1, 1]) G.grid(n, 1, (i, j) => [x + s * th / 2, ...E[i][j]], k, { mirror, ref: [x - s, m[0], m[1]] });
  for (const e of [0, 1]) G.grid(n, 1, (i, j) => [x + (j - 0.5) * th, ...E[i][e]], k, { mirror, ref: [x, m[0], m[1]] });
}

/**
 * Asa de dois elementos presa por cima. o = { w: meia largura, y, z: centro do elemento principal, ch: corda, flap: corda do de trás (0 = sem),
 * x: posição dos suportes, foot: [y, z] do pé, plate: [altura, corda] das pontas, kind, plateK, ang }
 */
export function swan(c, o) {
  const { B, hi, mid } = c, { w, y, z, ch, flap = 0, ang = 0.12, x = 0.42, foot, plate = [0.24, ch * 1.35], kind = K.carbon, plateK = K.gloss, bow = 0 } = o, n = hi ? 20 : 8, m = hi ? 12 : 6, yy = (q) => y - bow * (q / w) ** 2;
  blade(B, w, ch, ch * 0.075, ang, yy, () => z, kind, n, m); if (flap) blade(B, w, flap, flap * 0.08, ang + 0.42, (q) => yy(q) + ch * 0.235, () => z - ch * 0.60, kind, n, m);
  const zp = z - ch * 0.12; B.rbox(w + 0.004, y + 0.01, zp, 0.012, plate[0], plate[1], 0.005, plateK, { mirror: true, seg: 1 }); if (!mid) return;
  const yt = y + ch * 0.09, h = Math.max(0.05, ch * 0.24), dz = foot[1] - z; // sai do pé, passa por cima da asa e desce no extradorso
  const P = [[foot[0], foot[1], 0.075], [lerp(foot[0], y, 0.45), foot[1] - dz * 0.10, 0.058], [lerp(foot[0], y, 0.86), foot[1] - dz * 0.24, 0.046], [y + h * 0.82, foot[1] - dz * 0.46, 0.040], [y + h * 1.12, z + ch * 0.30, 0.036], [y + h * 0.88, z + ch * 0.06, 0.036], [yt - 0.012, z - ch * 0.08, 0.040]];
  const S = []; for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < (hi ? 3 : 1); k++) { const t = k / (hi ? 3 : 1), a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; S.push(b.map((_, q) => 0.5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t * t * t))); } S.push(P[P.length - 1]);
  ribbon(B, x, S, 0.016, o.strutK ?? K.gloss);
}

/** Altura, em (x, z), da chapa simplificada dos níveis médio e longe: a mesma grade de quadros que HeroBody desenha para o capô e a tampa. */
function coarse(c, g) {
  const [nu, nv] = g === c.deck ? [[2, 5][c.q], [2, 4][c.q]] : [[3, 7][c.q], [3, 8][c.q]], A = g(0, 0)[2], E = g(0, 1)[2], w = (v) => Math.max(1e-6, g(1, v)[0]);
  return (x, z) => {
    let v = clamp((A - z) / (A - E), 0, 1); for (let k = 0; k < 6; k++) v = clamp(v + (g(clamp(x / w(v), 0, 1), v)[2] - z) / (A - E), 0, 1);
    const a = clamp(x / w(v), 0, 1) * nu, b = v * nv, i = Math.min(nu - 1, Math.floor(a)), j = Math.min(nv - 1, Math.floor(b)), y = (m, n) => g(m / nu, n / nv)[1]; return lerp(lerp(y(i, j), y(i + 1, j), a - i), lerp(y(i, j + 1), y(i + 1, j + 1), a - i), b - j);
  };
}

/** Saída de ar em cima do capô ou da tampa: vão preto com lâminas atravessadas e borda da cor do carro. z0 é a ponta da frente. */
export function outlet(c, g, z0, z1, x0, x1, { n = 4, lip = 0.012, slat = K.gloss, G = c.L, rim = K.paint } = {}) {
  const { hi, mid } = c, d0 = region(g, z0, z1, x0, x1), low = hi ? null : coarse(c, g), d = hi ? d0 : (u, v) => { const p = d0(u, v); return [p[0], Math.max(p[1], low(p[0], p[2])), p[2]]; }; d.n = d0.n; if (!mid) { sheet(G, d, 3, 3, K.trim, { off: 0.008 }); return; } // de longe e de perto, o vão fica por cima da chapa do próprio nível
  sheet(G, d, 6, hi ? 8 : 6, K.trim, { off: hi ? 0.0025 : 0.005 }); for (let k = 0; k < (hi ? n : Math.min(2, n)); k++) { const v = (k + 0.55) / (hi ? n : Math.min(2, n)), h = 0.16 / n; G.grid(hi ? 5 : 2, 1, (i, j) => { const p = d(lerp(0.02, 0.98, i / (hi ? 5 : 2)), clamp(v + (j ? h : -h), 0, 1)); return [p[0], p[1] + (j ? 0.006 : 0.017), p[2]]; }, slat, { ref: [0, 0, z0] }); }
  if (!hi || !lip) return; // borda levantada na frente e fina nos lados
  const edge = (f, m, h, w) => G.grid(m, 2, (i, j) => { const [p, q] = f(i / m); return [lerp(p[0], q[0], j * w), lerp(p[1], q[1], j * w) + [0.001, h, 0.003][j], lerp(p[2], q[2], j * w)]; }, rim, { ref: [0, 0, (z0 + z1) / 2] });
  edge((u) => [d(u, 0), d(u, 0.12)], 6, lip, 0.5); edge((v) => [d(0, v), d(0.12, v)], 8, lip * 0.5, 0.35); edge((v) => [d(1, v), d(0.88, v)], 8, lip * 0.5, 0.35);
}

/** (s, t) do ponto da chapa que fica em (x, z) visto de cima. Vale para a frente e para a traseira. */
export function over(net, x, z) { let s = net.sz(z, net.T(6)), t = net.T(6); for (let k = 0; k < 40; k++) { const e = 1e-3, p = net.p(s, t), a = net.p(s + e, t), b = net.p(s, t + e), xs = (a[0] - p[0]) / e, zs = (a[2] - p[2]) / e, xt = (b[0] - p[0]) / e, zt = (b[2] - p[2]) / e, D = xs * zt - xt * zs || 1e-9, dx = x - p[0], dz = z - p[2]; s = clamp(s + clamp((dx * zt - dz * xt) / D, -0.8, 0.8), 0, net.I); t = clamp(t + clamp((dz * xs - dx * zs) / D, -0.8, 0.8), net.T(4), net.J); } return [s, t]; }

/** Guelras no alto do para-lama, em cima da roda: vão com lâminas atravessadas. (x0, z0) canto de dentro da frente; (x1, z1) canto de fora de trás. */
export function gills(c, x0, x1, z0, z1, n = 5, { depth = 0.03, slat = K.paint } = {}) {
  const { net, L, hi, mid } = c; if (!mid) return; const A = over(net, x0, z0), B = over(net, x1, z0), C = over(net, x0, z1), D = over(net, x1, z1);
  const h = cutout([[A[0], Math.min(A[1], B[1])], [C[0], Math.min(C[1], D[1])]], [[A[0], Math.max(A[1], B[1])], [C[0], Math.max(C[1], D[1])]]); recess(c, L, h, [[0, 0], [0.003, 0.002, K.paint], [0.006, depth, K.trim]], K.trim, hi ? 12 : 6);
  const m = hi ? n : Math.min(3, n), w = (h.b - h.a) / m; for (let k = 0; k < m; k++) { const a = h.a + w * (k + 0.42), b = h.a + w * (k + 1.0); panel(L, net, [a, (a + b) / 2, b], (s) => h.lo(clamp(s, h.a, h.b)) + 0.02, (s) => h.hi(clamp(s, h.a, h.b)) - 0.02, hi ? 2 : 1, slat, { off: (u) => lerp(-0.016, 0.002, u) }); }
}

/** Entrada ou saída na lateral ('s') com fundo escuro e lâminas em pé ou deitadas. low/high como em opening. */
export function sideVent(c, low, high, { depth = 0.06, bars = 0, view = 's', rim = K.paint, back = K.trim, barK = K.gloss } = {}) {
  const { net, L, hi, mid } = c, h = opening(net, view, low, high, 0.05); if (!mid) { panel(L, net, span(h.a, h.b, 3), h.lo, h.hi, 1, K.trim, { off: 0.014 }); return h; }
  c.holes.push(h); sweep(L, net, outline(net, h, hi ? 14 : 7), [[0, 0], [0.004, 0.003, rim], [0.009, 0.012, K.gloss], [0.014, depth, K.trim]]); panel(L, net, span(h.a, h.b, hi ? 8 : 4, false, h.knots), h.lo, h.hi, 1, back, { off: -depth });
  for (let k = 1; k <= bars; k++) { const v = k / (bars + 1); panel(L, net, span(lerp(h.a, h.b, 0.04), lerp(h.a, h.b, 0.96), hi ? 8 : 3), (s) => lerp(h.lo(s), h.hi(s), v - 0.03), (s) => lerp(h.lo(s), h.hi(s), v + 0.03), 1, barK, { off: -0.012 }); } return h;
}

/** Aletas do difusor: xs = posições; y0 base, h altura, d comprimento; z(x) = parede traseira. */
export function fins(c, xs, y0, h, d, out = 0.06, k = K.gloss) { const { L, f, hi } = c; for (const x of hi ? xs : xs.filter((_, i) => i % 2 === 0)) L.rbox(x, y0 + h / 2, f.rearZ(x, y0 + h) + d / 2 - out, 0.010, h, d, 0.004, k, { seg: 1 }); }

/** Aleta que acompanha o teto (ou a tampa) de z0 a z1 na posição x, com altura h. */
export function keel(c, g, x, z0, z1, h, k = K.gloss, mirror = true) {
  const { B, hi, mid } = c; if (!mid) return; const n = hi ? 12 : 5, A = g(0, 0)[2], E = g(0, 1)[2], at = (z) => { let v = clamp((A - z) / (A - E), 0, 1); for (let q = 0; q < 4; q++) { const e = g(clamp(x / Math.max(1e-6, g(1, v)[0]), 0, 1), v)[2] - z; v = clamp(v + e / (A - E), 0, 1); } return g(clamp(x / Math.max(1e-6, g(1, v)[0]), 0, 1), v)[1]; };
  for (const s of [-1, 1]) B.grid(n, 1, (i, j) => { const t = i / n, z = lerp(z0, z1, t); return [x + s * 0.004, at(z) + (j ? h * Math.min(1, t * 2.2) * (1 - 0.25 * t) : -0.006), z]; }, k, { mirror, ref: [x - s, 1, (z0 + z1) / 2] });
}

/** Tomada de ar em cima do teto: boca virada para a frente em z0, morre em z1. w: meia largura; h: altura da boca; w1: meia largura no fim. */
export function scoop(c, g, z0, z1, w, h, { k = K.gloss, w1 = w * 0.55, G = c.B } = {}) {
  const { hi, mid } = c; if (!mid) return; const n = hi ? 12 : 5, m = hi ? 10 : 6, A = g(0, 0)[2], E = g(0, 1)[2], base = (x, z) => { let v = clamp((A - z) / (A - E), 0, 1); for (let q = 0; q < 5; q++) v = clamp(v + (g(clamp(Math.abs(x) / Math.max(1e-6, g(1, v)[0]), 0, 1), v)[2] - z) / (A - E), 0, 1); return g(clamp(Math.abs(x) / Math.max(1e-6, g(1, v)[0]), 0, 1), v)[1]; };
  const P = (t, u, s = 1) => { const a = u * Math.PI, z = lerp(z0, z1, t), ww = lerp(w, w1, t) * s, x = -Math.cos(a) * ww * (1 + 0.12 * Math.sin(a) ** 2), up = Math.sin(a) ** 0.55 * h * s * (1 - t * t * 0.92) * Math.min(1, 0.86 + t * 1.6); return [x, base(x, z) - 0.006 + up, z]; };
  G.grid(n, m, (i, j) => P((i / n) ** 1.2, j / m), k, { ref: [0, base(0, (z0 + z1) / 2) - 0.1, (z0 + z1) / 2] });
  G.grid(1, m, (i, j) => { const p = P(0, j / m, i ? 0.86 : 1); return [p[0], p[1], p[2] - (i ? 0.004 : 0)]; }, k, { ref: [0, 0, z0 - 1] }); G.grid(1, m, (i, j) => { const p = P(0, j / m, 0.86); return i ? [0, base(0, z0) + 0.004, z0 - 0.07] : [p[0], p[1], p[2] - 0.004]; }, K.trim, { ref: [0, 0, z0 - 2] });
}

/** Furos redondos rasos na lataria, vistos de cima: list = [[x, z], …]; r: raio. */
export function dots(c, list, r, k = K.trim) { const { net, L, hi, mid } = c; if (!mid) return; const m = hi ? 12 : 6; for (const [x, z] of list) { const [s, t] = over(net, x, z), p = net.p(s, t), n = net.n(s, t), a = net.p(s + 0.05, t), u = [a[0] - p[0], a[1] - p[1], a[2] - p[2]], l = Math.hypot(...u), e = u.map((q) => q / l), f = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]]; L.grid(m, 1, (i, j) => { const g = (i / m) * Math.PI * 2, q = j ? r : 0; return [0, 1, 2].map((d) => p[d] + n[d] * 0.0018 + (e[d] * Math.cos(g) + f[d] * Math.sin(g)) * q); }, k, { ref: [p[0] - n[0], p[1] - n[1], p[2] - n[2]] }); } }

/** Espinha: filete saltado no eixo do carro, por cima do capô, do teto ou da tampa, de v0 a v1. */
export function spine(c, g, v0, v1, w, h, k = K.gloss) { const { L, hi, mid } = c; if (!mid) return; const n = hi ? 14 : 6; L.grid(n, 2, (i, j) => { const v = lerp(v0, v1, i / n), p = g(0, v), q = g(0.05, v); return [[0, w * 0.3, w / 2][j], p[1] + (q[1] - p[1]) * 0.1 + [h, h, -0.003][j], p[2]]; }, k, { ref: [0, -1, 0] }); }
