/**
 * Workshop — regras da oficina e da loja online:
 *  - instalar peças (do estoque, sem custo de peça, ou compradas na hora com mão de obra);
 *  - personalização visual, pintura, adesivos, placa e emblema;
 *  - acertos (remap, câmbio, freios, suspensão, aerodinâmica);
 *  - reparos e lavagem;
 *  - AutoPeças Online: carrinho → entrega em alguns segundos → estoque;
 *  - projetos de motor montados peça por peça e troca de motor (swap).
 */
import { DEFAULT_RIM } from '../vehicles/Wheels.js';
import { SHAPES } from '../vehicles/CarBody.js';
import { COMBUSTION, PARTS, VISUAL, COSMETIC_PRICE, partPrice, visualPrice, ENGINE_STEPS, enginePartPrice, stepCount, buildFromProject, SWAPS, BLOCKS, defaultMods, priceTier } from '../vehicles/Tuning.js';
import { KITS, KIT_KEYS, WING_ADJ } from '../vehicles/KitData.js';

export const LABOR = 1.12; // peça instalada na hora: +12% de mão de obra
export const ONLINE = 0.85; // na internet sai 15% mais barato
export const DELIVERY_SECONDS = 45;
const r10 = (v) => Math.round(v / 10) * 10;

/** Carros sem teto de chapa (teto de vidro ou capota recolhida): peça de teto não entra. */
const NO_ROOF = ['roadster', 'f458'];
/** Peças que não existem para certos tipos de veículo. */
const HEAVY = ['truck', 'bus'];
const NOT = {
  heavy: { parts: ['trans', 'drive', 'nitro', 'floor', 'steerKit', 'tireW', 'rollcage', 'hbrake'], visual: ['lampPod', 'flaps', 'roofScoop', 'skid', 'canards', 'wingMat', 'cage', 'frontBumper', 'rearBumper', 'skirts', 'hood', 'fenders', 'spoiler', 'roof', 'stance', 'rimSize', 'exhaustTip'] },
  electric: { parts: COMBUSTION, visual: ['exhaustTip'] },
  concept: { parts: [], visual: ['roof', 'stance', 'cage', 'lampPod', 'flaps', 'roofScoop', 'skid'] },
};
export function fits(spec, kind, key) {
  const k = kind === 'part' ? 'parts' : 'visual', st = spec.style;
  if ((HEAVY.includes(st) || spec.heavy) && NOT.heavy[k].includes(key)) return false;
  if (spec.electric && NOT.electric[k].includes(key)) return false;
  if (spec.model === 'concept' && NOT.concept[k].includes(key)) return false;
  if (['roof', 'roofScoop'].includes(key) && NO_ROOF.includes(st)) return false;
  if (key === 'skid' && spec.electric) return false; // sem cárter
  return true;
}
/** A ficha que a oficina usa para saber o que serve no carro: com o motor trocado, vale a aspiração (ou a bateria) do motor novo. */
export function shopSpec(v) { const e = v.mods.swap; return e ? { ...v.baseSpec, induction: e.induction, electric: !!e.electric } : v.baseSpec; }
/** Opções compatíveis de uma peça (remove a que o carro já traz de fábrica). */
export function optionsFor(spec, key) {
  let o = PARTS[key].options;
  if (key === 'drive') o = o.filter((x) => x.id !== spec.drive);
  if (key === 'gearbox') o = o.filter((x) => x.id !== spec.gearbox);
  if (key === 'induction') o = o.filter((x) => x.id !== (spec.induction || 'na'));
  return o;
}
const REAR_ENGINE = ['laferrari', 'kombi', 'fusca', 'f458', 'jesko', 'midus', 'rearcoupe', 'carrera', 'gt3rs', 'p1', 'chiron', 'amgone', 'huracan'];
/** Opções visuais que mudam alguma coisa neste carro: tira as que repetem o que ele já traz de fábrica. */
const DUAL = ['popit', 'trilha', 'faisca', 'bisao', 'bisao69', 'aguia', 'kazek', 'rotor', 'kaze'];
/** Carros de formato antigo, em que peça de carro moderno não assenta: aqui só entra o que serve. */
const ONLY = {
  fusca: { frontBumper: [0, 1, 4, 5], rearBumper: [0, 1, 2], skirts: [0, 1, 3, 7, 8], fenders: [0, 1, 2], hood: [0, 3], spoiler: [0, 34], canards: [0], lampPod: [0, 1, 3], wingMat: [0] },
  kombi: { frontBumper: [0, 1, 4, 5], rearBumper: [0, 1, 7], skirts: [0, 1, 3, 7, 8], fenders: [0, 1, 5], hood: [0], spoiler: [0, 34], canards: [0], lampPod: [0, 1, 3], wingMat: [0] },
};
export function visualOptions(spec, key, mods = {}) {
  const sh = SHAPES[spec.style] || {}, st = spec.style, hide = [], con = spec.model === 'concept', hero = !!spec.hero;
  const only = ONLY[st]?.[key]; if (only) return VISUAL[key].options.filter((o) => only.includes(o.id) || (mods[key] || 0) === o.id);
  if (key === 'rims' && !hero) hide.push(DEFAULT_RIM[st] || 1);
  if (key === 'spoiler') { if (con) hide.push(spec.id === 'zero' ? 4 : ['vortice'].includes(spec.id) ? -1 : 5); else if (!hero) { if (!sh.wing && !sh.roofSpoiler) hide.push(5); if (sh.wing === 1 || sh.roofSpoiler) hide.push(1); } }
  if (key === 'roof' && hero && ['f599', 'challenger', 'kombi'].includes(spec.style)) hide.push(3); // o teto já sai de fábrica na segunda cor
  if (key === 'roof' && ['m4', 'm6', 'gt3rs'].includes(st)) hide.push(1); // o teto já é de fibra de carbono
  if (key === 'hood' && st === 'gt3rs') hide.push(3); // o capô também
  if (key === 'roof' && ['ora', 'laferrari'].includes(st)) hide.push(2); // o teto já sai preto de fábrica
  if (key === 'hood' && spec.style === 'challenger') hide.push(1); // o capô original já tem a tomada de ar
  if (key === 'skirts' && !con && !hero && (sh.seats === 2 || sh.stripe)) hide.push(1);
  if (key === 'hood' && !con && !hero) { if (sh.scoop) hide.push(1); if (sh.vents) hide.push(2); }
  if (key === 'exhaustTip' && !hero && DUAL.includes(spec.id)) hide.push(1);
  if (con) { if (key === 'exhaustTip') hide.push(spec.id === 'saetta' ? 1 : spec.id === 'vortice' ? 3 : -1); if (key === 'hood') return VISUAL.hood.options.filter((x) => x.id === 0 || x.id === 3); }
  if (key === 'wingMat') { const s = mods.spoiler || 0; hide.push([1, 2, 30, 31, 34].includes(s) ? 1 : s === 32 ? 2 : 3); }
  // peças desta leva que não assentam em certas carrocerias
  if (con) { const ok = { spoiler: [31, 33, 35], skirts: [4, 6, 8], frontBumper: [6], exhaustTip: [8, 9, 10] }[key]; if (['frontBumper', 'rearBumper', 'skirts', 'fenders', 'spoiler', 'exhaustTip'].includes(key)) return VISUAL[key].options.filter((x) => (!hide.includes(x.id) && x.id < { frontBumper: 4, rearBumper: 4, skirts: 4, fenders: 3, spoiler: 30, exhaustTip: 8 }[key]) || ok?.includes(x.id) || (mods[key] || 0) === x.id); }
  if (key === 'spoiler') { if (['pickup', 'ram', 'raptor'].includes(st)) hide.push(30, 31, 32, 33, 34); else if (!hero && (sh.boxy || sh.wins === 3 || ['hatch', 'hothatch', 'van'].includes(st))) hide.push(30, 32, 35); if (NO_ROOF.includes(st)) hide.push(34); }
  if (key === 'exhaustTip' && REAR_ENGINE.includes(st)) hide.push(12); // motor atrás: não há escape saindo na frente
  if (key === 'lampPod' && NO_ROOF.includes(st)) hide.push(3);
  return VISUAL[key].options.filter((o) => !hide.includes(o.id) || (mods[key] || 0) === o.id);
}
/** O carro tem um aerofólio com altura e ângulo ajustáveis? */
export const wingAdjust = (mods) => WING_ADJ.includes(mods.spoiler);
/** O que um kit pronto põe neste carro: só o que serve nele e ainda não está lá. kit null = tudo de volta ao original. */
export function kitItems(v, kit) {
  const S = shopSpec(v), M = kit ? { ...v.mods, ...kit.set } : v.mods, set = kit ? kit.set : Object.fromEntries(KIT_KEYS.map((k) => [k, 0]));
  return Object.entries(set).filter(([k, o]) => fits(S, 'visual', k) && (v.mods[k] || 0) !== o && visualOptions(v.baseSpec, k, k === 'wingMat' ? M : v.mods).some((x) => x.id === o)).map(([key, opt]) => ({ key, opt }));
}
export { KITS, KIT_KEYS };
/** Motor/central exigem outra peça antes? Devolve o motivo ou null. mods: peças consideradas (inclui o que está em prévia). */
export function requirement(v, key, opt, mods = v.mods) {
  const m = mods, ind = m.induction || m.swap?.induction || v.baseSpec.induction || 'na', charged = ind !== 'na';
  if (['turboSize', 'intercooler', 'bov', 'antilag', 'turboCore'].includes(key) && opt && !charged) return 'Instale um turbo ou supercharger primeiro';
  if (['turboCore', 'antilag'].includes(key) && opt && ind === 'super') return 'Só funciona com turbo, não com supercharger';
  if (key === 'cage' && opt && !m.rollcage) return 'Instale a gaiola primeiro (aba Desempenho, Suspensão e peso)';
  if (key === 'wingMat' && opt && (!m.spoiler || m.spoiler === 5)) return 'Escolha um aerofólio primeiro';
  return null;
}

