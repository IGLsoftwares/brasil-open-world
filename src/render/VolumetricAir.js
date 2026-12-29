/**
 * VolumetricAir — faz o ar aparecer. Para cada pixel, percorre o raio da câmera até o que ela enxerga e soma a luz
 * espalhada no caminho:
 *  - sol, usando o mapa de sombras (os vãos entre prédios e árvores viram feixes);
 *  - postes, postos e túnel, lidos do mesmo mapa de luz das ruas;
 *  - o farol do carro dirigido.
 * Roda em metade da resolução, com ruído espalhado entre pixels vizinhos e um borrão que respeita as bordas.
 */
import * as THREE from 'three';
import { LIGHT } from './worldLight.js';

export const AIR_FRAG = /* glsl */ `
#include <packing>
uniform sampler2D tDepth, tShadow, tLamp; uniform mat4 invVP, shadowM; uniform vec3 camPos, sunDir, sunCol, lampCol, headP, headD, headC; uniform float density, lampK, shadowOn, reach, time; varying vec2 vUv;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float wisps(vec3 p){ return 0.75 + 0.25 * sin(p.x * 0.11 + time * 0.25 + sin(p.z * 0.07) * 2.0) * sin(p.z * 0.09 - time * 0.18 + p.y * 0.2); }
void main(){
  float d = texture2D(tDepth, vUv).x; vec4 w = invVP * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); vec3 ray = w.xyz / w.w - camPos; float len = min(length(ray), reach); ray = normalize(ray);
  float c = dot(ray, sunDir), g = 0.7, phase = 0.1 + 0.16 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5), j = ign(gl_FragCoord.xy), prev = 0.0; vec3 sum = vec3(0.0);
  for (int i = 0; i < STEPS; i++) {
    float t = len * pow((float(i) + j + 0.5) / (float(STEPS) + 0.5), 1.5), dl = t - prev; prev = t; vec3 p = camPos + ray * t; float dens = density * exp(-max(p.y - camPos.y, 0.0) * 0.03) * wisps(p), lit = 0.65;
    if (shadowOn > 0.5) { vec4 s = shadowM * vec4(p, 1.0); vec3 q = s.xyz / s.w; vec2 e = min(q.xy, 1.0 - q.xy); float k = smoothstep(0.0, 0.08, min(e.x, e.y)) * step(q.z, 1.0); if (k > 0.0) lit = mix(lit, step(q.z - 0.0015, unpackRGBAToDepth(textureLod(tShadow, q.xy, 0.0))), k); }
    vec3 L = sunCol * phase * lit; vec4 m = textureLod(tLamp, p.xz / 2600.0 + 0.5, 0.0); float h = (p.y - m.g * 127.5) / 8.4, in01 = step(-0.05, h) * ( 1.0 - smoothstep( 0.92, 1.06, h ) );
    L += lampCol * lampK * 0.42 * pow(m.r, 1.0 + 4.5 * clamp(h, 0.0, 1.0)) * (0.25 + 1.1 * h * h) * in01 + vec3(1.0, 0.93, 0.82) * 0.9 * m.b * step(-0.05, h) * ( 1.0 - smoothstep( 0.56, 0.66, h ) );
    vec3 v = p - headP; float r = length(v); L += headC * smoothstep(0.84, 0.985, dot(v / max(r, 0.01), headD)) / (1.0 + r * r * 0.012) * smoothstep(0.0, 1.5, r);
    sum += L * dens * dl;
  }
  gl_FragColor = vec4(min(sum, vec3(6.0)), 1.0);
}`;

export const AIR_BLUR = /* glsl */ `
uniform sampler2D tInput, tDepth; uniform vec2 texel; uniform float zn, zf; varying vec2 vUv;
float z(vec2 u){ float d = texture2D(tDepth, u).x * 2.0 - 1.0; return 2.0 * zn * zf / (zf + zn - d * (zf - zn)); }
void main(){
  float c = z(vUv), n = 0.0; vec3 s = vec3(0.0);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec2 u = vUv + (vec2(float(x), float(y)) - 1.5) * texel; float w = 1.0 / (0.05 + abs(z(u) - c) / (c * 0.05 + 0.2)); s += texture2D(tInput, u).rgb * w; n += w; }
  gl_FragColor = vec4(s / n, 1.0);
}`;

export class VolumetricAir {
  constructor(makeMat) {
    this.steps = 0; this.head = null; this._d = new THREE.Vector3(); const M4 = () => ({ value: new THREE.Matrix4() }), V = () => ({ value: new THREE.Vector3() }), F = (v = 0) => ({ value: v });
    this.mat = makeMat(AIR_FRAG, { tDepth: F(null), tShadow: F(null), tLamp: LIGHT.tLamp, invVP: M4(), shadowM: M4(), camPos: V(), sunDir: V(), sunCol: V(), lampCol: V(), headP: V(), headD: V(), headC: V(), density: F(), lampK: LIGHT.uLampK, shadowOn: F(), reach: F(150), time: LIGHT.uTime });
    this.blur = makeMat(AIR_BLUR, { tInput: F(null), tDepth: F(null), texel: { value: new THREE.Vector2() }, zn: F(), zf: F() });
  }
  setSteps(n) { if (n === this.steps) return; this.steps = n; this.mat.defines = { STEPS: Math.max(1, n) }; this.mat.needsUpdate = true; }

  /** pass(material, alvo) desenha um quadro cheio; devolve a textura pronta. */
  render(pass, depth, a, b, camera, env) {
    const u = this.mat.uniforms, s = env.sun, sh = s.shadow; camera.updateMatrixWorld(); u.tDepth.value = depth; u.invVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.camPos.value.setFromMatrixPosition(camera.matrixWorld);
    u.shadowOn.value = s.castShadow && sh?.map ? 1 : 0; u.tShadow.value = sh?.map?.texture || null; if (sh) u.shadowM.value.copy(sh.matrix); const moon = env.night > 0.5; u.sunDir.value.copy(env.sunDir).multiplyScalar(moon ? -1 : 1); u.sunCol.value.set(s.color.r, s.color.g, s.color.b).multiplyScalar(s.intensity * (moon ? 0.5 : 0.62)); u.lampCol.value.set(1, 0.76, 0.45);
    const low = 1 - Math.min(1, Math.abs(env.elevation) / 0.45); u.density.value = 0.32 * (0.0035 + low * 0.004 + env.night * 0.003 + env.w.cloud * 0.001 + env.w.rain * 0.007 + env.w.fog * 0.016); // só insinua o ar: forte, vira uma névoa por cima de tudo
    const H = this.head; if (H && H.intensity > 0) { u.headP.value.copy(H.position); u.headD.value.copy(this._d.copy(H.target.position).sub(H.position).normalize()); u.headC.value.set(H.color.r, H.color.g, H.color.b).multiplyScalar(0.9 + 0.5 * Math.max(0, H.distance / 80 - 1)); } else u.headC.value.set(0, 0, 0);
    pass(this.mat, a); const v = this.blur.uniforms; v.tInput.value = a.texture; v.tDepth.value = depth; v.texel.value.set(1 / a.width, 1 / a.height); v.zn.value = camera.near; v.zf.value = camera.far; pass(this.blur, b); return b.texture;
  }
}
