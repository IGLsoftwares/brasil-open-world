/**
 * Settings — configurações do jogo e presets de qualidade gráfica.
 */
import { SaveSystem } from '../save/SaveSystem.js';
import { bus } from './EventBus.js';

export const QUALITY_PRESETS = {
  baixa: {
    ao: false, aoSteps: 0, film: false, interiors: 0, facadeTex: false, volSteps: 0, props: 0.35, post: false, bloom: false, rays: false, reflections: false, volumetric: false, grade: false, msaa: 0, reflScale: 0.35,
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
    vehicleLod: { hiDist: 0, midDist: 26, lowDist: 210, hiQ: 1, physical: false, livery: 0.5 },
    trees: 0.5,
  },
  media: {
    ao: true, aoSteps: 6, film: true, interiors: 90, facadeTex: true, volSteps: 0, props: 0.7, post: true, bloom: true, rays: false, reflections: false, volumetric: true, grade: true, msaa: 0, reflScale: 0.4,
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
    vehicleLod: { hiDist: 16, midDist: 60, lowDist: 300, hiQ: 1, physical: false, livery: 1 },
    trees: 0.8,
  },
  alta: {
    ao: true, aoSteps: 10, film: true, interiors: 170, facadeTex: true, volSteps: 14, props: 1, post: true, bloom: true, rays: true, reflections: true, volumetric: true, grade: true, msaa: 4, reflScale: 0.5,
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
    vehicleLod: { hiDist: 26, midDist: 95, lowDist: 420, hiQ: 2, physical: true, livery: 1 },
    trees: 1,
  },
  ultra: {
    ao: true, aoSteps: 16, film: true, interiors: 320, facadeTex: true, volSteps: 26, props: 1.4, post: true, bloom: true, rays: true, reflections: true, volumetric: true, grade: true, msaa: 4, reflScale: 0.75,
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
    vehicleLod: { hiDist: 42, midDist: 150, lowDist: 700, hiQ: 2, physical: true, livery: 2 },
    trees: 1,
  },
};

const isMobile = () =>
  matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

/** Reflexo das ruas: como a cidade se espelha no chão. */
export const STREET_LOOKS = { realista: 'Realista (só molhada)', molhado: 'Sempre molhada', espelhado: 'Espelho' };
export const DIFFICULTIES = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil', lendario: 'Lendário' };

export function defaultSettings() {
  const mob = isMobile();
  return {
    quality: mob ? 'baixa' : 'alta',
    resolution: 1, // multiplicador da resolução interna
    fpsLimit: 0, // 0 = sem limite
    volume: { master: 0.8, vehicles: 0.8, ambient: 0.6, ui: 0.7, radio: 0.55 },
    mouseSensitivity: 1,
    invertY: false,
    showFps: false,
    touchControls: 'auto', // auto | sempre | nunca
    touchSteer: 'analogico', // analogico | botoes
    weather: 'auto', // auto | limpo | nublado | chuva | neblina
    traffic: mob ? 'baixo' : 'medio',
    pedestrians: mob ? 'poucos' : 'medio',
    timeScale: 1,
    // condução
    driveMode: 'arcade', // arcade | racing | drift | arrancada
    assists: { abs: true, tcs: true, esc: true, brake: false },
    gearbox: 'auto', // auto (troca sozinho; Q/R assumem por alguns segundos) | carro (o câmbio que ele tem)
    autoClutch: true,
    damage: 'leve', // desligado | leve | realista
    difficulty: 'medio',
    steer: { sensitivity: 1, deadzone: 0.08, linearity: 1.4 },
    camera: { fov: 70, distance: 1, height: 1, shake: 1, follow: 1 },
    units: 'kmh',
    language: 'pt',
    subtitles: true,
    textSize: 1,
    vibration: true,
    streets: 'espelhado', // realista | molhado | espelhado
    hud: { minimap: true, dash: true, tips: true, telemetry: false },
    keys: {}, // teclas remapeadas: { ação: [códigos] }
    wheel: null, // volante calibrado: { id, steer, throttle, brake, clutch, buttons }
    // Efeitos: 'auto' segue o preset de qualidade; true/false força
    effects: { ao: 'auto', film: 'auto', bloom: 'auto', rays: 'auto', reflections: 'auto', grade: 'auto', volumetric: 'auto' },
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
  constructor() { this.data = defaultSettings(); }

  async load() {
    const saved = await SaveSystem.loadSettings();
    if (saved) {
      const def = defaultSettings();
      this.data = merge(def, saved);
      if (!QUALITY_PRESETS[this.data.quality]) this.data.quality = def.quality;
    }
    return this.data;
  }

  get preset() { return QUALITY_PRESETS[this.data.quality]; }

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
