/**
 * Surface — superfícies curvas para as carrocerias realistas.
 * Net é uma B-spline bicúbica sobre uma malha de pontos de controle: a curvatura é contínua,
 * então o reflexo corre liso pela lataria. Aberturas (caixas de roda, grade, faróis) são recortadas
 * de verdade na superfície, com borda, profundidade e fundo.
 *
 * Convenção: s anda em volta do carro (centro da frente → lado esquerdo → centro da traseira),
 * t sobe da soleira até o capô ou a janela. Só a metade esquerda é gerada; a direita é espelhada.
 */
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fnOf = (f) => (typeof f === 'function' ? f : () => f);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Net {
  /**
   * rows[i][j] = [x, y, z]; i: em volta do carro, j: de baixo para cima.
   * crease: vincos — { t: { linha: força }, s: { coluna: força } }, força de 0 (macio) a 1 (aresta viva).
   * T(j) e S(i) convertem a linha/coluna da ficha para a coordenada da superfície.
   */
  constructor(rows, crease = {}) {
    const mixp = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), split = (list, cr, mix) => { const out = [], at = []; list.forEach((v, i) => { const c = cr?.[i]; if (c && i > 0) out.push(mix(v, list[i - 1], 1 - c)); at.push(out.length); out.push(v); if (c && i < list.length - 1) out.push(mix(v, list[i + 1], 1 - c)); }); return [out, at]; }, idx = (at) => (v) => { const i = Math.min(at.length - 2, Math.max(0, Math.floor(v))); return at[i] + (at[i + 1] - at[i]) * (v - i); };
    let at; rows = rows.map((r) => { const [o, a] = split(r, crease.t, mixp); at = a; return o; }); this.T = idx(at); [rows, at] = split(rows, crease.s, (a, b, t) => a.map((p, j) => mixp(p, b[j], t))); this.S = idx(at);
    const I = (this.I = rows.length - 1), J = (this.J = rows[0].length - 1), W = (this.W = J + 3), P = (this.P = new Float64Array((I + 3) * W * 3));
    const put = (i, j, p) => { const k = ((i + 1) * W + j + 1) * 3; P[k] = p[0]; P[k + 1] = p[1]; P[k + 2] = p[2]; }, ext = (r) => { const e = (a, b) => a.map((v, k) => 2 * v - b[k]); return [e(r[0], r[1]), ...r, e(r[J], r[J - 1])]; }, mir = (r) => r.map((p) => [-p[0], p[1], p[2]]);
    [mir(rows[1]), ...rows, mir(rows[I - 1])].forEach((r, i) => ext(r).forEach((p, j) => put(i - 1, j - 1, p)));
    this.a = new Float64Array(4); this.b = new Float64Array(4); this.da = new Float64Array(4); this.db = new Float64Array(4);
  }
  _w(u, w) { const v = 1 - u; w[0] = (v * v * v) / 6; w[1] = (3 * u * u * u - 6 * u * u + 4) / 6; w[2] = (-3 * u * u * u + 3 * u * u + 3 * u + 1) / 6; w[3] = (u * u * u) / 6; }
  _d(u, w) { const v = 1 - u; w[0] = -(v * v) / 2; w[1] = (3 * u * u - 4 * u) / 2; w[2] = (-3 * u * u + 2 * u + 1) / 2; w[3] = (u * u) / 2; }
  _sum(i, j, a, b) { const P = this.P, W = this.W; let x = 0, y = 0, z = 0; for (let m = 0; m < 4; m++) { const am = a[m]; if (!am) continue; let k = ((i + m) * W + j) * 3; for (let n = 0; n < 4; n++, k += 3) { const w = am * b[n]; x += w * P[k]; y += w * P[k + 1]; z += w * P[k + 2]; } } return [x, y, z]; }
  /** Ponto da superfície. */
  p(s, t) { const i = clamp(Math.floor(s), 0, this.I - 1), j = clamp(Math.floor(t), 0, this.J - 1); this._w(s - i, this.a); this._w(t - j, this.b); return this._sum(i, j, this.a, this.b); }
  /** Normal para fora. */
  n(s, t) { const i = clamp(Math.floor(s), 0, this.I - 1), j = clamp(Math.floor(t), 0, this.J - 1), u = s - i, v = t - j; this._w(u, this.a); this._w(v, this.b); this._d(u, this.da); this._d(v, this.db); return norm(cross(this._sum(i, j, this.da, this.b), this._sum(i, j, this.a, this.db))); }
  _solve(f, a, b) { let fa = f(a); for (let k = 0; k < 26; k++) { const m = (a + b) / 2, fm = f(m); if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; }
  /** s em que z vale o pedido (z só diminui da frente para trás). */
  sz(z, t, a = 0, b = this.I) { return this._solve((s) => this.p(s, t)[2] - z, a, b); }
  /** s em que x vale o pedido, na frente (rear=false) ou na traseira. */
  sx(x, t, rear = false) { const m = this.I / 2; return rear ? this._solve((s) => this.p(s, t)[0] - x, m, this.I) : this._solve((s) => x - this.p(s, t)[0], 0, m); }
  ty(s, y, a = 0, b = this.J) { return this._solve((t) => y - this.p(s, t)[1], a, b); }
  /** Coordenada do mundo → (s, t). view: 'f' frente (x, y), 'r' traseira (x, y), 's' lateral (z, y). */
  loc(view, c, y, t = this.J * 0.5) { let s = 0; if (view !== 's' && c < 1e-4) { s = view === 'r' ? this.I : 0; return [s, this.ty(s, y)]; } for (let k = 0; k < 7; k++) { s = view === 's' ? this.sz(c, t) : this.sx(c, t, view === 'r'); t = this.ty(s, y); } return [s, t]; }
  /** Caminho contínuo entre pontos do mundo. pts: [c, y] ou [c, y, view]. */
  path(view, pts, step = 0.06) {
    if (view === 'st') return pts; // já em coordenadas da superfície
    const out = []; for (let k = 0; k < pts.length - 1; k++) { const [a, b, va = view] = pts[k], [c, d, vb = view] = pts[k + 1]; if (va !== vb) { const A = this.loc(va, a, b), B = this.loc(vb, c, d); for (let i = 0; i < 6; i++) out.push([lerp(A[0], B[0], i / 6), lerp(A[1], B[1], i / 6)]); continue; } const n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / step)); for (let i = 0; i < n; i++) out.push(this.loc(va, lerp(a, c, i / n), lerp(b, d, i / n))); }
    const e = pts[pts.length - 1]; out.push(this.loc(e[2] || view, e[0], e[1])); return out;
  }
}

