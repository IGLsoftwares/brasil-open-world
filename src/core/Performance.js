/**
 * Performance — mede o jogo rodando, aponta o gargalo e ajusta a imagem para o FPS não cair.
 *
 * Medidas: intervalo entre quadros, tempo de processador (JavaScript) e, quando o navegador deixa, tempo da placa de
 * vídeo. Com `autoAdjust` ligado, dois controles cedem aos poucos e voltam quando sobra folga:
 *   - vídeo: resolução, sombras (quadro sim, quadro não) e reflexos;
 *   - processador: quantidade de carros no trânsito e distância de visão.
 * Só quando isso não basta, e a qualidade está em Automática, ela desce um nível.
 * Se ceder não muda nada (navegador limitado a 30 FPS para economizar bateria, por exemplo), tudo volta ao que era.
 */
const VIDEO = [[1, 1, 1], [0.9, 1, 1], [0.8, 1, 0.8], [0.72, 0.5, 0.7], [0.64, 0.5, 0.55]]; // [resolução, sombras, reflexos]
const CPU = [[1, 1], [0.7, 0.92], [0.45, 0.84], [0.25, 0.75]]; // [trânsito, distância de visão]
const ORDER = ['baixa', 'media', 'alta', 'ultra'], WINDOW = 1100, trim = (a) => { const s = a.slice().sort((x, y) => x - y), k = Math.floor(s.length * 0.12), m = s.slice(k, s.length - k); return m.reduce((p, c) => p + c, 0) / (m.length || 1); };

export class Performance {
  /** hooks: apply() aplica settings.live; quality(q) troca a qualidade. */
  constructor(renderer, settings, hooks) {
    this.S = settings; this.hooks = hooks; this.gl = renderer.getContext(); this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.queries = []; this.free = [];
    this.frames = []; this.cpus = []; this.span = 0; this.fps = 0; this.ms = 0; this.low = 0; this.cpu = 0; this.gpu = null; this.limit = 'medindo'; this.video = 0; this.proc = 0; this.reset();
  }

  /** Recomeça a contagem (menu aberto, corrida nova, qualidade trocada). */
  reset(wait = 1500) { this.frames.length = this.cpus.length = 0; this.span = 0; this.wait = wait; this.bad = 0; this.good = 0; }
  /** Volta tudo ao máximo (o jogador mexeu nas opções de imagem). */
  clear() { this.video = this.proc = 0; this.hold = 20000; this.trial = null; this.tired = 0; this.reset(); this._apply(); }

  begin() { this.t0 = performance.now(); if (!this.ext || (this.n = (this.n || 0) + 1) % 6) return; const gl = this.gl, q = this.free.pop() || gl.createQuery(); gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.open = q; }
  end() {
    this.last = performance.now() - this.t0; const gl = this.gl; if (this.open) { gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.queries.push(this.open); this.open = null; }
    while (this.queries.length && gl.getQueryParameter(this.queries[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.queries.shift(); if (!gl.getParameter(this.ext.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.gpu = this.gpu == null ? ms : this.gpu + (ms - this.gpu) * 0.2; } this.free.push(q); }
    if (this.queries.length > 8) this.free.push(...this.queries.splice(0));
  }

  /** delta: ms desde o quadro anterior. live: jogando de verdade (menus não contam para o ajuste). gentle: não troca a qualidade agora (vitrine aberta). */
  tick(delta, live, gentle) {
    if (!(delta > 0) || delta > 500) { this.reset(600); return; }
    this.frames.push(delta); this.cpus.push(this.last || 0); this.span += delta; if (this.span < WINDOW || this.frames.length < 12) return;
    const span = this.span; this.ms = trim(this.frames); this.cpu = trim(this.cpus); this.fps = 1000 / (span / this.frames.length); this.low = 1000 / Math.max(...this.frames.slice().sort((a, b) => b - a).slice(Math.floor(this.frames.length * 0.02), 2 + Math.floor(this.frames.length * 0.02))); this.frames.length = this.cpus.length = 0; this.span = 0;
    const cap = this.S.data.fpsLimit, goal = 1000 / (cap ? Math.min(cap, 60) : 60), slow = this.ms > goal * 1.18; this.limit = !slow ? 'livre' : this.cpu > this.ms * 0.62 && !(this.gpu > this.cpu) ? 'processador' : this.gpu != null && this.gpu < this.ms * 0.5 && this.cpu < this.ms * 0.4 ? 'navegador' : 'video';
    if (!live || !this.S.data.autoAdjust) return; if ((this.wait -= span) > 0) return; this.gentle = gentle; this._adjust(span, slow, goal);
  }

  _adjust(span, slow, goal) {
    if (this.pause > 0) { this.pause -= span; return; }
    if (this.trial) { // a última mudança ajudou?
      const t = this.trial; this.trial = null; if (slow && this.ms > t.ms * 0.95 && this.cpu > t.cpu * 0.95) { this.tired = (this.tired || 0) + 1; if (this.tired >= 3) { this.tired = 0; this.pause = 60000; this.limit = 'navegador'; this.video = Math.max(0, this.video - 3); this.proc = Math.max(0, this.proc - 1); this._apply(); return; } } else this.tired = 0;
    }
    if (slow) {
      this.good = 0; if (this.limit === 'navegador') return; if ((this.bad += span) < 2000) return; this.bad = 0; if (this.raised) { this.raised = false; this.hold = Math.min(120000, (this.hold || 20000) * 2); } // subiu cedo demais: espera mais da próxima vez
      const cpu = this.limit === 'processador'; if (cpu && this.proc < CPU.length - 1) this.proc++; else if (!cpu && this.video < VIDEO.length - 1) this.video++; else if (this._lower()) return; else return; this.trial = { ms: this.ms, cpu: cpu ? this.cpu : 0 }; this._apply(); return;
    }
    this.bad = 0; this.tired = 0; if (!this.video && !this.proc) return; if ((this.good += span) < (this.hold ||= 20000)) return; this.good = 0; const up = this.video && this.video >= this.proc ? (VIDEO[this.video - 1][0] / VIDEO[this.video][0]) ** 2 : 1; if (this.gpu != null && this.gpu * up > goal * 0.95) return; // com medição da placa, só sobe se couber
    this.raised = true; if (this.video >= this.proc) this.video--; else this.proc--; this._apply();
  }
  _lower() { const i = ORDER.indexOf(this.S.data.quality); if (this.gentle || !this.S.data.qualityAuto || i <= 0 || performance.now() - (this.lowered || -1e9) < 25000) return false; this.lowered = performance.now(); this.video = Math.min(this.video, 1); this.proc = Math.min(this.proc, 1); this._apply(); this.hooks.quality(ORDER[i - 1]); this.reset(4000); return true; }
  _apply() { const [res, shadow, refl] = VIDEO[this.video], [density, view] = CPU[this.proc]; Object.assign(this.S.live, { res, shadow, refl, density, view }); this.hooks.apply(); }
}
