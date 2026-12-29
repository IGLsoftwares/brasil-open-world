/**
 * PostProcessing — pipeline HDR próprio (sem dependências extras):
 *
 *  1. Cena → render target HDR (HalfFloat, MSAA quando a qualidade permite) com textura de profundidade.
 *  2. Bloom emissivo: filtro de brilho com joelho suave + cadeia de mips (downsample 13-tap /
 *     upsample em tenda), no estilo dos motores modernos. Janelas, postes, faróis, letreiros e o sol brilham.
 *  3. Luz volumétrica (god rays): máscara do céu próxima ao sol + desfoque radial em direção a ele,
 *     ocluída por prédios, árvores e nuvens.
 *     Nas qualidades altas entra também o ar volumétrico (VolumetricAir): sol, postes e faróis.
 *  4. Oclusão de ambiente (AO): escurece cantos e o encontro do carro com o chão, lendo só a profundidade.
 *  5. Composição: exposição que se adapta à cena, mapeamento tonal que preserva a cor das luzes, color grading
 *     (balanço de branco, lift/gamma/gain, contraste, saturação), sombras frias, vinheta, granulado de filme e sRGB.
 */
import * as THREE from 'three';
import { VolumetricAir } from './VolumetricAir.js';

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const PREFILTER = /* glsl */ `
uniform sampler2D tInput; uniform float threshold; uniform float knee; uniform vec2 texel; varying vec2 vUv;
vec3 s(vec2 o){ return texture2D(tInput, vUv + o * texel).rgb; }
void main(){
  // média de 4 amostras (anti-cintilação) antes do limiar
  vec3 c = (s(vec2(-1.0,-1.0)) + s(vec2(1.0,-1.0)) + s(vec2(-1.0,1.0)) + s(vec2(1.0,1.0))) * 0.25;
  c = min(c, vec3(24.0)); c /= 1.0 + 0.045 * max(c.r, max(c.g, c.b)); // um pontinho muito forte não vira um clarão
  float br = max(c.r, max(c.g, c.b));
  float rq = clamp(br - threshold + knee, 0.0, 2.0 * knee);
  rq = (rq * rq) / (4.0 * knee + 1e-4);
  float w = max(rq, br - threshold) / max(br, 1e-4);
  gl_FragColor = vec4(c * w, 1.0);
}`;

const DOWN = /* glsl */ `
uniform sampler2D tInput; uniform vec2 texel; varying vec2 vUv;
vec3 s(float x, float y){ return texture2D(tInput, vUv + vec2(x, y) * texel).rgb; }
void main(){
  vec3 a = s(-2.,-2.), b = s(0.,-2.), c = s(2.,-2.);
  vec3 d = s(-2., 0.), e = s(0., 0.), f = s(2., 0.);
  vec3 g = s(-2., 2.), h = s(0., 2.), i = s(2., 2.);
  vec3 j = s(-1.,-1.), k = s(1.,-1.), l = s(-1., 1.), m = s(1., 1.);
  vec3 o = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  gl_FragColor = vec4(o, 1.0);
}`;

const UP = /* glsl */ `
uniform sampler2D tInput; uniform sampler2D tBase; uniform vec2 texel; uniform float radius; varying vec2 vUv;
vec3 s(float x, float y){ return texture2D(tInput, vUv + vec2(x, y) * texel * radius).rgb; }
void main(){
  vec3 o = s(0.,0.) * 4.0 + (s(-1.,0.) + s(1.,0.) + s(0.,-1.) + s(0.,1.)) * 2.0 + s(-1.,-1.) + s(1.,-1.) + s(-1.,1.) + s(1.,1.);
  gl_FragColor = vec4(o / 16.0 * 0.82 + texture2D(tBase, vUv).rgb, 1.0); // cada volta mais larga pesa um pouco menos
}`;

const RAYMASK = /* glsl */ `
uniform sampler2D tScene; uniform sampler2D tDepth; uniform vec2 sunUv; uniform float aspect; varying vec2 vUv;
void main(){
  float d = texture2D(tDepth, vUv).x;
  float sky = step(0.99999, d);
  vec3 c = texture2D(tScene, vUv).rgb;
  vec2 dv = (vUv - sunUv) * vec2(aspect, 1.0);
  float glow = pow(max(0.0, 1.0 - length(dv) * 1.6), 3.0);
  float lum = dot(min(c, vec3(4.0)), vec3(0.299, 0.587, 0.114));
  gl_FragColor = vec4(vec3(sky * glow * lum), 1.0);
}`;

