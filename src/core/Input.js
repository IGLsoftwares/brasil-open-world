/**
 * Input — unifica teclado (remapeável), mouse, toque, controle (gamepad) e volante em um conjunto
 * de "ações". Também lê eixos analógicos: direção, acelerador, freio e embreagem.
 */
import { clamp } from './MathUtils.js';

/** Ações: rótulo, teclas padrão, botão do controle (mapeamento padrão) e contexto. */
export const ACTIONS = {
  forward: { label: 'Acelerar', keys: ['KeyW', 'ArrowUp'] },
  back: { label: 'Frear / ré', keys: ['KeyS', 'ArrowDown'] },
  left: { label: 'Esquerda', keys: ['KeyA', 'ArrowLeft'] },
  right: { label: 'Direita', keys: ['KeyD', 'ArrowRight'] },
  handbrake: { label: 'Freio de mão', keys: ['Space'], pad: 0, ctx: 'drive' },
  nitro: { label: 'Nitro', keys: ['ShiftLeft', 'ShiftRight'], pad: 1, ctx: 'drive' },
  launch: { label: 'Launch control (largada)', keys: ['KeyG'], pad: 13, ctx: 'drive' },
  shiftUp: { label: 'Subir marcha', keys: ['KeyR'], pad: 5, ctx: 'drive' },
  shiftDown: { label: 'Reduzir marcha', keys: ['KeyQ'], pad: 4, ctx: 'drive' },
  clutch: { label: 'Embreagem', keys: ['KeyX'], ctx: 'drive' },
  driveMode: { label: 'Trocar modo (Arcade/Racing/Drift/Arrancada)', keys: ['KeyB'], ctx: 'drive' },
  signalLeft: { label: 'Seta para a esquerda', keys: ['Comma'], ctx: 'drive' },
  signalRight: { label: 'Seta para a direita', keys: ['Period'], ctx: 'drive' },
  hazard: { label: 'Pisca-alerta', keys: ['Slash', 'KeyN'], ctx: 'drive' },
  horn: { label: 'Buzina', keys: ['KeyH'], pad: 10, ctx: 'drive' },
  lights: { label: 'Faróis', keys: ['KeyL'], pad: 15, ctx: 'drive' },
  highBeam: { label: 'Farol alto', keys: ['KeyO'], ctx: 'drive' },
  radio: { label: 'Rádio: próxima estação', keys: ['KeyT'], pad: 14, ctx: 'drive' },
  lookBack: { label: 'Olhar para trás', keys: ['KeyV'], pad: 11, ctx: 'drive' },
  reset: { label: 'Recolocar o carro na pista', keys: ['Backspace'], ctx: 'drive' },
  telemetry: { label: 'Mostrar/ocultar telemetria', keys: ['KeyY'], ctx: 'drive' },
  drivetrain: { label: 'Tração e câmbio', keys: ['KeyK'], ctx: 'drive' },
  interact: { label: 'Interagir', keys: ['KeyE'], pad: 2 },
  vehicle: { label: 'Trocar de carro', keys: ['KeyF'], pad: 3 },
  camera: { label: 'Trocar câmera', keys: ['KeyC'], pad: 12 },
  phone: { label: 'Celular (peças, corridas, banco)', keys: ['KeyJ', 'Tab'] },
  map: { label: 'Mapa', keys: ['KeyM'], pad: 8 },
  pause: { label: 'Pausar', keys: ['Escape', 'KeyP'], pad: 9 },
  monitor: { label: 'Painel de desempenho (FPS)', keys: ['F3'] },
};
const NAMES = { Space: 'Espaço', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Shift dir.', ControlLeft: 'Ctrl', ControlRight: 'Ctrl dir.', AltLeft: 'Alt', Escape: 'Esc', Backspace: '⌫', Enter: 'Enter', Comma: ',', Period: '.', Slash: ';', Semicolon: 'Ç', Tab: 'Tab' };
export const keyName = (c) => NAMES[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
const TYPING = (t) => t && ((t.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes(t.type)) || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA');
const PREVENT = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Backspace', 'F3'];

export class Input {
  constructor(canvas, settings) {
    this.canvas = canvas; this.settings = settings;
    this.keys = new Set(); this.pressedCodes = new Set();
    this.mouseDX = this.mouseDY = this.wheel = 0;
    this.pointerLocked = false; this.enabled = true; this.menuMode = true; this.capture = null;
    // controles virtuais (preenchidos pelo TouchControls)
    this.virtual = { moveX: 0, moveY: 0, lookDX: 0, lookDY: 0, buttons: new Set(), pressed: new Set(), throttle: 0, brake: 0 };
    this.foot = { t: 0, b: 0 }; // curso dos pedais do teclado (0 a 1)
    this.usingTouch = false;
    // controle/volante
    this.pad = { on: false, id: '', std: true, lx: 0, ly: 0, rx: 0, ry: 0, throttle: 0, brake: 0, clutch: 0, down: new Set(), pressed: new Set(), raw: null };
    this.lastDevice = 'teclado';
    this.applyKeys(); this._bind();
  }

  applyKeys() { this.map = {}; const own = this.settings?.data.keys || {}; for (const k in ACTIONS) this.map[k] = own[k]?.length ? own[k] : ACTIONS[k].keys; }
  /** Nome da tecla (ou botão do controle) de uma ação, para os avisos na tela. */
  hint(action) {
    if (this.lastDevice === 'controle') { const n = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 8: 'Select', 9: 'Start', 10: 'L3', 11: 'R3', 12: '▲', 13: '▼', 14: '◀', 15: '▶' }[ACTIONS[action]?.pad]; if (n) return n; }
    return keyName(this.map[action]?.[0] || '?');
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (this.capture) { e.preventDefault(); e.stopPropagation(); const cb = this.capture; this.capture = null; cb(e.code === 'Escape' ? null : e.code); return; }
      if (TYPING(e.target) && e.code !== 'Escape') return;
      this.lastDevice = 'teclado';
      if (!e.repeat) this.pressedCodes.add(e.code);
      this.keys.add(e.code);
      // no jogo, as teclas de comando não rolam a página nem mudam o foco; nos menus, funcionam normalmente
      if (!this.menuMode && PREVENT.includes(e.code)) e.preventDefault();
    }, true);
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.releaseAll()); // sem isso, a tecla ou o dedo que estava embaixo ficava preso
    document.addEventListener('mousemove', (e) => { if (!this.pointerLocked) return; this.mouseDX += e.movementX || 0; this.mouseDY += e.movementY || 0; });
    this.canvas.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerlockchange', () => { this.pointerLocked = document.pointerLockElement === this.canvas; this.onPointerLockChange?.(this.pointerLocked); });
    window.addEventListener('gamepadconnected', (e) => this.onPad?.(true, e.gamepad.id));
    window.addEventListener('gamepaddisconnected', (e) => { this.pad.on = false; this.onPad?.(false, e.gamepad.id); });
  }

  /** Solta tudo o que estava pressionado (perda de foco, troca de tela). */
  releaseAll() { this.keys.clear(); this.virtual.buttons.clear(); this.virtual.moveX = this.virtual.moveY = this.virtual.throttle = this.virtual.brake = 0; this.foot.t = this.foot.b = 0; this.onRelease?.(); }

  requestPointerLock() {
    if (this.usingTouch || this.pointerLocked) return;
    try { const p = this.canvas.requestPointerLock?.(); if (p && p.catch) p.catch(() => {}); } catch { /* navegadores sem suporte */ }
  }
  exitPointerLock() { if (document.pointerLockElement) document.exitPointerLock(); }

  /** Lê o controle/volante. Chamar no início de cada quadro. */
  poll() {
    const P = this.pad; P.pressed.clear();
    let gp = null; try { for (const g of navigator.getGamepads?.() || []) if (g && g.connected) { gp = g; if (this.settings?.data.wheel?.id === g.id) break; } } catch { /* bloqueado em iframes sem permissão */ }
    P.raw = gp; if (!gp) { if (P.on) { P.on = false; P.down.clear(); P.lx = P.ly = P.rx = P.ry = P.throttle = P.brake = P.clutch = 0; } return; }
    P.on = true; P.id = gp.id; const S = this.settings?.data.steer || { deadzone: 0.08, linearity: 1.4 }, W = this.settings?.data.wheel?.id === gp.id ? this.settings.data.wheel : null;
    const dz = (v) => { const a = Math.abs(v); return a < S.deadzone ? 0 : Math.sign(v) * ((a - S.deadzone) / (1 - S.deadzone)); }, now = new Set(), ax = gp.axes, bt = gp.buttons;
    P.std = !W;
    if (W) {
      const seen = (P.seen ||= new Set()); // pedal ainda não tocado informa 0 no navegador: vale como solto
      const ped = (c) => { if (!c) return 0; if (c.axis !== undefined && !seen.has(c.axis)) { if (!ax[c.axis]) return 0; seen.add(c.axis); } const v = c.button !== undefined ? bt[c.button]?.value || 0 : ax[c.axis] ?? c.rest; return clamp((v - c.rest) / ((c.full - c.rest) || 1), 0, 1); };
      P.lx = clamp(((ax[W.steer?.axis ?? 0] || 0) - (W.steer?.center || 0)) / (W.steer?.range || 1), -1, 1); P.throttle = ped(W.throttle); P.brake = ped(W.brake); P.clutch = ped(W.clutch); P.ly = P.rx = P.ry = 0;
      for (const a in W.buttons || {}) if (bt[W.buttons[a]]?.pressed) now.add(a);
    } else {
      P.lx = dz(ax[0] || 0); P.ly = -dz(ax[1] || 0); { const x = ax[2] || 0, y = ax[3] || 0, m = Math.hypot(x, y), q = dz(Math.min(1, m)) / (m || 1); P.rx = x * q; P.ry = y * q; } /* câmera: zona morta redonda, sem prender nos eixos */ P.brake = bt[6]?.value || 0; P.throttle = bt[7]?.value || 0; P.clutch = 0;
      for (const a in ACTIONS) { const b = ACTIONS[a].pad; if (b !== undefined && bt[b]?.pressed) now.add(a); }
      for (const [n, b] of [['ok', 0], ['voltar', 1], ['up', 12], ['down', 13], ['esq', 14], ['dir', 15]]) if (bt[b]?.pressed) now.add('nav:' + n);
      if (P.ly > 0.6) now.add('nav:up'); if (P.ly < -0.6) now.add('nav:down');
    }
    for (const a of now) if (!P.down.has(a)) P.pressed.add(a);
    P.down.clear(); for (const a of now) P.down.add(a);
    if (now.size || Math.abs(P.lx) > 0.3 || P.throttle > 0.3) this.lastDevice = W ? 'volante' : 'controle';
  }
  vibrate(strong, weak, ms) {
    if (this.settings && !this.settings.data.vibration) return;
    try { this.pad.raw?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) }); } catch { /* sem suporte */ }
    if (this.usingTouch && strong > 0.35) navigator.vibrate?.(Math.min(120, ms));
  }

  isDown(action) {
    if (!this.enabled) return false;
    if (this.virtual.buttons.has(action) || this.pad.down.has(action)) return true;
    for (const c of this.map[action] || []) if (this.keys.has(c)) return true;
    return false;
  }
  /** Ação pressionada neste quadro (borda de subida). */
  wasPressed(action) {
    if (!this.enabled && action !== 'pause') return false;
    if (this.virtual.pressed.has(action) || this.pad.pressed.has(action)) return true;
    for (const c of this.map[action] || []) if (this.pressedCodes.has(c)) return true;
    return false;
  }

  /** Resposta curta do aparelho a um toque num botão da tela. */
  tap() { if (this.usingTouch && this.settings?.data.vibration) navigator.vibrate?.(9); }

  /**
   * Curso do pedal no teclado: a tecla entra em 45% e chega ao fundo em cerca de 0,14 s; solta em 0,1 s. Um toque rápido vira
   * meio pedal, que segura o carro sem travar nem patinar. now: vai direto ao fundo (parado, largada, arrancada).
   */
  _foot(k, on, dt, now) {
    const f = this.foot; if (now || !dt || this.settings?.data.pedals === 'imediato') return (f[k] = on ? 1 : 0);
    return (f[k] = on ? Math.min(1, Math.max(0.45, f[k]) + dt * 4) : Math.max(0, f[k] - dt * 10));
  }

  /** Comandos de direção. steer: esquerda+. dt e now: ver _foot. */
  driveAxis(out = {}, dt = 0, now = true) {
    const S = this.settings?.data.steer || { linearity: 1.4, sensitivity: 1 }, P = this.pad, V = this.virtual, k = (this.isDown('left') ? 1 : 0) - (this.isDown('right') ? 1 : 0);
    let a = -P.lx; if (P.on && P.std) a = Math.sign(a) * Math.abs(a) ** S.linearity;
    const vx = -V.moveX, t = Math.sign(vx) * Math.abs(vx) ** 1.25;
    out.analog = !k && (Math.abs(a) > 0.01 || Math.abs(t) > 0.01 || (P.on && !P.std)); out.steer = clamp(k || clamp((a + t) * S.sensitivity, -1, 1), -1, 1);
    out.throttle = Math.max(this._foot('t', this.isDown('forward'), dt, now), P.throttle, V.throttle); out.brake = Math.max(this._foot('b', this.isDown('back'), dt, now), P.brake, V.brake); out.clutch = Math.max(this.isDown('clutch') ? 1 : 0, P.clutch);
    return out;
  }
  /** Movimento de câmera acumulado no quadro, em pixels. */
  lookDelta() { const p = this.pad.std ? this.pad : { rx: 0, ry: 0 }; return { dx: this.mouseDX + this.virtual.lookDX + p.rx * 16, dy: this.mouseDY + this.virtual.lookDY + p.ry * 11 }; }

  endFrame() { this.pressedCodes.clear(); this.virtual.pressed.clear(); this.mouseDX = this.mouseDY = 0; this.virtual.lookDX = this.virtual.lookDY = 0; this.wheel = 0; }
}