/** Amostras de a até b; round concentra nas pontas (arcos); knots: posições obrigatórias. */
export function span(a, b, n, round = false, knots = []) {
  const o = []; for (let i = 0; i <= n; i++) o.push(round ? a + ((b - a) * (1 - Math.cos((i / n) * Math.PI))) / 2 : lerp(a, b, i / n));
  for (const k of knots) if (k > a + 1e-6 && k < b - 1e-6) { let best = 1, d = 1e9; for (let i = 1; i < n; i++) if (Math.abs(o[i] - k) < d) { d = Math.abs(o[i] - k); best = i; } if (d < ((b - a) / n) * 0.45) o[best] = k; else o.push(k); }
  return o.sort((x, y) => x - y);
}

/** Faixa da superfície entre lo(s) e hi(s). off afasta da lataria (positivo = para fora). */
export function panel(G, net, S, lo, hi, nt, kind, { off = 0, col = null } = {}) {
  const L = S.map(fnOf(lo)), H = S.map(fnOf(hi)), O = fnOf(off), N = [], at = (i, j) => i * (nt + 1) + j;
  for (let i = 0; i < S.length; i++) for (let j = 0; j <= nt; j++) N.push(net.n(S[i], lerp(L[i], H[i], j / nt)));
  G.grid(S.length - 1, nt, (i, j) => { const p = net.p(S[i], lerp(L[i], H[i], j / nt)), n = N[at(i, j)], o = O(i / (S.length - 1), j / nt); return [p[0] + n[0] * o, p[1] + n[1] * o, p[2] + n[2] * o]; }, kind, { flip: false, nrm: (i, j) => N[at(i, j)], col });
}

