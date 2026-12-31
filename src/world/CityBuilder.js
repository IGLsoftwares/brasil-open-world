/**
 * CityBuilder — converte os dados do CityLayout em malhas 3D otimizadas.
 *
 *  - Prédios (Buildings), árvores (Trees), postes e objetos pequenos são instanciados.
 *  - Só o asfalto e a pista têm textura (groundShader); calçadas, pátios, grama e volumes são cor lisa.
 *  - O resto é mesclado por bloco de 192 m e por material: poucas chamadas de desenho e bom descarte.
 *  - As regiões em volta (RegionMeshes), os postos e oficinas (StationMeshes) e o relevo (Terrain) entram aqui.
 *  - Construção em etapas, para a barra de carregamento andar.
 */
import * as THREE from 'three';
import { MeshBatch } from './MeshBatch.js';
import { CITY, ROAD_RECTS, roadCenter, cellRect, groundHeight } from './CityLayout.js';
import { Buildings } from './Buildings.js';
import { buildTerrain } from './Terrain.js';
import { Trees } from './Trees.js';
import { buildRegions } from './RegionMeshes.js';
import { buildStations } from './StationMeshes.js';
import { buildSpeedCameras } from './SpeedCameraMeshes.js';
import { roadById } from './Regions.js';
import { WorldCull, splitInstances } from './WorldCull.js';
import { CityLights } from './CityLights.js';
import { nextFrame } from '../core/MathUtils.js';
import { texturesReady, textureScale } from '../render/assets.js';
import { roadMaterial, plainGround, lanePaint, waterMaterial, wetFloor } from '../render/groundShader.js';
import { buildSkidMarks } from './SkidMarks.js';
import { flat, patchMaterial, buildLampMap, updateWorldLight, STREET, PLANAR } from '../render/worldLight.js';

const CHUNK = 192;
const chunkKey = (x, z) => `${Math.floor((x + CITY.WORLD) / CHUNK)},${Math.floor((z + CITY.WORLD) / CHUNK)}`;
/** Materiais que projetam sombra quando usados em volumes. */
const CASTERS = new Set(['plain']);
/** Pisos e telhas de cor lisa: a cor vai para os vértices e eles entram na malha 'plain' do bloco (um desenho em vez de cinco). */
const SOLID = ['sidewalk', 'bloquete', 'posto', 'oficina', 'grass', 'telha', 'telhaMetal'];

/** Junta duas geometrias com índice em uma. */
function join(a, b) {
  const g = new THREE.BufferGeometry(), n = a.attributes.position.count; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array([...a.attributes[k].array, ...b.attributes[k].array]), a.attributes[k].itemSize));
  g.setIndex([...a.index.array, ...[...b.index.array].map((i) => i + n)]); a.dispose(); b.dispose(); return g;
}

export class CityBuilder {
  constructor(scene, textures, settings) {
    this.scene = scene;
    this.tex = textures;
    this.settings = settings;
    this.root = new THREE.Group();
    this.root.name = 'Cidade';
    scene.add(this.root);
    this.chunks = new Map();
    this.animated = [];
    this.materials = this._createMaterials();
    this.cull = new WorldCull();
    this.cull.groups.push(this.root);
  }

