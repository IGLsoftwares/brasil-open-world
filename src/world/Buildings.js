/**
 * Buildings — todos os prédios da cidade em poucas chamadas de desenho.
 *
 * Cada volume é UMA instância de um cubo de cor lisa; as janelas são uma grade calculada no shader a partir das medidas
 * (ver facadeShader.js). Não há salas, texturas de parede nem enfeites: a cidade é cenário, o foco é o carro e a pista.
 * As instâncias são separadas por setor, para o que está fora da tela não ser desenhado.
 */
import * as THREE from 'three';
import { FACADE_VERT, FACADE_VERT_MAIN, FACADE_FRAG } from './facadeShader.js';
import { LIGHT, PROBE_UNIFORMS, flat, patchMaterial } from '../render/worldLight.js';
import { hash2 } from '../core/MathUtils.js';

const SECTOR = 288, BRICK = 0xb5653d, GREY = [0xc9ccce, 0xb8b2a6, 0xd8d3c7, 0xa9b0b5], GLASS = [0x7fa8b8, 0x6f8fae, 0x9fb7a8, 0x8a97a3, 0x5f8f9c, 0xb09a78];

export class Buildings {
  constructor(root, settings) { this.root = root; this.settings = settings; this.sectors = new Map(); this.mat = null; this.group = new THREE.Group(); this.group.name = 'Prédios'; root.add(this.group); }

  _material() {
    return patchMaterial(flat(), 'fachada', (s) => {
      Object.assign(s.uniforms, { uLit: LIGHT.uLit, uSkyT: PROBE_UNIFORMS.uSkyT, uSkyH: PROBE_UNIFORMS.uSkyH });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${FACADE_VERT}`).replace('#include <begin_vertex>', `#include <begin_vertex>${FACADE_VERT_MAIN}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FACADE_FRAG}`).replace('#include <color_fragment>', 'vec3 fEmi; diffuseColor.rgb = facade(vColor, fEmi);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = fEmi;');
    });
  }

  _sector(x, z) {
    const k = `${Math.floor(x / SECTOR)},${Math.floor(z / SECTOR)}`; let s = this.sectors.get(k);
    if (!s) { s = { walls: [], boxes: [], x: (Math.floor(x / SECTOR) + 0.5) * SECTOR, z: (Math.floor(z / SECTOR) + 0.5) * SECTOR }; this.sectors.set(k, s); } return s;
  }
  _wall(s, x, y, z, w, h, d, color, style, seed, gH) { s.walls.push({ x, y, z, w, h, d, color, style, seed, gH }); }
  _box(s, x, y, z, w, h, d, color) { s.boxes.push({ x, y, z, w, h, d, color }); }

  /** Lado do lote mais perto da rua (é onde ficam porta, portão e loja). */
  static front(b) {
    if (b.front) return b.front; const p = (v) => ((v + 480) % 96 + 96) % 96, x = p(b.x), z = p(b.z), e = [['W', x - b.w / 2], ['E', 96 - x - b.w / 2], ['N', z - b.d / 2], ['S', 96 - z - b.d / 2]]; return e.sort((a, c) => a[1] - c[1])[0][0];
  }

