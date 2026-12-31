/**
 * Tributes — homenagem a Ayrton Senna no autódromo e os outdoors, pôsteres e flâmulas com a autoria (Luan Felipe),
 * a parceria (WiseTech) e os carros do jogo. Os desenhos ficam em signArt.js, na textura de placas que já existia:
 * nada aqui cria material, textura ou luz. Senna: só nome, títulos, números e cores, sem foto e sem logotipo.
 */
import { MeshBatch } from './MeshBatch.js';

/** Trecho do circuito batizado de "S do Senna" (metros a partir do início do traçado). */
export const SENNA_S = { from: 1335, to: 1515, name: 'S do Senna' };
export const inSennaS = (road, s) => road.id === 'circuito' && s > SENNA_S.from && s < SENNA_S.to;
/** Zebra: verde e amarela no S do Senna, vermelha e branca no resto. */
export const kerbColor = (road, s, light) => (inSennaS(road, s) ? (light ? 0xf0bd1c : 0x12803f) : light ? 0xf1f0ec : 0xc22a20);

/** Outdoors: [x, z, para onde olha ('N','S','E','W'), desenho, largura]. */
const BOARDS = [
  [762, -678, 'S', 'LUAN_OUTDOOR', 18], // fim da reta dos boxes
  [1040, -486, 'E', 'SENNA_OUTDOOR', 16], // entrada do S do Senna
  [1270, -424, 'W', 'WT_OUTDOOR', 16], // fim da reta do miolo
  [1243, -2, 'N', 'CARROS_OUTDOOR', 16], // fim da reta oposta
  [599.5, -190, 'S', 'CARROS_OUTDOOR', 14], // Anel Rodoviário, subindo para o autódromo
  [-300, -599.5, 'W', 'WT_OUTDOOR', 14], // Anel Rodoviário, lado norte
  [-930, 467, 'E', 'LUAN_OUTDOOR', 14], // Rodovia do Poente
];
const FACE = { S: [0, 0, 1], N: [Math.PI, 0, -1], E: [Math.PI / 2, 1, 0], W: [-Math.PI / 2, -1, 0] };
const FLAGS = ['SENNA_FLAG', 'WT_FLAG', 'LUAN_FLAG'];
/** Mural do paddock e capacete no pedestal. */
const MURAL = { x: 695, z: 62.5 }, HELMET = { x: 684, z: 58 };

