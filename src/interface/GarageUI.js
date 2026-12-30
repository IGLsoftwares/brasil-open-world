/** GarageUI — garagem: coleção em 360°, guardar e retirar veículos, comparar a coleção. */
import { esc, num, bar } from './ui.js';
import { sign } from './Menus.js';
import { VEHICLE_SPECS } from '../vehicles/VehicleSpecs.js';
import { performanceOf, GARAGE_SLOTS } from '../economy/Dealership.js';
import { Vehicle } from '../vehicles/Vehicle.js';

export class GarageUI {
  constructor(game) { this.g = game; }
  /** o: { near (veículo na porta), sel (carro que já abre escolhido), onStore, onRetrieve, onShop, onClose, lot (estacionamento da mansão: size, free, cars, park, fill, clear) } */
  open(o) {
    const g = this.g; this.o = o; const G = g.garage; this.sel = G.find((x) => x.id === o.sel)?.id || G[0]?.id || null; g.showroom.open('garagem', null); this._show();
    this.p = g.ui.open({
      cls: 'dock', html: () => this.html(), onClose: () => { g.showroom.close(); o.onClose?.(); },
      on: {
        pick: (id) => { this.sel = id; this._show(); this.p.refresh(); },
        store: () => { const r = o.onStore(); if (r.ok) { this.sel = g.garage[g.garage.length - 1].id; this._show(); } this.p.result(r, 'Guardado'); this.p.refresh(); },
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
  /** Mostra o carro escolhido; com a garagem vazia, mostra o que está parado na porta. */
  _show() { const g = this.g, d = g.garage.find((x) => x.id === this.sel) || this.o.near?.serialize(); const v = d ? new Vehicle(VEHICLE_SPECS[d.type], { ...d, x: 0, z: 0, heading: 0 }) : null; g.showroom.setVehicle(v, true); if (v) g.showroom.view('geral'); g.syncStage(); }
  html() {
    const g = this.g, G = g.garage, L = this.o.lot, near = this.o.near, d = G.find((x) => x.id === this.sel);
    const det = d ? (() => { const p = performanceOf(d.type, d.mods, d.setup); return `<h3 data-raw style="font-size:26px">${VEHICLE_SPECS[d.type].name}</h3><div class="kpi"><div><b>${p.cv}</b><small>cv</small></div><div><b>${p.nm}</b><small>Nm</small></div><div><b>${p.t100 ? num(p.t100, 1) : '—'}</b><small>0 a 100 (s)</small></div><div><b>${p.top}</b><small>km/h</small></div></div><p>Placa <span data-raw>${esc(d.plate)}</span>, ${num(d.odo || 0, 1)} km rodados.</p><small>${d.mods?.swap?.electric || VEHICLE_SPECS[d.type].electric ? 'Bateria' : 'Combustível'}</small>${bar(d.fuel / (d.mods?.swap?.battery || VEHICLE_SPECS[d.type].fuelCap))}<small style="display:block;margin-top:8px">Estado</small>${bar(1 - Math.max(d.damage?.body || 0, d.damage?.engine || 0), 'ok')}<button class="btn primary block" style="margin-top:16px" data-act="take:${d.id}" data-first>Sair com este</button>${L?.free() ? `<button class="btn block" style="margin-top:8px" data-act="park:${d.id}">Deixar em uma vaga</button>` : ''}`; })() : '<p>A garagem está vazia. Traga um veículo seu até a porta e guarde aqui.</p>';
    return `${sign(L ? 'Mansão da WiseTech' : 'Sua garagem', `${G.length} de ${GARAGE_SLOTS} vagas`)}<div class="pad">${L ? `<div class="item"><div class="t"><b>Estacionamento da mansão</b><small>${`${L.size - L.free()} de ${L.size} vagas ocupadas`}</small></div></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:-4px 0 14px"><button class="btn sm primary" data-act="fill" ${L.free() && G.length ? '' : 'disabled'}>Encher as vagas</button><button class="btn sm" data-act="clear" ${L.cars() ? '' : 'disabled'}>Guardar todos</button></div>` : ''}<div class="item"><div class="t"><b>Concessionária WiseTech Motors</b><small>Veja, compare, teste, compre e venda sem sair da garagem. O carro novo já chega guardado aqui.</small></div><button class="btn sm primary" data-act="shop">Abrir a loja</button></div>${near ? `<div class="item"><div class="t"><b data-raw>${esc(near.spec.name)}</b><small>Parado na porta</small></div><button class="btn sm" data-act="store" ${near.owned ? '' : 'disabled'}>${near.owned ? 'Guardar' : 'Não é seu'}</button></div>` : ''}${det}${G.length ? `<h3>Coleção</h3><div class="cards">${G.map((x) => `<button class="card ${x.id === this.sel ? 'on' : ''}" data-act="pick:${x.id}"><h4 data-raw>${VEHICLE_SPECS[x.type].name}</h4><small data-raw>${esc(x.plate)}</small></button>`).join('')}</div>` : ''}</div>`;
  }
}
