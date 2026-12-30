/**
 * West — bairro a oeste do Anel: Rodovia do Poente, rotatória, praça, prefeitura, hospital e a Mansão da WiseTech.
 * Só dados e matemática (traçados, pisos, postes, colisores e plantas); as malhas ficam em WestMeshes.
 * Física, GPS, mapa e desenho leem os mesmos números, como nas outras regiões.
 */

/** Rotatória: eixo da pista (r), largura e raio da ilha. */
export const ROUND = { x: -800, z: 0, r: 26, w: 14, island: 19, y: 0.1 };
/** Mansão: x = eixo do portão, z = muro da frente (sul). O terreno vai de x - west a x + east e sobe `deep` para o norte. */
export const MANSION = { x: -1060, z: 288.5, west: 38, east: 30, deep: 86 };
/** Praça central, cercada por ruas nos quatro lados. */
export const SQUARE = { x0: -904, x1: -810, z0: 62, z1: 150 };
export const HALL = { x: -935, z: 106, w: 26, d: 46, h: 9 };
export const HOSPITAL = { x: -739, z: 102, w: 30, d: 60, h: 17 };

const M = MANSION, circle = Array.from({ length: 16 }, (_, i) => [ROUND.x + Math.cos((i * Math.PI) / 8) * ROUND.r, ROUND.z + Math.sin((i * Math.PI) / 8) * ROUND.r]);
const STONE = [1.5, 1.42, 1.26], late = true, west = true, asfalto = { surf: 'asfalto', late }, pedra = { surf: 'concreto', late, plain: true, tint: STONE };
/** A ordem importa para o GPS: cada ponta se liga à via mais próxima já existente. `late`: não muda o sorteio das plantas antigas. */
export const WEST_ROADS = [
  { id: 'rotatoria', name: 'Rotatória do Poente', w: ROUND.w, closed: true, round: true, lift: 0.008, pts: circle, ...asfalto },
  { id: 'poente', name: 'Rodovia do Poente', w: 18, lanes: 2, pts: [[-830.5, 0], [-900, 0], [-1000, -5], [-1105, -8], [-1180, 14], [-1222, 72], [-1233, 150], [-1232, 240], [-1226, 330], [-1194, 404], [-1128, 440], [-1030, 447], [-900, 446], [-760, 446], [-680, 452], [-628, 462]], ...asfalto },
  { id: 'poenteLeste', name: 'Rodovia do Poente', w: 18, lanes: 2, pts: [[-628, 0], [-690, 0], [-740, 0], [-769.5, 0]], ...asfalto },
  { id: 'avenidaPraca', name: 'Avenida da Praça', w: 13, pts: [[-800, 32], [-800, 120], [-800, 220], [-800, 340], [-800, 438]], ...asfalto },
  { id: 'ruaMansao', name: 'Rua da Mansão', w: 11, pts: [[-805.5, 300], [-900, 300], [-1060, 300], [-1150, 300], [-1220, 300]], ...asfalto },
  { id: 'mansao', name: 'Mansão da WiseTech', w: 6.5, pts: [[M.x, M.z + 7], [M.x, M.z - 10], [M.x, M.z - 24], [M.x, M.z - 37]], ...pedra },
  { id: 'mansaoGaragem', name: 'Mansão da WiseTech', w: 5, lift: -0.006, pts: [[M.x - 1, M.z - 6], [M.x - 6, M.z - 10.5], [M.x - 13, M.z - 16], [M.x - 18, M.z - 23]], ...pedra },
];
export const WEST_PADS = [
  // ruas em volta da praça e pátio do hospital
  { id: 'pracaNorte', x0: -917, x1: -805.5, z0: 48, z1: 60, surf: 'asfalto', late, west }, { id: 'pracaSul', x0: -917, x1: -805.5, z0: 152, z1: 164, surf: 'asfalto', late, west }, { id: 'pracaOeste', x0: -917, x1: -906, z0: 60, z1: 152, surf: 'asfalto', late, west },
  { id: 'hospital', x0: -794.5, x1: -758, z0: 66, z1: 138, surf: 'asfalto', late, west },
  // caminhos da praça
  { id: 'pracaA', x0: -859.5, x1: -854.5, z0: 62, z1: 150, surf: 'concreto', late, west, tint: STONE }, { id: 'pracaB', x0: -904, x1: -866, z0: 103.5, z1: 108.5, surf: 'concreto', late, west, tint: STONE }, { id: 'pracaC', x0: -848, x1: -810, z0: 103.5, z1: 108.5, surf: 'concreto', late, west, tint: STONE }, { id: 'pracaD', x0: -866, x1: -859.5, z0: 97, z1: 115, surf: 'concreto', late, west, tint: STONE }, { id: 'pracaE', x0: -854.5, x1: -848, z0: 97, z1: 115, surf: 'concreto', late, west, tint: STONE },
  // mansão: círculo da entrada (o desenho é um disco), terraço e estacionamento
  { id: 'mansaoCirculo', x0: M.x - 10, x1: M.x + 10, z0: M.z - 56, z1: M.z - 36, surf: 'concreto', late, west, mesh: null }, { id: 'mansaoTerraco', x0: M.x - 20, x1: M.x + 28, z0: M.z - 64, z1: M.z - 56, surf: 'concreto', late, west, tint: STONE }, { id: 'mansaoVagas', x0: M.x - 37, x1: M.x - 12, z0: M.z - 46, z1: M.z - 17, surf: 'concreto', late, west, tint: STONE },
];
/** Terreno plano do bairro: as colinas ficam em volta. */
export const WEST_FLAT = [-1256, -640, -40, 480, 44];
export const WEST_ZONES = [['Mansão da WiseTech', M.x - M.west, M.x + M.east, M.z - M.deep, M.z + 4], ['Centro Cívico', -950, -690, -40, 176], ['Bairro do Poente', -1290, -634, -40, 487]];
export const WEST_LABELS = [['Centro Cívico', -870, 184], ['Mansão da WiseTech', M.x, M.z + 34], ['Rodovia do Poente', -1010, 418]];
/** Vagas do estacionamento da mansão: é onde os carros da coleção aparecem. */
export const LOT = Array.from({ length: 8 }, (_, i) => ({ x: M.x - 33.2, z: M.z - 43 + i * 3.3, heading: Math.PI / 2 }));
/** Altura da ilha da rotatória, que não é pista nem terreno comum. */
export const islandAt = (x, z) => (x < -780 && x > -820 && z > -20 && z < 20 && Math.hypot(x - ROUND.x, z - ROUND.z) < ROUND.island ? ROUND.y : null);

