/**
 * DealerUI — salão da WiseTech Motors: cada modelo gira em 360° no salão, com ficha medida na física
 * do jogo, comparação de até três carros, test-drive, compra e venda. Também serve à Exposição do
 * menu principal (sem compra).
 */
import { T } from '../core/I18n.js';
import { esc, money, num, seg, swatches } from './ui.js';
import { sign } from './Menus.js';
import { customColor } from './WorkshopUI.js';
import { VEHICLE_SPECS, DEALER_GROUPS, BRANDS } from '../vehicles/VehicleSpecs.js';
import { performanceOf, resaleValue, TEST_DRIVE_SECONDS } from '../economy/Dealership.js';
import { Vehicle } from '../vehicles/Vehicle.js';
import { PAINT_COLORS } from '../economy/Services.js';

const D = { FWD: 'Dianteira', RWD: 'Traseira', AWD: 'Integral' }, G = { auto: 'Automático', seq: 'Sequencial', manual: 'Manual' };
export const colorsOf = () => PAINT_COLORS.map((c) => [c.hex, c.name]);

export class DealerUI {
  constructor(game) { this.g = game; }
  /** o: { spot, onClose, onBuy, onTest, expo, garage: aberta de dentro da garagem do jogador } */
  open(o = {}) {
    const g = this.g; this.o = o; this.st = { tab: 'comprar', group: 'esportivos', id: 'gtr', color: 0xf5f5f5, cmp: [], method: 'banco' }; g.showroom.open('loja', this._make(), true);
    this.p = g.ui.open({
      cls: 'dock', html: () => this.html(), onClose: () => { g.showroom.close(); o.onClose?.(); },
      on: {
        back: () => this.p.close(), tab: (t) => { this.st.tab = t; this.p.refresh(); this.p.box.scrollTop = 0; }, group: (x) => { this.st.group = x; this.pick(DEALER_GROUPS.find((q) => q.id === x).ids[0]); }, pick: (id) => this.pick(id), method: (m) => { this.st.method = m; this.p.refresh(); },
        color: (c) => { this.st.color = Number(c); this.st.tint = true; g.showroom.v.setColor(this.st.color); this.p.refresh(); }, cmp: () => { const c = this.st.cmp, i = c.indexOf(this.st.id); if (i >= 0) c.splice(i, 1); else { c.push(this.st.id); if (c.length > 3) c.shift(); } this.p.refresh(); }, uncmp: (id) => { this.st.cmp = this.st.cmp.filter((x) => x !== id); this.p.refresh(); },
        buy: () => { const s = VEHICLE_SPECS[this.st.id], w = g.wallet; g.ui.confirm({ title: `Comprar ${s.name}?`, text: w.free ? 'Modo Livre: o carro é seu, sem custo.' : `Valor: ${money(s.price)}. Saldo depois da compra: ${money(w.total - s.price)}.`, yes: 'Comprar', onYes: () => { const r = o.onBuy(this.st.id, this.st.color, this.st.method); if (r.ok) { this.p.msg(o.garage ? 'É seu! Já está guardado na sua garagem.' : 'É seu! Ao sair da loja, você já está ao volante.', 'cash'); } else this.p.msg(r.reason, 'err'); this.p.refresh(); } }); },
        test: () => { const id = this.st.id, c = this.st.color; g.ui.closeAll(); g.showroom.close(); o.onTest(id, c); },
        sell: (id) => { const e = g.dealer.owned().find((x) => x.data.id === id); g.ui.confirm({ title: `Vender ${e.spec.name}?`, text: `Você recebe ${money(resaleValue(e.spec, e.data))} na conta. Não dá para desfazer.`, yes: 'Vender', danger: true, onYes: () => { this.p.result(g.dealer.sell(e), (r) => `Vendido por ${money(r.value)}`); this.p.refresh(); } }); },
      },
      input: { color: (x, a, f) => { this.st.color = parseInt(x.slice(1), 16); this.st.tint = true; g.showroom.v.setColor(this.st.color); if (f) this.p.refresh(); } },
    }); g.fitStage(this.p); return this.p;
  }
  _make() { const v = new Vehicle(VEHICLE_SPECS[this.st.id], { x: 0, z: 0, heading: 0, color: this.st.color, plate: 'WISETECH', dirt: 0 }); v.isExpo = true; this.temp = v; return v; }
  pick(id) { this.st.id = id; if (!this.st.tint) this.st.color = VEHICLE_SPECS[id].color ?? this.st.color; /* cor de fábrica até o jogador escolher outra */ const g = this.g; g.showroom.setVehicle(this._make(), true); g.showroom.view('geral'); g.syncStage(); this.p.refresh(); }

