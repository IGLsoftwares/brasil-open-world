/**
 * TouchControls — comandos na tela para celular e tablet. Metade esquerda: alavanca (ou botões de
 * direção); metade direita: arrastar gira a câmera. Os botões aparecem conforme a situação.
 *
 * Pedais: tocar já pisa fundo. Com o dedo na tela, descer alivia o pedal, ir para o lado troca
 * acelerador e freio, e subir aciona o botão de cima junto (nitro no acelerador, freio de mão no freio).
 */
import { svg } from './icons.js';
import { T } from '../core/I18n.js';

/** a: ação; r/b (ou l): posição a partir da borda; s/h: largura e altura; k: segurar; p: pedal; w: condição para aparecer; i/t: ícone e texto. */
const DRIVE = [
  { a: 'forward', p: 'throttle', t: 'Acelera', r: 14, b: 16, s: 84, h: 128, c: 'ped gas' }, { a: 'back', p: 'brake', t: 'Freia', r: 108, b: 16, s: 84, h: 98, c: 'ped brk' },
  { a: 'nitro', i: 'nitro', t: 'Nitro', r: 14, b: 152, s: 84, h: 54, k: 1, c: 'bx', w: 'nitro' }, { a: 'handbrake', i: 'freiomao', t: 'Freio de mão', r: 108, b: 122, s: 84, h: 56, k: 1, c: 'bx' }, { a: 'launch', t: 'Launch', r: 108, b: 186, s: 84, h: 53, k: 1, c: 'bx', w: 'launch' },
  { a: 'shiftUp', i: 'cima', r: 202, b: 98, s: 62, h: 54, c: 'bx up', w: 'manual' }, { a: 'shiftDown', i: 'baixo', r: 202, b: 16, s: 62, h: 54, c: 'bx dn', w: 'manual' }, { a: 'interact', t: 'Usar', r: 202, b: 160, s: 60, c: 'a', w: 'use' }, { a: 'vehicle', i: 'concessionaria', r: 205, b: 226, s: 54, w: 'swap' },
  { a: 'clutch', t: 'Embr.', r: 274, b: 134, s: 54, k: 1, w: 'clutch' }, { a: 'horn', i: 'buzina', r: 274, b: 16, s: 53, k: 1 }, { a: 'lights', i: 'farol', r: 274, b: 75, s: 53 },
];
const STEER = [{ a: 'left', i: 'esq', l: 18, b: 30, s: 84, k: 1, c: 'sq' }, { a: 'right', i: 'dir', l: 116, b: 30, s: 84, k: 1, c: 'sq' }];
/** Aparelho em pé com botões de direção: o que ficaria embaixo do polegar esquerdo muda de lugar. */
const TALL = { left: { l: 10, s: 80 }, right: { l: 98, s: 80 }, horn: { r: 316, b: 126 }, lights: { r: 316, b: 186 }, shiftDown: { b: 122 }, shiftUp: { b: 204 }, interact: { r: 108, b: 247 }, vehicle: { r: 14, b: 214 }, clutch: { r: 206, b: 268 } };
/** Faixa da marcha entre os dois botões de troca: distância acima do botão de reduzir. */
const GEAR = 56;

/** Nomes lidos por leitores de tela nos botões que só têm ícone. */
const NAMES = { shiftUp: 'Subir marcha', shiftDown: 'Reduzir marcha', vehicle: 'Trocar de carro', clutch: 'Embreagem', horn: 'Buzina', lights: 'Faróis', left: 'Esquerda', right: 'Direita' };
/** Botão que o dedo aciona ao subir de cada pedal. */
const ABOVE = { throttle: ['nitro', 'handbrake'], brake: ['handbrake'] };