/** Efeitos em cadeia de uma troca: sem turbo não há peças de turbo; sem gaiola não há gaiola pintada. */
function settle(m) {
  if (m.induction === 'na') for (const k of ['turboSize', 'intercooler', 'turboCore', 'bov', 'antilag']) m[k] = 0;
  if (!m.rollcage) m.cage = 0; if (!m.spoiler || m.spoiler === 5) m.wingMat = 0; return m;
}
/** Peças do carro somadas às escolhas em prévia (list como em installAll). */
export function compose(v, list) { const m = { ...v.mods }; for (const q of list) if (q.kind === 'cos') { const { color, ...rest } = q.patch; void color; Object.assign(m, rest); } else Object.assign(m, { [q.key]: q.opt }, q.extra); return settle(m); }

export class Workshop {
  constructor(game) { this.game = game; this.stock = []; this.orders = []; this.projects = []; this.cart = []; }
  get wallet() { return this.game.wallet; }
  serialize() { return { stock: this.stock, orders: this.orders, projects: this.projects, cart: this.cart }; }
  restore(d) { this.stock = d?.stock || []; this.orders = d?.orders || []; this.projects = d?.projects || []; this.cart = d?.cart || []; }

  // ---------------------------------------------------------- peças
  /** Peça no estoque que serve neste carro. */
  inStock(v, key, opt) { return this.stock.find((s) => s.kind === 'part' && s.key === key && s.opt === opt && s.tier >= priceTier(v.baseSpec) - 0.01); }
  priceOf(v, kind, key, opt) { return kind === 'part' ? r10(partPrice(v.baseSpec, key, opt) * LABOR) : r10(visualPrice(key, opt)); }

