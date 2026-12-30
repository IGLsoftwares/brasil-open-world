/**
 * WorkshopUI — painel da Oficina do Jorge. O carro fica exposto em 360° e cada escolha aparece nele antes de comprar.
 * As escolhas se somam numa lista de prévia: dá para montar o conjunto inteiro, ver o preço total e instalar de uma vez.
 */
import { esc, money, num, seg, range, swatches, field, bar, hex } from './ui.js';
import { X } from './Menus.js';
import { T, translate } from '../core/I18n.js';
import { dyno } from './charts.js';
import { SetupTab } from './SetupTab.js';
import { PART_GROUPS, PAINT_GROUPS, PAINT_GROUP, partGroup, partList, marked, reveal } from './PartList.js';
import { PARTS, VISUAL, FINISHES, PATTERNS, PAT_MATS, DECALS, WRAPS, STICKERS, STICKER_ZONES, COSMETIC_PRICE, performance as perf, performanceCached, resolve, SWAPS, ENGINE_FAMILIES, BLOCKS, ENGINE_STEPS, TIERS, stepCount, enginePartPrice, INDUCTION, partsValue } from '../vehicles/Tuning.js';
import { fits, shopSpec, optionsFor, visualOptions, requirement, compose, wingAdjust, kitItems, KITS, KIT_KEYS } from '../economy/Workshop.js';
import { VISUAL_GROUP, VISUAL_GROUPS } from '../vehicles/KitData.js';
import { VIEWS, viewsOf } from '../render/Showroom.js';
import { PAINT_FAMILIES } from '../economy/Services.js';
import { EngineBench } from '../workshop/EngineBench.js';
import { toCv } from '../vehicles/VehicleSpecs.js';

const DUO = [[0x15171a, 'Preto'], [0xf5f5f5, 'Branco'], [0x9aa0a6, 'Prata'], [0xc62828, 'Vermelho'], [0xef6c00, 'Laranja'], [0xf9a825, 'Amarelo'], [0x2e7d32, 'Verde'], [0x1565c0, 'Azul'], [0x6a1b9a, 'Roxo'], [0xc9a15a, 'Dourado']];
/** Abas na ordem de uso: primeiro o que muda o desempenho, depois a aparência, por fim a manutenção. */
const TABS = { pecas: 'Desempenho', motor: 'Motores', acerto: 'Acerto', visual: 'Visual', pintura: 'Pintura', ...(DECALS ? { adesivos: 'Adesivos' } : {}), reparo: 'Reparo', ficha: 'Ficha' };
/** Vista do carro que mostra cada peça. */
const FOCUS = {
  lampPod: 'frente', skid: 'baixo', flaps: 'lado', roofScoop: 'cima', hbrake: 'interior',
  frontBumper: 'frente', canards: 'frente', headTint: 'frente', rearBumper: 'traseira', tailTint: 'traseira', skirts: 'lado', tint: 'lado', hood: 'frente', roof: 'cima', cage: 'interior', rollcage: 'interior', interior: 'interior', fenders: 'rodaT', stance: 'rodaT',
  spoiler: 'asa', wingMat: 'asa', wing: 'asa', exhaustTip: 'escape', exhaust: 'escape', rims: 'rodaD', rimSize: 'rodaD', rimColor: 'rodaD', tireMark: 'rodaD', tires: 'rodaD', tireW: 'rodaD', brakes: 'rodaD', caliper: 'rodaD', steerKit: 'rodaD', suspension: 'lado',
  floor: 'baixo', diff: 'baixo', drive: 'baixo', trans: 'baixo', intake: 'motor', cams: 'motor', internals: 'motor', induction: 'motor', turboSize: 'motor', turboCore: 'motor', bov: 'motor', antilag: 'motor', intercooler: 'motor', cooling: 'motor', fuel: 'motor', ecu: 'motor', neon: 'geral', paint: 'geral', wrap: 'lado', pattern: 'geral', finish: 'geral', color2: 'geral',
};
const TAB_VIEW = { pecas: 'geral', visual: 'geral', pintura: 'geral', adesivos: 'lado', acerto: 'lado', motor: 'motor', reparo: 'geral', ficha: 'geral' }, ZONE_VIEW = { sides: 'lado', hood: 'cima', roof: 'cima', rear: 'traseira' };
const NAME = { paint: 'Pintura', finish: 'Acabamento', wrap: 'Envelopamento', pattern: 'Desenho da pintura', color2: 'Cor secundária', rimColor: 'Cor das rodas', caliper: 'Pinças', interior: 'Interior', neon: 'Neon' };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const customColor = (key, val) => `<label class="btn sm pick"><i style="background:${hex(val)}"></i>Outra cor<input type="color" data-in="${key}" value="${hex(val)}"></label>`;

export class WorkshopUI {
  constructor(game) { this.g = game; this.setup = new SetupTab(this); }

  open(v, { onClose, tab = 'pecas' } = {}) {
    const g = this.g; this.v = v; this.W = g.workshop; this._look = null; this.st = { tab, group: 'motor', vgroup: 'kits', pgroup: 'cor', sgroup: 'chassi', open: { troca: null }, pend: {}, method: 'banco', vis: 'frontBumper', sel: -1, zone: 'sides', setup: { ...v.setup } }; g.showroom.open('oficina', v);
    this.p = g.ui.open({
      cls: 'dock shop', html: () => this.html(), after: () => this.after(), on: { ...this.actions(), ...this.setup.actions() }, input: { ...this.inputs(), ...this.setup.inputs() },
      onBack: () => { if (this.st.proj) { this._leaveBench(); this.p.refresh(); return true; } if (this.items.length || (this.owned && this.setup.dirty)) { this._askLeave(); return true; } return false; },
      onClose: () => { g.showroom.setBench(null); this.cancel(true); this._stopDyno(); g.showroom.fx = null; g.showroom.close(); onClose?.(); },
    }); g.fitStage(this.p); return this.p;
  }
  get owned() { return this.v.owned; }
  pr(x) { return this.g.wallet.free ? 'Grátis' : money(x); }

