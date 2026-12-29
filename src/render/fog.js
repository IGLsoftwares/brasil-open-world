/**
 * fog — perspectiva aérea: em vez de sumir numa cor única, o que está longe se dissolve na cor exata do
 * céu atrás dele (degradê do horizonte ao topo), então montanhas e prédios distantes nunca "acendem".
 *
 * Funciona trocando os trechos de neblina do Three.js, e por isso vale para todos os materiais. A cor do topo
 * do céu viaja empacotada em fog.near (24 bits); o início da neblina é calculado a partir de fog.far.
 */
import * as THREE from 'three';

THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogDir;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogDir = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vFogDir;
vec3 fogLinear(){
  #ifdef TONE_MAPPING
  return pow(fogColor, vec3(2.2)); // na tela, o Three.js entrega a cor já convertida para sRGB
  #else
  return fogColor;
  #endif
}
vec3 fogSky(vec3 d){ highp float p = fogNear; vec3 top = vec3(floor(p / 65536.0), floor(mod(p, 65536.0) / 256.0), mod(p, 256.0)) / 255.0; top *= top; return mix(fogLinear(), top, pow(clamp(d.y, 0.0, 1.0), 0.55)); }
#endif`;
// A neblina entra antes da conversão de cor, para casar com o céu também sem pós-processamento.
THREE.ShaderChunk.fog_fragment = '';
// Antes dela, a cor é saneada: um valor inválido ou negativo ficaria preso no laço espelho da rua → sonda → pintura.
THREE.ShaderChunk.tonemapping_fragment = `{ vec3 k = gl_FragColor.rgb; gl_FragColor.rgb = any(isnan(k)) ? vec3(0.0) : clamp(k, 0.0, 64.0); }
#ifdef USE_FOG
{ float fn = min(fogFar * 0.15, 60.0), fk = clamp((length(vFogDir) - fn) / (fogFar - fn), 0.0, 1.0); fk = fk * fk * (1.6 - 0.6 * fk); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogSky(normalize(vFogDir)), fk); }
#endif
` + THREE.ShaderChunk.tonemapping_fragment;

/** Empacota a cor do topo do céu (raiz quadrada, 8 bits por canal). */
export function packSky(c) { const b = (v) => Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 255); return b(c.r) * 65536 + b(c.g) * 256 + b(c.b); }
