/**
 * Bed — caçamba aberta das picapes: borda superior que acompanha a lataria, paredes internas, assoalho com canaletas
 * e caixas de roda. Entra no lugar da tampa traseira quando a ficha tem `bed`.
 */
import { K } from '../CarGeo.js';
import { lerp, span } from './Surface.js';

/** o: { floor: altura do assoalho, rail: largura da borda, front: z da parede da frente, tail: espessura da tampa, wheel: [z, meio comprimento, altura, largura] } */
export function bed(c, sD, o) {
  const { net, L, I, J, hi, mid } = c, n = hi ? 34 : mid ? 12 : 5, a = net.p(sD, J), b = net.p(I, J), xi = net.p(net.sz(c.aR, J), J)[0] - o.rail, zi = b[2] + o.tail, S = span(sD, I, n), P = S.map((s) => net.p(s, J));
  const at = (p) => [Math.min(p[0], xi), p[1] + 0.006, Math.min(Math.max(p[2], zi), o.front)], Q = P.map(at), k = K.trim;
  L.grid(n, 2, (i, j) => (j === 0 ? P[i] : j === 1 ? [lerp(P[i][0], Q[i][0], 0.18), P[i][1] + 0.010, lerp(P[i][2], Q[i][2], 0.18)] : Q[i]), k, { ref: [0, 0, -2] });
  L.grid(n, hi ? 3 : 1, (i, j) => { const t = j / (hi ? 3 : 1), q = Q[i]; return [q[0], lerp(q[1], o.floor, t), q[2]]; }, k, { nrm: (i) => { const q = Q[i], m = q[0] > xi - 1e-3 ? 1 : 0, r = q[2] < zi + 1e-3 ? 1 : 0, l = Math.hypot(m, r) || 1; return [-m / l, 0.05, r / l]; } });
  L.grid(1, 1, (i, j) => [i * xi, o.floor, lerp(o.front, zi, j)], k, { nrm: () => [0, 1, 0] });
  L.grid(1, 1, (i, j) => [i * xi, lerp(a[1] + 0.006, o.floor, j), o.front], k, { nrm: () => [0, 0, -1] }); // parede atrás da cabine
  L.grid(1, 1, (i, j) => [i * a[0], a[1] + (j ? 0.006 : 0), lerp(a[2], o.front, j)], k, { nrm: () => [0, 1, 0] });
  if (!mid) return; const [wz, wl, wh, ww] = o.wheel; L.rbox(xi - ww / 2, o.floor + wh / 2, wz, ww, wh, wl * 2, 0.03, k, { seg: 1 });
  if (hi) for (let i = 0; i < 6; i++) L.rbox(0.055 + i * 0.125, o.floor + 0.004, (o.front + zi) / 2, 0.044, 0.012, o.front - zi - 0.10, 0.002, k, { seg: 1 });
}