/** Interpola linearmente uma lista ordenada de [s, t]. */
const poly = (P) => (s) => { let k = 0; while (k < P.length - 2 && P[k + 1][0] < s) k++; const [a, b] = P[k], [c, d] = P[k + 1]; return lerp(b, d, clamp((s - a) / (c - a || 1e-9), 0, 1)); };

/** Abertura de contorno livre: pontos do mundo da borda de baixo e da de cima, na ordem de s. */
export function opening(net, view, low, high, step = 0.05) { const A = net.path(view, low, step), B = net.path(view, high, step), a = Math.min(A[0][0], B[0][0]), b = Math.max(A[A.length - 1][0], B[B.length - 1][0]), kn = [...low, ...high].slice(1, -1).map((p) => net.loc(p[2] || view, p[0], p[1])[0]); if (low[0][0] === 0 && view !== 's') A[0][0] = B[0][0] = 0; if (low[low.length - 1][0] === 0 && view !== 's') A[A.length - 1][0] = B[B.length - 1][0] = net.I; return { a: low[0][0] === 0 && view === 'f' ? 0 : a, b: low[low.length - 1][0] === 0 && view === 'r' ? net.I : b, lo: poly(A), hi: poly(B), knots: kn }; }
/** Abertura redonda (vista de frente ou de trás). */
export function circle(net, view, cx, cy, r) {
  const t0 = net.loc(view, cx, cy)[1], s1 = net.sx(cx - r, t0, view === 'r'), s2 = net.sx(cx + r, t0, view === 'r'), at = (dir) => (s) => { const m = net.ty(s, cy), f = (t) => { const p = net.p(s, t); return Math.hypot(p[0] - cx, p[1] - cy) - r; }; if (f(m) >= 0) return m; return net._solve(f, m, clamp(m + dir * 7, 0, net.J)); };
  return { a: Math.min(s1, s2), b: Math.max(s1, s2), lo: at(-1), hi: at(1), round: true, knots: [], circle: [cx, cy, r] };
}
/** Caixa de roda: corta de baixo até o arco. */
export function arch(net, z0, y0, R) { const a = net.sz(z0 + R, 3), b = net.sz(z0 - R, 3); return { a, b, lo: null, hi: (s) => { const d = net.p(s, 3)[2] - z0; return net.ty(s, Math.max(net.p(s, 0)[1] + 1e-3, y0 + Math.sqrt(Math.max(0, R * R - d * d)))); /* carro alto: o arco nunca passa abaixo da soleira */ }, round: true, knots: [], arch: true }; }

/** Linhas de t usadas por toda a lataria: igualmente espaçadas, passando pelos vincos. */
export function lattice(net, dt, lines = []) { const n = Math.max(2, Math.round(net.J * dt)); return span(0, net.J, n, false, lines.map((j) => net.T(j))); }

/**
 * Pinta a superfície de a até b desviando das aberturas. Todas as faixas usam as mesmas linhas de t
 * (dobradas até a borda onde há abertura), então vizinhas compartilham os vértices e não abrem fresta.
 * As aberturas são limitadas a [lo, hi]: assim a mesma chapa pode ser cortada em duas faixas de cores diferentes.
 */
