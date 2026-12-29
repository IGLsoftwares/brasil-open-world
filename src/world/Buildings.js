/**
 * Buildings — todos os prédios da cidade em poucas chamadas de desenho.
 *
 * Cada volume é UMA instância de um cubo; a fachada (textura, janelas, salas) nasce no shader a partir
 * das medidas (ver facadeShader.js). Detalhes de verdade — platibandas, sacadas, toldos, aparelhos de
 * ar-condicionado, caixas-d'água, antenas — também são instanciados e só aparecem perto da câmera.
 * As instâncias são separadas por setor, para o que está fora da tela não ser desenhado.
 */
import * as THREE from 'three';
import { FACADE_VERT, FACADE_VERT_MAIN, FACADE_FRAG } from './facadeShader.js';
import { LIGHT, PROBE_GLSL, PROBE_UNIFORMS, patchMaterial, withLamps } from '../render/worldLight.js';
import { hash2 } from '../core/MathUtils.js';

const SECTOR = 288, FINE = 96, FACE = { S: 0, N: 1, E: 2, W: 3 };
/** Camadas das texturas de parede, na ordem que o shader espera. */
export const FACADE_LAYERS = ['reboco', 'concreto', 'tijolo', 'metal', 'pintura'];
const BRICK = 0xb5653d, GREY = [0xc9ccce, 0xb8b2a6, 0xd8d3c7, 0xa9b0b5], GLASS = [0x7fa8b8, 0x6f8fae, 0x9fb7a8, 0x8a97a3, 0x5f8f9c, 0xb09a78];

export class Buildings {
  constructor(root, settings) { this.root = root; this.settings = settings; this.sectors = new Map(); this.fine = new Map(); this.mat = null; this.group = new THREE.Group(); this.group.name = 'Prédios'; root.add(this.group); }