  // --------------------------------------------------------------- prévia
  /** Lista do que está em prévia, na ordem em que foi escolhido. */
  get items() { return Object.values(this.st.pend); }
  /** Peças e cores do carro somadas às da prévia. */
  mods() { return compose(this.v, this.items); }
  color() { return this.st.pend['cos:paint']?.patch.color ?? this.v.color; }
  /** Mostra no carro o conjunto atual: o que está instalado, a prévia e o acerto em edição. */
  show() {
    const v = this.v, m = this.mods(), r = resolve(v.baseSpec, m, this.st.setup), c = this.color(); if (v.model.color !== c) v.model.setColor(c); v.effSetup = r.setup; v.model.applyMods(m, r.spec); v._updateVisuals(0, 0, { night: 0 });
  }
  /** Mesma coisa no próximo quadro: controles deslizantes e seletor de cor chamam muitas vezes por segundo. */
  showSoon() { if (this._sh) return; this._sh = requestAnimationFrame(() => { this._sh = 0; if (this.g.ui.stack.includes(this.p)) this.show(); }); }
  /** Leva a câmera à peça só quando o assunto muda, para não tirar o jogador da posição que ele escolheu. */
  look(id) { if (!id || this._look === id) return; this._look = id; if (this.g.showroom.viewId !== id && viewsOf(this.v).some(([k]) => k === id)) { this.g.showroom.view(id); this.g.syncStage(); } }
  add(id, q) { delete this.st.pend[id]; this.st.pend[id] = q; this._prune(); const f = q.item || q.key; this.g.showroom.fx = ['headTint', 'tailTint'].includes(f) ? { lights: true } : null; this.look(FOCUS[f]); this.show(); }
  drop(id) { delete this.st.pend[id]; this._prune(); this.show(); }
  /** Uma peça escolhida, do jeito que a prévia e o caixa usam. */
  _item(kind, key, opt) { const v = this.v, W = this.W, D = (kind === 'part' ? PARTS : VISUAL)[key]; return { id: `${kind}:${key}`, kind, key, opt, price: opt ? W.priceOf(v, kind, key, opt) : 0, stock: kind === 'part' && opt ? !!W.inStock(v, key, opt) : false, label: `${T(D.label)}: ${T(D.options.find((o) => o.id === opt).label)}` }; }
  /** Kit pronto na prévia (de novo no mesmo botão, sai). null = peças originais. */
  _pickKit(k) {
    const P = this.st.pend, L = kitItems(this.v, k), on = L.length && L.every((q) => P[`visual:${q.key}`]?.opt === q.opt); for (const x of [...KIT_KEYS, 'wingMat']) delete P[`visual:${x}`];
    if (!on) for (const q of L) { const it = this._item('visual', q.key, q.opt); P[it.id] = it; } this._prune(); this.g.showroom.fx = null; this._look = null; this.look('geral'); this.show(); this.p.refresh();
  }
  /** Tirar o turbo da lista também tira o que dependia dele. */
  _prune() { for (const [k, q] of Object.entries(this.st.pend)) { if (q.kind === 'cos') continue; const why = requirement(this.v, q.key, q.opt, this.mods()); if (why) { delete this.st.pend[k]; this.p.msg(`${q.label}. ${T(why)}`, 'err'); } } }
  /** Motor novo no carro: tira da prévia o que deixou de servir nele. */
  _unfit() { const S = shopSpec(this.v); for (const [k, q] of Object.entries(this.st.pend)) if (q.kind !== 'cos' && (!fits(S, q.kind, q.key) || (q.opt && q.kind === 'part' && !optionsFor(S, q.key).some((o) => o.id === q.opt)))) delete this.st.pend[k]; this._prune(); }
  cancel(silent) { if (!this.items.length && !silent) return; this.st.pend = {}; this.g.showroom.fx = null; if (silent) { if (this._sh) cancelAnimationFrame(this._sh); this._sh = 0; this.v.model.setColor(this.v.color); this.v.setMods(this.v.mods, this.v.setup); } else this.show(); }
  /** Total em dinheiro: o que está no estoque não é cobrado. */
  get total() { return this.items.reduce((t, q) => t + (q.stock ? 0 : q.price), 0); }
  buy() {
    const L = this.items, v = this.v; if (!L.length) return false; const r = this.W.installAll(v, L, this.st.method); this.st.pend = {}; for (const q of L) if (!r.done.includes(q)) this.st.pend[q.id] = q;
    const text = L.length === 1 ? `${L[0].label}${r.price ? `: ${this.pr(r.price)}` : ''}` : `${r.done.length} ${T('itens instalados')}${r.price ? `: ${this.pr(r.price)}` : ''}`; if (r.done.length) this.g.audio.tool('impact'); this.p.result(r, text); this.g.showroom.fx = null; this.show(); this.p.refresh(); return r.ok;
  }
  _askLeave() {
    const g = this.g, L = this.items, dirty = this.setup.dirty, miss = g.wallet.missing(this.total), both = L.length && dirty;
    const go = () => { for (const q of [...g.ui.stack].reverse()) { if (q === this.p) break; q.destroy(); } this.st.pend = {}; this.p.close(); };
    g.ui.open({ cls: 'dialog', html: () => `<header class="sign"><h2>Sair da oficina?</h2></header><div class="pad">${L.length ? `<p>${T('Em prévia, ainda não instalado')}: ${L.map((q) => esc(q.label)).join(', ')}.${miss ? ` ${T('Faltam')} ${money(miss)}.` : g.wallet.free ? '' : ` ${T('Total')}: ${money(this.total)}.`}</p>` : ''}${dirty ? '<p>O acerto novo ainda não foi gravado.</p>' : ''}<div class="stackb"><button class="btn primary" data-first data-act="all" ${L.length && miss ? 'disabled' : ''}>${both ? 'Instalar, gravar e sair' : L.length ? 'Instalar e sair' : 'Gravar e sair'}</button><button class="btn" data-act="stay">Continuar na oficina</button><button class="btn danger" data-act="out">Sair sem salvar</button></div></div>`,
      on: { all: (_, p) => { if (L.length && !this.buy()) { p.destroy(); return; } if (dirty) this.W.applySetup(this.v, { ...this.st.setup }); go(); }, stay: (_, p) => p.destroy(), out: () => go() } });
  }

