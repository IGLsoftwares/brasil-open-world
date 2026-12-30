/**
 * CityLayout — estrutura urbana da CIDADE WISETECH, gerada de forma determinística.
 *
 * Este módulo produz apenas DADOS (sem Three.js): distritos, vias, relevo,
 * edifícios, props, colisores, vagas de estacionamento e pontos de interesse.
 * O CityBuilder converte esses dados em malhas 3D; o minimapa e, no futuro,
 * o servidor multiplayer usam os mesmos dados.
 *
 * Sistema de coordenadas: X = leste, Z = sul, Y = altura (metros).
 * A cidade é uma grade de 10x10 quarteirões (80 m) separados por ruas de 16 m.
 * Ao sul fica o mar (orla e porto); ao redor, o Anel Rodoviário AU-101 e a zona rural.
 */
import { mulberry32, fbm, smoothstep, range, pick, clamp } from '../core/MathUtils.js';
import { shapedHeight, regionGround, regionSurface, regionFree, roadAt, populateRegions, EAST } from './Regions.js';
import { SERVICE_BLOCKS, cityWorkshop, addServices } from './CityServices.js';

export const CITY = {
  PITCH: 96, // distância entre eixos de ruas
  ROAD: 16, // largura da rua
  HALF_ROAD: 8,
  N: 10, // quarteirões por lado
  MIN: -480,
  MAX: 480,
  SIDEWALK: 4,
  CURB: 0.15,
  COAST_Z: 488, // borda sul da Av. Beira-Mar
  WATER_Y: -0.9,
  RING: 620, // eixo do Anel Rodoviário
  RING_W: 20,
  WORLD: 1300, // meia-largura do terreno
};

export const roadCenter = (k) => CITY.MIN + CITY.PITCH * k;

export function cellRect(i, j) {
  const x0 = CITY.MIN + CITY.PITCH * i + CITY.HALF_ROAD;
  const z0 = CITY.MIN + CITY.PITCH * j + CITY.HALF_ROAD;
  return { x0, x1: x0 + 80, z0, z1: z0 + 80, cx: x0 + 40, cz: z0 + 40 };
}

export const DISTRICTS = {
  CENTRO: { name: 'Centro Comercial', color: '#d8a24a', lot: 0x9c9890 },
  POPULAR: { name: 'Vila Esperança', color: '#e07a5f', lot: 0x8f7d68 },
  ALTO: { name: 'Jardim das Palmeiras', color: '#81b29a', lot: 0x6f9a4c },
  INDUSTRIAL: { name: 'Distrito Industrial', color: '#8d8d8d', lot: 0x77736c },
  EMPRESARIAL: { name: 'Polo Empresarial', color: '#5b8bd6', lot: 0xa3a6aa },
  PORTO: { name: 'Porto WiseTech', color: '#3d7ea6', lot: 0x7d7a74 },
  POSTOS: { name: 'Setor de Postos e Oficinas', color: '#c9724b', lot: 0x86827a },
  LAZER: { name: 'Orla e Lazer', color: '#58b368', lot: 0x6aa84f },
  RODOVIA: { name: 'Anel Rodoviário AU-101', color: '#e9c46a' },
  RURAL: { name: 'Zona Rural', color: '#7aa95c' },
  PRAIA: { name: 'Praia WiseTech', color: '#f2d49b' },
};

/** Distrito de cada quarteirão da grade (i = coluna leste, j = linha sul). */
export function districtOfCell(i, j) {
  if (j >= 7 && i >= 7) return 'PORTO';
  if (j >= 7 && i >= 3 && i <= 6) return 'LAZER';
  if (i <= 2 && j <= 4) return 'ALTO';
  if (i <= 3 && j >= 5) return 'POPULAR';
  if (i >= 7 && j <= 2) return 'INDUSTRIAL';
  if (i >= 5 && i <= 7 && j >= 2 && j <= 4) return 'EMPRESARIAL';
  if (i >= 7 && j >= 3) return 'POSTOS';
  return 'CENTRO';
}

// Nomes de ruas (fictícios). V = ruas norte-sul (x constante); H = leste-oeste (z constante).
export const STREETS_V = [
  'Rua dos Ipês', 'Rua do Sabiá', 'Rua Carnaúba', 'Rua Jequitibá', 'Rua da Jangada',
  'Avenida WiseTech', 'Rua Maracatu', 'Rua do Farol', 'Rua das Rendeiras', 'Rua Caiçara', 'Avenida do Porto',
];
export const STREETS_H = [
  'Av. Serra Azul', 'Rua Tupã', 'Rua Cajueiro', 'Rua das Bromélias', 'Rua Ypiranga',
  'Av. Brasil Novo', 'Rua do Cacau', 'Rua Guaraná', 'Rua do Frevo', 'Rua das Marés', 'Av. Beira-Mar',
];

// Placas de lojas e locais (índices no atlas de placas).
export const SHOP_NAMES = [
  'PADARIA PÃO DOURADO', 'FARMÁCIA VIDA', 'MERCADINHO BOM PREÇO', 'LANCHONETE DO ZÉ',
  'AÇAÍ TROPICAL', 'BAR DO GERALDO', 'PASTELARIA SOL', 'ÓTICA VISÃO', 'PET SHOP AMIGO',
  'SORVETERIA GELATO', 'ELETRO NOVA', 'CALÇADOS PASSO', 'PIZZARIA FORNO', 'BANCO WISETECH',
  'CHURRASCARIA BRASA', 'PAPELARIA ARCO', 'SALÃO BELEZA PURA', 'CAFÉ DA PRAÇA', 'HORTIFRUTI VERDE',
  'LOTÉRICA DA SORTE',
];
export const SPECIAL_SIGNS = {
  LOJA: 'WISETECH MODAS & BARBEARIA',
  POSTO: 'POSTO WISETECH 24H',
  OFICINA: 'OFICINA DO JORGE • TUNING',
  CONCESSIONARIA: 'WISETECH MOTORS • CONCESSIONÁRIA',
  GARAGEM: 'SUA GARAGEM',
  ARENA: 'ARENA WISETECH',
  BEMVINDO: 'BEM-VINDO À CIDADE WISETECH',
  PORTO: 'PORTO WISETECH',
  RODOVIA: 'RODOVIA AU-101',
  FAZENDA: 'FAZENDA BOA VISTA',
  IGREJA: 'IGREJA MATRIZ',
  TERMINAL: 'TERMINAL CIRCULAR',
  TRANSPORTADORA: 'WISETECH LOGÍSTICA',
  AUTODROMO: 'AUTÓDROMO DA WISETECH', AEROPORTO: 'AEROPORTO DA BAÍA', SERRA: 'SERRA AZUL • MIRANTE', DESERTO: 'DESERTO DAS DUNAS', DRIFT: 'PÁTIO DE DRIFT', DRAGODROMO: 'DRAGÓDROMO DA WISETECH', ESTACIONA: 'ESTACIONAMENTO',
  POLICIA: 'POLÍCIA DA CIDADE WISETECH',
};

