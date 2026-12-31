/**
 * WorldCull — decide, a cada quadro, o que do cenário vale a pena desenhar e o que fica na memória de vídeo.
 *
 * Regras, todas pensadas para não aparecer para quem joga:
 *   1. além do fim da neblina, tudo já tem a cor do céu: não é desenhado;
 *   2. peça pequena demais na tela (uns 3 pixels) não é desenhada; malha grande de detalhe fino diz até onde aparece (`cull.max`, em metros, ou `cull.haze`, em fração da neblina);
 *   3. grupos com duas versões (pneus, pedras) usam a simples quando estão longe;
 *   4. o que está inteiro atrás de um prédio não é desenhado (oclusão, ver `Occluders`);
 *   5. o que está fora do campo da câmera não é desenhado, e quadras inteiras são puladas de uma vez;
 *   6. bloco que fica muito tempo fora do alcance sai da memória de vídeo e volta sozinho quando o jogador chega;
 *   7. cada textura fica no tamanho que a distância pede (ver render/assets.js).
 *
 * O que está oculto sai da camada 0 (`layers`), sem mexer em `visible`, que pertence aos outros sistemas.
 * `splitInstances` divide um grupo grande de cópias em setores, para que só os próximos sejam desenhados.
 */
import * as THREE from 'three';
import { streamed, streamTextures } from '../render/assets.js';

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
  // bloco com meia dúzia de triângulos não vale um desenho só para ele: entra no vizinho cheio mais próximo
  { const cell = (k) => k.split(',').map(Number), full = [...map].filter(([, L]) => L.length >= 180); for (const [k, L] of full.length ? [...map] : []) { if (L.length >= 180) continue; const [x, z] = cell(k); let best = null, bd = 1e9; for (const [q, M] of full) { const [a, b] = cell(q), d = Math.hypot(a - x, b - z); if (d < bd) { bd = d; best = M; } } if (bd > 1.5) continue; for (const v of L) best.push(v); map.delete(k); } }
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
const bySc = (a, b) => b.sc - a.sc, still = THREE.Object3D.prototype.updateMatrixWorld;
const W = 8; // campos por peça em `box`: centro (3), meias medidas (3), tamanho, troca de versão

export class WorldCull {
  constructor() {
    this.items = null; this.groups = []; this.cut = []; this.occ = new Occluders(); this.hidden = []; this.frustum = new THREE.Frustum(); this.planes = new Float64Array(24);
    this.stats = { total: 0, longe: 0, fora: 0, tapados: 0, descarregados: 0 }; this.time = 0; this._t = 0; this._tt = 0; this.tex = []; this.pin = [];
  }

  /** O cenário mudou (qualidade, árvores refeitas): remonta a lista no próximo quadro. */
  reset() { if (this.items) for (const f of this.items) f.o.layers.mask = 1; this.items = null; this.cut.length = 0; }