  add(b, i) {
    if (b.own) return; // desenhado por quem projetou (concessionária)
    const s = this._sector(b.x, b.z), r = (n) => hash2(i * 7 + n, n * 13 + 5), seed = r(1), y0 = b.y0; let style, gH = 0;
    if (b.facade === 'office') { style = b.h > 60 ? (r(2) < 0.7 ? 0 : 2) : b.h < 12 ? 2 : [0, 1, 2][Math.floor(r(2) * 3)]; gH = b.h < 12 ? b.h : 4.3; }
    else if (b.facade === 'apartment') { style = b.h < 6 ? 3 : r(2) < 0.62 ? 3 : r(2) < 0.8 ? 1 : 4; gH = 4.2; }
    else if (b.facade === 'warehouse') style = 6; else style = b.color === 0xf7f1e3 ? 7 : b.color === BRICK || (r(2) < 0.12 && b.h > 5) ? 4 : 5; if (b.look !== undefined) style = b.look; // acabamento escolhido no projeto do prédio, sem sorteio
    if (gH && b.h - gH < 2.4) gH = b.h; const c = style === 0 ? GLASS[Math.floor(r(3) * GLASS.length)] : style === 1 || style === 2 ? GREY[Math.floor(r(3) * GREY.length)] : b.color; b.style = style;
    if (style <= 2 && b.h > 34) { // torre com recuo no topo, casa de máquinas e antena com a luz vermelha
      const lo = gH + Math.round((b.h * (0.55 + r(4) * 0.25) - gH) / 3.6) * 3.6, k = 0.74 + r(5) * 0.14, ox = (r(6) - 0.5) * b.w * (1 - k), oz = (r(7) - 0.5) * b.d * (1 - k); this._wall(s, b.x, y0, b.z, b.w, lo, b.d, c, style, seed, gH); this._wall(s, b.x + ox, y0 + lo, b.z + oz, b.w * k, b.h - lo, b.d * k, c, style, seed + 0.01, 0);
      this._box(s, b.x + ox, y0 + b.h, b.z + oz, b.w * k * 0.5, 3.2, b.d * k * 0.45, 0x8b9094); this._box(s, b.x + ox, y0 + b.h + 3.2, b.z + oz, 0.24, 8 + r(8) * 9, 0.24, 0xb33a2e); (this.beacons ||= []).push([b.x + ox, y0 + b.h + 11.5 + r(8) * 9, b.z + oz]);
    } else this._wall(s, b.x, y0, b.z, b.w, b.h, b.d, c, style, seed, gH);
  }

  /** plain: material liso compartilhado, para as poucas peças que não são fachada. */
  build(list, plain) {
    list.forEach((b, i) => { b.idx ??= 5000 + i; this.add(b, b.idx); }); this.mat = this._material();
    const cube = new THREE.BoxGeometry(1, 1, 1); cube.translate(0, 0.5, 0); { const ix = cube.index.array; cube.setIndex([...ix.slice(0, 18), ...ix.slice(24)]); } // sem a face de baixo
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
    const inst = (geo, mat, arr, cast) => { const im = new THREE.InstancedMesh(geo, mat, arr.length); arr.forEach((o, k) => { im.setMatrixAt(k, m.compose(p.set(o.x, o.y, o.z), q, sc.set(o.w, o.h, o.d))); im.setColorAt(k, col.set(o.color)); }); im.castShadow = cast; im.receiveShadow = true; im.computeBoundingSphere(); im.matrixAutoUpdate = false; this.group.add(im); return im; };
    for (const s of this.sectors.values()) {
      if (s.walls.length) { const g = cube.clone(), size = new Float32Array(s.walls.length * 3), info = new Float32Array(s.walls.length * 3); s.walls.forEach((w, k) => { size.set([w.w, w.h, w.d], k * 3); info.set([w.style, w.seed, w.gH], k * 3); }); g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 3)); g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 3)); s.wallMesh = inst(g, this.mat, s.walls, true); s.wallMesh.name = 'Fachadas'; }
      if (s.boxes.length) inst(cube, plain, s.boxes, false).name = 'Topo das torres'; s.walls = s.boxes = null;
    }
    this._beaconMesh();
  }

  /** Luzes vermelhas piscando no topo das torres. */
  _beaconMesh() {
    if (!this.beacons?.length) return; const g = new THREE.SphereGeometry(0.35, 8, 6), im = new THREE.InstancedMesh(g, (this.beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a })), this.beacons.length), m = new THREE.Matrix4(); this.beacons.forEach((b, i) => im.setMatrixAt(i, m.makeTranslation(...b))); im.computeBoundingSphere(); this.group.add(im); this.beaconMesh = im;
  }

  update(night, t) { if (this.beaconMesh) { this.beaconMesh.visible = night > 0.2; this.beaconMat.color.setRGB(0.2 + 5 * Math.max(0, Math.sin(t * 2.6)) ** 3, 0.03, 0.02); } }
}