/** Lista única de textos do atlas (ordem = índice). Usada pelo TextureFactory. */
export function buildSignList() {
  const list = [];
  const index = {};
  const add = (key, text, style) => {
    index[key] = list.length;
    list.push({ text, style });
  };
  SHOP_NAMES.forEach((t, i) => add(`shop${i}`, t, 'shop'));
  Object.entries(SPECIAL_SIGNS).forEach(([k, t]) => add(k, t, ['RODOVIA', 'AEROPORTO', 'SERRA', 'DESERTO'].includes(k) ? 'road' : k === 'POLICIA' ? 'police' : 'special'));
  STREETS_V.forEach((t, i) => add(`v${i}`, t, 'street'));
  STREETS_H.forEach((t, i) => add(`h${i}`, t, 'street'));
  add('DEV', 'DESENVOLVIDO POR LUAN • WISETECH', 'plaque'); // assinatura do jogo; novas placas entram daqui para baixo, para não trocar a cor das antigas
  for (const [k, t, s] of [['MANSAO', 'MANSÃO DA WISETECH', 'plaque'], ['GURIS_WT', 'GURIS DA WISETECH', 'plaque'], ['GURIS_FBN', 'GURIS DA FBN', 'plaque'], ['PREFEITURA', 'PREFEITURA MUNICIPAL', 'stone'], ['HOSPITAL', 'HOSPITAL', 'health'], ['POENTE', 'RODOVIA DO POENTE', 'road']]) add(k, t, s);
  return { list, index };
}
export const SIGNS = buildSignList();

// ---------------------------------------------------------------------------
// Relevo
// ---------------------------------------------------------------------------

/** Píeres do porto (plataformas sobre a água). */
export const PIERS = [
  { x0: 228, x1: 300, z0: 488, z1: 640 },
  { x0: 352, x1: 424, z0: 488, z1: 690 },
];

export function inPier(x, z) {
  for (const p of PIERS) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) return true;
  return false;
}

/** true se (x,z) está dentro de um quarteirão (calçada elevada). */
export function inBlock(x, z) {
  if (x < CITY.MIN || x > CITY.MAX || z < CITY.MIN || z > CITY.MAX) return false;
  const lx = x - CITY.MIN, lz = z - CITY.MIN;
  const fx = lx - Math.floor(lx / CITY.PITCH) * CITY.PITCH;
  const fz = lz - Math.floor(lz / CITY.PITCH) * CITY.PITCH;
  return fx > CITY.HALF_ROAD && fx < CITY.PITCH - CITY.HALF_ROAD && fz > CITY.HALF_ROAD && fz < CITY.PITCH - CITY.HALF_ROAD;
}

/** Altura do terreno natural (sem calçadas) — usada pela malha do terreno. */
export function terrainHeight(x, z) {
  // Litoral sul: areia descendo para o mar
  if (z > CITY.COAST_Z) {
    if (inPier(x, z)) return 0;
    const t = z - CITY.COAST_Z;
    if (t < 8) return 0; // calçadão
    if (t < 26) return 0.05 - (t - 8) * 0.03; // faixa de areia
    return Math.max(-7, -0.5 - (t - 26) * 0.09);
  }
  const ax = Math.abs(x), az = Math.abs(z);
  const d = Math.max(ax, z < 0 ? az : 0);
  if (d < 700) return 0; // cidade + anel rodoviário + entorno plano
  const t = smoothstep(790, 1050, d) * (1 - smoothstep(380, CITY.COAST_Z, z));
  if (t <= 0) return 0;
  const n = fbm(x * 0.0035, z * 0.0035, 4, 7);
  const n2 = fbm(x * 0.02, z * 0.02, 2, 9);
  return t * (Math.max(0, n - 0.32) * 120 + n2 * 4);
}

/**
 * Campo de alturas amostrado em grade regular. A malha do terreno usa exatamente
 * esta grade e esta triangulação, então personagens e veículos ficam sempre
 * apoiados na superfície visível (sem "flutuar" em colinas).
 */
export const HEIGHTFIELD = (() => {
  const step = 10;
  const size = CITY.WORLD * 2;
  const n = size / step + 1;
  const data = new Float32Array(n * n);
  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      const x = -CITY.WORLD + ix * step, z = -CITY.WORLD + iz * step, h = terrainHeight(x, z);
      data[iz * n + ix] = z > CITY.COAST_Z || Math.max(Math.abs(x), z < 0 ? -z : 0) < 632 ? h : shapedHeight(x, z, h);
    }
  }
  const at = (ix, iz) => data[clamp(iz, 0, n - 1) * n + clamp(ix, 0, n - 1)];
  // faixa a leste, só na altura do dragódromo, na mesma grade
  const nx = (EAST.x1 - CITY.WORLD) / step + 1, nz = (EAST.z1 - EAST.z0) / step + 1, ed = new Float32Array(nx * nz), i0 = n - 1, j0 = (EAST.z0 + CITY.WORLD) / step;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = CITY.WORLD + i * step, z = EAST.z0 + j * step; ed[j * nx + i] = i ? shapedHeight(x, z, terrainHeight(x, z)) : at(i0, j0 + j); }
  const eat = (ix, iz) => (ix <= i0 ? at(ix, iz) : ed[clamp(iz - j0, 0, nz - 1) * nx + clamp(ix - i0, 0, nx - 1)]);
  const tri = (g, ix, iz, fx, fz) => { const hb = g(ix, iz + 1), hd = g(ix + 1, iz); if (fx + fz <= 1) { const ha = g(ix, iz); return ha + (hd - ha) * fx + (hb - ha) * fz; } const hc = g(ix + 1, iz + 1); return hc + (hb - hc) * (1 - fx) + (hd - hc) * (1 - fz); };
  return {
    step, n, data, origin: -CITY.WORLD,
    at,
    east: { nx, nz, data: ed, i0, j0, at: eat },
    sample(x, z) {
      if (x >= CITY.WORLD && z > EAST.z0 && z < EAST.z1) { const gx = (x + CITY.WORLD) / step, gz = (z + CITY.WORLD) / step, ix = Math.floor(gx), iz = Math.floor(gz); return tri(eat, ix, iz, gx - ix, gz - iz); }
      const gx = (x + CITY.WORLD) / step, gz = (z + CITY.WORLD) / step;
      const ix = Math.floor(gx), iz = Math.floor(gz);
      const fx = gx - ix, fz = gz - iz;
      const ha = at(ix, iz), hb = at(ix, iz + 1), hc = at(ix + 1, iz + 1), hd = at(ix + 1, iz);
      // Triângulos (a,b,d) e (b,c,d) — mesma ordem usada na malha do terreno
      if (fx + fz <= 1) return ha + (hd - ha) * fx + (hb - ha) * fz;
      return hc + (hb - hc) * (1 - fx) + (hd - hc) * (1 - fz);
    },
  };
})();

/** Altura do chão onde pessoas e veículos se apoiam. */
export function groundHeight(x, z) {
  if (inBlock(x, z)) return CITY.CURB;
  const h = HEIGHTFIELD.sample(x, z);
  return x > 612 || x < -612 || z < -612 || z > CITY.COAST_Z ? regionGround(x, z, h) : h;
}

/** Nome da região/distrito em uma posição. */
export function districtAt(x, z) {
  if (z > CITY.COAST_Z) return x > 200 ? 'PORTO' : 'PRAIA';
  if (Math.abs(x) <= CITY.MAX + CITY.HALF_ROAD && Math.abs(z) <= CITY.MAX + CITY.HALF_ROAD) {
    const i = clamp(Math.floor((x - CITY.MIN) / CITY.PITCH), 0, CITY.N - 1);
    const j = clamp(Math.floor((z - CITY.MIN) / CITY.PITCH), 0, CITY.N - 1);
    return districtOfCell(i, j);
  }
  const ax = Math.abs(x), az = z < 0 ? Math.abs(z) : 0;
  const d = Math.max(ax, az);
  if (Math.abs(d - CITY.RING) < 30) return 'RODOVIA';
  return d < CITY.RING ? 'RODOVIA' : 'RURAL';
}

