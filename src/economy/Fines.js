/**
 * Fines — multas dos radares de velocidade (modo Carreira).
 *
 * A multa fica em aberto até ser paga na Base da Polícia, com desconto. Quem junta multas demais tem a mais antiga
 * cobrada sozinha, pelo valor cheio. Este módulo não conhece a interface nem o mundo.
 */
export const DISCOUNT = 0.4; // desconto de quem paga na base
export const MAX_OPEN = 5; // acima disto a mais antiga é cobrada sozinha
const KEEP = 20;

/** Valor pela velocidade: até 20% acima do limite, até 50% e além disso. */
export const finePrice = (kmh, limit) => (kmh <= limit * 1.2 ? 90 : kmh <= limit * 1.5 ? 160 : 320);
const cents = (v) => Math.round(v * 100) / 100;

export class Fines {
  constructor(data) { this.list = (Array.isArray(data) ? data : []).filter((f) => f && f.price > 0 && f.limit > 0).slice(0, KEEP); }
  get total() { return this.list.reduce((s, f) => s + f.price, 0); }
  /** Quanto custa pagar agora na base: uma multa ou, sem argumento, todas. */
  due(f) { return cents((f ? f.price : this.total) * (1 - DISCOUNT)); }

  /** Registra uma multa. Devolve { fine, charged } — charged é a antiga que acabou de ser cobrada, se houve. */
  add({ name, kmh, limit, day, time }, wallet) {
    const fine = { name, kmh: Math.round(kmh), limit, day, time, price: finePrice(kmh, limit) }; this.list.unshift(fine); let charged = null;
    if (this.list.length > MAX_OPEN) { const old = this.list[this.list.length - 1]; if (wallet.pay(old.price, `Multa de radar — ${old.name}`, 'banco').ok) { this.list.pop(); charged = old; } }
    if (this.list.length > KEEP) this.list.length = KEEP; return { fine, charged };
  }
  /** Paga na base, com desconto: a multa `i` ou, com i = null, todas. */
  pay(i, wallet, method) {
    const f = i === null ? null : this.list[i]; if (i === null ? !this.list.length : !f) return { ok: false, reason: 'Nenhuma multa em aberto' }; const cost = this.due(f), r = wallet.pay(cost, f ? `Multa de radar — ${f.name}` : 'Multas de radar', method); if (!r.ok) return r;
    if (f) this.list.splice(i, 1); else this.list.length = 0; return { ok: true, cost };
  }
  serialize() { return this.list; }
}