const RAYBLUR = /* glsl */ `
uniform sampler2D tInput; uniform vec2 sunUv; uniform float stepScale; varying vec2 vUv;
void main(){
  vec2 delta = (sunUv - vUv) * stepScale / 40.0;
  vec2 uv = vUv; float decay = 1.0; vec3 acc = vec3(0.0);
  for (int i = 0; i < 40; i++) { acc += texture2D(tInput, uv).rgb * decay; decay *= 0.965; uv += delta; }
  gl_FragColor = vec4(acc / 18.0, 1.0);
}`;

/** Oclusão de ambiente: quanto cada ponto está "abafado" pelos vizinhos. Guarda também a distância, usada para não borrar bordas. */
const AO = (n) => /* glsl */ `
uniform sampler2D tDepth; uniform mat4 pInv; uniform vec2 texel; uniform vec3 uP; varying vec2 vUv;
vec3 vp(vec2 uv){ vec4 p = pInv * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main(){
  vec3 p = vp(vUv); float z = -p.z; if (z > 130.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
  vec3 r = vp(vUv + vec2(texel.x, 0.0)) - p, l = p - vp(vUv - vec2(texel.x, 0.0)), t = vp(vUv + vec2(0.0, texel.y)) - p, b = p - vp(vUv - vec2(0.0, texel.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
  float R = uP.z * (1.0 + z * 0.012), R2 = R * R, rnd = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), sum = 0.0; vec2 px = min(R * uP.xy / z, vec2(0.22)); px = max(px, texel * 3.0);
  for (int i = 0; i < ${n}; i++) { float a = (float(i) + 0.3 + 0.7 * rnd) / float(${n}), g = rnd * 6.2832 + float(i) * 2.4; vec3 v = vp(vUv + vec2(cos(g), sin(g)) * a * px) - p; float vv = dot(v, v), vn = dot(v, n) - 0.012 - z * 0.0016, f = max(R2 - vv, 0.0) / R2; sum += f * f * max(vn, 0.0) / (vv + 0.02 * R); }
  float ao = clamp(1.0 - sum * 1.9 * R / float(${n}), 0.0, 1.0); gl_FragColor = vec4(mix(ao, 1.0, smoothstep(55.0, 125.0, z)), z, 0.0, 1.0);
}`;
const AOBLUR = /* glsl */ `
uniform sampler2D tInput; uniform vec2 dir; varying vec2 vUv;
void main(){ vec2 c = texture2D(tInput, vUv).rg; float s = c.r * 1.2, w = 1.2, k = 6.0 / (0.25 + c.g * 0.05); for (int i = 1; i <= 3; i++) for (int j = -1; j <= 1; j += 2) { vec2 q = texture2D(tInput, vUv + dir * float(i * j)).rg; float g = (1.0 - float(i) * 0.24) * max(0.0, 1.0 - abs(q.g - c.g) * k); s += q.r * g; w += g; } gl_FragColor = vec4(s / w, c.g, 0.0, 1.0); }`;
/** Fotômetro: mede a claridade média da cena (o centro pesa mais) e caminha até ela aos poucos, como o olho. */
const METER = /* glsl */ `
uniform sampler2D tScene; uniform sampler2D tPrev; uniform float rate; varying vec2 vUv;
void main(){ float s = 0.0, w = 0.0; for (int j = 0; j < 7; j++) for (int i = 0; i < 9; i++) { vec2 u = (vec2(float(i), float(j)) + 0.5) / vec2(9.0, 7.0); float k = exp(-3.2 * dot(u - 0.5, u - 0.5)), l = dot(min(texture2D(tScene, u).rgb, vec3(6.0)), vec3(0.2126, 0.7152, 0.0722)); s += log2(max(l, 0.0) + 0.004) * k; w += k; }
  float a = s / w, p = texture2D(tPrev, vec2(0.5)).r; gl_FragColor = vec4(mix(p, a, rate), 0.0, 0.0, 1.0); }`;