/** Nome da via em uma posição (ou null fora de vias). */
export function streetAt(x, z) {
  const ax = Math.abs(x), az = Math.abs(z);
  if (ax > CITY.MAX + CITY.HALF_ROAD + 4 || az > CITY.MAX + CITY.HALF_ROAD + 4) {
    return isOnHighway(x, z) ? 'Anel Rodoviário AU-101' : null;
  }
  const kx = Math.round((x - CITY.MIN) / CITY.PITCH);
  const kz = Math.round((z - CITY.MIN) / CITY.PITCH);
  const onV = Math.abs(x - roadCenter(kx)) <= CITY.HALF_ROAD && kx >= 0 && kx <= CITY.N;
  const onH = Math.abs(z - roadCenter(kz)) <= CITY.HALF_ROAD && kz >= 0 && kz <= CITY.N;
  if (onV && onH) return `${STREETS_V[kx]} × ${STREETS_H[kz]}`;
  if (onV) return STREETS_V[kx];
  if (onH) return STREETS_H[kz];
  return null;
}

/** Superfície sob uma posição (nomes de SURFACES em CarPhysics): define aderência, som e poeira. */
export function surfaceAt(x, z) {
  if (isOnHighway(x, z)) return 'asfalto';
  const reg = x > 612 || x < -612 || z < -612 || z > CITY.COAST_Z ? regionSurface(x, z) : null; if (reg) return reg;
  if (z > CITY.COAST_Z + 7 && !(x > 220 && x < 430)) return 'areia';
  const ext = CITY.MAX + CITY.HALF_ROAD;
  if (Math.abs(x) <= ext && Math.abs(z) <= ext) {
    if (!inBlock(x, z)) return 'asfalto';
    const d = districtAt(x, z);
    return d === 'ALTO' || d === 'LAZER' ? 'grama' : 'concreto';
  }
  return isOnHighway(x, z) || z > CITY.COAST_Z ? 'asfalto' : 'grama';
}

// ---------------------------------------------------------------------------
// Rede viária (retângulos de asfalto fora da grade principal)
// ---------------------------------------------------------------------------

export function buildRoadRects() {
  const R = CITY.RING, W = CITY.RING_W / 2, h = CITY.HALF_ROAD;
  const rects = [];
  // Anel rodoviário em "U" (norte, oeste, leste) — o lado sul é a orla
  rects.push({ x0: -R - W, x1: R + W, z0: -R - W, z1: -R + W, type: 'highway', dir: 'h' });
  rects.push({ x0: -R - W, x1: -R + W, z0: -R - W, z1: CITY.MAX + h, type: 'highway', dir: 'v' });
  rects.push({ x0: R - W, x1: R + W, z0: -R - W, z1: CITY.MAX + h, type: 'highway', dir: 'v' });
  // Prolongamento da Av. Beira-Mar até o anel
  rects.push({ x0: -R + W, x1: CITY.MIN - h, z0: CITY.MAX - h, z1: CITY.MAX + h, type: 'street', dir: 'h' });
  rects.push({ x0: CITY.MAX + h, x1: R - W, z0: CITY.MAX - h, z1: CITY.MAX + h, type: 'street', dir: 'h' });
  // Acessos norte (ruas 0, 5 e 10)
  for (const k of [0, 5, 10]) {
    const x = roadCenter(k);
    rects.push({ x0: x - h, x1: x + h, z0: -R + W, z1: CITY.MIN - h, type: 'street', dir: 'v' });
  }
  // Acessos leste/oeste (ruas 2, 5 e 8)
  for (const k of [2, 5, 8]) {
    const z = roadCenter(k);
    rects.push({ x0: -R + W, x1: CITY.MIN - h, z0: z - h, z1: z + h, type: 'street', dir: 'h' });
    rects.push({ x0: CITY.MAX + h, x1: R - W, z0: z - h, z1: z + h, type: 'street', dir: 'h' });
  }
  return rects;
}
export const ROAD_RECTS = buildRoadRects();

export function isOnHighway(x, z) {
  for (const r of ROAD_RECTS) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return true;
  return false;
}

// ---------------------------------------------------------------------------
// Geração do conteúdo
// ---------------------------------------------------------------------------

const PASTEL = [0xf1e3c8, 0xe8b4a0, 0xa8d0e6, 0xbfe3c0, 0xf4f1ea, 0xe9c46a, 0xd8c3a5, 0xc9d6df, 0xf2cc8f, 0xb8c5b0];
const VIVID = [0xf28482, 0xf6bd60, 0x84c7c0, 0x90be6d, 0xf9c74f, 0x43aa8b, 0xf8961e, 0xe5989b, 0x7fb7be, 0xffd166, 0x9b5de5];
const OFFICE = [0xb7c4cf, 0x9fb3c8, 0xc8d1d9, 0x8fa3b1, 0xd4dbe0];
const BRICK = 0xb5653d;
const TERRACOTA = 0xb5542f;
const CONTAINER = [0xc0392b, 0x2e86c1, 0x27ae60, 0xf39c12, 0x8e44ad, 0x16a085, 0xd35400, 0x7f8c8d];

/**
 * Gera todo o conteúdo do mundo. Retorna um objeto de dados consumido pelo CityBuilder.
 */
