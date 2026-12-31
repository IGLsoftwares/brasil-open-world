/**
 * Effects — marcas de pneu, fumaça, poeira, spray de água, faíscas, chama do escape e do nitro.
 * Tudo em dois desenhos: uma malha contínua para as marcas e um lote de partículas instanciadas.
 * Partículas e pontos de contato são reaproveitados: o que apaga volta para a fila em vez de virar lixo de memória.
 */
import * as THREE from 'three';
import { groundHeight, surfaceAt } from '../world/CityLayout.js';
import { clamp } from '../core/MathUtils.js';

const LOOSE = { terra: [0.46, 0.33, 0.22], areia: [0.78, 0.67, 0.47], grama: [0.36, 0.33, 0.2] };

const BASE = { vx: 0, vy: 0, vz: 0, s0: 0.2, s1: 1, life: 1, a: 0.4, drag: 1.5, g: 0, add: 0, gy: -1e3, t: 0 };

export class Effects {
  constructor(scene, { particles = 380, marks = 2600 } = {}) {
    this.time = 0; this.N = particles; this.M = marks;
    // --- partículas (posição+tamanho, cor+alfa, giro+brilho+altura do chão: a fumaça some perto do chão, sem corte reto)
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const inst = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(particles * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; }; g.setAttribute('aP', (this.aP = inst(4))); g.setAttribute('aC', (this.aC = inst(4))); g.setAttribute('aR', (this.aR = inst(3))); g.instanceCount = 0;
    this.uni = { uLight: { value: new THREE.Color(1, 1, 1) }, uFog: { value: new THREE.Color() }, uFogR: { value: new THREE.Vector2(100, 800) } };
    const mat = new THREE.ShaderMaterial({ uniforms: this.uni, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 aP; attribute vec4 aC; attribute vec3 aR; varying vec2 vU; varying vec4 vC; varying float vA; varying float vD; varying float vG;
        void main(){ vU = position.xy; vC = aC; vA = aR.y; float s = sin(aR.x), c = cos(aR.x); vec4 m = viewMatrix * vec4(aP.xyz, 1.); vD = -m.z; vec2 o = mat2(c, s, -s, c) * position.xy * aP.w; vG = (aP.y + viewMatrix[1].x * o.x + viewMatrix[1].y * o.y - aR.z) / (.12 + .45 * aP.w); m.xy += o; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `uniform vec3 uLight; uniform vec3 uFog; uniform vec2 uFogR; varying vec2 vU; varying vec4 vC; varying float vA; varying float vD; varying float vG;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){ float r = length(vU); if (r > 1.) discard; float a; vec3 c;
          if (vA > .5) { a = pow(1. - r, 2.2) * vC.a; c = vC.rgb; }
          else { float t = n(vU * 2.6 + vC.a * 7.) * .6 + n(vU * 6. - vC.a * 5.) * .4; a = ( 1.0 - smoothstep( .15, 1., r + (t - .5) * .7 ) ) * vC.a * smoothstep(.2, 1.6, vD) * smoothstep(0., 1., vG); c = vC.rgb * uLight * (.72 + .4 * t + .16 * vU.y); c = mix(c, uFog, smoothstep(uFogR.x, uFogR.y, vD)); }
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          // a transparência entra depois da conversão de cor: antes, cada camada clareava a anterior até estourar em branco
          gl_FragColor = vec4(gl_FragColor.rgb * a, vA > .5 ? 0. : a);
        }` });
    this.points = new THREE.Mesh(g, mat); this.points.frustumCulled = false; this.points.renderOrder = 6; this.points.name = 'particulas'; scene.add(this.points); this.P = []; this.free = [];
    // --- marcas de pneu
    const m = new THREE.BufferGeometry(), V = marks * 4; this.mP = new THREE.BufferAttribute(new Float32Array(V * 3), 3); this.mA = new THREE.BufferAttribute(new Float32Array(V * 4), 4); for (const a of [this.mP, this.mA]) a.setUsage(THREE.DynamicDrawUsage); m.setAttribute('position', this.mP); m.setAttribute('aM', this.mA); const ix = new Uint32Array(marks * 6); for (let i = 0; i < marks; i++) ix.set([0, 1, 2, 2, 1, 3].map((k) => k + i * 4), i * 6); m.setIndex(new THREE.BufferAttribute(ix, 1));
    this.mU = { uT: { value: 0 }, uFogR: this.uni.uFogR }; const mm = new THREE.ShaderMaterial({ uniforms: this.mU, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: `attribute vec4 aM; uniform float uT; varying vec3 vM; varying float vD; void main(){ vM = vec3(aM.xy, aM.w); vM.y *= 1. - smoothstep(45., 90., uT - aM.z); vec4 p = viewMatrix * vec4(position, 1.); vD = -p.z; gl_Position = projectionMatrix * p; }`, fragmentShader: `varying vec3 vM; varying float vD; uniform vec2 uFogR; void main(){ float e = smoothstep(0., .18, vM.x) * ( 1.0 - smoothstep( .82, 1., vM.x ) ), g = .72 + .28 * smoothstep(.32, .5, abs(fract(vM.x * 4.) - .5) * 2.); float a = vM.y * e * g * (1. - smoothstep(uFogR.x * .6, uFogR.y * .6, vD)); if (a < .01) discard; gl_FragColor = vec4(mix(vec3(.012), vec3(.13, .1, .07), vM.z), a); }` });
    this.marks = new THREE.Mesh(m, mm); this.marks.frustumCulled = false; this.marks.renderOrder = 1; scene.add(this.marks); this.head = this.used = 0; this.lastMark = -99; m.setDrawRange(0, 0); this.last = new WeakMap();
  }
  clear() { for (const p of this.P) this.free.push(p); this.P.length = 0; this.head = this.used = 0; this.mA.array.fill(0); this.mA.needsUpdate = true; this.last = new WeakMap(); }

  /** Nova partícula. o: {x,y,z,vx,vy,vz,s0,s1,life,c:[r,g,b],a,add,drag,g} */
  emit(o) { if (this.P.length >= this.N) return; const p = Object.assign(this.free.pop() || {}, BASE, o); p.r = Math.random() * 6.28; p.w = (Math.random() - 0.5) * 1.2; this.P.push(p); }
  sparks(x, y, z, n, nx, nz, k = 1) { for (let i = 0; i < n; i++) this.emit({ x, y, z, vx: nx * 2 * k + (Math.random() - 0.5) * 7 * k, vy: 1 + Math.random() * 4 * k, vz: nz * 2 * k + (Math.random() - 0.5) * 7 * k, s0: 0.035, s1: 0.012, life: 0.25 + Math.random() * 0.5, c: [9, 4.6, 1.3], a: 1, add: 1, g: 9.8, drag: 0.6 }); }

  _mark(v, i, x, z, w, a, loose) {
    let L = this.last.get(v); if (!L) this.last.set(v, (L = [0, 1, 2, 3].map(() => ({ on: false, x: 0, z: 0, y: 0, lx: 0, lz: 0, a: 0 })))); const p = L[i]; if (a < 0.04) { p.on = false; return; } const d = (x - p.x) ** 2 + (z - p.z) ** 2; if (p.on && d < 0.05) return;
    const y = groundHeight(x, z) + 0.014, lx = Math.cos(v.heading) * w * 0.5, lz = -Math.sin(v.heading) * w * 0.5, join = p.on && d <= 9;
    if (join) this._quad(p, x, y, z, lx, lz, a, loose); p.on = true; p.x = x; p.z = z; p.y = y; p.lx = lx; p.lz = lz; p.a = join ? a : 0;
  }
  /** Um trecho de marca, do último ponto `p` até aqui. */
  _quad(p, x, y, z, lx, lz, a, loose) {
    const k = this.head; this.head = (k + 1) % this.M; this.used = Math.max(this.used, k + 1); this.lastMark = this.time; const P = this.mP.array, A = this.mA.array, q = k * 12, r = k * 16;
    P[q] = p.x + p.lx; P[q + 1] = p.y; P[q + 2] = p.z + p.lz; P[q + 3] = p.x - p.lx; P[q + 4] = p.y; P[q + 5] = p.z - p.lz; P[q + 6] = x + lx; P[q + 7] = y; P[q + 8] = z + lz; P[q + 9] = x - lx; P[q + 10] = y; P[q + 11] = z - lz;
    for (let j = 0; j < 4; j++) { const e = r + j * 4; A[e] = j & 1; A[e + 1] = j < 2 ? p.a : a; A[e + 2] = this.time; A[e + 3] = loose; }
    this.mP.addUpdateRange(q, 12); this.mA.addUpdateRange(r, 16); this.mP.needsUpdate = this.mA.needsUpdate = true;
  }
  /** Efeitos de um veículo dirigido (jogador, adversário ou trânsito próximo). */
  vehicle(v, dt, env, near) {
    const s = v.spec, sp = v.speed, C = Math.cos(v.heading), S = Math.sin(v.heading), P = v.phys, moto = s.style === 'moto', hw = moto ? 0 : s.track / 2, hb = s.wheelBase / 2, sim = v.driver && !P, sl = sim ? clamp((v.slip - 2.4) / 5, 0, 1) : 0, wet = env.wetness || 0; if (sp < 0.4 && !(P && v.wheelspin > 0.05)) { this.last.delete(v); return; }
    for (let i = 0; i < 4; i++) {
      if (moto && i % 2) continue; const lx = i % 2 ? -hw : hw, lz = i < 2 ? hb : -hb, x = v.pos.x + lx * C + lz * S, z = v.pos.z - lx * S + lz * C, k = P ? v.skid[i] : i > 1 ? sl : sl * 0.6, surf = surfaceAt(x, z), loose = LOOSE[surf], air = P && P.wheels[i].load < 40;
      if (air) { this._mark(v, i, x, z, 0, 0, 0); continue; } this._mark(v, i, x, z, s.tireW || 0.22, loose ? (surf === 'grama' ? clamp(k * 0.8 + (sp > 6 ? 0.12 : 0), 0, 0.5) : 0.24) : k * 0.62 * (1 - wet * 0.8), loose ? 1 : 0); if (!near) continue;
      const y = v.groundY + 0.12, gy = v.groundY - 0.03, vx = v.vel.x, vz = v.vel.y; if (loose) { if (Math.random() < dt * (sp * 1.3 + k * 26)) this.emit({ gy, x, y, z, vx: vx * 0.35 + (Math.random() - 0.5) * 1.4, vy: 0.5 + Math.random() * 1.1, vz: vz * 0.35 + (Math.random() - 0.5) * 1.4, s0: 0.25, s1: 1.4 + sp * 0.05, life: 0.9 + Math.random(), c: loose, a: 0.16 + k * 0.2, drag: 1.4 }); }
      else if (wet > 0.35) { if (sp > 7 && Math.random() < dt * sp * wet * 1.5) this.emit({ gy, x, y, z, vx: vx * 0.55 + (Math.random() - 0.5), vy: 0.8 + Math.random() * 1.2, vz: vz * 0.55 + (Math.random() - 0.5), s0: 0.16, s1: 0.9 + sp * 0.035, life: 0.4 + Math.random() * 0.35, c: [0.72, 0.76, 0.8], a: 0.13 * wet, drag: 1.8, g: 2.5 }); }
      else if (P?.burn) { // aquecendo os pneus parado: a roda joga a fumaça para trás e para os lados, sem formar uma parede
        const o = i % 2 ? -1 : 1; if (k > 0.3 && Math.random() < dt * 13) { const b = 1.2 + Math.random() * 2.2, l = o * (0.7 + Math.random() * 1.5); this.emit({ gy, x: x - S * 0.3, y: y + 0.12, z: z - C * 0.3, vx: -S * b + C * l, vy: 0.7 + Math.random() * 0.9, vz: -C * b - S * l, s0: 0.2, s1: 0.9 + Math.random() * 0.4, life: 0.8 + Math.random() * 0.6, c: [0.74, 0.75, 0.77], a: 0.09 + Math.random() * 0.05, drag: 0.9 }); }
      } else if (k > 0.4 && Math.random() < dt * (4 + 16 * k)) this.emit( /* pouca, baixa e curta: o carro nunca some dentro dela */{ gy, x: x - S * 0.15, y, z: z - C * 0.15, vx: vx * 0.22 + (Math.random() - 0.5) * 1.3, vy: 0.45 + Math.random() * 0.8, vz: vz * 0.22 + (Math.random() - 0.5) * 1.3, s0: 0.24, s1: 0.8 + k * 0.9, life: 0.7 + Math.random() * 0.6, c: [0.7, 0.71, 0.73], a: 0.03 + 0.09 * k, drag: 1.1 });
    }
    if (near && v.damage.engine > 0.45 && Math.random() < dt * 14 * v.damage.engine) { const z0 = s.L * 0.36; this.emit({ x: v.pos.x + z0 * S, y: v.groundY + s.H * 0.6, z: v.pos.z + z0 * C, vx: v.vel.x * 0.6, vy: 1.1, vz: v.vel.y * 0.6, s0: 0.2, s1: 1.3, life: 1.3, c: v.damage.engine > 0.75 ? [0.12, 0.12, 0.12] : [0.7, 0.7, 0.7], a: 0.3, drag: 0.8 }); }
  }
  /** Chama no escapamento: nitro contínuo (azul) ou estalo (laranja). */
  exhaust(v, nos) {
    const ex = v.model.exhaustPoints || [[0.45, 0.32, -v.spec.L / 2], [-0.45, 0.32, -v.spec.L / 2]], C = Math.cos(v.heading), S = Math.sin(v.heading), n = nos ? 2 : 5; for (const e of ex) for (let i = 0; i < n; i++) { const d = i * 0.06, lz = e[2] - 0.03 - d; this.emit({ x: v.pos.x + e[0] * C + lz * S, y: v.groundY + e[1] + v.bodyY, z: v.pos.z - e[0] * S + lz * C, vx: v.vel.x - S * (nos ? 5 : 2.5), vy: 0.15, vz: v.vel.y - C * (nos ? 5 : 2.5), s0: nos ? 0.11 : 0.16, s1: 0.03, life: nos ? 0.07 : 0.1, c: nos ? [1.6, 3.4, 9] : [9, 3.6, 0.8], a: 0.9, add: 1, drag: 0 }); }
  }
  update(dt, env, fog) {
    this.time += dt; this.mU.uT.value = this.time; if (fog) { this.uni.uFog.value.copy(fog.color); this.uni.uFogR.value.set(Math.min(60, (fog.far ?? 700) * 0.15), fog.far ?? 700); } const li = 0.14 + 0.74 * (1 - (env.night || 0)); this.uni.uLight.value.setRGB(li, li, li * 1.02);
    const P = this.P, a = this.aP.array, c = this.aC.array, r = this.aR.array; for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; if (p.t >= p.life) { this.free.push(p); P[i] = P[P.length - 1]; P.pop(); } }
    if (this.used && this.time - this.lastMark > 92) this.head = this.used = 0; this.marks.visible = this.used > 0; this.marks.geometry.setDrawRange(0, this.used * 6); // só as marcas que existem; somem em 90 s
    const n = P.length; for (let i = 0; i < n; i++) { const p = P[i], k = p.t / p.life, d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.add && p.g) { const g = groundHeight(p.x, p.z) + 0.02; if (p.y < g) { p.y = g; p.vy *= -0.4; } } p.r += p.w * dt; a[i * 4] = p.x; a[i * 4 + 1] = p.y; a[i * 4 + 2] = p.z; a[i * 4 + 3] = p.s0 + (p.s1 - p.s0) * Math.sqrt(k); c[i * 4] = p.c[0]; c[i * 4 + 1] = p.c[1]; c[i * 4 + 2] = p.c[2]; c[i * 4 + 3] = p.add ? p.a * (1 - k) : p.a * Math.min(1, k * 8) * (1 - k); r[i * 3] = p.r; r[i * 3 + 1] = p.add; r[i * 3 + 2] = p.gy; }
    this.points.geometry.instanceCount = n; this.points.visible = n > 0; if (n) this.aP.needsUpdate = this.aC.needsUpdate = this.aR.needsUpdate = true;
  }
}
