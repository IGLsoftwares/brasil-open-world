/**
 * TouchControls — comandos na tela para celular e tablet. Metade esquerda: alavanca (ou botões de
 * direção); metade direita: arrastar gira a câmera. Os botões aparecem conforme a situação.
 */
import { svg } from './icons.js';
import { T } from '../core/I18n.js';

/** a: ação; r/b (ou l): posição a partir da borda; s: tamanho; h: segurar; w: condição para aparecer. */
const FOOT = [
  { a: 'jump', t: 'Pular', r: 18, b: 34, s: 76 }, { a: 'run', t: 'Correr', r: 106, b: 26, s: 66, h: 1 }, { a: 'interact', t: 'Usar', r: 22, b: 122, s: 66, c: 'a', w: 'use' }, { a: 'vehicle', t: 'Entrar', r: 100, b: 108, s: 66, c: 'a', w: 'car' },
];
const DRIVE = [
  { a: 'forward', t: 'Acelera', r: 16, b: 26, s: 88, h: 1, c: 'gas' }, { a: 'back', t: 'Freia', r: 114, b: 20, s: 70, h: 1, c: 'brk' }, { a: 'handbrake', t: 'Freio de mão', r: 122, b: 98, s: 56, h: 1 }, { a: 'nitro', i: 'nitro', r: 26, b: 124, s: 58, h: 1, w: 'nitro' }, { a: 'launch', t: 'Launch', r: 92, b: 164, s: 56, h: 1, w: 'launch' },
  { a: 'shiftUp', i: 'cima', r: 196, b: 82, s: 54, w: 'manual' }, { a: 'shiftDown', i: 'baixo', r: 196, b: 20, s: 54, w: 'manual' }, { a: 'interact', t: 'Usar', r: 158, b: 164, s: 62, c: 'a', w: 'use' }, { a: 'vehicle', i: 'porta', r: 22, b: 194, s: 50, w: 'exit' }, { a: 'horn', i: 'buzina', r: 262, b: 18, s: 46, h: 1 }, { a: 'lights', i: 'farol', r: 262, b: 74, s: 46 },
];
const STEER = [{ a: 'left', i: 'esq', l: 18, b: 30, s: 84, h: 1, c: 'sq' }, { a: 'right', i: 'dir', l: 116, b: 30, s: 84, h: 1, c: 'sq' }];

const TALL = { horn: { r: 300, b: 134 }, lights: { r: 300, b: 190 } };

/** Nomes lidos por leitores de tela nos botões que só têm ícone. */
const NAMES = { nitro: 'Nitro', shiftUp: 'Subir marcha', shiftDown: 'Reduzir marcha', vehicle: 'Sair', horn: 'Buzina', lights: 'Faróis', left: 'Esquerda', right: 'Direita' };

