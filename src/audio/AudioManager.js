/**
 * AudioManager — som do jogo: gravações livres (CC0/CC BY, ver CREDITS.md) somadas à síntese em
 * tempo real, com volumes separados (geral, veículos, ambiente, rádio e interface).
 *
 *  - Motor: dois laços gravados (grave e agudo) acompanham a frequência real de explosões e se
 *    misturam ao motor sintetizado (engine-worklet). O número de cilindros muda o timbre.
 *  - Turbo/supercharger/motor elétrico, espirro da válvula, trocas, acelerada na redução, corte de giro e launch control.
 *  - Freio: disco assobiando com a velocidade, ABS batendo, ar do freio de caminhão e ônibus.
 *  - Vento de quem passa perto: poste, árvore, carro parado ou na contramão.
 *  - Saída com limitador: nada estoura, nem com tudo tocando junto.
 *  - Pneus gravados cantando, rodagem por superfície, vento, buzina, batidas por intensidade.
 *  - Carros próximos (trânsito e adversários) com distância, lado e efeito Doppler.
 *  - Ambiente: rodovia distante, chuva, trovões, mar, pássaros, sirene, reverberação entre prédios.
 */
import { clamp, lerp } from '../core/MathUtils.js';

/** cyl: cilindros; loops: [grave, agudo]; mix: gravação × síntese; bank: bancada de cada cilindro na ordem de ignição; pipe: eco de cada cano (s). */
const E = (cylinders, res1, res2, o = {}) => ({ cylinders, res1, res2, q1: 6, q2: 4, jitter: 0.1, noise: 0.25, drive: 1.6, crackle: 0, pattern: [1, 0.95, 1.04, 0.97], gain: 0.5, loops: [0, 3], mix: 0.6, ...o });
export const ENGINES = {
  small: E(3, 128, 415, { pattern: [1, 0.94, 1.05], loops: [1, 4] }), medium: E(4, 108, 335, { loops: [0, 2], drive: 1.4 }), four: E(4, 118, 390, { loops: [2, 5], drive: 2, crackle: 0.08 }), boxer: E(4, 92, 300, { pattern: [1.2, 0.72, 1.12, 0.8], bank: [0, 0, 1, 1], pipe: [0.0094, 0.0142], loops: [1, 3], drive: 2.1, crackle: 0.06 }),
  flat6: E(6, 98, 322, { pattern: [1.05, 0.94, 1.02], bank: [0, 1], pipe: [0.0101, 0.0112], jitter: 0.07, loops: [3, 5], drive: 2.1, crackle: 0.1, mix: 0.5, gain: 0.52 }), v6: E(6, 104, 335, { pattern: [1.04, 0.95, 1.02, 0.97], bank: [0, 1], pipe: [0.0126, 0.0133], loops: [3, 5], drive: 1.8, noise: 0.3, crackle: 0.1, mix: 0.55, gain: 0.52 }),
  six: E(6, 112, 370, { pattern: [1, 0.97, 1.02], loops: [3, 5], drive: 1.9, crackle: 0.05 }), rotary: E(6, 170, 620, { jitter: 0.05, pattern: [1, 0.98], loops: [4, 5], drive: 2.6, crackle: 0.16 }), v8: E(8, 78, 235, { pattern: [1.2, 0.8, 1.1, 0.85, 1.15, 0.8, 1, 0.92], bank: [1, 0, 1, 0, 0, 1, 0, 1], pipe: [0.0118, 0.0151], echo: 0.6, loops: [0, 1], drive: 2.4, crackle: 0.12, gain: 0.56 }),
  sport: E(8, 105, 340, { bank: [0, 1], pipe: [0.0088, 0.0092], loops: [3, 5], drive: 2.3, crackle: 0.14, gain: 0.54 }), v10: E(10, 112, 376, { pattern: [1, 0.93, 1.03, 0.96, 1.02], bank: [0, 1], pipe: [0.0084, 0.0091], jitter: 0.06, loops: [3, 5], drive: 2.5, crackle: 0.2, mix: 0.5, gain: 0.55 }), w16: E(16, 74, 222, { jitter: 0.06, pattern: [1.06, 0.95, 1.02, 0.93, 1.04, 0.98], bank: [0, 1, 1, 0], pipe: [0.0121, 0.0138], echo: 0.55, loops: [0, 1], drive: 2.3, crackle: 0.1, mix: 0.5, gain: 0.54 }), v12: E(12, 120, 420, { jitter: 0.05, pattern: [1, 0.98, 1.01], bank: [0, 1], pipe: [0.0079, 0.0083], loops: [4, 5], drive: 2.1, crackle: 0.12, gain: 0.52 }),
  diesel: E(4, 82, 250, { jitter: 0.22, noise: 0.65, drive: 2, pattern: [1, 0.85, 1.12, 0.9], loops: ['pesado', 0], mix: 0.55 }), truck: E(6, 58, 180, { jitter: 0.2, noise: 0.6, drive: 1.9, loops: ['pesado', 'pesado'], mix: 0.7, gain: 0.62 }), ev: E(2, 300, 900, { gain: 0 }),
};
const F0 = { 0: 86, 1: 118, 2: 134, 3: 140, 4: 145, 5: 153, pesado: 62 }; // frequência de explosões de cada gravação (Hz)
const HORNS = { small: [420, 505], truck: [220, 277], sport: [440, 554], v10: [440, 554], flat6: [420, 530], v6: [415, 523], v12: [440, 554], w16: [415, 523], v8: [392, 494] };
const FILES = ['motor0.wav', 'motor1.wav', 'motor2.wav', 'motor3.wav', 'motor4.wav', 'motor5.wav', 'motor_pesado.wav', 'pneus.wav', 'partida.mp3', 'batida.mp3', 'chuva.mp3', 'rodovia.mp3', 'sirene.mp3', 'trovao.mp3', 'porta.mp3', 'vidro1.mp3', 'vidro2.mp3', 'vidro3.mp3', 'lata1.mp3', 'lata2.mp3', 'lata3.mp3', 'ar1.mp3', 'ar2.mp3', 'ar3.mp3', 'ferro0.mp3', 'ferro1.mp3', 'ferro2.mp3', 'ferro3.mp3', 'ferro4.mp3', 'ferro5.mp3', 'ferro6.mp3', 'ferro7.mp3'];
const BASE = new URL('../../public/audio/', import.meta.url).href, LAND = { terra: 1, areia: 1, grama: 1 };