const COMPOSITE = /* glsl */ `
uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tRays; uniform sampler2D tAir; uniform sampler2D tAO; uniform sampler2D tMeter;
uniform float exposure, bloomStrength, raysStrength, saturation, contrast, vignette, grain, time, useGrade, aoK, adapt, cool; uniform vec2 res;
uniform vec3 raysColor, whiteBalance, lift, gamma, gain;
varying vec2 vUv;
#if MB > 0
/**
 * Desfoque de velocidade: cada ponto da cena risca na direção em que ele de fato andou na tela enquanto o
 * "obturador" ficou aberto. Só conta o deslocamento do carro (girar a câmera não borra). Perto e nas bordas
 * risca muito, o horizonte fica nítido. Os carros são caixas com movimento próprio: o do jogador não borra.
 */
uniform sampler2D tDepth; uniform mat4 uVP, uIVP; uniform vec3 uMove; uniform float uMbOn, uMbSide; uniform vec4 uBoxA[4], uBoxB[4], uBoxC[4];
vec3 ppMotion(vec3 c){
  vec4 p4 = uIVP * vec4(vec3(vUv, texture2D(tDepth, vUv).x) * 2.0 - 1.0, 1.0); vec3 p = p4.xyz / p4.w, D = uMove;
  for (int i = 0; i < 4; i++) { vec4 A = uBoxA[i], B = uBoxB[i]; vec2 d = p.xz - A.xy, q = vec2(d.x * A.w - d.y * A.z, d.x * A.z + d.y * A.w); float y = p.y - B.z - q.y * uBoxC[i].w; if (abs(q.x) < B.x && abs(q.y) < B.y && y > 0.05 && y < B.w) D = mix(D, uBoxC[i].xyz, smoothstep(0.05, 0.17, y) * min(1.0, min(B.x - abs(q.x), B.y - abs(q.y)) * 6.0)); } // sem degrau entre o carro nítido e o chão riscado
  if (dot(D, D) < 1e-6) return c;
  vec4 a = uVP * vec4(p - D * uMbSide, 1.0); if (a.w < 0.25) { float w0 = (uVP * vec4(p, 1.0)).w; a = uVP * vec4(p - D * uMbSide * clamp((w0 - 0.25) / max(w0 - a.w, 1e-3), 0.0, 1.0), 1.0); }
  vec2 v = (a.xy / max(a.w, 0.2)) * 0.5 + 0.5 - vUv; float l = length(v); if (l < 0.0008) return c; v *= min(1.0, 0.07 / l);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec3 s = c; for (int i = 1; i < MB; i++) s += min(texture2D(tScene, vUv + v * (float(i) - 0.5 + j) / float(MB)).rgb, vec3(24.0)); return s / float(MB);
}
#endif
vec3 ppRRTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 ppAces(vec3 c){
  const mat3 I = mat3(vec3(0.59719,0.07600,0.02840), vec3(0.35458,0.90834,0.13383), vec3(0.04823,0.01566,0.83777));
  const mat3 O = mat3(vec3(1.60475,-0.10208,-0.00327), vec3(-0.53108,1.10813,-0.07276), vec3(-0.07367,-0.00605,1.07602));
  c = I * (c / 0.6); c = ppRRTFit(c); return clamp(O * c, 0.0, 1.0);
}
/** Mapeamento tonal: a curva de cinema (ACES) misturada com a mesma curva aplicada só ao brilho. O branco do carro ganha degradê e a lanterna continua vermelha. */
vec3 ppTone(vec3 c){ float m = max(max(c.r, c.g), max(c.b, 1e-4)); vec3 a = ppAces(c), h = c / m * ppAces(vec3(m)).g; return mix(h, a, 0.62 + 0.3 * smoothstep(1.5, 9.0, m)); }
vec3 ppSRGB(vec3 c){ return mix(pow(c, vec3(1.0/2.4)) * 1.055 - 0.055, c * 12.92, step(c, vec3(0.0031308))); }
float ppHash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
void main(){
  vec3 c = texture2D(tScene, vUv).rgb;
  #if MB > 0
  if (uMbOn > 0.5) c = ppMotion(c);
  #endif
  if (aoK > 0.0) { float o = mix(1.0, texture2D(tAO, vUv).r, aoK * (1.0 - smoothstep(0.9, 2.6, max(c.r, max(c.g, c.b))))); c *= vec3(o * (0.93 + 0.07 * o), o * (0.965 + 0.035 * o), o); } // sombra de contato levemente azulada
  c += texture2D(tBloom, vUv).rgb * bloomStrength;
  c += texture2D(tRays, vUv).rgb * raysColor * raysStrength + texture2D(tAir, vUv).rgb;
  c *= exposure * (adapt > 0.0 ? clamp(exp2((-2.5 - texture2D(tMeter, vec2(0.5)).r) * 0.34 * adapt), 0.74, 1.18) : 1.0);
  if (useGrade > 0.5) c *= whiteBalance;
  c = ppSRGB(ppTone(c));
  if (useGrade > 0.5) {
    c = pow(max(vec3(0.0), gain * (c + lift * (1.0 - c))), 1.0 / gamma);
    c = (c - 0.5) * contrast + 0.5;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, saturation * mix(0.66, 1.0, smoothstep(0.02, 0.45, l))); // sombra perde um pouco de cor, como em foto
    c += vec3(-0.016, 0.001, 0.026) * cool * (1.0 - smoothstep(0.0, 0.42, l)) * smoothstep(0.0, 0.06, l) + vec3(0.012, 0.004, -0.014) * cool * smoothstep(0.55, 0.95, l); // sombras frias, luzes quentes
    vec2 q = vUv - 0.5;
    c *= mix(1.0, ( 1.0 - smoothstep( 0.2, 0.85, length(q * vec2(1.1, 1.0)) ) ), vignette);
    if (grain > 0.0) { vec2 g = floor(vUv * res); float n = ppHash(g + time * 61.7) + ppHash(g.yx * 1.31 + time * 37.1) - 1.0; c += n * grain * (1.0 - 0.6 * l); } // granulado de filme: mais forte no escuro
  }
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

export class PostProcessing {
  constructor(renderer) {
    this.renderer = renderer;
    this.enabled = true;
    this.bloom = true; this.glow = 1; // força do clarão (Configurações)
    this.rays = true;
    this.grade = true;
    this.samples = 0;
    this.levels = 6;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
    const rt = (w, h, opts = {}) => {
      const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...opts });
      t.texture.generateMipmaps = false;
      t.texture.minFilter = t.texture.magFilter = THREE.LinearFilter;
      return t;
    };
    this._rt = rt;
    this.sceneRT = null;
    this.down = [];
    this.up = [];
    this.rayA = rt(8, 8);
    this.rayB = rt(8, 8);
    this.airA = rt(8, 8);
    this.airB = rt(8, 8);
    this.aoA = rt(8, 8);
    this.aoB = rt(8, 8);
    this.meter = [rt(1, 1), rt(1, 1)];
    this.aoSteps = 0;
    this.grain = 0;
    this._proj = new THREE.Vector3();
    const mat = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    const v4 = () => [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 1));
    this.m = {
      prefilter: mat(PREFILTER, { tInput: { value: null }, threshold: { value: 1.0 }, knee: { value: 0.5 }, texel: { value: new THREE.Vector2() } }),
      down: mat(DOWN, { tInput: { value: null }, texel: { value: new THREE.Vector2() } }),
      up: mat(UP, { tInput: { value: null }, tBase: { value: null }, texel: { value: new THREE.Vector2() }, radius: { value: 1 } }),
      raymask: mat(RAYMASK, { tScene: { value: null }, tDepth: { value: null }, sunUv: { value: new THREE.Vector2() }, aspect: { value: 1 } }),
      rayblur: mat(RAYBLUR, { tInput: { value: null }, sunUv: { value: new THREE.Vector2() }, stepScale: { value: 1 } }),
      composite: mat(COMPOSITE, {
        tScene: { value: null }, tBloom: { value: null }, tRays: { value: null }, tAir: { value: null }, tAO: { value: null }, tMeter: { value: null }, aoK: { value: 0 }, adapt: { value: 0 }, cool: { value: 0.8 }, res: { value: new THREE.Vector2(1, 1) },
        exposure: { value: 1 }, bloomStrength: { value: 0.5 }, raysStrength: { value: 0 },
        raysColor: { value: new THREE.Color(1, 0.9, 0.75) }, whiteBalance: { value: new THREE.Color(1, 1, 1) },
        lift: { value: new THREE.Vector3() }, gamma: { value: new THREE.Vector3(1, 1, 1) }, gain: { value: new THREE.Vector3(1, 1, 1) },
        saturation: { value: 1.05 }, contrast: { value: 1.05 }, vignette: { value: 0.35 }, grain: { value: 0.012 },
        time: { value: 0 }, useGrade: { value: 1 },
        tDepth: { value: null }, uVP: { value: new THREE.Matrix4() }, uIVP: { value: new THREE.Matrix4() }, uMove: { value: new THREE.Vector3() }, uMbOn: { value: 0 }, uMbSide: { value: 1 }, uBoxA: { value: v4() }, uBoxB: { value: v4() }, uBoxC: { value: v4() },
      }),
    };
    this.mb = 0; this.m.composite.defines = { MB: 0 };
    this._ao = (n) => mat(AO(n), { tDepth: { value: null }, pInv: { value: new THREE.Matrix4() }, texel: { value: new THREE.Vector2() }, uP: { value: this._proj } });
    this.m.aoblur = mat(AOBLUR, { tInput: { value: null }, dir: { value: new THREE.Vector2() } });
    this.m.meter = mat(METER, { tScene: { value: null }, tPrev: { value: null }, rate: { value: 1 } });
    this.air = new VolumetricAir(mat);
    this.black = rt(4, 4);
    this.grading = { wb: new THREE.Color(1, 1, 1), lift: new THREE.Vector3(), gamma: new THREE.Vector3(1, 1, 1), gain: new THREE.Vector3(1, 1, 1), sat: 1.05, contrast: 1.05 };
    this._sun = new THREE.Vector3();
  }

  configure({ enabled, bloom, rays, grade, samples, volumetric = 0, ao = 0, grain = 0, motion = 0 }) {
    if (motion !== this.mb) { this.mb = motion; this.m.composite.defines = { MB: motion }; this.m.composite.needsUpdate = true; }
    if (ao !== this.aoSteps) { this.m.ao?.dispose(); this.m.ao = ao ? this._ao(ao) : null; this.aoSteps = ao; }
    this.grain = grain;
    this.air.setSteps(volumetric);
    this.enabled = enabled;
    this.bloom = bloom;
    this.rays = rays;
    this.grade = grade;
    if (samples !== this.samples) {
      this.samples = samples;
      if (this.sceneRT) {
        this.sceneRT.dispose();
        this.sceneRT = null;
        this.setSize(this.w, this.h);
      }
    }
  }

  setSize(w, h) {
    this.w = w;
    this.h = h;
    if (!this.sceneRT) {
      this.sceneRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.samples });
      this.sceneRT.depthTexture = new THREE.DepthTexture(w, h);
      this.sceneRT.texture.generateMipmaps = false;
    } else this.sceneRT.setSize(w, h);
    for (const t of [...this.down, ...this.up]) t.dispose();
    this.down = [];
    this.up = [];
    let bw = Math.max(1, w >> 1), bh = Math.max(1, h >> 1);
    for (let i = 0; i < this.levels; i++) {
      this.down.push(this._rt(bw, bh));
      this.up.push(this._rt(bw, bh));
      bw = Math.max(1, bw >> 1);
      bh = Math.max(1, bh >> 1);
    }
    this.rayA.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
    this.rayB.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
    this.airA.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
    this.airB.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
    this.aoA.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
    this.aoB.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
  }

  _pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
  }

  /** Ajusta o color grading conforme horário e clima. */
  updateGrading(env) {
    const g = this.grading;
    const night = env.night, golden = 1 - Math.min(1, Math.abs(env.elevation) / 0.3), rain = env.w.rain, fog = env.w.fog;
    const warm = golden * (1 - night);
    const day = 1 - night; g.wb.setRGB(1 + day * 0.045 + warm * 0.08 - night * 0.06 - rain * 0.03, 1 + day * 0.004 - warm * 0.01 - night * 0.02, 1 - day * 0.085 - warm * 0.07 + night * 0.08 + rain * 0.04); // de dia, branco ajustado para a sombra não ficar azul demais
    g.lift.set(-0.01 + night * 0.0, -0.005 + night * 0.006, 0.0 + night * 0.025);
    g.gamma.set(1.0, 1.0 + night * 0.02, 1.0 + night * 0.05);
    g.gain.set(1.02 + warm * 0.04, 1.0, 0.99 - warm * 0.04 + night * 0.03);
    g.sat = 1.1 + warm * 0.1 - rain * 0.22 - fog * 0.15 - night * 0.1;
    g.contrast = 1.06 + warm * 0.04 - fog * 0.08;
  }

  /**
   * Desfoque deste quadro. v: carro do jogador; k: tempo de obturador em segundos (0 desliga);
   * cars: outros carros por perto, cada um com a própria velocidade.
   */
  setMotion(camera, v, k, cars) {
    const u = this.m.composite.uniforms; u.uMbOn.value = 0; if (!this.enabled || !this.mb || !v || k <= 0) return; const c = camera.position, vx = v.vel.x * k, vz = v.vel.y * k, list = this._cars || (this._cars = []); list.length = 0;
    for (const o of cars) if (o !== v && o.object.visible) { const d = (o.pos.x - c.x) ** 2 + (o.pos.z - c.z) ** 2; if (d < 8100) { let i = list.length; list.push(o); o._md = d; while (i > 0 && list[i - 1]._md > d) { list[i] = list[i - 1]; list[--i] = o; } if (list.length > 3) list.length = 3; } }
    for (let i = 0; i < 4; i++) { const o = i ? list[i - 1] : v, A = u.uBoxA.value[i], B = u.uBoxB.value[i], C = u.uBoxC.value[i]; if (!o) { B.set(0, 0, 0, 0); continue; } const s = o.spec; A.set(o.pos.x - c.x, o.pos.z - c.z, Math.sin(o.heading), Math.cos(o.heading)); B.set(s.W / 2 + 0.46, s.L / 2 + 0.22, o.groundY - c.y, s.H + 0.45); C.set(i ? vx - o.vel.x * k : 0, 0, i ? vz - o.vel.y * k : 0, Math.tan(o.terrainPitch || 0)); }
    const e = camera.matrixWorldInverse.elements, R = this._rot || (this._rot = new THREE.Matrix4()); R.copy(camera.matrixWorldInverse); R.elements[12] = R.elements[13] = R.elements[14] = 0; u.uVP.value.multiplyMatrices(camera.projectionMatrix, R); u.uIVP.value.copy(u.uVP.value).invert();
    u.uMove.value.set(vx, Math.sin(v.terrainPitch || 0) * Math.hypot(vx, vz), vz); u.uMbSide.value = -(vx * e[2] + vz * e[10]) >= 0 ? 1 : -1; u.uMbOn.value = 1; // o risco sempre sai do centro para fora: assim o carro não vaza para o fundo
  }

  render(scene, camera, env, dt) {
    const r = this.renderer;
    if (!this.enabled) {
      r.setRenderTarget(null);
      r.render(scene, camera);
      return;
    }
    // 1. Cena em HDR
    r.setRenderTarget(this.sceneRT);
    r.render(scene, camera);
    const sceneTex = this.sceneRT.texture;

    // 2. Bloom
    let bloomTex = this.black.texture;
    if (this.bloom) {
      const p = this.m.prefilter;
      p.uniforms.tInput.value = sceneTex;
      p.uniforms.texel.value.set(1 / this.w, 1 / this.h);
      p.uniforms.threshold.value = env.fixed ? 2.1 : 1.45 - Math.min(1, env.night) * 0.45;
      this._pass(p, this.down[0]);
      for (let i = 1; i < this.levels; i++) {
        const d = this.m.down;
        d.uniforms.tInput.value = this.down[i - 1].texture;
        d.uniforms.texel.value.set(1 / this.down[i - 1].width, 1 / this.down[i - 1].height);
        this._pass(d, this.down[i]);
      }
      let src = this.down[this.levels - 1];
      for (let i = this.levels - 2; i >= 0; i--) {
        const u = this.m.up;
        u.uniforms.tInput.value = src.texture;
        u.uniforms.tBase.value = this.down[i].texture;
        u.uniforms.texel.value.set(1 / src.width, 1 / src.height);
        u.uniforms.radius.value = 1;
        this._pass(u, this.up[i]);
        src = this.up[i];
      }
      bloomTex = this.up[0].texture;
    }

    // 3. Luz volumétrica (raios de sol)
    let raysTex = this.black.texture, raysStrength = 0;
    if (this.rays && env.elevation > -0.04) {
      this._sun.copy(env.sunDir).multiplyScalar(500).add(camera.position).project(camera);
      const onScreenDir = this._sun.z < 1;
      const sx = this._sun.x * 0.5 + 0.5, sy = this._sun.y * 0.5 + 0.5;
      const edge = Math.max(Math.abs(sx - 0.5), Math.abs(sy - 0.5));
      const vis = onScreenDir ? Math.max(0, 1 - Math.max(0, edge - 0.5) * 2.2) : 0;
      raysStrength = vis * (1 - env.w.cloud * 0.75) * (1 - env.night) * (0.55 + (1 - Math.min(1, env.elevation * 2.5)) * 0.6);
      if (raysStrength > 0.01) {
        const m = this.m.raymask;
        m.uniforms.tScene.value = sceneTex;
        m.uniforms.tDepth.value = this.sceneRT.depthTexture;
        m.uniforms.sunUv.value.set(sx, sy);
        m.uniforms.aspect.value = this.w / this.h;
        this._pass(m, this.rayA);
        const b = this.m.rayblur;
        b.uniforms.sunUv.value.set(sx, sy);
        b.uniforms.tInput.value = this.rayA.texture;
        b.uniforms.stepScale.value = 0.85;
        this._pass(b, this.rayB);
        b.uniforms.tInput.value = this.rayB.texture;
        b.uniforms.stepScale.value = 0.35;
        this._pass(b, this.rayA);
        raysTex = this.rayA.texture;
      }
    }

    // 4. Ar volumétrico (só no mundo aberto; a vitrine não tem sol)
    const airTex = this.air.steps && env.sun.isLight ? this.air.render((m, t) => this._pass(m, t), this.sceneRT.depthTexture, this.airA, this.airB, camera, env) : this.black.texture;

    // 5. Oclusão de ambiente (meia resolução) e fotômetro
    let aoTex = null;
    if (this.m.ao) {
      const a = this.m.ao.uniforms, b = this.m.aoblur, e = camera.projectionMatrix.elements, W = this.aoA.width, H = this.aoA.height;
      a.tDepth.value = this.sceneRT.depthTexture; a.pInv.value.copy(camera.projectionMatrixInverse); a.texel.value.set(1 / W, 1 / H); this._proj.set(e[0] * 0.5, e[5] * 0.5, env.fixed ? 0.55 : 0.8); this._pass(this.m.ao, this.aoA);
      b.uniforms.tInput.value = this.aoA.texture; b.uniforms.dir.value.set(1 / W, 0); this._pass(b, this.aoB); b.uniforms.tInput.value = this.aoB.texture; b.uniforms.dir.value.set(0, 1 / H); this._pass(b, this.aoA); aoTex = this.aoA.texture;
    }
    if (this.grade && !env.fixed) {
      const m = this.m.meter, [A, B] = this.meter; m.uniforms.tScene.value = sceneTex; m.uniforms.tPrev.value = A.texture; m.uniforms.rate.value = this._metered ? 1 - Math.exp(-dt * 1.6) : 1; this._pass(m, B); this.meter = [B, A]; this._metered = true;
    } else this._metered = false;

    // 6. Composição final na tela
    const c = this.m.composite.uniforms;
    const g = this.grading;
    c.tScene.value = sceneTex;
    c.tDepth.value = this.sceneRT.depthTexture;
    c.tBloom.value = bloomTex;
    c.tRays.value = raysTex;
    c.tAir.value = airTex;
    c.tAO.value = aoTex; c.aoK.value = aoTex ? 0.9 - env.w.fog * 0.4 : 0;
    c.tMeter.value = this.meter[0].texture; c.adapt.value = this._metered ? 1 : 0;
    c.cool.value = env.fixed ? 0.55 : 0.6 - env.night * 0.25; c.res.value.set(this.w, this.h);
    c.exposure.value = r.toneMappingExposure;
    c.bloomStrength.value = this.bloom ? (env.fixed ? 0.1 : (0.16 + env.night * 0.3 + env.w.fog * 0.12) * this.glow) : 0;
    c.raysStrength.value = raysStrength * 0.4;
    c.raysColor.value.copy(env.sun.color);
    c.useGrade.value = this.grade ? 1 : 0;
    c.whiteBalance.value.copy(g.wb);
    c.lift.value.copy(g.lift);
    c.gamma.value.copy(g.gamma);
    c.gain.value.copy(g.gain);
    c.saturation.value = g.sat;
    c.contrast.value = g.contrast;
    c.vignette.value = env.fixed ? 0.3 : 0.38;
    c.grain.value = this.grain;
    c.time.value = (c.time.value + dt) % 100;
    this._pass(this.m.composite, null);
  }
}
