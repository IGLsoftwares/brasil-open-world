/**
 * groundShader — chão com texturas reais aplicadas pela posição no mundo (sem emendas entre peças).
 * Mistura duas leituras da textura para não repetir desenho, soma manchas, remendos e marcas de pneu,
 * e, com chuva ou no modo espelho, forma poças que refletem prédios e luzes (reflexo planar).
 */
import * as THREE from 'three';
import { tex } from './assets.js';
import { patchMaterial, withLamps, PLANAR, STREET, PROBE_GLSL, PROBE_UNIFORMS } from './worldLight.js';

export const NOISE_GLSL = `float gh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1.0, 0.0)), f.x), mix(gh(i + vec2(0.0, 1.0)), gh(i + vec2(1.0, 1.0)), f.x), f.y); }
`;
const HEAD = `varying vec3 vGw; uniform sampler2D tGc; uniform sampler2D tGn; uniform sampler2D tGr; uniform vec2 uStreet; uniform sampler2D tReflect; uniform mat4 reflMatrix; uniform float reflEnabled;\n${NOISE_GLSL}${PROBE_GLSL}
vec3 streetMirror(vec3 w, vec3 r, vec3 n, float blur){
  if (reflEnabled > 0.5 && abs(w.y) < 0.24) { vec4 c = reflMatrix * vec4(w, 1.0); vec2 uv = c.xy / c.w + n.xz * 0.05; vec3 s = vec3(0.0); for (int i = -2; i <= 2; i++) s += texture2D(tReflect, clamp(uv + vec2(0.0015, 0.011) * float(i) * blur, 0.001, 0.999)).rgb; return s * 0.2; }
  return cityMirror(w, r, 1.5 + blur * 2.0); }\n`;

/** Tinta de faixa gasta: falha onde os pneus passam, encarde e some aos pedaços; de longe continua legível. */
export function wornPaint(m) {
  return patchMaterial(m, 'tinta', (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMw;').replace('#include <project_vertex>', '#include <project_vertex>\nvMw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMw;\n${NOISE_GLSL}`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p = vMw.xz; float d = length(vMw - cameraPosition), g = gnoise(p * 2.1) * 0.42 + gnoise(p * 8.5) * 0.33 + gnoise(p * 33.0) * 0.25, w = 0.5 + 0.34 * gnoise(p * 0.13 + 4.0), k = ( 1.0 - smoothstep( 25.0, 75.0, d ) ); if (g < mix(0.0, (w - 0.5) * 0.55 + 0.2, k)) discard; float f = smoothstep(0.24, 0.62, g); diffuseColor.rgb *= mix(0.46, 0.8, f) * vec3(1.0, 0.985, 0.95); }`);
  });
}

/**
 * name: conjunto em public/textures (asfalto, calcada…) ou camada 'l_grama'. Opções:
 * scale (repetições por metro), macro (manchas), road (remendos e trilhas de pneu), tint (usa a cor do vértice),
 * grid (malha de ruas da cidade), wet (quanto a água aparece), rough (rugosidade quando não há mapa).
 */
