/**
 * SkidMarks — a borracha que os carros deixaram no asfalto antes de o jogador chegar: freadas antes dos semáforos,
 * curvas fechadas nos cruzamentos, zerinhos, o trilho emborrachado do autódromo e as freadas antes de cada curva.
 * Tudo vira faixas finas numa malha por região (um desenho por região visível). As marcas novas, feitas na hora
 * pelo jogador, continuam em Effects.js e usam o mesmo desenho de banda de rodagem.
 */
import * as THREE from 'three';
import { CITY, roadCenter, surfaceAt } from './CityLayout.js';
import { ROADS, PADS, roadById, DRAG } from './Regions.js';
import { mulberry32 } from '../core/MathUtils.js';
import { NOISE_GLSL } from '../render/groundShader.js';

const CHUNK = 320, HARD = new Set(['asfalto', 'pista', 'arrancada', 'concreto']);

/** light: aparelho simples, faixas com metade dos trechos, nos mesmos lugares (o desenho da borracha é do shader e não muda). */
export function buildSkidMarks(fogR, light = false) {
  const rnd = mulberry32(9107), chunks = new Map(), group = new THREE.Group(); group.name = 'Marcas de pneu';
  /** Faixa contínua. P: [{x, z, y, dx, dz, a}] com a direção já normalizada; kind 0 = banda de rodagem, 1 = trilho largo e macio. */
  const ribbon = (P, off, w, kind = 0) => {
    if (light && P.fine) P = P.filter((_, i) => !(i & 1) || i === P.length - 1); const seed = rnd() * 90; let v = 0; for (let i = 1; i < P.length; i++) {
      const p = P[i - 1], q = P[i], L = Math.hypot(q.x - p.x, q.z - p.z); v += L; if (p.a < 0.01 && q.a < 0.01) continue; const key = `${Math.floor(p.x / CHUNK)},${Math.floor(p.z / CHUNK)}`; let c = chunks.get(key); if (!c) chunks.set(key, (c = { p: [], m: [], k: [], i: [] }));
      const n = c.p.length / 3, e = (o, s) => [o.x + o.dz * (off + s * w / 2), o.y, o.z - o.dx * (off + s * w / 2)]; c.p.push(...e(p, 1), ...e(p, -1), ...e(q, 1), ...e(q, -1)); c.m.push(0, v - L, p.a, 1, v - L, p.a, 0, v, q.a, 1, v, q.a); for (let j = 0; j < 4; j++) c.k.push(kind, seed); c.i.push(n, n + 2, n + 1, n + 2, n + 3, n + 1);
    }
  };
  const pair = (P, w = 0.2, track = 0.76) => { ribbon(P, track, w * (0.85 + rnd() * 0.3)); const Q = P.map((p) => ({ ...p, a: p.a * (0.55 + rnd() * 0.1) })); Q.fine = P.fine; ribbon(Q, -track, w); };
  /** Reta de (x,z) na direção (dx,dz), escurecendo até o fim (onde a roda travou). */
  const brake = (x, z, dx, dz, len, a, y) => { const n = Math.max(3, Math.round(len / 1.6)), wob = (rnd() - 0.5) * 0.5, P = []; for (let i = 0; i <= n; i++) { const t = i / n, s = Math.sin(t * 2.4) * wob * t; P.push({ x: x + dx * len * t - dz * s, z: z + dz * len * t + dx * s, y, dx, dz, a: a * Math.min(1, t * 1.8) * (i === n ? 0.5 : 1) }); } P.fine = true; pair(P); };
  const arc = (cx, cz, r, a0, a1, a, y, grow = 0) => { const n = Math.max(6, Math.round((Math.abs(a1 - a0) * r) / 0.9)), s = Math.sign(a1 - a0), P = []; for (let i = 0; i <= n; i++) { const t = i / n, g = a0 + (a1 - a0) * t, R = r + grow * t; P.push({ x: cx + Math.cos(g) * R, z: cz + Math.sin(g) * R, y, dx: -Math.sin(g) * s, dz: Math.cos(g) * s, a: a * Math.sin(Math.min(1, t * 1.15 + 0.06) * Math.PI) ** 0.4 }); } P.fine = true; return P; };
  const ok = (x, z) => HARD.has(surfaceAt(x, z));
  // ---- cidade: freadas até a faixa de retenção, nas duas pistas da mão certa
  const Y = 0.012; for (let i = 0; i <= CITY.N; i++) for (let j = 0; j <= CITY.N; j++) {
    const cx = roadCenter(i), cz = roadCenter(j); for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const n = rnd() < 0.8 ? 1 + Math.floor(rnd() * 2.4) : 0; for (let k = 0; k < n; k++) { const lane = (rnd() < 0.55 ? 2.1 : 6) + (rnd() - 0.5) * 0.7, len = 4 + rnd() ** 2 * 17, end = 13.4 + rnd() * 5, x = cx - dz * lane - dx * (end + len), z = cz + dx * lane - dz * (end + len); if (ok(x, z) && ok(x + dx * len, z + dz * len)) brake(x, z, dx, dz, len, 0.3 + rnd() * 0.5, Y); }
      if (rnd() < 0.3) { const s = rnd() < 0.5 ? 1 : -1, r = s > 0 ? 9 + rnd() * 2 : 7 + rnd(), ox = cx + (s * 1) * dz * 9 * 0.2, oz = cz - (s * 1) * dx * 9 * 0.2, g = Math.atan2(dz, dx) + rnd() * 0.4; pair(arc(ox, oz, r * 0.62, g, g + s * (0.9 + rnd() * 0.8), 0.22 + rnd() * 0.3, Y, 2.5)); }
    }
    if (rnd() < 0.09) { const g = rnd() * 6, r = 2.6 + rnd() * 1.6; for (const w of [-0.74, 0.74]) ribbon(arc(cx + (rnd() - 0.5) * 2, cz + (rnd() - 0.5) * 2, r, g, g + 5 + rnd() * 6, 0.5 + rnd() * 0.25, Y, 0.7), w, 0.21); } // zerinho
  }
  // ---- estradas e autódromo: freada antes da curva, arrasto na curva e trilho de borracha
  for (const r of ROADS) {
    if (r.surf !== 'asfalto' && r.surf !== 'pista') continue; const N = r.pts.length, race = r.surf === 'pista', get = (i) => r.pts[r.closed ? (i + N) % N : Math.min(N - 1, Math.max(0, i))], at = (p, l, a, y = 0.042) => ({ x: p.x + p.dz * l, z: p.z - p.dx * l, y: p.y + y, dx: p.dx, dz: p.dz, a });
    if (race) { const line = r.pts.map((p, i) => { let k = 0; for (let j = -5; j <= 5; j++) k += get(i + j).k * (6 - Math.abs(j)); return Math.max(-1, Math.min(1, (k / 36) * 42)) * (r.w / 2 - 2.3); }), P = []; for (let i = 0; i <= N; i++) { const q = get(i); P.push(at(q, line[(i + N) % N], 0.34 + Math.min(0.24, Math.abs(q.k) * 9), 0.038)); } ribbon(P, 0, 3.2, 1); ribbon(P, 0.5, 1.7, 1); }
    for (let i = 2; i < N - 2; i++) {
      const p = get(i), k = Math.abs(p.k), prev = Math.abs(get(i - 2).k); if (k > 0.012 && prev <= 0.012) for (let n = race ? 5 : 2; n-- > 0; ) { if (rnd() > (race ? 0.9 : 0.6)) continue; const m = 3 + Math.floor(rnd() * 5), l = race ? -Math.sign(p.k) * (rnd() * 3.5) : (rnd() < 0.5 ? -1 : 1) * r.w * 0.24 + (rnd() - 0.5), a = 0.3 + rnd() * 0.45, P = []; for (let j = 0; j <= m; j++) P.push(at(get(i - m + j - 1), l, a * (j / m) ** 0.6)); pair(P); }
      if (k > 0.018 && rnd() < (race ? 0.2 : 0.09)) { const m = 3 + Math.floor(rnd() * 4), l0 = Math.sign(p.k) * (rnd() - 0.2) * r.w * 0.26, d = (rnd() - 0.5) * 2, a = 0.25 + rnd() * 0.4, P = []; for (let j = 0; j <= m; j++) P.push(at(get(i + j), l0 + d * (j / m), a * Math.sin((0.12 + 0.88 * (j / m)) * Math.PI * 0.9))); pair(P); }
    }
  }
  // ---- pátio de drift, estacionamentos e áreas de escape: arcos e zerinhos
  for (const p of PADS) { if (p.late || !HARD.has(p.surf) || ['pista', 'drag', 'dragFreio', 'dragRetorno'].includes(p.id)) continue; const area = (p.x1 - p.x0) * (p.z1 - p.z0), n = p.id === 'drift' ? 46 : Math.min(9, Math.round(area / 900)); for (let k = 0; k < n; k++) { const r = 4 + rnd() * (p.id === 'drift' ? 15 : 5), m = r + 2.5; if (p.x1 - p.x0 < m * 2 || p.z1 - p.z0 < m * 2) continue; const x = p.x0 + m + rnd() * (p.x1 - p.x0 - m * 2), z = p.z0 + m + rnd() * (p.z1 - p.z0 - m * 2), g = rnd() * 6.28, s = rnd() < 0.5 ? 1 : -1; pair(arc(x, z, r, g, g + s * (1 + rnd() * 3.4), 0.3 + rnd() * 0.45, (p.y || 0) + 0.034)); } }
  // ---- dragódromo: a borracha das largadas, forte na linha e sumindo até os 200 m
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const len = 40 + rnd() * 150, x0 = DRAG.line - 9 - rnd() * 5, z = DRAG.z + s * DRAG.lane + (rnd() - 0.5) * 0.9, P = []; for (let i = 0; i <= 14; i++) { const t = i / 14; P.push({ x: x0 + len * t, z: z + Math.sin(t * 3 + k) * 0.18, y: 0.056, dx: 1, dz: 0, a: 0.62 * Math.min(1, t * 9 + 0.25) * (1 - t) ** 0.8 }); } pair(P, 0.36, 0.78); }
  void roadById;
  // ---- malhas
  const mat = new THREE.ShaderMaterial({ uniforms: { uFogR: fogR }, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: 'attribute vec3 aM; attribute vec2 aK; varying vec3 vM; varying vec2 vK; varying float vD; void main(){ vM = aM; vK = aK; vec4 v = viewMatrix * vec4(position, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: `varying vec3 vM; varying vec2 vK; varying float vD; uniform vec2 uFogR;\n${NOISE_GLSL}
      void main(){ float u = vM.x, n = gnoise(vec2(vM.y * 0.55, vK.y)), a;
        if (vK.x > 0.5) { a = pow(max(sin(clamp(u, 0.0, 1.0) * 3.1416), 1e-4), 1.4) * (0.55 + 0.45 * gnoise(vec2(u * 9.0 + vK.y, vM.y * 0.06))) * (0.7 + 0.3 * n); }
        else { float e = smoothstep(0.0, 0.14, u) * ( 1.0 - smoothstep( 0.86, 1.0, u ) ), g = 0.62 + 0.38 * smoothstep(0.3, 0.5, abs(fract(u * 4.0) - 0.5) * 2.0), f = gnoise(vec2(u * 22.0, vM.y * 0.9 + vK.y * 3.0)); g = mix(g, 0.82, smoothstep(6.0, 22.0, vD)); a = e * g * (0.62 + 0.6 * n) * (0.8 + 0.45 * f); }
        a *= vM.z * (1.0 - smoothstep(uFogR.x * 0.9, uFogR.y * 0.55, vD)); if (a < 0.012) discard; gl_FragColor = vec4(vec3(0.011, 0.011, 0.012), min(a, 0.86)); }` });
  for (const c of chunks.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.p), 3)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(c.m), 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(c.k), 2)); g.setIndex(c.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(c.i), 1) : new THREE.BufferAttribute(new Uint16Array(c.i), 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.renderOrder = 1; m.matrixAutoUpdate = false; m.userData.cull = { haze: 0.56 }; group.add(m); }
  return group;
}