  // ----------------------------------------------------------------- html
  html() {
    const s = this.st, v = this.v, g = this.g; if (s.proj) return this.htmlBench();
    const tabs = this.owned ? Object.keys(TABS) : ['reparo', 'ficha']; if (!tabs.includes(s.tab)) s.tab = tabs[0];
    return `<header class="sign"><h2>Oficina do Jorge<small data-raw>${esc(v.spec.name)}, ${esc(v.plate)}</small></h2><span class="money" data-raw>${g.wallet.free ? T('Modo Livre') : money(g.wallet.total)}</span>${X}</header><div class="tabs" data-scroll="t">${marked(tabs.map((k) => [k, TABS[k]]), (k) => this.items.some((q) => ({ part: 'pecas', visual: 'visual', cos: 'pintura' })[q.kind] === k)).map(([k, l]) => `<button data-act="tab:${k}" class="${s.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="pad">${this.owned ? '' : `<p>${v.testDrive ? 'Este é um carro de test-drive.' : 'Este veículo não é seu.'} A oficina só conserta e lava; para instalar peças, compre o carro.</p>`}${s.tab === 'acerto' ? this.setup.html() : this[`tab_${s.tab}`]()}</div>${this.items.length ? this.buyBar() : this.owned && this.setup.dirty ? this.setup.bar() : ''}`;
  }
  buyBar() {
    const L = this.items, one = L.length === 1, tot = this.total, miss = this.g.wallet.missing(tot), free = this.g.wallet.free, stock = L.filter((q) => q.stock).length;
    const info = miss ? `${T('Faltam')} ${money(miss)}` : one && stock ? T('Você tem esta peça: só instalar') : !tot ? (stock ? T('Peças do estoque: só instalar') : T('Sem custo')) : free ? T('Grátis') : `${money(tot)}, ${T('com instalação')}`;
    return `<div class="buybar multi"><div class="chips" data-scroll="c">${L.map((q) => `<button data-act="drop:${q.id}" aria-label="${esc(`${T('Tirar da prévia')}: ${q.label}`)}" data-raw>${esc(q.label)}<i>✕</i></button>`).join('')}</div><div class="ln"><div><b>${one ? T('1 item em prévia') : `${L.length} ${T('itens em prévia')}`}</b><small class="${miss ? 'bad' : ''}">${info}</small></div><button class="btn sm" data-act="cancel">Desfazer</button><button class="btn sm primary" data-act="buy" ${miss ? 'disabled' : ''}>${one ? (tot || stock ? 'Instalar' : 'Aplicar') : 'Instalar tudo'}</button></div></div>`;
  }
  /** Potência, torque, 0 a 100 e máxima, medidos na simulação. O que ainda não foi medido entra logo depois, sem travar o toque. */
  kpi() {
    const v = this.v, M = this.mods(), b = performanceCached(v.baseSpec, M, this.st.setup), a = performanceCached(v.baseSpec, v.mods, v.setup) || b, d = (x, y, dec = 0, inv = false) => { const q = y - x; if (Math.abs(q) < (dec ? 0.05 : 0.5)) return ''; return `<small class="${(q > 0) !== inv ? 'up' : 'down'}" data-raw>${q > 0 ? '+' : '−'}${num(Math.abs(q), dec)}</small>`; };
    const c = (val, u, dd) => `<div><b data-raw>${val}</b><small>${u}</small>${dd}</div>`; if (!b) return `<div class="kpi" id="kpi">${['cv', 'Nm', '0 a 100 (s)', 'km/h'].map((u) => c('…', u, '')).join('')}</div>`;
    return `<div class="kpi" id="kpi">${c(b.cv, 'cv', d(a.cv, b.cv))}${c(b.nm, 'Nm', d(a.nm, b.nm))}${c(b.t100 ? num(b.t100, 1) : '—', '0 a 100 (s)', a.t100 && b.t100 ? d(a.t100, b.t100, 1, true) : '')}${c(b.top, 'km/h', d(a.top, b.top))}</div>`;
  }
  _measure() {
    clearTimeout(this._mt); if (!document.getElementById('kpi')) return; const v = this.v, need = () => !performanceCached(v.baseSpec, v.mods, v.setup) || !performanceCached(v.baseSpec, this.mods(), this.st.setup); if (!need()) return;
    this._mt = setTimeout(() => { if (!this.g.ui.stack.includes(this.p)) return; perf(v.baseSpec, v.mods, v.setup); perf(v.baseSpec, this.mods(), this.st.setup); for (const [id, h] of [['kpi', () => this.kpi()], ['bal', () => this.setup.balance()]]) { const e = document.getElementById(id); if (e) { const t = document.createElement('div'); t.innerHTML = h(); translate(t); e.replaceWith(t.firstElementChild); } } }, 60);
  }

