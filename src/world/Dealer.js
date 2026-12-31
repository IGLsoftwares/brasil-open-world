/**
 * Dealer — a concessionária WiseTech Motors: salão de vidro aceso por dentro, pórtico branco com o letreiro, pátio de
 * pedra clara com um caminho de luz até a porta, jardim com palmeiras e vagas de visitante. Carro exposto, só dentro do salão.
 *
 * `placeDealer` acrescenta os dados ao mapa (peças, placas, luz, batida, carros). Tudo o que é sólido entra na malha lisa
 * do bloco, como os outros prédios da cidade; só as luzes têm malha própria (`buildDealer`, um desenho).
 */
import * as THREE from 'three';
import { MeshBatch } from './MeshBatch.js';

const CZ = -48, FRONT = 345, BACK = 357, END = 371, HALF = 28, TOP = 6.9, F = 0.17; // eixo da entrada, vidro da frente, parede do fundo, fim do prédio, meia largura, altura do salão e nível do piso
const LED = [312.4, 334.8]; // postes finos do pátio
const WHITE = 0xe9e7e1, INK = 0x1b1e21, STONE = 0xa8a399, WOOD = 0x6a4a31, SLAT = 0x7d5a3c;
/** Carros expostos, todos dentro do salão, cada um na sua plataforma: [x, distância do eixo, modelo, cor]. */
const STAND = [[351, -22.6, 'vortice', 0xff9f1c], [351, -13.4, 'falke', 0xe9ecef], [351, 13.4, 'aguia', 0xffd60a], [351, 22.6, 'saetta', 0xc1121f]], RIM = 3.1;
const BED = [323, 17.5, 15, 7]; // jardim de cada lado do caminho: x, distância do eixo, largura e fundo

