/**
 * worldLight — iluminação da cidade compartilhada entre todos os materiais:
 *  - mapa de luz dos postes: uma textura vista de cima guarda quanto cada ponto do chão recebe;
 *    ruas, prédios e carros a consultam, então milhares de postes custam uma leitura;
 *  - sonda de reflexo (CityProbe): cubo com a rua em volta da câmera, usado por vidros e carros;
 *  - vento, hora e luz do dia.
 */
import * as THREE from 'three';

const SPAN = 2600, FULL = 1300;
export const LIGHT = {
  tLamp: { value: null }, uLampK: { value: 0 }, uLampC: { value: new THREE.Color(1, 0.74, 0.42) },
  tProbe: { value: null }, uProbePos: { value: new THREE.Vector3() }, uProbeOn: { value: 0 }, uTime: { value: 0 }, uHour: { value: 12 }, uDay: { value: 1 }, uNight: { value: 0 },
  uLit: { value: new THREE.Vector4(0.6, 0.1, 1, 0.4) }, // chance de janela acesa: escritório, moradia, loja, galpão
  uTunA: { value: new THREE.Vector4(0, 0, 0, 0) }, uTunB: { value: new THREE.Vector4(0, 1, 0, 6) }, // túnel: origem e quanto; direção, distância percorrida e meia largura
  uHeadP: { value: new THREE.Vector3() }, uHeadD: { value: new THREE.Vector3(0, 0, 1) }, uHeadK: { value: new THREE.Color(0, 0, 0) }, uTailP: { value: new THREE.Vector3() }, uTailK: { value: new THREE.Color(0, 0, 0) },
  uAmbU: { value: new THREE.Color() }, uAmbD: { value: new THREE.Color() }, // luz do céu e do chão que os materiais lisos do cenário recebem
  uWet: { value: 0 }, uSkyT: { value: new THREE.Color(0x2f7fd6) }, uSkyH: { value: new THREE.Color(0xb9dcf2) },
};

/** Reflexo planar da rua, compartilhado entre asfalto, pátios e mar. */
export const PLANAR = { tReflect: { value: null }, reflMatrix: { value: new THREE.Matrix4() }, reflEnabled: { value: 0 } };
/** x = quanto a rua está molhada, y = modo espelho. */
export const STREET = { value: new THREE.Vector2() };

