/**
 * SetupTab — aba "Acerto" da oficina: remap, câmbio, diferencial, freios, suspensão, rodas e aerodinâmica.
 * Tudo o que aparece aqui muda a simulação. O painel mostra o efeito antes de gravar, guarda acertos com nome
 * e esconde o que não existe no carro.
 */
import { esc, num, seg, range } from './ui.js';
import { T } from '../core/I18n.js';
import { dyno, dynoLegend } from './charts.js';
import { SETUP_FIELDS, SETUP_GROUPS, PRESETS, PARTS, setupLimits, setupOpen, defaultSetup, resolve, performanceCached } from '../vehicles/Tuning.js';

const REMAP = ['boost', 'boost1', 'boost2', 'ignition', 'afr', 'rev']; // o acerto pronto não mexe no remap do jogador
/** Vista do carro que combina com cada grupo de acertos. */
const LOOK = { cambio: 'lado', diferencial: 'baixo', freios: 'rodaD', chassi: 'lado', rodas: 'rodaD', aero: 'asa', remap: 'motor' };
const BACK = ['camberR', 'toeR', 'pressR'];
export const MAX_SETUPS = 8;

/** Compara dois acertos campo a campo (a ordem em que foram mexidos não conta). */
export const sameSetup = (a, b) => { const d = defaultSetup(); return SETUP_FIELDS.every((f) => (a?.[f.id] ?? d[f.id] ?? f.def ?? null) === (b?.[f.id] ?? d[f.id] ?? f.def ?? null)); };

export class SetupTab {
  constructor(ui) { this.ui = ui; }
  get st() { return this.ui.st; }
  get v() { return this.ui.v; }
  get dirty() { return !sameSetup(this.st.setup, this.v.setup); }

  /** O campo existe neste carro, com estas peças? */
  has(f, r) {
    const b = this.v.baseSpec, d = r.spec.drive, moto = b.style === 'moto', na = r.engine.induction === 'na';
    if (f.gear) return !b.electric && f.gear <= r.spec.gears;
    if (b.electric && f.group === 'remap') return ['throttleMap', 'tcsSlip'].includes(f.id);
    if (b.electric && ['gearTrim', 'launchRpm'].includes(f.id)) return false;
    if ((f.turbo || f.id === 'boost') && na) return false;
    if (['diffR', 'coast'].includes(f.id)) return d !== 'FWD' && !moto;
    if (f.id === 'diffF') return d !== 'RWD' && !moto;
    if (f.id === 'center') return d === 'AWD';
    if (moto && ['arbF', 'arbR', 'toeF', 'toeR', 'camberF', 'camberR'].includes(f.id)) return false;
    return true;
  }
  value(f, r, st = this.st.setup) { const x = r.setup[f.id] ?? (f.id === 'boost' ? r.engine.boost : f.def ?? 0); return f.id === 'boost' ? Math.min(setupLimits(f, r.spec.mods, this.v.baseSpec).max, st.boost ?? r.engine.boost) : x; }
  fmt(f, x, e) { if (f.id === 'rev') return `${num(e.redline)} rpm`; if (f.pct) return `${Math.round(x * 100)}%`; const d = f.step < 0.1 ? 2 : f.step < 1 ? 1 : 0; return `${f.min < 0 && x > 0 ? '+' : ''}${num(x, d)}${f.unit && f.unit.length < 4 ? ` ${f.unit}` : ''}`; }

