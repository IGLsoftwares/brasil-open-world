/** PoliceUI — balcão da Base da Polícia: multas de radar em aberto e pagamento com desconto. */
import { esc, money, field, seg } from './ui.js';
import { sign } from './Menus.js';
import { T } from '../core/I18n.js';
import { Settings } from '../core/Settings.js';
import { DISCOUNT, MAX_OPEN } from '../economy/Fines.js';

export class PoliceUI {
  constructor(game) { this.g = game; }
  open({ onClose, onMap }) {
    const g = this.g, st = { m: 'banco' }, mph = () => Settings.data.units === 'mph', u = (k) => (mph() ? Math.round(k * 0.62137) : k);
    const pay = (i, p) => { p.result(g.fines.pay(i, g.wallet, st.m), i === null ? 'Tudo pago' : 'Multa paga'); p.refresh(); };
    const row = (f, i) => field(`<b data-raw>${esc(T(f.name))}</b>`, `<button class="btn sm" data-act="pagar:${i}">${T('Pagar')} ${money(g.fines.due(f))}</button>`, `${u(f.kmh)} ${mph() ? 'mph' : 'km/h'}, ${T('limite')} ${u(f.limit)}. ${T('Dia')} ${esc(f.day)}, ${esc(f.time)}`);
    return g.ui.open({
      cls: 'dock', onClose, html: () => {
        const F = g.fines, L = F.list; return `${sign('Base da Polícia', 'Multas de radar')}<div class="pad">${L.length ? `<div class="kpi" style="grid-template-columns:1fr 1fr"><div><b data-raw>${L.length}</b><small>${T(L.length > 1 ? 'multas em aberto' : 'multa em aberto')}</small></div><div><b data-raw>${money(F.total)}</b><small>valor cheio</small></div></div>${field('Pagar com', seg('m', [['banco', 'Cartão'], ['dinheiro', 'Dinheiro vivo']], st.m))}<button class="btn primary block" style="margin:12px 0" data-act="todas" data-first>${T('Pagar tudo')} <b data-raw>${money(F.due())}</b></button><p class="hint">${T(`Aqui você paga com ${Math.round(DISCOUNT * 100)}% de desconto.`)} ${T(`Com mais de ${MAX_OPEN} multas em aberto, a mais antiga é cobrada sozinha, pelo valor cheio.`)}</p>${L.map(row).join('')}` : `<p><b>Nenhuma multa em aberto.</b></p><p>${g.wallet.free ? 'No modo Livre os radares só avisam, sem multa.' : 'Os radares fotografam quem passa acima do limite da via.'}</p>`}<h3>Radares</h3><p>${T('Eles aparecem no mapa com o limite de cada via.')}</p><button class="btn block" data-act="mapa" ${L.length ? '' : 'data-first'}>Ver no mapa</button></div>`;
      },
      on: { m: (a, p) => { st.m = a; p.refresh(); }, pagar: (i, p) => pay(+i, p), todas: (_, p) => pay(null, p), mapa: (_, p) => { p.destroy(); onMap(); } },
    });
  }
}
