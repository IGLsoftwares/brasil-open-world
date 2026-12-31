/**
 * CityServices — serviços espalhados pela cidade: oficinas do Jorge, a base da polícia e os radares de velocidade.
 *
 * Só dados (sem Three.js), como o resto do CityLayout. Os quarteirões que recebem um serviço são reservados em
 * SERVICE_BLOCKS; o que é novo entra no fim das listas, para o resto da cidade continuar igual ao que era.
 */
import { DRAG, roadById } from './Regions.js';
import { addStreetLamps } from './StreetLamps.js';

/** Quarteirões reservados: quantos prédios, árvores e letreiros havia ali (as listas guardam o lugar deles). */
export const SERVICE_BLOCKS = { '3,1': [8, 1, 8], '5,6': [8, 1, 8], '1,7': [15, 3, 0], '9,1': [2, 0, 0], '3,4': [8, 1, 8] };
/** Quarteirões com entrada de carro no lado sul: sem floreiras na calçada. */
export const OPEN_BLOCKS = new Set(['3,4']);

const CURB = 0.15;
const WORKSHOPS = [
  { cell: [3, 1], name: 'Oficina do Jorge: Centro Norte', color: 0xcfd6c4 },
  { cell: [5, 6], name: 'Oficina do Jorge: Centro', color: 0xd9cdb4 },
  { cell: [1, 7], name: 'Oficina do Jorge: Vila Esperança', color: 0xe0c2a0 },
  { cell: [9, 1], name: 'Oficina do Jorge: Industrial', color: 0xc6ccd0 },
];

/** Oficina de um quarteirão da cidade: galpão ao fundo, pátio e portas para a rua do lado oeste. */
export function cityWorkshop(L, h, r, name, color = 0xd7c9a7) {
  const lx0 = r.x0 + 4, lz0 = r.z0 + 4, lz1 = r.z1 - 4, of = { x: r.cx + 8, z: r.cz, w: 30, d: 28, h: 7, facade: 'warehouse', color };
  h.addBuilding({ ...of, front: 'W', tag: 'oficina' });
  L.shops.push({ kind: 'oficina', ...of });
  L.patches.push({ x0: lx0, z0: lz0, x1: of.x - of.w / 2, z1: lz1, y: CURB + 0.02, color: 0xffffff, mat: 'oficina' });
  h.signOnFace(of, 'W', 'OFICINA', 0.18); // à frente da porta do meio, que fica a 6 cm da parede
  for (const [s, key] of [[-1, 'DEV_POSTER'], [1, 'DRAG_POSTER']]) L.signs.push({ x: of.x - of.w / 2 - 0.1, y: CURB + 1.85, z: of.z + s * 3.7, w: 1.4, h: 2.1, rotY: -Math.PI / 2, key }); // entre as portas de aço
  const pair = [['SENNA_POSTER', 'WT_POSTER'], ['WT_POSTER', 'CLASSICOS_POSTER'], ['VELOZES_POSTER', 'WT_POSTER'], ['LUAN_POSTER', 'SENNA_POSTER']][L.shops.filter((q) => q.kind === 'oficina').length % 4]; for (const [s, key] of [[-1, pair[0]], [1, pair[1]]]) L.signs.push({ x: of.x - of.w / 2 - 0.1, y: CURB + 1.85, z: of.z + s * 12.1, w: 1.4, h: 2.1, rotY: -Math.PI / 2, key }); // nas pontas da parede
  L.pois.push({ type: 'oficina', x: of.x - of.w / 2 - 6, z: r.cz, r: 7, name });
  for (let k = 0; k < 4; k++) h.addBox({ x: lx0 + 4, z: lz0 + 8 + k * 3, w: 1.2, h: 0.8, d: 1.2, color: 0x222222 });
}

/** Oficina do dragódromo: no lado norte do pátio, de frente para ele, antes da área de aquecimento. */
function dragWorkshop(L, h) {
  const of = { x: 156, z: DRAG.z - 32, w: 28, d: 14, h: 7, y0: 0, facade: 'warehouse', color: 0xb9c0c6 };
  h.addBuilding({ ...of, front: 'S', tag: 'oficina' });
  L.shops.push({ kind: 'oficina', front: 'S', ...of });
  h.signOnFace(of, 'S', 'OFICINA', 0.18);
  for (const [s, key] of [[-1, 'DEV_POSTER'], [1, 'DRAG_POSTER']]) L.signs.push({ x: of.x + s * 3.7, y: 1.85, z: of.z + of.d / 2 + 0.1, w: 1.4, h: 2.1, rotY: 0, key });
  L.pois.push({ type: 'oficina', x: of.x, z: of.z + of.d / 2 + 6, r: 7, name: 'Oficina do Dragódromo' });
}