  /**
   * Instala tudo o que está em prévia, na ordem certa (o turbo entra antes do que depende dele).
   * list: [{ kind: 'part'|'visual', key, opt } | { kind: 'cos', item, patch }]. Para no primeiro que falhar.
   */
  installAll(v, list, method) {
    const rank = (q) => (q.key === 'induction' ? 0 : q.key === 'rollcage' || q.key === 'spoiler' ? 1 : 2), done = []; let price = 0;
    for (const q of [...list].sort((x, y) => rank(x) - rank(y))) { const r = q.kind === 'cos' ? this.cosmetic(v, q.item, q.patch, method) : this.install(v, q.kind, q.key, q.opt, method, q.extra); if (!r.ok) return { ok: false, reason: r.reason, done, price, failed: q }; price += r.price || 0; done.push(q); }
    return { ok: true, done, price };
  }

  install(v, kind, key, opt, method, extra) {
    if (!v.owned) return { ok: false, reason: 'A oficina só mexe em veículos seus' };
    const table = kind === 'part' ? PARTS : VISUAL, def = table[key]; if (!def || !fits(shopSpec(v), kind, key)) return { ok: false, reason: 'Não serve neste veículo' };
    if ((v.mods[key] || 0) === opt) return { ok: false, reason: 'Já está instalado' };
    const req = requirement(v, key, opt); if (req) return { ok: false, reason: req };
    const label = def.options.find((o) => o.id === opt)?.label || '', s = kind === 'part' && opt ? this.inStock(v, key, opt) : null; let method2 = 'estoque', price = 0;
    if (s) this.stock.splice(this.stock.indexOf(s), 1);
    else if (opt) { price = this.priceOf(v, kind, key, opt); const r = this.wallet.pay(price, `Oficina do Jorge — ${def.label}: ${label}`, method); if (!r.ok) return r; method2 = r.method; }
    v.setMods(settle({ ...v.mods, [key]: opt, ...extra }));
    return { ok: true, price, label: `${def.label}: ${label}`, method: method2 };
  }

