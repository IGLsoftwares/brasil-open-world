/**
 * Menus — carregamento, menu principal, pausa, configurações,
 * controles (com remapeamento e calibração de volante), tração e câmbio, créditos e posto.
 * Todos os botões executam ações reais; o Game fornece as operações.
 */
import { esc, money, num, seg, range, field } from './ui.js';
import { svg } from './icons.js';
import { T, LANGUAGES } from '../core/I18n.js';
import { QUALITY_PRESETS, STREET_LOOKS, DIFFICULTIES, Settings } from '../core/Settings.js';
import { ACTIONS, keyName } from '../core/Input.js';
import { MODES } from '../sim/CarPhysics.js';
import { WEATHER } from '../world/Environment.js';
import { DEVICE } from '../core/Device.js';
import { fits } from '../economy/Workshop.js';
import { FUEL_PRICE } from '../economy/Services.js';
import { CREDITS } from './credits.js';

export const LOGO = '<h1 class="logo" data-raw><span>Brasil</span><span class="y">Racing</span><span>World</span></h1>';
export const X = '<button class="x" data-act="close" aria-label="Fechar">✕</button>';
export const sign = (t, sub = '', extra = '') => `<header class="sign"><h2>${t}${sub ? `<small>${sub}</small>` : ''}</h2>${extra}${X}</header>`;
const YN = [[true, 'Sim'], [false, 'Não']], AUTO = [['auto', 'Auto'], [true, 'Sim'], [false, 'Não']];
const parse = (v) => (v === 'true' ? true : v === 'false' ? false : v !== '' && !isNaN(Number(v)) ? Number(v) : v);
/** Tração e câmbio que o jogador pode escolher em cada carro. */
export const DRIVES = {
  FWD: { label: 'Dianteira', desc: 'As rodas da frente puxam. Estável e fácil; acelerando na curva, abre a trajetória.' },
  RWD: { label: 'Traseira', desc: 'As rodas de trás empurram. Solta a traseira na saída de curva e é a melhor para drift.' },
  AWD: { label: '4x4', desc: 'Força nas quatro rodas. Larga melhor e segura mais na chuva e na terra.' },
};
export const BOXES = {
  auto: { label: 'Automático', desc: 'Troca as marchas sozinho e engata a ré quando você freia parado.' },
  seq: { label: 'Sequencial', desc: 'Você troca, uma marcha por vez e sem embreagem. Trocas rápidas.' },
  manual: { label: 'Manual', desc: 'Você troca, com tempo de embreagem. A embreagem pode ser automática ou sua.' },
};

export class Menus {
  constructor(game) { this.g = game; this.ui = game.ui; }

  // ---------------------------------------------------------- carregamento
  loading() {
    const el = document.createElement('div'); el.className = 'loading'; el.innerHTML = `${LOGO}<div class="road"><i></i></div><div class="m">Preparando…</div>`; this.ui.root.appendChild(el);
    return {
      set: (p, m) => { el.querySelector('.road i').style.width = `${Math.round(p * 100)}%`; if (m) el.querySelector('.m').textContent = T(m); },
      done: () => { el.style.opacity = 0; setTimeout(() => el.remove(), 650); },
      error: (m) => { const x = el.querySelector('.m'); x.textContent = T(m); x.classList.add('bad'); },
    };
  }

