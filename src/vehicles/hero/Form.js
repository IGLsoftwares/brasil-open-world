/**
 * Form — monta a malha de controle da carroceria e da cabine a partir de curvas de medida: meia largura,
 * altura do ombro, borda do capô e da janela, perfil do bico e da traseira. Cada ficha traz só as curvas
 * do carro; daqui sai a mesma malha de 24 linhas × 9 colunas usada por HeroBody.
 */
import { lerp, clamp } from './Surface.js';

/** Curva por pontos [z, valor] em qualquer ordem: passa por todos e não faz barriga entre eles. */
export function curve(P) {
  if (typeof P === 'number') return () => P; const A = P.slice().sort((a, b) => a[0] - b[0]), n = A.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((A[i + 1][1] - A[i][1]) / (A[i + 1][0] - A[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (z) => { if (z <= A[0][0]) return A[0][1]; if (z >= A[n - 1][0]) return A[n - 1][1]; let i = 0; while (A[i + 1][0] < z) i++; const h = A[i + 1][0] - A[i][0], t = (z - A[i][0]) / h, u = 1 - t; return A[i][1] * u * u * (1 + 2 * t) + A[i + 1][1] * t * t * (3 - 2 * t) + h * t * u * (m[i] * u - m[i + 1] * t); };
}

/**
 * Laterais. S.z: posições da frente para trás; curvas em z — w: meia largura, yw: altura do ombro, xt/yt: borda do
 * capô ou da janela, sill: soleira, tuck: recuo da soleira, waist: recuo no meio da porta, hump: para-lama mais alto que o capô.
 * fy: alturas das colunas de baixo (0 = soleira, 1 = ombro); cap: colunas entre o ombro e a borda [avanço, subida].
 */
export function sides(S) {
  const c = {}; for (const k of ['w', 'yw', 'xt', 'yt', 'sill', 'tuck', 'waist', 'hump', 'low']) c[k] = curve(S[k] ?? 0); const fy = S.fy || [0, 0.028, 0.235, 0.50, 0.80], cap = S.cap || [[0.17, 0.60], [0.57, 0.88]];
  return S.z.map((z) => { const w = c.w(z), y5 = c.yw(z), y0 = c.sill(z), xt = c.xt(z), yt = c.yt(z), tk = c.tuck(z), ws = c.waist(z), h = c.hump(z), lo = c.low(z), y = (k) => lerp(y0, y5, k); return [[w - tk - 0.024, y0, z], [w - tk, y(fy[1]), z], [w - lerp(tk, ws, 0.45) + lo, y(fy[2]), z], [w - ws, y(fy[3]), z], [w - ws * 0.28, y(fy[4]), z], [w, y5, z], [lerp(w, xt, cap[0][0]), lerp(y5, yt, cap[0][1]) + h, z], [lerp(w, xt, cap[1][0]), lerp(y5, yt, cap[1][1]) + h * 0.8, z], [xt, yt, z]]; });
}

/**
 * Ponta do carro (bico ou traseira), do centro para o canto. prof: nove pontos [y, z] no eixo do carro; edge: seção vizinha da lateral.
 * xs: meia largura de cada linha; bow: quanto cada linha recua; gy: quanto a altura já segue a lateral; gz: quanto o perfil achata; kx: quanto a largura segue a seção lateral.
 */
export function tip(E, edge) {
  const dir = E.rear ? -1 : 1, z0 = dir * Math.max(...E.prof.map((p) => p[1] * dir)), w = Math.max(...edge.map((p) => p[0])), gy = E.gy || [0, 0.03, 0.12, 0.45, 0.82], gz = E.gz || [0, 0, 0.05, 0.30, 0.66], kx = E.kx || [0, 0.15, 0.45, 0.85, 1];
  return E.xs.map((x, r) => E.prof.map(([y, z], j) => { const b = E.bow[r] + (E.top?.[r] || 0) * Math.max(0, (j - 5) / 3); return [x * lerp(1, edge[j][0] / w, kx[r]), lerp(y, edge[j][1], gy[r]), z0 + (z - z0) * (1 - gz[r]) - dir * b]; }));
}

/** Malha completa da carroceria. F = { side, nose, tail }; axle: meio entre-eixos; kit: para-lamas e para-choque da oficina. */
export function body(F, axle, kit = {}) {
  const side = sides(F.side), nose = tip(F.nose, side[0]), tail = tip({ ...F.tail, rear: true }, side[side.length - 1]).reverse(), wd = [0, 0.035, 0.07][kit.fenders || 0], g = (z) => Math.exp(-(((z - axle) / 0.44) ** 6)) + Math.exp(-(((z + axle) / 0.46) ** 6)), wj = [0.7, 1, 1, 1, 1, 0.9, 0.6, 0.25, 0], mouth = kit.frontBumper === 3 ? 0.012 : 0;
  return [...nose.map((r) => r.map(([x, y, z], j) => [x, y, z + (j > 0 && j < 4 ? mouth : 0)])), ...side.map((r) => r.map(([x, y, z], j) => [x + wd * g(z) * wj[j], y, z])), ...tail];
}

/**
 * Cabine: doze linhas, do meio do para-brisa ao meio do vidro de trás. Cada uma é [bx, by, bz, rx, ry, rz] (base e borda do teto)
 * ou [z, rx, ry, rz], com a base tirada da borda da janela da lateral. bulge: quanto o vidro é abaulado.
 */
export function cabin(F, rows, bulge = [0.012, 0.030], up = 0.008) {
  const xt = curve(F.side.xt), yt = curve(F.side.yt);
  return rows.map((r, i) => { const [bx, by, bz, rx, ry, rz] = r.length === 6 ? r : [xt(r[0]) - 0.010, yt(r[0]) + up, r[0], r[1], r[2], r[3]], q = clamp(Math.min(i, 11 - i) / 4.5, 0, 1), b = lerp(bulge[0], bulge[1], q), dx = bx - rx, dz = bz - rz, l = Math.hypot(dx, dz, ry - by) || 1, side = i < 6 ? 1 : -1, nx = i === 0 || i === 11 ? 0 : lerp(0.2, 1, q), ny = lerp(0.9, 0.12, q), nz = side * lerp(0.5, 0, q); void l;
    const mid = (t, k) => [lerp(bx, rx, t) + nx * b * k, lerp(by, ry, t) + ny * b * k, lerp(bz, rz, t) + nz * b * k]; return [[bx, by, bz], mid(0.35, 1), mid(0.69, 0.85), [rx, ry, rz]]; });
}
