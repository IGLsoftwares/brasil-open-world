/**
 * CarMaterial — um único material PBR para o carro inteiro. O tipo de cada vértice (CarGeo.K)
 * escolhe pintura, borracha, cromo, couro, lanterna…; pintura tem verniz (clearcoat), flocos
 * metálicos, pérola, fosco e cromado; por cima entram o desenho em duas cores (fórmula, sem textura), sujeira
 * que acumula embaixo, arranhões finos e discretos, carbono e gotas de chuva.
 */
import * as THREE from 'three';
import { withCity } from '../render/worldLight.js';

let shared = null;
function sharedTex() {
  if (shared) return shared;
  // R: ruído macio (sujeira) · G: arranhões finos · B: flocos · A: trama de carbono
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true });
  const chan = (draw) => { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, S, S); draw(); return g.getImageData(0, 0, S, S).data; };
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const val = (res) => { const a = new Float32Array(res * res).map(rnd); return (x, y) => { const fx = (x / S) * res, fy = (y / S) * res, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), at = (i, j) => a[((j + res) % res) * res + ((i + res) % res)]; return (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy; }; };
  const n1 = val(6), n2 = val(17), n3 = val(48), n4 = val(130);
  const scr = chan(() => { g.lineCap = 'round'; for (let k = 0; k < 150; k++) { const x = rnd() * S, y = rnd() * S, a = rnd() * 6.28, l = 14 + rnd() * 90, b = rnd() - 0.5; g.strokeStyle = `rgba(255,255,255,${0.12 + rnd() * 0.5})`; g.lineWidth = 0.5 + rnd() * 0.7; for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * l * 0.5 + b * 20, y + oy + Math.sin(a) * l * 0.5, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); } } });
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4; d[i] = 255 * (n1(x, y) * 0.42 + n2(x, y) * 0.28 + n3(x, y) * 0.18 + n4(x, y) * 0.12); d[i + 1] = scr[i]; d[i + 2] = rnd() * 255; const cx = Math.floor(x / 16) % 2, cy = Math.floor(y / 16) % 2, u = cx ^ cy ? (x % 16) / 16 : (y % 16) / 16; d[i + 3] = 255 * (0.25 + 0.75 * Math.sin(u * Math.PI)) * (cx ^ cy ? 1 : 0.55); }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  const e = document.createElement('canvas'); e.width = e.height = 4; const blank = new THREE.CanvasTexture(e); blank.colorSpace = THREE.SRGBColorSpace;
  shared = { noise: t, blank }; return shared;
}

export const CAR_ENV = { wet: { value: 0 }, time: { value: 0 } };