export function carve(G, net, a, b, lo, hi, holes, kind, ds, lat, col = null, cuts = []) {
  const ev = [a, b, ...cuts.filter((e) => e > a + 1e-5 && e < b - 1e-5)]; for (const h of holes) for (const e of [h.a, h.b]) if (e > a + 1e-5 && e < b - 1e-5) ev.push(e); ev.sort((x, y) => x - y); const L = fnOf(lo), H = fnOf(hi), C = (f) => (s) => clamp(f(s), L(s), Math.max(L(s), H(s)));
  for (let k = 0; k < ev.length - 1; k++) {
    const s0 = ev[k], s1 = ev[k + 1]; if (s1 - s0 < 1e-5) continue; const m = (s0 + s1) / 2, act = holes.filter((h) => h.a < m && h.b > m).sort((p, q) => (p.lo ? p.lo(m) : -1) - (q.lo ? q.lo(m) : -1)), round = act.some((h) => h.round), S = span(s0, s1, Math.max(round ? Math.ceil(ds * 2.2) : 1, Math.ceil((s1 - s0) * ds)), round, act.flatMap((h) => h.knots));
    // cantos de aberturas vizinhas entram como linhas extras que morrem na linha mais próxima do outro lado
    const extra = []; for (const h of holes) { const at0 = Math.abs(h.b - s0) < 1e-5, at1 = Math.abs(h.a - s1) < 1e-5; if (at0 || at1) for (const e of h.lo ? [h.lo, h.hi] : [h.hi]) { const v = e(at0 ? s0 : s1), u = lat.reduce((p, q) => (Math.abs(q - v) < Math.abs(p - v) ? q : p)); extra.push({ v, line: (s) => { const w = clamp((s - s0) / (s1 - s0), 0, 1); return lerp(v, u, at0 ? w : 1 - w); } }); } }
    const band = (f, g) => {
      const F = S.map(f), Q = S.map((s, i) => Math.max(F[i], g(s))); if (Math.max(...Q.map((v, i) => v - F[i])) < 0.004) return; const lo2 = Math.min(...F), hi2 = Math.max(...Q); let i0 = 0, i1 = lat.length - 1; while (i0 < i1 - 1 && lat[i0 + 1] <= lo2 + 1e-9) i0++; while (i1 > i0 + 1 && lat[i1 - 1] >= hi2 - 1e-9) i1--;
      const T = [...lat.slice(i0, i1 + 1).map((v) => ({ v, line: () => v })), ...extra.filter((e) => e.v > lat[i0] && e.v < lat[i1])].sort((p, q) => p.v - q.v).map((e) => S.map(e.line)), n = T.length, t = (i, j) => clamp(T[j][i], F[i], Q[i]), N = [];
      for (let i = 0; i < S.length; i++) for (let j = 0; j < n; j++) N.push(net.n(S[i], t(i, j))); G.grid(S.length - 1, n - 1, (i, j) => net.p(S[i], t(i, j)), kind, { flip: false, col, nrm: (i, j) => N[i * n + j], mask: (i, j) => t(i, j + 1) - t(i, j) < 1e-7 && t(i + 1, j + 1) - t(i + 1, j) < 1e-7 });
    };
    let from = L; for (const h of act) { if (h.lo) band(from, C(h.lo)); from = C(h.hi); } band(from, H);
  }
}

/** Contorno de uma abertura, sentido anti-horário vista de fora. */
export function outline(net, h, n = 16) {
  const S = span(h.a, h.b, n, h.round, h.knots), A = S.map((s) => [s, h.lo(s)]), B = S.slice().reverse().map((s) => [s, h.hi(s)]), front = h.a < 1e-6, rear = h.b > net.I - 1e-6;
  const pts = []; let last = null; for (const p of rear ? [...B, ...A] : [...A, ...B]) { const w = net.p(p[0], p[1]); if (last && Math.hypot(w[0] - last[0], w[1] - last[1], w[2] - last[2]) < 0.004) continue; pts.push(p); last = w; } if (!front && !rear) pts.push(pts[0]); return { pts, open: front || rear, hole: true };
}