  /** Botões de uma peça: instalado, em prévia, no estoque ou com preço. */
  _opts(kind, k, list) {
    const v = this.v, cur = v.mods[k] || 0, q = this.st.pend[`${kind}:${k}`], on = q ? q.opt : cur, M = this.mods();
    return `<div class="opts">${list.map((o) => { const st = kind === 'part' && o.id && this.W.inStock(v, k, o.id), pr = o.id ? this.W.priceOf(v, kind, k, o.id) : 0, no = requirement(v, k, o.id, M); return `<button class="opt ${on === o.id ? 'on' : ''} ${q && q.opt === o.id ? 'pv' : ''} ${st ? 'has' : no || (pr && this.g.wallet.missing(pr)) ? 'poor' : ''}" data-act="opt:${kind}:${k}:${o.id}" aria-pressed="${on === o.id}">${o.label}<small>${cur === o.id ? 'Instalado' : q && q.opt === o.id ? 'Em prévia' : st ? 'No estoque' : pr ? this.pr(pr) : 'Sem custo'}</small></button>`; }).join('')}</div>`;
  }
  /** Uma linha da lista recolhível: nome da peça, o que está no carro (ou em prévia) e os botões de escolha. */
  _row(kind, k, list, extra = '') {
    const D = (kind === 'part' ? PARTS : VISUAL)[k], q = this.st.pend[`${kind}:${k}`], cur = q ? q.opt : this.v.mods[k] || 0, o = list.find((x) => x.id === cur) || list[0];
    return { key: k, label: D.label, desc: D.desc, now: o.label, pv: !!q, body: this._opts(kind, k, list) + extra };
  }
  /** Botões dos grupos; o ponto amarelo marca onde há peça em prévia. */
  _groups(act, list, on, of) { return `<div class="grp">${seg(act, marked(list, (g) => this.items.some((q) => of(q) === g)), on)}</div>`; }
  tab_pecas() {
    const s = this.st, S = shopSpec(this.v), all = Object.keys(PARTS).filter((k) => !PARTS[k].free && fits(S, 'part', k)), of = (k) => partGroup(k, PARTS[k]), groups = PART_GROUPS.filter(([g]) => g === 'transmissao' || all.some((k) => of(k) === g)), on = groups.some(([g]) => g === s.group) ? s.group : groups[0][0], rows = all.filter((k) => of(k) === on).map((k) => this._row('part', k, optionsFor(S, k)));
    return `${this.kpi()}${this._groups('group', groups, on, (q) => q.kind === 'part' && of(q.key))}${on === 'transmissao' ? '<div class="item"><div class="t"><b>Tração e câmbio</b><small>Dianteira, traseira ou 4x4; automático, sequencial ou manual. Sem custo.</small></div><button class="btn sm" data-act="trans">Escolher</button></div>' : ''}${partList(on, rows, s.open[on]) || (on === 'transmissao' ? '' : '<p>Este veículo não aceita peças deste grupo.</p>')}
      <p class="hint">Comprando pelo celular, na AutoPeças Online, a mesma peça sai 15% mais barata e chega em 45 segundos.</p>`;
  }
  tab_visual() {
    const v = this.v, M = this.mods(), all = Object.keys(VISUAL).filter((k) => fits(shopSpec(v), 'visual', k) && (k !== 'cage' || M.rollcage) && (k !== 'wingMat' || (M.spoiler && M.spoiler !== 5))); if (!all.length) return '<p>Este veículo não aceita peças de carroceria.</p>';
    const of = (k) => VISUAL_GROUP[k] || 'corpo', tabs = VISUAL_GROUPS.filter(([g]) => (g === 'kits' ? all.includes('frontBumper') : all.some((k) => of(k) === g))), on = tabs.some(([g]) => g === this.st.vgroup) ? this.st.vgroup : tabs[0][0], keys = all.filter((k) => of(k) === on);
    const wing = wingAdjust(M) ? `<div class="item"><div class="t"><b>Regulagem da asa</b><small>Mais ângulo segura mais em curva e tira velocidade</small>${field('Altura', range('wing:wingH', M.wingH || 0, -3, 5, 1, num(M.wingH || 0)))}${field('Ângulo', range('wing:wingA', M.wingA || 0, -2, 6, 1, num(M.wingA || 0)))}</div></div>` : '';
    const rows = on === 'kits' ? [] : keys.map((k) => [k, visualOptions(v.baseSpec, k, M)]).filter(([, L]) => L.length > 1).map(([k, L]) => this._row('visual', k, L, k === 'spoiler' ? wing : ''));
    return this._groups('vgroup', tabs, on, (q) => q.kind === 'visual' && of(q.key)) + (on === 'kits' ? this._kits(M) : partList(on, rows, this.st.open[on]));
  }
  /** Kits prontos: um toque põe o conjunto na prévia; dá para tirar ou trocar peça por peça antes de pagar. */
  _kits(M) {
    const v = this.v, sum = (L) => L.reduce((a, q) => a + (q.opt ? this.W.priceOf(v, 'visual', q.key, q.opt) : 0), 0), back = kitItems(v, null);
    return `<p class="hint">O conjunto entra na prévia. Antes de pagar, troque ou tire qualquer peça nas outras seções.</p>${KITS.map((k) => { const L = kitItems(v, k), fit = Object.keys(k.set).filter((x) => fits(shopSpec(v), 'visual', x)), on = fit.length && fit.every((x) => (M[x] || 0) === k.set[x] || !visualOptions(v.baseSpec, x, M).some((o) => o.id === k.set[x])), n = L.length; if (fit.filter((x) => visualOptions(v.baseSpec, x, v.mods).some((o) => o.id === k.set[x])).length < 3) return ''; /* conjunto que quase não serve neste carro */ return `<div class="item"><div class="t"><b>${k.label}</b><small>${k.desc}</small><small>${n ? `${n} ${n > 1 ? T('peças') : T('peça')} · ${T(this.pr(sum(L)))}` : 'Já está no carro'}</small></div><button class="btn sm ${on && n ? 'primary' : ''}" data-act="kit:${k.id}" ${n ? '' : 'disabled'} aria-pressed="${!!(on && n)}">${on && n ? 'Em prévia' : 'Ver no carro'}</button></div>`; }).join('')}
      ${back.length ? '<div class="item"><div class="t"><b>Original de fábrica</b><small>Tira os kits e devolve as peças originais, sem custo</small></div><button class="btn sm" data-act="kit:0">Voltar ao original</button></div>' : ''}`;
  }
  tab_pintura() {
    const s = this.st, v = this.v, M = this.mods(), col = this.color(), two = v.baseSpec.color2 != null || v.baseSpec.style === 'bus' || M.roof === 3, P = COSMETIC_PRICE, pr = (k) => `<small>${this.pr(P[k])}</small>`;
    const tone = (key, val, label) => field(label, `${swatches(`col:pattern:${key}`, DUO, val)}<div style="margin-top:8px">${customColor(`hex:pattern:${key}`, val)}</div>`), line = [2, 3, 4, 5, 8, 9, 10, 11, 12, 13].includes(M.pattern), pc = (x) => `${Math.round(x * 100)}%`;
    const on = s.pgroup, sec = {}; sec.cor = `<h3>Cor da carroceria ${pr('paint')}</h3>${PAINT_FAMILIES.map((f) => field(f.label, swatches('col:paint:color', f.colors, col))).join('')}<div style="margin-top:10px">${customColor('hex:paint:color', col)}</div><h3>Acabamento ${pr('finish')}</h3>${seg('cos:finish:finish', FINISHES.map((f) => [f.id, f.label]), M.finish)}
      ${M.finish === 8 && !M.pattern ? tone('patC', M.patC, 'Cor que aparece de lado') : ''}${two ? `<h3>Cor secundária ${pr('color2')}</h3>${customColor('hex:color2:color2', M.color2 ?? v.baseSpec.color2 ?? col)}` : ''}`;
    sec.desenho = `<h3>Desenho da pintura ${pr('pattern')}</h3>${seg('cos:pattern:pattern', PATTERNS.map((w) => [w.id, w.label]), M.pattern)}${M.pattern ? `${tone('patC', M.patC, 'Segunda cor')}${line ? tone('patL', M.patL, M.pattern === 12 ? 'Terceira cor' : 'Cor do filete') : ''}${field('Material da segunda cor', seg('cos:pattern:patM', PAT_MATS.map((w) => [w.id, w.label]), M.patM))}${field('Posição', range('pat:patO', M.patO, -1, 1, 0.05, pc(M.patO)))}${field('Largura', range('pat:patW', M.patW, 0.4, 2, 0.05, pc(M.patW)))}<p class="hint">Posição e largura não custam nada.</p>` : ''}
      ${DECALS ? `<h3>Envelopamento ${pr('wrap')}</h3>${seg('cos:wrap:wrap', WRAPS.map((w) => [w.id, w.label]), M.wrap)}${M.wrap ? `<div class="row2" style="margin-top:10px">${customColor('hex:wrap:wrapC1', M.wrapC1)}${customColor('hex:wrap:wrapC2', M.wrapC2)}</div>` : ''}` : ''}
`;
    sec.rodas = `<h3>Rodas ${pr('rimColor')}</h3>${swatches('col:rimColor:rimColor', [[0xc8ccd0, 'Prata'], [0x15171a, 'Preto'], [0xb08a3e, 'Dourado'], [0x8a5a35, 'Bronze'], [0xf2f2f2, 'Branco'], [0xc3161c, 'Vermelho'], [0x1b6fd1, 'Azul'], [0x9ad13c, 'Verde-limão']], M.rimColor)}<div style="margin-top:10px">${customColor('hex:rimColor:rimColor', M.rimColor)}</div>
      ${`<h3>Pinças de freio ${pr('caliper')}</h3>${swatches('col:caliper:caliper', [[0xb01818, 'Vermelho'], [0xffc51f, 'Amarelo'], [0x1b6fd1, 'Azul'], [0x15171a, 'Preto'], [0x3bb54a, 'Verde'], [0xf26a1b, 'Laranja']], M.caliper)}`}
`;
    sec.interior = `${`<h3>Bancos e detalhes ${pr('interior')}</h3>${swatches('col:interior:interior', [[0x1c1d20, 'Preto'], [0x8c1a1a, 'Vermelho'], [0x9a7448, 'Caramelo'], [0xd8d2c4, 'Creme'], [0x1b3a7a, 'Azul'], [0x4a4e55, 'Cinza']], M.interior)}`}
      <h3>Neon ${pr('neon')}</h3>${swatches('col:neon:neon', [[0, 'Sem neon'], [0x00e5ff, 'Ciano'], [0x2b5bff, 'Azul'], [0xb026ff, 'Roxo'], [0xff2bd6, 'Rosa'], [0xff2020, 'Vermelho'], [0x39ff14, 'Verde'], [0xffa200, 'Âmbar'], [0xffffff, 'Branco']], M.neon)}
`;
    sec.placa = `<h3>Placa ${pr('plate')}</h3><div class="row2"><input class="txt" type="text" maxlength="8" style="flex:1" data-in="plate" value="${esc(s.plate ?? v.plate)}" aria-label="Placa"><button class="btn sm" data-act="plate">Trocar placa</button></div><h3>Nome no emblema ${pr('badge')}</h3><div class="row2"><input class="txt" type="text" maxlength="14" style="flex:1" data-in="badge" value="${esc(s.badge ?? v.mods.badge ?? '')}" placeholder="${esc(v.baseSpec.name)}" aria-label="Emblema"><button class="btn sm" data-act="badge">Trocar emblema</button></div>`;
    return this._groups('pgroup', PAINT_GROUPS, on, (q) => q.kind === 'cos' && PAINT_GROUP[q.item]) + sec[on];
  }
  /** Aba guardada para uma versão futura: só aparece com DECALS ligado (Tuning.js). */
  tab_adesivos() {
    const s = this.st, v = this.v, L = v.mods.stickers || [], k = L[s.sel], n = (key, a, b, st, val, f) => range(`stk:${key}`, val, a, b, st, f(val)), pc = (x) => `${Math.round(x * 100)}%`;
    return `<h3>Colar um adesivo <small>${this.pr(COSMETIC_PRICE.sticker)} cada</small></h3>${field('Onde', seg('zone', STICKER_ZONES.map((z) => [z.id, z.label]), s.zone))}<div class="opts">${STICKERS.map((x) => `<button class="opt" data-act="addstk:${x.id}">${x.label}</button>`).join('')}</div>
      ${L.length ? `<h3>No carro (${L.length} de 12)</h3><div class="opts">${L.map((x, i) => `<button class="opt ${i === s.sel ? 'on' : ''}" data-act="selstk:${i}">${STICKERS.find((q) => q.id === x.id)?.label || x.id}<small>${STICKER_ZONES.find((z) => z.id === x.zone)?.label || ''}</small></button>`).join('')}</div>` : ''}
      ${k ? `<h3>Ajustar</h3>${['txt', 'num'].includes(k.id) ? field(k.id === 'num' ? 'Número' : 'Texto', `<input class="txt" type="text" maxlength="${k.id === 'num' ? 3 : 14}" data-in="stkt" value="${esc(k.t || '')}">`) : ''}${field('Posição', n('x', -1, 1, 0.02, k.x || 0, pc))}${field('Altura', n('y', -1, 1, 0.02, k.y || 0, pc))}${field('Tamanho', n('s', 0.3, 3, 0.05, k.s || 1, pc))}${field('Rotação', n('r', -180, 180, 5, k.r || 0, (x) => `${x}°`))}<div class="row2" style="margin:10px 0">${customColor('stkc:c', k.c ?? 0xffffff)}${customColor('stkc:c2', k.c2 ?? 0x111111)}</div><button class="btn sm danger" data-act="delstk">Tirar este adesivo</button><p class="hint">Mover, girar e recolorir não custa nada.</p>` : ''}`;
  }

