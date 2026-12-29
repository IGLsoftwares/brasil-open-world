/**
 * Game — orquestra os sistemas: renderização, mundo, jogador, veículos, economia, interface, áudio,
 * salvamento e o laço principal. As telas e serviços ficam em GameFlow.js.
 *
 * Estados: 'loading' | 'menu' | 'creator' | 'playing'. Com uma tela aberta (ui.isOpen) a simulação
 * para; com a vitrine ativa (showroom.active) é ela que aparece no lugar da cidade.
 */
import * as THREE from 'three';
import { Settings, isMobile } from './Settings.js';
import { Input } from './Input.js';
import { bus } from './EventBus.js';
import { clamp } from './MathUtils.js';
import { T, setLanguage, locale } from './I18n.js';
import { GameFlow } from './GameFlow.js';
import { SaveSystem } from '../save/SaveSystem.js';
import { createTextures } from '../world/TextureFactory.js';
import { generateCity, groundHeight, districtAt, streetAt, surfaceAt, CITY } from '../world/CityLayout.js';
import { CityBuilder } from '../world/CityBuilder.js';
import { Environment } from '../world/Environment.js';
import { RoadGraph } from '../world/RoadGraph.js';
import { PropScatter } from '../world/PropScatter.js';
import { CollisionWorld } from '../physics/CollisionWorld.js';
import { Player } from '../player/Player.js';
import { CameraController } from '../player/CameraController.js';
import { VehicleManager } from '../vehicles/VehicleManager.js';
import { loadConcept } from '../vehicles/VehicleModel.js';
import { Instruments } from '../vehicles/Instruments.js';
import { Wallet } from '../economy/Wallet.js';
import { Workshop } from '../economy/Workshop.js';
import { Dealership, GARAGE_SLOTS, GIFTS } from '../economy/Dealership.js';
import { AudioManager } from '../audio/AudioManager.js';
import { Radio } from '../audio/Radio.js';
import { MODES } from '../sim/CarPhysics.js';
import { UI } from '../interface/ui.js';
import { Menus } from '../interface/Menus.js';
import { HUD } from '../interface/HUD.js';
import { MapRenderer } from '../interface/Minimap.js';
import { BigMap } from '../interface/BigMap.js';
import { TouchControls } from '../interface/TouchControls.js';
import { StageBar } from '../interface/StageBar.js';
import { DealerUI } from '../interface/DealerUI.js';
import { GarageUI } from '../interface/GarageUI.js';
import { WorkshopUI } from '../interface/WorkshopUI.js';
import { PhoneUI } from '../interface/PhoneUI.js';
import { PostProcessing } from '../render/PostProcessing.js';
import { PlanarReflection } from '../render/PlanarReflection.js';
import { PLANAR, CityProbe, LIGHT, STREET } from '../render/worldLight.js';
import { CarGround } from '../render/CarGround.js';
import { Effects } from '../render/Effects.js';
import { Showroom } from '../render/Showroom.js';
import { texturesReady } from '../render/assets.js';
import { TrafficSignals } from '../traffic/TrafficSignals.js';
import { TrafficManager } from '../traffic/TrafficManager.js';
import { PedestrianManager } from '../pedestrians/PedestrianManager.js';
import { RaceManager } from '../race/RaceManager.js';

const AUTOSAVE = 90, LIGHTS = { auto: 'automáticos', on: 'ligados', off: 'desligados' };

export class Game {
  constructor(canvas, uiRoot) { this.canvas = canvas; this.uiRoot = uiRoot; this.state = 'loading'; this.clock = new THREE.Clock(); this.autosave = AUTOSAVE; this.settings = Settings; this.garage = []; this.quick = false; this.time = 0; this._size = new THREE.Vector2(); }