/** Posto do dragódromo: ao norte da estrada, entre ela e o pátio da arrancada. Duas ilhas, cobertura, loja e totem na beira da estrada. */
function dragStation(L, h) {
  const p = { x: 80, z: DRAG.z - 26, w: 20, d: 26 }, shop = { x: 54, z: p.z, w: 14, d: 20, h: 4.5, y0: 0, facade: 'apartment', color: 0xf4f1ea };
  h.gasStation(p.x, p.z, p.w, p.d);
  h.addBuilding({ ...shop, front: 'E' }); h.signOnFace(shop, 'E', 'POSTO');
  L.pois.push({ type: 'posto', x: p.x, z: p.z, r: 13, name: 'Posto do Dragódromo' });
}

/** Altura do teto das viaturas, para apoiar a barra de luzes. */
const PATROL = [['aurora', 1.46], ['aurora', 1.46], ['serra', 2.0]];
const BLUE = 0x1f4fa0;

/** Base da polícia: prédio baixo com faixa azul, torre de rádio, pátio aberto para a Av. Brasil Novo e três viaturas. */
function policeBase(L, h, r) {
  const g = CURB, b = { x: r.cx, z: r.cz - 12, w: 50, d: 24, h: 7.4, facade: 'office', color: 0xe9edf0 }, f = b.z + b.d / 2, lx0 = r.x0 + 4, lx1 = r.x1 - 4, lz1 = r.z1 - 4;
  h.addBuilding({ ...b, front: 'S', tag: 'policia' });
  L.patches.push({ x0: lx0, z0: f, x1: lx1, z1: lz1, y: g + 0.02, color: 0xffffff, mat: 'oficina' });
  const deco = (o) => h.addBox(o, false);
  deco({ x: b.x, z: b.z, y0: g + 4.55, w: b.w + 0.3, h: 1.7, d: b.d + 0.3, color: BLUE }); // faixa em volta do prédio
  L.signs.push({ x: b.x, y: g + 5.4, z: f + 0.22, w: 12.8, h: 1.6, rotY: 0, key: 'POLICIA' });
  deco({ x: b.x, z: f + 2.4, y0: g + 3.5, w: 15, h: 0.35, d: 4.8, color: 0xf3f5f6 }); // marquise da entrada
  for (const s of [-1, 1]) h.addBox({ x: b.x + s * 6.9, z: f + 4.4, w: 0.34, h: 3.5, d: 0.34, color: 0xf3f5f6 });
  const T = { x: b.x - 21, z: f - 3.4, w: 6, d: 6, h: 14 }; // torre de rádio
  h.addBuilding({ ...T, facade: 'apartment', color: 0xe9edf0, front: 'S' });
  deco({ x: T.x, z: T.z, y0: g + 12.2, w: 6.3, h: 1.1, d: 6.3, color: BLUE });
  deco({ x: T.x, z: T.z, y0: g + 14, w: 0.18, h: 7, d: 0.18, color: 0xb33a2e });
  for (const k of [0, 1]) deco({ x: T.x, z: T.z, y0: g + 17 + k * 2, w: 1.8 - k * 0.6, h: 0.1, d: 0.1, color: 0xc9ced2 });
  // vagas das viaturas, com o bico para a rua
  const px = b.x - 21, pz = f + 9; for (let k = 0; k < 4; k++) L.patches.push({ x0: px - 2.06 + k * 4, x1: px - 1.94 + k * 4, z0: pz - 3, z1: pz + 3, y: g + 0.035, color: 0xf2f2f2, mat: 'plain' });
  PATROL.forEach(([type, H], k) => {
    const x = px + k * 4, z = pz, suv = type === 'serra', top = g + H + 0.015; L.parking.push({ x, z, heading: 0, type, color: 0xf1f3f5, locked: true, id: `viatura-${k + 1}`, mods: { wrap: 90, wrapC1: BLUE, wrapC2: 0xf2b91d } });
    const zb = z + (suv ? 0.05 : -0.2); deco({ x, z: zb, y0: top, w: 1.1, h: 0.05, d: 0.26, color: 0x1a1d20 }); for (const [s, c] of [[-1, 0xc9252b], [1, 0x2354c7]]) deco({ x: x + s * 0.3, z: zb, y0: top + 0.05, w: 0.48, h: 0.1, d: 0.24, color: c }); // barra de luzes
  });
  L.pois.push({ type: 'policia', x: b.x + 9, z: f + 13, r: 8, name: 'Base da Polícia' });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) h.addTree(b.x + s * (10 + k * 11), b.z - b.d / 2 - 5.5, 'tree', 0.9 + k * 0.1);
}

/**
 * Radares. Nas ruas da cidade: v = coluna (rua norte-sul) ou h = linha (rua leste-oeste) e o quarteirão onde fica;
 * no Anel: lado e posição; nas estradas: o nome dela e a distância do começo.
 */
const RADARS = [
  { h: 5, at: 1, lim: 60 }, { h: 5, at: 6, lim: 60 }, { h: 2, at: 5, lim: 60 }, { h: 8, at: 2, lim: 60 },
  { v: 5, at: 2, lim: 60 }, { v: 5, at: 8, lim: 60 }, { v: 2, at: 3, lim: 60 }, { v: 8, at: 2, lim: 60 }, { v: 10, at: 4, lim: 80 },
  { h: 10, at: 4, lim: 80 }, { h: 0, at: 7, lim: 80 },
  { ring: 'N', at: -260, lim: 110 }, { ring: 'N', at: 300, lim: 110 }, { ring: 'W', at: 130, lim: 110 }, { ring: 'E', at: -190, lim: 110 },
  { road: 'acessoAero', at: 105, lim: 80 }, { road: 'serra', at: 55, lim: 80 },
];

