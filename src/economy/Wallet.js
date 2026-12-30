/**
 * Wallet — carteira (dinheiro em espécie) e conta bancária do jogador.
 * Toda movimentação gera um lançamento no extrato.
 *
 * Preparado para o multiplayer: no modo online, estas operações passarão a ser
 * solicitações ao servidor autoritativo (o cliente nunca define o saldo).
 */
import { bus } from '../core/EventBus.js';
import { formatMoney } from '../core/MathUtils.js';

export const START_CASH = 500;
export const START_BANK = 2000; // total inicial: R$ 2.500

export class Wallet {
  constructor(data) {
    this.cash = data?.cash ?? START_CASH;
    this.bank = data?.bank ?? START_BANK;
    this.free = !!data?.free; // modo Livre: dinheiro ilimitado
    // extrato de partidas antigas: os nomes "Aurora" viraram WiseTech na 0.14.3
    this.history = data?.history?.map((h) => (/Aurora/.test(h.desc) ? { ...h, desc: h.desc.replace('a Nova Aurora', 'à Cidade WiseTech').replace('Aurora', 'WiseTech') } : h)) ?? [
      { t: Date.now(), desc: 'Saldo inicial — bem-vindo à Cidade WiseTech', amount: START_BANK, account: 'banco' },
    ];
  }

  get total() {
    return this.free ? Infinity : Math.round((this.cash + this.bank) * 100) / 100;
  }
  /** Quanto falta para pagar um valor (0 = dá para pagar). */
  missing(amount) {
    return this.free ? 0 : Math.max(0, Math.round((amount - this.cash - this.bank) * 100) / 100);
  }

  _log(desc, amount, account) {
    this.history.unshift({ t: Date.now(), desc, amount, account });
    if (this.history.length > 60) this.history.length = 60;
    bus.emit('wallet:changed', this);
  }

  /**
   * Paga um valor. method: 'banco' (cartão) ou 'dinheiro'. Se a conta escolhida não
   * cobrir tudo, o restante sai da outra. Retorna { ok, method } ou { ok:false, reason, missing }.
   */
  pay(amount, desc, method = 'banco') {
    amount = Math.round(amount * 100) / 100;
    if (amount === 0) return { ok: true, method };
    if (!(amount > 0)) return { ok: false, reason: 'Valor inválido' };
    if (this.free) { this._log(`${desc} (modo Livre)`, 0, method); return { ok: true, method: 'modo Livre' }; }
    const miss = this.missing(amount);
    if (miss > 0) return { ok: false, missing: miss, reason: `Faltam ${formatMoney(miss)}` };
    const [k1, k2, n1, n2] = method === 'dinheiro' ? ['cash', 'bank', 'dinheiro', 'banco'] : ['bank', 'cash', 'banco', 'dinheiro'];
    const a = Math.min(this[k1], amount), b = Math.round((amount - a) * 100) / 100;
    this[k1] = Math.round((this[k1] - a) * 100) / 100;
    this[k2] = Math.round((this[k2] - b) * 100) / 100;
    if (a > 0) this._log(desc, -a, n1);
    if (b > 0) this._log(a > 0 ? `${desc} (restante)` : desc, -b, n2);
    return { ok: true, method: a > 0 && b > 0 ? 'cartão + dinheiro' : a > 0 ? n1 : n2 };
  }

  receive(amount, desc, account = 'banco') {
    const key = account === 'banco' ? 'bank' : 'cash';
    this[key] = Math.round((this[key] + amount) * 100) / 100;
    this._log(desc, amount, account);
  }

  /** Saque (banco -> carteira) ou depósito (carteira -> banco). */
  transfer(amount, direction) {
    amount = Math.round(amount * 100) / 100;
    if (!(amount > 0)) return { ok: false, reason: 'Valor inválido' };
    if (direction === 'saque') {
      if (this.bank < amount) return { ok: false, reason: 'Saldo bancário insuficiente' };
      this.bank -= amount;
      this.cash += amount;
      this._log('Saque no caixa eletrônico', amount, 'dinheiro');
    } else {
      if (this.cash < amount) return { ok: false, reason: 'Dinheiro em espécie insuficiente' };
      this.cash -= amount;
      this.bank += amount;
      this._log('Depósito em conta', amount, 'banco');
    }
    return { ok: true };
  }

  serialize() {
    return { cash: this.cash, bank: this.bank, history: this.history, free: this.free };
  }
}