  // -------------------------------------------------------- menu principal
  /** `last`: resumo da partida salva ({ free, money, car }) ou null. O botão grande é sempre o próximo passo natural. */
  main(hasSave, last = null) {
    const g = this.g, it = (act, icon, label, sub, big) => `<button class="${big ? 'hm' : ''}" data-act="${act}" ${big ? 'data-first' : ''}>${svg(icon)}<span><b>${label}</b><small>${sub}</small></span></button>`;
    const novo = (big) => it('novo', big ? 'jogar' : 'novo', 'Novo jogo', 'Carreira com dinheiro contado ou modo Livre', big), was = last ? `<i>${last.free ? 'Livre' : 'Carreira'}</i><i data-raw>${esc(last.car)}</i>${last.free ? '' : `<i data-raw>${money(last.money)}</i>`}` : 'De onde você parou';
    return this.ui.open({
      cls: 'home', locked: true,
      html: () => `${LOGO}<nav>${hasSave ? it('cont', 'jogar', 'Continuar', was, true) : novo(true)}<div class="hg">${hasSave ? novo() : ''}${it('corrida', 'corrida', 'Corrida rápida', 'Escolha o carro e a pista e largue agora')}${it('expo', 'concessionaria', 'Exposição de carros', 'Veja cada modelo em 360° e abra o capô')}</div><div class="hs">${it('config', 'ajustes', 'Configurações', 'Gráficos, direção, controles, idioma')}${it('creditos', 'info', 'Créditos', 'Quem fez as texturas, sons e modelos livres')}</div></nav><div class="foot"><b>Criado por Luan, em parceria com a WiseTech.</b><span>Versão 0.15.1. O progresso fica salvo neste navegador.</span></div>`,
      on: {
        cont: () => g.continueGame(), expo: () => g.openExpo(), corrida: () => g.openQuickRace(),
        novo: () => this.newGame(hasSave), config: () => this.settings(), creditos: () => this.credits(),
      },
    });
  }
  newGame(hasSave) {
    this.ui.open({
      cls: 'dialog', html: () => `${sign('Novo jogo')}<div class="pad"><p>${hasSave ? 'A partida salva neste navegador será substituída quando a nova for salva.' : 'Escolha como quer jogar. Dá para mudar as ajudas de direção depois.'}</p><div class="cards" style="grid-template-columns:1fr"><button class="card" data-act="go:carreira" data-first><h4>Carreira</h4><small>R$ 2.500, a garagem já com carros e a cidade inteira. Ganhe dinheiro em corridas, drift e vendas.</small></button><button class="card" data-act="go:livre"><h4>Livre</h4><small>Tudo de graça: compre qualquer carro, monte qualquer motor.</small></button></div></div>`,
      on: { go: (m, p) => { p.destroy(); this.g.startGame(m); } },
    });
  }

  // ------------------------------------------------------- tração e câmbio
  /** Escolha por carro: muda na hora, vale na física e fica guardada nele. */
  drivetrain(v, onClose) {
    const g = this.g, S = Settings, B = v.baseSpec, can = fits(B, 'part', 'drive'), hand = () => v.boxMode(S.data.gearbox === 'auto'), touch = g.byTouch, up = touch ? '▲' : g.input.hint('shiftUp'), dn = touch ? '▼' : g.input.hint('shiftDown');
    const cards = (act, L, val, orig) => `<div class="cards three">${Object.entries(L).map(([k, x]) => `<button class="card ${val === k ? 'on' : ''}" data-act="${act}:${k}" aria-pressed="${val === k}"><h4>${x.label}</h4>${k === orig ? '<small><b>De fábrica</b></small>' : ''}<small>${x.desc}</small></button>`).join('')}</div>`;
    return this.ui.open({
      cls: 'dim wide', html: () => { const m = hand(); return `${sign('Tração e câmbio', v.spec.name)}<div class="pad"><h3>Tração</h3>${can ? cards('drive', DRIVES, v.spec.drive, B.drive) : '<p>Este veículo pesado não aceita outra tração.</p>'}<h3>Câmbio</h3>${v.spec.electric ? '<p>Carro elétrico tem uma marcha só: não há o que trocar.</p>' : `${cards('box', BOXES, m, B.gearbox || 'auto')}${m === 'manual' ? field('Embreagem', seg('clutch', [['auto', 'Automática'], ['sua', touch ? 'Botão na tela' : `${T('Tecla')} ${g.input.hint('clutch')}`]], S.data.autoClutch ? 'auto' : 'sua')) : ''}${m === 'auto' ? '' : `<p class="hint">${T('Subir marcha')}: ${up}. ${T('Reduzir marcha')}: ${dn}. ${T('Para dar ré, pare e reduza até R.')}</p>`}`}<button class="btn primary block" style="margin-top:14px" data-act="close" data-first>Pronto</button></div>`; },
      on: {
        drive: (k, p) => { v.setDrivetrain({ drive: k }); p.refresh(); p.msg(`${T('Tração')}: ${T(DRIVES[k].label)}`, 'ok'); }, box: (k, p) => { v.setDrivetrain({ box: k }); p.refresh(); p.msg(`${T('Câmbio')}: ${T(BOXES[k].label)}`, 'ok'); },
        clutch: (k, p) => { S.set('autoClutch', k === 'auto'); g.onSettingsChanged('autoClutch'); p.refresh(); },
      }, onClose,
    });
  }