  _build() {
    const L = (this.items = []), uses = new Map(), T = (this.tex = []), pin = (this.pin = []), box = [];
    const add = (o) => {
      if (!o.isMesh) return; const inst = o.isInstancedMesh, g = o.geometry, tx = Array.isArray(o.material) ? [] : streamed(o.material); uses.set(g, (uses.get(g) || 0) + 1);
      for (const t of tx) if (!T.includes(t)) T.push(t);
      if (!o.frustumCulled || o.material.fog === false) { pin.push(...tx); return; }
      if (inst ? !o.boundingSphere : !g.boundingSphere) (inst ? o : g).computeBoundingSphere();
      const s = inst ? o.boundingSphere : g.boundingSphere; if (!s || !(s.radius > 0)) { pin.push(...tx); return; } if (inst ? !o.boundingBox : !g.boundingBox) (inst ? o : g).computeBoundingBox();
      _b.copy(inst ? o.boundingBox : g.boundingBox).applyMatrix4(o.matrixWorld); const k = o.userData.cull; let size = s.radius;
      if (inst) { if (!g.boundingSphere) g.computeBoundingSphere(); let m = 0; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, _m); m = Math.max(m, _m.getMaxScaleOnAxis()); } size = g.boundingSphere.radius * m; }
      const h = _b.getSize(_s).multiplyScalar(0.5), hx = h.x, hy = h.y, hz = h.z, c = _b.getCenter(_s); box.push(c.x, c.y, c.z, hx, hy, hz, size * (k?.far || 1), k?.near || 0);
      L.push({ o, g, own: false, up: true, lod: k?.lod === 'perto' ? 1 : k?.lod === 'longe' ? 2 : 0, tx: tx.length ? tx : null, box: -1, max: k?.max || Infinity, haze: k?.haze || 1 });
    };
    // cenário parado: a posição das peças é calculada aqui, uma vez, e não a cada quadro. Só o que se declara móvel (`userData.moves`) é refeito
    for (const g of this.groups) { still.call(g, true); g.traverse(add); const M = []; g.traverse((o) => { if (o.userData.moves) M.push(o); }); g.updateMatrixWorld = function (force) { if (force) still.call(this, true); else for (const m of M) still.call(m, true); }; }
    const n = L.length; this.box = new Float32Array(box); this.dist = new Float32Array(n); this.seen = new Float32Array(n).fill(this.time); this.stats.total = n;
    for (const f of L) f.own = uses.get(f.g) === 1;
    // caixas que só guardam peças desta lista: quando nenhuma aparece, a caixa inteira é pulada
    const idx = new Map(L.map((f, i) => [f.o, i])), Q = (this.boxes = []), of = new Map(); this.inBox = new Int16Array(n).fill(-1);
    L.forEach((f, i) => { const p = f.o.parent; if (!of.has(p)) of.set(p, p.children.length > 1 && !this.groups.includes(p) && p.children.every((c) => idx.has(c) && !c.children.length) ? Q.push(p) - 1 : -1); this.inBox[i] = of.get(p); });
    this.active = new Int16Array(Q.length);
  }

  /** Distância e tamanho. p: câmera; far: fim da neblina; min: menor tamanho aparente (raio ÷ distância). */
  update(dt, p, far, min) {
    this.time += dt; if (!this.items) this._build(); const L = this.items, B = this.box, D = this.dist, n = L.length, px = p.x, py = p.y, pz = p.z; let out = 0;
    for (let i = 0, q = 0; i < n; i++, q += W) {
      const dx = Math.max(0, Math.abs(B[q] - px) - B[q + 3]), dy = Math.max(0, Math.abs(B[q + 1] - py) - B[q + 4]), dz = Math.max(0, Math.abs(B[q + 2] - pz) - B[q + 5]), d = (D[i] = Math.sqrt(dx * dx + dy * dy + dz * dz)), f = L[i], lod = f.lod;
      const hide = d > far * f.haze || d > f.max || B[q + 6] < d * min || (lod === 1 ? d > B[q + 7] : lod === 2 && d <= B[q + 7]); f.o.layers.mask = hide ? 0 : 1; if (hide) out++; else { this.seen[i] = this.time; f.up = true; }
    }
    this.stats.longe = out; if ((this._t += dt) > 2) { this._t = 0; this._unload(far); }
    if ((this._tt += dt) > 0.3) { this._textures(this._tt, far); this._tt = 0; }
  }

  /** Diz ao carregador de texturas a que distância cada uma está sendo usada. */
  _textures(dt, far) {
    const L = this.items, D = this.dist; for (const t of this.tex) t.userData.stream.near = Infinity; for (const t of this.pin) t.userData.stream.near = 0;
    for (let i = 0; i < L.length; i++) { const T = L[i].tx; if (!T || D[i] > far) continue; for (const t of T) { const s = t.userData.stream; if (D[i] < s.near) s.near = D[i]; } }
    streamTextures(dt);
  }

  /** Solta a memória de vídeo de blocos parados fora do alcance. O Three.js reenvia a geometria se ela voltar a ser vista. */
  _unload(far) { let n = 0; for (let i = 0; i < this.items.length; i++) { const f = this.items[i]; if (f.own && f.up && this.time - this.seen[i] > IDLE && this.dist[i] > far * 1.15) { f.g.dispose(); f.up = false; } if (!f.up) n++; } this.stats.descarregados = n; }

  /** Reflexos usam uma cidade menor: esconde o que passa de `dist` ou é miúdo. Desfeito por `restore`. */
  shrink(dist, min) { const L = this.items, D = this.dist, B = this.box; for (let i = 0; i < L.length; i++) { const o = L[i].o; if (o.layers.mask && (D[i] > dist || B[i * W + 6] < D[i] * min)) { o.layers.mask = 0; this.cut.push(o); } } }
  restore() { for (const o of this.cut) o.layers.mask = 1; this.cut.length = 0; }

  /** A caixa está inteira fora do que a câmera enxerga? */
  _outside(x, y, z, hx, hy, hz) {
    const P = this.planes; for (let k = 0; k < 24; k += 4) { const a = P[k], b = P[k + 1], c = P[k + 2]; if (a * x + b * y + c * z + P[k + 3] + Math.abs(a) * hx + Math.abs(b) * hy + Math.abs(c) * hz < 0) return true; } return false;
  }

  /**
   * Só para a imagem principal: tira o que está fora do campo da câmera (caixa por caixa, mais justo que a esfera do
   * Three.js: uma quadra comprida ao lado da câmera não passa) e o que está atrás dos prédios. `keep`: até essa
   * distância, quem faz sombra continua (a sombra pode aparecer mesmo com o objeto escondido). Desfeito por `reveal`.
   */
  occlude(camera, cars, current, keep) {
    const p = camera.position, S = this.stats, O = this.occ, L = this.items, B = this.box, D = this.dist, A = this.active; S.tapados = S.fora = 0; camera.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.frustum.planes.forEach((q, k) => { this.planes[k * 4] = q.normal.x; this.planes[k * 4 + 1] = q.normal.y; this.planes[k * 4 + 2] = q.normal.z; this.planes[k * 4 + 3] = q.constant; });
    const e = camera.matrixWorld.elements, dir = _s.set(-e[8], -e[9], -e[10]); O.update(p, dir); A.fill(0);
    for (let i = 0, q = 0; i < L.length; i++, q += W) {
      const o = L[i].o; if (!o.layers.mask) continue; const x = B[q], y = B[q + 1], z = B[q + 2], hx = B[q + 3], hy = B[q + 4], hz = B[q + 5];
      if (!(keep && D[i] < keep && o.castShadow)) { if (this._outside(x, y, z, hx, hy, hz)) { o.layers.mask = 0; this.cut.push(o); S.fora++; continue; } if (O.n && O.hides(x - p.x, y - p.y, z - p.z, hx, hy, hz)) { o.layers.mask = 0; this.cut.push(o); S.tapados++; continue; } }
      if (this.inBox[i] >= 0) A[this.inBox[i]]++;
    }
    for (let k = 0; k < A.length; k++) { const g = this.boxes[k]; if (!A[k] && g.visible) { g.visible = false; this.hidden.push(g); } }
    for (const v of cars) {
      const r = v.model.root; if (v === current || !r.visible) continue; const x = v.pos.x - p.x, z = v.pos.z - p.z; if (keep && x * x + z * z < keep * keep) continue; const h = v.spec.L / 2 + 0.4, y = v.groundY + v.spec.H / 2, hy = v.spec.H / 2 + 0.3;
      if (this._outside(v.pos.x, y, v.pos.z, h, hy, h)) S.fora++; else if (O.n && O.hides(x, y - p.y, z, h, hy, h)) S.tapados++; else continue; r.visible = false; this.hidden.push(r);
    }
  }
  reveal() { this.restore(); for (const r of this.hidden) r.visible = true; this.hidden.length = 0; }
}