  html() {
    const s = this.st, g = this.g, o = this.o, w = g.wallet; const top = sign(o.expo ? 'Exposição' : 'WiseTech Motors', o.garage ? 'Na sua garagem' : '', o.expo ? '' : `<span class="money" data-raw>${w.free ? T('Livre') : money(w.total)}</span>`), tabs = [['comprar', o.expo ? 'Modelos' : 'Comprar'], ['comparar', `Comparar (${s.cmp.length})`], ...(o.expo ? [] : [['vender', 'Vender']])];
    return `${top}<div class="tabs">${o.garage ? '<button data-act="back">‹ Garagem</button>' : ''}${tabs.map(([k, l]) => `<button data-act="tab:${k}" class="${s.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div class="pad">${this[`t_${s.tab}`]()}</div>`;
  }
  t_comprar() {
    const s = this.st, w = this.g.wallet, c = VEHICLE_SPECS[s.id], p = performanceOf(s.id), B = BRANDS[c.brand], miss = this.o.expo ? 0 : w.missing(c.price), grp = DEALER_GROUPS.find((q) => q.id === s.group), K = (v, u) => `<div><b data-raw>${v}</b><small>${u}</small></div>`;
    return `${seg('group', DEALER_GROUPS.map((q) => [q.id, q.label]), s.group)}<div class="opts" style="margin:10px 0 16px">${grp.ids.map((id) => `<button class="opt ${id === s.id ? 'on' : ''}" data-act="pick:${id}"><span data-raw>${VEHICLE_SPECS[id].name}</span><small>${this.o.expo ? VEHICLE_SPECS[id].category : money(VEHICLE_SPECS[id].price)}</small></button>`).join('')}</div>
      <h3 data-raw style="font-size:26px">${c.name}</h3><p><b data-raw>${B?.name || ''}</b>. ${c.blurb || B?.slogan || ''}</p><div class="kpi">${K(p.cv, 'cv')}${K(p.nm, 'Nm')}${K(p.t100 ? num(p.t100, 1) : '—', '0 a 100 (s)')}${K(p.top, 'km/h')}</div>
      <p>${D[c.drive]}, ${c.electric ? 'elétrico' : G[c.gearbox || 'auto'].toLowerCase()}, ${num(p.mass)} kg, ${c.seats} lugares.</p>
      <h3>Cor</h3>${swatches('color', colorsOf(), s.color)}<div style="margin-top:10px">${customColor('color', s.color)}</div>
      <div class="row2" style="margin-top:16px"><button class="btn" data-act="cmp">${s.cmp.includes(s.id) ? 'Tirar da comparação' : 'Comparar'}</button>${this.o.expo ? '' : `<button class="btn" data-act="test">Test-drive (${num(TEST_DRIVE_SECONDS / 60, 1)} min)</button>`}</div>
      ${this.o.expo ? '' : `<button class="btn primary block" style="margin-top:8px" data-act="buy" ${miss ? 'disabled' : ''}>${miss ? `Faltam ${money(miss)}` : `Comprar por ${w.free ? 'R$ 0' : money(c.price)}`}</button>`}`;
  }
  t_comparar() {
    const L = this.st.cmp; if (!L.length) return '<p>Escolha um modelo e toque em Comparar. Cabem até três lado a lado.</p>'; const P = L.map((id) => ({ s: VEHICLE_SPECS[id], p: performanceOf(id) }));
    const row = (l, f, dec, u, inv) => { const x = P.map(f), ok = x.filter((q) => q != null), best = inv ? Math.min(...ok) : Math.max(...ok); return `<tr><td>${l}</td>${x.map((q) => `<td class="${P.length > 1 && q === best ? 'best' : ''}">${q == null ? '—' : `${num(q, dec)}${u}`}</td>`).join('')}</tr>`; };
    return `<div class="cmpw" data-scroll="cmp"><table class="cmp"><tr><th></th>${P.map((x) => `<th data-raw>${x.s.name}</th>`).join('')}</tr>${row('Potência', (x) => x.p.cv, 0, ' cv')}${row('Torque', (x) => x.p.nm, 0, ' Nm')}${row('Peso', (x) => x.p.mass, 0, ' kg', true)}${row('0 a 100', (x) => x.p.t100, 1, ' s', true)}${row('0 a 200', (x) => x.p.t200, 1, ' s', true)}${row('400 m', (x) => x.p.q?.t, 1, ' s', true)}${row('Máxima', (x) => x.p.top, 0, ' km/h')}${row('Frenagem', (x) => x.p.stop, 1, ' m', true)}${row('Aderência', (x) => x.p.lat, 2, ' g')}${row('Preço', (x) => x.s.price / 1000, 0, ' mil', true)}<tr><td>Tração</td>${P.map((x) => `<td>${D[x.s.drive]}</td>`).join('')}</tr></table></div><div class="opts">${L.map((id) => `<button class="opt" data-act="uncmp:${id}">Tirar <span data-raw>${VEHICLE_SPECS[id].name}</span></button>`).join('')}</div>`;
  }
  t_vender() {
    const L = this.g.dealer.owned(); if (!L.length) return '<p>Você não tem veículos para vender.</p>';
    return L.map((e) => `<div class="item"><div class="t"><b data-raw>${e.spec.name}</b><small><span data-raw>${esc(e.data.plate)}</span>, ${e.where === 'rua' ? 'na rua' : 'na garagem'}, ${num(e.data.odo || 0, 1)} km</small></div><button class="btn sm" data-act="sell:${e.data.id}">Vender ${money(resaleValue(e.spec, e.data))}</button></div>`).join('') + '<p class="hint">O valor considera quilometragem, danos e metade do que foi gasto em peças.</p>';
  }
}