  // ------------------------------------------------------------------ pausa
  pause() {
    const g = this.g, b = (act, l, first) => `<button class="btn block" style="margin-top:7px;text-align:left" data-act="${act}" ${first ? 'data-first' : ''}>${l}</button>`;
    return this.ui.open({
      cls: 'dim', html: () => `${sign('Pausado', g.wallet.free ? 'Modo Livre' : 'Modo Carreira')}<div class="pad"><button class="btn primary block" data-act="close" data-first>Continuar</button>${b('trans', 'Tração e câmbio')}${b('map', 'Mapa')}${b('phone', 'Celular: peças, corridas, veículos, banco')}${b('save', 'Salvar jogo')}${b('config', 'Configurações')}${b('keys', 'Controles')}${g.race?.active ? b('abandon', 'Abandonar corrida') : ''}${b('quit', 'Salvar e voltar ao menu')}</div>`,
      on: {
        trans: () => this.drivetrain(g.player.vehicle, () => {}), map: (_, p) => { p.destroy(); g.openMap(); }, phone: (_, p) => { p.destroy(); g.openPhone(); }, config: () => this.settings(), keys: () => this.settings('controles'),
        save: async (_, p) => { const r = await g.saveGame(); p.msg(r.ok ? 'Jogo salvo' : `Não foi possível salvar: ${r.error}`, r.ok ? 'ok' : 'err'); },
        abandon: (_, p) => { p.destroy(); g.race.abandon(); g.resume(); }, quit: async (_, p) => { await g.saveGame(); p.destroy(); g.showMainMenu(); },
      }, onClose: () => g.resume(),
    });
  }

