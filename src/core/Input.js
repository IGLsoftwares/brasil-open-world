/**
 * Input — unifica teclado (remapeável), mouse, toque, controle (gamepad) e volante em um conjunto
 * de "ações". Também lê eixos analógicos: direção, acelerador, freio e embreagem.
 */
import { clamp } from './MathUtils.js';

/** Ações: rótulo, teclas padrão, botão do controle (mapeamento padrão) e contexto. */
export const ACTIONS = {
  forward: { label: 'Acelerar / andar para a frente', keys: ['KeyW', 'ArrowUp'] },
  back: { label: 'Frear / ré / andar para trás', keys: ['KeyS', 'ArrowDown'] },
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
  radio: { label: 'Rádio: próxima estação', keys: ['KeyT'], pad: 14, ctx: 'drive' },
  lookBack: { label: 'Olhar para trás', keys: ['KeyV'], pad: 11, ctx: 'drive' },
  reset: { label: 'Recolocar o carro na pista', keys: ['Backspace'], ctx: 'drive' },
  telemetry: { label: 'Mostrar/ocultar telemetria', keys: ['KeyY'], ctx: 'drive' },
  run: { label: 'Correr', keys: ['ShiftLeft', 'ShiftRight'], pad: 1, ctx: 'foot' },
  jump: { label: 'Pular', keys: ['Space'], pad: 0, ctx: 'foot' },
  interact: { label: 'Interagir', keys: ['KeyE'], pad: 2 },
  vehicle: { label: 'Entrar / sair do veículo', keys: ['KeyF'], pad: 3 },
  camera: { label: 'Trocar câmera', keys: ['KeyC'], pad: 12 },
  phone: { label: 'Celular (peças, corridas, banco)', keys: ['KeyJ', 'Tab'] },
  map: { label: 'Mapa', keys: ['KeyM'], pad: 8 },
  pause: { label: 'Pausar', keys: ['Escape', 'KeyP'], pad: 9 },
};
const NAMES = { Space: 'Espaço', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Shift', ShiftRight: 'Shift dir.', ControlLeft: 'Ctrl', ControlRight: 'Ctrl dir.', AltLeft: 'Alt', Escape: 'Esc', Backspace: '⌫', Enter: 'Enter', Comma: ',', Period: '.', Slash: ';', Semicolon: 'Ç', Tab: 'Tab' };
export const keyName = (c) => NAMES[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
const TYPING = (t) => t && ((t.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes(t.type)) || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA');
const PREVENT = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Backspace'];

export class Input {
  constructor(canvas, settings) {
    this.canvas = canvas; this.settings = settings;
    this.keys = new Set(); this.pressedCodes = new Set();
    this.mouseDX = this.mouseDY = this.wheel = 0;
    this.pointerLocked = false; this.enabled = true; this.menuMode = true; this.capture = null;
    // controles virtuais (preenchidos pelo TouchControls)
    this.virtual = { moveX: 0, moveY: 0, lookDX: 0, lookDY: 0, buttons: new Set(), pressed: new Set() };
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
  releaseAll() { this.keys.clear(); this.virtual.buttons.clear(); this.virtual.moveX = this.virtual.moveY = 0; this.onRelease?.(); }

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
      P.lx = dz(ax[0] || 0); P.ly = -dz(ax[1] || 0); P.rx = dz(ax[2] || 0); P.ry = dz(ax[3] || 0); P.brake = bt[6]?.value || 0; P.throttle = bt[7]?.value || 0; P.clutch = 0;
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

  /** Eixo de movimento a pé. x: direita+, y: frente+ */
  moveAxis() {
    let x = this.virtual.moveX + (this.pad.std ? this.pad.lx : 0), y = this.virtual.moveY + (this.pad.std ? this.pad.ly : 0);
    if (this.isDown('forward')) y += 1; if (this.isDown('back')) y -= 1; if (this.isDown('right')) x += 1; if (this.isDown('left')) x -= 1;
    const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; }
    return { x, y, magnitude: Math.min(1, len) };
  }
  /** Comandos de direção. steer: esquerda+ */
  driveAxis(out = {}) {
    const S = this.settings?.data.steer || { linearity: 1.4, sensitivity: 1 }, P = this.pad, V = this.virtual, k = (this.isDown('left') ? 1 : 0) - (this.isDown('right') ? 1 : 0);
    let a = -P.lx; if (P.on && P.std) a = Math.sign(a) * Math.abs(a) ** S.linearity;
    const vx = -V.moveX, t = Math.sign(vx) * Math.abs(vx) ** 1.25;
    out.analog = !k && (Math.abs(a) > 0.01 || Math.abs(t) > 0.01 || (P.on && !P.std)); out.steer = clamp(k || clamp((a + t) * S.sensitivity, -1, 1), -1, 1);
    out.throttle = Math.max(this.isDown('forward') ? 1 : 0, P.throttle); out.brake = Math.max(this.isDown('back') ? 1 : 0, P.brake); out.clutch = Math.max(this.isDown('clutch') ? 1 : 0, P.clutch);
    return out;
  }
  /** Movimento de câmera acumulado no quadro, em pixels. */
  lookDelta() { const p = this.pad.std ? this.pad : { rx: 0, ry: 0 }; return { dx: this.mouseDX + this.virtual.lookDX + p.rx * 16, dy: this.mouseDY + this.virtual.lookDY + p.ry * 11 }; }

  endFrame() { this.pressedCodes.clear(); this.virtual.pressed.clear(); this.mouseDX = this.mouseDY = 0; this.virtual.lookDX = this.virtual.lookDY = 0; this.wheel = 0; }
}
