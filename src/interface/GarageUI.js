/** GarageUI — garagem: abas Retirar carro (coleção em 360°) e Guardar carro (os seus que estão na rua), mais a loja. */
import { esc, num, bar } from './ui.js';
import { T } from '../core/I18n.js';
import { sign } from './Menus.js';
import { VEHICLE_SPECS } from '../vehicles/VehicleSpecs.js';
import { performanceOf, GARAGE_SLOTS } from '../economy/Dealership.js';
import { Vehicle } from '../vehicles/Vehicle.js';

export class GarageUI {
  constructor(game) { this.g = game; }
  /** o: { near (o carro que você dirige, parado na porta), sel (carro que já abre escolhido), onStore(id), onRetrieve, onShop, onClose, lot (estacionamento da mansão: size, free, cars, park, fill, clear) } */
  open(o) {
    const g = this.g; this.o = o; const G = g.garage; this.sel = G.find((x) => x.id === o.sel)?.id || G[0]?.id || null; this.tab = G.length ? 'retirar' : 'guardar'; g.showroom.open('garagem', null); this._show();
    this.p = g.ui.open({
      cls: 'dock', html: () => this.html(), onClose: () => { g.showroom.close(); o.onClose?.(); },
      on: {
        tab: (t) => { this.tab = t; this._show(); this.p.refresh(); this.p.box.scrollTop = 0; },
        pick: (id) => { this.sel = id; this._show(); this.p.refresh(); this.p.box.scrollTop = 0; },
        // guardar o carro que você dirige leva à outra aba, para escolher com qual sair
        store: (id) => { const r = o.onStore(id); if (r.ok) { this.sel = g.garage[g.garage.length - 1].id; if (!o.near) this.tab = 'retirar'; this._show(); } this.p.result(r, 'Guardado'); this.p.refresh(); },
        all: () => { const n = this._out().filter((v) => v !== o.near && o.onStore(v.id).ok).length; this._lot(); this.p.result(n ? { ok: true } : { ok: false, reason: `Garagem cheia (${GARAGE_SLOTS} vagas)` }, 'Carros guardados'); this.p.refresh(); },
        // estacionamento da mansão: o carro sai da coleção e fica parado na vaga, sem trocar o que você dirige
        park: (id) => { const r = o.lot.park(g.garage.find((x) => x.id === id)); this._lot(); this.p.result(r, 'Carro na vaga'); this.p.refresh(); },
        fill: () => { const n = o.lot.fill(); this._lot(); this.p.result(n ? { ok: true } : { ok: false, reason: 'Nenhuma vaga livre ou nenhum carro guardado' }, 'Carros nas vagas'); this.p.refresh(); },
        clear: () => { const n = o.lot.clear(); this._lot(); this.p.result(n ? { ok: true } : { ok: false, reason: 'Nenhum carro seu nas vagas' }, 'Carros guardados'); this.p.refresh(); },
        shop: () => { this.p.destroy(); g.showroom.close(); o.onShop(); },
        take: (id) => { const d = g.garage.find((x) => x.id === id); g.showroom.setVehicle(null); this.p.destroy(); g.showroom.close(); const r = o.onRetrieve(d); if (!r.ok) g.hud.toast(r.reason, 'err'); },
      },
    }); g.fitStage(this.p); return this.p;
  }
  /** Depois de mexer nas vagas: o carro mostrado precisa continuar na coleção. */
  _lot() { const G = this.g.garage; if (!G.some((x) => x.id === this.sel)) { this.sel = G[0]?.id || null; this._show(); } }
  /** Os seus carros que estão na rua, com o que você dirige em primeiro. */
  _out() { const me = this.g.player.vehicle; return this.g.vehicles.vehicles.filter((v) => v.owned && !v.testDrive).sort((a, b) => (b === me) - (a === me)); }
  /** No palco: em Retirar, o carro escolhido; em Guardar (ou com a garagem vazia), o que você dirige. */
  _show() { const g = this.g, near = this.o.near?.serialize(), sel = g.garage.find((x) => x.id === this.sel), d = this.tab === 'guardar' ? near || sel : sel || near; const v = d ? new Vehicle(VEHICLE_SPECS[d.type], { ...d, x: 0, z: 0, heading: 0 }) : null; g.showroom.setVehicle(v, true); if (v) g.showroom.view('geral'); g.syncStage(); }
  html() {
    const G = this.g.garage, L = this.o.lot, out = this._out(), t = (id, l) => `<button data-act="tab:${id}" class="${this.tab === id ? 'on' : ''}">${l}</button>`;
    return `${sign(L ? 'Mansão da WiseTech' : 'Sua garagem', `${G.length} de ${GARAGE_SLOTS} vagas`)}<div class="tabs">${t('retirar', 'Retirar carro')}${t('guardar', `Guardar carro (${out.length})`)}<button data-act="shop">Loja</button></div><div class="pad">${this[`t_${this.tab}`](G, L, out)}</div>`;
  }
  t_retirar(G, L) {
    const near = this.o.near, d = G.find((x) => x.id === this.sel), S = d && VEHICLE_SPECS[d.type], p = d && performanceOf(d.type, d.mods, d.setup);
    const det = d ? `<h3 data-raw style="font-size:26px;margin-top:0">${S.name}</h3><button class="btn primary block" data-act="take:${d.id}" data-first>Retirar carro</button>${L?.free() ? `<button class="btn block" style="margin-top:8px" data-act="park:${d.id}">Deixar em uma vaga</button>` : ''}<p class="hint">${near?.owned ? `Você sai com este. ${esc(near.spec.name)} fica na garagem.` : 'Você sai dirigindo este carro.'}</p>
      <div class="kpi"><div><b>${p.cv}</b><small>cv</small></div><div><b>${p.nm}</b><small>Nm</small></div><div><b>${p.t100 ? num(p.t100, 1) : '—'}</b><small>0 a 100 (s)</small></div><div><b>${p.top}</b><small>km/h</small></div></div><p>Placa <span data-raw>${esc(d.plate)}</span>, ${num(d.odo || 0, 1)} km rodados.</p><small>${d.mods?.swap?.electric || S.electric ? 'Bateria' : 'Combustível'}</small>${bar(d.fuel / (d.mods?.swap?.battery || S.fuelCap))}<small style="display:block;margin-top:8px">Estado</small>${bar(1 - Math.max(d.damage?.body || 0, d.damage?.engine || 0), 'ok')}` : '<p>A garagem está vazia. Guarde um carro seu ou compre outro na loja.</p>';
    const lot = L ? `<div class="item"><div class="t"><b>Estacionamento da mansão</b><small>${`${L.size - L.free()} de ${L.size} vagas ocupadas`}</small></div></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:-4px 0 14px"><button class="btn sm" data-act="fill" ${L.free() && G.length ? '' : 'disabled'}>Encher as vagas</button><button class="btn sm" data-act="clear" ${L.cars() ? '' : 'disabled'}>Guardar todos</button></div>` : '';
    return `${det}${lot}${G.length ? `<h3>Na garagem</h3><div class="cards">${G.map((x) => `<button class="card ${x.id === this.sel ? 'on' : ''}" data-act="pick:${x.id}"><h4 data-raw>${VEHICLE_SPECS[x.type].name}</h4><small data-raw>${esc(x.plate)}</small></button>`).join('')}</div>` : ''}`;
  }
  t_guardar(G, L, out) {
    const near = this.o.near, at = this.g.player.pos, far = out.filter((v) => v !== near), full = G.length >= GARAGE_SLOTS;
    const row = (v) => { const d = Math.hypot(v.pos.x - at.x, v.pos.z - at.z); return `<div class="item"><div class="t"><b data-raw>${esc(v.spec.name)}</b><small>${v === near ? T('Você está nele') : `${T('A')} ${d > 999 ? `${num(d / 1000, 1)} km` : `${Math.round(d)} m`}`}</small></div><button class="btn sm ${v === near ? 'primary' : ''}" data-act="store:${v.id}" ${full ? 'disabled' : ''} ${v === near ? 'data-first' : ''}>Guardar carro</button></div>`; };
    return `${near && !near.owned ? `<p>${T('Este carro não é seu, então não dá para guardar')}: <b data-raw>${esc(near.spec.name)}</b>.</p>` : ''}${out.length ? out.map(row).join('') : '<p>Nenhum carro seu está na rua.</p>'}${far.length > 1 ? `<button class="btn block" style="margin-top:12px" data-act="all" ${full ? 'disabled' : ''}>Guardar todos</button>` : ''}<p class="hint">${full ? 'A garagem está cheia. Venda um carro na loja para abrir vaga.' : 'Carro guardado sai da rua e fica na garagem, com as peças, a pintura e o combustível.'}</p>`;
  }
}