export class TouchControls {
  constructor(root, input, settings) {
    this.input = input; this.settings = settings; const el = (this.el = document.createElement('div')); el.className = 'touch'; el.innerHTML = '<div class="zl"></div><div class="zr"></div><div class="joy"><i></i></div><div class="btns"></div>'; root.appendChild(el); const q = (s) => el.querySelector(s); this.zl = q('.zl'); this.zr = q('.zr'); this.base = q('.joy'); this.knob = q('.joy i'); this.box = q('.btns'); this.mode = null; this.joy = this.look = null; this._zones(); this.resize(); this.setMode('foot'); input.onRelease = () => this._release();
  }
  get enabled() { return this.el.classList.contains('on'); }
  setEnabled(v) { v = !!v; this.el.classList.toggle('on', v); this.input.usingTouch = v; if (!v) this._release(); }
  _release() { const V = this.input.virtual; V.moveX = V.moveY = 0; V.buttons.clear(); this.joy = this.look = null; this.base.style.display = 'none'; for (const b of this.box.children) b.classList.remove('on'); }
  setMode(mode, force) {
    const st = this.settings.data.touchSteer; if (!force && mode === this.mode && st === this.st) return; this.mode = mode; this.st = st; this.input.virtual.buttons.clear(); this.box.innerHTML = ''; this.B = []; this.lit = ''; this.flags = {}; const hide = mode === 'drive' && st === 'botoes'; this.zl.style.display = hide ? 'none' : ''; if (hide) this._joyOff(); // entrar no carro com o dedo na alavanca não pode deixar a direção presa
    const defs = (mode === 'drive' ? [...DRIVE, ...(st === 'botoes' ? STEER : [])] : FOOT).map((d) => (st === 'botoes' && this.alto && TALL[d.a] ? { ...d, ...TALL[d.a] } : d)); // em pé, buzina e faróis sobem para não cair sobre a direção
    for (const d of defs) {
      const b = document.createElement('div'); b.className = `tb ${d.c || ''}`; b.style.setProperty('--s', `calc(${d.s}px * var(--u, 1))`); b.innerHTML = d.i ? svg(d.i) : ''; if (d.t) b.textContent = T(d.t); b.style[d.l ? 'left' : 'right'] = `calc(${d.l || d.r}px * var(--u, 1) + var(${d.l ? '--sl' : '--sr'}))`; b.style.bottom = `calc(${d.b}px * var(--u, 1) + var(--sb))`; b.setAttribute('role', 'button'); b.setAttribute('aria-label', T(d.t || NAMES[d.a] || d.a)); b.style.fontSize = `calc(${d.s < 60 ? 12 : 14}px * var(--u, 1))`; if (d.w) b.classList.add('hidden');
      const off = (e) => { e.preventDefault(); b.classList.remove('on'); if (d.h) this.input.virtual.buttons.delete(d.a); }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch { /* já solto */ } b.classList.add('on'); this.input.lastDevice = 'toque'; this.input.virtual.pressed.add(d.a); if (d.h) this.input.virtual.buttons.add(d.a); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, off); this.box.appendChild(b); this.B.push([d, b]);
    }
  }
  /** Tamanho dos botões por aparelho: celular pequeno encolhe um pouco, tablet cresce até 40%. */
  resize() { const w = innerWidth, h = innerHeight, m = Math.min(w, h), u = Math.max(0.84, Math.min(1.4, m / (m < 520 ? 385 : 560))); this.el.style.setProperty('--u', u.toFixed(3)); const alto = h > w; if (alto !== this.alto) { this.alto = alto; if (this.mode) this.setMode(this.mode, true); } }
  _joyOff() { this.joy = null; this.base.style.display = 'none'; this.input.virtual.moveX = this.input.virtual.moveY = 0; }
  /** Mostra os botões que fazem sentido agora: { use, car, exit, nitro, launch, manual }; lit = ação que fica acesa. */
  update(f) { if (this.lit !== f.lit) { this.lit = f.lit; for (const [d, b] of this.B) b.classList.toggle('lit', d.a === f.lit); } for (const [d, b] of this.B) if (d.w && this.flags[d.w + d.a] !== !!f[d.w]) { this.flags[d.w + d.a] = !!f[d.w]; b.classList.toggle('hidden', !f[d.w]); if (!f[d.w]) { b.classList.remove('on'); this.input.virtual.buttons.delete(d.a); } } }
  _zones() {
    const R = 60, V = this.input.virtual, zl = this.zl, zr = this.zr; zl.addEventListener('pointerdown', (e) => { if (this.joy) return; this.joy = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { zl.setPointerCapture(e.pointerId); } catch { /* ok */ } Object.assign(this.base.style, { display: 'block', left: `${e.clientX}px`, top: `${e.clientY}px` }); this.knob.style.transform = ''; });
    zl.addEventListener('pointermove', (e) => { if (!this.joy || e.pointerId !== this.joy.id) return; let x = e.clientX - this.joy.x, y = e.clientY - this.joy.y; const d = Math.hypot(x, y); if (d > R) { x *= R / d; y *= R / d; } this.knob.style.transform = `translate(${x}px,${y}px)`; const nx = x / R, ny = -y / R, m = Math.hypot(nx, ny), k = m < 0.1 ? 0 : (m - 0.1) / 0.9 / (m || 1); V.moveX = nx * k; V.moveY = ny * k; });
    const ej = (e) => { if (!this.joy || e.pointerId !== this.joy.id) return; this._joyOff(); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zl.addEventListener(n, ej);
    zr.addEventListener('pointerdown', (e) => { if (this.look) return; this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { zr.setPointerCapture(e.pointerId); } catch { /* ok */ } }); zr.addEventListener('pointermove', (e) => { if (!this.look || e.pointerId !== this.look.id) return; V.lookDX += (e.clientX - this.look.x) * 1.6; V.lookDY += (e.clientY - this.look.y) * 1.6; this.look.x = e.clientX; this.look.y = e.clientY; }); const el = (e) => { if (this.look && e.pointerId === this.look.id) this.look = null; }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zr.addEventListener(n, el);
  }
}
