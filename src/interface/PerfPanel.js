/**
 * PerfPanel — painel de desempenho (F3 ou Configurações > Gráficos): FPS, tempos de processador e placa de vídeo,
 * memória, o que está sendo desenhado e qual peça do aparelho está segurando o jogo.
 */
import { T, dec, locale } from '../core/I18n.js';
import { DEVICE } from '../core/Device.js';
import { QUALITY_PRESETS } from '../core/Settings.js';

const LIMIT = { medindo: 'Medindo…', livre: 'Nenhum: sobra folga', processador: 'Processador', video: 'Placa de vídeo', navegador: 'Limite do navegador ou da bateria' };
const int = (v) => Math.round(v).toLocaleString(locale()), mb = (b) => `${int(b / 1048576)} MB`;

export class PerfPanel {
  constructor(game) { this.g = game; const el = (this.el = document.createElement('div')); el.className = 'perf hidden'; el.setAttribute('aria-hidden', 'true'); game.uiRoot.appendChild(el); this.t = 0; this.tm = 0; this.set(game.settings.data.monitor); }
  set(mode) { this.mode = mode; this.el.classList.toggle('hidden', mode === 'desligado'); this.el.classList.toggle('mini', mode === 'fps'); this.t = 1; this.tm = 9; }

  update(dt) {
    if (this.mode === 'desligado') return;
    // o painel completo não cobre os menus nem os pedais do toque
    this.el.classList.toggle('behind', this.mode === 'completo' && this.g.ui.isOpen); this.el.classList.toggle('tq', !!this.g.byTouch);
    this.t += dt; this.tm += dt; if (this.t < 0.5) return; this.t = 0; const g = this.g, p = g.perf, I = g.renderer.info, S = g.settings;
    if (this.mode === 'fps') { this.el.textContent = `${Math.round(p.fps)} FPS`; return; }
    if (this.tm > 4) { this.tm = 0; this.vram = this._vram(); }
    const s = g.renderer.getDrawingBufferSize(g._size), C = g.builder.cull.stats, heap = performance.memory?.usedJSHeapSize, row = (a, b) => `<div><span>${T(a)}</span><b>${b}</b></div>`, adj = p.video || p.proc ? `${T('ajustando')} ${p.video + p.proc}/7` : T('no máximo');
    this.el.innerHTML = `<strong>${Math.round(p.fps)} FPS</strong><small>${dec(p.ms, 1)} ms</small>${row('Gargalo', T(LIMIT[p.limit]))}${row('Processador', `${dec(p.cpu, 1)} ms`)}${row('Placa de vídeo', p.gpu == null ? T('sem medição') : `${dec(p.gpu, 1)} ms`)}${row('Desenhos por quadro', int(I.render.calls))}${row('Triângulos', int(I.render.triangles))}${row('Cenário desenhado', `${int(C.total - C.longe - C.fora - C.tapados)} / ${int(C.total)}`)}${heap ? row('Memória do jogo', mb(heap)) : ''}${row('Memória de vídeo (estimada)', mb(this.vram))}${row('Imagem', `${s.x}×${s.y}`)}${row('Qualidade', `${T(QUALITY_PRESETS[S.data.quality].label)}${S.data.qualityAuto ? ` (${T('auto')})` : ''}`)}${row('Ajuste automático', S.data.autoAdjust ? adj : T('desligado'))}${row('Veículos', `${g.vehicles.vehicles.length}`)}<em>${DEVICE.gpu.slice(0, 60)}${DEVICE.cores ? `, ${DEVICE.cores} ${T('núcleos')}` : ''}${DEVICE.memory ? `, ${DEVICE.memory} GB` : ''}. WebGL 2${DEVICE.webgpu ? `, ${T('WebGPU disponível')}` : ''}</em>`;
  }

  /** Soma aproximada do que está na placa: texturas dos materiais visíveis, geometrias enviadas e telas internas. */
  _vram() {
    const g = this.g, tex = new Set(), geo = new Set(); let b = 0;
    const T3 = (t) => { if (!t?.isTexture || tex.has(t)) return; tex.add(t); const i = t.image, f = t.userData.stream?.size, w = f || i?.width || i?.videoWidth || 0, h = f || i?.height || 0; b += w * h * (i?.depth || 1) * 4 * (t.generateMipmaps ? 1.33 : 1); };
    g.scene.traverse((o) => { if (!o.geometry) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) { for (const k in m) if (m[k]?.isTexture) T3(m[k]); if (m.uniforms) for (const k in m.uniforms) T3(m.uniforms[k].value); for (const t of m.userData.tex || []) T3(t); } const q = o.geometry; if (geo.has(q)) return; geo.add(q); if (q.index) b += q.index.array.byteLength; for (const k in q.attributes) b += q.attributes[k].array?.byteLength || 0; if (o.isInstancedMesh) b += o.instanceMatrix.array.byteLength; });
    for (const f of g.builder.cull.items || []) if (!f.up) for (const k in f.g.attributes) b -= f.g.attributes[k].array?.byteLength || 0;
    const s = g.renderer.getDrawingBufferSize(g._size), px = s.x * s.y; b += px * 8; if (g.post.enabled !== false) b += px * 8 * 1.7; const sh = g.settings.shadowSize; b += sh * sh * 8; return Math.max(0, b);
  }
}
