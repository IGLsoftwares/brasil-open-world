/**
 * WorldCull — decide, a cada quadro, o que do cenário vale a pena desenhar e o que fica na memória de vídeo.
 *
 * Regras, todas pensadas para não aparecer para quem joga:
 *   1. além do fim da neblina, tudo já tem a cor do céu: não é desenhado;
 *   2. peça pequena demais na tela (uns 3 pixels) não é desenhada;
 *   3. grupos com duas versões (pneus, pedras) usam a simples quando estão longe;
 *   4. o que está inteiro atrás de um prédio não é desenhado (oclusão, ver `Occluders`);
 *   5. bloco que fica muito tempo fora do alcance sai da memória de vídeo e volta sozinho quando o jogador chega.
 *
 * O que está oculto sai da camada 0 (`layers`), sem mexer em `visible`, que pertence aos outros sistemas.
 * `splitInstances` divide um grupo grande de cópias em setores, para que só os próximos sejam desenhados.
 */
import * as THREE from 'three';

const _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _b = new THREE.Box3(), _pm = new THREE.Matrix4();
const IDLE = 25; // segundos fora do alcance até sair da memória de vídeo

/** Separa itens {x, z} em setores quadrados de `size` metros. */
export function bySector(items, size) { const map = new Map(); for (const it of items) { const k = `${Math.floor(it.x / size)},${Math.floor(it.z / size)}`; let a = map.get(k); if (!a) map.set(k, (a = [])); a.push(it); } return [...map.values()]; }

/**
 * Divide um InstancedMesh pronto em setores e devolve as malhas novas.
 * o.low: geometria simples usada além de o.near metros; o.far: multiplica a distância em que some por ser pequeno.
 */
export function splitInstances(im, size, o = {}) {
  const idx = Array.from({ length: im.count }, (_, i) => { im.getMatrixAt(i, _m); return { i, x: _m.elements[12], z: _m.elements[14] }; }), out = [], src = im.instanceColor?.array;
  for (const list of bySector(idx, size)) {
    const a = new THREE.InstancedMesh(im.geometry, im.material, list.length);
    list.forEach((e, k) => { im.getMatrixAt(e.i, _m); a.setMatrixAt(k, _m); });
    if (src) { const col = new Float32Array(list.length * 3); list.forEach((e, k) => col.set(src.subarray(e.i * 3, e.i * 3 + 3), k * 3)); a.instanceColor = new THREE.InstancedBufferAttribute(col, 3); }
    const make = (b, lod) => { b.castShadow = im.castShadow; b.receiveShadow = im.receiveShadow; b.matrixAutoUpdate = false; b.computeBoundingSphere(); b.name = im.name; b.userData.cull = { far: o.far || 1, lod, near: o.near || 0 }; out.push(b); };
    make(a, o.low ? 'perto' : null);
    if (o.low) { const b = new THREE.InstancedMesh(o.low, im.material, list.length); b.instanceMatrix = a.instanceMatrix; b.instanceColor = a.instanceColor; make(b, 'longe'); }
  }
  im.dispose(); return out;
}

/** Corta uma geometria grande em blocos de `size` metros, para que só os próximos sejam desenhados. Devolve as geometrias. */
export function splitGeometry(g, size) {
  const pos = g.attributes.position, idx = g.index?.array, n = idx ? idx.length : pos.count, map = new Map(), at = (i) => (idx ? idx[i] : i);
  for (let i = 0; i < n; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2), k = `${Math.floor((pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3 / size)},${Math.floor((pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3 / size)}`; let L = map.get(k); if (!L) map.set(k, (L = [])); L.push(a, b, c); }
  if (map.size < 2) return [g]; const out = [];
  for (const L of map.values()) {
    const seen = new Map(), list = [], I = L.map((v) => { let k = seen.get(v); if (k === undefined) { seen.set(v, (k = list.length)); list.push(v); } return k; }), o = new THREE.BufferGeometry();
    for (const name in g.attributes) { const A = g.attributes[name], w = A.itemSize, arr = new A.array.constructor(list.length * w); list.forEach((v, k) => { for (let j = 0; j < w; j++) arr[k * w + j] = A.array[v * w + j]; }); o.setAttribute(name, new THREE.BufferAttribute(arr, w, A.normalized)); }
    o.setIndex(I); o.computeBoundingSphere(); out.push(o);
  }
  g.dispose(); return out;
}

/**
 * Occluders — os prédios que mais tapam a vista. Para cada um, o volume escondido atrás dele é limitado por quatro
 * planos: os dois lados da silhueta vista de cima, a corda entre eles e o topo. Uma caixa só é dada como escondida
 * quando está inteira dentro desse volume, então nada que apareceria na tela é cortado.
 */