function radars(L, h, { CITY, roadCenter, STREETS_V, STREETS_H, ground }) {
  const out = [], turn = (dx, dz) => Math.atan2(dx, dz);
  const point = (R, s) => { // ponto a `s` metros do radar, no sentido da via: eixo e direção
    if (R.road) { const P = roadById(R.road).pts, q = P.reduce((a, p) => (Math.abs(p.s - R.at - s) < Math.abs(a.s - R.at - s) ? p : a)); return { x: q.x, z: q.z, dx: q.dx, dz: q.dz }; }
    if (R.ring === 'N') return { x: R.at + s, z: -CITY.RING, dx: 1, dz: 0 }; if (R.ring) return { x: R.ring === 'W' ? -CITY.RING : CITY.RING, z: R.at + s, dx: 0, dz: 1 };
    return R.h !== undefined ? { x: roadCenter(R.at) + 52 + s, z: roadCenter(R.h), dx: 1, dz: 0 } : { x: roadCenter(R.v), z: roadCenter(R.at) + 52 + s, dx: 0, dz: 1 };
  };
  // lugar livre no lado direito de quem segue no rumo da via (dir = 1) ou no contrário (-1), a partir de `s`
  const near = (x, z) => L.colliders.some((c) => (c.type === 'circle' ? Math.hypot(c.x - x, c.z - z) < c.r + 0.7 : c.type === 'box' && x > c.minX - 0.4 && x < c.maxX + 0.4 && z > c.minZ - 0.4 && z < c.maxZ + 0.4));
  const side = (R, s, dir, off) => { let q; for (const k of [0, 2, -2, 4, -4, 6, -6]) { const p = point(R, s + k); q = { x: p.x - p.dz * off * dir, z: p.z + p.dx * off * dir, h: turn(p.dx * dir, p.dz * dir) }; if (!near(q.x, q.z)) break; } return q; };
  RADARS.forEach((R, n) => {
    const road = R.road && roadById(R.road), half = road ? road.w / 2 : R.ring ? CITY.RING_W / 2 : CITY.HALF_ROAD, off = half + (road ? 1.7 : R.ring ? 1.5 : 1.15), p = point(R, 0), c = side(R, 0, 1, off), y = ground(c.x, c.z), a = c.h, box = (o) => h.addBox({ rotY: a, ...o }, false);
    const at = (lat) => ({ x: c.x + Math.cos(a) * lat, z: c.z - Math.sin(a) * lat }); // lat: metros em direção à pista
    box({ ...at(0), y0: y, w: 0.17, h: 4.5, d: 0.17, color: 0x8d9499 }); box({ ...at(0.75), y0: y + 4.28, w: 1.5, h: 0.1, d: 0.1, color: 0x8d9499 }); box({ ...at(1.45), y0: y + 3.98, w: 0.36, h: 0.44, d: 0.62, color: 0xe9ebec }); box({ ...at(1.45), y0: y + 4.08, w: 0.24, h: 0.24, d: 0.66, color: 0x15181a });
    box({ ...at(0), y0: y, w: 0.44, h: 1.15, d: 0.36, color: 0x9aa1a6 }); box({ ...at(0), y0: y + 0.8, w: 0.45, h: 0.16, d: 0.37, color: 0xf2b91d });
    L.colliders.push({ type: 'circle', x: c.x, z: c.z, r: 0.24, h: y + 4.6 });
    const eye = at(1.45), signs = [], back = road ? 45 : R.ring ? 85 : 32; for (const dir of [1, -1]) { const q = side(R, -dir * back, dir, off), gy = ground(q.x, q.z), k = R.ring || road ? 1.35 : 1; h.addBox({ x: q.x, z: q.z, y0: gy, w: 0.09, h: 3 * k, d: 0.09, rotY: q.h, color: 0x8d9499 }, false); L.colliders.push({ type: 'circle', x: q.x, z: q.z, r: 0.12, h: gy + 3 }); signs.push({ x: q.x, y: gy, z: q.z, h: q.h, k }); }
    out.push({ id: n, x: p.x, z: p.z, dx: p.dx, dz: p.dz, half, limit: R.lim, eye: { x: eye.x, y: y + 4.2, z: eye.z }, signs, name: road ? road.name : R.ring ? 'Anel Rodoviário AU-101' : R.h !== undefined ? STREETS_H[R.h] : STREETS_V[R.v] });
  });
  return out;
}

/** Põe os serviços no mundo. h: funções e medidas do CityLayout. */
export function addServices(L, h) {
  for (const w of WORKSHOPS) cityWorkshop(L, h, h.cellRect(...w.cell), w.name, w.color);
  dragWorkshop(L, h); policeBase(L, h, h.cellRect(3, 4)); L.radars = radars(L, h, h);
  dragStation(L, h); addStreetLamps(L);
}
