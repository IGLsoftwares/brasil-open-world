/**
 * groundShader — o chão da cidade.
 *
 * Só o asfalto e a pista têm textura (uma imagem, lida duas vezes: de perto o grão, de longe manchas largas que
 * escondem a repetição). Calçada, grama, terra e pátios são cor lisa. Com chuva, a rua escurece e forma poças que
 * refletem o céu e as luzes; na rua seca essa parte nem é calculada.
 */
import * as THREE from 'three';
import { tex } from './assets.js';
import { flat, patchMaterial, PLANAR, STREET, PROBE_GLSL, PROBE_UNIFORMS } from './worldLight.js';

export const NOISE_GLSL = `float gh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1.0, 0.0)), f.x), mix(gh(i + vec2(0.0, 1.0)), gh(i + vec2(1.0, 1.0)), f.x), f.y); }
`;
const HEAD = `varying vec3 vGw; uniform sampler2D tGc; uniform vec2 uStreet; uniform sampler2D tReflect; uniform mat4 reflMatrix; uniform float reflEnabled;\n${NOISE_GLSL}${PROBE_GLSL}
vec3 streetMirror(vec3 w, vec3 r, float blur){
  if (reflEnabled > 0.5 && abs(w.y) < 0.24) { vec4 c = reflMatrix * vec4(w, 1.0); vec2 uv = c.xy / c.w; vec3 s = vec3(0.0); for (int i = -1; i <= 1; i++) s += texture2D(tReflect, clamp(uv + vec2(0.0015, 0.014) * float(i) * blur, 0.001, 0.999)).rgb; return s / 3.0; }
  return cityMirror(w, r, 1.5 + blur * 2.0); }\n`;

/** Tinta das faixas: cor lisa, legível de longe. */
export const lanePaint = () => flat({ vertexColors: true, color: 0xd2cfc6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

/** Piso sem textura. color: cor média do material de verdade; tint: usa a cor de cada peça. */
export function plainGround(color, { tint = false, offset = 0 } = {}) {
  const m = flat({ color, vertexColors: tint }); if (offset) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = offset; }
  return patchMaterial(m, 'piso', (s) => { s.uniforms.uStreet = STREET; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uStreet;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - 0.3 * uStreet.x;'); }); // molhado: mais escuro
}

/** Peças lisas do cenário: o que é piso (face para cima, rente ao chão) escurece na chuva como os outros pisos. */
export const wetFloor = (m) => patchMaterial(m, 'pisoLiso', (s) => {
  s.uniforms.uStreet = STREET; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFloor;').replace('#include <project_vertex>', '#include <project_vertex>\nvFloor = step(0.9, normal.y) * (1.0 - smoothstep(0.5, 1.2, transformed.y));');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uStreet; varying float vFloor;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - 0.3 * uStreet.x * vFloor;');
});

/**
 * Asfalto. name: imagem em public/textures; scale: repetições por metro; gain: clareia a imagem; mean: verde médio dela
 * (para as manchas não mudarem a cor); grid: malha de ruas da cidade, com a trilha dos pneus nas faixas.
 */
export function roadMaterial(name, { scale = 0.22, gain = 1.65, mean = 0.062, grid = false } = {}) {
  const c = tex(`${name}_c.webp`, { srgb: true, aniso: 4 }), m = flat({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), f = (v) => v.toFixed(4); m.userData.tex = [c]; // para o carregamento por distância
  return patchMaterial(m, `asfalto-${scale}-${gain}-${grid}`, (s) => {
    Object.assign(s.uniforms, { tGc: { value: c }, uStreet: STREET }, PLANAR, PROBE_UNIFORMS);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGw;').replace('#include <project_vertex>', '#include <project_vertex>\nvGw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <color_fragment>', `
        vec2 gp = vGw.xz; vec3 gc = texture2D(tGc, gp * ${f(scale)}).rgb * ${f(gain)}; gc *= clamp(0.62 + 0.38 * texture2D(tGc, gp.yx * 0.037).g / ${f(mean)}, 0.7, 1.3);
        ${grid ? `{ vec2 g2 = abs(mod(gp + 528.0, 96.0) - 48.0); float l = g2.x < 8.0 ? (g2.y < 8.0 ? -9.0 : g2.x) : g2.y < 8.0 ? g2.y : -9.0; float t = min(min(abs(l - 1.25), abs(l - 2.95)), min(abs(l - 5.15), abs(l - 6.85))); gc *= 1.0 - 0.2 * ( 1.0 - smoothstep( 0.05, 0.5, t ) ); }` : ''}
        float gWet = uStreet.x, gMir = uStreet.y, gPud = gWet > 0.01 ? smoothstep(0.5, 0.66, gnoise(gp * 0.15 + 3.0) * 0.68 + gnoise(gp * 0.55) * 0.32) * gWet : 0.0; diffuseColor.rgb *= gc * (1.0 - 0.45 * gWet) * (1.0 - 0.38 * gMir);`)
      .replace('#include <opaque_fragment>', `float gR = max(max(gWet * 0.42, gPud), gMir); if (gR > 0.004) { vec3 gv = normalize(vGw - cameraPosition); float nv = max(-gv.y, 0.0), fr = 0.03 + 0.97 * pow(1.0 - nv, 5.0); fr = mix(fr, 0.42 + 0.58 * fr, gMir); outgoingLight = mix(outgoingLight, streetMirror(vGw, vec3(gv.x, abs(gv.y), gv.z), 1.0 - 0.85 * max(gPud, gMir)), clamp(gR * fr * 0.6, 0.0, 0.6)); }\n#include <opaque_fragment>`);
  });
}

/** Água (mar, lagos e piscinas): cor lisa que clareia com o céu quando vista de raspão, e uma leitura de ondas. */
export function waterMaterial(color, waves, o = {}) {
  const m = flat({ color, ...o }); return patchMaterial(m, 'agua', (s) => {
    Object.assign(s.uniforms, { tW: { value: waves }, uSkyT: PROBE_UNIFORMS.uSkyT, uSkyH: PROBE_UNIFORMS.uSkyH, uWo: { value: waves.offset } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAw;').replace('#include <project_vertex>', '#include <project_vertex>\nvAw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAw; uniform sampler2D tW; uniform vec3 uSkyT, uSkyH; uniform vec2 uWo;').replace('#include <opaque_fragment>', `{ vec3 v = normalize(vAw - cameraPosition); vec2 w = texture2D(tW, vAw.xz * 0.045 + uWo * 6.0).xy - 0.5; float n = clamp(-v.y + dot(w, v.xz) * 0.22, 0.0, 1.0), f = 0.06 + 0.6 * pow(1.0 - n, 4.0); outgoingLight = mix(outgoingLight, mix(uSkyH, uSkyT, 0.3 + 0.5 * n), f); }\n#include <opaque_fragment>`);
  });
}