export class TouchControls {
  constructor(root, input, settings) {
    this.input = input; this.settings = settings; const el = (this.el = document.createElement('div')); el.className = 'touch'; el.innerHTML = '<div class="zl"></div><div class="zr"></div><div class="joy"><i></i></div><div class="btns"></div>'; root.appendChild(el); const q = (s) => el.querySelector(s); this.zl = q('.zl'); this.zr = q('.zr'); this.base = q('.joy'); this.knob = q('.joy i'); this.box = q('.btns'); this.joy = this.look = null; this.feet = new Map(); this._zones(); this.resize(); input.onRelease = () => this._release();
  }
  get enabled() { return this.el.classList.contains('on'); }
  setEnabled(v) { v = !!v; this.el.classList.toggle('on', v); this.input.usingTouch = v; if (!v) this._release(); }
  _release() { const V = this.input.virtual; V.moveX = V.moveY = V.throttle = V.brake = 0; V.buttons.clear(); this.feet.clear(); this.joy = this.look = null; this.base.style.display = 'none'; for (const b of this.box.children) b.classList.remove('on'); }
  /** Monta os botões de acordo com a posição do aparelho e o tipo de direção escolhido. */
  build() {
    const st = this.settings.data.touchSteer, V = this.input.virtual; V.buttons.clear(); V.throttle = V.brake = 0; this.feet.clear(); this.box.innerHTML = ''; this.B = []; this.by = {}; this.lit = {}; this.flags = {}; this.lc = 'Launch'; this.g = null; const hide = st === 'botoes'; this.zl.style.display = hide ? 'none' : ''; if (hide) this._joyOff(); // trocar o tipo de direção com o dedo na alavanca não pode deixá-la presa
    const defs = [...DRIVE, ...(hide ? STEER : [])].map((d) => (hide && this.alto && TALL[d.a] ? { ...d, ...TALL[d.a] } : d)), px = (n) => `calc(${n}px * var(--u, 1))`;
    for (const d of defs) {
      const b = document.createElement('div'), H = d.h || d.s; b.className = `tb ${d.c || ''}`; b.style.setProperty('--s', px(d.s)); b.style.setProperty('--h', px(H)); b.innerHTML = (d.i ? svg(d.i) : '') + (d.t ? '<b></b>' : ''); if (d.t) b.querySelector('b').textContent = T(d.t);
      b.style[d.l ? 'left' : 'right'] = `calc(${d.l || d.r}px * var(--u, 1) + var(${d.l ? '--sl' : '--sr'}))`; b.style.bottom = `calc(${d.b}px * var(--u, 1) + var(--sb))`; b.setAttribute('role', 'button'); b.setAttribute('aria-label', T(NAMES[d.a] || d.t || d.a)); if (d.w) b.classList.add('hidden');
      if (d.p) this._pedal(d, b); else this._button(d, b); this.box.appendChild(b); this.B.push([d, b]); this.by[d.a] = b;
    }
    const dn = defs.find((d) => d.a === 'shiftDown'), n = (this.num = document.createElement('div')); n.className = 'gearn hidden'; n.setAttribute('aria-hidden', 'true'); n.dataset.raw = ''; Object.assign(n.style, { right: `calc(${dn.r}px * var(--u, 1) + var(--sr))`, bottom: `calc(${dn.b + GEAR}px * var(--u, 1) + var(--sb))` }); this.box.appendChild(n);
  }
  _button(d, b) {
    const V = this.input.virtual, off = (e) => { e.preventDefault(); b.classList.remove('on'); if (d.k) V.buttons.delete(d.a); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch { /* já solto */ } b.classList.add('on'); this.input.lastDevice = 'toque'; this.input.tap(); V.pressed.add(d.a); if (d.k) V.buttons.add(d.a); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, off);
  }