export function groundMaterial(name, { scale = 0.4, macro = 0.3, road = false, grid = false, tint = false, wet = 1, rough = 0.92, normal = 1, gain = 1, offset = 0, color = 0xffffff } = {}) {
  const layer = name.startsWith('l_'), c = tex(`${name}_c.webp`, { srgb: true }), n = tex(`${name}_n.webp`), r = layer ? null : tex(`${name}_r.webp`), m = new THREE.MeshStandardMaterial({ color, vertexColors: tint, roughness: 1, metalness: 0 });
  m.userData.tex = [c, n, r].filter(Boolean); // para o carregamento por distância
  if (offset) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = offset; } const f = (v) => v.toFixed(4);
  patchMaterial(m, `ground8-${layer}-${road}-${grid}-${tint}-${scale}-${macro}-${wet}-${rough}-${normal}-${gain}`, (s) => {
    Object.assign(s.uniforms, { tGc: { value: c }, tGn: { value: n }, tGr: { value: r }, uStreet: STREET }, PLANAR, PROBE_UNIFORMS);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 gw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\ngw = instanceMatrix * gw;\n#endif\nvGw = (modelMatrix * gw).xyz; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <color_fragment>', `
        vec2 gp = vGw.xz, guv = gp * ${f(scale)}, guv2 = vec2(guv.y, -guv.x) * 0.61 + 0.37; float gk = smoothstep(0.35, 0.65, gnoise(gp * 0.13)), gm = gnoise(gp * 0.045) * 0.55 + gnoise(gp * 0.21) * 0.3 + gnoise(gp * 1.1) * 0.15; float gDist = length(vGw - cameraPosition);
        vec3 gc = mix(texture2D(tGc, guv).rgb, texture2D(tGc, guv2).rgb, gk) * ${f(gain)}; ${tint ? 'gc = vColor * clamp(gc / max(textureLod(tGc, guv, 10.0).rgb * ' + f(gain) + ', vec3(0.03)), 0.35, 1.8);' : ''}
        gc *= mix(${f(1 - macro)}, ${f(1 + macro * 0.6)}, gm); float gRough = ${r ? 'mix(texture2D(tGr, guv).g, texture2D(tGr, guv2).g, gk)' : f(rough)}, gPatch = 0.0;
        ${road ? `{ vec2 c0 = floor(gp / 11.0), q = fract(gp / 11.0) - 0.5; float h0 = gh(c0 + 7.0); vec2 hs = vec2(0.14 + 0.2 * gh(c0 + 1.0), 0.1 + 0.16 * gh(c0 + 2.0)), e = hs - abs(q + (vec2(gh(c0 + 3.0), gh(c0 + 4.0)) - 0.5) * 0.3); float in0 = min(e.x, e.y) * 11.0; if (h0 < 0.16) { float a = smoothstep(0.0, 0.06, in0); gPatch = a; gc = mix(gc, gc * (h0 < 0.08 ? 0.66 : 1.22), a * 0.8); gc *= 1.0 - 0.45 * ( 1.0 - smoothstep( 0.0, 0.09, abs(in0) ) ); }
          float cr = abs(gnoise(gp * 0.8 + vec2(gnoise(gp * 3.1), gnoise(gp * 3.1 + 31.0)) * 0.7 + gnoise(gp * 9.0) * 0.16) - 0.5); gc *= 1.0 - 0.4 * ( 1.0 - smoothstep( 0.002, 0.011, cr ) ) * smoothstep(0.58, 0.72, gnoise(gp * 0.09 + 9.0)) * smoothstep(0.3, 0.6, gnoise(gp * 0.7 + 5.0)) * ( 1.0 - smoothstep( 10.0, 34.0, gDist ) );
          // emenda de piche: linha preta e brilhante que acompanha uma rachadura antiga
          vec2 tq = gp + (vec2(gnoise(gp * 0.31), gnoise(gp * 0.31 + 50.0)) - 0.5) * 3.4 + (gnoise(gp * 1.7) - 0.5) * 0.5; vec2 tc = floor(tq / vec2(9.3, 12.7)), tf = abs(fract(tq / vec2(9.3, 12.7)) - 0.5) * vec2(9.3, 12.7); float tl = min(tf.x + step(0.34, gh(tc + 11.0)) * 9.0, tf.y + step(0.3, gh(tc + 29.0)) * 9.0), ts = ( 1.0 - smoothstep( 0.026, 0.045, tl ) ) * smoothstep(0.36, 0.5, gnoise(gp * 0.17 + 21.0)) * ( 1.0 - smoothstep( 26.0, 60.0, gDist ) ); gc *= 1.0 - 0.6 * ts; gRough -= 0.42 * ts;
          // pingos e manchas de óleo
          vec2 oc = floor(gp / 4.6), oq = fract(gp / 4.6) - 0.5 - (vec2(gh(oc + 51.0), gh(oc + 67.0)) - 0.5) * 0.6; float od = length(oq * vec2(1.0, 0.8 + gh(oc + 3.0))) * 4.6 + (gnoise(gp * 5.0) - 0.5) * 0.22, oil = step(gh(oc + 91.0), 0.2) * ( 1.0 - smoothstep( 0.12, 0.5, od ) ); gc *= 1.0 - 0.42 * oil; gRough -= 0.22 * oil;
          // brita: de perto aparecem as pedrinhas claras e o fundo escuro entre elas
          float nk = ( 1.0 - smoothstep( 3.0, 15.0, gDist ) ); if (nk > 0.0) { float ga = gnoise(gp * 58.0), gb = gnoise(gp * 21.0 + 7.0); gc *= 1.0 + nk * ((ga - 0.5) * 0.7 + (gb - 0.5) * 0.3); gc += nk * 0.05 * smoothstep(0.74, 0.92, ga); gRough -= nk * 0.12 * smoothstep(0.6, 0.9, ga); } }` : ''}
        ${grid ? `{ vec2 g2 = abs(mod(gp + 528.0, 96.0) - 48.0); bool onX = g2.x < 8.0, onZ = g2.y < 8.0; float l = onX && !onZ ? g2.x : onZ && !onX ? g2.y : -1.0; if (l >= 0.0) { float t = min(min(abs(l - 1.25), abs(l - 2.95)), min(abs(l - 5.15), abs(l - 6.85))); float tw = ( 1.0 - smoothstep( 0.08, 0.46, t ) ) * (0.65 + 0.5 * gnoise(gp * 0.12 + 40.0)); gc *= 1.0 - 0.27 * tw; gRough -= 0.17 * tw; /* trilha dos pneus: mais escura e polida */ float o = min(abs(l - 2.1), abs(l - 6.0)); gc *= 1.0 - 0.3 * ( 1.0 - smoothstep( 0.0, 0.5, o ) ) * smoothstep(0.5, 0.8, gnoise(gp * vec2(0.4, 0.4))); gc *= 1.0 - 0.25 * smoothstep(7.2, 7.9, l); } }` : ''}
        float gWet = uStreet.x * ${f(wet)}, gPud = smoothstep(0.5, 0.66, gnoise(gp * 0.15 + 3.0) * 0.68 + gnoise(gp * 0.55) * 0.32) * gWet, gMir = uStreet.y * ${f(Math.min(1, wet))}; gc *= mix(1.0, 0.55, gWet) * mix(1.0, 0.62, gMir); diffuseColor.rgb *= gc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(mix(gRough, 0.3, gWet * 0.8), 0.06, max(gPud, gMir)), 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.0;')
      .replace('#include <normal_fragment_maps>', `vec2 gn = mix(texture2D(tGn, guv).xy, texture2D(tGn, guv2).xy, gk) * 2.0 - 1.0; gn *= ${f(normal)} * (1.0 - 0.9 * max(gPud, gMir)) * (1.0 - 0.45 * gWet) * ( 1.0 - smoothstep( 25.0, 140.0, gDist ) ); vec3 gN0 = inverseTransformDirection(normal, viewMatrix), gN = normalize(gN0 + vec3(gn.x, 0.0, gn.y)); normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float il = dot(reflectedLight.indirectDiffuse, vec3(0.3, 0.55, 0.15)), sl = dot(reflectedLight.indirectSpecular, vec3(0.3, 0.55, 0.15)); reflectedLight.indirectDiffuse = mix(vec3(il), reflectedLight.indirectDiffuse, ${road ? '0.4' : '0.7'}) * ${road ? '1.22' : '1.05'}; reflectedLight.indirectSpecular = mix(vec3(sl), reflectedLight.indirectSpecular, 0.45); } /* na sombra, o chão não vira azul-marinho */`)
      .replace('#include <opaque_fragment>', `float gR = max(max(gWet * 0.42, gPud), gMir); if (gR > 0.004) { vec3 gv = normalize(vGw - cameraPosition); float nv = max(dot(-gv, gN), 0.0), fr = 0.03 + 0.97 * pow(1.0 - nv, 5.0); fr = mix(fr, 0.42 + 0.58 * fr, gMir); vec3 rr = reflect(gv, normalize(mix(vec3(0.0, 1.0, 0.0), gN, 0.4))); outgoingLight = mix(outgoingLight, streetMirror(vGw, rr, gN - gN0, 1.0 - 0.85 * max(gPud, gMir)), clamp(gR * fr * 0.6, 0.0, 0.6)); }\n#include <opaque_fragment>`);
  });
  return withLamps(m);
}
