/**
 * PropScatter — instanciamento procedural.
 *
 * Milhares de objetos são distribuídos por regras + campos de ruído determinísticos
 * (mesma semente = mesma cidade) e desenhados com InstancedMesh, agrupados em
 * setores de 384 m para que o frustum culling descarte setores fora da tela:
 *  - mobiliário urbano: lixeiras, hidrantes, frades (balizadores), floreiras e pontos de ônibus;
 *  - natureza: tufos de capim (balançam com o vento no shader), flores e pedras.
 * A densidade acompanha o preset de qualidade (menos a do que bate no carro: lixeiras e hidrantes).
 */
import * as THREE from 'three';
import { CITY, cellRect, districtOfCell, inBlock, HEIGHTFIELD, groundHeight, ROAD_RECTS } from './CityLayout.js';
import { mulberry32, fbm } from '../core/MathUtils.js';
import { MeshBatch } from './MeshBatch.js';
import { regionFree, desertK, onLatePad } from './Regions.js';
import { OPEN_BLOCKS } from './CityServices.js';
import { flat, patchMaterial } from '../render/worldLight.js';

const SECTOR = 384;

/** Geometria de um tufo de capim: 5 lâminas finas em leque, com gradiente de cor da base à ponta. */
function grassGeometry() {
  const b = new MeshBatch();
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI + 0.3;
    const dx = Math.cos(a) * 0.09, dz = Math.sin(a) * 0.09;
    const lean = 0.12 + (k % 2) * 0.08;
    const tip = [Math.cos(a + 1.57) * lean, 0.55 + (k % 3) * 0.12, Math.sin(a + 1.57) * lean];
    b.tri([-dx, 0, -dz], [dx, 0, dz], tip, [0, 0], [1, 0], [0.5, 1], 0x3d6b22);
    b.tri([dx, 0, dz], [-dx, 0, -dz], tip, [0, 0], [1, 0], [0.5, 1], 0x3d6b22);
  }
  const g = b.toGeometry();
  // cor mais clara nas pontas
  const pos = g.attributes.position, col = g.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, pos.getY(i) / 0.6);
    col.setXYZ(i, 0.24 + t * 0.35, 0.42 + t * 0.35, 0.13 + t * 0.12);
  }
  return g;
}

function propGeometries() {
  // lixeira: corpo afunilado, aro escuro, boca e pé (a cor da instância tinge o corpo claro)
  const lb = new MeshBatch();
  lb.cylinder(0, 0, 0, 0.2, 0.1, 6, 0x2a2d2f, {});
  lb.cylinder(0, 0.1, 0, 0.25, 0.66, 8, 0xffffff, {});
  lb.cylinder(0, 0.76, 0, 0.275, 0.07, 8, 0x3a3d40, {});
  lb.cylinder(0, 0.83, 0, 0.17, 0.012, 6, 0x0c0d0e, {});
  const bin = lb.toGeometry();
  const hydrant = new THREE.CylinderGeometry(0.13, 0.16, 0.7, 8);
  hydrant.translate(0, 0.35, 0);
  const bollard = new THREE.CylinderGeometry(0.1, 0.12, 0.75, 8);
  bollard.setIndex(Array.from(bollard.index.array.slice(0, bollard.groups[2].start))); bollard.clearGroups(); // sem a tampa de baixo, encostada no chão
  bollard.translate(0, 0.375, 0);
  const bollardLow = new THREE.CylinderGeometry(0.1, 0.12, 0.75, 3, 1, true).translate(0, 0.375, 0); // de longe
  const planter = new THREE.BoxGeometry(1.2, 0.5, 1.2);
  planter.translate(0, 0.25, 0);
  const bush = new THREE.IcosahedronGeometry(0.55, 0);
  bush.translate(0, 0.85, 0);
  const rock = new THREE.DodecahedronGeometry(0.6, 0);
  rock.scale(1, 0.6, 0.85);
  const flower = new THREE.IcosahedronGeometry(0.12, 0);
  flower.translate(0, 0.32, 0);
  // Ponto de ônibus: cobertura + painel traseiro + banco
  const sb = new MeshBatch();
  sb.box(0, 0, 0, 3.2, 0.08, 1.4, 0x9aa5ad, { bottom: true });
  sb.box(-1.5, 0, -0.55, 0.08, 2.5, 0.08, 0x59636b);
  sb.box(1.5, 0, -0.55, 0.08, 2.5, 0.08, 0x59636b);
  sb.box(0, 2.5, 0, 3.4, 0.1, 1.5, 0x2a9d8f, { bottom: true });
  sb.box(0, 0.3, -0.62, 3.0, 2.0, 0.05, 0x9fc7d6);
  sb.box(0, 0.45, -0.35, 2.4, 0.06, 0.4, 0x6b4a2f);
  const shelter = sb.toGeometry();
  // remove deslocamento do box: o primeiro box é o piso
  return { bin, hydrant, bollard, bollardLow, planter, bush, rock, flower, shelter };
}