  // ---------------------------------------------------------------- pedais
  _pedal(d, b) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch { /* já solto */ } this.input.lastDevice = 'toque'; this.input.tap(); this.feet.set(e.pointerId, { key: d.p, y: e.clientY, y0: e.clientY, v: 1, up: null }); this._feet(); });
    b.addEventListener('pointermove', (e) => { const f = this.feet.get(e.pointerId); if (f) this._slide(f, e.clientX, e.clientY); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, (e) => { const f = this.feet.get(e.pointerId); if (!f) return; this.feet.delete(e.pointerId); this._above(f, null); this._feet(); });
  }
  /** O dedo andou: decide o botão de cima, a troca de pedal e quanto o pedal está pisado. */
  _slide(f, x, y) {
    const gas = this.by.forward.getBoundingClientRect(), brk = this.by.back.getBoundingClientRect(), u = gas.width / 84, over = ABOVE[f.key].find((a) => { const el = this.by[a]; if (el.classList.contains('hidden')) return false; const q = el.getBoundingClientRect(); return x > q.left - 6 && x < q.right + 6 && y > q.top - 10 && y < q.bottom; }) || null;
    this._above(f, over);
    if (!over && y > brk.top - 8 * u) { // entre um pedal e outro: 6 px de folga para não ficar pulando
      const mid = (gas.left + brk.right) / 2, to = x > mid + 6 ? 'throttle' : x < mid - 6 ? 'brake' : f.key; if (to !== f.key) { f.key = to; f.y = f.y0 = y; this.input.tap(); }
    }
    f.y = Math.min(f.y, Math.max(y, f.y0 - 20 * u)); // subir o dedo renova o ponto de partida, mas só um pouco: voltar do nitro não alivia o pedal
    f.v = over ? 1 : Math.max(0.12, Math.min(1, 1 - (y - f.y - 14 * u) / (66 * u))); this._feet();
  }
  /** Liga ou solta o botão acima do pedal, sem tirar o dedo da tela. */
  _above(f, a) {
    if (f.up === a) return; const V = this.input.virtual; if (f.up) { V.buttons.delete(f.up); this.by[f.up]?.classList.remove('on'); } f.up = a; if (a) { V.buttons.add(a); V.pressed.add(a); this.by[a].classList.add('on'); this.input.tap(); }
  }
  /** Soma os dedos em cada pedal e mostra o curso. Do freio para o freio de mão, o pedal solta: só as rodas de trás travam. */
  _feet() {
    const V = this.input.virtual, v = { throttle: 0, brake: 0 }; for (const f of this.feet.values()) if (!(f.key === 'brake' && f.up)) v[f.key] = Math.max(v[f.key], f.v);
    for (const [k, a] of [['throttle', 'forward'], ['brake', 'back']]) { V[k] = v[k]; const b = this.by[a]; b.classList.toggle('on', v[k] > 0); b.style.setProperty('--f', `${Math.round(v[k] * 100)}%`); }
  }

  /** Tamanho dos botões por aparelho: celular pequeno encolhe um pouco, tablet cresce até 40%. */
  resize() { const w = innerWidth, h = innerHeight, m = Math.min(w, h), u = Math.max(0.84, Math.min(1.4, m / (m < 520 ? 385 : 560))); this.el.style.setProperty('--u', u.toFixed(3)); const alto = h > w; if (alto !== this.alto) { this.alto = alto; this.build(); } }
  _joyOff() { this.joy = null; this.base.style.display = 'none'; this.input.virtual.moveX = this.input.virtual.moveY = 0; }
  /**
   * Mostra os botões que fazem sentido agora: f = { use, swap, clutch, nitro, launch, manual }.
   * lit: ações acesas (launch armado, trava de linha, hora de trocar); gear: marcha; lc: texto do botão Launch.
   */
  update(f, lit = {}, gear = '', lc = 'Launch') {
    for (const [d, b] of this.B) {
      if (this.lit[d.a] !== !!lit[d.a]) { this.lit[d.a] = !!lit[d.a]; b.classList.toggle('lit', !!lit[d.a]); }
      if (d.w && this.flags[d.a] !== !!f[d.w]) { this.flags[d.a] = !!f[d.w]; b.classList.toggle('hidden', !f[d.w]); if (!f[d.w]) { b.classList.remove('on'); this.input.virtual.buttons.delete(d.a); for (const q of this.feet.values()) if (q.up === d.a) q.up = null; } if (d.a === 'shiftDown') this.num.classList.toggle('hidden', !f[d.w]); }
    }
    if (this.g !== gear) { this.g = gear; this.num.textContent = gear; } if (this.lc !== lc) { this.lc = lc; this.by.launch.querySelector('b').textContent = T(lc); }
  }
  _zones() {
    const R = 60, V = this.input.virtual, zl = this.zl, zr = this.zr; zl.addEventListener('pointerdown', (e) => { if (this.joy) return; this.joy = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { zl.setPointerCapture(e.pointerId); } catch { /* ok */ } Object.assign(this.base.style, { display: 'block', left: `${e.clientX}px`, top: `${e.clientY}px` }); this.knob.style.transform = ''; });
    zl.addEventListener('pointermove', (e) => { if (!this.joy || e.pointerId !== this.joy.id) return; let x = e.clientX - this.joy.x, y = e.clientY - this.joy.y; const d = Math.hypot(x, y); if (d > R) { x *= R / d; y *= R / d; } this.knob.style.transform = `translate(${x}px,${y}px)`; const nx = x / R, ny = -y / R, m = Math.hypot(nx, ny), k = m < 0.1 ? 0 : (m - 0.1) / 0.9 / (m || 1); V.moveX = nx * k; V.moveY = ny * k; });
    const ej = (e) => { if (!this.joy || e.pointerId !== this.joy.id) return; this._joyOff(); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zl.addEventListener(n, ej);
    zr.addEventListener('pointerdown', (e) => { if (this.look) return; this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { zr.setPointerCapture(e.pointerId); } catch { /* ok */ } }); zr.addEventListener('pointermove', (e) => { if (!this.look || e.pointerId !== this.look.id) return; V.lookDX += (e.clientX - this.look.x) * 1.6; V.lookDY += (e.clientY - this.look.y) * 1.6; this.look.x = e.clientX; this.look.y = e.clientY; }); const el = (e) => { if (this.look && e.pointerId === this.look.id) this.look = null; }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zr.addEventListener(n, el);
  }
}