/** Desenha a contribuição de cada poste: R = postes (só à noite), G = altura do piso, B = luz permanente (túnel, postos), A = refletores brancos do dragódromo (só à noite). */
export function buildLampMap(lamps, size = 1) {
  const N = Math.round(FULL * size), d = new Uint8Array(N * N * 4), px = SPAN / N; for (const l of lamps) {
    const cx = (l.x + SPAN / 2) / px, cz = (l.z + SPAN / 2) / px, R = (l.r || 16) / px, k = (l.k || 1) * 255, ch = l.always ? 2 : l.flood ? 3 : 0; for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(N - 1, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= cx + R; i++) { const q = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / R; if (q >= 1) continue; const e = (1 - q * q) ** 2, o = (j * N + (i % N)) * 4; d[o + ch] = Math.min(255, d[o + ch] + k * e * 0.8); d[o + 1] = Math.max(d[o + 1], Math.round((l.y || 0) * 2)); }
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.wrapS = THREE.RepeatWrapping; /* o que passa da borda leste (dragódromo) é gravado na oeste, onde só há serra bem mais alta: a altura separa os dois */ t.needsUpdate = true; LIGHT.tLamp.value = t; return t;
}

/** Acrescenta uma modificação de shader a um material sem perder as anteriores. */
export function patchMaterial(mat, key, fn) {
  const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey?.bind(mat), had = Object.hasOwn(mat, 'customProgramCacheKey') || mat._pk; mat.onBeforeCompile = (s, r) => { prev?.call(mat, s, r); fn(s, r); }; const base = had ? pk() : ''; mat._pk = `${mat._pk || base}|${key}`; mat.customProgramCacheKey = () => mat._pk; mat.needsUpdate = true; return mat;
}

export const LAMP_GLSL = 'uniform sampler2D tLamp; uniform float uLampK; uniform vec3 uLampC;\nvec3 lampAt(vec3 w){ vec4 t = texture2D(tLamp, w.xz / 2600.0 + 0.5); float k = 1.0 - smoothstep(4.5, 11.0, abs(w.y - t.g * 127.5)); return (uLampC * uLampK * t.r + vec3(0.94, 0.97, 1.0) * uLampK * t.a * 1.9 + vec3(1.0, 0.93, 0.82) * t.b * 4.2) * k; }\n';
/** Faz um material receber a luz dos postes. `mat.userData.lampM.value` abate a luz de quem está sob um teto; o define LAMP_MUL faz o mesmo por parte da malha. */
export function withLamps(mat, k = 1) {
  if (!mat || mat._lamps) return mat; mat._lamps = true; const uM = (mat.userData.lampM = { value: k });
  const flat = mat.isMeshLambertMaterial; return patchMaterial(mat, flat ? 'lampF' : 'lamp', (s) => {
    Object.assign(s.uniforms, { tLamp: LIGHT.tLamp, uLampK: LIGHT.uLampK, uLampC: LIGHT.uLampC, uLampM: uM }); if (flat) { s.uniforms.uAmbU = LIGHT.uAmbU; s.uniforms.uAmbD = LIGHT.uAmbD; }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLampW;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 lw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nlw = instanceMatrix * lw;\n#endif\nvLampW = (modelMatrix * lw).xyz; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLampW; uniform float uLampM;${flat ? ' uniform vec3 uAmbU, uAmbD;' : ''}\n#ifndef LAMP_MUL\n#define LAMP_MUL 1.0\n#endif\n${LAMP_GLSL}`).replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n#if defined( RE_IndirectDiffuse )\n{ float up = inverseTransformDirection(normal, viewMatrix).y; irradiance += lampAt(vLampW) * uLampM * LAMP_MUL * (0.55 + 0.45 * up)${flat ? ' + mix(uAmbD, uAmbU, up * 0.5 + 0.5)' : ''}; }\n#endif`);
  });
}

/**
 * Material do cenário: cor lisa e luz difusa, sem brilho, sem relevo e sem mapa de reflexo. É o mais barato que ainda
 * recebe sol, sombra, postes e o farol do carro. O material completo (MeshStandardMaterial) fica só para os carros.
 */
export const flat = (o = {}) => withLamps(new THREE.MeshLambertMaterial(o));

/** Reflexo do túnel calculado na pintura: acha onde o raio bate na abóbada e lê ali as luminárias e a parede. Acompanha o carro em qualquer velocidade. */
export const TUNNEL_GLSL = `uniform vec4 uTunA, uTunB;
vec3 tunnelAt(vec3 w, vec3 r, float rough){
  vec3 o = w - uTunA.xyz; vec2 d = uTunB.xy; float ol = o.x * d.y - o.z * d.x, oz = dot(o.xz, d), rl = r.x * d.y - r.z * d.x, rz = dot(r.xz, d), a = uTunB.w, b = 6.45;
  vec2 P = vec2(ol / a, max(o.y, 0.0) / b), Q = vec2(rl / a, r.y / b); float A = max(dot(Q, Q), 1e-4), B = dot(P, Q), C = min(dot(P, P) - 1.0, -0.02), t = min((-B + sqrt(B * B - A * C)) / A, 160.0);
  if (r.y < 0.0) t = min(t, max(o.y, 0.02) / -r.y); float y = max(o.y, 0.0) + r.y * t, l = ol + rl * t, s = uTunB.z + oz + rz * t, e = 0.12 + rough * 2.2 + t * 0.012, k = mod(s / 5.0, 2.0), u = min(k, 2.0 - k);
  float c = (0.2 + 0.32 * (1.0 - u) + 0.05 * y) * (y < 2.2 ? 1.25 : 0.8), q = mod(s, 10.0), on = smoothstep(-e, e, q) * ( 1.0 - smoothstep( 5.0 - e, 5.0 + e, q ) ) + smoothstep(10.0 - e, 10.0 + e, q), m = ( 1.0 - smoothstep( max(0.0, 0.22 - e), 0.22 + e, abs(abs(l) - 2.4) ) ) * smoothstep(5.0, 5.7, y) * on * 0.44 / (0.44 + e);
  vec3 wall = vec3(1.0, 0.88, 0.7) * c; if (y < 0.05) wall = vec3(0.075, 0.066, 0.055); return wall + vec3(3.2, 2.7, 1.9) * 2.2 * m; }
`;

/** Reflexo local para vidros e pinturas: direção corrigida pela distância típica da rua. */
export const PROBE_GLSL = `uniform samplerCube tProbe; uniform vec3 uProbePos; uniform float uProbeOn;
vec3 probeAt(vec3 w, vec3 r, float lod){ vec3 o = w - uProbePos; float b = dot(o, r), c = dot(o, o) - 1600.0, h = b * b - c; vec3 d = h > 0.0 ? o + r * (sqrt(h) - b) : r; return clamp(textureLod(tProbe, d, lod).rgb, 0.0, 24.0); }
uniform vec3 uSkyT; uniform vec3 uSkyH; uniform float uNight;
/** Sem a sonda (qualidade média/baixa): céu em degradê com a silhueta da cidade no horizonte. */
vec3 skyFake(vec3 r, float lod){ float a = atan(r.x, r.z) * 9.0, k = fract(sin(floor(a) * 12.9898) * 43758.5453), top = 0.06 + 0.3 * k * k; vec3 c = mix(uSkyH, uSkyT, pow(clamp(r.y, 0.0, 1.0), 0.55)); vec2 w = vec2(fract(a) * 5.0, r.y * 60.0); float lit = step(0.72, fract(sin(dot(floor(w), vec2(41.3, 17.9)) + k * 90.0) * 9631.7)) * step(0.3, fract(w.x)) * step(0.4, fract(w.y)); lit = mix(lit, 0.12, clamp(0.15 + lod * 1.3, 0.0, 1.0)); /* superfície áspera não espelha janela por janela */ vec3 b = uSkyH * 0.34 + vec3(1.0, 0.7, 0.4) * lit * uNight * 0.45; float e = 0.012 + lod * 0.05; return mix(c, b, 1.0 - smoothstep(-e, e, r.y - top)); }
${TUNNEL_GLSL}vec3 cityMirror(vec3 w, vec3 r, float lod){ if (uTunA.w > 0.99) return tunnelAt(w, r, lod * 0.08); vec3 c = uProbeOn > 0.5 ? probeAt(w, r, lod) : skyFake(r, lod); return uTunA.w > 0.01 ? mix(c, tunnelAt(w, r, lod * 0.08), uTunA.w) : c; }
`;

/** Qualidade baixa não tem mapa de ambiente: a pintura reflete um céu em degradê com o horizonte. */
const SKY_SOFT = `uniform vec3 uSkyT; uniform vec3 uSkyH; uniform float uNight;
vec3 skySoft(vec3 r, float rough){ float e = 0.05 + rough * 0.5; vec3 up = mix(uSkyH, uSkyT, pow(clamp(r.y, 0.0, 1.0), 0.6)); return mix(mix(vec3(0.09), uSkyH, 0.22), up, smoothstep(-e, e, r.y - 0.06)) + vec3(1.0, 0.72, 0.42) * uNight * 0.12 * ( 1.0 - smoothstep( 0.0, 0.3, abs(r.y - 0.08) ) ); }
`;

/** Sonda: redesenha um lado do cubo por quadro e troca o cubo inteiro ao completar a volta. */
export class CityProbe {
  constructor(renderer, size = 128) { this.r = renderer; this.size = 0; this.enabled = false; this.face = 0; this.hidden = []; this.pos = new THREE.Vector3(); this.next = new THREE.Vector3(); this._make(size); }
  _make(size) {
    if (size === this.size) return; this.dispose(); this.size = size; const rt = () => new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.a = rt(); this.b = rt(); this.cam = new THREE.CubeCamera(0.6, 420, this.a); this.cam.coordinateSystem = this.r.coordinateSystem; this.cam.updateCoordinateSystem(); this.face = 0; this.full = false; LIGHT.uProbeOn.value = 0;
  }
  dispose() { this.a?.dispose(); this.b?.dispose(); LIGHT.tProbe.value = null; }
  update(scene, at) {
    if (!this.enabled) { LIGHT.uProbeOn.value = 0; return; } const r = this.r, C = this.cam, rt = this.a; if (this.face === 0) { this.next.set(at.x, Math.max(1.6, at.y), at.z); C.position.copy(this.next); C.updateMatrixWorld(true); }
    const vis = this.hidden.map((o) => o?.visible), prev = r.getRenderTarget(), sh = r.shadowMap.autoUpdate, on = LIGHT.uProbeOn.value; for (const o of this.hidden) if (o) o.visible = false; r.shadowMap.autoUpdate = false; LIGHT.uProbeOn.value = 0; rt.texture.generateMipmaps = this.face === 5;
    r.setRenderTarget(rt, this.face); r.clear(); r.render(scene, C.children[this.face]); r.setRenderTarget(prev); r.shadowMap.autoUpdate = sh; this.hidden.forEach((o, i) => { if (o) o.visible = vis[i]; }); LIGHT.uProbeOn.value = on;
    if (++this.face === 6) { this.face = 0; this.a = this.b; this.b = rt; LIGHT.tProbe.value = rt.texture; LIGHT.uProbePos.value.copy(this.next); LIGHT.uProbeOn.value = 1; }
  }
}

export const PROBE_UNIFORMS = { tProbe: LIGHT.tProbe, uProbePos: LIGHT.uProbePos, uProbeOn: LIGHT.uProbeOn, uSkyT: LIGHT.uSkyT, uSkyH: LIGHT.uSkyH, uNight: LIGHT.uNight, uTunA: LIGHT.uTunA, uTunB: LIGHT.uTunB };

/** Pintura e vidro de carro: luz dos postes + reflexo da cidade em volta (sonda) no lugar do céu genérico. */
export function withCity(mat) {
  if (mat._city) return mat; mat._city = true; withLamps(mat);
  return patchMaterial(mat, 'city6', (s) => {
    Object.assign(s.uniforms, { uTunA: LIGHT.uTunA, uTunB: LIGHT.uTunB, uSkyT: LIGHT.uSkyT, uSkyH: LIGHT.uSkyH, uNight: LIGHT.uNight, tProbe: LIGHT.tProbe, uProbePos: LIGHT.uProbePos, uProbeOn: LIGHT.uProbeOn });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${PROBE_GLSL.slice(0, PROBE_GLSL.indexOf('uniform vec3 uSkyT'))}${SKY_SOFT}${TUNNEL_GLSL}`).replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #if defined( RE_IndirectDiffuse )
      if (uTunA.w > 0.01) { vec3 nw = inverseTransformDirection(geometryNormal, viewMatrix); float sd = nw.x * uTunB.y - nw.z * uTunB.x, sz = uTunB.z + dot(vLampW.xz - uTunA.xz, uTunB.xy); irradiance += uTunA.w * vec3(1.0, 0.86, 0.66) * LAMP_MUL * (1.15 * abs(sd) + 0.35 * max(nw.y, 0.0)) * (0.72 + 0.28 * cos((sz - 2.5) * 0.6283)); } // luz rebatida nas paredes do túnel
      #endif
      #if defined( RE_IndirectSpecular )
      #ifndef USE_ENVMAP
      radiance += skySoft(inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix), material.roughness) * 0.75;
      #endif
      if (uProbeOn > 0.5) { vec3 pv = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); radiance = mix(probeAt(vLampW, pv, material.roughness * 7.0), radiance, 0.12);
        #ifdef USE_CLEARCOAT
        pv = inverseTransformDirection(reflect(-geometryViewDir, geometryClearcoatNormal), viewMatrix); clearcoatRadiance = mix(probeAt(vLampW, pv, material.clearcoatRoughness * 7.0), clearcoatRadiance, 0.12);
        #endif
      }
      if (uTunA.w > 0.01) { vec3 pv = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); radiance = mix(radiance, tunnelAt(vLampW, pv, material.roughness), uTunA.w);
        #ifdef USE_CLEARCOAT
        pv = inverseTransformDirection(reflect(-geometryViewDir, geometryClearcoatNormal), viewMatrix); clearcoatRadiance = mix(clearcoatRadiance, tunnelAt(vLampW, pv, 0.03), uTunA.w);
        #endif
      }
      #endif`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if defined( CITY_COAT ) && ! defined( USE_CLEARCOAT )
      { // verniz simplificado (qualidades baixa e média): espelho fino por cima da tinta e o ponto de sol na lataria
        float cv = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0), cf = (0.04 + 0.96 * pow(1.0 - cv, 5.0)) * CITY_COAT; vec3 pv = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix), cm;
        #ifdef USE_ENVMAP
        cm = getIBLRadiance(geometryViewDir, geometryNormal, 0.05);
        #else
        cm = skySoft(pv, 0.04) * 0.75;
        #endif
        if (uProbeOn > 0.5) cm = probeAt(vLampW, pv, 0.3); if (uTunA.w > 0.01) cm = mix(cm, tunnelAt(vLampW, pv, 0.03), uTunA.w); reflectedLight.indirectSpecular += cm * cf;
        #if ( NUM_DIR_LIGHTS > 0 )
        { float nh = clamp(dot(geometryNormal, normalize(directLight.direction + geometryViewDir)), 0.0, 1.0); reflectedLight.directSpecular += directLight.color * CITY_COAT * step(0.0, dot(geometryNormal, directLight.direction)) * (pow(nh, 1600.0) * 7.0 + pow(nh, 220.0) * 0.16); }
        #endif
      }
      #endif`);
  });
}
/** Dentro de vitrines e menus não há rua: desliga postes e sonda. */
export function indoorLight() { LIGHT.uLampK.value = 0; LIGHT.uProbeOn.value = 0; LIGHT.uTunA.value.w = 0; }

