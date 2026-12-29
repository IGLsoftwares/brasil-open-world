/**
 * ui — base da interface: painéis com eventos delegados, navegação por teclado/controle,
 * mensagens dentro do painel e reconstrução sem perder a rolagem nem o foco.
 *
 * Marcação: data-act="nome:argumento" (clique), data-in="nome:argumento" (campos e sliders:
 * 'input' chama com final=false e 'change' com final=true).
 */
import { T, translate, locale } from '../core/I18n.js';
import { formatMoney } from '../core/MathUtils.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const hex = (n) => `#${(n ?? 0).toString(16).padStart(6, '0')}`;
export const money = (v) => formatMoney(v).replace(/[.,]00$/, '');
export const num = (v, d = 0) => Number(v).toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d });

/** Botões de escolha única. opts: [[valor, rótulo], …] */
export const seg = (act, opts, val, cls = '') => `<div class="seg ${cls}" role="group">${opts.map(([v, l, off]) => `<button data-act="${act}:${v}" class="${String(val) === String(v) ? 'on' : ''}" aria-pressed="${String(val) === String(v)}" ${off ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;
export const range = (key, val, min, max, step, out = '') => `<span class="rng"><input type="range" data-in="${key}" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${esc(key)}"><output>${out}</output></span>`;
export const swatches = (act, colors, val) => `<div class="swatches">${colors.map((c) => { const [h, n] = Array.isArray(c) ? c : [c, hex(c)]; return `<button class="swatch ${val === h ? 'on' : ''}" data-act="${act}:${h}" style="--c:${hex(h)}" title="${esc(n)}" aria-label="${esc(n)}" aria-pressed="${val === h}"></button>`; }).join('')}</div>`;
export const field = (label, ctl, sub = '') => `<div class="field"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span>${ctl.replace(/(<input type="range"[^>]*aria-label=")[^"]*/, `$1${label.replace(/<[^>]*>/g, '')}`)}</div>`;
export const bar = (v, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, v * 100)).toFixed(0)}%"></i></div>`;

export class UI {
  constructor(root, audio) { this.root = root; this.audio = audio; this.stack = []; }
  get top() { return this.stack[this.stack.length - 1] || null; }
  get isOpen() { return this.stack.length > 0; }

  /**
   * Abre um painel. o: { cls, html(panel), on:{ação}, input:{campo}, onClose, onBack, dim, keepOpen }
   * - cls 'dock' = painel lateral (PC) / inferior (celular); 'full' = tela cheia; padrão = central.
   */
  open(o) {
    const p = new Panel(this, o); this.stack.push(p); p.refresh(true); this.root.appendChild(p.el); this._vis(); requestAnimationFrame(() => { p.el.classList.add('in'); p.focusFirst(); }); return p;
  }
  /** Fecha o painel do topo como se o jogador apertasse ✕ ou Esc. */
  back() { const p = this.top; if (!p) return false; if (p.o.locked) return true; if (p.o.onBack && p.o.onBack(p) === true) return true; p.close(); return true; }
  closeAll() { for (const p of [...this.stack].reverse()) p.destroy(); }
  _vis() { this.stack.forEach((p, i) => p.el.classList.toggle('under', i < this.stack.length - 1)); }

  confirm({ title, text, yes = 'OK', no = 'Cancelar', onYes, onNo, danger }) {
    return this.open({ cls: 'dialog', html: () => `<header class="sign"><h2>${T(title)}</h2></header><div class="pad"><p>${T(text)}</p><div class="row2">${no ? `<button class="btn" data-act="no">${T(no)}</button>` : ''}<button class="btn ${danger ? 'danger' : 'primary'}" data-act="yes">${T(yes)}</button></div></div>`,
      on: { yes: (_, p) => { p.destroy(); onYes?.(); }, no: (_, p) => { p.destroy(); onNo?.(); } }, onClose: () => onNo?.() });
  }

  /** Navegação por controle ou setas. */
  nav(dir) {
    const p = this.top; if (!p) return; const list = p.focusables(); if (!list.length) return;
    const cur = document.activeElement, i = list.indexOf(cur);
    if (dir === 'ok') { if (i >= 0) cur.click(); else list[0].focus(); return; }
    if ((dir === 'esq' || dir === 'dir') && cur?.type === 'range') { const s = Number(cur.step) || 1; cur.value = Number(cur.value) + (dir === 'dir' ? s : -s); cur.dispatchEvent(new Event('input', { bubbles: true })); cur.dispatchEvent(new Event('change', { bubbles: true })); return; }
    if (i < 0) { list[0].focus(); return; }
    // vizinho mais próximo na direção pedida
    const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, hor = dir === 'esq' || dir === 'dir', s = dir === 'dir' || dir === 'down' ? 1 : -1; let best = null, bd = 1e9;
    for (const e of list) { if (e === cur) continue; const b = e.getBoundingClientRect(), dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay, m = hor ? dx * s : dy * s, o = Math.abs(hor ? dy : dx); if (m < 4) continue; const d = m + o * (hor ? 3 : 0.6); if (d < bd) { bd = d; best = e; } }
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }
}

