/**
 * TrafficSignals — semáforos em todos os cruzamentos da grade urbana.
 *
 * Ciclo por cruzamento (com defasagem para formar "ondas verdes"):
 *   N-S verde 14 s → amarelo 3 s → vermelho geral 1,5 s → L-O verde 14 s → amarelo 3 s → vermelho geral 1,5 s
 * Visual: postes nas esquinas com grupo focal para os carros e para pedestres;
 * as lâmpadas são instâncias de MeshBasicMaterial com cor HDR (o bloom as faz brilhar).
 */
import * as THREE from 'three';
import { CITY, roadCenter, groundHeight } from '../world/CityLayout.js';
import { bySector } from '../world/WorldCull.js';
import { MeshBatch } from '../world/MeshBatch.js';
import { flat } from '../render/worldLight.js';

const GREEN = 14, YELLOW = 3, ALLRED = 1.5;
const SECTOR = 280;
const CYCLE = 2 * (GREEN + YELLOW + ALLRED);

export class TrafficSignals {
  constructor(scene, layout) {
    this.scene = scene;
    this.time = 0;
    this.n = CITY.N + 1; this._col = new THREE.Color();
    this._build(layout);
  }

  /** Estado do sinal para o tráfego que se move ao longo de `axis` ('z' = norte-sul, 'x' = leste-oeste). */
  state(k, m, axis) {
    if (k < 0 || m < 0 || k > CITY.N || m > CITY.N) return 'green';
    const t = (this.time + (k * 3.1 + m * 4.7)) % CYCLE;
    const A = GREEN, B = GREEN + YELLOW, C = B + ALLRED, D = C + GREEN, E = D + YELLOW;
    if (axis === 'z') return t < A ? 'green' : t < B ? 'yellow' : 'red';
    return t < C ? 'red' : t < D ? 'green' : t < E ? 'yellow' : 'red';
  }

  /** Pedestre pode atravessar a via de eixo `roadAxis` no cruzamento (k, m)? */
  canCross(k, m, roadAxis) {
    // Só começa a atravessar se ainda restarem pelo menos 3 s de vermelho para os carros daquela via
    const t = (this.time + (k * 3.1 + m * 4.7)) % CYCLE;
    const B = GREEN + YELLOW, C = B + ALLRED;
    if (roadAxis === 'z') return t >= C && t < CYCLE - 3;
    return t < C - 3;
  }