/** Atualiza hora, luz do dia e quantas janelas estão acesas. */
export function updateWorldLight(env, dt, k = 1) {
  const h = env.minutes / 60, n = env.night, bump = (a, b, s = 1) => THREE.MathUtils.smoothstep(h, a, a + s) * (1 - THREE.MathUtils.smoothstep(h, b - s, b));
  LIGHT.uTime.value += dt; LIGHT.uHour.value = h; LIGHT.uNight.value = n; LIGHT.uDay.value = THREE.MathUtils.smoothstep(env.elevation, -0.05, 0.25) * (1 - env.w.cloud * 0.4); LIGHT.uWet.value = env.wetness;
  const work = bump(7, 20.5), eve = Math.max(bump(17.5, 24, 1.2), bump(5, 7.5) * 0.6);
  LIGHT.uLit.value.set(0.32 + work * 0.1, 0.1 + eve * 0.55, 0.7 + bump(7.5, 22.5) * 0.3, 0.25 + n * 0.35);
  const on = THREE.MathUtils.smoothstep(n, 0.25, 0.7); LIGHT.uLampK.value = on * 6.4 * k; LIGHT.uSkyT.value.copy(env.skyUniforms.uTop.value); LIGHT.uSkyH.value.copy(env.skyUniforms.uHorizon.value);
  const a = Math.PI * env.scene.environmentIntensity * (0.55 + 1.25 * n); LIGHT.uAmbU.value.copy(LIGHT.uSkyH.value).lerp(LIGHT.uSkyT.value, 0.4).multiplyScalar(a); LIGHT.uAmbD.value.copy(LIGHT.uSkyH.value).multiplyScalar(a * 0.42);
  for (const c of [LIGHT.uAmbU.value, LIGHT.uAmbD.value]) { const l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15; c.r += (l - c.r) * 0.45; c.g += (l - c.g) * 0.45; c.b += (l - c.b) * 0.45; } return on; // na sombra o cenário não vira azul-marinho
}