export function generateCity(seed = 2025) {
  const L = {
    buildings: [], // {x,z,w,d,h,y0,facade,color,roof,roofColor,rotY}
    boxes: [], // props sólidos {x,y0,z,w,h,d,color,rotY}
    cylinders: [], // {x,y0,z,r,h,color,seg,inward}
    patches: [], // superfícies {x0,z0,x1,z1,y,color,mat}
    trees: [], // {x,z,y,type,s}
    lamps: [], // {x,z,y,dir:[dx,dz],tall}
    signs: [], // {x,y,z,w,h,rotY,key,double}
    colliders: [], // {type:'box',minX,maxX,minZ,maxZ,h} | {type:'circle',x,z,r,h}
    parking: [], // {x,z,heading,type,color,owned}
    pois: [], // {type,x,z,r,name}
    animated: [], // objetos animados especiais (roda-gigante)
    stations: [], // postos de combustível {x,z,w,d,y}
    shops: [], // oficinas e concessionária {kind,x,z,w,d,h,front}
    radars: [], // radares de velocidade (ver CityServices)
  };
  const rng = mulberry32(seed);

  const boxCollider = (x, z, w, d, h, pad = 0) =>
    L.colliders.push({ type: 'box', minX: x - w / 2 - pad, maxX: x + w / 2 + pad, minZ: z - d / 2 - pad, maxZ: z + d / 2 + pad, h });
  const addBuilding = (b, collide = true) => {
    L.buildings.push({ y0: CITY.CURB, rotY: 0, roof: 'flat', ...b });
    if (collide) boxCollider(b.x, b.z, b.w, b.d, (b.y0 ?? CITY.CURB) + b.h);
  };
  const addBox = (b, collide = true) => {
    L.boxes.push({ y0: CITY.CURB, rotY: 0, ...b });
    if (collide) boxCollider(b.x, b.z, b.w, b.d, (b.y0 ?? CITY.CURB) + b.h);
  };
  const addTree = (x, z, type = 'tree', s = 1, y) => {
    L.trees.push({ x, z, y: y ?? groundHeight(x, z), type, s });
    L.colliders.push({ type: 'circle', x, z, r: 0.35 * s, h: 6 });
  };

  /** Fachada voltada para a rua: lado do lote mais próximo da borda do quarteirão. */
  const signOnFace = (b, side, key, o = 0.06) => { // o: distância da parede
    const y = (b.y0 ?? CITY.CURB) + 3.6;
    const sw = Math.min(b.w, b.d, 9) * 0.85;
    const sh = sw / 8;
    if (side === 'W') L.signs.push({ x: b.x - b.w / 2 - o, y, z: b.z, w: sw, h: sh, rotY: -Math.PI / 2, key });
    if (side === 'E') L.signs.push({ x: b.x + b.w / 2 + o, y, z: b.z, w: sw, h: sh, rotY: Math.PI / 2, key });
    if (side === 'N') L.signs.push({ x: b.x, y, z: b.z - b.d / 2 - o, w: sw, h: sh, rotY: Math.PI, key });
    if (side === 'S') L.signs.push({ x: b.x, y, z: b.z + b.d / 2 + o, w: sw, h: sh, rotY: 0, key });
  };

  /** Posto de combustível: ilhas, bombas e pilares (a malha detalhada nasce em StationMeshes). */
  const gasStation = (x, z, w, d, y0 = 0) => {
    L.stations.push({ x, z, w, d, y: y0 });
    for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) boxCollider(x + ox * (w / 2 - 1.6), z + oz * (d / 2 - 2.4), 0.7, 0.7, 6);
    for (const oz of [-1, 1]) boxCollider(x, z + oz * d * 0.19, 1.3, 6, 2);
  };

  let shopCounter = 0;

  for (let i = 0; i < CITY.N; i++) {
    for (let j = 0; j < CITY.N; j++) {
      const dist = districtOfCell(i, j);
      const r = cellRect(i, j);
      const cr = mulberry32(seed + i * 131 + j * 977);
      const lx0 = r.x0 + CITY.SIDEWALK, lx1 = r.x1 - CITY.SIDEWALK;
      const lz0 = r.z0 + CITY.SIDEWALK, lz1 = r.z1 - CITY.SIDEWALK;
      const lot = lx1 - lx0; // 72 m
      const special = `${i},${j}`;

      // Solo interno do quarteirão
      const groundMat = dist === 'ALTO' || dist === 'LAZER' ? 'grass' : 'plain';
      L.patches.push({ x0: lx0, z0: lz0, x1: lx1, z1: lz1, y: CITY.CURB + 0.01, color: DISTRICTS[dist].lot, mat: groundMat });

      // Postes de iluminação nas calçadas (3 por lado)
      for (let s = 0; s < 3; s++) {
        const t = r.x0 + 14 + s * 26;
        L.lamps.push({ x: t, z: r.z0 + 0.8, dir: [0, -1] });
        L.lamps.push({ x: t, z: r.z1 - 0.8, dir: [0, 1] });
        const u = r.z0 + 14 + s * 26;
        L.lamps.push({ x: r.x0 + 0.8, z: u, dir: [-1, 0] });
        L.lamps.push({ x: r.x1 - 0.8, z: u, dir: [1, 0] });
      }
      // Placas com nomes de ruas na esquina noroeste
      L.signs.push({ x: r.x0 + 1.2, y: 2.9, z: r.z0 + 1.2, w: 1.8, h: 0.225, rotY: 0, key: `h${j}`, double: true, pole: true });
      L.signs.push({ x: r.x0 + 1.2, y: 3.2, z: r.z0 + 1.2, w: 1.8, h: 0.225, rotY: Math.PI / 2, key: `v${i}`, double: true });

      // ----- Quarteirões com oficina nova ou a base da polícia: guardam o lugar nas listas e são montados no fim (CityServices)
      const held = SERVICE_BLOCKS[special];
      if (held) {
        for (let k = 0; k < held[0]; k++) L.buildings.push(null);
        for (let k = 0; k < held[1]; k++) L.trees.push({ x: r.cx, z: r.cz, y: 0, type: 'tree', s: 0 });
        shopCounter += held[2];
        continue;
      }

      // ----- Casos especiais -----
      if (special === '4,4') {
        // Praça da Matriz com igreja matriz e chafariz
        L.patches.push({ x0: lx0, z0: lz0, x1: lx1, z1: lz1, y: CITY.CURB + 0.02, color: 0x7fae5a, mat: 'grass' });
        L.patches.push({ x0: r.cx - 3, z0: lz0, x1: r.cx + 3, z1: lz1, y: CITY.CURB + 0.03, color: 0xd9cfbf, mat: 'calcadao' });
        L.patches.push({ x0: lx0, z0: r.cz - 3, x1: lx1, z1: r.cz + 3, y: CITY.CURB + 0.03, color: 0xd9cfbf, mat: 'calcadao' });
        L.cylinders.push({ x: r.cx, y0: CITY.CURB, z: r.cz, r: 6, h: 0.7, color: 0xd8d2c4, seg: 20 });
        L.cylinders.push({ x: r.cx, y0: CITY.CURB, z: r.cz, r: 5.4, h: 0.72, color: 0x3a8fb7, seg: 20, top: 'water' });
        L.cylinders.push({ x: r.cx, y0: CITY.CURB, z: r.cz, r: 0.7, h: 3.2, color: 0xe8e2d4, seg: 10 });
        L.colliders.push({ type: 'circle', x: r.cx, z: r.cz, r: 6.2, h: 1 });
        const ig = { x: r.cx, z: lz0 + 11, w: 16, d: 20, h: 10, facade: 'house', color: 0xf7f1e3, roof: 'gable', roofColor: TERRACOTA, gableAxis: 'z' };
        addBuilding(ig);
        addBuilding({ x: r.cx, z: lz0 + 22, w: 5, d: 5, h: 22, facade: 'house', color: 0xf7f1e3, roof: 'flat' });
        addBox({ x: r.cx, y0: CITY.CURB + 22, z: lz0 + 22, w: 3, h: 3, d: 3, color: 0xd5c9a8 });
        signOnFace({ ...ig, z: lz0 + 11 }, 'N', 'IGREJA');
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2;
          addTree(r.cx + Math.cos(a) * 26, r.cz + Math.sin(a) * 26 + 6, k % 3 === 0 ? 'palm' : 'tree', range(cr, 0.9, 1.3));
        }
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + 0.2;
          addBox({ x: r.cx + Math.cos(a) * 12, z: r.cz + Math.sin(a) * 12, w: 1.8, h: 0.45, d: 0.6, color: 0x8a5a3b }, true);
        }
        continue;
      }

      if (dist === 'CENTRO' || dist === 'EMPRESARIAL') {
        const tall = dist === 'EMPRESARIAL';
        const n = tall ? 2 : 3;
        const cs = lot / n;
        for (let a = 0; a < n; a++) {
          for (let b = 0; b < n; b++) {
            if (!tall && a === 1 && b === 1) {
              addTree(lx0 + cs * 1.5, lz0 + cs * 1.5, 'tree', 1.2);
              continue;
            }
            const w = cs - range(cr, 2, 5), d = cs - range(cr, 2, 5);
            // Encosta o prédio na rua para formar o "paredão" urbano
            const x = lx0 + cs * a + cs / 2 + (a === 0 ? -1 : a === n - 1 ? 1 : 0) * (cs - w) / 2;
            const z = lz0 + cs * b + cs / 2 + (b === 0 ? -1 : b === n - 1 ? 1 : 0) * (cs - d) / 2;
            const floors = tall ? Math.floor(range(cr, 12, 34)) : Math.floor(range(cr, 2, 10));
            const office = tall || (floors > 6 && cr() < 0.6) || cr() < 0.25;
            const bld = {
              x, z, w, d, h: floors * (office ? 3.5 : 3),
              facade: office ? 'office' : 'apartment',
              color: office ? pick(cr, OFFICE) : pick(cr, PASTEL),
            };
            addBuilding(bld);
            if (tall && cr() < 0.5) {
              addBox({ x, z, w: w * 0.4, d: d * 0.4, h: 3, y0: CITY.CURB + bld.h, color: 0x9aa3a8 }, false);
            }
            if (!tall) {
              let side = a === 0 ? 'W' : a === n - 1 ? 'E' : b === 0 ? 'N' : 'S';
              let key = `shop${shopCounter++ % SHOP_NAMES.length}`;
              if (special === '4,5' && a === 1 && b === 0) {
                // Garagem do jogador, ao lado do ponto inicial
                key = 'GARAGEM';
                side = 'N';
                bld.garage = true;
                L.pois.push({ type: 'garagem', x, z: z - d / 2 - 2.2, r: 4.5, name: 'Sua garagem', spawn: { x: x - 6, z: 5.2, heading: Math.PI / 2 } });
                L.boxes.push({ x, y0: CITY.CURB, z: z - d / 2 - 0.05, w: 6, h: 3.2, d: 0.12, color: 0x5c6670, rotY: 0 });
              }
              if (special === '4,5' && a === 0 && b === 0) {
                // Loja de roupas ao lado do ponto inicial, de frente para a Av. Brasil Novo (só cenário)
                key = 'LOJA';
                side = 'N';
              }
              signOnFace(bld, side, key);
            }
          }
        }
        continue;
      }

      if (dist === 'ALTO') {
        const cs = lot / 2;
        for (let a = 0; a < 2; a++) {
          for (let b = 0; b < 2; b++) {
            const cx = lx0 + cs * a + cs / 2, cz = lz0 + cs * b + cs / 2;
            const x0 = lx0 + cs * a + 1, x1 = x0 + cs - 2, z0 = lz0 + cs * b + 1, z1 = z0 + cs - 2;
            const wallC = pick(cr, [0xf4f1ea, 0xe6dccb, 0xd9d4cc]);
            const wh = 1.8, wt = 0.3;
            // Muros com portão voltado para a rua
            const gateSide = a === 0 ? 'W' : 'E';
            const seg = (sx0, sz0, sx1, sz1) => {
              const w = Math.max(wt, sx1 - sx0), d = Math.max(wt, sz1 - sz0);
              addBox({ x: (sx0 + sx1) / 2, z: (sz0 + sz1) / 2, w, d, h: wh, color: wallC });
            };
            seg(x0, z0, x1, z0 + wt);
            seg(x0, z1 - wt, x1, z1);
            if (gateSide === 'W') {
              seg(x0, z0, x0 + wt, cz - 3);
              seg(x0, cz + 3, x0 + wt, z1);
              seg(x1 - wt, z0, x1, z1);
            } else {
              seg(x1 - wt, z0, x1, cz - 3);
              seg(x1 - wt, cz + 3, x1, z1);
              seg(x0, z0, x0 + wt, z1);
            }
            const hw = range(cr, 13, 18), hd = range(cr, 10, 13);
            const gable = cr() < 0.45;
            addBuilding({
              x: cx + (gateSide === 'W' ? 3 : -3), z: cz - 3, w: hw, d: hd, h: 6.4, facade: 'house',
              color: pick(cr, [0xf7f4ee, 0xe9e2d0, 0xd6d2c4, 0xc7b9a5]),
              roof: gable ? 'gable' : 'flat', roofColor: gable ? TERRACOTA : 0x8d8d8d,
            });
            // Piscina
            L.patches.push({ x0: cx - 5, z0: cz + 5, x1: cx + 4, z1: cz + 10, y: CITY.CURB + 0.05, color: 0x3fb7d9, mat: 'water' });
            L.patches.push({ x0: cx - 6, z0: cz + 4, x1: cx + 5, z1: cz + 11, y: CITY.CURB + 0.04, color: 0xe8e1d1, mat: 'plain' });
            addTree(cx + (gateSide === 'W' ? -11 : 11), cz + 10, 'palm', range(cr, 0.9, 1.2));
            addTree(cx + (gateSide === 'W' ? -12 : 12), cz - 10, 'tree', range(cr, 0.8, 1.1));
          }
        }
        continue;
      }

      if (dist === 'POPULAR') {
        const n = 4, cs = lot / n;
        for (let a = 0; a < n; a++) {
          for (let b = 0; b < n; b++) {
            if (cr() < 0.06) continue; // terreno baldio
            const w = range(cr, 9, cs - 1.5), d = range(cr, 8, cs - 1.5);
            const x = lx0 + cs * a + cs / 2 + (a === 0 ? -1 : a === n - 1 ? 1 : 0) * (cs - w) / 2;
            const z = lz0 + cs * b + cs / 2 + (b === 0 ? -1 : b === n - 1 ? 1 : 0) * (cs - d) / 2;
            const floors = cr() < 0.55 ? 1 : cr() < 0.8 ? 2 : 3;
            const brick = cr() < 0.3;
            const gable = !brick && floors === 1 && cr() < 0.5;
            const h = floors * 2.9;
            addBuilding({
              x, z, w, d, h, facade: 'house', color: brick ? BRICK : pick(cr, VIVID),
              roof: gable ? 'gable' : 'flat', roofColor: gable ? TERRACOTA : 0x9c9c94,
            });
            if (!gable) {
              // Caixa d'água azul na laje — marca registrada dos bairros populares
              addBox({ x: x + w * 0.25, z: z - d * 0.2, y0: CITY.CURB + h, w: 1.3, h: 1.1, d: 1.3, color: 0x2f6fb5 }, false);
            }
          }
        }
        for (let k = 0; k < 3; k++) addTree(range(cr, lx0 + 4, lx1 - 4), range(cr, lz0 + 4, lz1 - 4), 'tree', range(cr, 0.7, 1));
        continue;
      }

      if (dist === 'INDUSTRIAL') {
        const big = cr() < 0.5;
        if (big) {
          addBuilding({ x: r.cx - 6, z: r.cz - 8, w: 54, d: 34, h: 12, facade: 'warehouse', color: pick(cr, [0xc9c9c2, 0xa8b4bd, 0xd2c7b3]) });
        } else {
          addBuilding({ x: r.cx - 16, z: r.cz - 6, w: 28, d: 50, h: 10, facade: 'warehouse', color: 0xb9c2c9 });
          addBuilding({ x: r.cx + 16, z: r.cz - 6, w: 26, d: 40, h: 14, facade: 'warehouse', color: 0xd8cfb8 });
        }
        L.cylinders.push({ x: lx1 - 8, y0: CITY.CURB, z: lz1 - 8, r: 5.5, h: 11, color: 0xe6e6e6, seg: 18 });
        L.colliders.push({ type: 'circle', x: lx1 - 8, z: lz1 - 8, r: 5.6, h: 11 });
        L.cylinders.push({ x: lx0 + 6, y0: CITY.CURB, z: lz1 - 6, r: 1.4, h: 32, color: 0x9b4a3a, seg: 12 });
        L.colliders.push({ type: 'circle', x: lx0 + 6, z: lz1 - 6, r: 1.5, h: 32 });
        for (let k = 0; k < 4; k++) {
          addBox({ x: r.cx - 10 + k * 3, z: lz1 - 4, w: 2.4, h: 2.6, d: 6, color: pick(cr, CONTAINER) });
        }
        if (special === '8,1') {
          L.parking.push({ x: r.cx + 20, z: lz1 - 3, heading: Math.PI / 2, type: 'carreta' });
          signOnFace({ x: r.cx - 6, z: r.cz - 8, w: 54, d: 34, y0: CITY.CURB }, 'S', 'TRANSPORTADORA');
        }
        continue;
      }

      if (dist === 'PORTO') {
        addBuilding({ x: r.cx, z: r.cz - 18, w: 66, d: 26, h: 11, facade: 'warehouse', color: pick(cr, [0xa9b7bf, 0xc8bba4, 0x9fb1a2]) });
        for (let row = 0; row < 3; row++) {
          for (let k = 0; k < 6; k++) {
            const stack = 1 + Math.floor(cr() * 3);
            for (let s = 0; s < stack; s++) {
              addBox({ x: lx0 + 6 + k * 3, z: r.cz + 12 + row * 7, y0: CITY.CURB + s * 2.6, w: 2.5, h: 2.6, d: 6.1, color: pick(cr, CONTAINER) }, s === 0);
            }
          }
        }
        if (special === '7,7') signOnFace({ x: r.cx, z: r.cz - 18, w: 66, d: 26, y0: CITY.CURB }, 'N', 'PORTO');
        continue;
      }

      if (dist === 'POSTOS') {
        const kind = special === '7,5' || special === '8,3' ? 'posto' : special === '8,5' || special === '9,6' ? 'oficina' : special === '8,4' ? 'concessionaria' : 'comercio';
        if (kind === 'concessionaria') {
          // WiseTech Motors: showroom envidraçado ao fundo e pátio de exposição de frente para a rua
          const show = { x: lx1 - 14, z: r.cz, w: 26, d: 56, h: 8, facade: 'office', color: 0xdfe6ec };
          addBuilding({ ...show, front: 'W', tag: 'showroom' });
          L.shops.push({ kind: 'concessionaria', ...show });
          signOnFace(show, 'W', 'CONCESSIONARIA');
          L.patches.push({ x0: lx0, z0: lz0, x1: lx1 - 28, z1: lz1, y: CITY.CURB + 0.02, color: 0xffffff, mat: 'oficina' });
          L.signs.push({ x: lx0 + 1.5, y: CITY.CURB + 5.2, z: r.cz, w: 6, h: 0.75, rotY: -Math.PI / 2, key: 'CONCESSIONARIA', double: true });
          addBox({ x: lx0 + 1.5, z: r.cz - 2.6, w: 0.3, h: 5.2, d: 0.3, color: 0x555555 });
          addBox({ x: lx0 + 1.5, z: r.cz + 2.6, w: 0.3, h: 5.2, d: 0.3, color: 0x555555 });
          L.pois.push({ type: 'concessionaria', x: lx0 + 3, z: r.cz + 6, r: 4.5, name: 'WiseTech Motors', spawn: { x: roadCenter(8) + 5.2, z: r.cz - 20, heading: Math.PI } });
          // Carros em exposição (trancados: compre ou faça test-drive no balcão)
          const show2 = [['vortice', 0xff9f1c], ['saetta', 0xc1121f], ['falke', 0xe9ecef], ['bisao', 0x1d3557], ['aguia', 0xffd60a], ['kaze', 0x6c757d]];
          show2.forEach(([type, color], k) => {
            L.parking.push({ x: lx0 + 10 + (k % 2) * 14, z: lz0 + 10 + Math.floor(k / 2) * 22, heading: -Math.PI / 2 + 0.5, type, color, locked: true, id: `expo-${type}` });
          });
          continue;
        }
        if (kind === 'posto') {
          // Pátio, cobertura e bombas voltados para a rua oeste
          const px = lx0 + 13, pz = r.cz;
          gasStation(px, pz, 20, 26, CITY.CURB);
          L.patches.push({ x0: lx0, z0: lz0 + 8, x1: lx1 - 21, z1: lz1 - 8, y: CITY.CURB + 0.02, color: 0xffffff, mat: 'posto' });
          L.pois.push({ type: 'posto', x: px, z: pz, r: 13, name: L.pois.some((p) => p.type === 'posto') ? 'Posto WiseTech 2' : 'Posto WiseTech' });
          const loja = { x: lx1 - 12, z: pz, w: 16, d: 22, h: 4.5, facade: 'apartment', color: 0xf4f1ea };
          addBuilding(loja);
          signOnFace(loja, 'W', 'POSTO');
          addBox({ x: lx0 + 2, z: pz - 16, w: 0.4, h: 6, d: 0.4, color: 0x555555 });
          L.signs.push({ x: lx0 + 2, y: CITY.CURB + 5.5, z: pz - 16, w: 3.6, h: 0.45, rotY: -Math.PI / 2, key: 'POSTO', double: true });
        } else if (kind === 'oficina') {
          cityWorkshop(L, { addBuilding, addBox, signOnFace }, r, special === '8,5' ? 'Oficina do Jorge' : 'Oficina do Jorge 2');
        } else {
          for (let k = 0; k < 2; k++) {
            const b = { x: r.cx, z: lz0 + 16 + k * 36, w: 50, d: 22, h: range(cr, 5, 8), facade: k ? 'warehouse' : 'apartment', color: pick(cr, PASTEL) };
            addBuilding(b);
            signOnFace(b, 'W', `shop${shopCounter++ % SHOP_NAMES.length}`);
          }
        }
        continue;
      }

      if (dist === 'LAZER') {
        if (special === '4,8') {
          // Arena WiseTech (estádio)
          L.patches.push({ x0: r.cx - 22, z0: r.cz - 14, x1: r.cx + 22, z1: r.cz + 14, y: CITY.CURB + 0.03, color: 0x3f8f3a, mat: 'grass' });
          L.cylinders.push({ x: r.cx, y0: CITY.CURB, z: r.cz, r: 35, h: 17, color: 0xe9ecef, seg: 40, open: true });
          L.cylinders.push({ x: r.cx, y0: CITY.CURB, z: r.cz, r: 34.4, h: 16.8, color: 0x5d6d7e, seg: 40, open: true, inward: true });
          // Colisor aproximado em anel (segmentos)
          for (let k = 0; k < 24; k++) {
            const a = (k / 24) * Math.PI * 2;
            L.colliders.push({ type: 'circle', x: r.cx + Math.cos(a) * 34.7, z: r.cz + Math.sin(a) * 34.7, r: 4.8, h: 17 });
          }
          L.signs.push({ x: r.cx, y: CITY.CURB + 13, z: r.cz - 35.4, w: 14, h: 1.75, rotY: Math.PI, key: 'ARENA' });
          continue;
        }
        if (special === '6,9') {
          // Roda-gigante na orla
          L.animated.push({ type: 'rodaGigante', x: r.cx, z: r.cz, y: CITY.CURB, r: 22 });
          addBox({ x: r.cx - 3, z: r.cz, w: 1.2, h: 24, d: 1.2, color: 0xdddddd });
          addBox({ x: r.cx + 3, z: r.cz, w: 1.2, h: 24, d: 1.2, color: 0xdddddd });
        }
        if (special === '5,7') {
          L.patches.push({ x0: r.cx - 18, z0: r.cz - 12, x1: r.cx + 18, z1: r.cz + 12, y: CITY.CURB + 0.04, color: 0x2f86a6, mat: 'water' });
          L.colliders.push({ type: 'box', minX: r.cx - 18, maxX: r.cx + 18, minZ: r.cz - 12, maxZ: r.cz + 12, h: 0.5 });
        }
        if (special === '3,8' || special === '5,9') {
          // Quadra poliesportiva
          L.patches.push({ x0: r.cx - 14, z0: r.cz - 8, x1: r.cx + 14, z1: r.cz + 8, y: CITY.CURB + 0.03, color: 0x2e6f9e, mat: 'court' });
        }
        // Caminhos e árvores
        L.patches.push({ x0: lx0, z0: r.cz - 2, x1: lx1, z1: r.cz + 2, y: CITY.CURB + 0.02, color: 0xcfc6b4, mat: 'plain' });
        const count = 22;
        for (let k = 0; k < count; k++) {
          const x = range(cr, lx0 + 3, lx1 - 3), z = range(cr, lz0 + 3, lz1 - 3);
          if (Math.abs(z - r.cz) < 4) continue;
          if (special === '5,7' && Math.abs(x - r.cx) < 21 && Math.abs(z - r.cz) < 15) continue;
          if ((special === '3,8' || special === '5,9') && Math.abs(x - r.cx) < 16 && Math.abs(z - r.cz) < 10) continue;
          if (special === '6,9' && Math.abs(x - r.cx) < 26 && Math.abs(z - r.cz) < 8) continue;
          addTree(x, z, cr() < 0.4 ? 'palm' : 'tree', range(cr, 0.8, 1.4));
        }
        continue;
      }
    }
  }

  // ----- Orla: calçadão, quiosques e coqueiros -----
  const OZ = CITY.COAST_Z;
  L.patches.push({ x0: -CITY.RING, z0: OZ, x1: 228, z1: OZ + 7, y: 0.12, color: 0xffffff, mat: 'calcadao' });
  for (let x = -600; x < 220; x += 24) {
    addTree(x + range(rng, -3, 3), OZ + 12 + range(rng, 0, 6), 'palm', range(rng, 1, 1.4), 0);
    if ((x / 24) % 4 === 0) {
      addBox({ x: x + 10, z: OZ + 14, y0: 0.05, w: 4, h: 2.6, d: 4, color: 0xd9a066 });
      L.cylinders.push({ x: x + 10, y0: 2.65, z: OZ + 14, r: 3.4, h: 0.5, color: 0xc49a5a, seg: 8 });
    }
  }
  L.lamps.push(...Array.from({ length: 34 }, (_, k) => ({ x: -600 + k * 24, z: OZ + 1, dir: [0, -1] })));

  // ----- Porto: píeres, guindastes e navio -----
  for (const p of PIERS) {
    L.patches.push({ x0: p.x0, z0: p.z0, x1: p.x1, z1: p.z1, y: 0.02, color: 0x8b8882, mat: 'plain' });
    addBox({ x: p.x0 - 0.4, z: (p.z0 + p.z1) / 2 + 4, y0: 0, w: 0.8, h: 0.6, d: p.z1 - p.z0 - 8, color: 0xd4b106 });
    addBox({ x: p.x1 + 0.4, z: (p.z0 + p.z1) / 2 + 4, y0: 0, w: 0.8, h: 0.6, d: p.z1 - p.z0 - 8, color: 0xd4b106 });
    addBox({ x: (p.x0 + p.x1) / 2, z: p.z1 + 0.4, y0: 0, w: p.x1 - p.x0, h: 0.6, d: 0.8, color: 0xd4b106 });
    // Guindaste de contêineres
    const cx = p.x1 - 10, cz = p.z1 - 30;
    for (const [ox, oz] of [[-6, -8], [6, -8], [-6, 8], [6, 8]]) addBox({ x: cx + ox, z: cz + oz, y0: 0, w: 1.4, h: 34, d: 1.4, color: 0xc0392b });
    addBox({ x: cx + 8, z: cz, y0: 34, w: 40, h: 3, d: 18, color: 0xc0392b }, false);
    // Pilhas de contêineres no píer
    for (let k = 0; k < 8; k++) {
      for (let s = 0; s < 1 + (k % 3); s++) {
        addBox({ x: p.x0 + 14 + (k % 2) * 7, z: p.z0 + 26 + Math.floor(k / 2) * 14, y0: s * 2.6, w: 2.5, h: 2.6, d: 12, color: pick(rng, CONTAINER) }, s === 0);
      }
    }
  }
  // Navio cargueiro atracado
  addBox({ x: 326, z: 620, y0: -2, w: 18, h: 9, d: 120, color: 0x1f3a5f });
  addBox({ x: 326, z: 668, y0: 7, w: 16, h: 12, d: 14, color: 0xf4f4f4 }, false);
  for (let k = 0; k < 10; k++) {
    addBox({ x: 326 + ((k % 2) * 2 - 1) * 4, z: 570 + Math.floor(k / 2) * 18, y0: 7, w: 6, h: 2.6 * (1 + (k % 3)), d: 12, color: pick(rng, CONTAINER) }, false);
  }

  // ----- Anel rodoviário: iluminação e pórtico -----
  const R = CITY.RING, HW = CITY.RING_W / 2;
  // poste que cairia na boca de uma estrada anda alguns metros para o lado
  const ringLamp = (x, z, dir) => { for (const k of [0, 9, -9]) { const X = x + (dir[1] ? k : 0), Z = z + (dir[0] ? k : 0), r = roadAt(X, Z, 12); if (!r || r.d > r.road.w / 2 + 1.2) { L.lamps.push({ x: X, z: Z, dir, tall: true }); return; } } };
  for (let t = -R; t <= R; t += 40) {
    ringLamp(t, -R - HW - 0.8, [0, 1]);
  }
  for (let t = -R + 20; t <= CITY.MAX; t += 40) {
    ringLamp(-R - HW - 0.8, t, [1, 0]);
    ringLamp(R + HW + 0.8, t, [-1, 0]);
  }
  // Sem mureta: o Anel é aberto para a grama e para as estradas das regiões (aeroporto, serra, deserto, autódromo).
  // Pórtico de sinalização
  addBox({ x: -11, z: -R + 30, y0: 0, w: 0.6, h: 7, d: 0.6, color: 0x777777 });
  addBox({ x: 11, z: -R + 30, y0: 0, w: 0.6, h: 7, d: 0.6, color: 0x777777 });
  L.signs.push({ x: 0, y: 7.5, z: -R + 30, w: 16, h: 2, rotY: Math.PI, key: 'RODOVIA', double: true });
  L.signs.push({ x: -14, y: 4.2, z: -R + 40, w: 9, h: 1.125, rotY: Math.PI, key: 'BEMVINDO', double: true });
  addBox({ x: -14 - 4.64, z: -R + 40, y0: 0, w: 0.28, h: 4.76, d: 0.3, color: 0x777777 });
  addBox({ x: -14 + 4.64, z: -R + 40, y0: 0, w: 0.28, h: 4.76, d: 0.3, color: 0x777777 });

  // ----- Zona rural: fazenda, plantações e matas -----
  const fx = -760, fz = -320;
  addBuilding({ x: fx, z: fz, w: 14, d: 10, h: 3.4, y0: 0, facade: 'house', color: 0xf3ead7, roof: 'gable', roofColor: TERRACOTA });
  addBuilding({ x: fx + 30, z: fz + 6, w: 18, d: 14, h: 6, y0: 0, facade: 'warehouse', color: 0x9e2a2b, roof: 'gable', roofColor: 0x6b6b6b });
  L.cylinders.push({ x: fx + 46, y0: 0, z: fz - 6, r: 3.5, h: 14, color: 0xcfd3d6, seg: 14 });
  L.colliders.push({ type: 'circle', x: fx + 46, z: fz - 6, r: 3.6, h: 14 });
  L.signs.push({ x: -R - 40, y: 3, z: fz - 13, w: 6, h: 0.75, rotY: Math.PI / 2, key: 'FAZENDA', double: true });
  addBox({ x: -R - 40, z: fz - 15.8, y0: 0, w: 0.25, h: 3, d: 0.25, color: 0x6b4a2b });
  addBox({ x: -R - 40, z: fz - 10.2, y0: 0, w: 0.25, h: 3, d: 0.25, color: 0x6b4a2b });
  // Cercas da fazenda
  for (let k = 0; k < 4; k++) {
    const a = [[fx + 10, fz - 30, 90, 0.2], [fx + 10, fz + 40, 90, 0.2], [fx - 35, fz + 5, 0.2, 70], [fx + 55, fz + 5, 0.2, 70]][k];
    addBox({ x: a[0], z: a[1], y0: 0, w: a[2], h: 1.2, d: a[3], color: 0x8b6a45 });
  }
  L.parking.push({ x: fx + 12, z: fz + 14, heading: 0, type: 'tropeiro', color: 0x6a7f4f });

  // Árvores espalhadas no campo e nas colinas
  const tr = mulberry32(seed + 99);
  for (let k = 0; k < 900; k++) {
    const x = range(tr, -CITY.WORLD + 50, CITY.WORLD - 50);
    const z = range(tr, -CITY.WORLD + 50, CITY.COAST_Z - 40);
    const d = Math.max(Math.abs(x), z < 0 ? Math.abs(z) : 0);
    if (d < CITY.RING + 40) continue;
    if (Math.abs(x - fx) < 70 && Math.abs(z - fz) < 60) continue;
    if (!regionFree(x, z, 5)) continue;
    const dense = fbm(x * 0.006, z * 0.006, 3, 3);
    if (dense < 0.45 && tr() < 0.7) continue;
    L.trees.push({ x, z, y: HEIGHTFIELD.sample(x, z), type: tr() < 0.15 ? 'palm' : 'tree', s: range(tr, 1, 1.8) });
    L.colliders.push({ type: 'circle', x, z, r: 0.5, h: 6 });
  }

  // ----- Regiões em volta: serra, autódromo, pista de pouso, deserto e ponte -----
  L.regions = populateRegions(L, { addBuilding, addBox, sample: (x, z) => HEIGHTFIELD.sample(x, z), gasStation });

  // ----- Vagas de estacionamento (veículos estacionados) -----
  const park = (x, z, heading, type, opts = {}) => L.parking.push({ x, z, heading, type, ...opts });
  // Carro do jogador perto do ponto inicial
  // Regra das vagas (mão direita): rumo 0 (sul) -> x = eixo - 5,2; rumo PI (norte) -> x = eixo + 5,2
  park(-50, 5.2, Math.PI / 2, 'gtr', { owned: true, color: 0xf3f5f6, id: 'carro-principal' }); // o carro principal do jogador, bem à frente dele
  park(-60, 5.2, Math.PI / 2, 'gol', { owned: true, color: 0x142a63, id: 'gol-quadrado' }); // presente do jogador, na vaga de trás
  park(-70, 5.2, Math.PI / 2, 'mustang', { owned: true, color: 0xb3161d, id: 'mustang-gt' });
  park(-80, 5.2, Math.PI / 2, 'huracan', { owned: true, color: 0xf2b705, id: 'huracan-v10' });
  park(-50, -5.2, -Math.PI / 2, 'carrera', { owned: true, color: 0xb4babf, id: 'porsche-911' }); // do outro lado da rua: a fila do GT-R acaba no cruzamento
  park(-60, -5.2, -Math.PI / 2, 'f599', { owned: true, color: 0xc00d12, id: 'ferrari-599' }); // à frente do 911
  park(-40, 5.2, Math.PI / 2, 'popi', { owned: true, color: 0xc62828, id: 'carro-jogador' });
  park(-30, 5.2, Math.PI / 2, 'popi', { color: 0x1565c0 });
  park(-70, -5.2, -Math.PI / 2, 'aurora', { color: 0xdedede });
  park(5.2, 30, Math.PI, 'serra', { color: 0x37474f });
  park(-5.2, -40, 0, 'faisca', { color: 0xf9a825 });
  park(70, 5.2, Math.PI / 2, 'popi', { color: 0xf5f5f5 });
  park(roadCenter(4) - 5.2, 120, 0, 'aurora', { color: 0x212121 });
  park(roadCenter(6) + 5.2, roadCenter(6) + 40, Math.PI, 'circular', { color: 0x2e7d32, id: 'onibus-1' });
  park(roadCenter(6) + 30, roadCenter(3) + 5.2, Math.PI / 2, 'faisca', { color: 0xb71c1c });
  park(roadCenter(2) + 30, roadCenter(2) - 5.2, -Math.PI / 2, 'serra', { color: 0xeceff1 });
  park(roadCenter(1) + 5.2, roadCenter(6) + 30, Math.PI, 'popi', { color: 0x81d4fa });
  park(roadCenter(2) - 5.2, roadCenter(8) + 40, 0, 'tropeiro', { color: 0x8d6e63 });
  park(roadCenter(8) + 30, roadCenter(5) - 5.2, -Math.PI / 2, 'aurora', { color: 0x90a4ae });
  park(roadCenter(3) + 40, roadCenter(10) - 5.2, -Math.PI / 2, 'popi', { color: 0xd32f2f });
  park(-CITY.RING + 5, -200, Math.PI, 'faisca', { color: 0x1e88e5 });
  park(roadCenter(7) - 5.2, roadCenter(5) + 30, 0, 'serra', { color: 0x4e342e });
  L.spawn = { x: -52, z: 11, heading: Math.PI }; // de frente para a Av. Brasil Novo

  // ----- Oficinas novas, base da polícia e radares. O número de cada prédio decide o estilo dele: os antigos mantêm o seu
  L.buildings.forEach((b, i) => { if (b) b.idx = i; });
  L.buildings = L.buildings.filter(Boolean);
  addServices(L, { addBuilding, addBox, addTree, signOnFace, gasStation, cellRect, roadCenter, CITY, STREETS_V, STREETS_H, ground: groundHeight });

  return L;
}