  /** Família do motor que está no carro: é a que a lista abre primeiro. */
  _family() {
    const v = this.v, sw = v.mods.swap, B = { l3: 'l4', b4: 'l4', jz1: 'l6', jz2: 'l6', v8b: 'v8' }; if (sw) return SWAPS.find((x) => x.id === sw.id)?.fam || B[sw.block] || sw.block || 'l4';
    const c = v.baseSpec.cyl; return v.baseSpec.electric ? 'ev' : c < 6 ? 'l4' : c === 6 ? 'l6' : ENGINE_FAMILIES.some(([k]) => k === `v${c}`) ? `v${c}` : 'w16';
  }
  tab_motor() {
    const v = this.v, e = v.engine, el = v.spec.electric, sw = v.mods.swap, ok = !(v.baseSpec.electric || v.baseSpec.heavy), W = this.W, free = this.g.wallet.free, S = shopSpec(v), fam = this.st.fam || this._family();
    const cur = `<h3>${sw ? esc(sw.name) : 'Motor de fábrica'}</h3><p>${el ? 'Elétrico' : `${e.cyl} cilindros, ${INDUCTION[e.induction].label.toLowerCase()}${e.boost ? `, ${num(e.boost, 2)} bar` : ''}`}. ${e.cv} cv a ${num(e.cvRpm)} rpm, ${e.nm} Nm a ${num(e.nmRpm)} rpm, corte em ${num(e.redline)} rpm.</p>${sw ? '<button class="btn sm" data-act="restore">Voltar ao motor original (R$ 1.800)</button>' : ''}`;
    const ind = fits(S, 'part', 'induction') ? `<div style="margin-top:14px">${partList('troca', [this._row('part', 'induction', optionsFor(S, 'induction'))], this.st.open.troca)}</div>` : '';
    if (!ok) return `${cur}${ind}<p>Este veículo não aceita troca de motor.</p>`;
    const row = (x) => { const pr = Math.round((x.value * 1.05 + 1800) / 10) * 10, miss = this.g.wallet.missing(pr), on = sw?.id === x.id; return `<div class="item"><div class="t"><b>${x.name}</b><small>${x.electric ? `${toCv(x.kw)} cv, ${num(x.maxTorque)} Nm, ${x.battery} kWh, ${x.mass} kg` : `${toCv(x.kw)} cv, ${x.cyl} cil., ${num(x.redline)} rpm, ${x.mass} kg`}</small><small>${x.info}</small></div><button class="btn sm" data-act="swap:${x.id}" ${on || miss ? 'disabled' : ''}>${on ? 'Instalado' : miss ? `Faltam ${money(miss)}` : free ? 'Instalar' : money(pr)}</button></div>`; };
    return `${cur}${ind}<h3>Trocar o motor</h3>${seg('fam', ENGINE_FAMILIES, fam)}${SWAPS.filter((x) => x.fam === fam).map(row).join('')}
      <h3>Montar um motor do zero</h3><p>Escolha o bloco, compre cada peça na AutoPeças Online e aperte os parafusos na bancada.</p>${W.projects.map((p) => { const done = ENGINE_STEPS.filter((x) => p.installed[x.id] || p.skipped?.[x.id]).length; return `<div class="item"><div class="t"><b data-raw>${esc(p.name)}</b><small>${W.complete(p) ? 'Pronto para instalar' : `${done} de ${ENGINE_STEPS.length} etapas`}</small>${bar(done / ENGINE_STEPS.length)}</div><button class="btn sm primary" data-act="bench:${p.id}">Ir à bancada</button></div>`; }).join('')}
      <div class="opts">${Object.entries(BLOCKS).map(([k, b]) => { const pr = enginePartPrice(k, 'block', 'std'); return `<button class="opt ${this.g.wallet.missing(pr) ? 'poor' : ''}" data-act="block:${k}">${b.label}<small>${this.pr(pr)}</small></button>`; }).join('')}</div>`;
  }
  tab_reparo() {
    const v = this.v, d = v.damage, W = this.W, L = [['motor', 'Motor', d.engine, 'motor'], ['lataria', 'Lataria e vidros', d.body, 'geral'], ['direcao', 'Direção, suspensão e rodas', Math.max(d.steering, d.wheels), 'rodaD']], tot = W.repairPrice(v, 'tudo'), st = (x) => (x < 0.02 ? 'Perfeito' : x < 0.25 ? 'Desgaste leve' : x < 0.6 ? 'Precisa de conserto' : 'Muito danificado'), ph = v.phys;
    return `${L.map(([k, l, x]) => { const p = W.repairPrice(v, k), miss = this.g.wallet.missing(p); return `<div class="item"><div class="t"><b>${l}</b><small>${st(x)}</small>${bar(1 - x, x > 0.5 ? 'bad' : 'ok')}</div>${p ? `<button class="btn sm" data-act="fix:${k}" ${miss ? 'disabled' : ''}>${miss ? `Faltam ${money(miss)}` : `Consertar ${this.pr(p)}`}</button>` : '<small>Em ordem</small>'}</div>`; }).join('')}
      ${tot ? `<button class="btn primary block" style="margin-top:14px" data-act="fix:tudo" ${this.g.wallet.missing(tot) ? 'disabled' : ''}>Consertar tudo <b>${this.pr(tot)}</b></button>` : ''}
      <h3>Lavagem</h3>${field('Lavar o carro', `<button class="btn sm" data-act="wash" ${v.dirt < 0.03 ? 'disabled' : ''}>${v.dirt < 0.03 ? 'Já está limpo' : `Lavar ${this.pr(35)}`}</button>`, `Sujeira: ${Math.round(v.dirt * 100)}%`)}
      <h3>Inspeção de componentes</h3>${[['Óleo e arrefecimento', `${Math.round(ph ? ph.temp : v.temp)} °C`, 'motor'], ['Freios', ['Originais', 'Esportivos', 'Ventilados', 'Cerâmica'][v.mods.brakes], 'rodaD'], ['Pneus', PARTS.tires.options.find((o) => o.id === v.mods.tires)?.label, 'rodaD'], ['Suspensão', PARTS.suspension.options.find((o) => o.id === v.mods.suspension)?.label, 'lado'], ['Escapamento', PARTS.exhaust.options[v.mods.exhaust]?.label, 'escape'], ['Combustível', `${Math.round((v.fuel / v.spec.fuelCap) * 100)}%`, 'traseira'], ['Quilometragem', `${num(v.odo, 1)} km`, 'geral']].map(([a, b, f]) => field(a, `<span style="display:flex;gap:10px;align-items:center"><b>${b}</b><button class="btn sm" data-act="view:${f}">Ver</button></span>`)).join('')}`;
  }
  tab_ficha() {
    const v = this.v, b = perf(v.baseSpec, {}, {}), c = perf(v.baseSpec, v.mods, v.setup), row = (l, x, y, f, inv) => { const q = y - x; return `<tr><td>${l}</td><td>${f(x)}</td><td class="${Math.abs(q) > 1e-3 && (q > 0) !== !!inv ? 'best' : ''}">${f(y)}</td></tr>`; }, n = (d, u) => (x) => (x == null ? '—' : `${num(x, d)} ${u}`), D = { FWD: 'Dianteira', RWD: 'Traseira', AWD: 'Integral' }, G = { auto: 'Automático', seq: 'Sequencial', manual: 'Manual' };
    return `<p>${v.baseSpec.blurb || ''}</p><div class="cmpw"><table class="cmp"><tr><th></th><th>De fábrica</th><th>Agora</th></tr>${row('Potência', b.cv, c.cv, n(0, 'cv'))}${row('Torque', b.nm, c.nm, n(0, 'Nm'))}${row('Peso', b.mass, c.mass, n(0, 'kg'), true)}${row('0 a 100 km/h', b.t100, c.t100, n(1, 's'), true)}${row('0 a 200 km/h', b.t200, c.t200, n(1, 's'), true)}${row('400 m', b.q?.t, c.q?.t, n(1, 's'), true)}${row('Velocidade máxima', b.top, c.top, n(0, 'km/h'))}${row('Frenagem 100 a 0', b.stop, c.stop, n(1, 'm'), true)}${row('Aderência lateral', b.lat, c.lat, n(2, 'g'))}
      <tr><td>Tração</td><td>${D[v.baseSpec.drive]}</td><td>${D[v.spec.drive]}</td></tr><tr><td>Câmbio</td><td>${G[v.baseSpec.gearbox || 'auto']}, ${v.baseSpec.gears} m.</td><td>${G[v.spec.gearbox || 'auto']}, ${v.spec.gears} m.</td></tr></table></div><p class="hint">Medido na física do próprio jogo, com largada controlada. Peças instaladas: ${money(partsValue(v.baseSpec, v.mods))}.</p>`;
  }

