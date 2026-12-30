/** PhoneUI — celular do jogador: AutoPeças Online, corridas, meus veículos, banco, mapa e rádio. */
import { esc, money, num, seg, field } from './ui.js';
import { T } from '../core/I18n.js';
import { PARTS } from '../vehicles/Tuning.js';
import { fits, shopSpec, optionsFor, requirement } from '../economy/Workshop.js';
import { X } from './Menus.js';
import { STATIONS } from '../audio/Radio.js';

const I = (c, d) => `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="${c}"/><g fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`;
const APPS = [
  ['pecas', 'AutoPeças', I('#a52a1a', '<circle cx="32" cy="32" r="8"/><path d="M32 14v7M32 43v7M14 32h7M43 32h7M19.5 19.5l5 5M39.5 39.5l5 5M44.5 19.5l-5 5M24.5 39.5l-5 5"/>')],
  ['corridas', 'Corridas', I('#23272b', '<path d="M20 50V15h26v18H20"/><path d="M20 24h26M29 15v18M38 15v18"/>')],
  ['carros', 'Veículos', I('#00664a', '<path d="M12 40v-7l6-2 5-9h18l6 9 5 2v7z"/><circle cx="21" cy="41" r="4"/><circle cx="43" cy="41" r="4"/>')],
  ['banco', 'Banco', I('#1f5fa8', '<path d="M13 26 32 15l19 11zM18 30v14M27 30v14M37 30v14M46 30v14M13 49h38"/>')],
  ['mapa', 'Mapa', I('#8a6414', '<path d="M32 51S18 38 18 27a14 14 0 0 1 28 0c0 11-14 24-14 24z"/><circle cx="32" cy="27" r="5"/>')],
  ['radio', 'Rádio', I('#5b2a91', '<rect x="13" y="25" width="38" height="24" rx="4"/><circle cx="24" cy="37" r="6"/><path d="M36 33h9M36 41h9M20 25l22-11"/>')],
];

