/**
 * CarGround — o que cada carro faz com o chão embaixo e em volta dele:
 *  - sombra de contato: escurece o asfalto sob a carroceria e sob cada pneu (o sol não chega ali);
 *  - rastro das lanternas e dos faróis: o risco de luz que corre pelo asfalto na direção de quem olha;
 *  - poça de luz: a lanterna e o farol clareiam o chão perto deles;
 *  - facho do carro dirigido no asfalto molhado: a água escurece a pista e engole a luz difusa do farol;
 *    este desenho devolve os dois fachos ao chão, na medida em que a pista espelha.
 * São dois desenhos por quadro para todos os carros, então funciona também no celular.
 */
import * as THREE from 'three';
import { STREET } from './worldLight.js';
import { NOISE_GLSL } from './groundShader.js';
import { lampColor } from '../vehicles/lamps.js';

const NEAR = 110, quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]); return g; };
const inst = (g, name, n, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };

export class CarGround {
  constructor(scene, max = 40) {
    this.max = max; this.L = max * 4; this.list = [];
    // ---- sombra de contato
    const g = quad(); this.a0 = inst(g, 'aX', max, 4); this.a1 = inst(g, 'aY', max, 4); this.a2 = inst(g, 'aZ', max, 4); this.aS = inst(g, 'aS', max, 4); this.aW = inst(g, 'aW', max, 4); g.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: `attribute vec4 aX, aY, aZ, aS, aW; varying vec2 vP; varying vec4 vS, vW; varying float vD;
        void main(){ vec2 h = aS.xy + 0.9 + aS.z; vP = position.xz * h; vS = aS; vW = aW; vec3 w = aX.xyz * vP.x + aZ.xyz * vP.y + vec3(aX.w, aY.w, aZ.w); vec4 v = viewMatrix * vec4(w, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 vP; varying vec4 vS, vW; varying float vD;
        float er(float x){ float a = abs(x), t = 1.0 + a * (0.278393 + a * (0.230389 + a * (0.000972 + a * 0.078108))); t *= t; return sign(x) * (1.0 - 1.0 / (t * t)); }
        float bx(float x, float h, float s){ return 0.5 * (er((x + h) / s) - er((x - h) / s)); }
        void main(){
          float lift = vS.z, s = 0.2 + lift * 0.8, body = bx(vP.x, vS.x * 0.94, s) * bx(vP.y, vS.y * 0.96, s * 1.2) * vS.w / (1.0 + lift * 2.6), wh = 0.0;
          if (lift < 0.12) for (int i = 0; i < 4; i++) { vec2 c = vec2(i < 2 ? vW.x : -vW.x, (i == 0 || i == 2) ? vW.y : -vW.y), d = (vP - c) / vec2(vW.z, vW.w); wh += exp(-dot(d, d)); }
          float a = 1.0 - (1.0 - body) * (1.0 - min(wh, 1.0) * 0.6); a *= 1.0 - smoothstep(${(NEAR * 0.6).toFixed(1)}, ${NEAR.toFixed(1)}, vD); if (a < 0.004) discard; gl_FragColor = vec4(0.004, 0.005, 0.008, a); }` });
    this.shadow = new THREE.Mesh(g, mat); this.shadow.frustumCulled = false; this.shadow.renderOrder = 1; this.shadow.name = 'sombra-contato'; scene.add(this.shadow);
    // ---- luz no asfalto
    const h = quad(); this.b0 = inst(h, 'aL', this.L, 4); this.b1 = inst(h, 'aC', this.L, 4); this.b2 = inst(h, 'aD', this.L, 4); this.b3 = inst(h, 'aN', this.L, 2); h.instanceCount = 0;
    this.uni = { uGloss: { value: 0.3 }, uStreet: STREET };
    const lm = new THREE.ShaderMaterial({ uniforms: this.uni, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      // aL: lanterna (xyz) e altura; aC: cor e meia distância entre as duas; aD: direção para onde a luz sai (xz), tipo (0 rastro, 1 poça, 2 facho) e alcance; aN: inclinação do chão
      vertexShader: `attribute vec4 aL, aC, aD; attribute vec2 aN; uniform float uGloss; varying vec3 vC; varying vec4 vQ; varying vec2 vG; varying float vH; varying float vKind;
        void main(){ vC = aC.rgb; vKind = aD.z; float g = aL.y - aL.w; vec2 p;
          if (aD.z < 0.5) { vec2 to = cameraPosition.xz - aL.xz; float D = max(length(to), 0.01), H = max(cameraPosition.y - g, 0.05); vec2 d = to / D, n = vec2(-d.y, d.x); float mir = D * aL.w / (H + aL.w), len = min(mir * 2.6 + 1.2, D * 0.96), t = position.z * 0.5 + 0.5, x = mix(-0.25, len, t), side = position.x * (aC.w + 0.35 + 0.09 * x);
            p = aL.xz + d * x + n * side; float c = (H + aL.w) / length(vec2(D, H + aL.w)), fr = 0.05 + 0.95 * pow(max(1.0 - c, 0.0), 4.0); vQ = vec4(side, x, mir, 0.09 + (0.075 - 0.045 * uGloss) * x); vH = aC.w; vC *= fr * smoothstep(0.0, 0.45, dot(d, aD.xy)) * ( 1.0 - smoothstep( 45.0, 90.0, D ) ); }
          else if (aD.z > 1.5) { vec2 n = vec2(-aD.y, aD.x); float t = position.z * 0.5 + 0.5, f = aD.w * t, sd = position.x * (aC.w + 1.0 + 0.4 * f); p = aL.xz + aD.xy * f + n * sd; vQ = vec4(sd, f, t, 0.0); vH = aC.w; }
          else { vec2 n = vec2(-aD.y, aD.x); p = aL.xz + aD.xy * (aD.w * (0.42 + position.z)) + n * position.x * (aC.w * 1.6 + aD.w * 0.42); vQ = vec4(position.x, position.z, 0.0, 0.0); vH = 0.0; }
          vG = p; vec2 q = p - aL.xz; vec4 v = viewMatrix * vec4(p.x, g + dot(aN, q) + 0.05, p.y, 1.0); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform float uGloss; varying vec3 vC; varying vec4 vQ; varying vec2 vG; varying float vH; varying float vKind;\n${NOISE_GLSL}
        void main(){ float a; if (vKind < 0.5) { float s = vQ.w, l = (vQ.x - vH) / s, r = (vQ.x + vH) / s, e = (vQ.y - vQ.z) / (vQ.z * 0.62 + 0.5); a = (exp(-l * l) + exp(-r * r)) * exp(-e * e) * smoothstep(-0.2, 0.1, vQ.y); a *= mix(0.45 + 0.9 * gnoise(vG * vec2(9.0, 9.0)) * gnoise(vG * 2.3), 1.0, uGloss) / (1.0 + 7.0 * s); }
          else if (vKind > 1.5) { float f = vQ.y, s = 0.42 + 0.115 * f, l = (vQ.x - vH) / s, r = (vQ.x + vH) / s, w = vQ.x / (1.0 + 0.27 * f), u = 1.0 - vQ.z; a = (exp(-l * l) + exp(-r * r) + 0.55 * exp(-w * w)) * smoothstep(0.4, 5.0, f) * u * u * (0.62 + 0.55 * gnoise(vG * vec2(11.0, 11.0))); }
          else { float r = dot(vQ.xy, vQ.xy); a = max(0.0, 1.0 - r); a = a * a * (0.7 + 0.5 * gnoise(vG * 14.0)); }
          if (a < 0.003) discard; gl_FragColor = vec4(vC * a, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.light = new THREE.Mesh(h, lm); this.light.frustumCulled = false; this.light.renderOrder = 2; this.light.name = 'luz-no-asfalto'; scene.add(this.light);
  }

  /** cars: veículos; dark: 0 (dia) a 1 (noite, túnel); current: carro do jogador, que já tem o facho de verdade. */
  update(cars, cam, { dark = 1, wet = 0, mirror = 0, tunnel = 0, current = null, stage = false } = {}) {
    const L = this.list; L.length = 0; for (const v of cars) { if (!v.object.visible) continue; const d = Math.hypot(v.pos.x - cam.x, v.pos.z - cam.z); if (stage || d < NEAR) L.push([d, v]); } if (L.length > this.max) { L.sort((a, b) => a[0] - b[0]); L.length = this.max; }
    let n = 0, k = 0; const X = this.a0.array, Y = this.a1.array, Z = this.a2.array, S = this.aS.array, W = this.aW.array, bL = this.b0.array, bC = this.b1.array, bD = this.b2.array, bN = this.b3.array; this.uni.uGloss.value = Math.max(wet, mirror * 0.75);
    const put = (x, y, z, h, r, g, b, half, dx, dz, kind, len, nx, nz) => { if (k >= this.L) return; bL.set([x, y, z, h], k * 4); bC.set([r, g, b, half], k * 4); bD.set([dx, dz, kind, len], k * 4); bN.set([nx, nz], k * 2); k++; };
    for (const [, v] of L) {
      const o = v.object, s = v.spec, m = (o.updateMatrixWorld(), o.matrixWorld.elements), moto = s.style === 'moto', P = v.phys, ground = stage ? 0 : P ? P.gy : m[13], lift = Math.max(0, m[13] - ground), i = n * 4, flat = lift > 0.05;
      X.set([m[0], flat ? 0 : m[1], m[2], m[12]], i); Y.set([m[4], m[5], m[6], ground + 0.034], i); Z.set([m[8], flat ? 0 : m[9], m[10], m[14]], i); S.set([moto ? 0.16 : s.W / 2, s.L / 2, lift, moto ? 0.45 : s.clearance > 0.3 ? 0.62 : 0.8], i); W.set([moto ? 0 : s.track / 2, s.wheelBase / 2, (s.tireW || 0.22) * 0.75, s.wheelR * 0.62], i); n++;
      // lanternas e faróis
      const U = v.model.u?.uL?.value; if (!U || lift > 0.3 || v.model.level > 2) continue; const q = v.model.pose, head = U.x, tail = Math.min(1.6, U.y), K = dark * 0.94 + 0.06, C = m[8], D = m[10], hy = Math.min(0.95, s.H * 0.53) + (q?.y || 0), nx = -m[4] / Math.max(0.3, m[5]), nz = -m[6] / Math.max(0.3, m[5]), hw = moto ? 0 : s.W * 0.36, z0 = s.L / 2 - 0.06, dim = v.model.u.uTail?.value ?? 1;
      if (tail > 0.02) { const x = m[12] - C * z0, z = m[14] - D * z0, e = tail * K * (0.3 + 0.7 * dim), y = ground + nx * (x - m[12]) + nz * (z - m[14]) + hy; { const g = 1 + 0.7 * mirror + 0.8 * tunnel; put(x, y, z, hy, 1.15 * g * e, 0.026 * g * e, 0.022 * g * e, hw, -C, -D, 0, 0, nx, nz); } put(x, y, z, hy, 0.06 * e * dark, 0.002 * e, 0.0018 * e, hw, -C, -D, 1, 2.6, nx, nz); }
      if (head > 0.02) { const x = m[12] + C * z0, z = m[14] + D * z0, c = lampColor(s, v.mods?.headTint).beam, e = head * K * (1 + 0.5 * (v.model.lights?.high || 0)), y = ground + nx * (x - m[12]) + nz * (z - m[14]) + hy; put(x, y, z, hy, 3 * e * c[0], 3 * e * c[1], 3 * e * c[2], hw, C, D, 0, 0, nx, nz); if (v === current) { const w = this.uni.uGloss.value * dark * e; if (w > 0.03) put(x, y, z, hy, 0.7 * w * c[0], 0.7 * w * c[1], 0.7 * w * c[2], hw, C, D, 2, 30 + 16 * (v.model.lights?.high || 0), nx, nz); } else if (dark > 0.15) put(x, y, z, hy, 0.11 * e * c[0], 0.11 * e * c[1], 0.11 * e * c[2], hw, C, D, 1, 9, nx, nz); }
    }
    this.shadow.geometry.instanceCount = n; this.shadow.visible = n > 0; this.light.geometry.instanceCount = k; this.light.visible = k > 0;
    for (const a of [this.a0, this.a1, this.a2, this.aS, this.aW]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = n > 0; } for (const a of [this.b0, this.b1, this.b2, this.b3]) { a.clearUpdateRanges(); a.addUpdateRange(0, k * a.itemSize); a.needsUpdate = k > 0; }
  }
}