  // ---------------------------------------------------------- configurações
  settings(tab = 'graficos') {
    const S = Settings, g = this.g, d = () => S.data, set = (k, v) => { S.set(k, v); g.onSettingsChanged(k); };
    const s = (k, o) => seg(`set:${k}`, o, S.get(k)), r = (k, a, b, st, fmt) => range(`r:${k}`, S.get(k), a, b, st, fmt(S.get(k))), pct = (v) => `${Math.round(v * 100)}%`;
    const FMT = { resolution: pct, mouseSensitivity: (v) => num(v, 1), textSize: pct, 'camera.fov': (v) => `${v}°`, 'steer.linearity': (v) => num(v, 1) }; const fmt = (k) => FMT[k] || pct;
    const rr = (k, a, b, st) => r(k, a, b, st, fmt(k));
    const TABS = { graficos: 'Gráficos', direcao: 'Direção', controles: 'Controles', camera: 'Câmera', som: 'Som', mundo: 'Mundo', acesso: 'Acessibilidade' };
    const body = {
      graficos: () => `${field('Qualidade', seg('qual', [['auto', 'Automática'], ...Object.entries(QUALITY_PRESETS).map(([k, p]) => [k, p.label])], d().qualityAuto ? 'auto' : d().quality), d().qualityAuto ? `${T('Escolhida para este aparelho')}: ${T(QUALITY_PRESETS[d().quality].label)}` : 'Automática escolhe pelo aparelho e corrige sozinha')}${field('Ajuste em tempo real', s('autoAdjust', YN), 'Se o FPS cair, reduz resolução, sombras, reflexos e trânsito por um tempo')}${field('Resolução interna', rr('resolution', 0.5, 1.5, 0.05), 'Diminua se o jogo travar')}${field('Distância de visão', rr('viewDistance', 0.5, 1.5, 0.05))}${field('Sombras', s('shadows', [['auto', 'Auto'], ['off', 'Sem'], ['simples', 'Simples'], ['nitidas', 'Nítidas']]))}${field('Limite de FPS', s('fpsLimit', [[0, 'Sem limite'], [30, '30'], [60, '60']]))}
        ${field('Reflexo das ruas', s('streets', Object.entries(STREET_LOOKS)), 'Espelho suave: a cidade aparece de leve no asfalto. Pede Média ou mais e pesa no FPS')}${field('Reflexo planar', s('effects.reflections', AUTO), 'O efeito mais pesado. Automático deixa desligado')}${field('Névoa e luz volumétrica', s('effects.volumetric', AUTO), 'Bem leve. Automático deixa desligado')}${field('Raios de sol', s('effects.rays', AUTO))}${field('Força das luzes', s('glow', [['suave', 'Suave'], ['media', 'Média'], ['forte', 'Forte']]), 'Clarão dos faróis, postes, lanternas e letreiros à noite')}${field('Brilho das luzes (bloom)', s('effects.bloom', AUTO))}${field('Tratamento de cor', s('effects.grade', AUTO), 'Mapeamento tonal, exposição que se adapta e sombras frias')}${field('Sombras de contato', s('effects.ao', AUTO), 'Escurece cantos e o chão embaixo do carro. Pede Média ou mais')}${field('Granulado de filme', s('effects.film', AUTO))}${field('Painel de desempenho', s('monitor', [['desligado', 'Sem'], ['fps', 'FPS'], ['completo', 'Completo']]), 'Tecla F3. Mostra memória e o que está limitando o jogo')}<p class="hint">Auto segue a qualidade escolhida. A suavização de bordas muda ao recarregar a página.</p>`,
      direcao: () => `<h3>Modo de condução</h3><div class="cards" style="grid-template-columns:1fr">${Object.entries(MODES).map(([k, m]) => `<button class="card ${d().driveMode === k ? 'on' : ''}" data-act="set:driveMode:${k}"><h4>${m.label}</h4><small>${m.desc}</small></button>`).join('')}</div>
        <h3>Ajudas (modo Racing)</h3>${field('Freio ABS', s('assists.abs', YN), 'Não deixa a roda travar')}${field('Controle de tração (TCS)', s('assists.tcs', YN))}${field('Controle de estabilidade (ESC)', s('assists.esc', YN))}${field('Frenagem assistida', s('assists.brake', YN), 'Freia sozinho antes de bater')}
        ${field('Trocas de marcha (padrão)', s('gearbox', [['auto', 'Automáticas'], ['carro', 'Conforme o carro']]), 'Vale para os carros em que você não escolheu o câmbio')}${field('Embreagem automática', s('autoClutch', YN), 'Vale para câmbio manual')}${field('Danos', s('damage', [['desligado', 'Sem'], ['leve', 'Leves'], ['realista', 'Realistas']]))}${field('Dificuldade das corridas', s('difficulty', Object.entries(DIFFICULTIES)))}${field('Unidade', s('units', [['kmh', 'km/h'], ['mph', 'mph']]))}`,
      controles: () => this._controls(d()),
      camera: () => `${field('Campo de visão', rr('camera.fov', 55, 95, 1))}${field('Distância', rr('camera.distance', 0.6, 1.8, 0.05))}${field('Altura', rr('camera.height', 0.4, 2, 0.05))}${field('Tremor', rr('camera.shake', 0, 1.5, 0.05), 'Batidas, velocidade e terreno')}${field('Movimento da câmera', rr('camera.motion', 0, 1.5, 0.05), 'Recuo na arrancada, mergulho na freada, olhar para a curva e lente que abre')}${field('Desfoque de velocidade', rr('camera.blur', 0, 1.5, 0.05), 'Risca o cenário em alta velocidade; o carro fica nítido. Pede Média ou mais')}${field('Volta para trás do carro', rr('camera.follow', 0, 2, 0.1), 'Zero deixa a câmera livre')}${field('Sensibilidade do mouse', rr('mouseSensitivity', 0.2, 3, 0.1))}${field('Inverter eixo vertical', s('invertY', YN))}`,
      som: () => `${field('Volume geral', rr('volume.master', 0, 1, 0.05))}${field('Veículos', rr('volume.vehicles', 0, 1, 0.05))}${field('Ambiente', rr('volume.ambient', 0, 1, 0.05))}${field('Rádio', rr('volume.radio', 0, 1, 0.05))}${field('Interface', rr('volume.ui', 0, 1, 0.05))}`,
      mundo: () => `${field('Clima', s('weather', [['auto', 'Dinâmico'], ...Object.entries(WEATHER).map(([k, w]) => [k, w.label])]))}${field('Trânsito', s('traffic', [['desligado', 'Sem'], ['baixo', 'Pouco'], ['medio', 'Médio'], ['alto', 'Muito'], ['muito', 'Horário de pico']]))}${field('Radares de velocidade', s('radars', [['multa', 'Com multa'], ['aviso', 'Só avisam'], ['desligado', 'Sem']]), 'A multa vale só no modo Carreira, fora de corridas')}${field('Ambientação', s('cityTime', [['noite', 'Noite'], ['ciclo', 'Dia e noite'], ['dia', 'Dia']]))}${field('Passagem do tempo', s('timeScale', [[0, 'Parada'], [1, 'Normal'], [4, 'Rápida']]))}${field('Minimapa', s('hud.minimap', YN))}${field('Painel do carro na tela', s('hud.dash', YN))}${field('Telemetria', s('hud.telemetry', YN), 'Aderência de cada pneu, forças e temperaturas')}`,
      acesso: () => `${field('Idioma', s('language', Object.entries(LANGUAGES)))}${field('Tamanho do texto', rr('textSize', 0.85, 1.4, 0.05))}${field('Legendas de sons', s('subtitles', YN), 'Descreve sirene, buzina, trovão e rádio')}${field('Dicas na tela', s('hud.tips', YN))}${field('Vibração', s('vibration', YN))}${field('Reduzir movimentos', s('reduceMotion', AUTO), 'Menos tremida e nenhum desfoque. Automático segue o aparelho')}<div class="row2" style="margin-top:16px"><button class="btn danger" data-act="reset">Restaurar configurações padrão</button></div>`,
    };
    const p = this.ui.open({
      cls: 'dim wide', state: { tab },
      html: (p) => `${sign('Configurações')}<div class="tabs" data-scroll="tabs">${Object.entries(TABS).map(([k, l]) => `<button data-act="tab:${k}" class="${p.state.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div class="pad">${body[p.state.tab]()}</div>`,
      on: {
        tab: (t, p) => { p.state.tab = t; p.refresh(); p.box.scrollTop = 0; },
        set: (a, p) => { const i = a.lastIndexOf(':'); set(a.slice(0, i), parse(a.slice(i + 1))); p.refresh(); },
        qual: (q, p) => { if (q === 'auto') { S.data.found = null; S.data.qualityAuto = true; set('quality', DEVICE.quality); } else { S.data.qualityAuto = false; set('quality', q); } p.refresh(); },
        key: (a, p, b) => { b.classList.add('wait'); b.textContent = T('Aperte…'); g.input.capture = (code) => { if (code) { const keys = { ...S.data.keys, [a]: [code] }; for (const k in ACTIONS) if (k !== a && this._sameCtx(k, a)) { const cur = keys[k] || ACTIONS[k].keys; if (cur.includes(code)) keys[k] = cur.filter((x) => x !== code); } S.set('keys', keys); g.input.applyKeys(); } p.refresh(); }; },
        keysreset: (_, p) => { S.set('keys', {}); g.input.applyKeys(); p.refresh(); p.msg('Teclas padrão de volta'); }, wheel: () => this.wheelSetup(), wheeloff: (_, p) => { S.set('wheel', null); p.refresh(); },
        reset: (_, p) => this.ui.confirm({ title: 'Restaurar o padrão?', text: 'Gráficos, controles, som e idioma voltam ao original. Sua partida não muda.', yes: 'Restaurar', onYes: () => { S.reset(); g.applyAllSettings(); p.refresh(); p.msg('Configurações restauradas'); } }),
      },
      input: { r: (v, k, final, p) => { if ((k === 'resolution' || k === 'viewDistance') && !final) return fmt(k)(v); set(k, v); if (k === 'textSize' && final) p.refresh(); return fmt(k)(v); } },
    });
    return p;
  }
  _sameCtx(a, b) { const x = ACTIONS[a].ctx, y = ACTIONS[b].ctx; return !x || !y || x === y; }
  _controls(d) {
    const S = Settings, pad = this.g.input.pad, row = (k) => { const c = d.keys[k] || ACTIONS[k].keys; return `<div class="field"><span>${ACTIONS[k].label}</span><button class="keycap" data-act="key:${k}">${c.length ? c.map(keyName).join(' / ') : '—'}</button></div>`; }, by = (f) => Object.keys(ACTIONS).filter(f).map(row).join('');
    return `<p class="hint" style="margin:0 0 10px">Toque numa tecla para trocar. Mouse: clique na tela para girar a câmera; a roda aproxima e afasta.</p><div class="keys"><h3>Dirigindo</h3>${by((k) => ACTIONS[k].ctx === 'drive')}<h3>Geral</h3>${by((k) => !ACTIONS[k].ctx)}</div><button class="btn sm" style="margin-top:10px" data-act="keysreset">Voltar às teclas padrão</button>
      <h3>Direção</h3>${field('Sensibilidade', range('r:steer.sensitivity', S.get('steer.sensitivity'), 0.4, 1.6, 0.05, `${Math.round(d.steer.sensitivity * 100)}%`))}${field('Zona morta', range('r:steer.deadzone', S.get('steer.deadzone'), 0, 0.3, 0.01, `${Math.round(d.steer.deadzone * 100)}%`))}${field('Curva do analógico', range('r:steer.linearity', S.get('steer.linearity'), 1, 2.5, 0.1, num(d.steer.linearity, 1)), 'Mais alto = mais suave no centro')}
      <h3>Teclado</h3>${field('Pedais no teclado', seg('set:pedals', [['progressivo', 'Progressivo'], ['imediato', 'Imediato']], d.pedals), 'Progressivo: um toque rápido na tecla vira meio pedal')}
      <h3>Toque</h3>${field('Botões na tela', seg('set:touchControls', [['auto', 'Auto'], ['sempre', 'Sempre'], ['nunca', 'Nunca']], d.touchControls))}${field('Direção no toque', seg('set:touchSteer', [['analogico', 'Alavanca'], ['botoes', 'Botões ◀ ▶']], d.touchSteer), 'Nos pedais: desça o dedo para aliviar; vá para o lado para trocar acelerador e freio; suba para o nitro ou o freio de mão')}
      <h3>Controle e volante</h3>${field(pad.on ? esc(pad.id.slice(0, 46)) : 'Nenhum controle detectado', `<button class="btn sm" data-act="wheel" ${pad.on ? '' : 'disabled'}>Configurar como volante</button>`, pad.on ? (d.wheel ? 'Usando como volante' : 'Usando como controle: gatilhos aceleram e freiam') : 'Conecte e aperte qualquer botão dele')}${d.wheel ? '<button class="btn sm" data-act="wheeloff">Voltar a usar como controle comum</button>' : ''}`;
  }

