/**
 * WestMeshes — malhas do bairro novo. Quase tudo entra em lotes que já existem (asfalto, pedra, faixas, liso e telha),
 * então o bairro inteiro custa poucas chamadas de desenho e nenhuma textura nova.
 */
import { MeshBatch } from './MeshBatch.js';
import { ROUND, MANSION, SQUARE, HALL, HOSPITAL, HOUSES } from './West.js';

const STONE = [1.5, 1.42, 1.26], W = 0xeeeeea, WOOD = 0x7a5234, WALL = 0xe6dcc6, CAP = 0xc9bea6, LEAF = 0x47702f, IRON = 0x17191b;

/** Pisos e faixas que entram nos lotes do chão (surf: asfalto, concreto e mk = faixas). */
export function westGround(surf) {
  const { mk } = surf;
  const { x: X, z: Z } = MANSION, c = [X, Z - 46]; // círculo da entrada, em volta do canteiro
  for (let i = 0; i < 32; i++) { const a = (i * Math.PI) / 16, b = a + Math.PI / 16, P = (r, t) => [c[0] + Math.cos(t) * r, 0.034, c[1] + Math.sin(t) * r]; surf.concreto.quad(P(3.2, b), P(10, b), P(10, a), P(3.2, a), STONE); }
  // hospital: vagas de frente para o prédio; mansão: riscas das oito vagas
  for (let i = 0; i <= 12; i++) mk.flat(-763.4, 68.5 + i * 2.7 - 0.05, -758.6, 68.5 + i * 2.7 + 0.05, 0.05, W); for (let i = 0; i <= 8; i++) mk.flat(X - 36.8, Z - 44.65 + i * 3.3 - 0.05, X - 31, Z - 44.65 + i * 3.3 + 0.05, 0.05, W);
}

/** Arbusto: icosaedro achatado, com as faces no lote liso. */
const T = (1 + Math.sqrt(5)) / 2, IV = [[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T], [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]].map((v) => v.map((n) => n / Math.hypot(1, T))), IF = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]], O = [0, 0];
const shrub = (b, x, z, r, color, y = 0.35) => { const s = Math.sin(x * 7 + z * 3) * 0.6, cs = Math.cos(s), sn = Math.sin(s), V = IV.map(([a, h, d]) => [x + (a * cs + d * sn) * r, y + h * r * 0.72, z + (d * cs - a * sn) * r]); for (const [i, j, k] of IF) b.tri(V[i], V[j], V[k], O, O, O, color); };
/** Telhado de quatro águas: w ao longo de X, com beiral. */
function hip(t, x, y, z, w, d, h) {
  const a = x - w / 2, b = x + w / 2, n = z - d / 2, s = z + d / 2, r0 = [a + d / 2, y + h, z], r1 = [b - d / 2, y + h, z], L = Math.hypot(d / 2, h), p = [[a, y, n], [b, y, n], [b, y, s], [a, y, s]], u = (i) => [i, 0], k = d / 2;
  t.quad(p[3], p[2], r1, r0, undefined, 1, 1, [u(0), u(w), [w - k, L], [k, L]]); t.quad(p[1], p[0], r0, r1, undefined, 1, 1, [u(0), u(w), [w - k, L], [k, L]]); t.tri(p[2], p[1], r1, u(0), u(d), [k, L]); t.tri(p[0], p[3], r0, u(0), u(d), [k, L]);
}

