/**
 * LampGlow — o brilho em volta de cada farol, lanterna, luz de freio e seta: o clarão que o olho vê à noite.
 * Um quadradinho virado para a câmera por luz, todos no mesmo desenho, então funciona também na qualidade
 * baixa, que não tem o brilho do pós-processamento. De longe, os carros viram pontos de luz na avenida.
 */
import * as THREE from 'three';
import { lampColor } from '../vehicles/lamps.js';

const RED = [1, 0.035, 0.02], AMBER = [1, 0.36, 0.02], WHITE = [0.95, 0.97, 1];

export class LampGlow {
  constructor(scene, max = 120) {
    this.max = max; const g = (this.geo = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
    const inst = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.a = inst('aP'); this.b = inst('aK');
    this.uni = { uFar: { value: 600 }, uSoft: { value: 0 } };
    const m = new THREE.ShaderMaterial({ uniforms: this.uni, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      // aP: posição e tamanho; aK: cor e risco horizontal (o farol risca, a lanterna não)
      vertexShader: `attribute vec4 aP, aK; uniform float uFar, uSoft; varying vec2 vQ; varying vec3 vC; varying float vS;
        void main(){ vec4 v = viewMatrix * vec4(aP.xyz, 1.0); float D = max(-v.z, 0.1), s = aP.w * (0.55 + 0.45 * min(D / 9.0, 1.0)) * (1.0 + 0.6 * uSoft) + D * 0.0042; vQ = position.xy; vS = aK.w; vC = aK.rgb * ( 1.0 - smoothstep( uFar * 0.35, uFar, D ) ) * smoothstep(0.7, 2.6, D);
          v.xyz *= 1.0 - min(0.22, D * 0.5) / D; v.xy += position.xy * s * vec2(1.0 + aK.w, 1.0); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform float uSoft; varying vec2 vQ; varying vec3 vC; varying float vS;
        void main(){ vec2 q = vQ * vec2(1.0 + vS, 1.0); float r2 = dot(q, q), e = max(0.0, 1.0 - dot(vQ, vQ)); float a = (1.5 * exp(-r2 * 26.0) + (0.2 + 0.1 * uSoft) * exp(-r2 * 5.0)) * e + vS * 0.3 * exp(-abs(vQ.y) * 34.0) * e * e * exp(-abs(vQ.x) * 2.6);
          if (a < 0.002) discard; gl_FragColor = vec4(vC * a, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.name = 'brilho-das-luzes'; scene.add(this.mesh);
  }

  /** cars: veículos; cam: posição da câmera; dark: 0 dia, 1 noite; soft: chuva e neblina (0 a 1); bloom: o pós-processamento já espalha a luz; k: força escolhida nas Configurações. */
  update(cars, cam, { dark = 1, soft = 0, bloom = false, far = 600, inside = null, k = 1 } = {}) {
    let n = 0; const A = this.a.array, B = this.b.array, G = (0.16 + 0.84 * dark) * (bloom ? 0.62 : 1) * k; this.uni.uFar.value = far; this.uni.uSoft.value = soft;
    const put = (m, p, sx, oy, size, c, k, streak) => { if (n >= this.max) return; const x = p[0] * sx, y = p[1] + oy, z = p[2], i = n++ * 4; A[i] = m[0] * x + m[4] * y + m[8] * z + m[12]; A[i + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; A[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; A[i + 3] = size; B[i] = c[0] * k; B[i + 1] = c[1] * k; B[i + 2] = c[2] * k; B[i + 3] = streak; };
    for (const v of cars) {
      const M = v.model, U = M.lights; if (!v.object.visible || M.level > 2 || v === inside || !(U.head || U.brake || U.left || U.right || U.reverse)) continue; const dx = cam.x - v.pos.x, dz = cam.z - v.pos.z, D = Math.hypot(dx, dz) || 1; if (D > far) continue;
      const o = v.object, P = M.lamps, moto = M.moto; if (D > 100) o.updateWorldMatrix(false, false); const m = o.matrixWorld.elements, f = (dx * m[8] + dz * m[10]) / D, oy = M.pose.y + M.lowerOffset, front = f > 0, on = Math.min(1, Math.max(0, Math.abs(f) * 1.35 - 0.12)); if (on <= 0) continue; const dim = M.u.uTail.value;
      const both = (p, size, c, k, s) => { put(m, p, 1, oy, size, c, k, s); if (!moto) put(m, p, -1, oy, size, c, k, s); };
      if (front) { if (U.head > 0.02) both(P.head, 0.5 + 0.55 * (U.high || 0), lampColor(v.spec, v.mods?.headTint).glass, U.head * G * on * on * (2.1 + 2.4 * (U.high || 0)), 1.6); }
      else { if (U.brake > 0.02) both(P.tail, 0.42 + 0.3 * U.brake, RED, Math.min(1.3, U.brake) * G * on * (0.3 + 0.7 * dim) * 2.6, 0.3); if (U.reverse) both([P.tail[0] * 0.75, P.tail[1], P.tail[2]], 0.3, WHITE, 0.8 * G * on, 0); }
      const sg = front ? P.sigF || P.head : P.sigR || P.tail; if (U.left) put(m, sg, 1, oy, 0.34, AMBER, U.left * (0.35 + 0.65 * G) * 1.3, 0); if (U.right) put(m, sg, -1, oy, 0.34, AMBER, U.right * (0.35 + 0.65 * G) * 1.3, 0);
    }
    this.geo.instanceCount = n; this.mesh.visible = n > 0; for (const a of [this.a, this.b]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = n > 0; }
  }
}
