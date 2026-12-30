/**
 * Settings — configurações do jogo e presets de qualidade gráfica.
 */
import { SaveSystem } from '../save/SaveSystem.js';
import { bus } from './EventBus.js';

/** props: quantidade de capim, flores e lixeiras; pixels: teto de milhões de pixels desenhados por quadro (telas grandes são reduzidas). */
export const QUALITY_PRESETS = {
  baixa: {
    motion: false, mbSteps: 0, minSize: 0.0045, ao: false, aoSteps: 0, film: false, volSteps: 0, props: 0.15, pixels: 0.85, post: false, bloom: false, rays: false, reflections: false, volumetric: false, grade: false, msaa: 0, reflScale: 0.35,
    label: 'Baixa',
    pixelRatio: 0.75,
    maxPixelRatio: 1,
    shadows: false,
    shadowMapSize: 512,
    drawDistance: 380,
    detailDistance: 140,
    rainDrops: 350,
    envMap: false,
    antialias: false,
    vehicleLod: { hiDist: 0, midDist: 26, tinyDist: 62, lowDist: 210, hiQ: 1, physical: false, livery: 0.5 },
    trees: 0.5,
  },
  media: {
    // leve de propósito: a imagem sai direto na tela, sem nenhum efeito por cima (dá para religar um a um nas Configurações)
    motion: false, mbSteps: 5, minSize: 0.004, ao: false, aoSteps: 6, film: false, volSteps: 0, props: 0.3, pixels: 1.6, post: false, bloom: false, rays: false, reflections: false, volumetric: false, grade: false, msaa: 0, reflScale: 0.35,
    label: 'Média',
    pixelRatio: 1,
    maxPixelRatio: 1.25,
    shadows: true,
    shadowMapSize: 1024,
    drawDistance: 560,
    detailDistance: 220,
    rainDrops: 900,
    envMap: true,
    antialias: false,
    vehicleLod: { hiDist: 16, midDist: 60, tinyDist: 120, lowDist: 300, hiQ: 1, physical: false, livery: 1 },
    trees: 0.8,
  },
  alta: {
    motion: true, mbSteps: 8, minSize: 0.002, ao: true, aoSteps: 10, film: true, volSteps: 14, props: 0.6, pixels: 3.8, post: true, bloom: true, rays: true, reflections: false, probe: true, volumetric: false, grade: true, msaa: 4, reflScale: 0.4,
    label: 'Alta',
    pixelRatio: 1,
    maxPixelRatio: 1.75,
    shadows: true,
    shadowMapSize: 2048,
    drawDistance: 820,
    detailDistance: 320,
    rainDrops: 1600,
    envMap: true,
    antialias: true,
    vehicleLod: { hiDist: 26, midDist: 95, tinyDist: 200, lowDist: 420, hiQ: 2, physical: true, livery: 1 },
    trees: 1,
  },
  ultra: {
    motion: true, mbSteps: 10, minSize: 0.0013, ao: true, aoSteps: 16, film: true, volSteps: 26, props: 1, pixels: 9, post: true, bloom: true, rays: true, reflections: false, probe: true, volumetric: false, grade: true, msaa: 4, reflScale: 0.5,
    label: 'Ultra',
    pixelRatio: 1,
    maxPixelRatio: 2,
    shadows: true,
    shadowMapSize: 4096,
    drawDistance: 1200,
    detailDistance: 480,
    rainDrops: 2600,
    envMap: true,
    antialias: true,
    vehicleLod: { hiDist: 42, midDist: 150, tinyDist: 320, lowDist: 700, hiQ: 2, physical: true, livery: 2 },
    trees: 1,
  },
};

const isMobile = () =>
  matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

/** Reflexo das ruas: como a cidade se espelha no chão. */
export const STREET_LOOKS = { realista: 'Realista (só molhada)', molhado: 'Sempre molhada', espelhado: 'Espelho suave' };
export const DIFFICULTIES = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil', lendario: 'Lendário' };

/** Versão do visual de fábrica. Quem jogou antes recebe uma vez o visual novo: rua fosca, sem reflexo planar nem névoa de luz. */
const LOOK = 2;

