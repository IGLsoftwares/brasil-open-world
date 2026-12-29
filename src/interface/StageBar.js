/** Barra da vitrine 360°: vistas da câmera e controles do carro exposto (portas, capô, luzes). */
import { viewsOf } from '../render/Showroom.js';
import { translate } from '../core/I18n.js';
import { svg } from './icons.js';

export class StageBar {
  constructor(game) {
    this.g = game; const el = (this.el = document.createElement('div')); el.className = 'stagebar hidden'; game.ui.root.appendChild(el); el.style.zIndex = 21;
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; game.audio.ui('click'); const s = game.showroom, v = s.v; if (!v) return; const k = b.dataset.k;
      if (k === 'capo') { v.hoodTarget = v.hoodTarget ? 0 : 1; game.audio.door(!!v.hoodTarget); } else if (k === 'elevador') s.setLift(!s.liftOn); else if (k === 'porta') { v.doorTarget = v.doorTarget ? 0 : 1; game.audio.door(!!v.doorTarget); } else if (k === 'luz') { s.fx = s.fx?.lights ? null : { lights: true }; if (!s.fx) v.model.setLights({ head: 0, brake: 0, dash: 0 }); } else if (k === 'som') game.audio.rev(v); else s.view(k); this.sync(); });
  }
  show(on) { this.el.classList.toggle('hidden', !on); if (on) this.sync(); }
  sync() {
    const s = this.g.showroom, v = s.v; if (!v || s.bench) { this.el.innerHTML = ''; return; } const B = (k, l, on) => `<button data-k="${k}" class="${on ? 'on' : ''}" aria-pressed="${!!on}">${l}</button>`;
    const A = (k, l, ic, on) => `<button data-k="${k}" class="${on ? 'on' : ''}" aria-pressed="${!!on}">${svg(ic)}<span>${l}</span></button>`, x = this.el.querySelector('.sv')?.scrollLeft || 0;
    this.el.innerHTML = `<div class="sa">${(v.model.hasHood ? A('capo', 'Capô', 'capo', v.hoodTarget > 0) : '') + (v.model.hasDoor ? A('porta', 'Porta', 'porta', v.doorTarget > 0) : '') + (s.canLift ? A('elevador', 'Elevador', 'elevador', s.liftOn) : '') + A('luz', 'Faróis', 'farol', !!s.fx?.lights) + A('som', 'Ronco', 'buzina')}</div><div class="sv">${viewsOf(v).filter(([k]) => k !== 'baixo' || s.canLift).map(([k, w]) => B(k, w.label, s.viewId === k)).join('')}</div>`; const r = this.el.querySelector('.sv'), on = r.querySelector('.on'); r.scrollLeft = x; if (on && r.scrollWidth > r.clientWidth) r.scrollLeft = on.offsetLeft - r.offsetLeft - (r.clientWidth - on.offsetWidth) / 2; translate(this.el);
  }
}