  // -------------------------------------------------------------- bancada
  htmlBench() {
    const s = this.st, p = s.proj, W = this.W, n = W.nextStep(p), done = ENGINE_STEPS.filter((x) => p.installed[x.id]).length, fit = p.fitting && ENGINE_STEPS.find((x) => x.id === p.fitting), head = `<header class="sign"><h2 data-raw>${esc(p.name)}<small>${T('Bancada')}: ${done} / ${ENGINE_STEPS.length}</small></h2><button class="x" data-act="leave" aria-label="Sair da bancada">✕</button></header>`;
    let b = '';
    if (fit) { const tot = W.boltsOf(p, fit.id), k = p.bolts[fit.id] || 0; b = `<h3>${fit.label}</h3><p>Aperte os parafusos: segure o botão e solte na faixa verde.</p>${bar(k / tot, 'ok')}<p style="margin:8px 0">Parafuso ${Math.min(tot, k + 1)} de ${tot}</p><div class="torque"><i></i><b></b></div><button class="btn primary block torquebtn" data-act="noop" style="min-height:60px">Segure para apertar</button><button class="btn block sm" style="margin-top:8px" data-act="gun">Parafusadeira: apertar todos</button>`; }
    else if (n) {
      const S = W.stockFor(p, n.id), cnt = stepCount(n, p.block), inOrder = W.orders.filter((o) => o.items.some((i) => i.kind === 'engine' && i.block === p.block && i.step === n.id));
      b = `<h3>${n.label}${cnt > 1 ? ` <small>${cnt} unidades</small>` : ''}</h3><p>${n.info}</p>${n.id === 'charger' ? field('Tipo', seg('charger', [['turbo', 'Turbo'], ['biturbo', 'Biturbo'], ['quad', 'Quadriturbo'], ['super', 'Supercharger']], p.charger === 'na' ? 'turbo' : p.charger)) : ''}
        ${TIERS.map((t) => { const has = S.filter((x) => x.tier === t.id).length, pr = Math.round((enginePartPrice(p.block, n.id, t.id)) / 10) * 10, miss = this.g.wallet.missing(pr); return `<div class="item"><div class="t"><b>${t.label}</b><small>${has ? `${has} no estoque` : this.pr(pr)}</small></div>${has ? `<button class="btn sm primary" data-act="fit:${t.id}">Encaixar</button>` : `<button class="btn sm" data-act="order:${t.id}" ${miss ? 'disabled' : ''}>${miss ? `Faltam ${money(miss)}` : 'Comprar online'}</button>`}</div>`; }).join('')}
        ${inOrder.length ? `<p class="hint eta" data-raw>${this._eta(inOrder[0])}</p>` : ''}${n.optional ? '<button class="btn sm" style="margin-top:10px" data-act="skip">Montar sem esta peça</button>' : ''}`;
    } else { const r = W.result(p); b = `<h3>Motor pronto</h3><p>${toCv(r.kw)} cv, corte em ${num(r.redline)} rpm, ${INDUCTION[r.induction].label.toLowerCase()}${r.boost ? ` com ${num(r.boost, 2)} bar` : ''}, ${r.mass} kg.</p><div class="row2"><button class="btn" data-act="startengine">Dar partida</button><button class="btn primary" data-act="useproj" ${this.g.wallet.missing(1800) ? 'disabled' : ''}>Instalar no carro ${this.pr(1800)}</button></div>${field('Nome do motor', `<input class="txt" type="text" maxlength="24" data-in="pname" value="${esc(p.name)}">`)}`; }
    return `${head}<div class="pad">${b}<h3>Etapas</h3>${ENGINE_STEPS.map((x, i) => `<div class="log"><div><span>${i + 1}. ${x.label}</span><small>${p.installed[x.id] ? (TIERS.find((t) => t.id === p.tiers[x.id])?.label || 'Montado') : p.skipped?.[x.id] ? 'Sem' : n?.id === x.id ? 'Agora' : ''}</small></div></div>`).join('')}<button class="btn sm danger" style="margin-top:14px" data-act="scrap">Vender as peças deste motor</button></div>`;
  }
  _eta(o) { return `${T('Chega em')} ${Math.max(0, Math.ceil(o.left))} s`; }
  _enterBench(p) { this.cancel(); this.st.proj = p; const o = this.g.cam.orbit; this._orb = { min: o.min, max: o.max }; this.bench = new EngineBench(p); this.g.showroom.setBench(this.bench); this._camBench(); }
  _leaveBench() { this.st.proj = null; this.g.showroom.setBench(null); this.bench?.close(); this.bench = null; Object.assign(this.g.cam.orbit, this._orb || {}); this._look = null; this.g.showroom.view(this.g.showroom.viewId || 'geral'); this.g.syncStage(); }
  _camBench() { const f = this.bench.focus(); this.g.cam.orbit.min = 0.6; this.g.cam.focus(f); }