export function defaultSettings() {
  const mob = isMobile();
  return {
    quality: mob ? 'baixa' : 'alta',
    qualityAuto: true, // a qualidade segue o aparelho até o jogador escolher uma
    autoAdjust: true, // resolução, sombras, reflexos, distância e trânsito cedem quando o FPS cai
    viewDistance: 1, // multiplica a distância de visão da qualidade
    resolution: 1, // multiplicador da resolução interna
    fpsLimit: 0, // 0 = sem limite
    volume: { master: 0.8, vehicles: 0.8, ambient: 0.6, ui: 0.7, radio: 0.55 },
    mouseSensitivity: 1,
    invertY: false,
    monitor: 'desligado', // desligado | fps | completo
    shadows: 'auto', // auto | off | simples | nitidas
    touchControls: 'auto', // auto | sempre | nunca
    touchSteer: 'analogico', // analogico | botoes
    weather: 'auto', // auto | limpo | nublado | chuva | neblina
    traffic: 'baixo',
    radars: 'multa', // multa | aviso | desligado (radares de velocidade)
    timeScale: 1,
    cityTime: 'noite', // noite | ciclo (dia e noite) | dia
    // condução
    driveMode: 'arcade', // arcade | racing | drift | arrancada
    assists: { abs: true, tcs: true, esc: true, brake: false },
    gearbox: 'auto', // auto (troca sozinho; Q/R assumem por alguns segundos) | carro (o câmbio que ele tem)
    autoClutch: true,
    damage: 'leve', // desligado | leve | realista
    difficulty: 'medio',
    steer: { sensitivity: 1, deadzone: 0.08, linearity: 1.4 },
    camera: { fov: 70, distance: 1, height: 1, shake: 1, follow: 1, motion: 1, blur: 1 },
    reduceMotion: 'auto', // auto (segue o aparelho) | true | false: menos tremida, sem desfoque de velocidade
    units: 'kmh',
    language: 'pt',
    subtitles: true,
    textSize: 1,
    vibration: true,
    pedals: 'progressivo', // pedal do teclado: progressivo | imediato
    streets: 'realista', // realista | molhado | espelhado
    look: LOOK,
    glow: 'suave', // clarão das luzes à noite: suave | media | forte
    hud: { minimap: true, dash: true, tips: true, telemetry: false },
    keys: {}, // teclas remapeadas: { ação: [códigos] }
    wheel: null, // volante calibrado: { id, steer, throttle, brake, clutch, buttons }
    // Efeitos: 'auto' segue o preset de qualidade; true/false força
    effects: { ao: 'auto', film: 'auto', bloom: 'auto', rays: 'auto', reflections: 'auto', grade: 'auto', volumetric: 'auto', motion: 'auto' },
  };
}

/** Combina o salvo com o padrão, aceitando só chaves conhecidas nos grupos. */
function merge(def, saved) {
  const out = { ...def };
  for (const k in saved) {
    if (!(k in def)) continue;
    const d = def[k], v = saved[k];
    out[k] = d && typeof d === 'object' && !Array.isArray(d) && v && typeof v === 'object' ? { ...d, ...v } : v;
  }
  return out;
}

class SettingsStore {
  constructor() {
    this.data = defaultSettings();
    this.live = { res: 1, view: 1, shadow: 1, refl: 1, density: 1 }; // fatores do ajuste automático; não são salvos
  }

  async load() {
    const saved = await SaveSystem.loadSettings();
    if (saved) {
      const def = defaultSettings();
      this.data = merge(def, saved);
      if (!('qualityAuto' in saved)) this.data.qualityAuto = saved.quality === def.quality; // partidas antigas: respeita quem escolheu à mão
      if (saved.showFps) this.data.monitor = 'fps';
      if (!(saved.look >= LOOK)) { this.data.look = LOOK; this.data.streets = def.streets; this.data.effects.reflections = this.data.effects.volumetric = 'auto'; }
      if (!QUALITY_PRESETS[this.data.quality]) this.data.quality = def.quality;
    }
    return this.data;
  }

  get preset() { return QUALITY_PRESETS[this.data.quality]; }

  /** Distância de visão: qualidade × escolha do jogador × ajuste automático (ver Performance). */
  get view() { return (this.data.viewDistance || 1) * this.live.view; }
  get drawDistance() { return this.preset.drawDistance * this.view; }
  get detailDistance() { return this.preset.detailDistance * this.view; }

  /** Tamanho do mapa de sombras: 0 = sem sombras. */
  get shadowSize() { const v = this.data.shadows, p = this.preset; return v === 'off' ? 0 : v === 'simples' ? 1024 : v === 'nitidas' ? Math.max(2048, p.shadowMapSize) : p.shadows ? p.shadowMapSize : 0; }

  /** Força do clarão de faróis, postes, lanternas e letreiros: 0 = quase sem halo, 1 = o brilho forte da versão 0.9. */
  get glow() { return { suave: 0.12, media: 0.5, forte: 1 }[this.data.glow] ?? 0.12; }
  /** Valor de uma luz conforme essa escolha: `low` é a fração que sobra com o brilho no mínimo. */
  light(v, low) { return v * (low + (1 - low) * this.glow); }

  /** Efeito ativo considerando o preset e a escolha do jogador. */
  effect(name) {
    const v = this.data.effects?.[name] ?? 'auto';
    return v === 'auto' ? !!this.preset[name] : !!v;
  }

  /** Configuração de condução pronta para Vehicle.startDriving. */
  driving(extra = {}) {
    const d = this.data;
    return { mode: d.driveMode, assists: { ...d.assists, clutch: d.autoClutch }, autoShift: d.gearbox === 'auto', damage: { desligado: 0, leve: 0.45, realista: 1 }[d.damage] ?? 0.45, ...extra };
  }

  /** Pediu menos movimento? No automático, vale a escolha feita no próprio aparelho. */
  get calm() { const r = this.data.reduceMotion; return r === 'auto' ? !!(this._rm ||= matchMedia('(prefers-reduced-motion: reduce)')).matches : !!r; }

  get(path) { return path.split('.').reduce((o, k) => o?.[k], this.data); }

  set(path, value) {
    const keys = path.split('.');
    let o = this.data;
    for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]];
    o[keys[keys.length - 1]] = value;
    bus.emit('settings:changed', { path, value, settings: this.data });
    SaveSystem.saveSettings(this.data);
  }

  reset() { this.data = defaultSettings(); SaveSystem.saveSettings(this.data); }
}

export const Settings = new SettingsStore();
export { isMobile };