  html() {
    const s = this.st, v = this.v, M = this.ui.mods(), r = resolve(v.baseSpec, M, s.setup), old = resolve(v.baseSpec, M, v.setup), e = r.engine, groups = SETUP_GROUPS.filter((g) => SETUP_FIELDS.some((f) => f.group === g.id && this.has(f, r)));
    if (!groups.some((g) => g.id === s.sgroup)) s.sgroup = groups[0].id;
    const F = SETUP_FIELDS.filter((f) => f.group === s.sgroup && this.has(f, r)), my = v.mods.setups || [];
    const warn = e.knock > 0.12 ? `<p class="bad">${e.knock > 0.5 ? 'Batida de pino forte: vai quebrar o motor em poucos minutos.' : 'Batida de pino leve: perde potência e desgasta o motor.'} ${T('Reduza a pressão, atrase o ponto ou enriqueça a mistura.')}</p>` : '';
    const row = (f) => {
      if (!setupOpen(f, M)) { const [k, n] = f.need; return `<div class="setf off"><div class="sl"><span>${f.label}</span><small>${T(PARTS[k].label)}: ${T(PARTS[k].options.find((o) => o.id === n).label)}</small></div><p>Instale esta peça na aba Desempenho para liberar.</p></div>`; }
      const L = setupLimits(f, M, v.baseSpec), x = this.value(f, r), was = this.value(f, old, v.setup), mv = Math.abs(x - was) > f.step * 0.4, lock = L.max - L.min < f.step * 0.5;
      return `<div class="setf"><div class="sl"><span>${f.label}</span>${mv ? `<button class="was" data-act="srev:${f.id}" title="${esc(T('Voltar ao valor gravado'))}">${T('gravado')} ${this.fmt(f, was, old.engine)}</button>` : ''}</div>${lock ? `<p>${T('Fixo com esta peça')}: <b>${this.fmt(f, x, e)}</b></p>` : `<div class="sc"><button class="stp" data-act="sadj:${f.id}:-1" aria-label="${esc(`${T('Diminuir')} ${T(f.label)}`)}" ${x <= L.min + 1e-6 ? 'disabled' : ''}>−</button>${range(`setup:${f.id}`, x, L.min, L.max, f.step, this.fmt(f, x, e)).replace(/aria-label="[^"]*"/, `aria-label="${esc(T(f.label))}"`)}<button class="stp" data-act="sadj:${f.id}:1" aria-label="${esc(`${T('Aumentar')} ${T(f.label)}`)}" ${x >= L.max - 1e-6 ? 'disabled' : ''}>+</button></div>`}${f.tip ? `<p>${f.tip}</p>` : ''}</div>`;
    };
    return `${this.ui.kpi()}${this.balance()}<h3>Acertos prontos</h3><div class="opts">${PRESETS.map((p) => `<button class="opt" data-act="preset:${p.id}">${p.label}<small>${p.info}</small></button>`).join('')}</div>
      <h3>Meus acertos</h3>${my.length ? `<div class="opts">${my.map((q, i) => `<span class="opt duo ${sameSetup(q.s, s.setup) ? 'on' : ''}"><button data-act="myload:${i}" data-raw>${esc(q.n)}</button><button class="del" data-act="mydel:${i}" aria-label="${esc(`${T('Apagar')} ${q.n}`)}">✕</button></span>`).join('')}</div>` : ''}
      <div class="row2 save"><input class="txt" type="text" maxlength="18" data-in="sname" value="${esc(s.sname ?? '')}" placeholder="Nome do acerto" aria-label="Nome do acerto"><button class="btn sm" data-act="mysave" ${my.length >= MAX_SETUPS ? 'disabled' : ''}>Guardar cópia</button></div>
      <h3>Ajuste fino</h3>${seg('sgroup', groups.map((x) => [x.id, x.label]), s.sgroup)}
      ${s.sgroup === 'remap' && !v.baseSpec.electric ? `<canvas class="chart" id="dyno"></canvas>${dynoLegend(e)}<div class="row2" style="margin-bottom:8px"><button class="btn sm" data-act="dyno">Medir no dinamômetro</button></div>${warn}${M.ecu ? '' : '<p class="hint">Com a central programável (aba Desempenho) as faixas ficam maiores.</p>'}` : ''}
      ${s.sgroup === 'chassi' && !(M.suspension > 1) && v.baseSpec.style !== 'moto' ? '<p class="hint">Suspensão rosca, de competição, rali ou a ar libera mais altura, cambagem e convergência.</p>' : ''}
      ${F.map(row).join('')}<button class="btn sm" style="margin-top:14px" data-act="setupreset">Voltar tudo ao padrão</button>`;
  }
  /** Barra fixa com o acerto que ainda não foi gravado. */
  bar() { return `<div class="buybar"><div><b>Acerto mudado</b><small>Gravar não custa nada</small></div><button class="btn sm" data-act="setupundo">Desfazer</button><button class="btn sm primary" data-act="setupsave">Gravar acerto</button></div>`; }
  /** Medido na física: para onde o carro escapa no limite da curva. */
  balance() {
    if (this.v.baseSpec.style === 'moto') return ''; const M = this.ui.mods(), b = this.v.baseSpec, now = performanceCached(b, M, this.st.setup), was = performanceCached(b, this.v.mods, this.v.setup), at = (x) => `${Math.max(3, Math.min(97, 50 - ((x.bal - 1.5) / 6) * 50)).toFixed(1)}%`;
    const word = !now ? '…' : now.bal > 4.2 ? 'Sai de frente' : now.bal > 2.2 ? 'Seguro, sai um pouco de frente' : now.bal > 0.4 ? 'Neutro' : now.bal > -1.2 ? 'Traseira solta' : 'Escapa de traseira';
    return `<div class="bal" id="bal"><div class="sl"><span>Equilíbrio em curva</span><b>${word}</b></div><div class="bt">${was ? `<i class="was" style="left:${at(was)}"></i>` : ''}${now ? `<i style="left:${at(now)}"></i>` : ''}</div><div class="sl"><small>Sai de frente</small><small data-raw>${now ? `${num(now.lat, 2)} g` : ''}</small><small>Sai de traseira</small></div></div>`;
  }

  draw() { const c = document.getElementById('dyno'); if (!c) return; const v = this.v; dyno(c, resolve(v.baseSpec, this.ui.mods(), this.st.setup).engine, resolve(v.baseSpec, {}, {}).engine, this.ui.dynoK ?? 1); }
  set(id, x) { this.st.setup = { ...this.st.setup, [id]: x }; }
  look(id) { const v = this.v, k = BACK.includes(id) ? 'rodaT' : ['camberF', 'toeF', 'pressure'].includes(id) ? 'rodaD' : null; if (k && v.baseSpec.style !== 'moto') this.ui.look(k); }

  actions() {
    const ui = this.ui, s = () => this.st, v = () => this.v, re = () => ui.p.refresh(), done = () => { ui.show(); re(); };
    const put = (set) => { const keep = {}; for (const k of REMAP) if (s().setup[k] != null) keep[k] = s().setup[k]; s().setup = { ...defaultSetup(), ...keep, ...set }; };
    const mine = (L) => { v().setMods({ ...v().mods, setups: L }, v().setup); ui.show(); };
    return {
      sgroup: (x) => { s().sgroup = x; if (LOOK[x]) ui.look(LOOK[x]); re(); },
      sadj: (a) => { const [id, d] = a.split(':'), f = SETUP_FIELDS.find((q) => q.id === id), M = ui.mods(), L = setupLimits(f, M, v().baseSpec), r = resolve(v().baseSpec, M, s().setup), x = this.value(f, r) + Number(d) * f.step; this.set(id, +Math.max(L.min, Math.min(L.max, Math.round(x / f.step) * f.step)).toFixed(3)); this.look(id); done(); },
      srev: (id) => { const x = v().setup[id]; if (x == null) { const { [id]: _, ...rest } = s().setup; void _; s().setup = { ...rest, [id]: defaultSetup()[id] }; } else this.set(id, x); done(); },
      preset: (id) => { const p = PRESETS.find((q) => q.id === id); put(p.set); done(); ui.p.msg(`${T('Acerto')} ${T(p.label)}: ${T('teste e grave se gostar')}`); },
      setupreset: () => { s().setup = defaultSetup(); done(); }, setupundo: () => { s().setup = { ...v().setup }; done(); },
      setupsave: () => { ui.W.applySetup(v(), { ...s().setup }); ui.show(); ui.p.msg('Acerto gravado'); re(); }, dyno: () => ui._dyno(),
      mysave: () => { const L = v().mods.setups || [], n = (s().sname || '').trim() || `${T('Acerto')} ${L.length + 1}`, i = L.findIndex((q) => q.n === n), q = { n, s: { ...s().setup } }; if (i < 0 && L.length >= MAX_SETUPS) { ui.p.msg('Limite de 8 acertos guardados', 'err'); return; } mine(i < 0 ? [...L, q] : L.map((o, k) => (k === i ? q : o))); s().sname = ''; ui.p.msg(i < 0 ? 'Acerto guardado' : 'Acerto atualizado'); re(); },
      myload: (i) => { const q = v().mods.setups[Number(i)]; if (!q) return; s().setup = { ...defaultSetup(), ...q.s }; done(); ui.p.msg(`${T('Acerto')} ${q.n}: ${T('teste e grave se gostar')}`); },
      mydel: (i) => { mine(v().mods.setups.filter((_, k) => k !== Number(i))); re(); },
    };
  }
  inputs() {
    return {
      sname: (x) => { this.st.sname = x; },
      setup: (x, id, f) => { const F = SETUP_FIELDS.find((q) => q.id === id); this.set(id, x); this.look(id); this.ui.showSoon(); if (f) this.ui.p.refresh(); else if (F.group === 'remap') this.draw(); return this.fmt(F, x, resolve(this.v.baseSpec, this.ui.mods(), this.st.setup).engine); },
    };
  }
}