/** Sobe ou desce a gravação por oitavas até caber na faixa. Motor elétrico não tem explosão (0 Hz): fica em 1. */
const octave = (r, lo, hi) => { if (!(r > 0) || !Number.isFinite(r)) return 1; while (r > hi) r /= 2; while (r < lo) r *= 2; return r; };

export class AudioManager {
  constructor(settings) { this.settings = settings; this.ctx = null; this.ready = false; this.kind = 'small'; this.lastGear = 'N'; this.duck = 1; this.buf = {}; this.boostWas = 0; this.voices = []; this.onCaption = null; }

  /** Chamar a partir de um gesto do jogador (regra dos navegadores). */
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ctx = (this.ctx = new AC({ latencyHint: 'interactive' }));
    this.master = this._gain(1); this.comp = ctx.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 3;
    this.limit = ctx.createDynamicsCompressor(); for (const [k, v] of [['threshold', -3], ['knee', 0], ['ratio', 20], ['attack', 0.001], ['release', 0.09]]) this.limit[k].value = v; this.master.connect(this.comp).connect(this.limit).connect(this._gain(0.86)).connect(ctx.destination); // limitador e folga de 1,3 dB: não distorce
    this.bus = {}; for (const k of ['vehicles', 'ambient', 'ui', 'radio']) { this.bus[k] = this._gain(1); this.bus[k].connect(this.master); }
    this.noise = this._noiseBuffer(2, 'white'); this.brown = this._noiseBuffer(4, 'brown'); this.pink = this._noiseBuffer(3, 'pink');
    this._createReverb(); this._createAmbient(); this._createEngine(); this._createRoad(); this._createHorn(); this.applyVolumes(); this.ready = true; this._load();
  }
  async _load() {
    await Promise.all(FILES.map(async (f) => { try { const r = await fetch(BASE + f); if (!r.ok) throw new Error(r.status); this.buf[f.split('.')[0]] = await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { console.warn(`[Áudio] ${f} não carregou; usando som sintetizado.`, e.message || e); } }));
    this._startLoops(); this.setEngineTimbre(this.kind, this.redline, this.exhaust);
  }
  applyVolumes() { if (!this.ctx) return; const v = this.settings.data.volume, t = this.ctx.currentTime, s = (g, x, d) => g.gain.setTargetAtTime((x * x) / d, t, 0.05); s(this.master, v.master, 0.8); s(this.bus.vehicles, v.vehicles, 0.8); s(this.bus.ambient, v.ambient, 0.6); s(this.bus.ui, v.ui, 0.7); s(this.bus.radio, v.radio ?? 0.55, 0.55); } // ao quadrado: meio caminho do controle soa como metade do volume
  suspend() { this.ctx?.suspend(); }
  resume() { this.ctx?.resume(); }

  // ---------------------------------------------------------------- utilidades
  _noiseBuffer(seconds, kind) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18; } else d[i] = w; } return buf;
  }
  _loop(buffer, rate = 1) { const s = this.ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * buffer.duration); return s; }
  _filter(type, freq, q = 0.7) { const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; }
  _gain(v = 0) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  _set(p, v, k = 0.05) { if (Number.isFinite(v)) p.setTargetAtTime(v, this.ctx.currentTime, k); }
  _out(node, bus, send = 0.3) { node.connect(this.bus[bus]); if (send > 0) { const g = this._gain(send); node.connect(g).connect(this.reverbSend); } }
  /** Toca uma gravação uma vez. Devolve false se ela não estiver carregada. */
  play(name, { vol = 1, rate = 1, bus = 'vehicles', send = 0.2, pan = 0, at = 0, dur } = {}) {
    if (!this.ready || !this.buf[name]) return false; const c = this.ctx, s = c.createBufferSource(), g = this._gain(vol); s.buffer = this.buf[name]; s.playbackRate.value = rate; s.connect(g);
    let out = g; if (pan && c.createStereoPanner) { out = c.createStereoPanner(); out.pan.value = clamp(pan, -1, 1); g.connect(out); } this._out(out, bus, send); const t = c.currentTime + at; s.start(t); if (dur) { g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur); s.stop(t + dur); } return true;
  }
  _createReverb() {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, len, ctx.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); for (const ms of [23, 41, 67, 95, 131]) { const k = Math.floor(((ms + ch * 7) * ctx.sampleRate) / 1000); if (k < len) d[k] += 0.6 * Math.exp(-ms / 80); } }
    this.reverb = ctx.createConvolver(); this.reverb.buffer = ir; this.reverbSend = this._gain(0.15); this.reverbSend.connect(this._filter('highpass', 180)).connect(this.reverb).connect(this.master);
  }

  // ---------------------------------------------------------------- criação
  _createAmbient() {
    this.city = this._gain(0); this.cityLp = this._filter('lowpass', 280); this._loop(this.brown, 0.8).connect(this.cityLp).connect(this.city).connect(this.bus.ambient); this.cityLfo = 0; this.cityRec = this._gain(0); this.cityRec.connect(this.bus.ambient);
    this.rainGain = this._gain(0); this._loop(this.pink).connect(this._filter('highpass', 700)).connect(this._filter('lowpass', 9000)).connect(this.rainGain).connect(this.bus.ambient); this.rainRec = this._gain(0); this.rainLp = this._filter('lowpass', 12000); this.rainRec.connect(this.rainLp).connect(this.bus.ambient);
    this.windGain = this._gain(0); this.windFilter = this._filter('bandpass', 500, 0.5); this._loop(this.pink).connect(this.windFilter).connect(this.windGain).connect(this.bus.ambient); this.seaGain = this._gain(0); this.seaFilter = this._filter('lowpass', 700); this._loop(this.pink, 0.6).connect(this.seaFilter).connect(this.seaGain).connect(this.bus.ambient);
    this.nextEvent = 3; this.nextDrop = 0; this.nextThunder = 15; this.nextSiren = 40;
  }
  _createEngine() {
    const ctx = this.ctx; this.engGain = this._gain(0); this.engCab = this._filter('lowpass', 14000, 0.5); this.engTone = this._filter('lowshelf', 180, 0.7); this.engTone.gain.value = 4; this.engGain.connect(this.engTone).connect(this.engCab); this._out(this.engCab, 'vehicles', 0.12);
    this.synG = this._gain(0.5); this.synG.connect(this.engGain); this.recG = [this._gain(0), this._gain(0)]; this.recLp = this._filter('lowpass', 3000, 0.6); for (const g of this.recG) g.connect(this.recLp); this.recLp.connect(this.engGain); this.rec = [null, null];
    // osciladores: usados só quando o navegador não tem AudioWorklet
    this.osc1 = ctx.createOscillator(); this.osc1.type = 'sawtooth'; this.oscGain = this._gain(0); this.osc1.connect(this._filter('lowpass', 700, 2)).connect(this.oscGain).connect(this.engGain); this.osc1.start();
    // turbo, supercharger, motor elétrico e engrenagens retas: tons + sopro
    this.wh = [0, 1].map((k) => { const o = ctx.createOscillator(), g = this._gain(0); o.type = k ? 'triangle' : 'sine'; o.connect(g).connect(this.engCab); o.start(); return { o, g }; }); this.airG = this._gain(0); this.airF = this._filter('bandpass', 5000, 1.6); this._loop(this.noise).connect(this.airF).connect(this.airG).connect(this.engCab);
    if (ctx.audioWorklet) ctx.audioWorklet.addModule(new URL('./engine-worklet.js', import.meta.url)).then(() => { this.engine = new AudioWorkletNode(ctx, 'engine', { numberOfInputs: 0, outputChannelCount: [1], processorOptions: { ...this._cfg(), redline: this.redline || 6500 } }); this.engine.connect(this.synG); this.setEngineTimbre(this.kind, this.redline, this.exhaust); }).catch((e) => console.warn('[Áudio] AudioWorklet indisponível, usando osciladores', e));
  }
  _createRoad() {
    this.roadGain = this._gain(0); this.roadFilter = this._filter('lowpass', 400, 0.8); this._loop(this.brown, 1.2).connect(this.roadFilter).connect(this.roadGain).connect(this.bus.vehicles); this.gravelGain = this._gain(0); this._loop(this.noise).connect(this._filter('bandpass', 2200, 0.9)).connect(this.gravelGain).connect(this.bus.vehicles);
    this.tireGain = this._gain(0); this._out(this.tireGain, 'vehicles', 0.2); this.tireSyn = this._gain(1); this.tireFilter = this._filter('bandpass', 1100, 14); this._loop(this.noise).connect(this.tireFilter).connect(this.tireSyn).connect(this.tireGain);
    this.brakeGain = this._gain(0); this.brakeF = this._filter('bandpass', 2600, 2.4); this._loop(this.noise, 0.9).connect(this.brakeF).connect(this.brakeGain).connect(this.bus.vehicles); this.brakeOn = 0;
  }
  /** Freio: chiado do disco, batida do ABS e, em caminhão e ônibus, o ar que sai ao soltar o pedal. */
  _brakes(dt, v, st, sp) {
    const big = v.spec.style === 'truck' || v.spec.style === 'bus', b = v.phys ? clamp(v.controls.brake || 0, 0, 1) : 0, moving = v.forwardSpeed > 0.4 ? 1 : 0, hot = clamp(((v.phys?.brakeTemp || 40) - 150) / 450, 0, 1);
    this._set(this.brakeGain.gain, b * moving * clamp(sp / 9, 0, 1) * (0.02 + 0.016 * hot + (big ? 0.03 : 0)) * (st.interior ? 0.45 : 1), 0.06); this._set(this.brakeF.frequency, (big ? 1500 : 2300) + Math.min(sp, 60) * 24, 0.08);
    if (b > 0.3 && sp > 3 && v.phys?.wheels.some((w) => w.abs < 0.97)) { this._abs = (this._abs || 0) - dt; if (this._abs <= 0) { this._abs = 0.072 + Math.random() * 0.012; this._burst(95 + Math.random() * 25, 1.4, 0.13, 0.035, 'vehicles', 'lowpass', 0); this._burst(1300, 2, 0.025, 0.02, 'vehicles', 'bandpass', 0); } }
    if (b > 0.25 && sp < 8) this.brakeOn = Math.min(1, this.brakeOn + dt); else if (big && b < 0.05 && this.brakeOn > 0.4) { this.brakeOn = 0; this.play(`ar${1 + Math.floor(Math.random() * 3)}`, { vol: 0.3, rate: 0.72 + Math.random() * 0.1, dur: 0.9 }); } else if (b < 0.05) this.brakeOn = 0;
  }
  /** Vento de quem passa: poste e árvore dão um sopro curto; carro, um sopro mais largo. pan: lado (-1 a 1). */
  whoosh(k, pan, wide = 0) {
    if (!this.ready || k < 0.05) return; const now = this.ctx.currentTime; if (now - (this._wt || 0) < 0.045) return; this._wt = now; const s = this.ctx.createBufferSource(), f = this._filter('bandpass', 700, 0.9), g = this._gain(0), T = 0.09 + wide * 0.16; s.buffer = this.pink; s.playbackRate.value = 0.9 + Math.random() * 0.3;
    f.frequency.setValueAtTime(500 + 900 * k, now); f.frequency.exponentialRampToValueAtTime(260 + 240 * k, now + T * 2.4); let out = g; if (this.ctx.createStereoPanner) { out = this.ctx.createStereoPanner(); out.pan.value = clamp(pan, -0.85, 0.85); g.connect(out); } s.connect(f).connect(g); this._out(out, 'vehicles', 0.12);
    g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.5 * k * k + 0.002, now + T * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, now + T * 2.4); s.start(now, Math.random() * 2); s.stop(now + T * 2.6);
  }
  _createHorn() {
    this.hornGain = this._gain(0); this.hornOsc = [this.ctx.createOscillator(), this.ctx.createOscillator()]; const sh = this.ctx.createWaveShaper(), cv = new Float32Array(256); for (let i = 0; i < 256; i++) cv[i] = Math.tanh((i / 128 - 1) * 2.5); sh.curve = cv; for (const o of this.hornOsc) { o.type = 'sawtooth'; o.connect(sh); o.start(); } sh.connect(this._filter('bandpass', 900, 0.8)).connect(this.hornGain); this._out(this.hornGain, 'vehicles', 0.4);
  }
  _startLoops() {
    const b = this.buf; if (b.pneus) { this.tireRec = this._loop(b.pneus); const g = this._gain(1.5); this.tireRec.connect(g).connect(this.tireGain); this.tireSyn.gain.value = 0.25; } if (b.chuva) this._loop(b.chuva).connect(this.rainRec); if (b.rodovia) this._loop(b.rodovia).connect(this.cityRec);
    if (b.motor0) for (let i = 0; i < 4; i++) { const g = this._gain(0), f = this._filter('lowpass', 1500), p = this.ctx.createStereoPanner?.() || this._gain(1), s = this._loop(b[`motor${i + 1}`] || b.motor0, 0.7); s.connect(f).connect(g).connect(p); this._out(p, 'vehicles', 0.25); this.voices.push({ g, f, p, s, v: null, f0: F0[i + 1] }); }
  }

  // ---------------------------------------------------------------- motor
  setEngineTimbre(kind, redline = 6500, exhaust = 0) {
    this.kind = ENGINES[kind] ? kind : 'small'; this.redline = redline; this.exhaust = exhaust || 0; if (!this.ctx) return; const c = this._cfg(); this.engine?.port.postMessage({ ...c, redline }); const [a, b] = HORNS[this.kind] || HORNS.small; this.hornOsc[0].frequency.value = a; this.hornOsc[1].frequency.value = b || a * 1.005;
    if (this.recKind !== this.kind) c.loops.forEach((k, i) => { const bf = this.buf[`motor${k === 'pesado' ? '_pesado' : k}`]; if (!bf) return; this.rec[i]?.stop(); this.rec[i] = this._loop(bf); this.rec[i].f0 = F0[k]; this.rec[i].connect(this.recG[i]); this.recKind = this.kind; });
  }
  _cfg() { const b = ENGINES[this.kind], x = this.exhaust || 0; return { ...b, drive: b.drive + x * 0.3, crackle: b.crackle + [0, 0.05, 0.14, 0.26][x], q1: b.q1 + x * 0.7, gain: b.gain * (1 + x * 0.12) }; }
  /** Aplica giro/acelerador ao som do motor do jogador. */
  _engineSound(rpm, thr, level, o = {}) {
    const c = this._cfg(), t = this.ctx.currentTime, fire = (rpm / 60) * (c.cylinders / 2), x = clamp(rpm / (this.redline || 6500), 0, 1.1), rec = !!this.rec[0], mix = rec ? c.mix : 0; if (this.engine) { const P = this.engine.parameters; P.get('rpm').setTargetAtTime(rpm, t, 0.02); P.get('throttle').setTargetAtTime(thr, t, 0.03); P.get('on').setValueAtTime(level > 0 ? 1 : 0, t); P.get('cut').setValueAtTime(o.cut || 0, t); this._set(this.synG.gain, 1 - mix * 0.75); this._set(this.oscGain.gain, 0); } else { this._set(this.osc1.frequency, fire, 0.03); this._set(this.oscGain.gain, rec ? 0.03 : 0.12 + thr * 0.1); }
    if (rec) { const hi = clamp((x - 0.3) / 0.4, 0, 1); this.rec.forEach((s, i) => { if (!s) return; const r = octave(fire / s.f0, 0.42, 2.4); this._set(s.playbackRate, r, 0.03); this._set(this.recG[i].gain, mix * 1.7 * (i ? Math.sqrt(hi) : Math.sqrt(1 - hi)) * (0.45 + thr * 0.6)); }); this._set(this.recLp.frequency, 900 + thr * 4200 + x * 3500, 0.06); }
    this._set(this.engGain.gain, c.gain * level * (0.5 + thr * 0.5) * (0.35 + 0.65 * this.duck), 0.035); this._set(this.engCab.frequency, o.interior ? 1700 + thr * 700 : 14000, 0.1);
  }
  _whine(v, thr, b) {
    const e = v.engine, P = v.phys, x = clamp(v.rpm / (v.spec.redline || 7000), 0, 1.1), sp = v.speed, [a, c] = this.wh; let f1 = 0, g1 = 0, f2 = 0, g2 = 0, air = 0;
    if (e.electric) { f1 = 180 + sp * 38; g1 = 0.05 + thr * 0.06; f2 = 90 + sp * 57; g2 = 0.02 + thr * 0.03; if (sp < 0.5) g1 = g2 = 0; }
    else if (e.induction === 'super') { f1 = v.rpm * 0.235; g1 = (0.012 + 0.05 * thr) * x; f2 = f1 * 2.02; g2 = g1 * 0.4; } else if (e.boost > 0) { const k = clamp(b / Math.max(0.3, e.boost), 0, 1.2); f1 = 2600 + 5200 * k + x * 1200; g1 = 0.016 * k * k; air = 0.05 * k * thr; this._set(this.airF.frequency, 3500 + 3500 * k); }
    if (v.spec.gearbox === 'seq' && !e.electric) { f2 = 120 + sp * 26; g2 = Math.max(g2, clamp(sp / 40, 0, 1) * 0.035); } if (P?.nos) air = Math.max(air, 0.16);
    this._set(a.o.frequency, f1, 0.04); this._set(a.g.gain, g1, 0.05); this._set(c.o.frequency, f2, 0.04); this._set(c.g.gain, g2, 0.05); this._set(this.airG.gain, air, 0.05);
  }
  /** m: peças instaladas; a válvula de alívio muda o espirro (original abafado, esportivo, dupla de corrida). */
  event(name, m) {
    if (!this.ready) return; if (name === 'up') { this.duck = 0.25; this._burst(90, 1, 0.14, 0.06, 'vehicles', 'lowpass', 0); this.play(`lata${1 + Math.floor(Math.random() * 3)}`, { vol: 0.05, rate: 1.7 }); } else if (name === 'down') { this.duck = 0.85; this.blip = 0.2; this.play(`lata${1 + Math.floor(Math.random() * 3)}`, { vol: 0.035, rate: 1.9 }); } else if (name === 'bov') { const b = m?.bov || 0, puff = (vol, rate, dur, f) => { const k = 1 + Math.floor(Math.random() * 3); if (!this.play(`ar${k}`, { vol, rate, dur })) this._burst(f, 1, vol * 0.6, dur * 0.55, 'vehicles', 'bandpass'); }; puff([0.18, 0.36, 0.42][b], [1.4, 1.1, 0.92][b] + Math.random() * 0.15, [0.35, 0.55, 0.7][b], 4200 - b * 700); if (b > 1) setTimeout(() => this.ready && puff(0.34, 1.12 + Math.random() * 0.12, 0.5, 3300), 110); } else if (name === 'hbOn') { this._burst(1500, 5, 0.09, 0.03, 'vehicles', 'bandpass', 0.05); for (const t of [38, 76]) setTimeout(() => this.ready && this._burst(1700 + t * 4, 6, 0.08, 0.025, 'vehicles', 'bandpass', 0.05), t); } else if (name === 'hbOff') this._burst(420, 2, 0.1, 0.04, 'vehicles', 'bandpass', 0.05); else if (name === 'start') this.play('partida', { vol: 0.5 }); else if (name === 'stall') this._burst(80, 1, 0.5, 0.25, 'vehicles', 'lowpass', 0.1); else if (name === 'nogear') this._burst(1500, 4, 0.2, 0.09, 'vehicles', 'bandpass', 0.1); else if (name === 'knock') this._burst(3200, 9, 0.12, 0.03, 'vehicles', 'bandpass', 0.05); else if (name === 'chute') { this._burst(180, 1, 0.5, 0.16, 'vehicles', 'lowpass', 0.05); this._burst(900, 0.8, 0.3, 0.9, 'vehicles', 'bandpass', 0.1); } else if (name === 'bottom') this._burst(110, 1, 0.5, 0.12, 'vehicles', 'lowpass', 0.1); else if (name === 'pop') { this._burst(260, 1.4, 0.55, 0.09, 'vehicles', 'lowpass', 0.4); this._burst(1700, 1, 0.16, 0.05, 'vehicles', 'bandpass', 0.4); }
  }
  /** Acelerada parada (vitrine) e medição no dinamômetro. */
  rev(v) { if (!this.ready || this._rev) return; const T0 = performance.now(); this.setEngineTimbre(v.spec.voice, v.engine.redline, v.mods.exhaust); const f = () => { const t = (performance.now() - T0) / 1000, k = t < 0.5 ? t / 0.5 : t < 1 ? 1 - (t - 0.5) * 1.1 : t < 1.6 ? 0.45 + (t - 1) * 0.9 : Math.max(0, 1 - (t - 1.6) * 1.1); this._engineSound(v.engine.electric ? 0 : 900 + (v.engine.redline * 0.92 - 900) * k, k > 0.5 ? 1 : 0.1, t < 2.7 ? 0.9 : 0); if (v.engine.electric) this._set(this.wh[0].g.gain, 0.08 * k), this._set(this.wh[0].o.frequency, 200 + 1800 * k); if (t < 2.9) this._rev = requestAnimationFrame(f); else { this._rev = null; this._set(this.wh[0].g.gain, 0); } }; f(); }
  dyno(v, rpm, e, on) { if (!this.ready) return; if (!v || !on) { this._engineSound(900, 0, 0); this._set(this.roadGain.gain, 0); for (const w of this.wh) this._set(w.g.gain, 0); this._set(this.airG.gain, 0); return; } if (this.kind !== v.spec.voice || this.redline !== e.redline) this.setEngineTimbre(v.spec.voice, e.redline, v.mods.exhaust); this.duck = 1; this._engineSound(rpm, 1, 1); this._set(this.roadGain.gain, 0.12); if (e.boost > 0) { const k = e.boostTarget(rpm, 1) / e.boost; this._set(this.wh[0].o.frequency, 2600 + 5200 * k); this._set(this.wh[0].g.gain, 0.016 * k * k); } }

  // ---------------------------------------------------------------- por quadro
  /** st: { vehicle, horn, night, rain, inCity, nearSea, hour, surface, interior, others, cam, tunnel, paused } */
  update(dt, st) {
    if (!this.ready || this.ctx.state !== 'running') return; const v = st.vehicle;
    if (v && v.engineOn && !st.paused) {
      if (v.spec.redline !== this.redline || v.spec.voice !== this.kind || v.mods.exhaust !== this.exhaust) this.setEngineTimbre(v.spec.voice, v.spec.redline, v.mods.exhaust); this.duck = Math.min(1, this.duck + dt * 5); this.blip = Math.max(0, (this.blip || 0) - dt); const P = v.phys, armed = P?.launch === 'armed', limit = v.rpm > v.spec.redline * 0.985, thr = Math.max(v.controls.throttle * this.duck, this.blip > 0 && v.speed > 6 ? 0.85 * Math.sin((this.blip / 0.2) * Math.PI) : 0), /* na redução, uma acelerada curta casa o giro */ off = !!LAND[st.surface], sp = v.speed;
      this._engineSound(Math.max(v.rpm, v.spec.idleRpm * 0.9), armed ? 1 : thr, v.engine.electric ? 0 : 1, { cut: armed ? 0.9 : limit ? 0.7 : (P?.tcsCut || 0) * 0.4, interior: st.interior }); this._whine(v, thr, v.boost || 0);
      this._set(this.roadGain.gain, clamp(sp / 32, 0, 1) * (off ? 0.26 : 0.17), 0.1); this._set(this.roadFilter.frequency, (st.interior ? 140 : 200) + sp * 12, 0.1); this._set(this.gravelGain.gain, off ? clamp(sp / 20, 0, 1) * 0.09 : 0, 0.1);
      const sk = Math.max(...v.skid), slip = clamp(sk, 0, 1) * clamp(sp / 4 + v.wheelspin, 0, 1) * (off ? 0.12 : 1) * (1 - st.rain * 0.75); this._set(this.tireGain.gain, slip * 0.42, 0.05); if (this.tireRec) this._set(this.tireRec.playbackRate, 0.82 + clamp(sp / 45, 0, 0.4) + slip * 0.12, 0.08); this._set(this.tireFilter.frequency, 950 + Math.random() * 300 + slip * 200, 0.02);
      this._set(this.windGain.gain, clamp(sp / 48, 0, 1) ** 2 * (st.interior ? 0.09 : 0.18) * (1 - 0.55 * (v.draft || 0)), 0.15) /* no vácuo o vento some */; this._set(this.windFilter.frequency, 250 + sp * 18, 0.15); this._brakes(dt, v, st, sp); if (v.lastImpact > 2) this.impact(clamp(v.lastImpact / 16, 0.12, 1));
    } else if (!this._rev && !st.keepEngine) { this._engineSound(700, 0, 0); for (const g of [this.roadGain, this.gravelGain, this.tireGain, this.brakeGain, this.airG, this.wh[0].g, this.wh[1].g]) this._set(g.gain, 0, 0.1); this._set(this.windGain.gain, st.inCity ? 0.01 : 0.04, 0.4); }
    const truck = this.kind === 'truck'; this._set(this.hornGain.gain, st.horn ? (truck ? 0.22 : 0.16) : 0, st.horn ? 0.015 : 0.05); this._set(this.reverbSend.gain, st.tunnel ? 1.5 : st.inCity ? 0.55 : 0.12, 0.3); this._others(st);
    // ambiente
    this.cityLfo += dt * 0.13; const lvl = st.indoor ? 0 : st.inCity ? lerp(0.32, 0.14, st.night) * (0.85 + 0.15 * Math.sin(this.cityLfo)) : 0.04, mute = st.interior ? 0.45 : 1, t = this.ctx.currentTime; this._set(this.city.gain, lvl * (this.buf.rodovia ? 0.5 : 1) * mute, 0.6); this._set(this.cityRec.gain, lvl * 0.55 * mute, 0.6);
    const rn = st.indoor || st.tunnel ? 0 : st.rain; this._set(this.rainGain.gain, rn * (this.buf.chuva ? 0.06 : 0.22), 0.6); this._set(this.rainRec.gain, rn * 0.75, 0.6); this._set(this.rainLp.frequency, st.interior ? 1500 : 12000, 0.2); const wave = 0.55 + 0.45 * Math.sin(t * 0.45) * Math.sin(t * 0.17 + 1); this._set(this.seaGain.gain, st.nearSea * 0.32 * wave * mute, 0.3); this._set(this.seaFilter.frequency, 400 + wave * 700, 0.3); if (st.indoor || st.paused) return;
    if (st.rain > 0.1) { this.nextDrop -= dt; while (this.nextDrop <= 0) { this.nextDrop += 0.03 + (Math.random() * 0.12) / st.rain; this._burst(2500 + Math.random() * 4000, 3, 0.02 + Math.random() * 0.04 * st.rain, 0.02, 'ambient', 'bandpass', 0.05); } if (st.rain > 0.7) { this.nextThunder -= dt; if (this.nextThunder <= 0) { this.nextThunder = 25 + Math.random() * 50; this._thunder(); this.onThunder?.(); } } }
    if (st.inCity) { this.nextSiren -= dt; if (this.nextSiren <= 0) { this.nextSiren = 90 + Math.random() * 150; if (this.play('sirene', { vol: 0.09, bus: 'ambient', send: 0.8, pan: Math.random() * 1.6 - 0.8 })) this.onCaption?.('[sirene ao longe]'); } }
    this.nextEvent -= dt; if (this.nextEvent <= 0) { this.nextEvent = 4 + Math.random() * 10; if (st.inCity && st.night < 0.5 && Math.random() < 0.5) this._distantHorn(); else if ((!st.inCity || st.hour < 10) && st.night < 0.5 && st.rain < 0.3) this._bird(); }
  }
  /** Motores próximos: os 4 carros com motorista mais perto da câmera. */
  _others(st) {
    if (!this.voices.length) return; const cam = st.cam, L = []; if (cam && !st.paused && !st.indoor) for (const o of st.others || []) { if (!o.driver || o === st.vehicle) continue; const dx = o.pos.x - cam.x, dz = o.pos.z - cam.z, d = Math.hypot(dx, dz); if (d < 75) L.push([d, o, dx, dz]); } L.sort((a, b) => a[0] - b[0]);
    this.voices.forEach((q, i) => { const e = L[i]; if (!e) { this._set(q.g.gain, 0, 0.15); return; } const [d, o, dx, dz] = e, c = ENGINES[o.spec.voice] || ENGINES.small, fire = (Math.max(o.rpm, 850) / 60) * (c.cylinders / 2); let r = octave(fire / q.f0, 0.45, 2.2); const vr = ((o.vel.x - (st.vel?.x || 0)) * dx + (o.vel.y - (st.vel?.y || 0)) * dz) / (d || 1); r *= clamp(340 / (340 + vr), 0.8, 1.25); this._set(q.s.playbackRate, r, 0.05); this._set(q.g.gain, (o.racer ? 0.5 : 0.3) * clamp(5 / (d + 3), 0, 0.8) * (0.5 + (o.controls.throttle || 0) * 0.6) * (st.interior ? 0.5 : 1), 0.08); this._set(q.f.frequency, 700 + 4200 / (1 + d * 0.08), 0.1); if (q.p.pan) this._set(q.p.pan, clamp((dx * cam.rx + dz * cam.rz) / (d + 4), -0.9, 0.9), 0.1); });
  }

  // ---------------------------------------------------------------- efeitos
  _env(g, peak, attack, decay) { const t = this.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay); }
  _burst(freq, q, peak, decay, bus = 'vehicles', type = 'bandpass', send = 0.2, buffer) { if (!this.ready) return; const s = this.ctx.createBufferSource(), g = this._gain(0); s.buffer = buffer || this.noise; s.connect(this._filter(type, freq, q)).connect(g); this._out(g, bus, send); this._env(g, peak, 0.003, decay); s.start(0, Math.random() * 1.5); s.stop(this.ctx.currentTime + decay + 0.1); }
  _ring(freq, peak, decay, bus = 'vehicles') { const o = this.ctx.createOscillator(), g = this._gain(0); o.frequency.value = freq; o.connect(g); this._out(g, bus, 0.3); this._env(g, peak, 0.002, decay); o.start(); o.stop(this.ctx.currentTime + decay + 0.05); }
  impact(k) {
    if (!this.ready) return; const now = performance.now(); if (this._li && now - this._li < 220) return; this._li = now; const r = () => 0.9 + Math.random() * 0.25, n = 1 + Math.floor(Math.random() * 3); this._burst(140, 0.8, 0.8 * k, 0.35, 'vehicles', 'lowpass', 0.4);
    if (k > 0.45) { this.play('batida', { vol: 0.7 * k, rate: r(), send: 0.4 }) || this._burst(1800, 1.5, 0.35 * k, 0.22); this.onCaption?.('[batida forte]'); } else this.play(`lata${n}`, { vol: 0.5 * Math.sqrt(k), rate: r() }) || this._ring(1260, 0.06 * k, 0.5); if (k > 0.6) this.play(`vidro${n}`, { vol: 0.5 * k, rate: r(), at: 0.05 });
  }
  door() { if (!this.ready) return; if (!this.play('porta', { vol: 0.6 })) { this._burst(3500, 4, 0.12, 0.025, 'vehicles', 'highpass', 0.1); setTimeout(() => this._burst(110, 1, 0.55, 0.16, 'vehicles', 'lowpass', 0.25), 60); } }
  /** Sons de oficina: impact, ratchet, click, drop, start. */
  tool(n) { if (!this.ready) return; if (n === 'start') { this.play('partida', { vol: 0.6 }); return; } if (n === 'impact') { for (let i = 0; i < 9; i++) this.play(`ferro${i % 3}`, { vol: 0.22, rate: 1.5 + (i % 2) * 0.12, at: i * 0.055, bus: 'ui' }) || setTimeout(() => this._burst(2400, 6, 0.2, 0.03, 'ui'), i * 55); return; } const m = { ratchet: ['ferro4', 1.7, 0.25], click: ['ferro6', 1.35, 0.5], drop: ['ferro2', 0.9, 0.6] }[n]; if (!this.play(m[0], { rate: m[1], vol: m[2], bus: 'ui' })) this._burst(1900, 6, 0.25, 0.06, 'ui'); }
  _thunder() { this.onCaption?.('[trovão]'); if (this.play('trovao', { vol: 0.7, rate: 0.85 + Math.random() * 0.25, bus: 'ambient', send: 0.6 })) return; const s = this.ctx.createBufferSource(), g = this._gain(0); s.buffer = this.brown; s.connect(this._filter('lowpass', 160)).connect(g); this._out(g, 'ambient', 0.6); this._env(g, 0.5, 0.15, 4); s.start(); s.stop(this.ctx.currentTime + 4.5); }
  honk(dist) { if (!this.ready) return; const vol = Math.min(0.12, 2.4 / Math.max(6, dist)), f = this._filter('bandpass', 900, 0.8), g = this._gain(0), base = 390 + Math.random() * 120, t = this.ctx.currentTime; for (const m of [1, 1.21]) { const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = base * m; o.connect(f); o.start(); o.stop(t + 0.7); } f.connect(g); this._out(g, 'vehicles', 0.4); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.setValueAtTime(vol, t + (Math.random() < 0.5 ? 0.2 : 0.5)); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65); if (dist < 25) this.onCaption?.('[buzina]'); }
  _distantHorn() { const f = this._filter('lowpass', 1100), g = this._gain(0), base = 360 + Math.random() * 140; for (const m of [1, 1.2]) { const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = base * m; o.connect(f); o.start(); o.stop(this.ctx.currentTime + 0.6); } f.connect(g); this._out(g, 'ambient', 0.6); this._env(g, 0.02, 0.02, Math.random() < 0.5 ? 0.25 : 0.5); }
  _bird() { const o = this.ctx.createOscillator(), g = this._gain(0), t = this.ctx.currentTime, base = 2300 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 4); o.connect(g); this._out(g, 'ambient', 0.2); o.frequency.setValueAtTime(base, t); for (let i = 0; i < n; i++) { o.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.3), t + 0.05 + i * 0.13); o.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.11 + i * 0.13); } this._env(g, 0.035, 0.02, 0.15 + n * 0.13); o.start(); o.stop(t + 0.3 + n * 0.13); }
  /** Contagem da largada. */
  beep(go) { if (!this.ready) return; const o = this.ctx.createOscillator(), g = this._gain(0); o.type = 'square'; o.frequency.value = go ? 1046 : 523; o.connect(this._filter('lowpass', 2600)).connect(g).connect(this.bus.ui); this._env(g, 0.16, 0.005, go ? 0.6 : 0.22); o.start(); o.stop(this.ctx.currentTime + 0.8); }
  /** Interface: click | ok | error | cash */
  /** Obturador do radar de velocidade: dois estalos secos. */
  shutter() { this._burst(3800, 2, 0.1, 0.03, 'ui', 'bandpass', 0); setTimeout(() => this._burst(2400, 2, 0.08, 0.05, 'ui', 'bandpass', 0), 75); }
  ui(kind = 'click') { if (!this.ready) return; const o = this.ctx.createOscillator(), g = this._gain(0), t = this.ctx.currentTime, [f, d, type] = { click: [880, 0.05, 'sine'], ok: [660, 0.18, 'triangle'], error: [180, 0.22, 'square'], cash: [1046, 0.3, 'triangle'] }[kind] || [880, 0.05, 'sine']; o.connect(g).connect(this.bus.ui); o.type = type; o.frequency.setValueAtTime(f, t); if (kind === 'ok' || kind === 'cash') o.frequency.setValueAtTime(f * 1.5, t + d * 0.45); this._env(g, kind === 'click' ? 0.06 : 0.1, 0.005, d); o.start(); o.stop(t + d + 0.05); if (kind === 'cash') setTimeout(() => this._burst(6000, 6, 0.05, 0.12, 'ui', 'bandpass', 0), 90); }
}