export class Occluders {
  constructor(max = 14) { this.max = max; this.boxes = []; this.n = 0; this.pl = Array.from({ length: max }, () => new Float64Array(12)); this.best = []; }
  /** Caixas {x0,x1,z0,z1,y1} maciças do chão até y1. */
  set(boxes) { this.boxes = boxes; }

  update(p, dir) {
    const B = this.best; B.length = 0; this.n = 0;
    for (const b of this.boxes) {
      const cx = (b.x0 + b.x1) / 2 - p.x, cz = (b.z0 + b.z1) / 2 - p.z, d2 = cx * cx + cz * cz; if (d2 > 52900) continue;
      const hw = (b.x1 - b.x0) / 2, hd = (b.z1 - b.z0) / 2, r = hw + hd; if (cx * dir.x + cz * dir.z < -r) continue; // atrás da câmera
      if (p.x > b.x0 - 0.6 && p.x < b.x1 + 0.6 && p.z > b.z0 - 0.6 && p.z < b.z1 + 0.6) continue; // câmera dentro ou em cima dele
      const up = b.y1 - p.y; if (up < -20) continue; const d = Math.sqrt(d2), sc = (r / d) * Math.min(1.5, Math.max(0.05, (up + 4) / d)); if (sc < 0.004) continue;
      if (B.length < this.max) { B.push(b); b.sc = sc; if (B.length === this.max) B.sort(bySc); } else if (sc > B[this.max - 1].sc) { b.sc = sc; let i = this.max - 1; while (i > 0 && B[i - 1].sc < sc) { B[i] = B[i - 1]; i--; } B[i] = b; }
    }
    if (B.length < this.max) B.sort(bySc);
    for (const b of B) this._planes(b, p);
  }

  /** Planos (nx, ny, nz por linha) que passam pela câmera, mais a corda; dentro = produto escalar positivo. */
  _planes(b, p) {
    // cantos mais à esquerda e à direita vistos da câmera
    let lx = 0, lz = 0, rx = 0, rz = 0, first = true;
    for (let i = 0; i < 4; i++) { const x = (i & 1 ? b.x1 : b.x0) - p.x, z = (i & 2 ? b.z1 : b.z0) - p.z; if (first) { lx = rx = x; lz = rz = z; first = false; continue; } if (lx * z - lz * x < 0) { lx = x; lz = z; } if (rx * z - rz * x > 0) { rx = x; rz = z; } }
    const P = this.pl[this.n], h = b.y1 - p.y; let n = Math.hypot(lx, lz); P[0] = -lz / n; P[1] = lx / n; // lado esquerdo
    n = Math.hypot(rx, rz); P[2] = rz / n; P[3] = -rx / n; // lado direito
    let cx = rz - lz, cz = lx - rx; n = Math.hypot(cx, cz); if (n < 0.5) return; cx /= n; cz /= n; if (cx * (lx + rx) + cz * (lz + rz) < 0) { cx = -cx; cz = -cz; } P[4] = cx; P[5] = cz; P[6] = cx * lx + cz * lz; // corda
    // topo: plano pela câmera e pela corda na altura do prédio
    const k = P[6]; if (k < 0.3) return; n = Math.hypot(h, k); P[7] = (cx * h) / n; P[8] = -k / n; P[9] = (cz * h) / n; this.n++;
  }

  /** A caixa de centro (x, y, z) relativo à câmera e meias medidas (hx, hy, hz) está inteira escondida? */
  hides(x, y, z, hx, hy, hz) {
    for (let i = 0; i < this.n; i++) {
      const P = this.pl[i];
      if (P[4] * x + P[5] * z - Math.abs(P[4]) * hx - Math.abs(P[5]) * hz < P[6] + 0.6) continue; // a folga impede que o prédio visto de frente esconda a si mesmo
      if (P[0] * x + P[1] * z - Math.abs(P[0]) * hx - Math.abs(P[1]) * hz < 0) continue;
      if (P[2] * x + P[3] * z - Math.abs(P[2]) * hx - Math.abs(P[3]) * hz < 0) continue;
      if (P[7] * x + P[8] * y + P[9] * z - Math.abs(P[7]) * hx - Math.abs(P[8]) * hy - Math.abs(P[9]) * hz < 0) continue;
      return true;
    }
    return false;
  }
}
const bySc = (a, b) => b.sc - a.sc;

export class WorldCull {
  constructor() { this.items = null; this.groups = []; this.cut = []; this.occ = new Occluders(); this.hiddenCars = []; this.frustum = new THREE.Frustum(); this.stats = { total: 0, longe: 0, tapados: 0, descarregados: 0 }; this.time = 0; this._t = 0; }

  /** O cenário mudou (qualidade, árvores refeitas): remonta a lista no próximo quadro. */
  reset() { if (this.items) for (const f of this.items) f.o.layers.mask = 1; this.items = null; this.cut.length = 0; }