  _build() {
    const heads = []; // { x, y, z, rotY, k, m, axis }
    const peds = []; // { x, y, z, rotY, k, m, roadAxis }
    const poles = [];
    const o = 8.9;
    for (let k = 0; k <= CITY.N; k++) {
      for (let m = 0; m <= CITY.N; m++) {
        const cx = roadCenter(k), cz = roadCenter(m);
        // Para cada sentido de aproximação: esquina à direita do motorista, grupo focal virado para ele
        const app = [
          { x: cx - o, z: cz - o, rotY: Math.PI, axis: 'z', ok: m > 0 }, // vindo do norte (rumo sul)
          { x: cx + o, z: cz + o, rotY: 0, axis: 'z', ok: m < CITY.N }, // vindo do sul (rumo norte)
          { x: cx - o, z: cz + o, rotY: -Math.PI / 2, axis: 'x', ok: k > 0 }, // vindo do oeste (rumo leste)
          { x: cx + o, z: cz - o, rotY: Math.PI / 2, axis: 'x', ok: k < CITY.N }, // vindo do leste (rumo oeste)
        ];
        for (const a of app) {
          if (!a.ok) continue;
          const y = groundHeight(a.x, a.z);
          poles.push({ x: a.x, y, z: a.z });
          heads.push({ x: a.x, y: y + 3.6, z: a.z, rotY: a.rotY, k, m, axis: a.axis });
          // Sinal de pedestre no mesmo poste, voltado para a faixa que atravessa a outra via
          peds.push({ x: a.x, y: y + 2.3, z: a.z, rotY: a.rotY + Math.PI / 2, k, m, roadAxis: a.axis === 'z' ? 'x' : 'z' });
        }
      }
    }
    const dummy = new THREE.Object3D();
    // poste, caixa dos carros e caixa dos pedestres numa peça só, com a cor nos vértices: um desenho por setor
    const b = new MeshBatch(), DARK = 0x15181b, ring = (y, r, i) => [Math.cos((i * Math.PI) / 3) * r, y, -Math.sin((i * Math.PI) / 3) * r];
    for (let i = 0; i < 6; i++) b.quad(ring(0, 0.09, i), ring(0, 0.09, i + 1), ring(3.9, 0.07, i + 1), ring(3.9, 0.07, i), 0x2d3236);
    b.box(0, 3.1, 0.14, 0.34, 1.0, 0.24, DARK); b.box(0.14, 1.99, 0, 0.272, 0.62, 0.192, DARK, { rotY: Math.PI / 2 });
    const poleG = b.toGeometry(), bulbG = new THREE.CircleGeometry(0.1, 8), poleM = flat({ vertexColors: true }), bulbM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true });
    const place = (x, y, z, rotY, dy, fwd) => {
      dummy.position.set(x + Math.sin(rotY) * fwd, y + dy, z + Math.cos(rotY) * fwd);
      dummy.rotation.set(0, rotY, 0);
      dummy.updateMatrix();
      return dummy.matrix;
    };
    // Um grupo por setor: só os cruzamentos próximos são desenhados. Os três desenhos do setor seguem a mesma ordem dos postes.
    this.group = new THREE.Group(); this.group.name = 'Semáforos'; this.scene.add(this.group); this.sectors = [];
    poles.forEach((p, i) => { p.i = i; });
    for (const list of bySector(poles, SECTOR)) {
      const n = list.length, pole = new THREE.InstancedMesh(poleG, poleM, n), bulbs = new THREE.InstancedMesh(bulbG, bulbM, n * 5), lights = []; let bi = 0;
      list.forEach((p, i) => {
        const h = heads[p.i], w = peds[p.i]; pole.setMatrixAt(i, place(p.x, p.y, p.z, h.rotY, 0, 0));
        for (let l = 0; l < 3; l++) bulbs.setMatrixAt(bi++, place(h.x, h.y, h.z, h.rotY, 0.3 - l * 0.3, 0.265));
        for (let l = 0; l < 2; l++) bulbs.setMatrixAt(bi++, place(w.x, w.y, w.z, w.rotY, 0.14 - l * 0.28, 0.265));
        lights.push({ h, w, key: '' });
      });
      for (let i = 0; i < n * 5; i++) bulbs.setColorAt(i, this._col.set(0));
      for (const [im, far] of [[pole, 1.4], [bulbs, 6]]) { im.computeBoundingSphere(); im.castShadow = im !== bulbs; im.matrixAutoUpdate = false; im.userData.cull = { far }; this.group.add(im); }
      this.sectors.push({ bulbs, lights });
    }
    this.colliders = poles.map((p) => ({ type: 'circle', x: p.x, z: p.z, r: 0.12, h: 3.9 }));
    this.update(0);
  }

  /** As lâmpadas só são regravadas quando o sinal muda, e só nos setores à vista. */
  update(dt) {
    this.time += dt; const c = this._col, OFF = 0.06;
    for (const S of this.sectors) {
      if (!S.bulbs.layers.mask) continue; let dirty = false;
      S.lights.forEach((o, i) => {
        const st = this.state(o.h.k, o.h.m, o.h.axis), walk = this.canCross(o.w.k, o.w.m, o.w.roadAxis), key = st + walk; if (key === o.key) return; o.key = key; dirty = true; const b = i * 5, B = S.bulbs;
        B.setColorAt(b, c.setRGB(st === 'red' ? 4 : OFF * 2, st === 'red' ? 0.15 : OFF, OFF));
        B.setColorAt(b + 1, c.setRGB(st === 'yellow' ? 4 : OFF * 2, st === 'yellow' ? 2.4 : OFF * 1.5, OFF));
        B.setColorAt(b + 2, c.setRGB(OFF, st === 'green' ? 3.6 : OFF * 2, st === 'green' ? 1.6 : OFF));
        B.setColorAt(b + 3, c.setRGB(walk ? OFF * 2 : 3.5, walk ? OFF : 0.25, OFF));
        B.setColorAt(b + 4, c.setRGB(OFF, walk ? 3.2 : OFF * 2, walk ? 2 : OFF * 2));
      });
      if (dirty) S.bulbs.instanceColor.needsUpdate = true;
    }
  }
}
