/**
 * HUD — informações sobre a tela durante o jogo: relógio, dinheiro, local, minimapa, painel do
 * veículo, avisos, corrida (posição, voltas, tempos), drift, telemetria, legendas e notificações.
 */
import { DISTRICTS } from '../world/CityLayout.js';
import { WEATHER } from '../world/Environment.js';
import { Minimap } from './Minimap.js';
import { money, num } from './ui.js';
import { T, locale, dec } from '../core/I18n.js';
import { drawSpeedometer, DASH } from './Speedometer.js';
import { MODES } from '../sim/CarPhysics.js';
import { fmtTime } from '../race/RaceManager.js';
import { svg } from './icons.js';

const pts = (v) => Math.round(v).toLocaleString(locale());
export class HUD {
  constructor(root, map, game) {
    this.g = game; const el = (this.el = document.createElement('div')); el.className = 'hud off'; const btn = (k, ic, l) => `<button class="interactive" data-k="${k}" aria-label="${l}" style="pointer-events:auto">${svg(ic)}</button>`;
    el.innerHTML = `<div class="tr"><div class="clock"></div><div class="bank"></div><div class="cash"></div></div><div class="mini"></div><div class="lim hidden"></div><div class="loc"><b></b><small></small></div><div class="dash off"><canvas></canvas></div><div class="tele hidden"><canvas width="460" height="208"></canvas><div class="tx"></div></div><div class="race hidden"><div class="pos"></div><div class="tm"></div></div><div class="drift hidden"><b></b><span></span></div><div class="count hidden"></div><div class="tree hidden"><div class="row"><i class="s"></i><i class="s"></i></div><i></i><i></i><i></i><i class="g"></i><i class="r"></i><small></small></div><div class="prompt hidden"></div><div class="timer hidden"></div><div class="caption hidden"></div><div class="topbtns">${btn('pause', 'pausa', 'Pausar')}${btn('map', 'mapa', 'Mapa')}${btn('phone', 'celular', 'Celular')}${btn('camera', 'camera', 'Trocar câmera')}</div>`;
    root.appendChild(el); this.toasts = document.createElement('div'); this.toasts.className = 'toasts'; this.toasts.setAttribute('role', 'status'); root.appendChild(this.toasts); const q = (s) => el.querySelector(s); this.$ = { tr: q('.tr'), clock: q('.clock'), bank: q('.bank'), cash: q('.cash'), mini: q('.mini'), lim: q('.lim'), loc: q('.loc'), dist: q('.loc b'), street: q('.loc small'), dash: q('.dash'), tele: q('.tele'), race: q('.race'), pos: q('.race .pos'), tm: q('.race .tm'), drift: q('.drift'), count: q('.count'), tree: q('.tree'), prompt: q('.prompt'), timer: q('.timer'), cap: q('.caption') };
    this.minimap = new Minimap(this.$.mini, map); this.dc = q('.dash canvas'); this.dg = this.dc.getContext('2d'); this.tg = q('.tele canvas').getContext('2d'); this.L = {}; this.locT = 0; this.tick = 0; el.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) game.input.virtual.pressed.add(b.dataset.k); }); this.resize();
  }
  /** Tamanho do mostrador por aparelho. As demais peças do HUD se encaixam em volta dele (--dw e --dh no CSS). */
  resize() {
    const w = innerWidth, h = innerHeight, phone = Math.min(w, h) < 520, L = DASH[(this.size = phone ? 'p' : 'g')]; let k = phone ? (h < 350 ? 0.8 : w < 380 ? 0.92 : 1) : Math.max(0.78, Math.min(1.12, Math.min(w / 1440, h / 810)));
    if (!phone) k *= Math.max(0.95, Math.min(1.15, this.g.settings?.data.textSize || 1)); const cw = Math.round(L.w * k), ch = Math.round(L.h * k), d = Math.min(2.5, devicePixelRatio || 1); this.ds = (cw / L.w) * d; this.dc.width = Math.round(L.w * this.ds); this.dc.height = Math.round(L.h * this.ds); const s = this.el.style; s.setProperty('--dw', `${cw}px`); s.setProperty('--dh', `${ch}px`);
  }
  show(v) { this.el.classList.toggle('off', !v); if (!v) this.setPrompt(null); }
  _t(k, el, v, html) { if (this.L[k] === v) return; this.L[k] = v; if (html) el.innerHTML = v; else el.textContent = v; }
  _vis(k, el, on) { const n = `v_${k}`; if (this.L[n] === on) return; this.L[n] = on; el.classList.toggle('hidden', !on); }
  setMoney(w, flash) { this._t('bank', this.$.bank, w.free ? T('Modo Livre') : money(w.bank)); this._t('cash', this.$.cash, w.free ? '' : `${T('Na carteira')} ${money(w.cash)}`); if (flash) { this.$.bank.classList.remove('flash'); void this.$.bank.offsetWidth; this.$.bank.classList.add('flash'); } }
  setPrompt(html) { this._vis('prompt', this.$.prompt, !!html); if (html) this._t('prompt', this.$.prompt, html, true); }
  setTimer(t) { this._vis('timer', this.$.timer, !!t); if (t) this._t('timer', this.$.timer, t); }
  toast(text, kind = '', ms = 2600) { const t = document.createElement('div'); t.className = `toast ${kind}`; t.textContent = T(text); this.toasts.appendChild(t); while (this.toasts.children.length > 3) this.toasts.firstChild.remove(); setTimeout(() => t.classList.add('out'), ms); setTimeout(() => t.remove(), ms + 420); }
  caption(text) { if (!this.g.settings.data.subtitles) return; this._vis('cap', this.$.cap, true); this._t('cap', this.$.cap, T(text)); clearTimeout(this.ct); this.ct = setTimeout(() => this._vis('cap', this.$.cap, false), 2600); }

  update(dt, s) {
    const S = this.g.settings.data, v = s.vehicle, u = S.units; this._t('clock', this.$.clock, `${s.env.clockText} <small>${T('Dia')} ${s.env.day}, ${T(WEATHER[s.env.weatherKey]?.label || '').toLowerCase()}</small>`, true);
    const loc = `${s.place || T(DISTRICTS[s.district]?.name || '')}|${s.street || ''}|${s.gps || ''}`; if (loc !== this.L.loc) { const [a, b, c] = loc.split('|'), jump = !this.L.loc || this.L.loc.split('|').slice(0, 2).join() !== `${a},${b}`; this.L.loc = loc; this._t('d', this.$.dist, a); this._t('s', this.$.street, [c, b].filter(Boolean).join(', ')); if (jump) this.locT = 6; } this.locT -= dt; const op = !s.race && (s.gps || this.locT > 0) ? 1 : 0; if (this.L.op !== op) { this.L.op = op; this.$.loc.style.opacity = op; }
    this._vis('mini', this.$.mini, S.hud.minimap); if (S.hud.minimap && ((this.odd = !this.odd) || dt > 0.028 || S.quality !== 'baixa')) this.minimap.draw({ x: s.x, z: s.z, camYaw: s.camYaw, heading: s.heading, pois: s.pois, vehicles: s.vehicles, radars: s.radars, self: v, speed: v?.speed || 0 });
    const R = s.radar; this._vis('lim', this.$.lim, !!R); if (R) { const mph = u === 'mph', over = v.speed * 3.6 > R.limit + 3; this._t('lim', this.$.lim, String(mph ? Math.round(R.limit * 0.62137) : R.limit)); if (this.L.over !== over) { this.L.over = over; this.$.lim.classList.toggle('over', over); } }
    const dash = !!v && S.hud.dash && !(s.interior && v.model.clusterMesh && v.spec.style !== 'moto' && innerWidth >= 900); if (this.L.dash !== dash) { this.L.dash = dash; this.$.dash.classList.toggle('off', !dash); } this.tick += dt; if (dash && this.tick > 0.03) { this.tick = 0; const g = this.dg; g.setTransform(this.ds, 0, 0, this.ds, 0, 0); drawSpeedometer(g, v, { units: u, blink: s.blink, modeName: T(MODES[S.driveMode].label).toUpperCase(), size: this.size, k: this.ds }); }
    this._vis('tele', this.$.tele, !!v?.phys && S.hud.telemetry); if (v?.phys && S.hud.telemetry) this._tele(v); this._race(s.race, s.freeDrift, v);
  }
  _race(r, fd, v) {
    this._vis('race', this.$.race, !!r); this._vis('money', this.$.tr, !r); this._tree(r); this._vis('count', this.$.count, !!r && !r.ev.tree && (r.state === 'grid' ? r.count <= 3 : r.state === 'run' && r.time < 0.9)); const D = this.$.drift; let dr = null;
    if (r) {
      const k = r.ev.kind; if (r.state === 'grid') this._t('count', this.$.count, String(Math.ceil(r.count))); else this._t('count', this.$.count, T('VAI!'));
      this._t('pos', this.$.pos, k === 'drift' ? pts(r.score + r.combo) : k === 'tempo' ? fmtTime(r.time) : `${r.pos}<small>/${r.total}</small>`, true); const L = []; if (k === 'endurance') this._endurance(r, L); if (r.laps > 1 && k === 'circuito') L.push(`${T('Volta')} ${r.lap}/${r.laps}`); if (k !== 'tempo' && k !== 'drift' && k !== 'endurance') L.push(fmtTime(r.ev.tree && r.rt != null ? Math.max(0, r.time - r.rt) : r.time)); if (r.ev.tree) { if (r.rt != null) L.push(`<small>${T('Reação')} ${dec(r.rt, 3)} s</small>`); for (const m in r.marks) L.push(`<small>${Math.floor(m)} m: ${dec(r.marks[m].t, 3)} s</small>`); } if (r.limit) L.push(`${T('Restam')} ${fmtTime(Math.max(0, r.limit - r.time))}`); if (k === 'circuito') L.push(`<small>${T('Nesta volta')} ${fmtTime(r.lapTime)}${r.best ? ` — ${T('melhor')} ${fmtTime(r.best)}` : ''}</small>`); if (r.near) L.push(`<span class="gap">${[['ahead', '▲'], ['behind', '▼']].map(([a, s]) => r.near[a] ? `<i class="${a}">${s} ${r.near[a].name} <b>${dec(Math.min(99, r.near[a].t), 1)}</b></i>` : '').join('')}</span>`); if (r.draft > 0.12 && k !== 'endurance') L.push(`<span class="bars"><div class="vac">${T('Vácuo')}<u><b style="width:${Math.round(r.draft * 20) * 5}%"></b></u></div></span>`); if (r.ev.goals) L.push(`<small>${T('Ouro')} ${k === 'drift' ? pts(r.ev.goals[0]) : fmtTime(r.ev.goals[0])}</small>`); if (k !== 'circuito' && k !== 'drift' && k !== 'endurance' && !r.ev.tree) L.push(`<small>${Math.round(r.pct * 100)}%</small>`); this._t('tm', this.$.tm, L.map((x) => `<div>${x}</div>`).join('').replace(' — ', ', '), true); if (k === 'endurance' && r.serv != null) dr = [`${Math.round(r.serv * 100)}%`, T('Trocando pneus e abastecendo')]; else if (k === 'endurance' && r.pit) dr = [T('Boxes'), `${T('Pare ao lado da vaga amarela')}. ${T('Limite')} 80 km/h`];
      if (dr) { /* o aviso dos boxes tem prioridade */ } else if (r.wrong && !r.pit) dr = [T('Contramão'), T('Dê meia-volta')]; else if (r.shift) dr = [T(r.shift.k), '']; else if (k === 'drift' && r.combo > 20) dr = [pts(r.combo), `×${r.mult}`]; else if (r.offT > 3 && k !== 'drift') dr = [T('Fora do traçado'), `${this.g.input.hint('reset')}: ${T('voltar à pista')}`];
    }
    if (!dr && fd) dr = fd; this._vis('drift', D, !!dr); if (dr) { this._t('d1', D.children[0], dr[0]); this._t('d2', D.children[1], dr[1]); }
  }
  /** Árvore de Natal na tela: repete o semáforo da pista, que fica pequeno no celular. */
  _tree(r) {
    const on = r?.tree, el = this.$.tree, show = !!on && (r.state === 'grid' || r.time < 1.6); this._vis('tree', el, show); if (!show) return; const key = on.map((x) => (x ? 1 : 0)).join(''); if (key !== this.L.tkey) { this.L.tkey = key; el.querySelectorAll('i').forEach((q, i) => q.classList.toggle('on', !!on[i])); }
    const I = this.g.input, touch = this.g.touch.enabled, drag = this.g.settings.data.driveMode === 'arrancada', el2 = this.g.player.vehicle?.spec.electric; let t = ''; if (r.phase === 'alinhar') t = el2 ? T('Segure o acelerador para alinhar') : `${drag && r.hot < 0.5 ? `${touch ? T('Freio de mão') : I.hint('handbrake')} + ${touch ? T('Acelera') : I.hint('forward')}: ${T('aquece os pneus')}. ` : ''}${touch ? 'Launch' : I.hint('launch')}: ${T('arma a largada')}`; else if (r.foul) t = T('Queimou a largada'); else if (r.phase === 'arvore') t = T(this.g.lcOn ? 'Pise no acelerador (ou solte o Launch) no verde' : 'Acelere no verde'); this._t('treet', el.querySelector('small'), t); el.lastChild.style.display = t ? '' : 'none';
  }
  /** Endurance: volta, tempo restante, tanque e pneus. */
  _endurance(r, L) {
    const bar = (n, v) => `<div class="${v < 0.18 ? 'bad' : v < 0.38 ? 'low' : ''}">${n}<u><b style="width:${Math.round(v * 50) * 2}%"></b></u></div>`; L.push(`${T('Volta')} ${r.lap}`); L.push(r.last ? T('Última volta') : `${T('Restam')} ${Math.floor(r.left / 60)}:${String(Math.floor(r.left % 60)).padStart(2, '0')}`); L.push(`<span class="bars">${bar(T(this.g.player.vehicle?.spec.electric ? 'Bateria' : 'Combustível'), r.tank)}${bar(T('Pneus'), 1 - r.wear)}</span>`);
  }
  /** Telemetria: carga e aderência por pneu, círculo de forças e temperaturas. */
  _tele(v) {
    const g = this.tg, P = v.phys; g.clearRect(0, 0, 460, 208); const max = v.spec.mass * 9.81 * 0.55; P.wheels.forEach((w, i) => { const x = 60 + (i % 2) * 84, y = 16 + (i > 1 ? 104 : 0), h = 82, l = Math.min(1, w.load / max), s = Math.min(1, w.sat / 1.6); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, y, 34, h); g.fillStyle = s > 0.85 ? '#ff5a45' : s > 0.6 ? '#ffc51f' : '#3fdc7c'; g.fillRect(x, y + h * (1 - l), 34, h * l); });
    const cx = 340, cy = 104, R = 84; g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; for (const k of [0.5, 1]) { g.beginPath(); g.arc(cx, cy, R * k, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke(); const k = R / (9.81 * 1.4); g.fillStyle = '#ffc51f'; g.beginPath(); g.arc(cx + Math.max(-R, Math.min(R, P.ayF * k)), cy + Math.max(-R, Math.min(R, P.axF * k)), 10, 0, 7); g.fill();
    if ((this.tt = (this.tt || 0) + 1) % 6) return; const G = Math.hypot(P.axF, P.ayF) / 9.81, kw = (v.engine.torque(P.rpm, P.boost) * v.controls.throttle * P.rpm * 0.10472) / 735.5; this._t('tx', this.el.querySelector('.tele .tx'), `<div>${num(G, 2)} g, ${Math.round(Math.max(0, kw))} cv</div><div>${T('Freios')} ${Math.round(P.brakeTemp)} °C${P.aqua > 0.1 ? `, ${T('aquaplanando')}` : ''}</div>`, true);
  }
}