  /** Itens cosméticos: cor, acabamento, neon, adesivos… patch = campos alterados em mods. */
  cosmetic(v, item, patch, method, free = false) {
    if (!v.owned) return { ok: false, reason: 'A oficina só mexe em veículos seus' };
    const price = free ? 0 : COSMETIC_PRICE[item]; if (price === undefined) return { ok: false, reason: 'Serviço indisponível' };
    if (price) { const names = { paint: 'pintura', finish: 'acabamento', color2: 'segunda cor', rimColor: 'pintura das rodas', neon: 'neon', caliper: 'pinças', interior: 'interior', pattern: 'desenho da pintura', wrap: 'envelopamento', sticker: 'adesivo', badge: 'emblema', plate: 'placa' }; const r = this.wallet.pay(price, `Oficina do Jorge — ${names[item]}`, method); if (!r.ok) return r; }
    if (patch.color !== undefined) v.setColor(patch.color); else if (patch.plate !== undefined) v.setPlate(patch.plate); else v.setMods({ ...v.mods, ...patch });
    return { ok: true, price };
  }

  applySetup(v, setup) { v.setSetup(setup); return { ok: true }; }

  // ---------------------------------------------------------- reparo e lavagem
  repairPrice(v, what) {
    const d = v.damage, k = Math.sqrt(v.baseSpec.price / 60000) * 1000, p = { motor: d.engine * 4.2, lataria: d.body * 3.4 + v.model.dents.length * 0.06, direcao: Math.max(d.steering, d.wheels) * 1.6 };
    const sum = what === 'tudo' ? p.motor + p.lataria + p.direcao : p[what]; return sum < 0.004 ? 0 : Math.max(40, r10(sum * k));
  }
  repair(v, what, method) {
    const price = this.repairPrice(v, what); if (!price) return { ok: false, reason: 'Não há nada para consertar aqui' };
    const r = this.wallet.pay(price, `Oficina do Jorge — reparo (${what})`, method); if (!r.ok) return r;
    v.repair(what); return { ok: true, price };
  }
  wash(v, method) { if (v.dirt < 0.03) return { ok: false, reason: 'O veículo já está limpo' }; const r = this.wallet.pay(35, 'Lava-rápido', method); if (!r.ok) return r; v.wash(); return { ok: true, price: 35 }; }

  // ---------------------------------------------------------- AutoPeças Online
  /** Item de carrinho para uma peça de desempenho compatível com o carro. */
  partItem(v, key, opt) { const o = PARTS[key].options.find((x) => x.id === opt); return { kind: 'part', key, opt, tier: priceTier(v.baseSpec), label: `${PARTS[key].label}: ${o.label}`, sub: `Para ${v.baseSpec.name}`, price: r10(partPrice(v.baseSpec, key, opt) * ONLINE) }; }
  engineItem(proj, step, tier) {
    const s = ENGINE_STEPS.find((x) => x.id === step), t = { std: 'reposição', sport: 'esportiva', race: 'competição' }[tier];
    return { kind: 'engine', block: proj.block, step, tier, label: `${s.label} (${t})`, sub: `Motor ${BLOCKS[proj.block].label}${s.per === 'c' ? ` • ${stepCount(s, proj.block)} un.` : ''}`, price: enginePartPrice(proj.block, step, tier) };
  }
  addToCart(item) { this.cart.push({ ...item, id: `i${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}` }); }
  removeFromCart(id) { this.cart = this.cart.filter((c) => c.id !== id); }
  get cartTotal() { return this.cart.reduce((s, c) => s + c.price, 0); }
  checkout(method) {
    if (!this.cart.length) return { ok: false, reason: 'O carrinho está vazio' };
    const total = this.cartTotal, r = this.wallet.pay(total, `AutoPeças Online — ${this.cart.length} ${this.cart.length > 1 ? 'itens' : 'item'}`, method); if (!r.ok) return r;
    this.orders.push({ id: `AP${Math.floor(1e5 + Math.random() * 9e5)}`, items: this.cart, left: DELIVERY_SECONDS, total }); this.cart = [];
    return { ok: true, total };
  }
  /** Avança as entregas (tempo de jogo). Devolve os pedidos que chegaram. */
  tick(dt) {
    if (!this.orders.length) return null; let done = null;
    for (const o of this.orders) { o.left -= dt; if (o.left <= 0) { this.stock.push(...o.items); (done ||= []).push(o); } }
    if (done) this.orders = this.orders.filter((o) => o.left > 0);
    return done;
  }