export const HOUSES = [[-777, 196, 0xe9d8b4], [-777, 236, 0xd7e2d0], [-777, 330, 0xe6c3a4], [-777, 372, 0xf0ead9], [-824, 200, 0xd9e1e8], [-824, 240, 0xeadfc6], [-824, 340, 0xdfe6d4], [-824, 384, 0xe9cdb0]];

/** Preenche o bairro. h: { addBuilding, sign, roadAt, padAt, roads }; lists: plantas e pedras já sorteadas, que saem do caminho. */
export function populateWest(L, h, lists) {
  const { addBuilding, sign, roadAt, padAt, roads } = h, road = (id) => roads.find((r) => r.id === id), box = (minX, maxX, minZ, maxZ, hh) => L.colliders.push({ type: 'box', minX, maxX, minZ, maxZ, h: hh }), post = (x, z, r, hh) => L.colliders.push({ type: 'circle', x, z, r, h: hh });
  // ---------------------------------------------------------------- limpeza: nada de árvore ou pedra em rua, pátio, prédio ou jardim
  const { x: X, z: Z } = M, lots = [[X - M.west - 3, X + M.east + 3, Z - M.deep - 3, Z + 5], [-920, -806, 46, 166], [HALL.x - 16, HALL.x + 20, HALL.z - 27, HALL.z + 27], [HOSPITAL.x - 26, HOSPITAL.x + 20, HOSPITAL.z - 40, HOSPITAL.z + 40], ...HOUSES.map(([x, z]) => [x - 11, x + 11, z - 10, z + 10])], gone = new Set();
  const bad = (o, m) => { if (o.x > -636 || o.z < -60 || o.z > 487) return false; if (lots.some(([a, b, c, d]) => o.x > a - m && o.x < b + m && o.z > c - m && o.z < d + m)) return true; const r = roadAt(o.x, o.z, 24); return !!r && r.d < r.road.w / 2 + 6 + m; };
  for (const list of lists) { let n = 0; for (const o of list) if (bad(o, Array.isArray(o.s) ? 3 : o.type ? 0 : o.s || 0)) gone.add(`${o.x},${o.z}`); else list[n++] = o; list.length = n; }
  if (gone.size) { let n = 0; for (const c of L.colliders) if (!(c.type === 'circle' && gone.has(`${c.x},${c.z}`))) L.colliders[n++] = c; L.colliders.length = n; }
  // ---------------------------------------------------------------- postes: nunca em cima de outra via ou pátio
  const lamp = (x, z, dir, o) => { const r = roadAt(x, z, 14); if ((r && r.d < r.road.w / 2 + 0.5) || padAt(x, z)) return; L.lamps.push({ x, z, dir, y: -0.2, ...o }); };
  const row = (r, every, off, o, start = 3) => { for (let i = start, n = 0; i < r.pts.length - 1; i += every, n++) { const p = r.pts[i], s = n % 2 ? -1 : 1, q = s * (r.w / 2 + off); lamp(p.x + p.dz * q, p.z - p.dx * q, [-p.dz * s, p.dx * s], o); } };
  row(road('poente'), 7, 1.2, { tall: true }); row(road('poenteLeste'), 6, 1.2, { tall: true }, 4); row(road('avenidaPraca'), 6, 1.4, { tall: true }, 2); row(road('ruaMansao'), 7, 1.4, { tall: true }, 4);
  for (const a of [0.8, 2.35, 3.93, 5.5]) lamp(ROUND.x + Math.cos(a) * 34.6, Math.sin(a) * 34.6, [-Math.cos(a), -Math.sin(a)], { tall: true });
  for (const x of [-888, -828]) for (const [z, s] of [[46.8, 1], [165.2, -1]]) lamp(x, z, [0, s], { tall: true }); for (const [x, z] of [[-870, 93], [-844, 93], [-870, 119], [-844, 119]]) lamp(x, z, [Math.sign(-857 - x), 0], {});
  for (const z of [80, 126]) lamp(HALL.x + 14.5, z + 2, [1, 0], {}); for (const z of [64.6, 139.4]) lamp(-776, z, [0, z < 100 ? 1 : -1], { tall: true });
  // ---------------------------------------------------------------- prefeitura, hospital e casas
  addBuilding({ ...HALL, y0: -0.15, facade: 'office', color: 0xf0e7d2, front: 'E', tag: 'prefeitura' }); for (let i = 0; i < 8; i++) post(HALL.x + 17, HALL.z - 14 + i * 4, 0.5, 9);
  L.signs.push({ x: HALL.x + 18.62, y: 8.55, z: HALL.z, w: 11, h: 1.375, rotY: Math.PI / 2, key: 'PREFEITURA' });
  addBuilding({ ...HOSPITAL, y0: -0.15, facade: 'apartment', look: 3, color: 0xf4f6f7, front: 'W', tag: 'hospital' }); L.signs.push({ x: HOSPITAL.x - 15.1, y: 4.9, z: HOSPITAL.z, w: 14, h: 1.75, rotY: -Math.PI / 2, key: 'HOSPITAL' }); for (const z of [121, 131]) post(-762, z, 0.2, 4);
  for (const [x, z, color] of HOUSES) addBuilding({ x, z, w: 14, d: 11, h: 3.6, y0: -0.15, facade: 'house', color, front: x > -800 ? 'W' : 'E' }); // o telhado vem em WestMeshes, junto com o da mansão
  sign(-668, 6.9, 0, 20, Math.PI / 2, 'POENTE'); for (const z of [-10.2, 10.2]) post(-668, z, 0.25, 9); // pórtico na entrada do bairro
  post(ROUND.x, ROUND.z, 3.4, 12); post(-857, 106, 5, 6);
  // ---------------------------------------------------------------- mansão
  const W = X - M.west, E = X + M.east, N = Z - M.deep; box(W - 0.2, X - 4, Z - 0.2, Z + 0.2, 3); box(X + 4, E + 0.2, Z - 0.2, Z + 0.2, 3); box(W - 0.2, W + 0.2, N, Z, 3); box(E - 0.2, E + 0.2, N, Z, 3); box(W, E, N - 0.2, N + 0.2, 3); for (const s of [-1, 1]) { post(X + s * 4.6, Z, 0.75, 4); box(X + s * 4.2 - 0.08, X + s * 4.2 + 0.08, Z - 4.1, Z, 3); }
  addBuilding({ x: X - 2, z: Z - 73, w: 42, d: 16, h: 4.1, y0: -0.15, facade: 'house', color: 0xf2ead8, front: 'S', tag: 'mansao' }); addBuilding({ x: X - 29, z: Z - 52, w: 14, d: 12, h: 3.9, y0: -0.15, facade: 'warehouse', color: 0xd9d4c8, front: 'S', tag: 'mansaoGaragem' });
  post(X, Z - 46, 3.5, 3); for (const x of [X - 16, X - 4]) post(x, Z - 58, 0.2, 3.2); for (const [x, z] of [[X + 19.5, Z - 61.5], [X + 27, Z - 61.5], [X + 19.5, Z - 54.5], [X + 27, Z - 54.5]]) post(x, z, 0.2, 3.2);
  const plate = (x, y, z, w, rotY, key, o = {}) => L.signs.push({ x, y, z, w, h: w / 8, rotY, key, ...o });
  plate(X - 10, 2.2, Z + 0.24, 9, 0, 'MANSAO'); plate(X + 10, 2.55, Z + 0.24, 7, 0, 'GURIS_WT'); plate(X + 10, 1.5, Z + 0.24, 7, 0, 'GURIS_FBN'); // de frente para a rua
  plate(X - 29, 3.28, Z - 45.9, 7.6, 0, 'GURIS_WT'); plate(X - 21.9, 3.1, Z - 52, 8, Math.PI / 2, 'GURIS_FBN'); L.signs.push({ x: X - 21.9, y: 1.4, z: Z - 49, w: 1.3, h: 1.95, rotY: Math.PI / 2, key: 'DEV_POSTER' });
  const tree = (x, z, type, s, solid = true) => { L.trees.push({ x, z, y: -0.18, type, s }); if (solid) post(x, z, 0.35 * s, 6); };
  for (const dz of [-30, -20.5]) for (const s of [-1, 1]) tree(X + s * 6.4, Z + dz, 'palm', 0.95); tree(X + 6.4, Z - 11, 'palm', 0.95); tree(X, Z - 46, 'palm', 1.05, false); tree(X + 21, Z - 27, 'tree', 1.1); tree(X + 24, Z - 9, 'tree', 1); tree(X - 31, Z - 8, 'tree', 1);
  for (const [x, z, dir, k] of [[X - 6, Z - 3.6, [1, 0]], [X + 6, Z - 3.6, [-1, 0]], [X + 4.6, Z - 16, [-1, 0], 0.55], [X - 4.6, Z - 26, [1, 0], 0.55], [X + 11.4, Z - 46, [-1, 0], 0.6], [X - 11, Z - 38, [-1, 0], 0.8], [X - 37.4, Z - 16, [1, 0], 0.8]]) L.lamps.push({ x, z, dir, y: -0.2, ...(k ? { k } : {}) });
  L.glows = [...[-16, 0, 14].map((d) => ({ x: X + d, z: Z - 62, r: 16, k: 0.55 })), { x: X - 29, z: Z - 41, r: 14, k: 0.5 }, ...[-14, 0, 14].map((d) => ({ x: HALL.x + 19, z: HALL.z + d, r: 17, k: 0.6 })), ...[-20, 0, 24].map((d) => ({ x: HOSPITAL.x - 19, z: HOSPITAL.z + d, r: 18, k: 0.6 })), { x: -782, z: 102, r: 22, k: 0.4 }, { x: ROUND.x, z: ROUND.z, r: 15, k: 0.4 }, { x: -857, z: 106, r: 13, k: 0.5 }];
  L.parking.push({ x: X - 25, z: Z - 41.5, heading: 0, type: 'kazek', color: 0xf0f1f2, id: 'mansao-branco', once: 'mansao' }, { x: X - 21, z: Z - 41.5, heading: 0, type: 'praiana', color: 0x101214, id: 'mansao-preto', once: 'mansao' });
  // o ponto da garagem abre a mesma coleção da cidade; `lot` são as vagas onde os carros aparecem
  L.pois.push({ type: 'garagem', x: X - 21, z: Z - 29, r: 7, name: 'Mansão da WiseTech', spawn: { x: X - 15.5, z: Z - 21, heading: 0 }, lot: LOT }, { type: 'prefeitura', x: HALL.x + 23, z: HALL.z, r: 8, name: 'Prefeitura' }, { type: 'hospital', x: -776, z: 102, r: 8, name: 'Hospital' }, { type: 'praca', x: -857, z: 56, r: 8, name: 'Praça Central' });
  // praça: árvores, bancos
  for (const [x, z] of [[-890, 76], [-872, 72], [-840, 74], [-822, 80], [-890, 134], [-870, 140], [-842, 138], [-822, 130]]) tree(x, z, 'tree', 1.1); for (const [x, z] of [[-800, 176], [-800, 210]]) for (const s of [-1, 1]) tree(x + s * 10.5, z, 'palm', 1);
  // bancos da praça
  const benches = [[-863, 80, 1], [-851, 80, 1], [-863, 132, 1], [-851, 132, 1], [-880, 100.5, 0], [-880, 111.5, 0], [-834, 100.5, 0], [-834, 111.5, 0]]; for (const [x, z, v] of benches) box(x - (v ? 0.3 : 1), x + (v ? 0.3 : 1), z - (v ? 1 : 0.3), z + (v ? 1 : 0.3), 0.8);
  return { benches };
}

/** Bairro no mapa: gramado da praça, prédios e o terreno da mansão. rect(x0, z0, x1, z1, cor). */
export function drawWest(rect) {
  rect(SQUARE.x0, SQUARE.z0, SQUARE.x1, SQUARE.z1, '#4f7d3c'); rect(M.x - M.west, M.z - M.deep, M.x + M.east, M.z, '#5d8a45');
}
export function drawWestTop(rect) {
  const b = (o, c) => rect(o.x - o.w / 2, o.z - o.d / 2, o.x + o.w / 2, o.z + o.d / 2, c); b(HALL, '#d9ccb0'); b(HOSPITAL, '#e4e9ec'); b({ x: M.x - 2, z: M.z - 73, w: 42, d: 16 }, '#c0603a'); b({ x: M.x - 29, z: M.z - 52, w: 14, d: 12 }, '#a9a59b'); for (const [x, z] of HOUSES) b({ x, z, w: 14, d: 11 }, '#b98a6a');
}