/** Duas malhas para o bairro inteiro: uma lisa e uma de telha. */
export function buildWest(add, M, west) {
  const st = new MeshBatch(), tile = new MeshBatch(), box = (x, y, z, w, h, d, c) => st.box(x, y, z, w, h, d, c, { bottom: y > 2 }), G = -0.3; // G: um pouco abaixo da grama, que é ondulada na malha de 10 m
  // ---------------------------------------------------------------- rotatória: ilha gramada, canteiro e obelisco
  const R = ROUND; st.cylinder(R.x, G, R.z, R.island, R.y - G - 0.02, 40, 0x4d7a36, {}); for (let i = 0; i < 40; i++) { const a = (i * Math.PI) / 20, b = a + Math.PI / 20, q = R.island, P = (r, t, y) => [R.x + Math.cos(t) * r, y, R.z + Math.sin(t) * r]; st.quad(P(q, b, 0.14), P(q + 0.35, b, 0.14), P(q + 0.35, a, 0.14), P(q, a, 0.14), 0xa9a79f); st.quad(P(q + 0.35, b, 0), P(q + 0.35, a, 0), P(q + 0.35, a, 0.14), P(q + 0.35, b, 0.14), 0xa9a79f); }
  st.cylinder(R.x, 0.05, R.z, 3.2, 0.55, 20, 0xcfc8b8, {}); st.cylinder(R.x, 0.6, R.z, 2.2, 0.4, 20, 0xdad3c3, {}); st.taper(R.x, 1, R.z, 1.5, 1.5, 0.8, 0.8, 9, 0xe4ddcd); st.taper(R.x, 10, R.z, 0.8, 0.8, 0.05, 0.05, 0.9, 0xd9a92e); for (let i = 0; i < 14; i++) { const a = (i * Math.PI) / 7; shrub(st, R.x + Math.cos(a) * 9.5, R.z + Math.sin(a) * 9.5, 0.75, i % 2 ? 0x9b2f3f : LEAF, 0.35); }
  // ---------------------------------------------------------------- praça: coreto, bancos e cerca viva
  const cx = -857, cz = 106; st.cylinder(cx, G, cz, 4.6, 1.05, 8, 0xd9d2c2, {}); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) * Math.PI) / 4; st.cylinder(cx + Math.cos(a) * 3.9, 0.75, cz + Math.sin(a) * 3.9, 0.11, 2.9, 6, 0xf0ece0, {}); const b = a + Math.PI / 4, P = (r, t, y) => [cx + Math.cos(t) * r, y, cz + Math.sin(t) * r]; st.tri(P(5, b, 3.6), P(5, a, 3.6), [cx, 5.4, cz], O, O, O, i % 2 ? 0x2c6e5a : 0x327a64); st.tri(P(5, a, 3.6), P(5, b, 3.6), [cx, 3.6, cz], O, O, O, 0xe7e1d2); }
  for (const [x, z, v] of west.benches) { box(x, 0.02, z, v ? 0.5 : 1.9, 0.45, v ? 1.9 : 0.5, WOOD); const s = v ? Math.sign(x - cx) * 0.24 : Math.sign(z - cz) * 0.24; box(x + (v ? s : 0), 0.45, z + (v ? 0 : s), v ? 0.08 : 1.9, 0.45, v ? 1.9 : 0.08, WOOD); }
  const Q = SQUARE; for (const z of [Q.z0 + 0.6, Q.z1 - 0.6]) for (const [a, b] of [[Q.x0 + 1, cx - 4], [cx + 4, Q.x1 - 1]]) box((a + b) / 2, G, z, b - a, 0.95, 0.8, LEAF); for (const x of [Q.x0 + 0.6, Q.x1 - 0.6]) for (const [a, b] of [[Q.z0 + 1.2, cz - 4], [cz + 4, Q.z1 - 1.2]]) box(x, G, (a + b) / 2, 0.8, 0.95, b - a, LEAF);
  // ---------------------------------------------------------------- prefeitura: colunata, frontão, torre e bandeiras
  const H = HALL, hx = H.x + H.w / 2; box(hx + 2.8, G, H.z, 6.4, 0.75, 34, 0xd8cfba); box(hx + 6.6, G, H.z, 1.2, 0.5, 30, 0xcfc6b0); for (let i = 0; i < 8; i++) st.cylinder(H.x + 17, 0.45, H.z - 14 + i * 4, 0.46, 7.2, 12, 0xf3ecdc, {});
  box(hx + 2.9, 7.65, H.z, 5.4, 1.75, 31.5, 0xeee5d1); st.gable(hx + 2.9, 9.4, H.z, 5.4, 31.5, 3.1, 0xe5dbc4, 'x'); box(H.x - 2, 8.8, H.z, 6.5, 6.2, 6.5, 0xf0e7d2); st.taper(H.x - 2, 15, H.z, 7.2, 7.2, 0.4, 0.4, 3.4, 0xb5542f); for (const s of [-1, 1]) box(H.x - 2 + 3.28, 11.6, H.z + s * 0, 0.06, 2.2, 2.2, 0x20262b);
  [[-5, 0], [0, 1], [5, 2]].forEach(([dz, k]) => { const x = hx + 11.6, z = H.z + 21 + dz * 0.5, h = k === 1 ? 9 : 8; st.cylinder(x, G, z, 0.06, h, 6, 0xc9ced2, {}); const y = h - 1.9 + G, a = k ? (k === 1 ? 0x1c8a43 : 0x1d4f91) : 0xe9e6dc; box(x + 1.15, y, z, 2.2, 1.5, 0.04, a); if (k === 1) for (const s of [-1, 1]) { const q = z + s * 0.03, D = [[x + 0.25, y + 0.75, q], [x + 1.15, y + 0.12, q], [x + 2.05, y + 0.75, q], [x + 1.15, y + 1.38, q]]; if (s < 0) D.reverse(); st.quad(...D, 0xf2c200); box(x + 1.15, y + 0.5, z, 0.5, 0.5, 0.08, 0x1d3f91); } });
  // ---------------------------------------------------------------- hospital: marquise, letra H no alto e heliponto
  const S = HOSPITAL, sx = S.x - S.w / 2; box(sx - 4.4, 3.6, 126, 8.8, 0.45, 13, 0x0b6a8a); for (const z of [121, 131]) box(-762, G, z, 0.3, 4, 0.3, 0xb9c0c5); box(sx - 0.06, 0, 126, 0.12, 3.1, 7, 0x20303a); box(sx + 0.2, S.h - 0.15, 88, 0.5, 5.6, 5.6, 0x0b6a8a); for (const s of [-1, 1]) box(sx - 0.08, S.h + 0.75, 88 + s * 1.15, 0.08, 3.8, 0.85, 0xf6f8f9); box(sx - 0.08, S.h + 2.3, 88, 0.08, 0.8, 1.6, 0xf6f8f9);
  st.cylinder(S.x, S.h - 0.15, 116, 9, 0.35, 28, 0x596066, {}); for (const s of [-1, 1]) st.flat(S.x + s * 2.2 - 0.5, 112.5, S.x + s * 2.2 + 0.5, 119.5, S.h + 0.22, W); st.flat(S.x - 1.8, 115.5, S.x + 1.8, 116.5, S.h + 0.22, W);
  // ---------------------------------------------------------------- casas (telhado de duas águas) e pórtico da rodovia
  for (const [x, z, c] of HOUSES) { const a = x - 7.4, b = x + 7.4, n = z - 5.9, s = z + 5.9, y = 3.2, L = Math.hypot(5.9, 2.2), uv = [[0, 0], [14.8, 0], [14.8, L], [0, L]]; tile.quad([a, y, s], [b, y, s], [b, y + 2.2, z], [a, y + 2.2, z], undefined, 1, 1, uv); tile.quad([b, y, n], [a, y, n], [a, y + 2.2, z], [b, y + 2.2, z], undefined, 1, 1, uv); st.tri([x + 7, 3.4, z + 5.5], [x + 7, 3.4, z - 5.5], [x + 7, 5.35, z], O, O, O, c); st.tri([x - 7, 3.4, z - 5.5], [x - 7, 3.4, z + 5.5], [x - 7, 5.35, z], O, O, O, c); }
  for (const z of [-10.2, 10.2]) box(-668, G, z, 0.3, 8.6, 0.3, 0x6d7378);
  mansion(st, tile, box, G); add(tile, M.telha, { cast: true, whole: true }); add(st, M.plain, { cast: true, whole: true });
}