export class PhoneUI {
  constructor(game) { this.g = game; }
  open(app = '') {
    const g = this.g; this.st = { app, group: 'motor', car: null, method: 'banco', amount: 500, dir: 'saque' };
    this.p = g.ui.open({
      cls: 'phone', html: () => this.html(), onBack: () => { if (this.st.app && !app) { this.st.app = ''; this.p.refresh(); this.p.box.scrollTop = 0; return true; } return false; }, onClose: () => g.resume(),
      on: {
        home: () => { this.st.app = null; this.p.refresh(); }, app: (a) => { if (a === 'mapa') { this.p.destroy(); g.openMap(); return; } this.st.app = a; this.p.refresh(); this.p.box.scrollTop = 0; }, group: (x) => { this.st.group = x; this.p.refresh(); }, method: (x) => { this.st.method = x; this.p.refresh(); },
        add: (a) => { const [k, o] = a.split(':'), v = this.car(); g.workshop.addToCart(g.workshop.partItem(v, k, isNaN(Number(o)) ? o : Number(o))); this.p.msg('No carrinho'); this.p.refresh(); }, rem: (id) => { g.workshop.removeFromCart(id); this.p.refresh(); },
        pay: () => { this.p.result(g.workshop.checkout(this.st.method), 'Pedido feito. Chega em 45 segundos.'); this.p.refresh(); },
        way: (id) => { g.setWaypointRace(id); this.p.destroy(); g.resume(); }, race: (id) => { this.p.destroy(); g.startRace(id, { travel: true }); },
        find: (id) => { const v = g.vehicles.byId(id); this.p.destroy(); g.setWaypoint(v.pos.x, v.pos.z, v.spec.name); g.resume(); }, tow: (id) => { const v = g.vehicles.byId(id), r = g.towVehicle(v); this.p.result(r, v === g.player.vehicle ? 'O guincho deixou você no posto' : 'O guincho deixou o carro ao seu lado'); this.p.refresh(); }, drive: (id) => { const v = g.vehicles.byId(id); if (g.race.active) { this.p.msg('Termine a corrida atual primeiro', 'err'); return; } if (g.player.vehicle.speed > 4) { this.p.msg('Reduza para trocar de carro', 'err'); return; } this.p.destroy(); g.resume(); g.switchCar(v); }, gar: () => { const q = g.layout.pois.find((x) => x.type === 'garagem'); this.p.destroy(); g.setWaypoint(q.x, q.z, q.name); g.resume(); }, trans: () => g.menus.drivetrain(g.player.vehicle, () => this.p.refresh()),
        mv: () => { this.p.result(g.wallet.transfer(this.st.amount, this.st.dir), this.st.dir === 'saque' ? 'Saque feito' : 'Depósito feito'); this.p.refresh(); }, dir: (d) => { this.st.dir = d; this.p.refresh(); }, station: (i) => { g.radio.set(Number(i)); this.p.refresh(); },
      },
      input: { car: (x) => { this.st.car = x; this.p.refresh(); }, amount: (x) => { this.st.amount = Math.max(1, Number(x) || 0); } },
    }); return this.p;
  }
  car() { const L = this.g.vehicles.vehicles.filter((v) => v.owned && !v.testDrive); return L.find((v) => String(v.id) === String(this.st.car)) || (L.includes(this.g.player.vehicle) ? this.g.player.vehicle : L[0]); }
  html() {
    const a = this.st.app, g = this.g, n = g.workshop.cart.length, t = APPS.find((x) => x[0] === a);
    return `<header class="sign">${t ? '<button class="x" data-act="home" aria-label="Voltar" style="margin:0 8px 0 -8px">‹</button>' : ''}<h2>${t ? t[1] : g.env.clockText}<small>${t ? '' : 'Cidade WiseTech'}</small></h2><span class="money" data-raw>${g.wallet.free ? T('Livre') : money(g.wallet.total)}</span>${X}</header>${a ? `<div class="pad">${this[a]()}</div>` : `<div class="apps">${APPS.map(([k, l, s], i) => `<button data-act="app:${k}" ${i ? '' : 'data-first'}>${s}<span>${l}${k === 'pecas' && n ? ` <span class="badge" data-raw>${n}</span>` : ''}</span></button>`).join('')}</div>`}`;
  }
  pecas() {
    const g = this.g, W = g.workshop, v = this.car(), L = g.vehicles.vehicles.filter((q) => q.owned && !q.testDrive), s = this.st, free = g.wallet.free, miss = g.wallet.missing(W.cartTotal);
    const cart = W.cart.length ? `<h3>Carrinho</h3>${W.cart.map((c) => `<div class="item"><div class="t"><b>${c.label}</b><small>${c.sub}, ${free ? 'grátis' : money(c.price)}</small></div><button class="btn sm" data-act="rem:${c.id}">Tirar</button></div>`).join('')}<button class="btn primary block" style="margin:12px 0" data-act="pay" ${miss ? 'disabled' : ''}>${miss ? `Faltam ${money(miss)}` : `Comprar por ${free ? 'R$ 0' : money(W.cartTotal)}`}</button>` : '';
    const ord = W.orders.length ? `<h3>A caminho</h3>${W.orders.map((o) => `<div class="log"><div><span>${o.items.map((i) => T(i.label)).join(', ')}</span><b data-raw>${Math.ceil(o.left)} s</b></div></div>`).join('')}` : '', stock = W.stock.length ? `<h3>No estoque da oficina (${W.stock.length})</h3><div class="log">${W.stock.slice(0, 20).map((i) => `<div><span>${i.label}</span><small>${i.sub}</small></div>`).join('')}</div>` : '';
    const list = v ? `${seg('group', [['motor', 'Motor'], ['transmissao', 'Transmissão'], ['chassi', 'Chassi']], s.group)}${Object.keys(PARTS).filter((k) => PARTS[k].group === s.group && !PARTS[k].free && fits(shopSpec(v), 'part', k)).map((k) => `<div class="item"><div class="t"><b>${PARTS[k].label}</b><small>${PARTS[k].desc}</small><div class="opts">${optionsFor(shopSpec(v), k).filter((o) => o.id && o.id !== v.mods[k]).map((o) => { const it = W.partItem(v, k, o.id), req = requirement(v, k, o.id); return `<button class="opt ${W.inStock(v, k, o.id) ? 'has' : ''}" data-act="add:${k}:${o.id}" ${req ? `title="${esc(req)}"` : ''}>${o.label}<small>${W.inStock(v, k, o.id) ? 'No estoque' : free ? 'Grátis' : money(it.price)}</small></button>`; }).join('')}</div></div></div>`).join('')}` : '<p>Você ainda não tem um veículo.</p>';
    return `${cart}${ord}${stock}<h3>Peças para</h3>${L.length > 1 ? `<select class="txt" data-in="car" style="width:100%;margin-bottom:10px">${L.map((q) => `<option value="${q.id}" ${q === v ? 'selected' : ''}>${esc(q.spec.name)} (${esc(q.plate)})</option>`).join('')}</select>` : v ? `<p data-raw>${esc(v.spec.name)}</p>` : ''}${list}<p class="hint">Instale na Oficina do Jorge, na aba Desempenho. Peças de motor montado aparecem na bancada.</p>`;
  }
  corridas() {
    const g = this.g; return `<p>Chegue ao ponto de largada ou vá direto para o grid com o seu carro.</p>${g.race.events.map((e) => { const r = g.race.records[e.id], d = Math.round(Math.hypot(e.start.x - g.player.pos.x, e.start.z - g.player.pos.z)); return `<div class="item"><div class="t"><b>${e.name}</b><small>${e.desc}</small><small>Prêmio: ${money(e.prize)}. ${r ? `Recorde: ${g.race.fmtRecord(e, r)}` : 'Sem recorde'}. A ${d > 999 ? `${num(d / 1000, 1)} km` : `${d} m`}</small></div><div style="display:grid;gap:6px"><button class="btn sm primary" data-act="race:${e.id}">Correr</button><button class="btn sm" data-act="way:${e.id}">Traçar rota</button></div></div>`; }).join('')}`;
  }
  carros() {
    const g = this.g, me = g.player.vehicle, L = g.vehicles.vehicles.filter((v) => v.owned && !v.testDrive).sort((a, b) => (b === me) - (a === me)), b = (act, t, p) => `<button class="btn sm ${p ? 'primary' : ''}" data-act="${act}">${t}</button>`;
    return `${L.map((v) => { const d = Math.hypot(v.pos.x - me.pos.x, v.pos.z - me.pos.z), fuel = `${Math.round((v.fuel / v.spec.fuelCap) * 100)}% ${T(v.spec.electric ? 'de bateria' : 'de combustível')}`; return `<div class="item"><div class="t"><b data-raw>${esc(v.spec.name)}</b><small>${v === me ? T('Você está nele') : `${T('A')} ${Math.round(d)} m`}, ${fuel}</small></div><div style="display:grid;gap:6px">${v === me ? `${b('trans', 'Tração e câmbio', 1)}${b(`tow:${v.id}`, 'Guincho ao posto R$ 180')}` : `${b(`drive:${v.id}`, 'Dirigir este', 1)}${b(`find:${v.id}`, 'Traçar rota')}${b(`tow:${v.id}`, 'Guincho R$ 180')}`}</div></div>`; }).join('')}<div class="item"><div class="t"><b>${T('Na garagem')}: ${g.garage.length}</b><small>Guarde e retire carros na porta da garagem.</small></div>${b('gar', 'Traçar rota')}</div>`;
  }
  banco() {
    const w = this.g.wallet, s = this.st; if (w.free) return '<p>No modo Livre nada custa dinheiro.</p>';
    return `<div class="kpi" style="grid-template-columns:1fr 1fr"><div><b data-raw>${money(w.bank)}</b><small>Conta WiseTech</small></div><div><b data-raw>${money(w.cash)}</b><small>Na carteira</small></div></div>${seg('dir', [['saque', 'Sacar'], ['deposito', 'Depositar']], s.dir)}<div class="row2" style="margin:10px 0"><input class="txt" type="number" min="1" step="50" value="${s.amount}" data-in="amount" style="flex:1;width:120px" aria-label="Valor"><button class="btn primary" data-act="mv">Confirmar</button></div><h3>Extrato</h3><div class="log">${w.history.slice(0, 25).map((h) => `<div><span>${esc(h.desc)}</span><b class="${h.amount < 0 ? 'neg' : 'pos'}" data-raw>${money(h.amount)}</b></div>`).join('')}</div>`;
  }
  radio() { const r = this.g.radio; return `<p>Toca dentro dos veículos. Todas as músicas são criadas pelo jogo. Troque também com a tecla T.</p>${STATIONS.map((s, i) => field(s.name, `<button class="btn sm ${r.index === i ? 'primary' : ''}" data-act="station:${i}">${r.index === i ? 'Sintonizada' : 'Ouvir'}</button>`, s.desc)).join('')}${field('Desligar', `<button class="btn sm ${r.index < 0 ? 'primary' : ''}" data-act="station:-1">${r.index < 0 ? 'Desligada' : 'Desligar'}</button>`)}`; }
  /** A cada segundo: atualiza prazos de entrega. */
  tick(arrived) { if (this.p && this.g.ui.top === this.p && this.st.app === 'pecas' && (arrived || this.g.workshop.orders.length)) this.p.refresh(); }
}