  /** Calibração do volante em passos: lê os eixos crus e guarda o mapeamento. */
  wheelSetup() {
    const g = this.g, steps = [['center', 'Gire o volante, pise em cada pedal uma vez e solte tudo no centro'], ['left', 'Gire o volante todo para a esquerda e segure'], ['throttle', 'Pise fundo no acelerador e segure'], ['brake', 'Pise fundo no freio e segure'], ['clutch', 'Pise na embreagem e segure (ou pule)']], W = { id: '', steer: null, throttle: null, brake: null, clutch: null, buttons: {} }; let i = 0, rest = null; const raw = () => g.input.pad.raw;
    const snap = () => { const p = raw(); return p ? { ax: [...p.axes], bt: p.buttons.map((b) => b.value) } : null; };
    const diff = (a, skip) => { let best = null, m = 0.35; const n = snap(); if (!n) return null; n.ax.forEach((v, k) => { const q = Math.abs(v - a.ax[k]); if (q > m && !skip.includes('a' + k)) { m = q; best = { axis: k, rest: a.ax[k], full: v }; } }); n.bt.forEach((v, k) => { const q = Math.abs(v - a.bt[k]); if (q > m) { m = q; best = { button: k, rest: a.bt[k], full: v }; } }); return best; };
    this.ui.open({
      cls: 'dialog', html: () => `${sign('Calibrar volante', `Passo ${i + 1} de ${steps.length}`)}<div class="pad"><p>${steps[i][1]}</p><div class="row2">${steps[i][0] === 'clutch' ? '<button class="btn" data-act="skip">Pular</button>' : ''}<button class="btn primary" data-act="next" data-first>Pronto</button></div></div>`,
      on: {
        skip: (_, p) => { p.o.on.save(null, p); },
        next: (_, p) => {
          if (!raw()) { p.msg('O volante foi desconectado', 'err'); return; } const st = steps[i][0], used = [W.steer, W.throttle, W.brake].filter(Boolean).map((x) => 'a' + x.axis);
          if (st === 'center') { rest = snap(); W.id = raw().id; } else { const x = diff(rest, used); if (!x) { p.msg('Não percebi movimento. Tente de novo.', 'err'); return; } if (st === 'left') { if (x.axis === undefined) { p.msg('Gire o volante, não os botões', 'err'); return; } W.steer = { axis: x.axis, center: x.rest, range: Math.max(0.2, Math.abs(x.full - x.rest)) * (x.full < x.rest ? 1 : -1) }; } else W[st] = x; }
          if (++i >= steps.length) p.o.on.save(null, p); else p.refresh();
        },
        save: (_, p) => { W.buttons = { shiftUp: 4, shiftDown: 5, handbrake: 0, camera: 3, nitro: 1, interact: 2 }; Settings.set('wheel', W); p.close(); this.ui.top?.refresh(); this.ui.top?.msg('Volante configurado'); },
      },
    });
  }