  // ================================================================== carregamento
  async init() {
    await Settings.load(); setLanguage(Settings.data.language); this._applyText();
    this.audio = new AudioManager(Settings); this.ui = new UI(this.uiRoot, this.audio); this.menus = new Menus(this); const load = this.menus.loading(), wait = () => new Promise((r) => setTimeout(r, 0));
    try { this._createRenderer(); } catch (e) { load.error('Seu navegador não abriu o WebGL. Atualize-o ou ligue a aceleração de hardware.'); throw e; }
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 2600); this.input = new Input(this.canvas, Settings); this.input.onPointerLockChange = (on) => { if (!on && this.state === 'playing' && !this._ignoreUnlock && !this.touch.enabled) this.pause(); this._ignoreUnlock = false; }; this.input.onPad = (on, id) => this.hud?.toast(on ? `${T('Controle conectado')}: ${id.slice(0, 40)}` : 'Controle desconectado', on ? 'ok' : 'err');
    load.set(0.02, 'Carregando carros e texturas…'); const concept = loadConcept().catch((e) => console.warn('[Modelos] carro de vitrine não carregou', e)); await wait(); this.textures = createTextures(this.renderer); this.layout = generateCity(2025); this.collision = new CollisionWorld(16); this.world = { collision: this.collision, groundHeight };
    this.builder = new CityBuilder(this.scene, this.textures, Settings); await this.builder.build(this.layout, (p, m) => load.set(0.05 + p * 0.75, m)); load.set(0.82, 'Plantando árvores e postes…'); await wait(); this.props = new PropScatter(this.scene, Settings, this.layout); this.props.build();
    this.signals = new TrafficSignals(this.scene, this.layout); this.layout.colliders.push(...this.signals.colliders); this.collision.addAll(this.layout.colliders); this.graph = new RoadGraph(); for (const r of this.layout.regions?.roads || []) this.graph.road(r.pts, r.weight);
    load.set(0.88, 'Ajustando o céu e o clima…'); await wait(); this.env = new Environment(this.scene, this.renderer, Settings);
    this.reflection = new PlanarReflection(this.renderer, 0, PLANAR); this.reflection.apply(this.builder.materials.sea, this.builder.seaReflect, 0.06); this.reflection.hidden = [this.builder.asphaltMesh, this.builder.sea, this.env.rain, this.builder.lampCones].filter(Boolean); this.post = new PostProcessing(this.renderer); this.probe = new CityProbe(this.renderer);
    this.vehicles = new VehicleManager(this.scene, this.world); this.vehicles.setLodDistance(Settings.preset.vehicleLod); this.post.air.head = this.vehicles.headlight; this.traffic = new TrafficManager(this.vehicles, this.signals, Settings); this.peds = new PedestrianManager(this.scene, this.signals, Settings); this.peds.onHit = (p, v) => { if (v === this.player.vehicle) this.audio.impact(0.25); };
    this.fx = new Effects(this.scene, isMobile() ? { particles: 150, marks: 900 } : {}); this.instruments = new Instruments(); this.carGround = new CarGround(this.scene, isMobile() ? 24 : 40); this.reflection.hidden.push(this.fx.points, this.fx.marks, this.carGround.light, this.carGround.shadow);
    this.player = new Player(this.scene, this.world); this.player.onStep = (run) => this.audio.step(run, surfaceAt(this.player.pos.x, this.player.pos.z)); const sp = this.layout.spawn; this.player.teleport(sp.x, sp.z, sp.heading); this.cam = new CameraController(this.camera, this.world, Settings); this.wallet = new Wallet(); this.dealer = new Dealership(this); this.workshop = new Workshop(this);
    this.map = new MapRenderer(this.layout, isMobile() ? 0.5 : 0.75); this.race = new RaceManager(this); this.hud = new HUD(this.uiRoot, this.map, this); this.touch = new TouchControls(this.uiRoot, this.input, Settings); this.showroom = new Showroom(this); this.stage = new StageBar(this); this.radio = new Radio(this.audio, Settings);
    this.dealerUI = new DealerUI(this); this.garageUI = new GarageUI(this); this.workshopUI = new WorkshopUI(this); this.phoneUI = new PhoneUI(this); this.bigMap = new BigMap(this); this.audio.onCaption = (t) => this.hud.caption(t); this._listen(); this._applyEffects(); this._resize();
    await Promise.all([concept, texturesReady(9000), document.fonts?.ready]); this.env.update(0.016, this.player.pos, this.camera); load.set(1, 'Pronto'); load.done(); this.renderer.setAnimationLoop((t) => this._frame(t)); await this.showMainMenu(); this.ready = true;
  }

  _createRenderer() {
    const p = Settings.preset; this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: p.antialias && !p.post, powerPreference: 'high-performance', stencil: false }); const R = this.renderer; R.info.autoReset = false; R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1; this._pixelRatio();
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.hud?.toast('A placa de vídeo reiniciou. Recuperando…', 'err', 6000); }); this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; });
  }
  _pixelRatio() { const p = Settings.preset; this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, p.maxPixelRatio) * p.pixelRatio * (Settings.data.resolution || 1)); }
  _resize() { const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); const s = this.renderer.getDrawingBufferSize(this._size); this.post?.setSize(s.x, s.y); this.reflection?.setSize(s.x, s.y); this.showroom?.resize(s.x, s.y); this.hud?.resize(); this.touch?.resize(); this._fit?.(); }

  _listen() {
    bus.on('wallet:changed', (w) => { if (w === this.wallet) this.hud.setMoney(w, true); }); addEventListener('resize', () => this._resize()); addEventListener('orientationchange', () => setTimeout(() => this._resize(), 350)); // o iOS só informa o tamanho certo depois de girar
    document.addEventListener('contextmenu', (e) => { if (!e.target.closest?.('input, textarea')) e.preventDefault(); }); // toque longo e botão direito não abrem menu sobre o jogo
    this.canvas.addEventListener('click', () => { this.audio.init(); if (this.state === 'playing' && !this.ui.isOpen) this.input.requestPointerLock(); });
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && Settings.data.touchControls === 'auto' && !this.touchSeen) { this.touchSeen = true; if (this.state === 'playing' && !this.ui.isOpen) this._applyTouch(); } }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing') { this.saveGame(); this.pause(); } if (document.hidden) this.audio.suspend(); else this.audio.resume(); });
    // vitrine: arrastar gira, pinça e roda aproximam
    const P = new Map(), free = (t) => this.cam.orbit && !t.closest?.('.box, .stagebar, .panel-msg'); addEventListener('pointerdown', (e) => { if (free(e.target)) P.set(e.pointerId, [e.clientX, e.clientY]); }); addEventListener('pointermove', (e) => { const o = P.get(e.pointerId); if (!o || !this.cam.orbit) return; if (P.size === 1) this.cam.drag(e.clientX - o[0], e.clientY - o[1]); else { const q = [...P].find(([k]) => k !== e.pointerId)[1], a = Math.hypot(o[0] - q[0], o[1] - q[1]), b = Math.hypot(e.clientX - q[0], e.clientY - q[1]); if (a > 8 && b > 8) this.cam.pinch(a / b); } P.set(e.pointerId, [e.clientX, e.clientY]); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => P.delete(e.pointerId)); addEventListener('wheel', (e) => { if (free(e.target)) this.cam.pinch(Math.exp(e.deltaY * 0.0011)); }, { passive: true });
  }

  // ================================================================== configurações
  _applyText() { document.documentElement.style.setProperty('--k', Settings.data.textSize || 1); document.documentElement.lang = { pt: 'pt-BR', en: 'en', es: 'es' }[Settings.data.language] || 'pt-BR'; }
  /** Dentro do túnel a luz do dia some aos poucos e volta na saída. */
  _tunnel(dt) { const p = this.camera.position, on = this.layout.regions.inTunnel(p.x, p.z) && p.y < groundHeight(p.x, p.z) + 7 ? 1 : 0; this.env.shade += (on - this.env.shade) * Math.min(1, dt * 3);
    const f = (this.player.vehicle || this.player).pos, r = this.layout.regions.roadAt(f.x, f.z, 9), A = LIGHT.uTunA.value, B = LIGHT.uTunB.value; if (!r || !r.road.tunnel) { A.w = 0; return; } // eixo do túnel junto do carro, para a pintura refletir a abóbada
    const P = r.p, Q = r.road.pts[r.i + 1] || P, dx = P.dx + (Q.dx - P.dx) * r.t, dz = P.dz + (Q.dz - P.dz) * r.t, n = Math.hypot(dx, dz) || 1, [t0, t1] = r.road.tunnel; A.set(P.x + (Q.x - P.x) * r.t, r.y, P.z + (Q.z - P.z) * r.t, clamp(Math.min(r.s - t0, t1 - r.s) / 9 + 0.35, 0, 1)); B.set(dx / n, dz / n, r.s, r.road.w / 2 + 0.75);
  }
  _where(x, z) { const w = this.layout.regions.placeAt(x, z); return { place: w?.zone || '', street: w?.road && w.road !== w.zone ? w.road : w?.zone ? '' : streetAt(x, z) }; }
  _applyEffects() { const S = Settings, f = { bloom: S.effect('bloom'), rays: S.effect('rays'), grade: S.effect('grade'), vol: S.effect('volumetric'), ao: S.effect('ao') }; this.post.configure({ enabled: f.bloom || f.rays || f.grade || f.vol || f.ao, ao: f.ao ? S.preset.aoSteps || 6 : 0, grain: S.effect('film') ? 0.022 : 0, bloom: f.bloom, rays: f.rays, grade: f.grade, volumetric: f.vol ? S.preset.volSteps : 0, samples: S.preset.msaa }); this.reflection.enabled = S.effect('reflections') || (S.data.streets !== 'realista' && S.data.effects.reflections === 'auto' && S.data.quality !== 'baixa'); this.reflection.scale = S.preset.reflScale; this.probe.enabled = S.preset.interiors >= 170 && S.effect('reflections'); this.probe.hidden = [this.env.rain, this.fx.points, this.fx.marks, this.carGround.light, this.carGround.shadow, this.builder.lampCones]; this._resize(); }
  _applyTouch() { const t = Settings.data.touchControls; this.touch.setMode(this.player.state === 'driving' ? 'drive' : 'foot'); this.touch.setEnabled((t === 'sempre' || (t === 'auto' && (isMobile() || this.touchSeen))) && this.state === 'playing' && !this.ui.isOpen); }
  onSettingsChanged(k) {
    if (k === 'quality') { this._pixelRatio(); this.env.applyQuality(); this.builder.applyQuality?.(); this.builder.rebuildTrees(); this.props.rebuild(); this.vehicles.setLodDistance(Settings.preset.vehicleLod); this._applyEffects(); } else if (k === 'resolution') { this._pixelRatio(); this._resize(); } else if (k.startsWith('effects') || k === 'streets') this._applyEffects();
    if (k.startsWith('volume')) this.audio.applyVolumes(); if (k === 'textSize' || k === 'language') { setLanguage(Settings.data.language); this._applyText(); this.hud.L = {}; this.hud.setMoney(this.wallet); this.touch.setMode(this.touch.mode, true); for (const p of this.ui.stack) p.refresh(); } if (k === 'touchSteer') this.touch.setMode(this.touch.mode, true);
    if (/^(driveMode|assists|gearbox|autoClutch|damage)/.test(k)) this._configureCar();
  }
  applyAllSettings() { for (const k of ['quality', 'volume', 'textSize', 'touchSteer', 'driveMode', 'resolution']) this.onSettingsChanged(k); this.input.applyKeys(); }
  _configureCar() { const v = this.player.vehicle; if (v?.phys) v.configureDriving(Settings.driving()); }

  // ================================================================== partida
  resetWorld() {
    this.race.cleanup(); this.traffic.clear(); this.peds.clear(); this.fx.clear(); this.instruments.attach(null); if (this.player.state !== 'foot') this._leaveVehicle(); this.garage = []; this.flags = { gtr: true, gol: true }; this.vehicles.clear(); this.vehicles.spawnFromLayout(this.layout.parking); this.workshop.restore(null); this.wallet = new Wallet(); this.hud.setMoney(this.wallet); this.hud.setTimer(null); this.setWaypoint(null); this.radio.set(-1);
    const s = this.layout.spawn; this.player.teleport(s.x, s.z, s.heading); this.env.minutes = 600; this.env.day = 1; this.env.setWeather('limpo', true); Object.assign(this.cam, { yaw: s.heading - 1.05, pitch: -0.12, zoom: 1, mode: 'third', carCam: 'longe' }); this.drift = { score: 0, combo: 0, comboT: 0, mult: 1, show: 0 }; this.raceEnd = null; this.fuelWarn = false;
  }
  loadState(d) {
    this.resetWorld(); this.wallet = new Wallet(d.economy); this.hud.setMoney(this.wallet); if (Array.isArray(d.vehicles) && d.vehicles.length) { this.vehicles.clear(); this.vehicles.restore(d.vehicles); this.vehicles.spawnFromLayout(this.layout.parking.filter((p) => p.locked && !this.vehicles.byId(p.id))); }
    this.garage = Array.isArray(d.garage) ? d.garage : []; this.workshop.restore(d.workshop); this.race.restore(d.races); this.radio.set(d.radio ?? -1); if (d.player?.appearance) this.player.setAppearance(d.player.appearance); const p = d.player || this.layout.spawn; this.player.teleport(p.x, p.z, p.heading ?? 0); this.env.restore(d.world); if (d.camera) { const { mode, carCam, yaw, pitch, zoom } = d.camera; Object.assign(this.cam, { mode: mode || 'third', carCam: carCam || 'longe', yaw: yaw ?? 0, pitch: pitch ?? -0.15, zoom: zoom ?? 1 }); } const v = d.currentVehicle && this.vehicles.byId(d.currentVehicle); if (v) this.enterVehicle(v);
    this.flags = { ...(d.flags || {}) }; this._mainCar();
  }
  /** Partidas salvas antes da chegada de um carro de presente (GT-R, Gol) o recebem uma única vez, na vaga inicial. */
  _mainCar() {
    for (const [flag, id] of GIFTS) {
      if (this.flags[flag]) continue; this.flags[flag] = true; const p = this.layout.parking.find((x) => x.id === id); if (!p || this.vehicles.byId(id) || this.garage.some((c) => c.id === id)) continue;
      const v = this.vehicles.spawn(p.type, { ...this.dealer.freeSpot(p), color: p.color, owned: true, id }); this._newCar = { x: v.pos.x, z: v.pos.z, type: p.type };
    }
  }
  startPlaying(msg) { this.ui.closeAll(); this.state = 'playing'; this.hud.show(true); this.hud.setMoney(this.wallet); this._applyTouch(); this.cam.snap(); this.input.requestPointerLock(); this.input.endFrame(); this.autosave = AUTOSAVE; this.audio.init(); if (msg) this.hud.toast(msg, 'ok', 3800); if (Settings.data.hud.tips && !this.quick) this.hud.toast(this.touch.enabled ? 'Arraste o lado direito da tela para girar a câmera' : `${T('Clique na tela para olhar com o mouse')}. ${this.input.hint('phone')}: ${T('celular')}, ${this.input.hint('map')}: ${T('mapa')}`, '', 5200); this.clock.getDelta(); }
  serialize() { const pl = this.player, v = pl.vehicle; return { player: pl.serialize(), economy: this.wallet.serialize(), vehicles: this.vehicles.serialize(), currentVehicle: pl.state === 'driving' && !v.testDrive && !v.traffic ? v.id : null, garage: this.garage, workshop: this.workshop.serialize(), races: this.race.serialize(), radio: this.radio.serialize(), flags: this.flags, world: this.env.serialize(), camera: this.cam.serialize() }; }
  async saveGame() { if (this.state !== 'playing') return { ok: false, error: T('nenhuma partida em andamento') }; if (this.quick) return { ok: false, error: T('a corrida rápida não é salva') }; const r = await SaveSystem.saveGame(this.serialize()); if (!r.ok) this.hud.toast(`${T('Não foi possível salvar')}: ${r.error}`, 'err'); return r; }

  // ================================================================== entrar e sair de veículos
  /** Coloca o jogador ao volante na hora (carregar partida, compra, corrida). */
  enterVehicle(v) { if (this.player.vehicle && this.player.vehicle !== v) this._leaveVehicle(); if (this.player.vehicle !== v) this.player.putInVehicle(v); this._onDriving(v); this.cam.yaw = v.heading; this.cam.snap(); }
  _onDriving(v) { if (v.traffic) this.traffic.release(v); this.vehicles.current = v; v.startDriving(Settings.driving()); this.audio.setEngineTimbre(v.spec.sound, v.spec.redline, v.mods.exhaust); this.audio.event('start'); this.instruments.attach(v); this.touch.setMode('drive'); this.cam.relYaw = this.cam.relPitch = 0; }
  _leaveVehicle() { const v = this.player.vehicle; if (v) { v.stopDriving(); Object.assign(v.controls, { throttle: 0, brake: 0, steer: 0, handbrake: true }); } this.player.takeOut(); this.instruments.attach(null); this.vehicles.current = null; this.touch.setMode('foot'); }

  // ================================================================== laço
  _frame(now) {
    const lim = Settings.data.fpsLimit; if (lim && now - (this._last || 0) < 1000 / lim - 1.5) return; this._last = now; if (this.lost) return; const dt = Math.min(0.1, this.clock.getDelta()), I = this.input, open = this.ui.isOpen, st = this.state; this.time += dt; I.poll(); I.menuMode = open || st !== 'playing';
    if (open) this._menuInput(); else if (st === 'playing') { if (I.wasPressed('pause')) this.pause(); else if (I.wasPressed('map')) this.openMap(); else if (I.wasPressed('phone')) this.openPhone(); }
    this.hud.el.classList.toggle('calm', open || this.showroom.active); this.audio.duckMenu = open; const show = this.showroom.active; if (show) { this.showroom.update(dt); if (this.cam.orbit) this.cam.updateOrbit(dt); } else if (st === 'playing' && !this.ui.isOpen) this._updatePlaying(dt); else if (st === 'menu') this._menuCamera(dt); else if (st === 'creator') this._creatorCamera(dt); else if (this.cam.orbit) { this.cam.updateOrbit(dt); this.player.model.animate({ dt, speed: 0, grounded: true, sitting: this.player.state !== 'foot' }); }
    if (st === 'playing') { if (this.ui.isOpen || show) this._audioPaused(dt, show); if ((this._sec = (this._sec || 0) + dt) >= 1) { const el = this._sec; this._sec = 0; const got = this.workshop.tick(el); if (got) { const n = got.reduce((s, o) => s + (o.items?.length || 1), 0); if (!open) this.hud.toast(`${n} ${T(n > 1 ? 'peças chegaram à oficina' : 'peça chegou à oficina')}`, 'ok', 3600); } this.workshopUI.p && this.workshopUI.tick?.(got); this.phoneUI.tick(got); } }
    this.renderer.info.reset(); if (show) this.showroom.render(this.post, this.camera, dt); else this._renderWorld(dt, st); I.endFrame();
  }
  _menuInput() {
    const I = this.input, P = I.pad.pressed, codes = I.pressedCodes, a = document.activeElement, text = a && (a.type === 'text' || a.type === 'number' || a.tagName === 'SELECT'), range = a?.type === 'range'; if ((codes.has('Escape') || P.has('nav:voltar')) && performance.now() - (this.pausedAt || 0) > 280) { this.ui.back(); return; }
    for (const d of ['up', 'down', 'esq', 'dir', 'ok']) if (P.has(`nav:${d}`)) this.ui.nav(d); if (!text) for (const [c, d] of [['ArrowUp', 'up'], ['ArrowDown', 'down'], ['ArrowLeft', 'esq'], ['ArrowRight', 'dir']]) if (codes.has(c) && !(range && (d === 'esq' || d === 'dir'))) this.ui.nav(d); if (codes.has('KeyM') && this.ui.top?.o.cls === 'map') this.ui.back();
  }
  _renderWorld(dt, st) {
    const pl = this.player, f = (pl.vehicle || pl).pos; if (st !== 'playing' || !this.ui.isOpen) { this.env.update(dt, st === 'menu' ? this.camera.position : f, this.camera); this._tunnel(dt); } this.vehicles.updateLod(this.camera.position); this.builder.update(dt, this.camera, this.env); this.props.update(dt, this.camera, this.env); this.fx.update(this.ui.isOpen ? 0 : dt, this.env, this.scene.fog); this.carGround.update(this.vehicles.vehicles, this.camera.position, { dark: Math.max(this.env.night, this.env.shade * 0.9, this.env.w.rain * 0.3), wet: STREET.value.x, mirror: STREET.value.y, tunnel: this.env.shade, current: this.vehicles.current }); const cp = this.camera.position, far = this.probe.enabled || this.reflection.enabled ? this.builder.cullFar(cp, 230, [this.props.group]) : []; this.probe.update(this.scene, cp); this.reflection.render(this.scene, this.camera); for (const o of far) o.visible = true; this.post.updateGrading(this.env); this.post.render(this.scene, this.camera, this.env, dt);
  }
  _menuCamera(dt) {
    // passeio lento: orla, centro e anel, sempre com algo em primeiro plano
    const t = (this._mt = (this._mt || 0) + dt), S = [[[-300, 13, 512], [120, 10, 505], [-60, 24, 380]], [[-20, 26, -150], [60, 20, 60], [40, 12, 200]], [[-250, 95, -230], [240, 110, -210], [0, 8, 60]]], D = 17, k = Math.floor(t / D) % S.length, u = (t % D) / D, [a, b, c] = S[k]; this.camera.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u); this.camera.up.set(0, 1, 0); this.camera.lookAt(...c); if (this.camera.fov !== 55) { this.camera.fov = 55; this.camera.updateProjectionMatrix(); } this.signals.update(dt); this.traffic.update(dt, { x: c[0], z: c[2] }, this._obstacles(null), null); this.vehicles.update(dt, { x: c[0], z: c[2] }, this.env);
  }
  _creatorCamera(dt) {
    const pl = this.player, p = pl.pos, m = pl.model; m.root.visible = true; pl.heading = this.layout.spawn.heading + Math.sin(this.time * 0.5) * 0.7; m.root.rotation.y = pl.heading; m.animate({ dt, speed: 0, grounded: true, sitting: false }); const h = this.layout.spawn.heading, fx = Math.sin(h), fz = Math.cos(h), por = this.camera.aspect < 1, side = por ? 0 : 0.85, rx = -fz * side, rz = fx * side, d = por ? 4.6 : 3.3; this.camera.up.set(0, 1, 0); this.camera.position.set(p.x + fx * d + rx, p.y + (por ? 1.1 : 1.45), p.z + fz * d + rz); this.camera.lookAt(p.x + rx, p.y + (por ? 0.35 : 0.98), p.z + rz); if (this.camera.fov !== 50) { this.camera.fov = 50; this.camera.updateProjectionMatrix(); }
  }
  _obstacles(pl) { const L = this._ob || (this._ob = []); L.length = 0; for (const o of this.vehicles.vehicles) L.push({ x: o.pos.x, z: o.pos.z, r: o.spec.W / 2, len: o.spec.L, self: o, player: !!pl && o === pl.vehicle }); if (pl?.state === 'foot') L.push({ x: pl.pos.x, z: pl.pos.z, r: 0.4, len: 0.6, player: true }); if (pl) for (const p of this.peds.peds) if (p.state === 'crossing' || p.state === 'flee' || p.state === 'down') L.push({ x: p.x, z: p.z, r: 0.4, len: 0.6 }); return L; }

  _updatePlaying(dt) {
    const I = this.input, pl = this.player, V = this.vehicles; if (I.wasPressed('camera')) this.hud.toast(this.cam.toggleMode(pl.state === 'driving'), '', 1200); const prompt = this._interactions();
    // ---- jogador e comandos do veículo
    if (pl.state === 'foot') { const near = V.obstacleCircles(pl.pos.x, pl.pos.z); for (const p of this.peds.peds) if (Math.abs(p.x - pl.pos.x) < 3 && Math.abs(p.z - pl.pos.z) < 3 && p.state !== 'down') near.push({ x: p.x, z: p.z, r: 0.3 }); pl.updateFoot(dt, I, this.cam.yaw, near); this._keepIn(pl.pos); } else { const was = pl.state; pl.updateVehicleStates(dt); if (was === 'entering' && pl.state === 'driving') { this.audio.door(); this._onDriving(pl.vehicle); } }
    const v = pl.vehicle, driving = pl.state === 'driving'; if (v && driving) this._drive(v, dt); else if (v) Object.assign(v.controls, { throttle: 0, brake: 0, steer: 0, handbrake: true, nitro: false, launch: false });
    // ---- cidade viva
    const here = (v || pl).pos; this.signals.update(dt); this.traffic.off = !!this.race.noTraffic; const px = here.x, pz = here.z; this.traffic.update(dt, { x: px, z: v ? v.pos.z : pz }, this._obstacles(pl), (car) => this.audio.honk(Math.hypot(car.pos.x - px, car.pos.z - pz))); this.peds.update(dt, { x: px, z: pz }, this.env.night, V.vehicles.filter((o) => Math.abs(o.pos.x - px) < 200 && Math.abs(o.pos.z - pz) < 200), pl.state === 'foot' ? pl.pos : null); this._testDrive(dt);
    const ev = this.race.update(dt); if (ev) this._raceEvent(ev); if (this.raceEnd && (this.raceEnd.t -= dt) <= 0) { const r = this.raceEnd.ev; this.raceEnd = null; this._raceResult(r); }
    // ---- física em sub-passos
    const n = Math.max(1, Math.ceil(dt * 60 - 0.01)), bx = px, bz = pz; for (let i = 0; i < n; i++) V.update(dt / n, here, this.env); if (v) this._bounds(v, bx, bz); this._impacts(v, driving, dt);
    this.cam.update(dt, I, pl, v); this._driftScore(v, driving, dt); this._gps(dt); this.hud.setPrompt(prompt); pl.model.setInside(driving && v.spec.style !== 'moto'); const inside = driving && this.cam.carCam === 'cockpit', S = Settings.data, sg = v?.model.lights, blink = !!sg && (sg.left > 0 || sg.right > 0); if (driving && blink !== this._bl && v.signal) this.audio.play('ferro6', { vol: 0.05, rate: blink ? 2.4 : 2, send: 0 }); this._bl = blink;
    this.instruments.update(dt, { near: inside, units: S.units, blink, modeName: MODES[S.driveMode].label.toUpperCase(), night: this.env.night, clock: this.env.clockText, station: this.radio.station?.name, street: streetAt(here.x, here.z) || '', gps: this.gpsText }); this._audio(dt, v, driving, inside); this._hud(dt, v, driving, inside, blink);
    if (this.touch.enabled) this.touch.update({ use: this._use, car: this._car, exit: driving && v.speed < 4, nitro: v?.phys?.nitroMax > 0 && v.phys.nitro > 0.05, launch: driving && v.speed < 1.5 && !v.spec.electric, lit: !driving ? '' : this.lcOn ? 'launch' : this.lineLock ? 'handbrake' : '', manual: v?.phys && !(v.phys.box === 'auto' || v.phys.forceAuto) }); this.autosave -= dt; if (this.autosave <= 0) { this.autosave = AUTOSAVE; if (!this.quick && !this.race.active) this.saveGame().then((r) => r.ok && this.hud.toast('Progresso salvo', '', 1300)); }
  }

  /** Comandos do jogador ao volante. */
  _drive(v, dt) {
    const I = this.input, c = v.controls, P = v.phys, S = Settings.data; if (!P) return; I.driveAxis(c); this.gas = c.throttle; c.handbrake = I.isDown('handbrake'); c.nitro = I.isDown('nitro'); c.hold = !!this.race.hold; this._lineLock(v, c); this._launch(v, c); if (this.race.hold) { const warm = this.lineLock && c.throttle > 0.4; c.brake = warm ? 0 : 1; c.handbrake = !c.launch; } this.race.rules?.control?.(v, c); if (this.raceEnd) { c.throttle = 0; c.brake = Math.max(c.brake, 0.6); }
    const up = I.wasPressed('shiftUp'), dn = I.wasPressed('shiftDown'); if (up || dn) { // borboletas: num câmbio com trocas, assumem o comando por 6 s
      if (P.box === 'auto') { if (!this._mw) { this._mw = true; this.hud.toast('Este câmbio troca sozinho. Instale o sequencial na oficina.', '', 2600); } } else { if (P.forceAuto) { P.forceAuto = false; this._tip = 6; } else if (this._tip > 0) this._tip = 6; P.shift(up ? 1 : -1); }
    }
    if (this._tip > 0 && (this._tip -= dt) <= 0) P.forceAuto = S.gearbox === 'auto';
    if (I.wasPressed('driveMode')) { const k = Object.keys(MODES), m = k[(k.indexOf(S.driveMode) + 1) % k.length]; Settings.set('driveMode', m); this._configureCar(); this.hud.toast(`${T('Modo')} ${T(MODES[m].label)}`, 'ok', 1700); } const sig = (k) => { v.signal = v.signal === k ? 0 : k; }; if (I.wasPressed('signalLeft')) sig(1); if (I.wasPressed('signalRight')) sig(-1); if (I.wasPressed('hazard')) sig(2);
    if (I.wasPressed('lights')) { v.lightsMode = { auto: 'on', on: 'off', off: 'auto' }[v.lightsMode]; this.hud.toast(`${T('Faróis')} ${T(LIGHTS[v.lightsMode])}`, '', 1200); } if (I.wasPressed('radio')) { const n = this.radio.cycle(); this.hud.toast(n ? `${T('Rádio')}: ${n}` : 'Rádio desligado', '', 1600); if (n) this.hud.caption(`[${T('música')}: ${n}]`); } if (I.wasPressed('reset')) this.resetCar(v); if (I.wasPressed('telemetry')) Settings.set('hud.telemetry', !S.hud.telemetry);
    // seta desliga sozinha depois da curva
    if (Math.abs(v.signal) === 1) { const turning = v.steer * v.signal > 0.12; if (turning) this._sig = true; else if (this._sig && Math.abs(v.steer) < 0.03) { v.signal = 0; this._sig = false; } } if (S.driveMode === 'arcade' && P.nitroMax && !P.nos) P.nitro = Math.min(P.nitroMax, P.nitro + dt * 0.12);
    if (S.assists.brake && !this.race.active) this._autoBrake(v, c); if (v.fuel <= 0 && !this.fuelWarn) { this.fuelWarn = true; this.hud.toast('Sem combustível. Pelo celular você chama o guincho.', 'err', 4200); } if (v.fuel > 0) this.fuelWarn = false;
    for (const e of (v.events || []).splice(0)) { if (e === 'bottom') { if (this._bt > 0) continue; this._bt = 0.22; I.vibrate(0.5, 0.2, 90); this.cam.addShake(0.12); } this.audio.event(e, v.mods); if (e === 'pop') this.fx.exhaust(v, false); if (e === 'nogear') this.hud.toast('Marcha recusada: o motor passaria do limite', 'err', 1200); else if (e === 'stall') this.hud.toast('O motor morreu. Pise na embreagem e acelere.', 'err', 2200); else if (e === 'lcGo') I.vibrate(0.6, 0.4, 260); if (e === 'up' && v.engine.boost > 0.4 && v.rpm > v.spec.redline * 0.7) { this.fx.exhaust(v, false); this.audio.event('pop'); } }
    if (this._bt > 0) this._bt -= dt; if (P.nos) this.fx.exhaust(v, true); if (P.launch === 'armed' && Math.random() < dt * 9) { this.fx.exhaust(v, false); this.audio.event('pop'); } const sk = Math.max(...v.skid); if (sk > 0.35 && v.speed > 5 && (this._rb = (this._rb || 0) + dt) > 0.12) { this._rb = 0; I.vibrate(0, sk * 0.35, 120); }
  }
  /**
   * Launch control, de dois jeitos:
   *  - segurar: botão + acelerador; soltar o botão larga;
   *  - tocar uma vez: o carro prende o giro e enche o turbo sozinho; pisar no acelerador larga. Tocar de novo ou frear cancela.
   */
  _launch(v, c) {
    const I = this.input, L = this._lc || (this._lc = { on: false }), gas = c.throttle > 0.4, down = I.isDown('launch'), still = v.speed < 1.2, press = I.wasPressed('launch');
    if (press && v.spec.electric) this.hud.toast('Carro elétrico já sai com força total: é só pisar fundo.', '', 2200);
    else if (press && !still) this.hud.toast('Pare o carro para usar o launch control', '', 1600);
    else if (press && L.on && !L.held) { L.on = false; L.off = true; } else if (press) Object.assign(L, { on: true, held: true, off: false, gas0: gas, v });
    if (L.on && (!still || L.v !== v)) L.on = false;
    if (L.on) {
      if (L.held && !down) { L.held = false; if (gas && !c.hold) L.on = false; L.gas0 = gas; } // soltou o botão com o pé embaixo: larga
      else if (!L.held) { if (!gas) L.gas0 = false; if (c.hold) L.gas0 = L.gas0 && gas; else if (gas && !L.gas0) L.on = false; else if (gas && L.wait) L.on = false; if (c.brake > 0.3 && !gas) L.on = false; }
      L.wait = c.hold; // no grid, segura até a luz verde
    }
    c.launch = L.on && !v.spec.electric; if (c.launch) c.throttle = 1; this.lcOn = c.launch;
  }
  /**
   * Trava de linha (modo Arrancada): um toque no freio de mão, parado, prende o carro; acelerar aquece os
   * pneus e soltar o acelerador destrava. Dá para fazer com um dedo só no celular.
   */
  _lineLock(v, c) {
    const P = v.phys, I = this.input; if (!P.m.drag || v.spec.electric) { this.lineLock = false; return; }
    if (I.wasPressed('handbrake') && v.speed < 1.5) { this.lineLock = !this.lineLock; this._ll = false; if (this.lineLock && P.hot < 0.05) this.hud.toast('Trava ligada: acelere para aquecer os pneus e solte para alinhar', '', 2600); }
    if (!this.lineLock) return; if (c.throttle > 0.4) this._ll = true; else if (this._ll || c.brake > 0.3) this.lineLock = false; if (I.wasPressed('launch') || v.speed > 6) this.lineLock = false; if (this.lineLock) c.handbrake = true;
  }
  /** Frenagem assistida: freia se a trajetória termina em parede ou veículo. */
  _autoBrake(v, c) { const s = v.forwardSpeed; if (s < 6) return; const D = 3 + (s * s) / 13 + s * 0.12, fx = Math.sin(v.heading), fz = Math.cos(v.heading), y = v.groundY + 0.9, x = v.pos.x + fx * v.spec.L * 0.5, z = v.pos.z + fz * v.spec.L * 0.5; let hit = this.collision.segmentFree(x, y, z, x + fx * D, y, z + fz * D, 1) < 1; if (!hit) for (const o of this.vehicles.vehicles) { if (o === v) continue; const dx = o.pos.x - x, dz = o.pos.z - z, al = dx * fx + dz * fz; if (al > 0 && al < D && Math.abs(dx * fz - dz * fx) < 1.5 && s - (o.vel.x * fx + o.vel.y * fz) > 3) { hit = true; break; } } if (hit) { c.throttle = 0; c.brake = 1; c.nitro = false; if (!this._ab) this.hud.toast('Frenagem assistida', '', 900); } this._ab = hit; }

  _impacts(v, driving, dt) {
    const cam = this.camera.position; for (const o of this.vehicles.vehicles) { const d = (o.pos.x - cam.x) ** 2 + (o.pos.z - cam.z) ** 2; if (o.driver && d < 90 * 90) this.fx.vehicle(o, dt, this.env, d < 60 * 60); if (!o.impacts.length) continue; let m = 0; for (const h of o.impacts.splice(0)) { m = Math.max(m, h.v); if (d < 6400 && h.v > 3) this.fx.sparks(h.x, h.y, h.z, Math.min(26, 4 + Math.round(h.v * 1.4)), h.nx, h.nz, Math.min(1.4, 0.5 + h.v / 18)); } o.lastImpact = m; if (o === v && driving) { this.cam.addShake(Math.min(1.1, m / 16)); this.input.vibrate(clamp(m / 14, 0.2, 1), clamp(m / 9, 0.2, 1), 120 + m * 14); } }
  }
  _driftScore(v, driving, dt) {
    const D = this.drift; if (!driving || this.race.active) { D.combo = 0; D.comboT = 0; return; } D.lost = false; const got = this.race.driftStep(dt, v, D); if (got > 700 && Settings.data.driveMode === 'drift' && !this.wallet.free) { const p = Math.min(150, Math.round(got / 60)); this.wallet.receive(p, 'Vídeo de drift', 'banco'); this.hud.toast(`${T('Drift de')} ${got.toLocaleString(locale())} ${T('pontos')}: +R$ ${p}`, 'ok', 2200); }
  }
  _keepIn(p) { const lim = CITY.WORLD - 12; p.x = clamp(p.x, -lim, lim); p.z = clamp(p.z, -lim, lim); if (groundHeight(p.x, p.z) < CITY.WATER_Y - 0.6) { p.z -= 0.6; p.y = groundHeight(p.x, p.z); this._warn('Água profunda. Volte para a areia.'); } }
  _bounds(v, bx, bz) { const lim = CITY.WORLD - 14, out = Math.abs(v.pos.x) > lim || Math.abs(v.pos.z) > lim; if (!out && groundHeight(v.pos.x, v.pos.z) >= CITY.WATER_Y - 0.3) return; v.pos.x = clamp(bx, -lim, lim); v.pos.z = clamp(bz, -lim, lim); v.vel.multiplyScalar(-0.2); if (v.phys) { v.phys.vx = v.vel.x; v.phys.vz = v.vel.y; } this._warn(out ? 'Fim do mapa' : 'Água à frente'); }
  _warn(t) { if (this._wt && this.time - this._wt < 4) return; this._wt = this.time; this.hud.toast(t, 'err'); }
  _testDrive(dt) { const v = this.vehicles.vehicles.find((x) => x.testDrive); if (!v) return; const D = v.testDrive; D.left -= dt; this.hud.setTimer(`${T('Test-drive')} ${Math.max(0, Math.floor(D.left / 60))}:${String(Math.max(0, Math.floor(D.left % 60))).padStart(2, '0')}`); if (D.left <= 0) this._endTestDrive(v); }

  _audio(dt, v, driving, inside) {
    const c = this.camera, p = c.position, e = c.matrixWorld.elements; this.radio.update(driving); const cam = this._ca || (this._ca = {}); Object.assign(cam, { x: p.x, z: p.z, rx: e[0], rz: e[2] }); const h = (v || this.player).pos;
    this.audio.update(dt, { vehicle: driving ? v : null, horn: driving && this.input.isDown('horn'), night: this.env.night, rain: this.env.w.rain, inCity: Math.abs(p.x) < 520 && Math.abs(p.z) < 520, nearSea: clamp(1 - Math.abs(p.z - (CITY.COAST_Z + 30)) / 90, 0, 1), hour: this.env.hour, surface: driving ? surfaceAt(h.x, h.z) : 'asfalto', interior: inside, others: this.vehicles.vehicles, cam, vel: driving ? v.vel : null, tunnel: !!this.layout.regions?.inTunnel(p.x, p.z) }); if (v) v.lastImpact = 0;
  }
  _audioPaused(dt, show) { this.radio.update(false); this.audio.update(dt, { vehicle: null, horn: false, night: this.env.night, rain: this.env.w.rain, inCity: true, nearSea: 0, hour: 12, surface: 'asfalto', paused: true, indoor: show, keepEngine: show }); }
  _hud(dt, v, driving, inside, blink) {
    const pl = this.player, f = (driving ? v : pl).pos, R = this.race.active ? this.race.info() : null, D = this.drift, fd = driving && v.phys?.burn ? [`${Math.round(v.phys.hot * 100)}%`, T('Aquecendo os pneus')] : !R && D.combo > 60 ? [Math.round(D.combo).toLocaleString(locale()), `×${D.mult} ${T('drift')}`] : null; this.hud.update(dt, { env: this.env, district: districtAt(f.x, f.z), ...this._where(f.x, f.z), gps: this.gpsText, vehicle: driving ? v : null, x: f.x, z: f.z, camYaw: this.cam.yaw, heading: (driving ? v : pl).heading, pois: this._pois(), vehicles: this.vehicles.vehicles, interior: inside, blink, race: R, freeDrift: fd, firstPerson: this.cam.mode === 'first' && pl.state === 'foot', calls: this.renderer.info.render.calls });
  }
  _pois() { if (!this._pl) this._pl = [...this.layout.pois, ...(this.layout.regions?.pois || []), ...this.race.events.map((e) => ({ type: 'corrida', x: e.start.x, z: e.start.z, id: e.id, name: e.name }))]; return this.race.active ? [] : this._pl; }

  // ================================================================== interações
  _interactions() {
    const pl = this.player, I = this.input, V = this.vehicles, touch = this.touch.enabled, key = (a, t) => `<span>${touch ? '' : `<kbd>${I.hint(a)}</kbd>`}${t}</span>`, near = (pos, type) => this.layout.pois.find((p) => p.type === type && Math.hypot(p.x - pos.x, p.z - pos.z) < p.r); this._use = this._car = false; if (this.race.active) return null; const act = I.wasPressed('interact');
    if (pl.state === 'foot') {
      const shop = near(pl.pos, 'loja') || near(pl.pos, 'concessionaria') || near(pl.pos, 'garagem'), drive = !shop && (near(pl.pos, 'oficina') || near(pl.pos, 'posto')), v = V.nearestEnterable(pl.pos), out = []; this._use = !!shop; this._car = !!v; if (shop) out.push(key('interact', shop.type === 'garagem' ? `${T(shop.name)} (${this.garage.length}/${GARAGE_SLOTS})` : T(shop.name))); if (drive && !v) out.push(`<span>${T('Entre aqui com um veículo')}</span>`); if (v) out.push(key('vehicle', v.locked ? `${v.spec.name}: ${T('em exposição')}` : `${T('Entrar')}: ${v.spec.name}`));
      if (shop && act) { if (shop.type === 'loja') this.openShop(); else if (shop.type === 'concessionaria') this.openDealer(shop); else this.openGarage(shop, V.vehicles.find((q) => q.owned && !q.testDrive && Math.hypot(q.pos.x - shop.x, q.pos.z - shop.z) < 14)); return null; }
      if (v && (I.wasPressed('vehicle') || (!shop && act))) { if (v.locked) this.hud.toast('Carro de exposição. Compre ou faça test-drive no balcão da Aurora Motors.', 'err', 3000); else { if (v.traffic) this.traffic.release(v); if (pl.beginEnter(v) && v.model.hasDoor) setTimeout(() => this.audio.door(), 350); } } return out.join('') || null;
    }
    if (pl.state !== 'driving') return null; const v = pl.vehicle, slow = v.speed < 1.5, posto = near(v.pos, 'posto'), ofi = near(v.pos, 'oficina'), gp = this.layout.pois.find((p) => p.type === 'garagem'), gar = v.owned && !v.testDrive && gp && Math.hypot(v.pos.x - gp.x, v.pos.z - gp.z) < 11 ? gp : null, conc = near(v.pos, 'concessionaria'), ev = this.race.events.find((e) => Math.hypot(e.start.x - v.pos.x, e.start.z - v.pos.z) < 11), out = [], any = posto || ofi || gar || conc || ev; this._use = !!any && slow;
    if (any) out.push(slow ? key('interact', posto ? T(v.spec.electric ? 'Carregar no posto' : 'Abastecer') : ofi ? T('Oficina do Jorge') : gar ? T('Garagem') : conc ? T('Aurora Motors') : `${T('Largar')}: ${T(ev.name)}`) : `<span>${T('Pare para usar')}: ${T(posto?.name || ofi?.name || gar?.name || conc?.name || ev.name)}</span>`);
    if (act && slow && any) { if (posto) this.openFuel(v); else if (ofi) this.openWorkshop(v); else if (gar) this.openGarage(gar, v); else if (conc) this.openDealer(conc); else this.startRace(ev.id); return null; }
    if (I.wasPressed('vehicle')) { if (v.speed > 4) this.hud.toast('Reduza para sair do veículo', 'err', 1300); else { v.stopDriving(); if (pl.beginExit()) { this.instruments.attach(null); if (v.model.hasDoor) this.audio.door(); V.current = null; this.touch.setMode('foot'); } else { v.startDriving(Settings.driving()); this.hud.toast('Sem espaço para abrir a porta aqui', 'err', 1500); } } } if (any) out.push(key('vehicle', T('Sair'))); return out.join('') || null;
  }
}
Object.assign(Game.prototype, GameFlow);
