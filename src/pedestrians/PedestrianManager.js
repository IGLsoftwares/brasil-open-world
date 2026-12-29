/**
 * PedestrianManager — pedestres com rotinas básicas, desenhados como uma multidão
 * instanciada (6 InstancedMesh para todos: tronco, cabeça, braços e pernas),
 * animados por código a cada quadro.
 *
 * Rotinas:
 *  - caminham pelas calçadas contornando os quarteirões;
 *  - nas esquinas, às vezes atravessam pela faixa de pedestres, esperando o
 *    sinal verde para pedestres e a via livre;
 *  - alguns ficam parados em pontos (pontos de ônibus, praça) por um tempo;
 *  - fogem de veículos que se aproximam rápido e caem se forem atingidos
 *    (levantam-se depois de alguns segundos);
 *  - há menos gente na rua de madrugada.
 * Nascem e somem em um raio ao redor do jogador (carregamento por região).
 */
import * as THREE from 'three';
import { withLamps } from '../render/worldLight.js';
import { CITY, cellRect, groundHeight } from '../world/CityLayout.js';
import { clamp, dampAngle, mulberry32 } from '../core/MathUtils.js';

export const PED_LEVELS = { desligado: 0, poucos: 25, medio: 55, muitos: 95 };
const MAX = 110;
const SKIN = [0xf1c8a5, 0xe0ac83, 0xc68863, 0xa86b46, 0x8a5233, 0x5e3a22];
const SHIRTS = [0xf5f5f5, 0x1d1d1f, 0xd62828, 0x1e6091, 0x2a9d8f, 0xf4a261, 0xffd166, 0x6a4c93, 0x009c3b, 0x8d99ae, 0xef476f, 0x264653];
const PANTS = [0x1e3a5f, 0x2b2d42, 0x5c4033, 0x6c757d, 0x1d1d1f, 0x8d99ae, 0xc9b79c];

export class PedestrianManager {
  constructor(scene, signals, settings) {
    this.scene = scene;
    this.signals = signals;
    this.settings = settings;
    this.peds = [];
    this.rng = mulberry32(31337);
    this.spawnTimer = 0;
    this._buildMeshes();
  }

