/**
 * CityLights — a noite da Cidade WiseTech em poucas chamadas de desenho:
 *  - halo de luz em cada poste e letreiro (faz o papel do bloom nos aparelhos simples);
 *  - risco de luz no asfalto, no ponto exato em que a rua refletiria aquela lâmpada (quando não há reflexo planar);
 *  - letreiros de neon verticais nas fachadas e contorno iluminado no topo das torres.
 *
 * Nada disso ilumina de verdade: a luz no chão vem do mapa de postes (worldLight). Por isso milhares de luzes custam
 * poucos triângulos e nenhuma lâmpada a mais no cálculo.
 */
import * as THREE from 'three';
import { splitInstances } from './WorldCull.js';
import { Buildings } from './Buildings.js';
import { groundHeight } from './CityLayout.js';
import { hash2 } from '../core/MathUtils.js';
import { PLANAR } from '../render/worldLight.js';
import { textureScale } from '../render/assets.js';

const WARM = [1, 0.62, 0.26], COOL = [0.86, 0.92, 1];
/** Letreiros: texto e cor do tubo. Nomes genéricos, sem marcas. */
const NEON = [['HOTEL', '#ff3d7f'], ['BAR', '#ffb02e'], ['24H', '#28e0ff'], ['PIZZA', '#ff4a30'], ['CINE', '#b26bff'], ['KARAOKÊ', '#ff5ad1'], ['FARMÁCIA', '#39ff8c'], ['PNEUS', '#ffe04a']];
const CROWN = [0x28c8ff, 0xff3da0, 0xffa030, 0x8a6bff, 0xdfeaff, 0x30ffb0];

