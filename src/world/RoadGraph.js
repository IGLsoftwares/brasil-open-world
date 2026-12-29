/**
 * RoadGraph — malha viária como grafo, para o GPS. Junta a grade da cidade, o anel rodoviário e as
 * estradas das regiões. `route` devolve o caminho mais curto pelas ruas (Dijkstra).
 */
import { CITY, roadCenter as c } from './CityLayout.js';
export class RoadGraph {
  constructor() {
    this.nodes = []; this.key = new Map(); const N = CITY.N, R = CITY.RING; for (let k = 0; k <= N; k++) for (let m = 0; m <= N; m++) { if (k) this.link([c(k - 1), c(m)], [c(k), c(m)]); if (m) this.link([c(k), c(m - 1)], [c(k), c(m)]); }
    for (const s of [-1, 1]) { const col = [[s * R, -R], ...[2, 5, 8, 10].map((m) => [s * R, c(m)])]; for (let i = 1; i < col.length; i++) this.link(col[i - 1], col[i]); for (const m of [2, 5, 8, 10]) this.link([s * R, c(m)], [c(s < 0 ? 0 : N), c(m)]); }
    const top = [[-R, -R], ...[0, 5, 10].map((k) => [c(k), -R]), [R, -R]]; for (let i = 1; i < top.length; i++) this.link(top[i - 1], top[i]); for (const k of [0, 5, 10]) this.link([c(k), -R], [c(k), c(0)]);
  }
  node(x, z) { const k = `${Math.round(x)},${Math.round(z)}`; let i = this.key.get(k); if (i === undefined) { i = this.nodes.length; this.nodes.push({ x, z, e: [] }); this.key.set(k, i); } return i; }
  link(a, b, w = 1) { const i = this.node(...a), j = this.node(...b), d = Math.hypot(a[0] - b[0], a[1] - b[1]) * w; this.nodes[i].e.push([j, d]); this.nodes[j].e.push([i, d]); }
  /** Acrescenta uma estrada; as pontas se ligam ao nó existente mais próximo. */
  road(pts, w = 1) { const near = (p) => { let b = null, bd = 60; for (const n of this.nodes) { const d = Math.hypot(n.x - p[0], n.z - p[1]); if (d < bd) { bd = d; b = n; } } return b && bd > 0.5 ? [b.x, b.z] : null; }; const a = near(pts[0]), b = near(pts[pts.length - 1]); for (let i = 1; i < pts.length; i++) this.link(pts[i - 1], pts[i], w); if (a) this.link(a, pts[0]); if (b) this.link(pts[pts.length - 1], b); }
  _seg(x, z) { let best = null, bd = 1e9; this.nodes.forEach((n, i) => { for (const [j] of n.e) { if (j < i) continue; const m = this.nodes[j], ux = m.x - n.x, uz = m.z - n.z, t = Math.max(0, Math.min(1, ((x - n.x) * ux + (z - n.z) * uz) / (ux * ux + uz * uz || 1))), px = n.x + ux * t, pz = n.z + uz * t, d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; best = { i, j, x: px, z: pz }; } } }); return best; }
  /** Ponto de rua mais próximo e o rumo da via ali. */
  nearest(x, z) { const s = this._seg(x, z), a = this.nodes[s.i], b = this.nodes[s.j]; return { x: s.x, z: s.z, h: Math.atan2(b.x - a.x, b.z - a.z) }; }
  /** Rota [{x, z}…] e comprimento em metros. */
  route(ax, az, bx, bz) {
    const S = this._seg(ax, az), E = this._seg(bx, bz); if (!S || !E) return null; const L = (p, q) => Math.hypot(p.x - q.x, p.z - q.z); if ((S.i === E.i && S.j === E.j) || (S.i === E.j && S.j === E.i)) return { pts: [S, E, { x: bx, z: bz }], len: L(S, E) + L(E, { x: bx, z: bz }) };
    const N = this.nodes, D = new Float64Array(N.length).fill(1e18), P = new Int32Array(N.length).fill(-1), done = new Uint8Array(N.length), heap = [], push = (i, d) => { heap.push([d, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let k = 0; for (;;) { let a = 2 * k + 1; if (a >= heap.length) break; if (a + 1 < heap.length && heap[a + 1][0] < heap[a][0]) a++; if (heap[k][0] <= heap[a][0]) break; [heap[a], heap[k]] = [heap[k], heap[a]]; k = a; } } return t; };
    for (const i of [S.i, S.j]) { D[i] = L(S, N[i]); push(i, D[i]); } const goal = new Set([E.i, E.j]); let left = 2; while (heap.length && left) { const [d, i] = pop(); if (done[i]) continue; done[i] = 1; if (goal.has(i)) left--; for (const [j, w] of N[i].e) if (d + w < D[j]) { D[j] = d + w; P[j] = i; push(j, D[j]); } }
    const di = D[E.i] + L(E, N[E.i]), dj = D[E.j] + L(E, N[E.j]); let k = di < dj ? E.i : E.j; if (Math.min(di, dj) > 1e17) return null; const out = [{ x: bx, z: bz }, E]; while (k >= 0) { out.push(N[k]); k = P[k]; } out.push(S); return { pts: out.reverse(), len: Math.min(di, dj) + L(E, { x: bx, z: bz }) };
  }
}