export class Panel {
  constructor(ui, o) {
    this.ui = ui; this.o = o; this.state = o.state || {};
    const el = (this.el = document.createElement('div')); el.className = `screen ${o.cls || ''}`; el.setAttribute('role', 'dialog');
    this.box = document.createElement('div'); this.box.className = 'box'; el.appendChild(this.box);
    this.note = document.createElement('div'); this.note.className = 'panel-msg'; this.note.setAttribute('role', 'status'); el.appendChild(this.note);
    el.addEventListener('click', (e) => this._click(e));
    el.addEventListener('input', (e) => this._in(e, false)); el.addEventListener('change', (e) => this._in(e, true));
  }
  _click(e) {
    const b = e.target.closest('[data-act]'); if (!b || !this.el.contains(b) || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
    const s = b.dataset.act, i = s.indexOf(':'), name = i < 0 ? s : s.slice(0, i), arg = i < 0 ? '' : s.slice(i + 1);
    this.ui.audio?.ui('click');
    if (name === 'close') { this.ui.back(); return; }
    const f = this.o.on?.[name]; if (f) f(arg, this, b, e); else console.error(`[UI] botão sem ação: ${s}`);
  }
  _in(e, final) {
    const t = e.target; if (!t.dataset.in) return; const s = t.dataset.in, i = s.indexOf(':'), name = i < 0 ? s : s.slice(0, i), arg = i < 0 ? '' : s.slice(i + 1), v = t.type === 'range' || t.type === 'number' ? Number(t.value) : t.type === 'checkbox' ? t.checked : t.value;
    const f = this.o.input?.[name]; if (!f) { console.error(`[UI] campo sem ação: ${s}`); return; }
    const out = f(v, arg, final, this, t); if (typeof out === 'string') { const o = t.parentElement.querySelector('output'); if (o) o.textContent = out; }
  }
  /** Reconstrói o conteúdo preservando rolagem e foco. */
  refresh(first) {
    const scroll = {}; for (const e of this.box.querySelectorAll('[data-scroll]')) scroll[e.dataset.scroll] = [e.scrollTop, e.scrollLeft]; const top = this.box.scrollTop, a = document.activeElement, key = !first && this.el.contains(a) ? a.dataset.act || a.dataset.in : null, sel = a?.selectionStart;
    this.box.innerHTML = this.o.html(this); translate(this.box); this.box.scrollTop = top;
    for (const e of this.box.querySelectorAll('[data-scroll]')) if (scroll[e.dataset.scroll]) [e.scrollTop, e.scrollLeft] = scroll[e.dataset.scroll];
    if (key) { const f = [...this.box.querySelectorAll('[data-act],[data-in]')].find((x) => (x.dataset.act || x.dataset.in) === key); if (f) { f.focus({ preventScroll: true }); if (f.type === 'text' && sel != null) f.setSelectionRange(sel, sel); } }
    this.o.after?.(this);
  }
  focusables() { return [...this.box.querySelectorAll('button:not([disabled]),input,select,a[href]')].filter((e) => e.offsetParent !== null); }
  focusFirst() { const f = this.box.querySelector('[data-first]'); f?.focus({ preventScroll: true }); }
  /** Mensagem curta dentro do painel (sucesso ou motivo da falha). */
  msg(text, kind = 'ok') { const n = this.note; n.textContent = T(text); n.className = `panel-msg show ${kind}`; clearTimeout(this._mt); this._mt = setTimeout(() => (n.className = 'panel-msg'), kind === 'err' ? 4200 : 2600); this.ui.audio?.ui(kind === 'err' ? 'error' : kind === 'cash' ? 'cash' : 'ok'); }
  /** Mostra o resultado de uma operação da economia. */
  result(r, okText) { if (r.ok) this.msg(typeof okText === 'function' ? okText(r) : okText, r.price || r.cost || r.total || r.value ? 'cash' : 'ok'); else this.msg(r.reason, 'err'); return r.ok; }
  close() { this.destroy(); this.o.onClose?.(); }
  destroy() { const i = this.ui.stack.indexOf(this); if (i < 0) return; this.ui.stack.splice(i, 1); clearTimeout(this._mt); this.o.onDestroy?.(); this.el.remove(); this.ui._vis(); }
}