  // ---------------------------------------------------------- motores
  newProject(block, method) {
    const B = BLOCKS[block]; if (!B) return { ok: false, reason: 'Bloco indisponível' };
    const price = enginePartPrice(block, 'block', 'std'), r = this.wallet.pay(price, `AutoPeças — bloco ${B.label}`, method); if (!r.ok) return r;
    const p = { id: Date.now().toString(36), name: `Projeto ${B.label}`, block, charger: 'turbo', tiers: { block: 'std' }, installed: { block: true }, bolts: {} };
    this.projects.push(p); return { ok: true, project: p, price };
  }
  /** Primeira etapa obrigatória que falta (a ordem importa). */
  nextStep(p) { return ENGINE_STEPS.find((s) => !p.installed[s.id] && !p.skipped?.[s.id]) || null; }
  stockFor(p, step) { return this.stock.filter((s) => s.kind === 'engine' && s.block === p.block && s.step === step); }
  /** Encaixa uma peça do estoque; os parafusos são apertados depois. */
  fit(p, step, tier) {
    const n = this.nextStep(p); if (!n || n.id !== step) return { ok: false, reason: `Antes disso, monte: ${n ? n.label : 'nada — motor completo'}` };
    const s = this.stock.find((x) => x.kind === 'engine' && x.block === p.block && x.step === step && x.tier === tier); if (!s) return { ok: false, reason: 'Você não tem esta peça. Compre na AutoPeças Online.' };
    this.stock.splice(this.stock.indexOf(s), 1); p.tiers[step] = tier; p.fitting = step; p.bolts[step] = 0;
    if (!this.boltsOf(p, step)) this.finishStep(p);
    return { ok: true };
  }
  boltsOf(p, step) { const s = ENGINE_STEPS.find((x) => x.id === step); return s.bolts * stepCount(s, p.block); }
  tighten(p) { const st = p.fitting; if (!st) return false; p.bolts[st]++; if (p.bolts[st] >= this.boltsOf(p, st)) { this.finishStep(p); return true; } return false; }
  finishStep(p) { p.installed[p.fitting] = true; p.fitting = null; }
  skip(p, step) { const s = ENGINE_STEPS.find((x) => x.id === step); if (!s?.optional) return { ok: false, reason: 'Esta peça é obrigatória' }; (p.skipped ||= {})[step] = true; if (step === 'charger') { p.charger = 'na'; p.skipped.cooler = true; } return { ok: true }; }
  complete(p) { return !this.nextStep(p) && !p.fitting; }
  result(p) { return buildFromProject(p); }
  scrap(p) { const m = buildFromProject(p), v = Math.round((m?.value || 0) * 0.5 / 10) * 10; this.projects = this.projects.filter((x) => x !== p); if (v > 0) this.wallet.receive(v, `Venda do ${p.name}`); return { ok: true, value: v }; }
  /** Troca o motor do carro pelo projeto pronto ou por um motor de catálogo. */
  swap(v, engine, method, project) {
    if (!v.owned) return { ok: false, reason: 'A oficina só mexe em veículos seus' };
    if (v.baseSpec.electric || v.baseSpec.heavy) return { ok: false, reason: 'Este veículo não aceita troca de motor' };
    const price = r10((project ? 1800 : engine.value * 1.05 + 1800)), r = this.wallet.pay(price, `Oficina do Jorge — troca de motor: ${engine.name}`, method); if (!r.ok) return r;
    if (project) this.projects = this.projects.filter((x) => x !== project);
    const old = v.mods.swap, tank = v.fuel / v.spec.fuelCap; if (old?.custom) this.projects.push(old.project);
    v.setMods({ ...v.mods, swap: { ...engine, project: project ? { ...project } : undefined }, induction: 0, turboSize: 0, ...(engine.induction === 'na' ? { intercooler: 0, turboCore: 0, bov: 0, antilag: 0 } : {}) }); v.damage.engine = 0;
    if (old?.electric || engine.electric) v.fuel = tank * v.spec.fuelCap; // tanque por bateria (ou o contrário): fica com a mesma carga
    return { ok: true, price };
  }
  restoreEngine(v, method) { if (!v.mods.swap) return { ok: false, reason: 'O motor já é o original' }; const r = this.wallet.pay(1800, 'Oficina do Jorge — motor original de volta', method); if (!r.ok) return r; const old = v.mods.swap, tank = v.fuel / v.spec.fuelCap; if (old.custom && old.project) this.projects.push(old.project); v.setMods({ ...v.mods, swap: null }); if (old.electric) v.fuel = tank * v.spec.fuelCap; return { ok: true }; }
}
export { SWAPS, defaultMods };