export function makeCarMaterial({ physical = true } = {}) {
  const T = sharedTex(), C = (h) => ({ value: new THREE.Color(h) });
  const u = {
    uPaint: C(0xcccccc), uPaint2: C(0x111111), uAccent: C(0x7a1518), uRim: C(0xc8ccd0), uCaliper: C(0xb01818), uFinish: { value: new THREE.Vector4(0.3, 0.55, 1, 1) }, uPearl: { value: 0 }, uFx: { value: 0 }, uPat: { value: new THREE.Vector4(0, 0, 1, 0) }, uPatC: C(0x15171a), uPatL: C(0xf2f2f2), uLivOn: { value: 0 }, uDirt: { value: 0.1 }, uScratch: { value: 0.12 }, uDamage: { value: 0 },
    uL: { value: new THREE.Vector4(0, 0, 0, 0) }, uSig: { value: new THREE.Vector2(0, 0) }, uLivery: { value: T.blank }, uDims: { value: new THREE.Vector4(0, 2.4, 1, 1.5) }, uNoise: { value: T.noise }, uWetC: CAR_ENV.wet, uTimeC: CAR_ENV.time, uGlow: { value: 1 }, uHeadC: { value: new THREE.Color(0.92, 0.96, 1) }, uTail: { value: 1 },
  };
  const m = physical ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.04 }) : new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 1, metalness: 1 });
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC; attribute vec4 aP; varying vec3 vCC; flat varying float vK; varying vec2 vRM; varying vec3 vOP; varying vec3 vON;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCC = pow(aC.rgb / 255.0, vec3(2.2)); vK = aC.a; vRM = aP.rg; vOP = position; vON = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vCC; flat varying float vK; varying vec2 vRM; varying vec3 vOP; varying vec3 vON;
      uniform vec3 uPaint, uPaint2, uAccent, uRim, uCaliper, uPatC, uPatL; uniform vec4 uFinish, uL, uDims, uPat; uniform vec2 uSig; uniform float uPearl, uFx, uLivOn, uDirt, uScratch, uDamage, uWetC, uTimeC, uGlow, uTail; uniform vec3 uHeadC; uniform sampler2D uLivery, uNoise;
      float kIs(float k) { return step(abs(vK - k), 0.5); }
      // desenho em duas cores: x = quanto entra a segunda cor, y = quanto entra o filete. d < 0 é dentro; e = largura de um pixel em metros
      vec2 paintPat(vec3 p, float e) {
        float id = uPat.x, o = uPat.y, s = uPat.z, z = p.z - uDims.x, L = uDims.y, H = uDims.w, t = z / L, d = 1.0, l = 1.0;
        if (id < 1.5) { d = abs(abs(p.x - o * 0.4) - 0.045 - 0.1 * s) - 0.1 * s; }
        else if (id < 2.5) { float a = abs(p.x - o * 0.4); d = a - 0.19 * s; l = abs(a - 0.19 * s - 0.038) - 0.012; }
        else if (id < 3.5) { float a = p.x + 0.3 - o * 0.4; d = abs(a) - 0.12 * s; l = abs(a - 0.12 * s - 0.05) - 0.016; }
        else if (id < 4.5) { d = p.y - (0.47 + o * 0.2) * H; l = abs(d) - 0.013 * s; }
        else if (id < 5.5) { d = (0.7 + o * 0.18) * H - p.y; l = abs(d) - 0.013 * s; }
        else if (id < 6.5) return vec2(1.0 - smoothstep(o - 0.75 * s, o + 0.75 * s, t), 0.0);
        else if (id < 7.5) return vec2(1.0 - smoothstep(0.4 + o * 0.3 - 0.24 * s, 0.4 + o * 0.3 + 0.24 * s, p.y / H), 0.0);
        else if (id < 8.5) { d = (z - (p.y - 0.5) * 0.9 - o * L * 0.8) * 0.743; l = abs(d) - 0.03 * s; }
        else if (id < 9.5) { d = (L * 0.5 - o * L * 0.45 + abs(p.x) * 0.45 - z) * 0.912; l = abs(d) - 0.022 * s; }
        else if (id < 10.5) { d = -p.x + o * 0.4; l = abs(d) - 0.02 * s; }
        else if (id < 11.5) { float a = p.y - (0.45 + o * 0.22) * H; d = abs(a) - 0.03 * s; l = abs(a + 0.03 * s + 0.024) - 0.008; }
        else if (id < 12.5) { vec3 q = (p + vec3(o, 0.0, o * 2.0)) * vec3(5.0, 6.6, 3.4) / s; float f = sin(q.x + 1.7 * sin(q.z * 1.3 + q.y)) + sin(q.z * 1.4 + 1.9 * sin(q.y * 1.2 - q.x * 0.8)); d = (0.45 - f) * 0.09 * s; l = (f + 0.75) * 0.09 * s; }
        else if (id < 13.5) { float a = p.y - (0.42 + o * 0.2 - t * 0.13) * H; d = abs(a) - 0.03 * s; l = abs(abs(a) - 0.066 * s) - 0.02 * s; }
        else { float k = (z + p.y * 0.8) / (0.34 * s), f = abs(fract(k) - 0.5), w = 0.5 * smoothstep(0.75 + o * 0.5, -0.95 + o * 0.5, t); d = (f - w) * 0.34 * s * 0.78; }
        return vec2(clamp(0.5 - d / e, 0.0, 1.0), clamp(0.5 - l / e, 0.0, 1.0));
      }
      vec4 livery(vec3 p, vec3 n) {
        vec3 a = abs(n); float z = (p.z - uDims.x) / (2.0 * uDims.y); vec2 q;
        if (a.x > a.y * 0.85 && a.x > a.z * 0.8) q = n.x > 0.0 ? vec2(0.5 - z, (1.0 - p.y / uDims.w) * 0.2222) : vec2(0.5 + z, 0.2222 + (1.0 - p.y / uDims.w) * 0.2222);
        else if (a.y > a.z * 0.7) q = vec2(0.5 + z, 0.4444 + (0.5 - p.x / (2.0 * uDims.z)) * 0.3333);
        else q = n.z > 0.0 ? vec2(0.25 + p.x / (4.0 * uDims.z), 0.7778 + (1.0 - p.y / uDims.w) * 0.2222) : vec2(0.75 - p.x / (4.0 * uDims.z), 0.7778 + (1.0 - p.y / uDims.w) * 0.2222);
        float lod = log2(max(length(dFdx(p)), length(dFdy(p))) * float(textureSize(uLivery, 0).x) / (2.0 * uDims.y) + 1e-5); return textureLod(uLivery, clamp(q, 0.002, 0.998), max(0.0, lod));
      }`)
      .replace('#include <color_fragment>', `
        vec3 cN = normalize(vON), cA = abs(cN); float isP = kIs(1.0), isP2 = kIs(2.0), pnt = isP + isP2; float rgh = vRM.x, met = vRM.y, coat = 0.0, scr = 0.0, dirt = 0.0; vec3 col = vCC, emi = vec3(0.0);
        vec2 uvT = cA.y > 0.6 ? vOP.xz : cA.x > cA.z ? vOP.zy : vOP.xy;
        vec4 nz = texture2D(uNoise, uvT * 0.9); vec3 pxA = fwidth(vOP); float pxE = max(pxA.x, max(pxA.y, pxA.z)) * 1.2 + 1e-5;
        if (pnt > 0.5 && !gl_FrontFacing) { float g = texture2D(uNoise, uvT * 6.0).r; col = vec3(0.12, 0.122, 0.126) * (0.7 + g * 0.6); rgh = 0.9; met = 0.0; pnt = 0.0; } // forro interno
        else if (pnt > 0.5) {
          col = isP > 0.5 ? uPaint : uPaint2; rgh = uFinish.x; met = uFinish.y; coat = uFinish.z; if (isP2 > 0.5 && vRM.x > 0.4) { rgh = max(rgh, vRM.x); coat *= 0.35; }
          if (uPat.x > 0.5 && isP > 0.5) { // segunda cor e filete, com o material escolhido
            vec2 pm = paintPat(vOP, pxE); vec3 c2 = uPatC; float r2 = rgh, m2 = met, k2 = coat; if (uPat.w > 2.5) { c2 = vec3(0.012) + vec3(0.075) * texture2D(uNoise, uvT * 3.2).a; r2 = 0.28; m2 = 0.35; k2 = 1.0; } else if (uPat.w > 1.5) { r2 = 0.36; m2 = 0.0; k2 = 1.0; } else if (uPat.w > 0.5) { r2 = 0.72; m2 = 0.1; k2 = 0.0; }
            col = mix(col, c2, pm.x); rgh = mix(rgh, r2, pm.x); met = mix(met, m2, pm.x); coat = mix(coat, k2, pm.x); col = mix(col, uPatL, pm.y); rgh = mix(rgh, 0.4, pm.y); met = mix(met, 0.0, pm.y);
          }
          if (uFx > 3.5) { float br = texture2D(uNoise, vec2(uvT.x * 1.7, uvT.y * 34.0)).r; rgh = clamp(rgh + (br - 0.5) * 0.35, 0.05, 1.0); col *= 0.82 + br * 0.3; } // metal escovado: riscos finos ao longo do carro
          if (uLivOn > 0.5) { vec4 lv = livery(vOP, cN); col = mix(col, lv.rgb, lv.a); met = mix(met, min(met, 0.25), lv.a); rgh = mix(rgh, 0.38, lv.a); }
        } else if (vK > 8.5 && vK < 9.5) { col = uAccent * vCC; float g = texture2D(uNoise, uvT * 5.0).r; rgh = 0.45 + g * 0.25; col *= 0.75 + g * 0.5; }
        else if (vK > 9.5 && vK < 10.5) { float g = texture2D(uNoise, uvT * 6.0).r; col *= 0.7 + g * 0.6; }
        else if (kIs(16.0) > 0.5) { col = uRim * vCC; } else if (kIs(15.0) > 0.5) col = uCaliper;
        else if (kIs(13.0) > 0.5) { float w = texture2D(uNoise, uvT * 3.2).a; col = vec3(0.012) + vec3(0.075) * w; rgh = 0.28; met = 0.35; coat = 1.0; }
        else if (kIs(19.0) > 0.5) coat = 1.0;
        else if (kIs(4.0) > 0.5) { float fl = 0.5 + 0.5 * sin(vOP.x * 520.0); col *= 0.45 + 0.35 * fl; met = 0.6; rgh = 0.12 + 0.1 * fl; emi = uHeadC * uL.x; col *= mix(vec3(1.0), uHeadC, 0.7); coat = 1.0; } else if (kIs(5.0) > 0.5) { emi = vec3(1.0, 0.03, 0.03) * uL.y; coat = 1.0; }
        else if (kIs(6.0) > 0.5) { emi = vec3(1.0, 0.42, 0.03) * (vOP.x > 0.0 ? uSig.x : uSig.y); coat = 1.0; } else if (kIs(7.0) > 0.5) { emi = vec3(0.95, 0.97, 1.0) * uL.z; coat = 1.0; }
        else if (kIs(12.0) > 0.5) { col *= 0.5; rgh = 0.2; } else if (kIs(18.0) > 0.5) { float g = texture2D(uNoise, vec2(length(vOP.yz) * 9.0, 0.3)).r; rgh += g * 0.15; emi = vec3(1.0, 0.18, 0.03) * max(0.0, uGlow - 1.0); }
        if (uL.w > 0.01 && (kIs(10.0) + kIs(9.0) + kIs(12.0)) > 0.5) emi += (col * 0.5 + 0.0035) * uL.w * vec3(0.86, 0.92, 1.0) * (0.3 + 0.7 * clamp(0.5 + 0.5 * cN.y - 0.35 * cN.z, 0.0, 1.0)); // painel aceso clareia a cabine: dá para ler as formas à noite
        if (vK > 4.5 && vK < 7.5) { col *= 0.08 + 0.92 * uTail; emi *= 0.3 + 0.7 * uTail; } // lanterna fumê
        // sujeira: acumula embaixo e atrás das rodas; arranhões finos só de perto e bem sutis
        if (vK < 2.5 || kIs(16.0) > 0.5 || kIs(13.0) > 0.5 || kIs(17.0) > 0.5 || kIs(19.0) > 0.5) {
          float hgt = kIs(16.0) + kIs(17.0) > 0.5 ? 0.55 : ( 1.0 - smoothstep( 0.08, 0.75, vOP.y ) ); float n0 = texture2D(uNoise, uvT * 0.37).r * 0.6 + nz.r * 0.4;
          dirt = clamp(uDirt * (0.18 + 1.5 * hgt) * smoothstep(0.62 - 0.45 * hgt, 0.95 - 0.3 * hgt, n0 + uDirt * 0.35), 0.0, 0.85) * (1.0 - 0.6 * uWetC);
          col = mix(col, vec3(0.115, 0.085, 0.058), dirt); rgh = mix(rgh, 0.92, dirt); met *= 1.0 - dirt; coat *= 1.0 - dirt * 0.95;
          scr = (texture2D(uNoise, uvT * 1.3 + 0.37).g * 0.8 + texture2D(uNoise, uvT.yx * 0.6).g * 0.6) * clamp(uScratch + uDamage * 1.6, 0.0, 1.0) * (pnt + kIs(16.0) + kIs(19.0) * 0.6);
          col = mix(col, vec3(0.62), scr * 0.3); rgh = min(1.0, rgh + scr * 0.25);
        }
        diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rgh, 0.03, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = met;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float d = length(vViewPosition); float big = step(1.5, uFx) * step(uFx, 2.5); vec3 fl = texture2D(uNoise, uvT * mix(26.0, 9.0, big)).bbb - 0.5; float fk = pnt * uFinish.w * uFinish.y * ( 1.0 - smoothstep( 2.0, 9.0, d ) );
          normal = normalize(normal + (vec3(fl.x, texture2D(uNoise, uvT.yx * 23.0).b - 0.5, 0.0)) * (0.16 + 0.2 * big) * fk + vec3(scr * 0.12) );
          if (uWetC > 0.02 && d < 12.0 && pnt + kIs(19.0) > 0.5) { vec2 g = uvT * 42.0; vec2 id = floor(g), f = fract(g) - 0.5; float h = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5); vec2 o = vec2(h - 0.5, fract(h * 17.0) - 0.5) * 0.5; float r = length(f - o), k = 0.12 + 0.2 * fract(h * 91.0); float drop = ( 1.0 - smoothstep( k * 0.6, k, r ) ) * step(1.0 - uWetC * 0.55, fract(h * 53.0)); normal = normalize(normal + vec3((f - o) / k, 0.0) * drop * 0.7); } }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += emi;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= coat; material.clearcoatRoughness = max(material.clearcoatRoughness, 0.03 + scr * 0.18 + dirt * 0.5);
        #endif
        if (uFx > 0.5 && pnt > 0.5) { // candy escurece de lado, como verniz tingido; camaleão muda para a segunda cor conforme o ângulo
          float nv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); if (uFx < 1.5) { float k = 0.42 + 0.58 * nv; vec3 c = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(0.35)) * k + (1.0 - k) * 0.55; material.diffuseColor *= c * k * 1.25; material.specularColor *= mix(vec3(1.0), c, 0.7) * k * 1.15; }
          else if (uFx > 2.5 && uFx < 3.5) { float k = smoothstep(0.3, 0.92, 1.0 - nv); material.diffuseColor = mix(material.diffuseColor, uPatC * (1.0 - metalnessFactor) * 1.1, k); material.specularColor = mix(material.specularColor, mix(vec3(0.04), uPatC, metalnessFactor), k); } }
        if (uPearl > 0.0 && pnt > 0.5) { float nv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); material.diffuseColor = mix(material.diffuseColor, mix(material.diffuseColor, material.diffuseColor.brg, 0.45) * 1.2 + 0.02, uPearl * pow(1.0 - nv, 2.6)); material.specularColor = mix(material.specularColor, mix(material.specularColor, material.specularColor.gbr, 0.6) * 1.25 + 0.05, uPearl * pow(1.0 - nv, 2.0)); }`);
  };
  m.customProgramCacheKey = () => `car-${physical ? 1 : 0}`;
  m.defines = { ...m.defines, CITY_COAT: 'coat', LAMP_MUL: '(1.0 - 0.85 * max(kIs(10.0), max(kIs(9.0), kIs(12.0))))' }; // interior fica sob o teto
  return withCity(m);
}

/** Acabamentos: [rugosidade, metal, verniz, flocos], pérola, efeito (1 candy, 2 flocos grandes, 3 camaleão, 4 escovado). */
const FIN = [[[0.32, 0.55, 1, 1], 0], [[0.38, 0.0, 1, 0], 0], [[0.3, 0.45, 1, 0.7], 0.7], [[0.72, 0.25, 0, 0.3], 0], [[0.46, 0.45, 0.25, 0.4], 0], [[0.05, 1.0, 1, 0], 0], [[0.24, 0.7, 1, 0.5], 0, 1], [[0.34, 0.7, 1, 1], 0, 2], [[0.28, 0.6, 1, 0.6], 0, 3], [[0.36, 0.85, 0.3, 0], 0, 4], [[0.6, 0.7, 0, 0.7], 0]];
export function applyFinish(mat, id) { const u = mat.userData.u, f = FIN[id] || FIN[0]; u.uFinish.value.set(...f[0]); u.uPearl.value = f[1]; u.uFx.value = f[2] || 0; }
/** Desenho em duas cores escolhido na oficina. */
export function applyPattern(mat, m) { const u = mat.userData.u; u.uPat.value.set(m.pattern || 0, m.patO || 0, m.patW || 1, m.patM || 0); u.uPatC.value.set(m.patC ?? 0x15171a); u.uPatL.value.set(m.patL ?? 0xf2f2f2); }

export function makeGlassMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0x10151a, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.4, depthWrite: false, envMapIntensity: 1.5 }), crack = (m.userData.crack = { value: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uCrack = crack;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vGP; uniform float uCrack;
      vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      float cracks(vec2 p) { vec2 n = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); float d = length(g + h2(n + g) - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }`)
      .replace('#include <opaque_fragment>', `{ float nv = clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0); float fr = pow(1.0 - nv, 3.0); float sp = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); diffuseColor.a = clamp(max(diffuseColor.a, fr * 0.85 + min(sp, 1.0) * 0.55), 0.0, 1.0);
        if (uCrack > 0.0) { vec2 q = abs(normal.x) > 0.7 ? vGP.zy : vGP.xy; float c = 1.0 - smoothstep(0.0, 0.05, cracks(q * 7.0)); c = max(c, 0.6 * (1.0 - smoothstep(0.0, 0.05, cracks(q * 17.0)))); c *= smoothstep(1.0 - uCrack, 1.25 - uCrack, h2(floor(q * 1.7)).x * 0.5 + 0.55); outgoingLight = mix(outgoingLight, vec3(0.75), c * 0.8); diffuseColor.a = max(diffuseColor.a, c * 0.85); } }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'car-glass';
  return m;
}
