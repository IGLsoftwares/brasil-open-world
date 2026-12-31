/**
 * Classic — peças dos carros de para-lama separado e para-choque cromado (Fusca, Kombi): para-lama bojudo em volta da roda,
 * estribo, lâmina de para-choque com garras, farol redondo em pé e tiras curvas sobre o capô.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp } from './Surface.js';
import { smooth } from './Detail.js';

/** Cromo antigo: claro também na sombra. */
export const CHROME = [0.74, 0.75, 0.77, 0.17, 0.62];
const bez = (P, t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return P[0].map((_, k) => a * P[0][k] + b * P[1][k] + c * P[2][k] + d * P[3][k]); };

/**
 * Para-lama bojudo. axle: z da roda; dir: 1 dianteiro, -1 traseiro; S: seções em volta da roda, da ponta de fora do carro até a porta —
 * [ângulo do lábio (graus, 0 = ponta do carro), z e y da emenda com a carroceria, raio do bojo, meia largura do bojo].
 * lip: raio da boca da roda; x: meia largura da boca. Devolve at(u, v) para apoiar farol, lanterna e seta.
 */
export function fender(c, { axle, dir, S, lip, x, kind = K.paint }) {
  const { L, f, hi, mid } = c, wd = [0, 0.02, 0.04, 0.03, 0.05][c.kit.fenders || 0] || 0, Q = smooth(S, 4), n = hi ? 26 : mid ? 14 : 7, m = hi ? 9 : mid ? 5 : 3;
  const row = (u) => { const k = clamp(u, 0, 1) * (Q.length - 1), i = Math.min(Q.length - 2, Math.floor(k)); return Q[i].map((v, j) => lerp(v, Q[i + 1][j], k - i)); }, X = x + wd;
  const at = (u, v) => { const [deg, zj, yj, r, w] = row(u), a = (deg * Math.PI) / 180, ca = Math.cos(a) * dir, sa = Math.sin(a), y = Math.max(yj, 0.2), J = [f.xSide(zj, y) - 0.006, yj, zj], E = [X, f.R + lip * sa, axle + lip * ca], W = w + wd; return bez([J, [lerp(J[0], W, 0.62), lerp(J[1], f.R + r * 1.02 * sa, 0.62), lerp(J[2], axle + r * 1.02 * ca, 0.62)], [W + 0.012, f.R + lerp(lip, r, 0.80) * sa, axle + lerp(lip, r, 0.80) * ca], E], v); };
  L.grid(n, m, (i, j) => at(i / n, j / m), kind, { ref: [0.35, f.R - 0.1, axle] });
  // borda da boca: dobra para dentro e parede escura até a caixa de roda
  if (mid) L.grid(n, 2, (i, j) => { const [deg] = row(i / n), a = (deg * Math.PI) / 180, r = lip - [0, 0.006, 0.004][j]; return [X - [0, 0.012, 0.055][j], f.R + r * Math.sin(a), axle + r * Math.cos(a) * dir]; }, kind, { ref: [X, f.R, axle], inward: true });
  L.grid(n, 1, (i, j) => { const [deg] = row(i / n), a = (deg * Math.PI) / 180; return [j ? 0.34 : X - 0.05, f.R + (lip + 0.012) * Math.sin(a), axle + (lip + 0.012) * Math.cos(a) * dir]; }, K.trim, { ref: [0.5, f.R, axle], inward: true });
  return at;
}

/** Lâmina de para-choque de seção curva: P = pontos [x, z] do meio para o lado; y, h: centro e altura; garras em gx. */
export function blade2(c, P, y, h, { d = 0.030, k = K.chrome, gx = [], bar = 0 } = {}) {
  const { L, hi, mid } = c, col = k === K.chrome ? CHROME : null, Q = smooth(P, hi ? 4 : 2), n = Q.length - 1, s = Math.sign(P[0][1]), nr = (i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; const o = [-dz / l * s, dx / l * s]; return i === 0 ? [0, s] : o[1] * s < -0.2 ? [-o[0], -o[1]] : o; };
  const sec = hi ? [[-0.5, -d], [-0.5, -0.006], [-0.36, 0], [0, 0.007], [0.36, 0], [0.5, -0.006], [0.5, -d]] : [[-0.5, -d], [-0.5, 0], [0.5, 0], [0.5, -d]];
  L.grid(n, sec.length - 1, (i, j) => { const [ax, az] = nr(i), o = sec[j][1]; return [Math.max(0, Q[i][0] + ax * o), y + sec[j][0] * h, Q[i][1] + az * o]; }, k, { ref: [0, y, 0], col });
  L.grid(1, 1, (i, j) => { const [ax, az] = nr(n); return [Q[n][0] - ax * d * i, y + (j - 0.5) * h, Q[n][1] - az * d * i]; }, k, { ref: [0, y, Q[n][1]], col });
  const zAt = (x) => { let i = 0; while (i < n - 1 && Q[i + 1][0] < x) i++; return lerp(Q[i][1], Q[i + 1][1], clamp((x - Q[i][0]) / (Q[i + 1][0] - Q[i][0] || 1), 0, 1)); };
  if (mid) for (const x of gx) { L.rbox(x, y + 0.012, zAt(x) + s * 0.006, 0.038, h * 1.75, 0.044, 0.016, k, { seg: hi ? 2 : 1, col }); if (bar) L.tube([[0, y + bar, zAt(0) + s * 0.004], [x * 0.7, y + bar, zAt(x * 0.7) + s * 0.004], [x, y + bar * 0.55, zAt(x) + s * 0.010]], 0.011, hi ? 8 : 5, k, { col }); }
  return zAt;
}

/** Farol redondo em pé: carcaça da cor do carro, aro cromado e vidro abaulado. p: centro do aro; r: raio; tilt: quanto olha para cima. */
export function roundLamp(c, [x, y, z], r, { tilt = 0, depth = 0.10, shell = K.paint, side = 0 } = {}) {
  const { L, hi, mid } = c, seg = hi ? 28 : mid ? 14 : 8, rot = [-tilt, side, 0];
  if (mid) L.lathe(x, y, z, [[-depth, r * 0.70], [-depth * 0.45, r * 1.05], [-0.010, r * 1.12]], seg, shell, { axis: 'z', rot });
  L.lathe(x, y, z, hi ? [[-0.012, r * 1.13], [0.002, r * 1.12], [0.010, r * 1.04], [0.006, r * 0.95]] : [[-0.012, r * 1.13], [0.008, r * 1.02]], seg, K.chrome, { axis: 'z', rot, col: CHROME });
  L.lathe(x, y, z, hi ? [[0.006, r * 0.95], [0.016, r * 0.70], [0.022, r * 0.36], [0.024, 0.001]] : [[0.008, r * 1.02], [0.022, 0.001]], seg, K.head, { axis: 'z', rot });
}