export class PropScatter {
  constructor(scene, settings, layout) {
    this.scene = scene;
    this.settings = settings;
    this.layout = layout;
    this.group = new THREE.Group();
    this.group.name = 'Props procedurais';
    scene.add(this.group);
    this.windUniform = { value: 0 };
    this.count = 0;
  }

  /** Capim: a ponta balança, a base fica presa no chão. */
  _windMaterial(m) {
    return patchMaterial(m, 'capim', (s) => {
      s.uniforms.uWind = this.windUniform; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec2 ip = instanceMatrix[3].xz;
            float sway = sin(uWind * 1.7 + ip.x * 0.21 + ip.y * 0.17) * 0.6 + sin(uWind * 3.1 + ip.x * 0.7) * 0.25;
            transformed.x += sway * 0.12 * position.y * position.y;
            transformed.z += sway * 0.06 * position.y * position.y;
          #endif`);
    });
  }

  build() {
    const density = this.settings.preset.props ?? 1;
    const rng = mulberry32(4242);
    const G = propGeometries();
    const mats = {
      bin: flat({ vertexColors: true }), paint: flat(), metal: flat({ color: 0xb8b8b8 }), concrete: flat({ color: 0xb7b2a8 }),
      bush: flat({ color: 0x3f7a2e, flatShading: true }), rock: flat({ color: 0x8a8378, flatShading: true }), flower: flat(), shelter: flat({ vertexColors: true }),
      grass: this._windMaterial(flat({ vertexColors: true, side: THREE.DoubleSide })),
    };
    // listas de instâncias por tipo: { x, y, z, rot, s, color }
    const L = { bin: [], hydrant: [], bollard: [], planter: [], bush: [], rock: [], flower: [], shelter: [], grass: [] };
    const colliders = this.layout.colliders;
    const firstBuild = !this.built;
    this.built = true;
    // Prédios e áreas ocupadas por quarteirão (consulta rápida para não pôr capim dentro de casas e piscinas)
    const blocked = new Map();
    const cellKey = (x, z) => `${Math.floor((x - CITY.MIN) / CITY.PITCH)},${Math.floor((z - CITY.MIN) / CITY.PITCH)}`;
    const addBlock = (k, rect) => (blocked.get(k) || blocked.set(k, []).get(k)).push(rect);
    for (const b of this.layout.buildings) addBlock(cellKey(b.x, b.z), [b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2]);
    for (const pt of this.layout.patches) if (pt.mat === 'water' || pt.mat === 'court' || pt.mat === 'calcadao') addBlock(cellKey((pt.x0 + pt.x1) / 2, (pt.z0 + pt.z1) / 2), [pt.x0, pt.x1, pt.z0, pt.z1]);
    const free = (x, z, r = 0.6) => {
      for (const [x0, x1, z0, z1] of blocked.get(cellKey(x, z)) || []) if (x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r) return false;
      return true;
    };

    // --- Mobiliário urbano nas calçadas
    for (let i = 0; i < CITY.N; i++) {
      for (let j = 0; j < CITY.N; j++) {
        const r = cellRect(i, j);
        const dist = districtOfCell(i, j);
        const y = CITY.CURB;
        // lixeiras e hidrantes ao longo das calçadas (mesma quantidade em toda qualidade: eles batem no carro)
        for (let k = 0; k < 4; k++) {
          const t = 8 + (k + 0.5) * 18;
          const edge = [[r.x0 + t, r.z0 + 1.6, 0], [r.x0 + t, r.z1 - 1.6, Math.PI], [r.x0 + 1.6, r.z0 + t, Math.PI / 2], [r.x1 - 1.6, r.z0 + t, -Math.PI / 2]][k];
          const ax = k < 2 ? 1 : 0, az = 1 - ax; // afasta ao longo da calçada, nunca para o asfalto
          if (rng() < 0.24) L.bin.push({ x: edge[0] + 3 * ax, y, z: edge[1] + 3 * az, rot: edge[2], color: dist === 'ALTO' ? 0x2f4d3a : rng() < 0.5 ? 0xc65a22 : 0x4d555b });
          if (rng() < 0.1) L.hydrant.push({ x: edge[0] - 5 * ax, y, z: edge[1] - 5 * az, rot: 0, color: 0xc1121f });
        }
        // frades (balizadores) nas quatro esquinas
        for (const [cx, cz, sx, sz] of [[r.x0, r.z0, 1, 1], [r.x1, r.z0, -1, 1], [r.x0, r.z1, 1, -1], [r.x1, r.z1, -1, -1]]) {
          for (let k = 0; k < 3; k++) L.bollard.push({ x: cx + sx * (3.5 + k * 1.2), y, z: cz + sz * 0.6, rot: 0, color: 0x6c757d });
        }
        // floreiras com arbustos no centro e no polo empresarial
        if ((dist === 'CENTRO' || dist === 'EMPRESARIAL') && density > 0.4) {
          for (let k = 0; k < 4; k++) {
            const x = r.x0 + 20 + k * 14, z = r.z1 - 2.4;
            const bush = { x, y, z, rot: rng() * 6, s: 0.8 + rng() * 0.4 };
            if (OPEN_BLOCKS.has(`${i},${j}`)) continue; // entrada de carros
            L.planter.push({ x, y, z, rot: 0 });
            L.bush.push(bush);
          }
        }
        // pontos de ônibus nas avenidas principais (Av. WiseTech e Av. Brasil Novo)
        if (i === 4 || i === 5) {
          if (j % 3 === 1) L.shelter.push({ x: i === 4 ? r.x1 - 1.9 : r.x0 + 1.9, y, z: r.cz, rot: i === 4 ? -Math.PI / 2 : Math.PI / 2 });
        }
        if (j === 4 || j === 5) {
          if (i % 3 === 2) L.shelter.push({ x: r.cx + 8, y, z: j === 4 ? r.z1 - 1.9 : r.z0 + 1.9, rot: j === 4 ? 0 : Math.PI });
        }
        // grama, flores e pedras nos lotes verdes
        if (dist === 'ALTO' || dist === 'LAZER') {
          const n = Math.floor(160 * density);
          for (let k = 0; k < n; k++) {
            const x = r.x0 + 5 + rng() * 70, z = r.z0 + 5 + rng() * 70;
            if (!free(x, z, 0.3)) continue;
            if (fbm(x * 0.05, z * 0.05, 2, 11) < 0.42) continue;
            L.grass.push({ x, y: y + 0.01, z, rot: rng() * 6.28, s: 0.7 + rng() * 0.6 });
            if (rng() < 0.12) L.flower.push({ x: x + 0.3, y: y + 0.01, z, rot: 0, s: 1, color: [0xff006e, 0xffbe0b, 0xfb5607, 0xffffff, 0x8338ec][Math.floor(rng() * 5)] });
          }
        }
      }
    }
    // Pontos de ônibus, lixeiras e hidrantes colidem (registrados só na primeira construção)
    if (firstBuild) for (const s of L.shelter) colliders.push({ type: 'circle', x: s.x, z: s.z, r: 0.5, h: 2.6 });
    if (firstBuild) for (const b of L.bin) colliders.push({ type: 'circle', x: b.x, z: b.z, r: 0.3, h: 0.9 });
    if (firstBuild) for (const h of L.hydrant) colliders.push({ type: 'circle', x: h.x, z: h.z, r: 0.18, h: 0.7 });

    // --- Zona rural: capim, flores do campo e pedras guiados por ruído
    const ruralN = Math.floor(26000 * density);
    for (let k = 0; k < ruralN; k++) {
      const x = (rng() - 0.5) * 2 * (CITY.WORLD - 80), z = -CITY.WORLD + 80 + rng() * (CITY.WORLD + CITY.COAST_Z - 120);
      const d = Math.max(Math.abs(x), z < 0 ? Math.abs(z) : 0);
      if (d < CITY.RING + 24) continue;
      const n = fbm(x * 0.02, z * 0.02, 2, 31);
      if (n < 0.48 || !regionFree(x, z, 1.5) || desertK(x, z) > 0.45) continue;
      const h = HEIGHTFIELD.sample(x, z);
      L.grass.push({ x, y: h, z, rot: rng() * 6.28, s: 0.8 + rng() * 0.9 });
      if (rng() < 0.03) L.rock.push({ x, y: h, z, rot: rng() * 6.28, s: 0.5 + rng() * 1.8 });
      else if (rng() < 0.05) L.flower.push({ x, y: h, z, rot: 0, s: 1, color: rng() < 0.5 ? 0xffd166 : 0xf4f1de });
    }
    for (const k of ['grass', 'rock', 'flower']) L[k] = L[k].filter((o) => !onLatePad(o.x, o.z));
    // capim nas margens das rodovias
    for (const r of ROAD_RECTS) {
      if (r.type !== 'highway') continue;
      const len = r.dir === 'h' ? r.x1 - r.x0 : r.z1 - r.z0;
      for (let k = 0; k < len * 0.6 * density; k++) {
        const t = rng() * len;
        const off = 12 + rng() * 14;
        const side = rng() < 0.5 ? -1 : 1;
        const x = r.dir === 'h' ? r.x0 + t : (r.x0 + r.x1) / 2 + side * off;
        const z = r.dir === 'h' ? (r.z0 + r.z1) / 2 + side * off : r.z0 + t;
        if (Math.abs(x) < CITY.MAX + 10 && Math.abs(z) < CITY.MAX + 10) continue;
        if (inBlock(x, z) || !regionFree(x, z, 1.5)) continue;
        L.grass.push({ x, y: groundHeight(x, z), z, rot: rng() * 6.28, s: 0.8 + rng() * 0.6 });
      }
    }

    const grassG = grassGeometry();
    const table = [
      ['bin', G.bin, mats.bin, true], ['hydrant', G.hydrant, mats.paint, true], ['bollard', G.bollard, mats.metal, true, G.bollardLow],
      ['planter', G.planter, mats.concrete, true], ['bush', G.bush, mats.bush, true],
      ['rock', G.rock, mats.rock, true], ['flower', G.flower, mats.flower, false],
      ['shelter', G.shelter, mats.shelter, true], ['grass', grassG, mats.grass, false],
    ];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    this.count = 0;
    for (const [key, geo, mat, cast, low] of table) {
      // agrupa por setor para culling
      const sectors = new Map();
      for (const it of L[key]) {
        const sk = `${Math.floor(it.x / SECTOR)},${Math.floor(it.z / SECTOR)}`;
        if (!sectors.has(sk)) sectors.set(sk, []);
        sectors.get(sk).push(it);
      }
      for (const list of sectors.values()) {
        const im = new THREE.InstancedMesh(geo, mat, list.length);
        list.forEach((it, i) => {
          q.setFromAxisAngle(up, it.rot || 0);
          const s = it.s || 1;
          m4.compose(p.set(it.x, it.y, it.z), q, sc.set(s, s, s));
          im.setMatrixAt(i, m4);
          if (it.color !== undefined) im.setColorAt(i, col.set(it.color));
        });
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.castShadow = cast;
        im.receiveShadow = key !== 'grass';
        im.computeBoundingSphere();
        im.userData.kind = key;
        this.group.add(im);
        if (low) { const b = new THREE.InstancedMesh(low, mat, list.length); b.instanceMatrix = im.instanceMatrix; b.instanceColor = im.instanceColor; b.receiveShadow = true; b.computeBoundingSphere(); b.userData.kind = key; im.userData.cull = { lod: 'perto', near: 30 }; b.userData.cull = { lod: 'longe', near: 30 }; this.group.add(b); }
        this.count += list.length;
      }
    }
    return this.count;
  }

  /** Recria tudo (mudança de qualidade). */
  rebuild() {
    for (const m of [...this.group.children]) {
      this.group.remove(m);
      m.dispose?.();
    }
    this.build();
  }

  update(dt, camera, env) {
    this.windUniform.value += dt * (1 + env.w.rain * 1.5 + env.w.cloud * 0.5);
    // capim só perto da câmera (LOD por distância de setor)
    const lim = (this.settings.detailDistance + SECTOR) ** 2;
    for (const m of this.group.children) {
      if (m.userData.kind !== 'grass' && m.userData.kind !== 'flower') continue;
      const c = m.boundingSphere.center;
      const dx = c.x - camera.position.x, dz = c.z - camera.position.z;
      m.visible = dx * dx + dz * dz < lim;
    }
  }
}