  _createMaterials() {
    // cores médias dos materiais de verdade (luz linear), no lugar das fotos: o chão continua com o mesmo tom
    const t = this.tex, rgb = (r, g, b, k = 1) => new THREE.Color().setRGB(r * k, g * k, b * k), G = plainGround;
    const m = {
      // pista: os únicos pisos com textura
      street: roadMaterial('asfalto', { scale: 0.22, gain: 1.65, mean: 0.062, grid: true }),
      road: roadMaterial('asfalto', { scale: 0.22, gain: 1.65, mean: 0.062 }),
      pista: roadMaterial('pista', { scale: 0.3, gain: 2.1, mean: 0.013 }),
      markings: lanePaint(),
      // outros pisos
      dirt: G(rgb(0.125, 0.086, 0.049, 1.25), { offset: -1 }),
      concrete: G(rgb(0.252, 0.231, 0.189, 1.05), { offset: -1 }),
      sidewalk: G(rgb(0.244, 0.201, 0.157, 1.27)),
      bloquete: G(rgb(0.93, 0.93, 0.93), { tint: true }),
      posto: G(rgb(0.252, 0.231, 0.189, 1.1)),
      oficina: G(rgb(0.093, 0.095, 0.089, 1.3)),
      grass: G(rgb(0.93, 0.93, 0.93), { tint: true }),
      calcadao: flat({ map: t.calcadao, vertexColors: true }),
      court: flat({ map: t.court, vertexColors: true }),
      water: waterMaterial(0xffffff, t.waterNormal, { vertexColors: true }),
      sea: waterMaterial(0x1b6f8f, t.waterNormal),
      // volumes
      plain: wetFloor(flat({ vertexColors: true })),
      painted: flat({ vertexColors: true }),
      metal: flat({ vertexColors: true, color: 0xb4b4b4 }),
      detail: flat(), // peças instanciadas: a cor vem de cada instância
      telha: flat({ color: rgb(0.299, 0.083, 0.025, 1.2), vertexColors: true }),
      telhaMetal: flat({ color: rgb(0.4, 0.4, 0.4), vertexColors: true }),
      signs: flat({ map: t.signs.map, emissiveMap: t.signs.emissive, emissive: 0xffffff, emissiveIntensity: 0.05 }), // `emissive` tem um canal só: ver abaixo
      lampHead: flat({ color: 0xfff4d6, emissive: 0xffd9a0, emissiveIntensity: 0 }),
      pole: flat({ color: 0x565c62 }),
    };
    m.street.polygonOffset = false; // na cidade não há relevo por baixo: sem o deslocamento, o asfalto não vaza por cima dos pátios vistos de longe
    m.signs.userData.lampM.value = 0.6;
    patchMaterial(m.signs, 'placa', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance *= pow(texture2D(emissiveMap, vEmissiveMapUv).r, 2.2); if (vEmissiveMapUv.y < ${t.signs.litV.toFixed(5)}) totalEmissiveRadiance *= diffuseColor.rgb;`); });
    t.waterNormal.repeat.set(60, 60);
    this.seaReflect = { value: 0.85 };
    return m;
  }

  _chunk(x, z) {
    const key = chunkKey(x, z);
    let c = this.chunks.get(key);
    if (!c) {
      const [ix, iz] = key.split(',').map(Number);
      c = { key, center: new THREE.Vector3(ix * CHUNK - CITY.WORLD + CHUNK / 2, 0, iz * CHUNK - CITY.WORLD + CHUNK / 2), batches: {}, detailBatches: {}, group: new THREE.Group(), detail: new THREE.Group() };
      c.group.add(c.detail);
      this.chunks.set(key, c);
    }
    return c;
  }

  _batch(x, z, mat, detail = false) {
    const c = this._chunk(x, z), store = detail ? c.detailBatches : c.batches;
    return store[mat] || (store[mat] = new MeshBatch());
  }

  /** Constrói todo o mundo; onProgress(0..1, texto). */
  async build(layout, onProgress = () => {}) {
    this.layout = layout;
    onProgress(0.03, 'Carregando texturas…');
    await texturesReady();
    onProgress(0.14, 'Moldando serra, dunas e praias…');
    await nextFrame();
    this.terrain = buildTerrain(this.root);
    this._buildSea();
    onProgress(0.26, 'Asfaltando ruas e avenidas…');
    await nextFrame();
    this._buildRoads();
    this._buildBlocks(layout);
    this.skidFog = { value: new THREE.Vector2(100, 600) };
    // Fica para depois do menu (ver `later`): regiões fora da cidade e marcas de pneu
    this.jobs = [() => { this.regions = buildRegions(this.root, layout.regions, this.materials); }, () => { this.root.add((this.skids = buildSkidMarks(this.skidFog, textureScale() < 1))); }];
    onProgress(0.4, 'Erguendo prédios da Cidade WiseTech…');
    await nextFrame();
    this.buildings = new Buildings(this.root, this.settings);
    this.buildings.build(layout.buildings, this.materials.detail);
    this.cull.occ.set(layout.buildings.map((b) => (b.solid ? { ...b, ...b.solid } : b)).filter((b) => !b.rotY && b.h > 3 && Math.max(b.w, b.d) > 4).map((b) => ({ x0: b.x - b.w / 2, x1: b.x + b.w / 2, z0: b.z - b.d / 2, z1: b.z + b.d / 2, y1: b.y0 + (b.style <= 2 && b.h > 34 ? b.h * 0.5 : b.h) }))); // torre com recuo tapa só até a metade
    for (const b of layout.buildings) if (b.roof === 'gable') this._gable(b);
    onProgress(0.58, 'Abrindo postos e oficinas…');
    await nextFrame();
    this.stations = buildStations(this.root, layout, this.materials);
    buildSpeedCameras(this.root, layout.radars);
    onProgress(0.7, 'Instalando placas e mobiliário urbano…');
    await nextFrame();
    for (const b of layout.boxes) this._batch(b.x, b.z, 'plain', b.h < 2.6 && b.w * b.d < 40).box(b.x, b.y0, b.z, b.w, b.h, b.d, b.color, { rotY: b.rotY, bottom: !!b.bottom });
    for (const c of layout.cylinders) this._cylinder(c);
    for (const p of layout.patches) this._patch(p);
    for (const s of layout.signs) this._sign(s);
    onProgress(0.8, 'Plantando árvores e coqueiros…');
    await nextFrame();
    this.trees = new Trees(this.root, this.settings);
    this.trees.build(layout.trees);
    this._buildLamps(layout.lamps);
    for (const a of layout.animated) if (a.type === 'rodaGigante') this._ferrisWheel(a);
    onProgress(0.92, 'Acendendo as luzes…');
    await nextFrame();
    this._finalizeChunks();
    this._lightMap(layout); this.lights = new CityLights(this.root, layout, this.settings);
    onProgress(1, 'Pronto!');
  }

  /** Monta um pedaço que ficou para depois. Devolve false quando não falta nada. */
  later() { const job = this.jobs.shift(); if (!job) return false; job(); this.root.updateMatrixWorld(true); this.cull.reset(); return this.jobs.length > 0; }
  /** Antes de começar a dirigir, tudo precisa existir. */
  finishNow() { while (this.jobs.length) this.later(); }

  /** Luz de cada poste, dos postos e do túnel gravada em um mapa visto de cima. */
  _lightMap(L) {
    const src = L.lamps.map((l) => { const a = l.tall ? 2.6 : 1.8, n = Math.hypot(...l.dir) || 1; return { x: l.x + (l.dir[0] / n) * a, z: l.z + (l.dir[1] / n) * a, y: l.y ?? groundHeight(l.x, l.z), r: l.tall ? 27 : 21, k: l.k ?? (l.tall ? 0.9 : 0.72) }; });
    for (const f of L.floods || []) src.push({ x: f.tx, z: f.tz, y: 0, r: f.r, k: f.k, flood: true }); for (const l of L.lamps) if (l.white) src.push({ x: l.x + l.dir[0] * 6, z: l.z + l.dir[1] * 6, y: 0, r: 40, k: l.white, flood: true });
    for (const l of L.glows || []) src.push({ y: 0, r: 15, k: 0.5, ...l }); // luz de fachada, sem poste
    for (const s of L.stations) for (let i = -1; i <= 1; i++) src.push({ x: s.x, z: s.z + i * s.d * 0.33, y: s.y, r: 17, k: 0.85, always: true });
    for (const s of L.shops) if (s.kind === 'oficina') for (const i of [-1, 1]) src.push({ x: s.front === 'S' ? s.x + i * 7 : s.x - s.w / 2 - 3.5, z: s.front === 'S' ? s.z + s.d / 2 + 3.5 : s.z + i * 7, y: 0, r: 11, k: 0.55, always: true });
    for (const p of L.pois) if (p.type === 'policia') for (const [dx, dz] of [[-28, -3], [-9, -8.5], [9, -3]]) src.push({ x: p.x + dx, z: p.z + dz, y: 0, r: 15, k: 0.5, always: true });
    const T = roadById('serra'); for (const p of T.pts) if (p.tunnel && Math.round(p.s / 5) % 2 === 0) src.push({ x: p.x, z: p.z, y: p.y, r: 11, k: 0.42, always: true });
    buildLampMap(src, textureScale());
  }

  _buildSea() {
    const g = new THREE.PlaneGeometry(CITY.WORLD * 4, CITY.WORLD * 2);
    g.rotateX(-Math.PI / 2);
    const sea = new THREE.Mesh(g, this.materials.sea);
    sea.position.set(0, CITY.WATER_Y, CITY.COAST_Z + CITY.WORLD);
    sea.receiveShadow = true;
    sea.name = 'Mar';
    this.sea = sea;
    this.root.add(sea);
  }

  // -------------------------------------------------------------------- vias
  _buildRoads() {
    const yA = 0.03, yM = 0.045;
    const ext = CITY.MAX + CITY.HALF_ROAD;
    // Asfalto da grade urbana (os quarteirões ficam por cima)
    const city = new MeshBatch();
    city.flat(-ext, -ext, ext, ext, yA, 0xffffff, 8);
    for (const r of ROAD_RECTS) city.flat(r.x0, r.z0, r.x1, r.z1, yA, 0xffffff, 8);
    const asphalt = city.toMesh(this.materials.street);
    asphalt.name = 'Asfalto';
    this.asphaltMesh = asphalt;
    this.root.add(asphalt);

    const W = 0xf2f2f2, Y = 0xf2c230;
    const line = (x0, z0, x1, z1, color) => this._batch((x0 + x1) / 2, (z0 + z1) / 2, 'markings').flat(x0, z0, x1, z1, yM, color);
    // Segmento de rua com faixas; along = 'x' (via leste-oeste) ou 'z'
    const street = (along, c, a0, a1, half = 8, lanes = [-4, 4], edge = false) => {
      const dash = 3, gap = 4;
      if (along === 'z') {
        line(c - 0.28, a0, c - 0.12, a1, Y);
        line(c + 0.12, a0, c + 0.28, a1, Y);
        for (const lo of lanes) for (let t = a0 + 1; t < a1 - dash; t += dash + gap) line(c + lo - 0.08, t, c + lo + 0.08, t + dash, W);
        if (edge) { line(c - half + 0.5, a0, c - half + 0.7, a1, W); line(c + half - 0.7, a0, c + half - 0.5, a1, W); }
      } else {
        line(a0, c - 0.28, a1, c - 0.12, Y);
        line(a0, c + 0.12, a1, c + 0.28, Y);
        for (const lo of lanes) for (let t = a0 + 1; t < a1 - dash; t += dash + gap) line(t, c + lo - 0.08, t + dash, c + lo + 0.08, W);
        if (edge) { line(a0, c - half + 0.5, a1, c - half + 0.7, W); line(a0, c + half - 0.7, a1, c + half - 0.5, W); }
      }
    };
    // Faixa de pedestres (zebra) atravessando a via
    const zebra = (along, c, at, dir) => {
      const len = 3;
      const s0 = dir > 0 ? at : at - len, s1 = dir > 0 ? at + len : at;
      for (let o = -7; o <= 6.5; o += 1.1) {
        if (along === 'z') line(c + o, s0, c + o + 0.55, s1, W);
        else line(s0, c + o, s1, c + o + 0.55, W);
      }
      // linha de retenção
      const sl = dir > 0 ? s1 + 0.6 : s0 - 1.0;
      if (along === 'z') line(dir > 0 ? c + 0.4 : c - 7.6, sl, dir > 0 ? c + 7.6 : c - 0.4, sl + 0.4, W); // na mão de quem chega ao cruzamento
      else line(sl, dir > 0 ? c - 7.6 : c + 0.4, sl + 0.4, dir > 0 ? c - 0.4 : c + 7.6, W);
    };

    for (let k = 0; k <= CITY.N; k++) {
      const c = roadCenter(k);
      for (let m = 0; m < CITY.N; m++) {
        const a0 = roadCenter(m) + 8, a1 = roadCenter(m + 1) - 8;
        street('z', c, a0 + 4, a1 - 4);
        street('x', c, a0 + 4, a1 - 4);
        zebra('z', c, a0 + 0.3, 1);
        zebra('z', c, a1 - 0.3, -1);
        zebra('x', c, a0 + 0.3, 1);
        zebra('x', c, a1 - 0.3, -1);
      }
    }
    for (const r of ROAD_RECTS) {
      const hw = r.type === 'highway' ? 10 : 8;
      const lanes = r.type === 'highway' ? [-5, 5] : [-4, 4];
      if (r.dir === 'v') street('z', (r.x0 + r.x1) / 2, r.z0 + 2, r.z1 - 2, hw, lanes, r.type === 'highway');
      else street('x', (r.z0 + r.z1) / 2, r.x0 + 2, r.x1 - 2, hw, lanes, r.type === 'highway');
    }
  }

  // ------------------------------------------------------------- quarteirões
  _buildBlocks() {
    for (let i = 0; i < CITY.N; i++) for (let j = 0; j < CITY.N; j++) {
      const r = cellRect(i, j), b = this._batch(r.cx, r.cz, 'sidewalk'), k = this._batch(r.cx, r.cz, 'plain');
      b.box(r.cx, 0, r.cz, 79.6, CITY.CURB, 79.6, 0xffffff);
      // meio-fio de concreto em volta
      for (const s of [-1, 1]) { k.box(r.cx + s * 39.9, 0, r.cz, 0.22, CITY.CURB + 0.004, 80, 0xb9b6ad, { bottom: false }); k.box(r.cx, 0, r.cz + s * 39.9, 79.6, CITY.CURB + 0.004, 0.22, 0xb9b6ad, { bottom: false }); }
    }
  }

  /** Telhado de duas águas com telha de verdade. */
  _gable(b) {
    const metal = b.facade === 'warehouse', roof = this._batch(b.x, b.z, metal ? 'telhaMetal' : 'telha'), wall = this._batch(b.x, b.z, 'plain'), ax = b.gableAxis || (b.w >= b.d ? 'x' : 'z'), span = ax === 'x' ? b.d : b.w, h = Math.min(4, span * 0.28), y = b.y0 + b.h, W = b.w / 2 + 0.45, D = b.d / 2 + 0.45, x = b.x, z = b.z, c = metal ? 0xffffff : 0xf3e9e2, q = (a, bb, cc, d, u, v) => { roof.quad(a, bb, cc, d, c, 1, 1, [[0, 0], [u, 0], [u, v], [0, v]]); const o = [a, bb, cc, d].reverse().map((p) => [p[0], p[1] - 0.1, p[2]]); wall.quad(...o, 0x6f5a48); };
    const e = 0.45 * (h / (span / 2)); if (ax === 'x') { const L = Math.hypot(D, h + e); q([x - W, y - e, z + D], [x + W, y - e, z + D], [x + W, y + h, z], [x - W, y + h, z], W * 2, L); q([x + W, y - e, z - D], [x - W, y - e, z - D], [x - W, y + h, z], [x + W, y + h, z], W * 2, L); for (const s of [1, -1]) { const p = x + s * b.w / 2, t = [[p, y, z + s * b.d / 2], [p, y, z - s * b.d / 2], [p, y + h, z]]; wall.tri(...t, [0, 0], [1, 0], [0.5, 1], b.color); } }
    else { const L = Math.hypot(W, h + e); q([x + W, y - e, z + D], [x + W, y - e, z - D], [x, y + h, z - D], [x, y + h, z + D], D * 2, L); q([x - W, y - e, z - D], [x - W, y - e, z + D], [x, y + h, z + D], [x, y + h, z - D], D * 2, L); for (const s of [1, -1]) { const p = z + s * b.d / 2, t = [[x - s * b.w / 2, y, p], [x + s * b.w / 2, y, p], [x, y + h, p]]; wall.tri(...t, [0, 0], [1, 0], [0.5, 1], b.color); } }
  }

  _cylinder(c) {
    const batch = this._batch(c.x, c.z, 'plain');
    if (c.top === 'water') {
      batch.cylinder(c.x, c.y0, c.z, c.r, c.h - 0.08, c.seg, 0xd8d2c4, { open: true });
      const w = this._batch(c.x, c.z, 'water');
      w.cylinder(c.x, c.y0, c.z, c.r, c.h - 0.08, c.seg, c.color, { open: false, sides: false, topBatch: w });
      return;
    }
    batch.cylinder(c.x, c.y0, c.z, c.r, c.h, c.seg, c.color, { open: !!c.open, inward: !!c.inward, tileU: 4, tileV: 4 });
  }

  /** Superfícies no chão: pátios grandes viram bloquete; caminhos e píeres continuam lisos. */
  _patch(p) {
    const big = (p.x1 - p.x0) * (p.z1 - p.z0) > 2000, mat = p.mat === 'plain' && big && p.y > 0.1 ? 'bloquete' : this.materials[p.mat] ? p.mat : 'plain';
    const b = this._batch((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, mat);
    if (mat === 'court') { b.quad([p.x0, p.y, p.z1], [p.x1, p.y, p.z1], [p.x1, p.y, p.z0], [p.x0, p.y, p.z0], p.color, 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); return; }
    b.flat(p.x0, p.z0, p.x1, p.z1, p.y, p.color, mat === 'water' ? 3 : 6);
  }

  _sign(s) {
    const uv = this.tex.signs.uvOf(s.key), b = this._batch(s.x, s.z, 'signs', s.w < 4);
    b.plate(s.x, s.y, s.z, s.w, s.h, s.rotY, uv, 0xffffff, !!s.double);
    if (s.pole) this._batch(s.x, s.z, 'plain', true).box(s.x, CITY.CURB, s.z, 0.1, 3.4, 0.1, 0x55606a, { bottom: false });
  }

  /** Recria as árvores (usado ao mudar a qualidade gráfica). */
  rebuildTrees() { this.trees.rebuild(this.layout.trees); this.cull.reset(); }
  applyQuality() { this.cull.reset(); }

  // ------------------------------------------------------------------- postes
  _buildLamps(lamps) {
    // haste e braço em uma malha só (poste de 10 m com braço de 2,6 m); o poste baixo é a mesma malha reduzida
    const H = 10, A = 2.6, arm = (g) => g.translate(0, H - 0.1, A / 2), rod = (n) => new THREE.CylinderGeometry(0.07, 0.1, H, n, 1, true).translate(0, H / 2, 0);
    const poleG = join(rod(6), arm(new THREE.BoxGeometry(0.08, 0.08, A))), poleL = join(rod(3), arm(new THREE.CylinderGeometry(0.05, 0.05, A, 3, 1, true).rotateX(Math.PI / 2))); // sem as tampas, que não aparecem; de longe, haste de três lados
    const headG = new THREE.BoxGeometry(0.35, 0.12, 0.7);
    const n = lamps.length;
    const poles = new THREE.InstancedMesh(poleG, this.materials.pole, n);
    const heads = new THREE.InstancedMesh(headG, this.materials.lampHead, n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    lamps.forEach((l, i) => {
      const h = l.tall ? H : 7, armLen = l.tall ? A : 1.8;
      const y = l.y ?? groundHeight(l.x, l.z);
      const yaw = Math.atan2(l.dir[0], l.dir[1]); // braço aponta para a rua
      q.setFromAxisAngle(up, yaw);
      poles.setMatrixAt(i, m.compose(p.set(l.x, y, l.z), q, s.set(1, h / H, armLen / A)));
      const fx = Math.sin(yaw) * armLen, fz = Math.cos(yaw) * armLen;
      heads.setMatrixAt(i, m.compose(p.set(l.x + fx, y + h - 0.18, l.z + fz), q, s.set(1, 1, 1)));
    });
    for (const im of [poles, heads]) { // em setores; a luminária acesa continua visível de longe
      im.castShadow = im !== heads;
      for (const s of splitInstances(im, 320, im === heads ? { far: 6 } : { far: 2.2, low: poleL, near: 40 })) this.root.add(s);
    }
    // Luz volumétrica: cone aditivo sob cada luminária (visível à noite, mais forte com neblina/chuva)
    const coneG = new THREE.CylinderGeometry(0.25, 3.2, 1, 8, 1, true);
    coneG.translate(0, -0.5, 0);
    this.coneUniforms = { uIntensity: { value: 0 }, uColor: { value: new THREE.Color(0xffd9a0) } };
    const coneM = new THREE.ShaderMaterial({
      uniforms: this.coneUniforms,
      vertexShader: `varying float vH; varying vec3 vN; varying vec3 vV;
        void main(){ vH = -position.y; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position,1.0);
          vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uIntensity; uniform vec3 uColor; varying float vH; varying vec3 vN; varying vec3 vV;
        void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
          float fall = pow(1.0 - clamp(vH, 0.0, 1.0), 1.6);
          gl_FragColor = vec4(uColor * uIntensity * edge * fall, 1.0); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    const cones = new THREE.InstancedMesh(coneG, coneM, n);
    lamps.forEach((l, i) => {
      const h = l.tall ? 10 : 7;
      const y = l.y ?? groundHeight(l.x, l.z);
      const yaw = Math.atan2(l.dir[0], l.dir[1]);
      const armLen = l.tall ? 2.6 : 1.8;
      m.compose(p.set(l.x + Math.sin(yaw) * armLen, y + h - 0.25, l.z + Math.cos(yaw) * armLen), q.identity(), s.set(1, h - 0.3, 1));
      cones.setMatrixAt(i, m);
    });
    cones.instanceMatrix.needsUpdate = true;
    cones.computeBoundingSphere();
    cones.renderOrder = 5;
    cones.visible = false;
    this.lampCones = cones;
    this.root.add(cones);

    // Colisores dos postes
    for (const l of lamps) this.layout.colliders.push({ type: 'circle', x: l.x, z: l.z, r: 0.16, h: 7 });
  }

  // ---------------------------------------------------------- roda-gigante
  _ferrisWheel(a) {
    const g = new THREE.Group();
    const wheel = new THREE.Group();
    const b = new MeshBatch();
    const spokes = 16;
    for (let k = 0; k < spokes; k++) {
      const ang = (k / spokes) * Math.PI * 2;
      const x = Math.cos(ang) * a.r, y = Math.sin(ang) * a.r;
      const ang2 = ((k + 1) / spokes) * Math.PI * 2;
      const x2 = Math.cos(ang2) * a.r, y2 = Math.sin(ang2) * a.r;
      // aro
      for (const zo of [-1.6, 1.6]) {
        b.quad([x, y, zo - 0.15], [x2, y2, zo - 0.15], [x2, y2, zo + 0.15], [x, y, zo + 0.15], 0xf4f4f4);
        b.quad([x, y, zo + 0.15], [x2, y2, zo + 0.15], [x2, y2, zo - 0.15], [x, y, zo - 0.15], 0xf4f4f4);
      }
      // raio
      const w = 0.12;
      b.quad([-w * Math.sin(ang), w * Math.cos(ang), 0], [x - w * Math.sin(ang), y + w * Math.cos(ang), 0], [x + w * Math.sin(ang), y - w * Math.cos(ang), 0], [w * Math.sin(ang), -w * Math.cos(ang), 0], 0xdddddd);
      b.quad([w * Math.sin(ang), -w * Math.cos(ang), 0], [x + w * Math.sin(ang), y - w * Math.cos(ang), 0], [x - w * Math.sin(ang), y + w * Math.cos(ang), 0], [-w * Math.sin(ang), w * Math.cos(ang), 0], 0xdddddd);
    }
    const mat = this.materials.plain;
    wheel.add(new THREE.Mesh(b.toGeometry(), mat));
    const cabins = [];
    const cabinG = new THREE.BoxGeometry(2, 2.2, 2.4);
    const colors = [0xe63946, 0xf4a261, 0x2a9d8f, 0x457b9d, 0xe9c46a, 0x9b5de5];
    for (let k = 0; k < spokes / 2; k++) {
      const ang = (k / (spokes / 2)) * Math.PI * 2;
      const m = new THREE.Mesh(cabinG, flat({ color: colors[k % colors.length], emissive: colors[k % colors.length], emissiveIntensity: 0 }));
      m.position.set(Math.cos(ang) * a.r, Math.sin(ang) * a.r - 1.2, 0);
      m.castShadow = true;
      wheel.add(m);
      cabins.push(m);
    }
    wheel.position.y = a.r + 2.5;
    g.add(wheel);
    g.position.set(a.x, a.y, a.z);
    g.rotation.y = Math.PI / 2;
    wheel.userData.moves = true; // gira: o WorldCull refaz a posição dela a cada quadro
    this.root.add(g);
    this.animated.push({
      update: (dt, night) => {
        wheel.rotation.z += dt * 0.05;
        for (const c of cabins) {
          c.rotation.z = -wheel.rotation.z; // cabines sempre na vertical
          c.material.emissiveIntensity = night * 0.8;
        }
      },
    });
  }

  // ------------------------------------------------------------ finalização
  _finalizeChunks() {
    const M = this.materials;
    for (const c of this.chunks.values()) {
      for (const k of SOLID) {
        const b = c.batches[k], q = M[k].color; if (!b || b.empty) continue; const p = c.batches.plain || (c.batches.plain = new MeshBatch());
        for (let i = 0; i < b.pos.length; i++) { p.pos.push(b.pos[i]); p.nor.push(b.nor[i]); p.col.push((M[k].vertexColors ? b.col[i] : 1) * (i % 3 === 0 ? q.r : i % 3 === 1 ? q.g : q.b)); } for (const v of b.uv) p.uv.push(v); delete c.batches[k];
      }
      for (const [mat, batch] of Object.entries(c.batches)) {
        if (batch.empty) continue;
        const mesh = batch.toMesh(M[mat], { castShadow: CASTERS.has(mat), receiveShadow: true });
        mesh.name = `${c.key}:${mat}`;
        c.group.add(mesh);
      }
      for (const [mat, batch] of Object.entries(c.detailBatches)) if (!batch.empty) c.detail.add(batch.toMesh(M[mat], { castShadow: mat === 'plain', receiveShadow: true }));
      this.root.add(c.group);
    }
  }

  /** Atualização por quadro: LOD de detalhes, iluminação noturna, rua molhada e animações. */
  update(dt, camera, env) {
    const detailDist = this.settings.detailDistance, cx = camera.position.x, cz = camera.position.z, look = this.settings.data.streets;
    for (const c of this.chunks.values()) { const dx = c.center.x - cx, dz = c.center.z - cz; c.detail.visible = dx * dx + dz * dz < (detailDist + CHUNK * 0.7) ** 2; }
    const n = env.night, M = this.materials, on = updateWorldLight(env, dt, this.settings.light(1, 0.72));
    this.skidFog.value.set(Math.min(60, env.fog.far * 0.15), env.fog.far);
    STREET.value.set(Math.max(env.wetness, look === 'molhado' ? 0.7 : 0), look === 'espelhado' && PLANAR.reflEnabled.value ? 0.06 + 0.3 * n : 0); // o espelho é discreto: o asfalto continua sendo asfalto
    const S = this.settings;
    M.signs.emissiveIntensity = 0.05 + S.light(n * 1.5, 0.45);
    M.lampHead.emissiveIntensity = S.light(on * 7, 0.28);
    if (this.lampCones) {
      const vol = on * (0.02 + env.w.fog * 0.1 + env.w.rain * 0.035) * (this.settings.effect('volumetric') && !this.settings.preset.volSteps ? 1 : 0); // com o ar volumétrico, o cone é calculado de verdade
      this.coneUniforms.uIntensity.value = vol;
      this.lampCones.visible = vol > 0.003;
    }
    this.buildings.update(n, env.time);
    this.stations.update(S.light(on, 0.4)); this.lights.update(on, env.fog.far, STREET.value.x);
    this.tex.waterNormal.offset.x += dt * 0.004;
    this.tex.waterNormal.offset.y += dt * 0.0025;
    for (const a of this.animated) a.update(dt, n);
  }
}