/** Perfil varrido ao longo de um contorno: prof = [[para dentro, profundidade, tipo], …] (o tipo vale do ponto anterior até ele). */
export function sweep(G, net, line, prof, { col = null } = {}) {
  if (line.hole) prof = [[-0.004, 0.0009, 0], [prof[0][0], prof[0][1], prof[1][2]], ...prof.slice(1)]; // a borda nasce por baixo da lataria, sem fresta
  const Q = line.pts, n = Q.length, closed = !line.open, P = Q.map(([s, t]) => net.p(s, t)), N = Q.map(([s, t]) => net.n(s, t)), D = [];
  for (let i = 0; i < n; i++) { const a = P[i > 0 ? i - 1 : closed ? n - 2 : 0], b = P[i], c = P[i < n - 1 ? i + 1 : closed ? 1 : n - 1], d1 = i > 0 || closed ? norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]) : null, d2 = i < n - 1 || closed ? norm([c[0] - b[0], c[1] - b[1], c[2] - b[2]]) : null, i1 = d1 && norm(cross(N[i], d1)), i2 = d2 && norm(cross(N[i], d2)); let v = i1 && i2 ? [i1[0] + i2[0], i1[1] + i2[1], i1[2] + i2[2]] : i1 || i2; const l = Math.hypot(...v), k = i1 && i2 ? Math.min(2.2, 2 / Math.max(0.3, l)) / Math.max(l, 1e-6) : 1; v = v.map((x) => x * k); if (!closed && !line.noSnap && (i === 0 || i === n - 1)) v[0] = 0; D.push(v); } // as pontas abertas fecham no eixo do carro
  const at = (i, [d, h]) => [P[i][0] + D[i][0] * d - N[i][0] * h, P[i][1] + D[i][1] * d - N[i][1] * h, P[i][2] + D[i][2] * d - N[i][2] * h];
  for (let k = 1; k < prof.length; k++) G.grid(n - 1, 1, (i, j) => at(i, prof[k - 1 + j]), prof[k][2], { flip: false, col });
}
/** Risco fino sobre a lataria (vincos de porta, capô, para-choque). */
export function seam(G, net, pts, w, kind, off = 0.0016) { sweep(G, net, { pts, open: true, noSnap: true }, [[-w / 2, -off], [w / 2, -off, kind]]); }

/** Superfície lisa entre quatro bordas: frente F(u), trás B(u), lateral S(v) e a linha central C(v). add(p): relevo. */
export function coons(F, B, S, C, add = null) {
  const F0 = F(0), F1 = F(1), B0 = B(0), B1 = B(1);
  const f = (u, v) => { const a = F(u), b = B(u), c = C(v), d = S(v), o = [0, 0, 0]; for (let k = 0; k < 3; k++) { const h = k === 1 ? u * u : u; o[k] = (1 - h) * c[k] + h * d[k] + (1 - v) * a[k] + v * b[k] - ((1 - v) * ((1 - h) * F0[k] + h * F1[k]) + v * ((1 - h) * B0[k] + h * B1[k])); } if (add) o[1] += add(o[0], o[2], u, v); return o; };
  f.n = (u, v) => { const e = 1e-3, a = f(Math.max(0, u - e), v), b = f(Math.min(1, u + e), v), c = f(u, Math.max(0, v - e)), d = f(u, Math.min(1, v + e)), n = norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]])); if (u < 1e-6) n[0] = 0; return n[1] < 0 ? n.map((x) => -x) : n; };
  return f;
}
/** Desenha uma superfície f(u, v) com normal própria. sub: [u0, u1, v0, v1]. */
export function sheet(G, f, nu, nv, kind, { sub = [0, 1, 0, 1], off = 0, mask = null, us = null, vs = null } = {}) {
  const U = us || span(sub[0], sub[1], nu), V = vs || span(sub[2], sub[3], nv), N = []; for (const u of U) for (const v of V) N.push(f.n(u, v)); const at = (i, j) => N[i * V.length + j];
  const P = (i, j) => { const p = f(U[i], V[j]), n = at(i, j); return [p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off]; };
  const a = P(0, 0), b = P(U.length - 1, 0), c = P(U.length - 1, V.length - 1), up = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]])[1] > 0;
  G.grid(U.length - 1, V.length - 1, P, kind, { flip: !up, nrm: at, mask });
}
export { lerp, clamp, cross, norm };
