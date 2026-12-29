/**
 * Environment — céu procedural, sol/lua, ciclo de dia e noite, neblina,
 * clima dinâmico (limpo, nublado, chuva, neblina) e partículas de chuva.
 *
 * Tempo de jogo: `minutes` (0..1440). Por padrão 1 s real = 1 min de jogo,
 * ou seja, um dia completo dura 24 minutos reais.
 */
import * as THREE from 'three';
import { packSky } from '../render/fog.js';
import '../render/shadowLite.js';
import { clamp, lerp, smoothstep, damp, mulberry32 } from '../core/MathUtils.js';

export const WEATHER = {
  limpo: { label: 'Céu limpo', icon: '☀️', cloud: 0.12, rain: 0, fog: 0.0 },
  nublado: { label: 'Nublado', icon: '⛅', cloud: 0.7, rain: 0, fog: 0.15 },
  chuva: { label: 'Chuva', icon: '🌧️', cloud: 0.95, rain: 1, fog: 0.4 },
  neblina: { label: 'Neblina', icon: '🌫️', cloud: 0.5, rain: 0, fog: 0.85 },
};

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // sempre no plano distante
}`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uGround;
uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uNight;
uniform float uCloud; uniform float uTime; uniform float uFog; uniform vec3 uFogColor;
varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=noise(p)*a; p*=2.03; a*=.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.55));
  if (h < 0.0) col = mix(uHorizon, uGround, clamp(-h * 5.0, 0.0, 1.0));
  // Sol e lua
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunColor * (pow(sd, 900.0) * 6.0 + pow(sd, 12.0) * 0.35) * (1.0 - uCloud * 0.7);
  float md = max(dot(d, -uSunDir), 0.0);
  col += vec3(0.85, 0.9, 1.0) * smoothstep(0.9993, 0.9997, md) * uNight * 1.5;
  // Estrelas
  if (uNight > 0.0 && h > 0.0) {
    vec3 p = floor(d * 420.0);
    float s = fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    col += step(0.9982, s) * uNight * (1.0 - uCloud) * smoothstep(0.0, 0.25, h) * vec3(1.0);
  }
  // Nuvens procedurais
  if (h > 0.0 && uCloud > 0.16) { // céu limpo: não há nuvem para calcular
    vec2 uv = d.xz / (h + 0.12) * 1.6 + vec2(uTime * 0.008, uTime * 0.003);
    float n = fbm(uv);
    float c = smoothstep(1.0 - uCloud * 0.95 - 0.05, 1.1 - uCloud * 0.5, n + uCloud * 0.35);
    vec3 cloudCol = mix(uHorizon * 1.15 + vec3(0.06), vec3(0.55), uCloud * 0.6) * (1.0 - uNight * 0.85);
    cloudCol += uSunColor * pow(sd, 6.0) * 0.25;
    col = mix(col, cloudCol, c * smoothstep(0.0, 0.18, h) * 0.95);
  }
  col = mix(col, uFogColor, uFog * (1.0 - smoothstep(0.0, 0.5, h)) );
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const C = (hex) => new THREE.Color(hex);
// Paletas de cor do céu em diferentes momentos do dia
const PAL = {
  day: { top: C(0x2f7fd6), horizon: C(0xb9dcf2), sun: C(0xfff2d9) },
  golden: { top: C(0x35508f), horizon: C(0xffa25c), sun: C(0xffb36b) },
  night: { top: C(0x040816), horizon: C(0x2a2338), sun: C(0x6d83b5) },
};

export class Environment {
  constructor(scene, renderer, settings) {
    this.scene = scene;
    this.renderer = renderer;
    this.settings = settings;
    this.minutes = 10 * 60; // começa às 10h
    this.day = 1;
    this.time = 0;
    this.night = 0;
    this.wetness = 0;
    this.shade = 0; // 1 dentro do túnel
    this.weatherKey = 'limpo';
    this.weatherTimer = 60 * 4; // minutos de jogo até a próxima mudança
    this.w = { ...WEATHER.limpo };
    this.rng = mulberry32(Date.now() & 0xffff);
    this.sunDir = new THREE.Vector3();
    this.envTimer = 0;

    // Céu
    this.skyUniforms = {
      uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGround: { value: new THREE.Color(0x4a5a46) },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color() },
      uNight: { value: 0 }, uCloud: { value: 0.1 }, uTime: { value: 0 }, uFog: { value: 0 }, uFogColor: { value: new THREE.Color() },
    };
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), skyMat);
    this.sky.scale.setScalar(1000);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 100; // por último entre os sólidos: só o pedaço de céu que aparece é calculado
    scene.add(this.sky);

    // Luzes
    this.hemi = new THREE.HemisphereLight(0xcfe6ff, 0x4d5a3a, 1.0);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.position.set(100, 200, 50);
    scene.add(this.sun);
    scene.add(this.sun.target);
    this.fog = new THREE.Fog(0xb9dcf2, 50, 800);
    scene.fog = this.fog;
    this.applyQuality();

    // Chuva
    this._createRain();

    // Mapa de ambiente para reflexos (gerado a partir do céu)
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    const envSky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMat);
    this.envScene.add(envSky);
    this.envRT = null;
  }

  applyQuality() {
    const p = this.settings.preset;
    const s = this.sun;
    const size = this.settings.shadowSize; s.castShadow = size > 0;
    if (size) {
      s.shadow.mapSize.set(size, size);
      const ext = size >= 2048 ? 90 : 60;
      const cam = s.shadow.camera;
      cam.left = -ext; cam.right = ext; cam.top = ext; cam.bottom = -ext;
      cam.near = 1; cam.far = 600;
      cam.updateProjectionMatrix();
      s.shadow.bias = -0.0004;
      s.shadow.normalBias = 0.4;
      if (s.shadow.map) {
        s.shadow.map.dispose();
        s.shadow.map = null;
      }
    }
    this.renderer.shadowMap.enabled = size > 0;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.drawDistance = this.settings.drawDistance;
    if (this.rain) this._createRain();
    if (!p.envMap) {
      this.scene.environment = null;
    } else this.envTimer = 0;
  }

  _createRain() {
    if (this.rain) {
      this.scene.remove(this.rain);
      this.rain.geometry.dispose();
    }
    const n = this.settings.preset.rainDrops;
    this.rainN = n;
    const pos = new Float32Array(n * 6);
    this.rainSeed = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      this.rainSeed[i * 3] = (Math.random() - 0.5) * 70;
      this.rainSeed[i * 3 + 1] = Math.random() * 30;
      this.rainSeed[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.LineBasicMaterial({ color: 0xaab8c8, transparent: true, opacity: 0.45, fog: true });
    this.rain = new THREE.LineSegments(g, m);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.scene.add(this.rain);
  }

  setWeather(key, instant = false) {
    if (!WEATHER[key]) return;
    this.weatherKey = key;
    if (instant) this.w = { ...WEATHER[key] };
  }

  get hour() {
    return Math.floor(this.minutes / 60);
  }

  get clockText() {
    const h = Math.floor(this.minutes / 60), m = Math.floor(this.minutes % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  /** Clima atual considerando a configuração do jogador. */
  _updateWeather(gameMinutesPassed) {
    const forced = this.settings.data.weather;
    if (forced && forced !== 'auto') {
      this.weatherKey = forced;
    } else {
      this.weatherTimer -= gameMinutesPassed;
      if (this.weatherTimer <= 0) {
        const r = this.rng();
        const morning = this.minutes > 4 * 60 && this.minutes < 8 * 60;
        this.weatherKey = morning && r < 0.35 ? 'neblina' : r < 0.5 ? 'limpo' : r < 0.75 ? 'nublado' : 'chuva';
        this.weatherTimer = 120 + this.rng() * 300;
      }
    }
  }

  update(dt, focus, camera) {
    const ts = this.rate ?? this.settings.data.timeScale ?? 1; // rate: ritmo imposto pela prova de endurance
    const gm = dt * ts; // minutos de jogo que passaram
    this.minutes += gm;
    if (this.minutes >= 1440) {
      this.minutes -= 1440;
      this.day++;
    }
    // ambientação escolhida: a noite (ou o dia) recomeça em vez de virar. Provas com hora marcada (`fixed`) e o endurance ficam de fora
    const T = this.settings.data.cityTime; if (T !== 'ciclo' && this.rate == null && !this.fixed) { const m = this.minutes; if (T === 'noite' ? m > 300 && m < 1140 : m < 480 || m > 1000) { this.minutes = T === 'noite' ? 1140 : 480; if (gm > 0 && gm < 60 && (T === 'dia' ? m > 1000 && m < 1010 : m < 310)) this.day++; } }
    this.time += dt;
    this._updateWeather(gm);

    // Transição suave dos parâmetros de clima
    const target = WEATHER[this.weatherKey];
    const k = 0.25;
    this.w.cloud = damp(this.w.cloud, target.cloud, k, dt);
    this.w.rain = damp(this.w.rain, target.rain, k, dt);
    this.w.fog = damp(this.w.fog, target.fog, k * 0.8, dt);
    this.wetness = damp(this.wetness, target.rain > 0 ? 1 : 0, target.rain > 0 ? 0.08 : 0.02, dt);

    // Posição do sol (hemisfério sul: o sol passa pelo norte, -Z)
    const a = ((this.minutes - 360) / 1440) * Math.PI * 2;
    const elev = Math.sin(a);
    this.sunDir.set(Math.cos(a), elev, -0.45).normalize();
    this.elevation = elev;
    this.night = smoothstep(0.08, -0.12, elev);
    const golden = 1 - smoothstep(0.05, 0.35, Math.abs(elev));

    const top = new THREE.Color(), hor = new THREE.Color(), sunC = new THREE.Color();
    top.copy(PAL.day.top).lerp(PAL.golden.top, golden * (1 - this.night)).lerp(PAL.night.top, this.night);
    hor.copy(PAL.day.horizon).lerp(PAL.golden.horizon, golden * (1 - this.night)).lerp(PAL.night.horizon, this.night);
    sunC.copy(PAL.day.sun).lerp(PAL.golden.sun, golden);
    // Nuvens deixam o céu acinzentado
    const grey = new THREE.Color(0x8d969e).multiplyScalar(1 - this.night * 0.85);
    top.lerp(grey, this.w.cloud * 0.6);
    hor.lerp(grey, this.w.cloud * 0.5);

    const u = this.skyUniforms;
    u.uTop.value.copy(top);
    u.uHorizon.value.copy(hor);
    u.uSunDir.value.copy(this.sunDir);
    u.uSunColor.value.copy(sunC);
    u.uNight.value = this.night;
    u.uCloud.value = this.w.cloud;
    u.uTime.value = this.time;
    u.uGround.value.copy(hor).multiplyScalar(0.5);

    // Neblina: cor do horizonte, distância reduzida por clima
    const fogCol = hor.clone().lerp(new THREE.Color(0xa7b0b8).multiplyScalar(1 - this.night * 0.8), this.w.fog * 0.7);
    this.fog.color.copy(fogCol);
    u.uFogColor.value.copy(fogCol);
    u.uFog.value = this.w.fog;
    const want = this.settings.drawDistance; this.drawDistance += (want - this.drawDistance) * (Math.abs(want - this.drawDistance) < 1 ? 1 : Math.min(1, dt * 0.8)); // muda aos poucos, para a neblina não pular
    const far = this.drawDistance * lerp(1, 0.22, this.w.fog);
    this.fog.far = far;
    this.fog.near = packSky(top); // cor do topo do céu (ver fog.js)
    if (Math.abs(camera.far - this.drawDistance - 200) > 0.5) {
      camera.far = this.drawDistance + 200;
      camera.updateProjectionMatrix();
    }

    // Luzes
    const dayLight = smoothstep(-0.05, 0.25, elev);
    const cloudDim = 1 - this.w.cloud * 0.55;
    this.sun.color.copy(this.night > 0.5 ? PAL.night.sun : sunC);
    this.sun.intensity = Math.max(0.12, dayLight * 3.2 * cloudDim) * (this.night > 0.5 ? 0.25 : 1);
    this.hemi.intensity = lerp(0.34, 1.1, dayLight) * lerp(1, 0.8, this.w.cloud);
    const open = 1 - this.shade * 0.92;
    this.sun.intensity *= open;
    this.hemi.intensity *= open;
    this.sun.shadow.intensity = 1 - smoothstep(0.6, 0.9, this.night);
    this.scene.environmentIntensity = lerp(0.15, 0.7, dayLight) * open;
    this.hemi.color.copy(top).lerp(new THREE.Color(0xffffff), 0.4);
    this.hemi.groundColor.set(0x4d5a3a).multiplyScalar(lerp(0.3, 1, dayLight));
    this.renderer.toneMappingExposure = lerp(1.0, 0.85, dayLight);

    // Direção da luz: sol de dia, lua à noite
    const lightDir = this.night > 0.5 ? this.sunDir.clone().negate() : this.sunDir.clone();
    if (lightDir.y < 0.15) lightDir.y = 0.15;
    lightDir.normalize();
    // Sombra segue o foco (jogador) com "snap" em texels para evitar tremulação
    const fx = Math.round(focus.x / 2) * 2, fz = Math.round(focus.z / 2) * 2;
    const fy = Math.round(Math.max(0, camera.position.y - 3) / 4) * 4; // na serra e na ponte o chão é alto
    this.sun.target.position.set(fx, fy, fz);
    this.sun.position.set(fx + lightDir.x * 250, fy + lightDir.y * 250, fz + lightDir.z * 250);

    this.sky.position.copy(camera.position);

    // Chuva
    const rainAmt = this.w.rain;
    this.rain.visible = rainAmt > 0.05;
    if (this.rain.visible) this._updateRain(dt, camera.position, rainAmt);

    // Mapa de ambiente (reflexos) — regenerado periodicamente
    if (this.settings.preset.envMap) {
      this.envTimer -= dt;
      if (this.envTimer <= 0) {
        this.envTimer = 6;
        const old = this.envRT;
        this.envRT = this.pmrem.fromScene(this.envScene, 0, 0.1, 100);
        this.scene.environment = this.envRT.texture;
        if (old) old.dispose();
      }
    }
  }

  _updateRain(dt, cam, amt) {
    const pos = this.rain.geometry.attributes.position.array;
    const seed = this.rainSeed;
    const active = Math.floor(this.rainN * clamp(amt, 0, 1));
    const fall = 26;
    for (let i = 0; i < this.rainN; i++) {
      const o = i * 6;
      if (i >= active) {
        pos[o] = pos[o + 3] = cam.x;
        pos[o + 1] = pos[o + 4] = -999;
        pos[o + 2] = pos[o + 5] = cam.z;
        continue;
      }
      seed[i * 3 + 1] -= fall * dt;
      if (seed[i * 3 + 1] < -2) {
        seed[i * 3 + 1] += 30;
        seed[i * 3] = (Math.random() - 0.5) * 70;
        seed[i * 3 + 2] = (Math.random() - 0.5) * 70;
      }
      const x = cam.x + seed[i * 3], y = cam.y - 8 + seed[i * 3 + 1], z = cam.z + seed[i * 3 + 2];
      pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
      pos[o + 3] = x + 0.15; pos[o + 4] = y + 0.9; pos[o + 5] = z + 0.05;
    }
    this.rain.geometry.attributes.position.needsUpdate = true;
    this.rain.material.opacity = 0.25 + 0.3 * amt;
  }

  /** A sombra da lua quase não aparece entre os postes: à noite ela não é calculada. */
  get shadowless() { return this.night > 0.9; }

  serialize() {
    return { minutes: this.minutes, day: this.day, weather: this.weatherKey };
  }

  restore(d) {
    if (!d) return;
    this.minutes = d.minutes ?? this.minutes;
    this.day = d.day ?? 1;
    if (d.weather) this.setWeather(d.weather, true);
  }
}