  _material(colorArr, normalArr) {
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }); m.defines = { ...m.defines };
    patchMaterial(m, 'facade2', (s) => {
      Object.assign(s.uniforms, { tFacC: { value: colorArr }, tFacN: { value: normalArr }, uLit: LIGHT.uLit, uDay: LIGHT.uDay, uHour: LIGHT.uHour }, PROBE_UNIFORMS);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${FACADE_VERT}`).replace('#include <begin_vertex>', `#include <begin_vertex>${FACADE_VERT_MAIN}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FACADE_FRAG.replace('uniform float uNight;', '')}\n${PROBE_GLSL}`)
        .replace('#include <color_fragment>', `vec3 fDir = normalize(vWp - cameraPosition); bool fRoof = vDim.z > 8.0; Fac F = facade(vec3(dot(fDir, vTn), fDir.y, -dot(fDir, vNn)), vColor); diffuseColor.rgb = F.col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = F.rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = F.metal;')
        .replace('#include <normal_fragment_maps>', 'vec3 fN = fRoof ? vec3(0.0, 1.0, 0.0) : normalize(vTn * F.n.x + vec3(0.0, F.n.y, 0.0) + vNn * F.n.z); normal = normalize((viewMatrix * vec4(fN, 0.0)).xyz);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = F.emi;').replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= 1.0 - F.glass;')
        .replace('#include <opaque_fragment>', `if (F.glass > 0.01) { vec3 rr = reflect(fDir, fN); rr.y = max(rr.y, -0.4); float fr = F.f0 + (1.0 - F.f0) * pow(1.0 - max(dot(-fDir, fN), 0.0), 5.0); outgoingLight = outgoingLight * (1.0 - fr * F.glass) + cityMirror(vWp, rr, F.rough * 5.0) * mix(vec3(1.0), F.tint, 0.6) * fr * F.glass; }\n#include <opaque_fragment>`);
    });
    return withLamps(m);
  }

  _sector(x, z) {
    const k = `${Math.floor(x / SECTOR)},${Math.floor(z / SECTOR)}`; let s = this.sectors.get(k);
    if (!s) { s = { walls: [], boxes: [], tubes: [], x: (Math.floor(x / SECTOR) + 0.5) * SECTOR, z: (Math.floor(z / SECTOR) + 0.5) * SECTOR }; this.sectors.set(k, s); } return s;
  }
  /** Enfeite de fachada (sacada, toldo, ar-condicionado): em blocos menores, só existe perto da câmera e não faz sombra. */
  _tiny(o) { const k = `${Math.floor(o.x / FINE)},${Math.floor(o.z / FINE)}`; let f = this.fine.get(k); if (!f) this.fine.set(k, (f = { L: [], x: (Math.floor(o.x / FINE) + 0.5) * FINE, z: (Math.floor(o.z / FINE) + 0.5) * FINE })); f.L.push(o); }
  _wall(s, x, y, z, w, h, d, color, style, seed, gH, front) { s.walls.push({ x, y, z, w, h, d, color, style, seed, gH, front }); }
  _box(s, x, y, z, w, h, d, color, ry = 0) { s.boxes.push({ x, y, z, w, h, d, color, ry }); }
  _tube(s, x, y, z, r, h, color) { s.tubes.push({ x, y, z, w: r * 2, h, d: r * 2, color, ry: 0 }); }

  /** Lado do lote mais perto da rua (é onde ficam porta, portão e loja). */
  static front(b) {
    if (b.front) return b.front; const p = (v) => ((v + 480) % 96 + 96) % 96, x = p(b.x), z = p(b.z), e = [['W', x - b.w / 2], ['E', 96 - x - b.w / 2], ['N', z - b.d / 2], ['S', 96 - z - b.d / 2]]; return e.sort((a, c) => a[1] - c[1])[0][0];
  }

  add(b, i) {
    const s = this._sector(b.x, b.z), r = (n) => hash2(i * 7 + n, n * 13 + 5), seed = r(1), F = Buildings.front(b), fr = FACE[F], y0 = b.y0, col = new THREE.Color(b.color), trim = col.clone().multiplyScalar(0.72).getHex(); let style, gH = 0;
    if (b.facade === 'office') { style = b.h > 60 ? (r(2) < 0.7 ? 0 : 2) : b.h < 12 ? 2 : [0, 1, 2][Math.floor(r(2) * 3)]; gH = b.h < 12 ? b.h : 4.3; }
    else if (b.facade === 'apartment') { style = b.h < 6 ? 3 : r(2) < 0.62 ? 3 : r(2) < 0.8 ? 1 : 4; gH = 4.2; }
    else if (b.facade === 'warehouse') style = 6; else style = b.color === 0xf7f1e3 ? 7 : b.color === BRICK || (r(2) < 0.12 && b.h > 5) ? 4 : 5;
    if (gH && b.h - gH < 2.4) gH = b.h; const c = style === 0 ? GLASS[Math.floor(r(3) * GLASS.length)] : style === 1 || style === 2 ? GREY[Math.floor(r(3) * GREY.length)] : b.color; b.style = style;
    if (style <= 2 && b.h > 34) { // torre com recuo no topo, coroamento e antena
      const lo = gH + Math.round((b.h * (0.55 + r(4) * 0.25) - gH) / 3.6) * 3.6, k = 0.74 + r(5) * 0.14, ox = (r(6) - 0.5) * b.w * (1 - k), oz = (r(7) - 0.5) * b.d * (1 - k); this._wall(s, b.x, y0, b.z, b.w, lo, b.d, c, style, seed, gH, fr); this._wall(s, b.x + ox, y0 + lo, b.z + oz, b.w * k, b.h - lo, b.d * k, c, style, seed + 0.01, 0, fr);
      this._parapet(s, b.x, y0 + lo, b.z, b.w, b.d, trim, 0.9); this._parapet(s, b.x + ox, y0 + b.h, b.z + oz, b.w * k, b.d * k, trim, 1.4); this._box(s, b.x + ox, y0 + b.h, b.z + oz, b.w * k * 0.5, 3.2, b.d * k * 0.45, 0x8b9094); this._tube(s, b.x + ox, y0 + b.h + 3.2, b.z + oz, 0.14, 8 + r(8) * 9, 0xb33a2e); (this.beacons ||= []).push([b.x + ox, y0 + b.h + 11.5 + r(8) * 9, b.z + oz]);
    } else {
      this._wall(s, b.x, y0, b.z, b.w, b.h, b.d, c, style, seed, gH, fr);
      if (b.roof !== 'gable' && b.h > 3.4) this._parapet(s, b.x, y0 + b.h, b.z, b.w, b.d, style === 6 ? 0x7d8790 : trim, style === 6 ? 0.5 : 0.85);
    }
    // equipamentos do telhado
    if (b.roof !== 'gable' && style !== 7) {
      if (style >= 3 && style <= 5 && b.w > 5) { const tx = b.x + (r(9) - 0.5) * b.w * 0.5, tz = b.z + (r(10) - 0.5) * b.d * 0.5; for (const [ox, oz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) this._box(s, tx + ox, y0 + b.h, tz + oz, 0.12, 0.7, 0.12, 0x8d8579); this._tube(s, tx, y0 + b.h + 0.7, tz, 0.85, 1.35, 0x2f6fb0); }
      const n = Math.min(6, Math.floor((b.w * b.d) / 130)); for (let k = 0; k < n && b.h < 34; k++) { const x = b.x + (r(20 + k) - 0.5) * (b.w - 3), z = b.z + (r(30 + k) - 0.5) * (b.d - 3); this._box(s, x, y0 + b.h, z, 1.6, 1.1, 1.2, 0xa9adb0); this._tube(s, x, y0 + b.h + 1.1, z, 0.42, 0.08, 0x35383b); }
    }
    this._facadeProps(s, b, style, gH, F, r, trim);
  }

  _parapet(s, x, y, z, w, d, c, h) { const t = 0.28; this._box(s, x, y, z - d / 2 + t / 2, w, h, t, c); this._box(s, x, y, z + d / 2 - t / 2, w, h, t, c); this._box(s, x - w / 2 + t / 2, y, z, t, h, d - t * 2, c); this._box(s, x + w / 2 - t / 2, y, z, t, h, d - t * 2, c); }

  /** Sacadas, toldos, marquises e condensadoras nas fachadas de reboco e tijolo. */
  _facadeProps(s, b, style, gH, F, r, trim) {
    const sides = [['S', 0, 1, b.w], ['N', 0, -1, b.w], ['E', 1, 0, b.d], ['W', -1, 0, b.d]], awn = [0xb23a2e, 0x1f6f5c, 0x23508e, 0xd59a2a, 0x7a2f55];
    const T = (x, y, z, w, h, d, color, ry) => this._tiny({ x, y, z, w, h, d, color, ry });
    for (const [k, nx, nz, W] of sides) {
      const half = nx ? b.w / 2 : b.d / 2, tx = nz, tz = -nx, at = (u, y, o) => [b.x + nx * (half + o) + tx * (u - W / 2), b.y0 + y, b.z + nz * (half + o) + tz * (u - W / 2)], ry = Math.atan2(nx, nz);
      if (gH > 0 && gH < b.h && style !== 0) { const [x, y, z] = at(W / 2, gH - 0.12, 0.35); T(x, y, z, W, 0.14, 0.7, trim, ry); }
      if (gH > 0 && gH < 5 && style > 2) { const n = Math.max(1, Math.round(W / 4.4)), tw = W / n; for (let c = 0; c < n; c++) if (r(40 + c + k.charCodeAt(0)) < 0.4) { const [x, y, z] = at((c + 0.5) * tw, 2.72, 0.62); this._tiny({ x, y, z, w: tw - 0.7, h: 0.05, d: 1.35, color: awn[Math.floor(r(60 + c) * 5)], ry, rx: 0.32 }); } }
      if ((style === 3 || style === 4 || style === 5) && b.h > 5.5) { // sacada sob cada porta-balcão e ar-condicionado sob algumas janelas
        const TW = style === 5 ? 3.1 : 3.5, n = Math.max(1, Math.floor(W / TW + 0.5)), tw = W / n, base = gH, fh = (b.h - base) / Math.max(1, Math.floor((b.h - base) / 3 + 0.5)), fl = Math.round((b.h - base) / fh), seed3 = Math.floor(hash2(b.idx * 7 + 1, 18) * 3);
        for (let f = style === 5 && !gH ? 1 : 0; f < Math.min(fl, 8); f++) for (let c = 0; c < n; c++) {
          const sac = style < 5 && n > 2 && (c + seed3) % 3 === 0; if (sac) { const [x, y, z] = at((c + 0.5) * tw, base + f * fh, 0.55); T(x, y, z, 2.7, 0.12, 1.1, trim, ry); const [x2, , z2] = at((c + 0.5) * tw, 0, 1.06); T(x2, y + 0.12, z2, 2.7, 0.95, 0.05, style === 4 ? 0x2c2f33 : 0xdfe3e4, ry); }
          else if (hash2(b.idx * 31 + f * 7 + c, k.charCodeAt(0)) < 0.16) { const [x, y, z] = at((c + 0.5) * tw + 0.4, base + f * fh + 0.45, 0.2); T(x, y, z, 0.8, 0.55, 0.34, 0xd9dcdb, ry); }
        }
      }
    }
  }

  build(list, colorArr, normalArr, plain) {
    list.forEach((b, i) => { b.idx = i; this.add(b, i); }); this.mat = this._material(colorArr, normalArr); this.detailMat = plain;
    const cube = new THREE.BoxGeometry(1, 1, 1); cube.translate(0, 0.5, 0); { const ix = cube.index.array; cube.setIndex([...ix.slice(0, 18), ...ix.slice(24)]); } // sem a face de baixo
    const tube = new THREE.CylinderGeometry(0.5, 0.5, 1, 7); tube.translate(0, 0.5, 0); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
    const inst = (geo, mat, arr, cast) => { const im = new THREE.InstancedMesh(geo, mat, arr.length); arr.forEach((o, k) => { q.setFromEuler(e.set(o.rx || 0, o.ry || 0, 0)); im.setMatrixAt(k, m.compose(p.set(o.x, o.y, o.z), q, sc.set(o.w, o.h, o.d))); im.setColorAt(k, col.set(o.color)); }); im.castShadow = cast; im.receiveShadow = true; im.computeBoundingSphere(); im.matrixAutoUpdate = false; this.group.add(im); return im; };
    for (const s of this.sectors.values()) {
      if (s.walls.length) { const g = cube.clone(), size = new Float32Array(s.walls.length * 3), info = new Float32Array(s.walls.length * 4); s.walls.forEach((w, k) => { size.set([w.w, w.h, w.d], k * 3); info.set([w.style, w.seed, w.gH, w.front], k * 4); }); g.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 3)); g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 4)); s.wallMesh = inst(g, this.mat, s.walls, true); s.wallMesh.name = 'Fachadas'; }
      s.detail = []; if (s.boxes.length) s.detail.push(inst(cube, plain, s.boxes, false)); if (s.tubes.length) s.detail.push(inst(tube, plain, s.tubes, false)); s.count = [s.walls.length, s.boxes.length, s.tubes.length]; s.walls = s.boxes = s.tubes = null;
    }
    this.near = [...this.fine.values()].map((f) => ({ x: f.x, z: f.z, m: inst(cube, plain, f.L, false) })); this.fine = null; this._beaconMesh(); this.applyQuality();
  }

  /** Luzes vermelhas piscando no topo das torres. */
  _beaconMesh() {
    if (!this.beacons?.length) return; const g = new THREE.SphereGeometry(0.35, 8, 6), im = new THREE.InstancedMesh(g, (this.beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a })), this.beacons.length), m = new THREE.Matrix4(); this.beacons.forEach((b, i) => im.setMatrixAt(i, m.makeTranslation(...b))); im.computeBoundingSphere(); this.group.add(im); this.beaconMesh = im;
  }

  applyQuality() { const on = this.settings.preset.interiors > 0; if (!this.mat || !!this.mat.defines.FAC_ROOMS === on) return; if (on) this.mat.defines.FAC_ROOMS = ''; else delete this.mat.defines.FAC_ROOMS; this.mat.needsUpdate = true; }

  update(cam, night, t) {
    const D = this.settings.detailDistance + SECTOR * 0.7; for (const s of this.sectors.values()) { const v = (s.x - cam.x) ** 2 + (s.z - cam.z) ** 2 < D * D; for (const d of s.detail) d.visible = v; }
    const N = Math.min(190, this.settings.detailDistance * 0.5) + FINE * 0.7; for (const f of this.near) f.m.visible = (f.x - cam.x) ** 2 + (f.z - cam.z) ** 2 < N * N;
    if (this.beaconMesh) { this.beaconMesh.visible = night > 0.2; this.beaconMat.color.setRGB(0.2 + 5 * Math.max(0, Math.sin(t * 2.6)) ** 3, 0.03, 0.02); }
  }
}