/** Coloca as peças nos dados do mapa. h: funções de CityLayout + sign; C: traçado do circuito. */
export function placeTributes(L, h, C) {
  const { addBox, sample } = h, plate = (x, y, z, w, hh, ry, key, double = false) => L.signs.push({ x, y, z, w, h: hh, rotY: ry, key, double });
  for (const [x, z, f, key, w] of BOARDS) {
    const [ry, nx, nz] = FACE[f], g = sample(x, z), hh = w / 2, y = g + 2.7 + hh / 2; plate(x + nx * 0.2, y, z + nz * 0.2, w, hh, ry, key);
    addBox({ x, z, y0: y - hh / 2 - 0.15, w: nx ? 0.3 : w + 0.3, h: hh + 0.3, d: nx ? w + 0.3 : 0.3, color: 0x3a4146 }, false);
    for (const s of [-1, 1]) { const px = x + (nx ? -0.35 * nx : s * w * 0.34), pz = z + (nx ? s * w * 0.34 : -0.35 * nz); addBox({ x: px, z: pz, y0: g - 0.4, w: 0.4, h: y - g + hh / 2, d: 0.4, color: 0x59626a }); }
  }
  // placa do S do Senna, na aproximação, do lado de fora da curva
  { const p = C.pts.find((q) => q.s >= SENNA_S.from - 28); for (const s of [1, -1]) { const o = s * (C.w / 2 + 5.4), x = p.x + p.dz * o, z = p.z - p.dx * o, ry = Math.atan2(-p.dx, -p.dz); if (s > 0) h.sign(x, 3.4, z, 7.2, ry, 'SENNA_S', 1); } }
  // flâmulas nos postes altos do circuito (um sim, um não) e do dragódromo (um a cada quatro), viradas para quem passa
  let n = 0, k = 0; for (const l of L.lamps) { const drag = l.x > 230 && l.x < 1100 && l.z < -740 && l.z > -790, track = l.x > 735 && l.x < 1262 && l.z > -672 && l.z < 66; if (!l.tall || !(drag || track) || l.flag === false || n++ % (drag ? 4 : 2)) continue; const [dx, dz] = l.dir, x = l.x + dx * 0.62, z = l.z + dz * 0.62, y = (l.y || 0) + 5.3; plate(x, y, z, 0.96, 2.2, Math.atan2(dz, -dx), FLAGS[k++ % FLAGS.length], true); }
  // mural do paddock: painel baixo com cinco pôsteres e a placa com o nome e as datas; ao lado, o capacete no pedestal
  { const { x, z } = MURAL; addBox({ x, z, y0: 0, w: 11.64, h: 3.3, d: 0.3, color: 0x23292d }); ['SENNA_POSTER', 'WT_POSTER', 'LUAN_POSTER', 'CLASSICOS_POSTER', 'VELOZES_POSTER'].forEach((q, i) => plate(x - 4.48 + i * 2.24, 1.78, z - 0.17, 1.76, 2.62, Math.PI, q)); }
  { const { x, z } = HELMET; addBox({ x, z, y0: 0, w: 2.4, h: 1.15, d: 2.4, color: 0xb9b6ae }); plate(x, 0.62, z - 1.215, 2.2, 0.275, Math.PI, 'SENNA_PLACA'); }
  for (const x of [HELMET.x - 1, MURAL.x + 3.2]) L.lamps.push({ x, z: 65.2, dir: [0, -1], tall: true, k: 0.6, flag: false }); // o paddock não tinha poste nesse canto
  return { helmet: { ...HELMET, y: 1.15 } };
}

/** Capacete da homenagem: casco amarelo com faixas verde e azul e viseira escura (cerca de 700 triângulos). */
export function buildHelmet({ x, y, z }) {
  const b = new MeshBatch(), N = 26, M = 16, R = 1.15, P = (i, j) => {
    const a = (i / N) * Math.PI * 2, t = 0.66 + (j / M) * (Math.PI - 0.66), front = Math.max(0, -Math.cos(a)), low = Math.max(0, -Math.cos(Math.PI - t)); // a = 0: nuca; metade: rosto
    const r = R * Math.sin(Math.PI - t), chin = low * front ** 2 * 0.42, top = 1.02 * R * Math.cos(Math.PI - t);
    return [Math.sin(a) * r * 0.86, top, Math.cos(a) * (r * 1.06 + chin * R)];
  };
  const G = 0x0c8a43, B = 0x1b3f94, Y = 0xffcf1a, K = 0x14181b;
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * Math.PI * 2, front = -Math.cos(a), c = j === 10 || j === 11 ? G : j === 5 ? B : Y, visor = front > 0.3 && j >= 6 && j <= 9;
    b.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), visor ? K : c);
  }
  const nor = b.nor; for (let i = 0; i < b.pos.length; i += 3) { const u = b.pos[i] / 0.74, v = b.pos[i + 1] / 1.04, w = b.pos[i + 2] / 1.12, q = Math.hypot(u, v, w) || 1; nor[i] = u / q; nor[i + 1] = v / q; nor[i + 2] = w / q; }
  let low = 1e9; for (let i = 1; i < b.pos.length; i += 3) low = Math.min(low, b.pos[i]); for (let i = 0; i < b.pos.length; i += 3) { b.pos[i] += x; b.pos[i + 1] += y - low; b.pos[i + 2] += z; }
  return b;
}
