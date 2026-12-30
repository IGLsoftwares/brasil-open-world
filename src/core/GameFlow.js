/**
 * GameFlow — telas e serviços do jogo: menu, novo jogo, corrida rápida, exposição, concessionária,
 * garagem, oficina, posto, celular, mapa, GPS e corridas. Misturado à classe Game para manter o
 * laço principal (Game.js) separado das telas.
 */
import { Settings, DIFFICULTIES } from './Settings.js';
import { SaveSystem } from '../save/SaveSystem.js';
import { T, locale, dec } from './I18n.js';
import { clamp } from './MathUtils.js';
import { MODES } from '../sim/CarPhysics.js';
import { VEHICLE_SPECS, DEALER_GROUPS } from '../vehicles/VehicleSpecs.js';
import { Wallet } from '../economy/Wallet.js';
import { MAIN_CAR } from '../economy/Dealership.js';
import { refuel } from '../economy/Services.js';
import { esc, money, seg, field } from '../interface/ui.js';
import { sign, DRIVES, BOXES } from '../interface/Menus.js';
import { fmtTime } from '../race/RaceManager.js';

const TOW = 180, NITRO_FILL = 120;

export const GameFlow = {
  // ------------------------------------------------------------------ menu e início
  async showMainMenu() {
    this.ui.closeAll(); if (this.showroom.active) this.showroom.close(); this.stage.show(false); this.race.cleanup(); if (this.quick) { this.quick = false; this.resetWorld(); } this._leaveVehicle(); this.state = 'menu'; this.hud.show(false); this.touch.setEnabled(false); this.input.exitPointerLock(); this.menus.main(await SaveSystem.hasSave(), await this._lastGame());
  },
  /** Resumo da partida salva para o botão Continuar: modo, carro e dinheiro. Só lê; se algo faltar, o botão fica sem o resumo. */
  async _lastGame() {
    try { const d = await SaveSystem.get('saves', 'slot1'), v = d?.vehicles?.find((q) => q.id === d.currentVehicle), spec = VEHICLE_SPECS[v?.type]; return spec ? { free: !!d.economy.free, money: d.economy.bank + d.economy.cash, car: spec.name } : null; } catch { return null; }
  },
  async continueGame() {
    this.audio.init(); const d = await SaveSystem.loadGame(); if (!d) { this.ui.confirm({ title: 'Não foi possível continuar', text: 'A partida salva está ausente ou corrompida. Comece um novo jogo.', no: '' }); return; } this.ui.closeAll(); this.loadState(d); this.startPlaying('De volta à Cidade WiseTech'); if (this._refund) { this.hud.toast(`${T('As motos saíram do jogo. O valor voltou para a sua conta')}: ${money(this._refund)}`, 'ok', 7000); this._refund = 0; } if (this._newCar) { const c = this._newCar; this._newCar = null; const N = { gtr: ['Seu Nissan GT-R', 'Seu carro novo chegou: um Nissan GT-R branco. Siga o GPS até a vaga.'], gol: ['Seu Gol quadrado', 'Seu carro novo chegou: um Gol GTI quadrado azul. Siga o GPS até a vaga.'], mustang: ['Seu Mustang GT', 'Seu carro novo chegou: um Mustang GT vermelho. Siga o GPS até a vaga.'], huracan: ['Seu Huracán', 'Seu carro novo chegou: um Huracán amarelo. Siga o GPS até a vaga.'], carrera: ['Seu 911 Carrera', 'Seu carro novo chegou: um 911 Carrera prata. Siga o GPS até a vaga.'], f599: ['Sua Ferrari 599 GTO', 'Seu carro novo chegou: uma Ferrari 599 GTO vermelha. Siga o GPS até a vaga.'] }[c.type]; this.setWaypoint(c.x, c.z, N[0]); this.hud.toast(c.n > 1 ? 'Chegaram carros novos para você. Siga o GPS até eles.' : N[1], 'ok', 7000); } else if (this._stored) { const G = this.layout.pois.find((q) => q.type === 'garagem'); this.setWaypoint(G.x, G.z, 'Sua garagem'); this.hud.toast(this._stored > 1 ? 'Chegaram carros novos na sua garagem. Siga o GPS até lá.' : 'Chegou um carro novo na sua garagem. Siga o GPS até lá.', 'ok', 7000); } this._stored = 0;
  },
  /** Jogo novo: começa direto ao volante do carro principal. */
  async startGame(mode) {
    this.audio.init(); this.ui.closeAll(); this.resetWorld(); this.wallet = this._newWallet(mode === 'livre'); this.hud.setMoney(this.wallet); this.enterVehicle(this.vehicles.byId(MAIN_CAR)); this.startPlaying('Bem-vindo à Cidade WiseTech. O GT-R é seu.'); await this.saveGame();
  },
  _newWallet(free) { const w = new Wallet(); w.free = !!free; return w; },
  openExpo() { this.audio.init(); this.ui.closeAll(); this.dealerUI.open({ expo: true, onClose: () => this.showMainMenu() }); this.syncStage(); },

  openQuickRace() {
    this.audio.init(); const q = this._quick || (this._quick = { ev: 'centro', car: 'gtr', hora: 'noite', drive: '', box: 'auto' }), E = () => this.race.events, groups = DEALER_GROUPS.filter((g) => !g.ids.every((id) => ['truck', 'bus'].includes(VEHICLE_SPECS[id].style)));
    this.ui.open({
      cls: 'dim wide', html: () => `${sign('Corrida rápida', 'Não altera sua partida salva')}<div class="pad"><h3>Prova</h3><div class="cards">${E().map((e) => `<button class="card ${q.ev === e.id ? 'on' : ''}" data-act="ev:${e.id}"><h4>${e.name}</h4><small>${e.desc}</small></button>`).join('')}</div><h3>Carro</h3><select class="txt" data-in="car" style="width:100%">${groups.map((g) => `<optgroup label="${esc(T(g.label))}">${g.ids.filter((id) => !['truck', 'bus'].includes(VEHICLE_SPECS[id].style)).map((id) => `<option value="${id}" ${q.car === id ? 'selected' : ''}>${esc(VEHICLE_SPECS[id].name)}</option>`).join('')}</optgroup>`).join('')}</select>
        <h3>Tração e câmbio</h3>${field('Tração', seg('drive', [['', 'Original'], ...Object.entries(DRIVES).map(([k, x]) => [k, x.label])], q.drive))}${VEHICLE_SPECS[q.car].electric ? '' : field('Câmbio', seg('box', Object.entries(BOXES).map(([k, x]) => [k, x.label]), q.box))}
        <h3>Condições</h3>${field('Modo de condução', seg('mode', Object.entries(MODES).map(([k, m]) => [k, m.label]), Settings.data.driveMode))}${field('Dificuldade', seg('dif', Object.entries(DIFFICULTIES), Settings.data.difficulty))}${field('Hora e clima', seg('hora', [['dia', 'Dia'], ['tarde', 'Fim de tarde'], ['noite', 'Noite'], ['chuva', 'Noite com chuva']], q.hora))}<button class="btn primary block" style="margin-top:16px" data-act="go" data-first>Largar</button></div>`,
      on: { ev: (x, p) => { q.ev = x; p.refresh(); }, mode: (x, p) => { Settings.set('driveMode', x); p.refresh(); }, dif: (x, p) => { Settings.set('difficulty', x); p.refresh(); }, hora: (x, p) => { q.hora = x; p.refresh(); }, drive: (x, p) => { q.drive = x; p.refresh(); }, box: (x, p) => { q.box = x; p.refresh(); }, go: () => this._startQuick(q) }, input: { car: (x, a, f, p) => { q.car = x; p.refresh(); } },
      onClose: () => { if (this.quick) this.showMainMenu(); },
    });
  },
  _startQuick(q) {
    this.ui.closeAll(); this.resetWorld(); this.quick = true; this.wallet = this._newWallet(true); this.env.minutes = { dia: 660, tarde: 1035, noite: 1290, chuva: 1290 }[q.hora]; this.env.fixed = true; this.env.setWeather(q.hora === 'chuva' ? 'chuva' : 'limpo', true); const s = VEHICLE_SPECS[q.car], v = this.vehicles.spawn(q.car, { x: this.layout.spawn.x + 4, z: this.layout.spawn.z, heading: 0, owned: true, fuel: s.fuelCap, dirt: 0, color: s.color ?? 0xc62828 }); v.setDrivetrain({ drive: q.drive || s.drive, box: q.box }); this.enterVehicle(v); this.startPlaying(); this._beginRace(q.ev, v);
  },

  // ------------------------------------------------------------------ pausa, mapa, celular
  pause() { if (this.state !== 'playing' || this.ui.isOpen) return; this.pausedAt = performance.now(); this._freeze(); this.menus.pause(); },
  /** Solta o mouse e os comandos ao abrir qualquer tela. */
  _freeze() { this._ignoreUnlock = true; this.input.exitPointerLock(); this.touch.setEnabled(false); this.input.keys.clear(); },
  /** Volta ao jogo quando a última tela fecha. */
  afterPanel() { if (this.state !== 'playing' || this.ui.isOpen) return; this.resume(); },
  resume() { if (this.state !== 'playing') return; this.ui.closeAll(); this.stage.show(this.showroom.active); this._applyTouch(); this.input.requestPointerLock(); this.input.endFrame(); this.clock.getDelta(); },
  openMap() { this._freeze(); this.bigMap.open(); },
  openPhone(app) { this._freeze(); this.phoneUI.open(app); },

  // ------------------------------------------------------------------ GPS
  setWaypoint(x, z, name = '') { this.map.waypoint = x === null ? null : { x, z, name }; this.map.gps = null; this.gpsText = ''; this.gpsT = 0; if (x === null || this.state !== 'playing') return; this._gps(9); if (!this.ui.isOpen) this.hud.toast(`${T('GPS')}: ${T(name) || T('destino marcado')}`, 'ok', 1800); },
  setWaypointRace(id) { const e = this.race.events.find((x) => x.id === id); this.setWaypoint(e.start.x, e.start.z, e.name); },
  _gps(dt) {
    const w = this.map.waypoint; if (!w || this.race.active) { this.gpsText = ''; return; } const p = this.player.pos, far = Math.hypot(w.x - p.x, w.z - p.z); if (far < 16) { this.hud.toast('Você chegou ao destino', 'ok'); this.setWaypoint(null); return; } this.gpsT -= dt; if (this.gpsT > 0) return; this.gpsT = 0.9; const r = this.graph.route(p.x, p.z, w.x, w.z); if (!r) { this.map.gps = null; this.gpsText = this._dist(far); return; } this.map.gps = r.pts;
    // próxima curva
    let d = 0, turn = ''; const P = [{ x: p.x, z: p.z }, ...r.pts]; for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z), m = Math.hypot(c.x - b.x, c.z - b.z); d += l; if (l < 4 || m < 4) continue; const cr = ((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x)) / (l * m); if (Math.abs(cr) > 0.55) { turn = `${T(cr > 0 ? 'Direita' : 'Esquerda')} ${T('em')} ${this._dist(d)}`; break; } } this.gpsText = turn || `${T('Siga')} ${this._dist(r.len)}`; this.gpsLen = r.len;
  },
  _dist(m) { if (Settings.data.units === 'mph') { const mi = m / 1609; return mi < 0.2 ? `${Math.round((m * 3.281) / 50) * 50} ft` : `${mi.toFixed(1)} mi`; } return m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`; },

  // ------------------------------------------------------------------ corridas
  startRace(id, { travel } = {}) {
    const pl = this.player; let v = pl.vehicle; if (this.race.active) { this.hud.toast('Termine a corrida atual primeiro', 'err'); return this.resume(); } if (travel && ['truck', 'bus'].includes(v.baseSpec.style)) v = this.vehicles.vehicles.filter((q) => q.owned && !q.testDrive && !['truck', 'bus'].includes(q.baseSpec.style)).sort((a, b) => a.pos.distanceTo(pl.pos) - b.pos.distanceTo(pl.pos))[0] || v; if (['truck', 'bus'].includes(v.baseSpec.style)) { this.hud.toast('Caminhão e ônibus não correm. Use outro veículo.', 'err'); return this.resume(); }
    if (pl.vehicle !== v) this.switchCar(v); this.resume(); this._beginRace(id, v);
  },
  _beginRace(id, v) { this.setWaypoint(null); const e = this.race.start(id, v); this.fx.clear(); this.raceEnd = null; this.hud.toast(e.name, '', 2600); if (Settings.data.hud.tips && !e.tree && !v.spec.electric) this.hud.toast(this.touch.enabled ? 'Toque em Launch para armar a largada; acelere no verde' : `${this.input.hint('launch')}: ${T('arma o launch control; acelere no verde')}`, '', 3600); if (Settings.data.hud.tips && e.dur) this.hud.toast('Quando o tanque baixar, entre nos boxes à esquerda, no fim da volta', '', 5200); },
  _raceEvent(ev) { if (ev.type === 'final') this.hud.toast('Última volta', 'ok', 3000); else if (ev.type === 'lap') this.hud.toast(`${T('Volta em')} ${fmtTime(ev.time)}`, 'ok'); else if (ev.type === 'finish') { this.audio.ui(ev.prize ? 'cash' : 'ok'); this.raceEnd = { t: 1.4, ev }; } },
  _raceResult(r) {
    this._freeze(); const e = r.event, again = () => { this.race.cleanup(); this._beginRace(e.id, this.player.vehicle); }, out = () => { this.race.cleanup(); if (this.quick) this.showMainMenu(); else this.resume(); };
    this.ui.open({
      cls: 'dialog', html: () => `${sign(r.text, e.name)}<div class="pad"><div class="kpi" style="grid-template-columns:repeat(${r.best ? 3 : 2},1fr)">${e.kind === 'drift' ? `<div><b data-raw>${Math.round(r.score).toLocaleString(locale())}</b><small>pontos</small></div>` : e.kind === 'endurance' ? `<div><b data-raw>${dec(r.dist / 1000, 1)} km</b><small>distância</small></div>` : `<div><b data-raw>${e.tree ? `${dec(r.time, 3)} s` : fmtTime(r.time)}</b><small>tempo</small></div>`}${r.best ? `<div><b data-raw>${fmtTime(r.best)}</b><small>melhor volta</small></div>` : ''}<div><b data-raw>${this.wallet.free ? '—' : money(r.prize)}</b><small>prêmio</small></div></div>${r.record ? '<p><b>Novo recorde pessoal.</b></p>' : ''}${r.rows ? `<div class="log">${r.rows.map(([a, b]) => `<div><span>${a}</span><b data-raw>${b}</b></div>`).join('')}</div>` : ''}${r.table.length > 1 ? `<div class="log">${r.table.map((q, i) => `<div><span data-raw>${i + 1}. ${q.me ? `<b>${T(q.name)}</b>` : esc(q.name)}, ${esc(q.car)}</span><b data-raw>${q.txt || (q.time ? fmtTime(q.time) : '—')}</b></div>`).join('')}</div>` : ''}<div class="row2" style="margin-top:14px"><button class="btn" data-act="again">Correr de novo</button><button class="btn primary" data-act="ok" data-first>${this.quick ? 'Menu principal' : 'Continuar'}</button></div>${this.quick ? '<button class="btn block" style="margin-top:8px" data-act="other">Outra corrida</button>' : ''}</div>`,
      on: { again: (_, p) => { p.destroy(); again(); this.resume(); }, ok: (_, p) => { p.destroy(); out(); }, other: (_, p) => { p.destroy(); this.race.cleanup(); this.openQuickRace(); } }, onClose: out,
    }); if (!this.quick) this.saveGame();
  },

  // ------------------------------------------------------------------ vitrine 360°
  /** Centraliza o carro na área que o painel deixa livre. */
  fitStage(p) { this._stagePanel = p; this._freeze(); requestAnimationFrame(() => this._fit()); this.syncStage(); },
  _fit() { const p = this._stagePanel; if (!p || !this.ui.stack.includes(p) || !this.cam.orbit) return; const r = p.box.getBoundingClientRect(), side = r.height > innerHeight * 0.7 && r.width < innerWidth * 0.75; const bar = this.stage?.el.querySelector('.sv'), bh = bar?.offsetHeight ? bar.offsetHeight + 16 : 0; if (side) this.cam.setInset(r.left + r.right > innerWidth ? r.width / innerWidth : -r.width / innerWidth, bh / innerHeight); else this.cam.setInset(0, (r.height + bh) / innerHeight); },
  syncStage() { this.stage.show(this.showroom.active); },

  // ------------------------------------------------------------------ concessionária, garagem, oficina
  openDealer(poi) {
    this._freeze(); this.dealerUI.open({
      onBuy: (id, color, method) => { const r = this.dealer.buy(id, color, method, poi.spawn); if (r.ok) this._bought = r.vehicle; return r; }, onClose: () => { this.stage.show(false); const v = this._bought; this._bought = null; this.resume(); if (v) this.switchCar(v); this.saveGame(); },
      onTest: (id, color) => this._startTest(id, color, poi),
    });
  },
  _startTest(id, color, poi) { const v = this.dealer.startTestDrive(id, color, poi.spawn), old = this.player.vehicle; if (!old.testDrive) this._before = old; this._bought = null; this.stage.show(false); this.enterVehicle(v); if (old.testDrive) this.vehicles.remove(old); this.resume(); this.hud.toast(`${T('Test-drive')}: ${v.spec.name}`, 'ok'); },
  /** Fim do test-drive: o carro volta para a loja e o jogador para o carro em que chegou. */
  _endTestDrive(v) { if (this.race.active) this.race.cleanup(); const b = this._before; if (b && this.vehicles.vehicles.includes(b)) this.enterVehicle(b); else { this._leaveVehicle(); this._ensureCar(); } this._returnTest(v); this.cam.snap(true); this.hud.toast('Fim do test-drive. O carro está à venda no salão.', 'ok', 3800); },
  _returnTest(v) { this.vehicles.remove(v); this._before = null; this.hud.setTimer(null); },
  openGarage(poi, near) {
    let last = null; const show = (sel) => { this._freeze(); this.garageUI.open({
      near, sel, lot: poi.lot && {
        size: poi.lot.length, free: () => this.dealer.lotFree(poi.lot).length, cars: () => this.dealer.lotCars(poi.lot).length,
        park: (d) => (this.dealer.lotFree(poi.lot).length ? this.dealer.retrieve(d, poi.spawn, poi.lot) : { ok: false, reason: 'Todas as vagas estão ocupadas' }),
        fill: () => { let n = 0; while (this.garage.length && this.dealer.lotFree(poi.lot).length) { if (!this.dealer.retrieve(this.garage[0], poi.spawn, poi.lot).ok) break; n++; } return n; },
        clear: () => { let n = 0; for (const v of this.dealer.lotCars(poi.lot)) if (this.dealer.store(v).ok) n++; return n; },
      }, onShop: () => shop(), onStore: () => { const car = near, mine = this.player.vehicle === car; if (mine) this._leaveVehicle(); const r = this.dealer.store(car); if (r.ok) { this.garageUI.o.near = near = null; last = this.garage[this.garage.length - 1]; } else if (mine) this.enterVehicle(car); return r; },
      onRetrieve: (d) => { const r = this.dealer.retrieve(d, poi.spawn, poi.lot); this.stage.show(false); this.resume(); if (r.ok) { this.switchCar(r.vehicle); this.saveGame(); } return r; },
      // guardou e fechou sem escolher outro: sai com o mesmo
      onClose: () => { this.stage.show(false); if (!this.player.vehicle) back(); this.saveGame(); this.resume(); },
    }); };
    // sem carro na rua: volta para o que foi guardado agora, para outro da coleção ou para o mais perto
    const back = () => { const d = this.garage.includes(last) ? last : this.garage[0]; if (d) this.enterVehicle(this.dealer.retrieve(d, poi.spawn, poi.lot).vehicle); else this._ensureCar(); };
    // a concessionária dentro da garagem: a compra entra na coleção; fechar a loja volta para a garagem
    const shop = () => { let got = null; this._freeze(); this.dealerUI.open({
      garage: true, onBuy: (id, color, method) => { const r = this.dealer.buyStored(id, color, method); if (r.ok) { got = r.data.id; this.saveGame(); } return r; }, onClose: () => show(got || last?.id),
      onTest: (id, color) => { if (!this.player.vehicle) back(); this._startTest(id, color, poi); },
    }); };
    show();
  },
  openWorkshop(v, tab) { this._freeze(); this.workshopUI.open(v, { tab, onClose: () => { this.stage.show(false); this.audio.setEngineTimbre(v.spec.voice, v.spec.redline, v.mods.exhaust); this.cam.yaw = v.heading; this.saveGame(); this.resume(); } }); },

  // ------------------------------------------------------------------ posto
  openFuel(v) {
    this._freeze(); this._orbitAt(v.pos.x, v.groundY + v.spec.H * 0.45, v.pos.z, v.heading + 0.8, v.spec.L + 3); const p = this.menus.fuel(v, {
      onBuy: (l, m) => { const r = refuel(this.wallet, v, l, m); if (r.ok) this.audio.tool('click'); return r; }, onNitro: () => { if (!v.phys || !v.phys.nitroMax) return { ok: false, reason: 'Este veículo não tem nitro' }; if (v.phys.nitro >= v.phys.nitroMax - 0.05) return { ok: false, reason: 'A garrafa já está cheia' }; const r = this.wallet.pay(NITRO_FILL, 'Posto WiseTech — nitro', 'banco'); if (r.ok) v.phys.nitro = v.phys.nitroMax; return { ...r, cost: NITRO_FILL }; }, onClose: () => this._endOrbit(),
    }); this.fitStage(p || this.ui.top);
  },
  /** Balcão da Base da Polícia: multas de radar. */
  openPolice(v) {
    this._freeze(); this._orbitAt(v.pos.x, v.groundY + v.spec.H * 0.45, v.pos.z, v.heading + 0.8, v.spec.L + 3); const p = this.policeUI.open({ onClose: () => { this._endOrbit(); this.saveGame(); }, onMap: () => { this.cam.endOrbit(); this.openMap(); } }); this.fitStage(p);
  },
  _orbitAt(x, y, z, yaw, dist) { this.cam.startOrbit({ target: [x, y, z], yaw, pitch: 0.12, dist, min: 1.6, max: 9, auto: false, floor: y - 0.6 }); },
  _endOrbit() { this.cam.endOrbit(); this.resume(); },

  /** Guincho: traz outro carro para o seu lado ou, no carro que você dirige, leva até o posto mais próximo. */
  towVehicle(v) {
    if (!v) return { ok: false, reason: 'Veículo não encontrado' }; const mine = this.player.vehicle === v; if (mine && this.race.active) return { ok: false, reason: 'Termine a corrida atual primeiro' };
    const r = this.wallet.pay(TOW, `Guincho — ${v.spec.name}`, 'banco'); if (!r.ok && !(mine && v.fuel < 0.5)) return r; // sem combustível e sem dinheiro: o seguro paga
    if (mine) { const q = this.layout.pois.filter((p) => p.type === 'posto').sort((a, b) => Math.hypot(a.x - v.pos.x, a.z - v.pos.z) - Math.hypot(b.x - v.pos.x, b.z - v.pos.z))[0], s = this.graph.nearest(q.x, q.z), at = this.dealer.freeSpot({ x: s.x - Math.cos(s.h) * 5.3, z: s.z + Math.sin(s.h) * 5.3, heading: s.h }); this.race._put(v, { x: at.x, z: at.z, h: at.heading }); this.cam.snap(true); }
    else { const s = this.graph.nearest(this.player.pos.x, this.player.pos.z), h = s.h, side = 5.3, spot = this.dealer.freeSpot({ x: s.x - Math.cos(h) * side, z: s.z + Math.sin(h) * side, heading: h }); v.pos.set(spot.x, 0, spot.z); v.heading = spot.heading; v.vel.set(0, 0); v.sleeping = false; }
    v.damage.engine = Math.min(v.damage.engine, 0.6); v.fuel = Math.max(v.fuel, 3); return { ok: true, cost: TOW };
  },
  /** Recoloca o carro na rua mais próxima. */
  resetCar(v) { if (this.race.active) { this.race.resetPlayer(); this.cam.snap(true); return; } if (v.speed > 6) { this.hud.toast('Pare o carro antes de reposicionar', 'err', 1400); return; } const s = this.graph.nearest(v.pos.x, v.pos.z), flip = Math.cos(s.h - v.heading) < 0 ? Math.PI : 0, h = s.h + flip; this.race._put(v, { x: s.x - Math.cos(h) * 2.4, z: s.z + Math.sin(h) * 2.4, h }); this.cam.snap(true); },
  clampPct: (v) => clamp(v, 0, 1),
};