  _build() {
    this.items = []; const uses = new Map();
    const add = (o) => {
      if (!o.isMesh) return; const inst = o.isInstancedMesh, g = o.geometry; uses.set(g, (uses.get(g) || 0) + 1);
      if (!o.frustumCulled || o.material.fog === false) return;
      if (inst ? !o.boundingSphere : !g.boundingSphere) (inst ? o : g).computeBoundingSphere();
      const s = inst ? o.boundingSphere : g.boundingSphere; if (!s || !(s.radius > 0)) return; if (inst ? !o.boundingBox : !g.boundingBox) (inst ? o : g).computeBoundingBox();
      _b.copy(inst ? o.boundingBox : g.boundingBox).applyMatrix4(o.matrixWorld); const k = o.userData.cull; let size = s.radius;
      if (inst) { if (!g.boundingSphere) g.computeBoundingSphere(); let m = 0; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, _m); m = Math.max(m, _m.getMaxScaleOnAxis()); } size = g.boundingSphere.radius * m; }
      const h = _b.getSize(_s).multiplyScalar(0.5), hx = h.x, hy = h.y, hz = h.z, c = _b.getCenter(_s);
      this.items.push({ o, g, x: c.x, y: c.y, z: c.z, hx, hy, hz, r: Math.hypot(hx, hy, hz), size: size * (k?.far || 1), lod: k?.lod, near: k?.near || 0, own: false, seen: this.time, up: true });
    };
    for (const g of this.groups) { g.updateMatrixWorld(true); g.traverse(add); }
    for (const f of this.items) f.own = uses.get(f.g) === 1;
    this.stats.total = this.items.length;
  }

  /** Distância e tamanho. p: câmera; far: fim da neblina; min: menor tamanho aparente (raio ÷ distância). */
  update(dt, p, far, min) {
    this.time += dt; if (!this.items) this._build(); const S = this.stats; S.longe = 0;
    for (const f of this.items) {
      const dx = Math.max(0, Math.abs(f.x - p.x) - f.hx), dy = Math.max(0, Math.abs(f.y - p.y) - f.hy), dz = Math.max(0, Math.abs(f.z - p.z) - f.hz), d = (f.d = Math.sqrt(dx * dx + dy * dy + dz * dz));
      const out = d > far || f.size < d * min, hide = out || (f.lod === 'perto' ? d > f.near : f.lod === 'longe' && d <= f.near); f.o.layers.mask = hide ? 0 : 1; if (hide) S.longe++; else if (f.d < far) { f.seen = this.time; f.up = true; }
    }
    if ((this._t += dt) > 2) { this._t = 0; this._unload(far); }
  }

  /** Solta a memória de vídeo de blocos parados fora do alcance. O Three.js reenvia a geometria se ela voltar a ser vista. */
  _unload(far) { let n = 0; for (const f of this.items) { if (f.own && f.up && this.time - f.seen > IDLE && f.d > far * 1.15) { f.g.dispose(); f.up = false; } if (!f.up) n++; } this.stats.descarregados = n; }

  /** Reflexos usam uma cidade menor: esconde o que passa de `dist` ou é miúdo. Desfeito por `restore`. */
  shrink(dist, min) { for (const f of this.items) if (f.o.layers.mask && (f.d > dist || f.size < f.d * min)) { f.o.layers.mask = 0; this.cut.push(f.o); } }
  restore() { for (const o of this.cut) o.layers.mask = 1; this.cut.length = 0; }

  /**
   * Oclusão, só para a imagem principal. `keep`: até essa distância, quem faz sombra continua (a sombra pode aparecer
   * mesmo com o objeto escondido). Desfeita por `reveal`.
   */
  occlude(camera, cars, current, keep) {
    const p = camera.position, S = this.stats, O = this.occ; S.tapados = 0; camera.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const e = camera.matrixWorld.elements, dir = _s.set(-e[8], -e[9], -e[10]); O.update(p, dir); if (!O.n) return;
    for (const f of this.items) { const o = f.o; if (!o.layers.mask || (keep && f.d < keep && o.castShadow)) continue; if (O.hides(f.x - p.x, f.y - p.y, f.z - p.z, f.hx, f.hy, f.hz)) { o.layers.mask = 0; this.cut.push(o); S.tapados++; } }
    for (const v of cars) { const r = v.model.root; if (v === current || !r.visible) continue; const x = v.pos.x - p.x, z = v.pos.z - p.z; if (keep && x * x + z * z < keep * keep) continue; const h = v.spec.L / 2 + 0.4; if (O.hides(x, v.groundY + v.spec.H / 2 - p.y, z, h, v.spec.H / 2 + 0.3, h)) { r.visible = false; this.hiddenCars.push(r); S.tapados++; } }
  }
  reveal() { this.restore(); for (const r of this.hiddenCars) r.visible = true; this.hiddenCars.length = 0; }
}