/** Mansão: muro, portão, casa de telha com terraço e pergolados, garagem e jardim. */
function mansion(st, tile, box, G) {
  const { x: X, z: Z, west, east, deep } = MANSION, w0 = X - west, e0 = X + east, n0 = Z - deep, wall = (x, z, w, d, h = 2.1) => { box(x, G, z, w, h - G, d, WALL); box(x, h, z, w + 0.16, 0.12, d + 0.16, CAP); };
  for (const [a, b] of [[w0, X - 15], [X + 15, e0]]) wall((a + b) / 2, Z, b - a, 0.4); for (const s of [-1, 1]) wall(X + s * 9.9, Z, 9.6, 0.42, 3); for (const x of [w0, e0]) wall(x, (n0 + Z) / 2, 0.4, deep); wall((w0 + e0) / 2, n0, e0 - w0, 0.4);
  for (const s of [-1, 1]) { // pilares com lanterna e as duas folhas do portão, abertas para dentro
    const p = X + s * 4.6; box(p, G, Z, 1.2, 3.9, 1.2, WALL); box(p, 3.6, Z, 1.45, 0.18, 1.45, CAP); box(p, 3.78, Z, 0.34, 0.5, 0.34, 0xffe2a6); box(p, 4.28, Z, 0.5, 0.08, 0.5, IRON);
    const g = X + s * 4.2; for (const y of [0.18, 1.3, 2.35]) box(g, y, Z - 2.3, 0.07, 0.08, 3.6, IRON); for (let i = 0; i <= 9; i++) box(g, 0.12, Z - 0.5 - i * 0.4, 0.05, 2.3 + Math.sin((i / 9) * Math.PI) * 0.35, 0.05, IRON);
  }
  // casa: base e janelas vêm do prédio comum; aqui entram telhado, chaminé, claraboias e o beiral
  const hx = X - 2, hz = Z - 73; box(hx, 3.86, hz, 43.4, 0.16, 17.4, 0xf4eee0); hip(tile, hx, 4, hz, 44, 18, 4); box(hx - 1, 5.6, hz - 4, 1.8, 3, 2.2, 0xe2d8c4); box(hx - 1, 8.6, hz - 4, 2.1, 0.2, 2.5, 0x6a6760);
  for (const s of [-1, 1]) { const P = (u, v) => [hx + s * 1.1 + u, 4 + (4 * v) / 9 + 0.1, hz + 9 - v]; st.quad(P(-0.8, 3.2), P(0.8, 3.2), P(0.8, 5.6), P(-0.8, 5.6), 0x2b3a46); }
  const pergola = (x0, x1, z0, z1, n) => { for (const x of [x0, x1]) for (const z of [z0, z1]) box(x, G, z, 0.24, 3, 0.24, WOOD); for (const z of [z0, z1]) box((x0 + x1) / 2, 2.7, z, x1 - x0 + 0.8, 0.22, 0.16, WOOD); for (let i = 0; i <= n; i++) box(x0 + ((x1 - x0) * i) / n, 2.92, (z0 + z1) / 2, 0.12, 0.16, z1 - z0 + 0.8, WOOD); };
  pergola(X - 16, X - 4, Z - 64.6, Z - 58, 12); pergola(X + 19.5, X + 27, Z - 61.5, Z - 54.5, 9);
  box(X - 10, 0.7, Z - 61, 3.6, 0.1, 1.2, 0x9a6a3c); for (const s of [-1, 1]) { box(X - 10 + s * 1.5, 0, Z - 61, 0.12, 0.7, 0.9, 0x9a6a3c); for (let i = -1; i <= 1; i++) { box(X - 10 + i * 1.1, 0, Z - 61 + s * 1.05, 0.46, 0.46, 0.46, WOOD); box(X - 10 + i * 1.1, 0.46, Z - 61 + s * 1.26, 0.46, 0.5, 0.06, WOOD); } } // mesa e cadeiras
  box(X + 23.2, 0, Z - 60.4, 4.6, 0.42, 1, 0xf1ede4); box(X + 23.2, 0.42, Z - 60.8, 4.6, 0.42, 0.24, 0xf1ede4); box(X + 26, 0, Z - 58, 1, 0.42, 3, 0xf1ede4); box(X + 23, 0, Z - 58, 1.5, 0.35, 0.8, WOOD); // sofás e mesinha
  // garagem: portas e faixa escura no alto; portas da casa para o terraço
  for (const s of [-1, 1]) { box(X - 29 + s * 3.4, 0, Z - 45.96, 5.6, 2.55, 0.1, 0x6f7276); for (const y of [0.62, 1.26, 1.9]) box(X - 29 + s * 3.4, y, Z - 45.9, 5.6, 0.04, 0.02, 0x4a4d50); } box(X - 29, 3.75, Z - 52, 14.5, 0.25, 12.5, 0xc4bfb3);
  // canteiro do círculo, bordas do caminho e juntas de grama
  st.cylinder(X, G, Z - 46, 3.3, 0.75, 24, 0xcfc6b2, {}); st.cylinder(X, 0.42, Z - 46, 3, 0.06, 24, LEAF, {}); for (let i = 0; i < 7; i++) { const a = (i * Math.PI) / 3.5; shrub(st, X + Math.cos(a) * 2.2, Z - 46 + Math.sin(a) * 2.2, 0.5, i % 2 ? 0x9b2f3f : 0x5c8a3a, 0.6); }
  for (let i = 0; i < 9; i++) st.flat(X - 3.2, Z - 34.6 + i * 3.8, X + 3.2, Z - 34.45 + i * 3.8, 0.045, 0x55803a);
  // sebes e arbustos: poucos e baixos
  const row = (x0, z0, x1, z1) => box((x0 + x1) / 2, G, (z0 + z1) / 2, Math.max(0.9, x1 - x0), 1.1, Math.max(0.9, z1 - z0), LEAF); row(w0 + 1, Z - 14, w0 + 1, Z - 3); row(e0 - 1, n0 + 28, e0 - 1, Z - 4); row(X - 11, Z - 1.6, X - 6.4, Z - 1.6); row(X + 6.4, Z - 1.6, e0 - 2, Z - 1.6); row(X - 9.6, Z - 33, X - 9.6, Z - 20);
  for (const [dx, dz, r, c] of [[12, -34, 1, LEAF], [14, -31.6, 0.8, 0x8a2c3c], [11.4, -8, 0.9, LEAF], [15.6, -14, 1.1, 0x5c8a3a], [18.6, -17, 0.8, 0xd9d3c4], [25, -36, 1.2, LEAF], [21.5, -40, 0.9, 0x8a2c3c], [25.4, -44, 1, 0x5c8a3a], [13.6, -22, 0.9, 0xd9d3c4], [-24, -6, 1.1, LEAF], [-19, -5, 0.8, 0x8a2c3c], [-34, -5, 1, 0x5c8a3a], [-26, -66, 1.1, LEAF], [-31, -70, 1.3, 0x5c8a3a], [-28, -76, 1, 0x8a2c3c], [24, -70, 1.2, LEAF], [26, -76, 1.3, 0x5c8a3a]]) shrub(st, X + dx, Z + dz, r, c, 0.3);
}