export function placeDealer(L, r, h, road) {
  const solid = (x, y0, dz, w, hh, d, color, hit = false, o = {}) => h.addBox({ x, y0, z: CZ + dz, w, h: hh, d, color, ...o }, hit), lx0 = r.x0, lz0 = r.z0, lz1 = r.z1, show = { x: (FRONT + END) / 2, z: CZ, w: END - FRONT, d: HALF * 2, h: 8 };
  L.shops.push({ kind: 'concessionaria', ...show }); h.addBuilding({ ...show, facade: 'office', color: WHITE, front: 'W', tag: 'showroom', own: true, solid: { x: (BACK + END) / 2, w: END - BACK } }, false); // `own`: o desenho é daqui, não o da fachada da cidade; `solid`: a parte que tapa a vista
  // piso: pedra clara no pátio, granito no caminho da entrada, piso claro no salão
  const floor = (x0, x1, dz0, dz1, y, color) => L.patches.push({ x0, x1, z0: CZ + dz0, z1: CZ + dz1, y, color, mat: 'plain' });
  L.patches.find((p) => p.x0 === lx0 && p.z0 === lz0).color = STONE; // o piso do lote já existe: só ganha a cor da pedra
  for (let x = lx0 + 6; x < FRONT - 1; x += 6) floor(x - 0.03, x + 0.03, lz0 - CZ, lz1 - CZ, F + 0.005, 0x827d74); for (let dz = -30; dz <= 30; dz += 6) floor(lx0, FRONT - 1, dz - 0.03, dz + 0.03, F + 0.005, 0x827d74); // juntas das placas de pedra
  floor(lx0, FRONT - 1, -4, 4, F + 0.02, 0x43474a); floor(FRONT, BACK, -HALF, HALF, F + 0.02, 0xcfc9bd);
  for (const [x, dz] of STAND) L.cylinders.push({ x, y0: 0.15, z: CZ + dz, r: RIM, h: 0.055, seg: 20, color: 0x34383b });
  // prédio: bloco fechado atrás, laje branca com beiral e pórtico da entrada
  solid((BACK + END) / 2, 0.15, 0, END - BACK, 7.6, HALF * 2, 0x2c3033, true); solid((341 + END + 1) / 2, TOP, 0, END + 1 - 341, 1, HALF * 2 + 3, WHITE, false, { bottom: true });
  for (const s of [-1, 1]) { solid(342.4, 0.15, s * 8.4, 3.6, 9.4, 0.9, WHITE, true); } solid(342.4, TOP + 0.3, 0, 3.6, 2.65, 17.7, WHITE, false, { bottom: true }); solid(340.58, TOP + 0.62, 0, 0.06, 2.2, 13.4, 0x101214);
  L.signs.push({ x: 340.5, y: TOP + 1.72, z: CZ, w: 11.2, h: 2.1, rotY: -Math.PI / 2, key: 'MOTORS_SIGN' });
  // esquadrias do vidro
  for (const k of [-28, -22, -16, -4, 4, 16, 22, 28]) solid(FRONT, 0.15, k, 0.14, TOP - 0.15, 0.09, INK); solid(FRONT, 2.9, 0, 0.12, 0.12, 8, INK);
  // dentro: parede ripada com a marca, balcão da recepção, painéis claros e sofás
  solid(BACK - 0.1, 0.15, 0, 0.2, TOP - 0.15, 20, WOOD); for (let k = 0; k < 10; k++) solid(BACK - 0.24, 0.15, -9 + k * 2, 0.1, TOP - 0.15, 1, SLAT); for (const s of [-1, 1]) solid(BACK - 0.1, 0.15, s * 19, 0.2, TOP - 0.15, 18, 0xd6cfc2);
  L.signs.push({ x: BACK - 0.32, y: 4.35, z: CZ, w: 6.4, h: 3.2, rotY: -Math.PI / 2, key: 'WT_OUTDOOR' }); solid(353.6, 0.15, 0, 0.9, 1.05, 6, INK); solid(353.55, 1.2, 0, 1.1, 0.06, 6.2, WHITE);
  for (const s of [-1, 1]) { solid(350, 0.15, s * 7.4, 2.6, 0.42, 0.95, 0x8b6b4e); solid(350, 0.15, s * 7.85, 2.6, 0.85, 0.24, 0x7a5c42); }
  // vidro: só a batida; as esquadrias bastam para ele ser entendido
  const wall = (minX, maxX, z0, z1) => L.colliders.push({ type: 'box', minX, maxX, minZ: CZ + z0, maxZ: CZ + z1, h: 7 }); wall(FRONT - 0.1, FRONT + 0.1, -HALF, HALF); for (const s of [-1, 1]) wall(FRONT, BACK, s * HALF - 0.1, s * HALF + 0.1);
  // frente do lote: canteiros baixos, palmeiras e o totem, virado para quem passa pela rua
  for (const s of [-1, 1]) { for (const [a, d] of [[17, 9], [29.6, 9]]) { solid(lx0 + 1.6, 0.15, s * a, 1.5, 0.42, d, 0x33373a, true); solid(lx0 + 1.6, 0.57, s * a, 1.3, 0.3, d - 0.2, 0x3f6b35); } for (const a of [17, 29.6]) h.addTree(lx0 + 1.6, CZ + s * a, 'palm', 0.82, 0.5); }
  // jardim no meio de cada lado do pátio e vagas de visitante ao longo da divisa
  for (const s of [-1, 1]) { const [x, a, w, d] = BED; solid(x, 0.15, s * a, w, 0.36, d, 0x33373a, true); solid(x, 0.51, s * a, w - 0.3, 0.1, d - 0.3, 0x4a7a3c); for (const k of [-1, 0, 1]) { h.addTree(x + k * 4.8, CZ + s * a, 'palm', 0.9 + 0.12 * (k === 0), 0.55); if (k) solid(x + k * 2.4, 0.6, s * a, 1.5, 0.5, 1.5, 0x3f6b35); } for (let k = 0; k <= 8; k++) floor(306 + k * 3.2 - 0.06, 306 + k * 3.2 + 0.06, s > 0 ? 28.5 : -34, s > 0 ? 34 : -28.5, F + 0.02, 0xf2f0ea); }
  { const x = lx0 + 3.2, dz = -9.4; solid(x, 0.15, dz, 2.5, 6.9, 0.46, 0x101214, true); for (const [o, ry] of [[-0.25, Math.PI], [0.25, 0]]) L.signs.push({ x, y: 4.1, z: CZ + dz + o, w: 2.3, h: 5.26, rotY: ry, key: 'MOTORS_TOTEM' }); }
  L.signs.push({ x: END + 0.06, y: 4.2, z: CZ, w: 11, h: 5.5, rotY: Math.PI / 2, key: 'CARROS_OUTDOOR' }); for (const [s, key] of [[-1, 'VELOZES_POSTER'], [1, 'CLASSICOS_POSTER']]) L.signs.push({ x: (BACK + END) / 2, y: 4, z: CZ + s * (HALF + 0.06), w: 4, h: 5.95, rotY: s > 0 ? 0 : Math.PI, key });
  // luminárias do pátio: quatro postes finos de LED
  for (const x of LED) for (const s of [-1, 1]) { const dz = s * 34.8; solid(x, 0.15, dz, 0.14, 5.4, 0.14, 0x4a5055); solid(x, 5.5, dz - s * 0.9, 0.22, 0.08, 2, 0x4a5055); L.colliders.push({ type: 'circle', x, z: CZ + dz, r: 0.16, h: 5.5 }); }
  // luz: branca no pátio (à noite) e quente no salão (sempre). y: altura do meio da fachada, para o alto do prédio também clarear
  for (const dz of [-18, 18]) L.glows.push({ x: 351, z: CZ + dz, y: 3, r: 15, k: 0.5, always: true }); for (const x of [309.5, 325.5]) for (const dz of [-20, 20]) L.glows.push({ x, z: CZ + dz, y: 3, r: 17, k: 0.42, flood: true }); L.glows.push({ x: 351, z: CZ, y: 3, r: 14, k: 0.5, always: true }, { x: 320, z: CZ, y: 3, r: 18, k: 0.36, flood: true }, { x: 338, z: CZ, y: 3, r: 14, k: 0.3, flood: true });
  for (const s of [-1, 1]) L.glows.push({ x: BACK + 7, z: CZ + s * (HALF + 5), y: 3, r: 11, k: 0.3, flood: true }); L.glows.push({ x: END + 5, z: CZ, y: 3, r: 14, k: 0.32, flood: true });
  L.pois.push({ type: 'concessionaria', x: lx0 + 3, z: CZ, r: 4.5, name: 'WiseTech Motors', spawn: { x: road + 5.2, z: CZ - 20, heading: Math.PI } });
  for (const [x, dz, type, color] of STAND) L.parking.push({ x, z: CZ + dz, heading: -Math.PI / 2 - Math.sign(dz) * 0.5, type, color, locked: true, id: `expo-${type}` });
}