  _buildMeshes() {
    const mat = withLamps(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }));
    const torso = new THREE.CapsuleGeometry(0.17, 0.32, 3, 8);
    torso.scale(1.1, 1, 0.7);
    torso.translate(0, 0.3, 0);
    const head = new THREE.SphereGeometry(0.115, 10, 8);
    head.translate(0, 0.1, 0);
    const limb = (r, len) => {
      const g = new THREE.CapsuleGeometry(r, len, 2, 6);
      g.translate(0, -len / 2 - r * 0.3, 0);
      return g;
    };
    const parts = { torso, head, legL: limb(0.07, 0.72), legR: limb(0.07, 0.72), armL: limb(0.045, 0.5), armR: limb(0.045, 0.5) };
    this.meshes = {};
    for (const [k, g] of Object.entries(parts)) {
      const im = new THREE.InstancedMesh(g, mat, MAX);
      im.count = 0;
      im.castShadow = true;
      im.frustumCulled = false; // a contagem e as posições mudam a cada quadro
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < MAX; i++) im.setColorAt(i, new THREE.Color(1, 1, 1));
      this.scene.add(im);
      this.meshes[k] = im;
    }
    this._m = new THREE.Matrix4();
    this._p = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    this._c = new THREE.Color();
  }

  get target() {
    return PED_LEVELS[this.settings.data.pedestrians] ?? PED_LEVELS.medio;
  }

  /** Cantos da volta na calçada de um quarteirão (a 2 m do meio-fio). */
  _ring(i, j) {
    const r = cellRect(i, j);
    return [[r.x0 + 2, r.z0 + 2], [r.x1 - 2, r.z0 + 2], [r.x1 - 2, r.z1 - 2], [r.x0 + 2, r.z1 - 2]];
  }

  _spawn(focus) {
    for (let tries = 0; tries < 10; tries++) {
      const i = Math.floor(this.rng() * CITY.N), j = Math.floor(this.rng() * CITY.N);
      const ring = this._ring(i, j);
      const c = Math.floor(this.rng() * 4);
      const a = ring[c], b = ring[(c + 1) % 4];
      const t = this.rng();
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      const d = Math.hypot(x - focus.x, z - focus.z);
      if (d < 25 || d > 150) continue;
      const cw = this.rng() < 0.5;
      const idle = this.rng() < 0.15;
      this.peds.push({
        x, z, y: groundHeight(x, z), heading: 0, speed: 0,
        walk: 1.1 + this.rng() * 0.5, cell: [i, j], corner: cw ? (c + 1) % 4 : c, cw,
        state: idle ? 'idle' : 'walk', timer: idle ? 6 + this.rng() * 20 : 0, phase: this.rng() * 6,
        skin: SKIN[Math.floor(this.rng() * SKIN.length)], shirt: SHIRTS[Math.floor(this.rng() * SHIRTS.length)],
        pants: PANTS[Math.floor(this.rng() * PANTS.length)], scale: 0.92 + this.rng() * 0.14,
        target: null, fall: 0, vx: 0, vz: 0,
      });
      this._setTarget(this.peds[this.peds.length - 1]);
      return;
    }
  }

  _setTarget(p) {
    const ring = this._ring(p.cell[0], p.cell[1]);
    const c = ring[p.corner];
    p.target = { x: c[0], z: c[1] };
  }

  /** Ao chegar a uma esquina: contorna o quarteirão ou atravessa a rua pela faixa. */
  _atCorner(p) {
    const [i, j] = p.cell;
    const corner = p.corner;
    // cruzamento junto a cada esquina: 0=NO (i,j) 1=NE (i+1,j) 2=SE (i+1,j+1) 3=SO (i,j+1)
    const k = corner === 1 || corner === 2 ? i + 1 : i;
    const m = corner === 2 || corner === 3 ? j + 1 : j;
    if (this.rng() < 0.4) {
      // atravessa: via vertical (muda de coluna) ou horizontal (muda de linha)
      const vertical = this.rng() < 0.5;
      const di = vertical ? (corner === 1 || corner === 2 ? 1 : -1) : 0;
      const dj = vertical ? 0 : corner === 2 || corner === 3 ? 1 : -1;
      const ni = i + di, nj = j + dj;
      if (ni >= 0 && nj >= 0 && ni < CITY.N && nj < CITY.N) {
        const map = vertical ? { 0: 1, 1: 0, 2: 3, 3: 2 } : { 0: 3, 3: 0, 1: 2, 2: 1 };
        const nc = map[corner];
        const ring = this._ring(ni, nj);
        p.cross = { k, m, roadAxis: vertical ? 'z' : 'x', to: { x: ring[nc][0], z: ring[nc][1] }, cell: [ni, nj], corner: nc };
        p.state = 'wait';
        return;
      }
    }
    p.corner = p.cw ? (corner + 1) % 4 : (corner + 3) % 4;
    this._setTarget(p);
  }

  update(dt, focus, night, vehicles, player) {
    const want = Math.round(this.target * (1 - night * 0.65));
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.2;
      this.peds = this.peds.filter((p) => Math.hypot(p.x - focus.x, p.z - focus.z) < 190);
      if (this.peds.length > want) this.peds.length = want;
      if (this.peds.length < want && this.peds.length < MAX) this._spawn(focus);
    }
    for (const p of this.peds) this._updatePed(p, dt, vehicles, player);
    this._render();
  }

  _updatePed(p, dt, vehicles, player) {
    // Ameaça: veículo rápido vindo na direção do pedestre
    let threat = null;
    for (const v of vehicles) {
      const sp = v.speed;
      if (sp < 2.5) continue;
      const dx = p.x - v.pos.x, dz = p.z - v.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 225) continue;
      const fx = Math.sin(v.heading), fz = Math.cos(v.heading);
      const along = dx * fx + dz * fz;
      const lat = Math.abs(dx * fz - dz * fx);
      // atingido
      if (Math.abs(along) < v.spec.L / 2 + 0.2 && lat < v.spec.W / 2 + 0.3 && p.state !== 'down') {
        p.state = 'down';
        p.fall = 0;
        p.timer = 4 + Math.random() * 2;
        p.vx = v.vel.x * 0.6 + (dx / Math.sqrt(d2 + 1e-4)) * 2;
        p.vz = v.vel.y * 0.6 + (dz / Math.sqrt(d2 + 1e-4)) * 2;
        this.onHit?.(p, v);
        return;
      }
      if (along > 0 && along < 4 + sp * 0.8 && lat < 2.2) threat = { v, side: Math.sign(dx * fz - dz * fx) || 1 };
    }

    if (p.state === 'down') {
      p.fall = Math.min(1, p.fall + dt * 4);
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.vx *= Math.exp(-4 * dt);
      p.vz *= Math.exp(-4 * dt);
      p.timer -= dt;
      if (p.timer <= 0) {
        p.state = 'walk';
        p.fall = 0;
        this._setTarget(p);
      }
      p.y = groundHeight(p.x, p.z);
      return;
    }

    if (threat && p.state !== 'flee') {
      p.state = 'flee';
      p.timer = 1.6;
      const v = threat.v;
      // pula para o lado, perpendicular ao veículo
      p.fleeDir = { x: Math.cos(v.heading) * threat.side, z: -Math.sin(v.heading) * threat.side };
    }

    let tx = p.x, tz = p.z, speed = 0;
    if (p.state === 'flee') {
      p.timer -= dt;
      tx = p.x + p.fleeDir.x * 5;
      tz = p.z + p.fleeDir.z * 5;
      speed = 5.2;
      if (p.timer <= 0) {
        p.state = p.cross && p.crossing ? 'crossing' : 'walk';
        if (p.state === 'walk') this._setTarget(p);
      }
    } else if (p.state === 'idle') {
      p.timer -= dt;
      if (p.timer <= 0) p.state = 'walk';
    } else if (p.state === 'wait') {
      // espera o sinal de pedestres na esquina, de frente para a faixa
      tx = p.cross.to.x;
      tz = p.cross.to.z;
      if (this.signals.canCross(p.cross.k, p.cross.m, p.cross.roadAxis)) {
        p.state = 'crossing';
        p.crossing = true;
      }
      p.heading = dampAngle(p.heading, Math.atan2(tx - p.x, tz - p.z), 6, dt);
      tx = p.x; tz = p.z;
    } else if (p.state === 'crossing') {
      tx = p.cross.to.x;
      tz = p.cross.to.z;
      // apressa o passo se o sinal fechar no meio da travessia
      speed = this.signals.state(p.cross.k, p.cross.m, p.cross.roadAxis) === 'red' ? p.walk * 1.15 : p.walk * 1.9;
      if (Math.hypot(tx - p.x, tz - p.z) < 0.6) {
        p.cell = p.cross.cell;
        p.corner = p.cross.corner;
        p.cross = null;
        p.crossing = false;
        p.state = 'walk';
        p.corner = p.cw ? (p.corner + 1) % 4 : (p.corner + 3) % 4;
        this._setTarget(p);
      }
    } else {
      tx = p.target.x;
      tz = p.target.z;
      speed = p.walk;
      if (Math.hypot(tx - p.x, tz - p.z) < 0.6) this._atCorner(p);
    }

    // não atravessa o jogador a pé
    if (player && speed > 0) {
      const dx = player.x - p.x, dz = player.z - p.z;
      if (dx * dx + dz * dz < 1.0) speed *= 0.2;
    }

    const dx = tx - p.x, dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.05 && speed > 0) {
      p.heading = dampAngle(p.heading, Math.atan2(dx, dz), 8, dt);
      const step = Math.min(d, speed * dt);
      p.x += Math.sin(p.heading) * step;
      p.z += Math.cos(p.heading) * step;
    }
    p.speed = speed;
    p.y = groundHeight(p.x, p.z);
  }

  /** Obstáculos para o trânsito e colisão com o jogador. */
  obstacles() {
    return this.peds.map((p) => ({ x: p.x, z: p.z, r: 0.35, len: 0.6, ped: p }));
  }

  _render() {
    const M = this.meshes;
    const n = this.peds.length;
    for (const k in M) M[k].count = n;
    const m = this._m, P = this._p, q = this._q, e = this._e, v = this._v, s = this._s, c = this._c;
    const set = (mesh, i, ox, oy, oz, rx) => {
      e.set(rx, 0, 0);
      q.setFromEuler(e);
      m.compose(v.set(ox, oy, oz), q, s.set(1, 1, 1));
      m.premultiply(P);
      mesh.setMatrixAt(i, m);
    };
    for (let i = 0; i < n; i++) {
      const p = this.peds[i];
      const moving = p.speed > 0.1;
      p.phase += (moving ? p.speed * 3.2 : 0) * (1 / 60);
      const sw = moving ? Math.sin(p.phase) * clamp(p.speed / 2, 0.3, 1) * 0.6 : 0;
      // transformação do corpo; caído = deitado de costas
      e.set(-p.fall * Math.PI / 2, p.heading, 0, 'YXZ');
      q.setFromEuler(e);
      P.compose(v.set(p.x, p.y + p.fall * 0.15, p.z), q, s.set(p.scale, p.scale, p.scale));
      e.order = 'XYZ';
      const hip = 0.92 + (moving ? Math.abs(Math.cos(p.phase)) * 0.03 : 0);
      set(M.torso, i, 0, hip, 0, moving ? 0.06 : 0);
      set(M.head, i, 0, hip + 0.66, 0, 0);
      set(M.legL, i, 0.1, hip, 0, -sw);
      set(M.legR, i, -0.1, hip, 0, sw);
      const wave = p.state === 'flee' ? -2.6 : 0;
      set(M.armL, i, 0.24, hip + 0.5, 0, sw * 0.9 + wave);
      set(M.armR, i, -0.24, hip + 0.5, 0, -sw * 0.9 + wave * 0.6);
      M.torso.setColorAt(i, c.setHex(p.shirt));
      M.armL.setColorAt(i, c.setHex(p.skin));
      M.armR.setColorAt(i, c);
      M.head.setColorAt(i, c);
      M.legL.setColorAt(i, c.setHex(p.pants));
      M.legR.setColorAt(i, c);
    }
    for (const k in M) {
      M[k].instanceMatrix.needsUpdate = true;
      if (M[k].instanceColor) M[k].instanceColor.needsUpdate = true;
    }
  }

  clear() {
    this.peds.length = 0;
    this._render();
  }
}