  /** Pressionar e soltar: o torque sobe; soltar no verde aperta o parafuso. */
  after() {
    if (document.getElementById('dyno')) requestAnimationFrame(() => this.setup.draw()); this._measure();
    const b = document.querySelector('.torquebtn'); if (!b) return; const needle = document.querySelector('.torque i'); let t0 = 0, raf = 0, k = 0, on = false; const p = this.st.proj;
    const loop = () => { k = Math.min(1, ((performance.now() - t0) / 1150) ** 1.25); needle.style.left = `${k * 100}%`; this.bench.spin(k); if (k >= 1) { end(); return; } raf = requestAnimationFrame(loop); };
    const start = (e) => { if (on) return; e.preventDefault(); on = true; t0 = performance.now(); this.g.audio.tool('ratchet'); loop(); };
    const end = () => { if (!on) return; on = false; cancelAnimationFrame(raf); this.bench?.spin(0); if (k >= 0.62 && k <= 0.86) { this.g.audio.tool('click'); const fin = this.W.tighten(p); this.bench.sync(); if (fin) { this.p.msg('Peça montada'); this._camBench(); } this.p.refresh(); } else { this.p.msg(k < 0.62 ? 'Frouxo: segure um pouco mais' : 'Passou do torque: solte antes', 'err'); needle.style.left = '0'; } };
    b.addEventListener('pointerdown', start); b.addEventListener('pointerup', end); b.addEventListener('pointerleave', end); b.addEventListener('pointercancel', end); b.addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'Enter') { if (!e.repeat) start(e); else e.preventDefault(); } }); b.addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); end(); } });
  }

  // ----------------------------------------------------------------- ações
  actions() {
    const W = () => this.W, s = () => this.st, v = () => this.v, re = () => this.p.refresh(), g = this.g;
    /** Muda um item de pintura. live = arrastando o seletor de cor: só atualiza o carro, sem refazer o painel. */
    const cos = (item, key, val, live) => {
      const id = `cos:${item}`, old = this.st.pend[id], patch = { ...(old?.patch || {}), [key]: val }, now = key === 'color' ? v().color : null; for (const k in patch) if (k === 'color' ? patch.color === now : same(patch[k], v().mods[k])) delete patch[k];
      if (!Object.keys(patch).length) { if (old) this.drop(id); } else { const q = { id, kind: 'cos', item, patch, price: COSMETIC_PRICE[item], label: T(NAME[item]) }; if (live) { this.st.pend[id] = q; this.showSoon(); return; } this.add(id, q); }
      re();
    }; this._cos = cos;
    return {
      noop: () => {}, trans: () => g.menus.drivetrain(this.v, () => re()), tab: (t) => { s().tab = t; if (!this.items.length || t === 'motor' || t === 'acerto') this.look(TAB_VIEW[t]); else this._look = null; re(); this.p.box.scrollTop = 0; }, view: (id) => { this._look = id; g.showroom.view(id); g.syncStage(); }, group: (x) => { s().group = x; re(); }, vgroup: (x) => { s().vgroup = x; re(); }, pgroup: (x) => { s().pgroup = x; re(); }, acc: (a) => { const [g0, k] = a.split(':'), was = this.p.box.querySelector(`[data-act="acc:${a}"]`)?.getAttribute('aria-expanded') === 'true'; s().open[g0] = was ? null : k; if (!was) this.look(FOCUS[k]); re(); reveal(this.p.box); }, kit: (id) => this._pickKit(id === '0' ? null : KITS.find((k) => k.id === id)), fam: (x) => { s().fam = x; re(); }, zone: (x) => { s().zone = x; this.look(ZONE_VIEW[x]); re(); },
      opt: (a) => {
        const [kind, key, raw] = a.split(':'), opt = isNaN(Number(raw)) ? raw : Number(raw), D = (kind === 'part' ? PARTS : VISUAL)[key], id = `${kind}:${key}`; if ((v().mods[key] || 0) === opt || s().pend[id]?.opt === opt) { this.drop(id); this.look(FOCUS[key]); re(); return; }
        const why = requirement(v(), key, opt, this.mods()); if (why) { this.p.msg(why, 'err'); return; }
        this.add(id, this._item(kind, key, opt)); re();
      },
      buy: () => this.buy(), cancel: () => { this.cancel(); re(); }, drop: (id) => { this.drop(id); re(); },
      col: (a) => { const [item, key, val] = a.split(':'); cos(item, key, Number(val)); }, cos: (a) => { const [item, key, val] = a.split(':'); cos(item, key, Number(val)); },
      plate: () => { const t = (s().plate ?? v().plate).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7); if (t.length < 3) { this.p.msg('A placa precisa de pelo menos 3 letras ou números', 'err'); return; } if (t === v().plate) { this.p.msg('Esta já é a placa do carro', 'err'); return; } this.p.result(W().cosmetic(v(), 'plate', { plate: t }, s().method), 'Placa nova instalada'); this.look('traseira'); this.show(); s().plate = undefined; re(); },
      badge: () => { const t = (s().badge ?? '').trim(); if (t === (v().mods.badge || '')) { this.p.msg('Digite um nome diferente', 'err'); return; } this.p.result(W().cosmetic(v(), 'badge', { badge: t }, s().method), 'Emblema trocado'); this.look('traseira'); this.show(); s().badge = undefined; re(); },
      addstk: (id) => { const L = v().mods.stickers || []; if (L.length >= 12) { this.p.msg('Limite de 12 adesivos', 'err'); return; } const k = { id, zone: s().zone, x: 0, y: 0, s: 1, r: 0, c: 0xffffff, c2: 0xc3161c, t: id === 'num' ? '23' : id === 'txt' ? 'WISETECH' : '' }; if (this.p.result(W().cosmetic(v(), 'sticker', { stickers: [...L, k] }, s().method), 'Adesivo colado')) s().sel = L.length; this.look(ZONE_VIEW[k.zone]); this.show(); re(); },
      selstk: (i) => { s().sel = Number(i); const z = v().mods.stickers[i]?.zone; this.look(ZONE_VIEW[z]); re(); }, delstk: () => { const L = v().mods.stickers.filter((_, i) => i !== s().sel); s().sel = -1; W().cosmetic(v(), 'sticker', { stickers: L }, s().method, true); this.show(); re(); },
      restore: () => { this.p.result(W().restoreEngine(v(), s().method), 'Motor original de volta'); this._unfit(); this.show(); re(); }, swap: (id) => { const e = SWAPS.find((x) => x.id === id); if (this.p.result(W().swap(v(), e, s().method), `${e.name} instalado`)) { g.audio.tool('impact'); this._look = null; this.look('motor'); s().setup = { ...v().setup }; this._unfit(); } this.show(); re(); },
      block: (k) => { const r = W().newProject(k, s().method); if (this.p.result(r, 'Bloco no cavalete')) this._enterBench(r.project); re(); }, bench: (id) => { this._enterBench(W().projects.find((p) => p.id === id)); re(); this.p.box.scrollTop = 0; }, leave: () => { this._leaveBench(); re(); },
      fit: (t) => { const p = s().proj, n = W().nextStep(p); if (this.p.result(W().fit(p, n.id, t), 'Peça no lugar')) { g.audio.tool('drop'); this.bench.sync(); this._camBench(); } re(); },
      order: (t) => { const p = s().proj, it = W().engineItem(p, W().nextStep(p).id, t), cart = W().cart; W().cart = [{ ...it, id: 'x' }]; const r = W().checkout(s().method); W().cart = cart; this.p.result(r, 'Pedido feito. A entrega chega na oficina.'); re(); },
      skip: () => { const p = s().proj; W().skip(p, W().nextStep(p).id); this.bench.sync(); this._camBench(); re(); }, gun: () => { const p = s().proj; g.audio.tool('impact'); while (p.fitting && !W().tighten(p)); this.bench.sync(); this._camBench(); this.p.msg('Todos apertados'); re(); },
      charger: (k) => { const p = s().proj; p.charger = k; this.g.showroom.setBench(null); this.bench.close(); this.bench = new EngineBench(p); this.g.showroom.setBench(this.bench); re(); }, startengine: () => { this.bench.start(); g.audio.tool('start'); this.p.msg('Funcionou de primeira!'); },
      useproj: () => { const p = s().proj, e = W().result(p); if (this.p.result(W().swap(v(), { ...e, custom: true }, s().method, p), 'Motor instalado no carro')) { this._leaveBench(); g.audio.tool('impact'); s().setup = { ...v().setup }; this._unfit(); this.show(); this.look('motor'); } re(); },
      scrap: () => g.ui.confirm({ title: 'Vender este motor?', text: 'As peças montadas são vendidas por metade do preço.', yes: 'Vender', danger: true, onYes: () => { const r = W().scrap(s().proj); this._leaveBench(); re(); this.p.msg(`${T('Vendido por')} ${money(r.value)}`, 'cash'); } }),
      fix: (k) => { this.p.result(W().repair(v(), k, s().method), 'Consertado'); g.audio.tool('impact'); this.show(); re(); }, wash: () => { this.p.result(W().wash(v(), s().method), 'Brilhando'); re(); },
    };
  }
  inputs() {
    const s = () => this.st, v = () => this.v, stk = (patch) => { v().mods.stickers = v().mods.stickers.map((k, i) => (i === s().sel ? { ...k, ...patch } : k)); this.showSoon(); };
    return {
      plate: (x) => { s().plate = x; }, badge: (x) => { s().badge = x; }, pname: (x) => { s().proj.name = x.trim() || s().proj.name; },
      hex: (x, a, f) => { const [item, key] = a.split(':'); this._cos(item, key, parseInt(x.slice(1), 16), !f); },
      wing: (x, k, f) => { const q = s().pend['visual:spoiler']; if (q) q.extra = { ...(q.extra || {}), [k]: x }; else v().mods = { ...v().mods, [k]: x }; if (f && !q) v().setMods(v().mods, v().setup); this.look('asa'); this.showSoon(); if (f) this.p.refresh(); return num(x); },
      pat: (x, k, f) => { const q = s().pend['cos:pattern']; if (q) q.patch[k] = x; else v().mods = { ...v().mods, [k]: x }; this.showSoon(); if (f) this.p.refresh(); return `${Math.round(x * 100)}%`; },
      stk: (x, k) => { stk({ [k]: x }); return k === 'r' ? `${x}°` : `${Math.round(x * 100)}%`; }, stkt: (x) => stk({ t: x }), stkc: (x, k, f) => { stk({ [k]: parseInt(x.slice(1), 16) }); if (f) this.p.refresh(); },
    };
  }

  /** Passada no dinamômetro: rodas giram e a curva é desenhada conforme o giro sobe. */
  _dyno() {
    if (this._dy) return; const v = this.v, e = resolve(v.baseSpec, this.mods(), this.st.setup).engine, t0 = performance.now(), D = 5200; this.look('rodaT');
    const step = () => { const k = Math.min(1, (performance.now() - t0) / D), rpm = 1200 + (e.redline - 1200) * k; this.dynoK = rpm / Math.max(...e.curve.map((p) => p.rpm)); this.g.showroom.fx = { wheels: 8 + 62 * k, lights: true }; this.g.audio.dyno(v, rpm, e, k < 1); const c = document.getElementById('dyno'); if (c) dyno(c, e, resolve(v.baseSpec, {}, {}).engine, this.dynoK); if (k < 1 && this.g.ui.stack.includes(this.p)) this._dy = requestAnimationFrame(step); else { this._stopDyno(); if (this.g.ui.stack.includes(this.p)) this.p.msg(`${e.cv} cv ${T('a')} ${num(e.cvRpm)} rpm. ${e.nm} Nm ${T('a')} ${num(e.nmRpm)} rpm`); } };
    this._dy = requestAnimationFrame(step);
  }
  _stopDyno() { if (this._dy) cancelAnimationFrame(this._dy); this._dy = null; this.dynoK = 1; this.g.audio.dyno(null); if (this.g.showroom.fx) this.g.showroom.fx = null; }
  /** Chamado a cada segundo: contagem da entrega e chegada de peças. */
  tick(arrived) { if (!this.p || !this.g.ui.stack.includes(this.p)) return; if (arrived) { this.p.refresh(); this.p.msg('Chegou uma entrega da AutoPeças'); return; } const e = this.p.box.querySelector('.eta'), p = this.st.proj; if (e && p) { const n = this.W.nextStep(p), o = this.W.orders.find((q) => q.items.some((i) => i.step === n?.id && i.block === p.block)); if (o) e.textContent = this._eta(o); } }
}
export { VIEWS };