/** Luzes. Luz de cor constante e moderada: linhas finas, sem clarão. */
export function buildDealer(G) {
  const b = new MeshBatch(), LINE = [1.5, 1.42, 1.26], SOFT = [0.62, 0.58, 0.5], down = (x0, x1, dz0, dz1, y, c) => b.quad([x0, y, CZ + dz0], [x1, y, CZ + dz0], [x1, y, CZ + dz1], [x0, y, CZ + dz1], c), up = (x0, x1, dz0, dz1, y, c) => b.flat(x0, CZ + dz0, x1, CZ + dz1, y, c);
  down(341.1, BACK - 0.2, -HALF, HALF, TOP - 0.01, SOFT); for (const x of [347.5, 351, 354.5]) down(x - 0.09, x + 0.09, -HALF + 1, HALF - 1, TOP - 0.03, LINE); down(341.3, 341.45, -HALF - 1.2, HALF + 1.2, TOP - 0.02, LINE);
  for (const s of [-1, 1]) { up(301, 340.4, s * 4.1 - 0.07, s * 4.1 + 0.07, F + 0.032, LINE); for (const x of LED) { const a = s * 34.8 - s * 1.85, c = s * 34.8 - s * 0.1; down(x - 0.08, x + 0.08, Math.min(a, c), Math.max(a, c), 5.49, LINE); } }
  for (const [x, dz] of STAND) for (let k = 0, n = 20; k < n; k++) { const P = (i, r) => [x + Math.cos((i / n) * Math.PI * 2) * r, F + 0.045, CZ + dz + Math.sin((i / n) * Math.PI * 2) * r]; b.quad(P(k, RIM - 0.14), P(k + 1, RIM - 0.14), P(k + 1, RIM - 0.05), P(k, RIM - 0.05), LINE); }
  const face = (x, dz0, dz1, y0, y1, c) => b.quad([x, y0, CZ + dz0], [x, y0, CZ + dz1], [x, y1, CZ + dz1], [x, y1, CZ + dz0], c); // virado para a rua (oeste)
  for (const s of [-1, 1]) for (const a of [12, 16, 20, 24]) face(BACK - 0.22, s * a - 0.05, s * a + 0.05, 0.5, 6.3, LINE); face(353.14, -2.8, 2.8, 0.2, 0.27, LINE); for (const s of [-1, 1]) face(340.59, s * 8.4 - 0.05, s * 8.4 + 0.05, 0.3, 9.4, LINE);
  const lit = b.toMesh(new THREE.MeshBasicMaterial({ vertexColors: true }), { receiveShadow: false }); lit.name = 'Luzes da concessionária'; lit.userData.cull = { max: 420 }; G.add(lit);
}
