/**
 * TrafficSignals — semáforos em todos os cruzamentos da grade urbana.
 *
 * Ciclo por cruzamento (com defasagem para formar "ondas verdes"):
 *   N-S verde 14 s → amarelo 3 s → vermelho geral 1,5 s → L-O verde 14 s → amarelo 3 s → vermelho geral 1,5 s
 * O pedestre atravessa uma via quando o tráfego DAQUELA via está vermelho.
 * Visual: postes nas esquinas com grupo focal para os carros e para pedestres;
 * as lâmpadas são instâncias de MeshBasicMaterial com cor HDR (o bloom as faz brilhar).
 */
import * as THREE from 'three';
import { CITY, roadCenter, groundHeight } from '../world/CityLayout.js';

const GREEN = 14, YELLOW = 3, ALLRED = 1.5;
const CYCLE = 2 * (GREEN + YELLOW + ALLRED);

export class TrafficSignals {
  constructor(scene, layout) {
    this.scene = scene;
    this.time = 0;
    this.n = CITY.N + 1;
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
    this.heads = heads;
    this.peds = peds;
    const dummy = new THREE.Object3D();
    // Postes
    const poleG = new THREE.CylinderGeometry(0.07, 0.09, 3.9, 6);
    poleG.translate(0, 1.95, 0);
    const poleM = new THREE.MeshStandardMaterial({ color: 0x2d3236, roughness: 0.5, metalness: 0.6 });
    const poleMesh = new THREE.InstancedMesh(poleG, poleM, poles.length);
    poles.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      poleMesh.setMatrixAt(i, dummy.matrix);
    });
    // Caixas dos grupos focais
    const boxG = new THREE.BoxGeometry(0.34, 1.0, 0.24);
    const boxM = new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.6 });
    const boxMesh = new THREE.InstancedMesh(boxG, boxM, heads.length + peds.length);
    // Lâmpadas: 3 por grupo veicular (vermelho, amarelo, verde) e 2 por pedestre
    const bulbG = new THREE.CircleGeometry(0.1, 12);
    const bulbM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true });
    this.bulbs = new THREE.InstancedMesh(bulbG, bulbM, heads.length * 3 + peds.length * 2);
    let bi = 0;
    const place = (x, y, z, rotY, dy, fwd) => {
      dummy.position.set(x + Math.sin(rotY) * fwd, y + dy, z + Math.cos(rotY) * fwd);
      dummy.rotation.set(0, rotY, 0);
      dummy.updateMatrix();
      return dummy.matrix;
    };
    heads.forEach((h, i) => {
      boxMesh.setMatrixAt(i, place(h.x, h.y, h.z, h.rotY, 0, 0.14));
      for (let l = 0; l < 3; l++) this.bulbs.setMatrixAt(bi++, place(h.x, h.y, h.z, h.rotY, 0.3 - l * 0.3, 0.265));
    });
    peds.forEach((p, i) => {
      dummy.scale.set(0.8, 0.62, 0.8);
      boxMesh.setMatrixAt(heads.length + i, place(p.x, p.y, p.z, p.rotY, 0, 0.14));
      dummy.scale.set(1, 1, 1);
      for (let l = 0; l < 2; l++) this.bulbs.setMatrixAt(bi++, place(p.x, p.y, p.z, p.rotY, 0.14 - l * 0.28, 0.265));
    });
    for (const im of [poleMesh, boxMesh, this.bulbs]) {
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = im !== this.bulbs;
      this.scene.add(im);
    }
    this.colliders = poles.map((p) => ({ type: 'circle', x: p.x, z: p.z, r: 0.12, h: 3.9 }));
    this._col = new THREE.Color();
    this.update(0);
  }

  update(dt) {
    this.time += dt;
    const c = this._col;
    const OFF = 0.06;
    let bi = 0;
    for (const h of this.heads) {
      const st = this.state(h.k, h.m, h.axis);
      this.bulbs.setColorAt(bi++, c.setRGB(st === 'red' ? 4 : OFF * 2, st === 'red' ? 0.15 : OFF, OFF));
      this.bulbs.setColorAt(bi++, c.setRGB(st === 'yellow' ? 4 : OFF * 2, st === 'yellow' ? 2.4 : OFF * 1.5, OFF));
      this.bulbs.setColorAt(bi++, c.setRGB(OFF, st === 'green' ? 3.6 : OFF * 2, st === 'green' ? 1.6 : OFF));
    }
    for (const p of this.peds) {
      const walk = this.canCross(p.k, p.m, p.roadAxis);
      this.bulbs.setColorAt(bi++, c.setRGB(walk ? OFF * 2 : 3.5, walk ? OFF : 0.25, OFF));
      this.bulbs.setColorAt(bi++, c.setRGB(OFF, walk ? 3.2 : OFF * 2, walk ? 2 : OFF * 2));
    }
    this.bulbs.instanceColor.needsUpdate = true;
  }
}