function neonAtlas(aniso) {
  const n = NEON.length, W = 128, H = 640, k = textureScale(), c = document.createElement('canvas'); c.width = W * n * k; c.height = H * k; const g = c.getContext('2d'); g.scale(k, k); g.textAlign = 'center'; g.textBaseline = 'middle';
  NEON.forEach(([t, col], i) => {
    const x = i * W; g.fillStyle = '#0b0c12'; g.fillRect(x, 0, W, H); g.shadowColor = col; g.strokeStyle = col; g.lineWidth = 6; g.shadowBlur = 18; g.strokeRect(x + 14, 14, W - 28, H - 28);
    const L = [...t], step = Math.min(118, (H - 90) / L.length), size = Math.min(104, step * 1.02); g.font = `700 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`; L.forEach((ch, k) => { const y = H / 2 + (k - (L.length - 1) / 2) * step; g.shadowBlur = 24; g.fillStyle = col; g.fillText(ch, x + W / 2, y); g.shadowBlur = 6; g.fillStyle = '#fff'; g.globalAlpha = 0.72; g.fillText(ch, x + W / 2, y); g.globalAlpha = 1; });
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}

const HEAD = 'attribute vec4 aPos; attribute vec4 aCol; uniform float uK; uniform float uFar; varying vec3 vC; varying vec2 vQ;';

export class CityLights {
  constructor(root, layout, settings) { this.root = root; this.settings = settings; this.uK = { value: 0 }; this.uFar = { value: 600 }; this.uS = { value: 0 }; this.day = { value: 0.2 }; const src = this._lamps(layout.lamps); for (const f of layout.floods || []) src.push({ x: f.x, y: f.y, z: f.z, g: 0.05, c: COOL, s: 1.5, soft: 0.6 }); this._neon(layout.buildings, src); this._glow(src); this.update(0, 600); }

  _lamps(lamps) {
    return lamps.map((l) => { const a = l.tall ? 2.6 : 1.8, n = Math.hypot(...l.dir) || 1, x = l.x + (l.dir[0] / n) * a, z = l.z + (l.dir[1] / n) * a, y = l.y ?? groundHeight(l.x, l.z), city = l.y == null && Math.abs(l.x) < 620 && Math.abs(l.z) < 620; return { x, y: y + (l.tall ? 9.7 : 6.7), z, g: city ? 0.05 : y + 0.05, c: l.tall ? COOL : WARM, s: l.tall ? 1.25 : 1 }; });
  }

  /** Letreiros na fachada que dá para a rua e fios de luz no topo das torres. */
  _neon(list, src) {
    const blades = [], edges = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    list.forEach((b, i) => {
      if (Math.abs(b.x) > 500 || Math.abs(b.z) > 500 || b.rotY) return; const r = (n) => hash2(i * 11 + n, n * 5 + 2), tower = b.facade === 'office' && b.h > 34;
      if (b.h > 8 && b.facade !== 'warehouse' && r(1) < 0.42) {
        const F = Buildings.front(b), nx = F === 'E' ? 1 : F === 'W' ? -1 : 0, nz = F === 'S' ? 1 : F === 'N' ? -1 : 0, W = nx ? b.d : b.w, h = Math.min(6.2, b.h - 4.9), u = (r(2) < 0.5 ? -1 : 1) * (W / 2 - 1.2), off = (nx ? b.w : b.d) / 2 + 0.75;
        const k = Math.floor(r(3) * NEON.length); blades.push({ k, x: b.x + nx * off + (nz ? u : 0), y: b.y0 + 4.7 + h / 2, z: b.z + nz * off + (nx ? u : 0), h, ry: Math.atan2(nx, nz) }); const B = blades[blades.length - 1]; col.set(NEON[k][1]); src.push({ x: B.x + nx * 0.4, y: B.y, z: B.z + nz * 0.4, g: 0.05, c: [col.r, col.g, col.b], s: 1.9, soft: 0.5 });
      }
      if (tower && r(4) < 0.75) { const y = b.y0 + b.h * (r(5) < 0.5 ? 0.985 : 0.55), c = CROWN[Math.floor(r(6) * CROWN.length)], k = y > b.y0 + b.h * 0.9 ? 0.8 : 1, w = b.w * k + 0.3, d = b.d * k + 0.3; for (const sg of [-1, 1]) edges.push([b.x, y, b.z + (sg * d) / 2, w, 0.35, 0.18, c], [b.x + (sg * w) / 2, y, b.z, 0.18, 0.35, d, c]); }
    });
    const quad = new THREE.BufferGeometry(), P = [], U = [], I = []; for (const sg of [1, -1]) { const o = P.length / 3; for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { P.push(sg * 0.09, b, -a * sg); U.push(a + 0.5, b + 0.5); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); } // duas faces
    quad.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); quad.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); quad.setIndex(I); const N = NEON.length, day = this.day;
    this.sign = new THREE.MeshBasicMaterial({ map: neonAtlas(4) }); this.sign.onBeforeCompile = (x) => { x.uniforms.uDayK = day; x.vertexShader = x.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.x = (vMapUv.x + aK) / ${N}.0;`); x.fragmentShader = x.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDayK;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= uDayK;'); };
    const by = new Map(); for (const b of blades) { const key = `${Math.floor(b.x / 240)},${Math.floor(b.z / 240)}`; (by.get(key) || by.set(key, []).get(key)).push(b); }
    for (const L of by.values()) { const g = quad.clone(), im = new THREE.InstancedMesh(g, this.sign, L.length); g.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(L.map((b) => b.k)), 1)); L.forEach((b, i) => im.setMatrixAt(i, m.compose(p.set(b.x, b.y, b.z), q.setFromAxisAngle(up, b.ry), s.set(1, b.h, 1.25)))); im.computeBoundingSphere(); im.matrixAutoUpdate = false; im.name = 'Neon'; im.userData.cull = { far: 2 }; this.root.add(im); }
    this.edge = new THREE.MeshBasicMaterial({ color: 0xffffff }); const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.edge, edges.length); edges.forEach((e, i) => { im.setMatrixAt(i, m.compose(p.set(e[0], e[1], e[2]), q.identity(), s.set(e[3], e[4], e[5]))); im.setColorAt(i, col.set(e[6])); });
    this.edges = splitInstances(im, 300, { far: 40 }); for (const e of this.edges) { e.name = 'Neon'; this.root.add(e); }
  }

  /** Halo e risco no asfalto usam os mesmos dados: posição + chão, cor + tamanho. */
  _glow(src) {
    const n = src.length, pos = new Float32Array(n * 4), col = new Float32Array(n * 4); src.forEach((o, i) => { pos.set([o.x, o.y, o.z, o.g], i * 4); const k = o.soft || 1; col.set([o.c[0] * k, o.c[1] * k, o.c[2] * k, o.s], i * 4); });
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; g.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 4));
    const mat = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({ uniforms: { uFar: this.uFar, ...uniforms }, vertexShader, fragmentShader, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }), add = (M, order) => { const o = new THREE.Mesh(g, M); o.frustumCulled = false; o.renderOrder = order; o.name = 'Brilho'; this.root.add(o); return o; };
    this.halo = add(mat({ uK: this.uK }, `${HEAD}
      void main(){ vQ = position.xy; vec4 mv = viewMatrix * vec4(aPos.xyz, 1.0); float d = -mv.z, f = ( 1.0 - smoothstep( uFar * 0.3, uFar * 0.7, d ) ); if (d < 1.0 || f <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vC = aCol.rgb * uK * f; mv.xyz *= 1.0 - 0.7 / d; mv.xy += position.xy * aCol.a * (0.75 + d * 0.011); gl_Position = projectionMatrix * mv; }`,
      'varying vec3 vC; varying vec2 vQ; void main(){ float r = length(vQ); if (r > 1.0) discard; float a = 1.0 - r; gl_FragColor = vec4(vC * (a * a * a * 0.55 + exp(-r * r * 46.0) * 1.3), 1.0); }'), 6);
    this.streak = add(mat({ uK: this.uS }, `${HEAD}
      void main(){ vQ = position.xy; vec2 L = aPos.xz - cameraPosition.xz; float D = length(L), hc = cameraPosition.y - aPos.w, hl = aPos.y - aPos.w, f = ( 1.0 - smoothstep( 90.0, min(uFar, 260.0), D ) ); if (hc < 0.2 || D < 2.0 || f <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec2 u = L / D; float at = D * hc / (hc + hl), len = 0.8 + at * 0.34, gr = (hc + hl) / D; vC = aCol.rgb * uK * f * mix(1.0, 0.3, smoothstep(0.12, 0.9, gr));
        vec2 P = cameraPosition.xz + u * (at - len * 0.25 + position.y * len) + vec2(-u.y, u.x) * position.x * (0.2 + at * 0.018) * aCol.a; gl_Position = projectionMatrix * viewMatrix * vec4(P.x, aPos.w + 0.03, P.y, 1.0); gl_Position.z -= 0.0004 * gl_Position.w; }`,
      'varying vec3 vC; varying vec2 vQ; void main(){ float x = 1.0 - vQ.x * vQ.x, y = 1.0 - abs(vQ.y); gl_FragColor = vec4(vC * x * x * y * y, 1.0); }'), 4);
  }

  /** on: 0 (dia) a 1 (noite); rain: quanto a rua está molhada (seca, o risco no asfalto nem é desenhado). Com bloom ligado, o halo fica mais fraco para não somar demais. */
  update(on, far, rain = 0) {
    const S = this.settings, bloom = S.effect('bloom') && S.preset.post; this.uK.value = S.light(on * (bloom ? 0.4 : 0.95), 0.2); this.uFar.value = far; const wet = S.data.streets === 'realista' ? rain : 1; this.uS.value = PLANAR.reflEnabled.value ? 0 : S.light(on * 0.42 * wet, 0.4);
    this.halo.visible = on > 0.02; this.streak.visible = this.uS.value > 0.01; this.day.value = 0.16 + S.light(on * (bloom ? 2.2 : 1.5), 0.4); this.edge.color.setScalar(S.light(bloom ? 2.4 : 1.25, 0.35)); for (const e of this.edges) e.visible = on > 0.1;
  }
}