  credits() { this.ui.open({ cls: 'dim wide', html: () => `${sign('Créditos')}<div class="pad credits">${CREDITS.map((c) => `<h3>${c.t}</h3><ul>${c.l.map((x) => `<li>${x}</li>`).join('')}</ul>`).join('')}</div>` }); }

  // ------------------------------------------------------------ posto
  fuel(v, o) {
    const g = this.g, el = v.spec.electric, unit = el ? 'kWh' : 'L', price = el ? 1.9 : FUEL_PRICE, room = () => Math.max(0, v.spec.fuelCap - v.fuel), st = { l: Math.min(20, room()), m: 'banco' };
    this.ui.open({
      cls: 'dock', html: () => { const cost = st.l * price; return `${sign('Posto WiseTech', `${v.spec.name}, tanque ${num(v.fuel, 1)} de ${v.spec.fuelCap} ${unit}`)}<div class="pad">${`<div class="bar" style="height:12px;margin-bottom:16px"><i style="width:${(v.fuel / v.spec.fuelCap) * 100}%"></i></div>`}
        ${room() < 0.2 ? '<p>O tanque já está cheio.</p>' : `${field(`${T(el ? 'Energia' : 'Gasolina')}: ${money(price)} / ${unit}`, range('liters', st.l, 1, Math.max(1, Math.ceil(room())), 1, `${num(st.l)} ${unit}`))}<div class="row2" style="margin:12px 0"><button class="btn" data-act="q:10">10 ${unit}</button><button class="btn" data-act="q:20">20 ${unit}</button><button class="btn" data-act="q:999">Completar</button></div>${field('Pagar com', seg('m', [['banco', 'Cartão'], ['dinheiro', 'Dinheiro vivo']], st.m))}<button class="btn primary block" style="margin-top:14px" data-act="buy" data-first>Abastecer <b class="c">${money(cost)}</b></button>`}
        <h3>Serviços do posto</h3>${field('Lava-rápido', '<button class="btn sm" data-act="wash">Lavar R$ 35</button>', v.dirt < 0.03 ? 'O veículo está limpo' : `Sujeira: ${Math.round(v.dirt * 100)}%`)}${v.spec.nitro ? field('Garrafa de nitro', '<button class="btn sm" data-act="nos">Encher R$ 120</button>', v.phys ? `${Math.round((v.phys.nitro / v.phys.nitroMax) * 100)}% cheia` : '') : ''}</div>`; },
      input: { liters: (x, a, f, p) => { st.l = Math.min(x, room()); const c = p.box.querySelector('.c'); if (c) c.textContent = money(st.l * price); return `${num(st.l)} ${unit}`; } },
      on: { q: (a, p) => { st.l = Math.min(Number(a), room()); p.refresh(); }, m: (a, p) => { st.m = a; p.refresh(); }, buy: (_, p) => { p.result(o.onBuy(st.l, st.m, price), (r) => `${num(r.liters, 1)} ${unit} por ${money(r.cost)}`); st.l = Math.min(st.l, room()); p.refresh(); }, wash: (_, p) => { p.result(g.workshop.wash(v, 'banco'), 'Brilhando'); p.refresh(); }, nos: (_, p) => { p.result(o.onNitro(), 'Garrafa cheia'); p.refresh(); } },
      onClose: o.onClose,
    });
  }
}
