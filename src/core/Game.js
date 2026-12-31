/**
 * Game — orquestra os sistemas: renderização, mundo, jogador, veículos, economia, interface, áudio,
 * salvamento e o laço principal. As telas e serviços ficam em GameFlow.js.
 *
 * Estados: 'loading' | 'menu' | 'creator' | 'playing'. Com uma tela aberta (ui.isOpen) a simulação
 * para; com a vitrine ativa (showroom.active) é ela que aparece no lugar da cidade.
 */
import * as THREE from 'three';
import { Settings, isMobile, QUALITY_PRESETS } from './Settings.js';
import { Input } from './Input.js';
import { bus } from './EventBus.js';
import { clamp } from './MathUtils.js';
import { T, dec, setLanguage, locale } from './I18n.js';
import { GameFlow } from './GameFlow.js';
import { SaveSystem } from '../save/SaveSystem.js';
import { createTextures } from '../world/TextureFactory.js';
import { generateCity, groundHeight, districtAt, streetAt, surfaceAt, CITY } from '../world/CityLayout.js';
import { EAST } from '../world/Regions.js';
import { CityBuilder } from '../world/CityBuilder.js';
import { Environment } from '../world/Environment.js';
import { RoadGraph } from '../world/RoadGraph.js';
import { PropScatter } from '../world/PropScatter.js';
import { CollisionWorld } from '../physics/CollisionWorld.js';
import { Player } from '../player/Player.js';
import { CameraController } from '../player/CameraController.js';
import { VehicleManager } from '../vehicles/VehicleManager.js';
import { MODEL_FILES } from '../vehicles/VehicleModel.js';
import { Instruments } from '../vehicles/Instruments.js';
import { Wallet } from '../economy/Wallet.js';
import { Workshop } from '../economy/Workshop.js';
import { Dealership, MAIN_CAR, GARAGE_SLOTS, GIFTS, storedCar, newGarage, dropRetired } from '../economy/Dealership.js';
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
import { PoliceUI } from '../interface/PoliceUI.js';
import { SpeedTrap } from '../traffic/SpeedTrap.js';
import { Fines } from '../economy/Fines.js';
import { PostProcessing } from '../render/PostProcessing.js';
import { PlanarReflection } from '../render/PlanarReflection.js';
import { PLANAR, CityProbe, LIGHT, STREET } from '../render/worldLight.js';
import { CarGround } from '../render/CarGround.js';
import { LampGlow } from '../render/LampGlow.js';
import { Slipstream } from '../sim/Slipstream.js';
import { PassBy } from '../audio/PassBy.js';
import { Effects } from '../render/Effects.js';
import { Showroom } from '../render/Showroom.js';
import { detectDevice, DEVICE } from './Device.js';
import { Performance } from './Performance.js';
import { PerfPanel } from '../interface/PerfPanel.js';
import { texturesReady, loadLater, setTextureScale, dropTextures, reloadTextures } from '../render/assets.js';
import { TrafficSignals } from '../traffic/TrafficSignals.js';
import { TrafficManager } from '../traffic/TrafficManager.js';
import { RaceManager } from '../race/RaceManager.js';

const UP = new THREE.Vector3(0, 1, 0), AUTOSAVE = 90, BIG = ['truck', 'bus'], LIGHTS = { auto: 'automáticos', on: 'ligados', high: 'altos', off: 'desligados' };

export class Game {
  constructor(canvas, uiRoot) { this.canvas = canvas; this.uiRoot = uiRoot; this.state = 'loading'; this.clock = new THREE.Clock(); this.autosave = AUTOSAVE; this.settings = Settings; this.garage = []; this.quick = false; this.time = 0; this._size = new THREE.Vector2(); }

  // ================================================================== carregamento
  async init() {
    await Settings.load(); setLanguage(Settings.data.language); this._applyText();
    this.audio = new AudioManager(Settings); this.ui = new UI(this.uiRoot, this.audio); this.menus = new Menus(this); const load = this.menus.loading(), wait = () => new Promise((r) => setTimeout(r, 0));
    try { this._createRenderer(); } catch (e) { load.error('Seu navegador não abriu o WebGL. Atualize-o ou ligue a aceleração de hardware.'); throw e; }
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = this.scene.matrixAutoUpdate = false; /* atualizada uma vez por quadro em _renderWorld, não a cada passe; a cena em si nunca se mexe */ this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 2600); this.input = new Input(this.canvas, Settings); this.input.onPointerLockChange = (on) => { if (!on && this.state === 'playing' && !this._ignoreUnlock && !this.touch.enabled) this.pause(); this._ignoreUnlock = false; }; this.input.onPad = (on, id) => this.hud?.toast(on ? `${T('Controle conectado')}: ${id.slice(0, 40)}` : 'Controle desconectado', on ? 'ok' : 'err');
    load.set(0.02, 'Carregando carros e texturas…'); await Promise.race([Promise.all([700, 800].map((w) => document.fonts?.load(`${w} 40px "Barlow Condensed"`))), new Promise((r) => setTimeout(r, 1200))]).catch(() => {}); /* a letra dos pôsteres é a do logotipo, que já está sendo baixada */ await wait(); this.textures = createTextures(this.renderer); this.layout = generateCity(2025); this.collision = new CollisionWorld(16); this.world = { collision: this.collision, groundHeight };
    this.builder = new CityBuilder(this.scene, this.textures, Settings); await this.builder.build(this.layout, (p, m) => load.set(0.05 + p * 0.75, m)); load.set(0.82, 'Plantando árvores e postes…'); await wait(); this.props = new PropScatter(this.scene, Settings, this.layout); this.props.build(); this.builder.cull.groups.push(this.props.group);
    this.signals = new TrafficSignals(this.scene, this.layout); this.builder.cull.groups.push(this.signals.group); this.layout.colliders.push(...this.signals.colliders); this.collision.addAll(this.layout.colliders); this.graph = new RoadGraph(); for (const r of this.layout.regions?.roads || []) this.graph.road(r.pts, r.weight);
    load.set(0.88, 'Ajustando o céu e o clima…'); await wait(); this.env = new Environment(this.scene, this.renderer, Settings);
    this.reflection = new PlanarReflection(this.renderer, 0, PLANAR); this.reflection.apply(this.builder.materials.sea, this.builder.seaReflect, 0.06); this.reflection.hidden = [this.builder.asphaltMesh, this.builder.sea, this.env.rain, this.builder.lampCones].filter(Boolean); this.post = new PostProcessing(this.renderer); this.probe = new CityProbe(this.renderer);
    this.vehicles = new VehicleManager(this.scene, this.world); this.vehicles.setLodDistance(Settings.preset.vehicleLod); this.post.air.head = this.vehicles.headlight; this.vehicles.poolMax = isMobile() ? 6 : 12; this.traffic = new TrafficManager(this.vehicles, this.signals, Settings);
    this.fx = new Effects(this.scene, isMobile() ? { particles: 150, marks: 900 } : {}); this.instruments = new Instruments(); this.carGround = new CarGround(this.scene, isMobile() ? 24 : 40); this.glow = new LampGlow(this.scene, isMobile() ? 72 : 140); this.reflection.hidden.push(this.glow.mesh, this.fx.points, this.fx.marks, this.carGround.light, this.carGround.shadow);
    this.player = new Player(); const sp = this.layout.spawn; this.player.place(sp.x, sp.z, sp.heading); this.cam = new CameraController(this.camera, this.world, Settings); this.wallet = new Wallet(); this.fines = new Fines(); this.dealer = new Dealership(this); this.workshop = new Workshop(this);
    this.map = new MapRenderer(this.layout, isMobile() ? 0.5 : 0.75); this.race = new RaceManager(this); this.builder.cull.groups.push(this.race.tree.group); this.hud = new HUD(this.uiRoot, this.map, this); this.touch = new TouchControls(this.uiRoot, this.input, Settings); this.showroom = new Showroom(this); this.stage = new StageBar(this); this.panel = new PerfPanel(this); this.radio = new Radio(this.audio, Settings);
    this.dealerUI = new DealerUI(this); this.garageUI = new GarageUI(this); this.workshopUI = new WorkshopUI(this); this.phoneUI = new PhoneUI(this); this.policeUI = new PoliceUI(this); this.trap = new SpeedTrap(this); this.bigMap = new BigMap(this); this.audio.onCaption = (t) => this.hud.caption(t); this._listen(); this._applyEffects(); this._resize();
    await Promise.all([texturesReady(9000), document.fonts?.ready]); this.env.update(0.016, this.player.pos, this.camera); load.set(0.93, 'Acendendo as luzes da cidade…'); for (let i = 0; i < 6; i++) this.traffic.prepare(); this.vehicles.spawnFromLayout(this.layout.parking.filter((p) => p.id === MAIN_CAR)); /* o carro da tela inicial; a partida refaz a lista e reaproveita a malha */ await this._warm(); await this.showMainMenu(); this._frame(); load.set(1, 'Pronto'); load.done(); this.renderer.setAnimationLoop((t) => this._frame(t)); this.ready = true; this._loadRest();
  }
  /** Prepara os shaders ainda na tela de carregamento, sem travar a página (o navegador compila em paralelo quando sabe fazer isso). */
  async _warm() {
    const R = this.renderer, P = this.post; this.state = 'menu'; this._menuCamera(0); await new Promise((r) => setTimeout(r, 30)); if (!R.extensions.has('KHR_parallel_shader_compile')) return;
    this.scene.updateMatrixWorld(); R.setRenderTarget(P.enabled ? P.sceneRT : null); const job = R.compileAsync(this.scene, this.camera); R.setRenderTarget(null); await Promise.race([job, new Promise((r) => setTimeout(r, 7000))]);
  }
  /** Carregamento progressivo: com o menu já na tela, monta e baixa o que não aparece nele, um pedaço por vez. */
  async _loadRest() {
    const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: this.state === 'playing' ? slow : 250 }) : setTimeout(r, 200))); let slow = 700; await new Promise((r) => setTimeout(r, 900));
    MODEL_FILES[0]().catch(() => {}); do await idle(); while (this.builder.later()); await idle(); loadLater();
    for (const load of MODEL_FILES) try { await load(); await idle(); for (const v of [...this.vehicles.vehicles, this.showroom.v].filter(Boolean)) if (v.model.stale) { v.model.refit(); await idle(); } } catch (e) { console.warn('[Modelos] um carro ficou com a carroceria simples: o arquivo não carregou', e); }
    this.loaded = true; slow = 2500; await this._prepareCars(idle, 2); while (this.traffic.prepare()) await idle(); await this._prepareCars(idle, 1); while (this.traffic.prepareMid()) await idle(); // daqui em diante é só adiantar serviço: no menu vai rápido, dirigindo só nas folgas
  }

  /** Carros parados pela cidade: as versões de longe e média ficam prontas antes de o jogador chegar perto. */
  async _prepareCars(idle, n) { for (;;) { const at = this.camera.position; let v = null, best = 1e9; for (const q of this.vehicles.vehicles) { if (q.traffic || q.model.levels[n]) continue; const d = Math.hypot(q.pos.x - at.x, q.pos.z - at.z); if (d < best) { best = d; v = q; } } if (!v) break; v.model.prepare(n); await idle(); } }

  _createRenderer() {
    const p = Settings.preset; this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: p.antialias && !p.post, powerPreference: 'high-performance', stencil: false }); const R = this.renderer; R.info.autoReset = false; R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1; this._pixelRatio();
    this._pickQuality(); this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; dropTextures(); this.hud?.toast('A placa de vídeo reiniciou. Recuperando…', 'err', 6000); }); this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; reloadTextures(); });
  }
  /** Qualidade inicial: a do aparelho (ou a que o ajuste automático achou da última vez). ?qualidade=alta no endereço força uma. */
  _pickQuality() {
    const d = Settings.data, best = detectDevice(this.renderer.getContext(), isMobile()), url = new URLSearchParams(location.search).get('qualidade'); if (QUALITY_PRESETS[url]) { d.quality = url; d.qualityAuto = false; } else if (d.qualityAuto) { const f = d.found; d.quality = f && f.gpu === DEVICE.gpu && QUALITY_PRESETS[f.quality] ? f.quality : best; }
    setTextureScale(DEVICE.light && d.quality === 'baixa' ? 0.5 : 1); this._pixelRatio();
    this.perf = new Performance(this.renderer, Settings, { apply: () => this._applyLive(), quality: (q) => { d.quality = q; d.found = { gpu: DEVICE.gpu, quality: q }; SaveSystem.saveSettings(d); this.onSettingsChanged('quality', true); this.hud.toast(`${T('Qualidade ajustada para')} ${T(QUALITY_PRESETS[q].label)}`, '', 3600); } });
  }
  /** Fatores do ajuste automático que mudam tamanho de imagem. Trânsito e distância são lidos direto por quem usa. */
  _applyLive() { const L = Settings.live; this._pixelRatio(); if (this.reflection) this.reflection.scale = Settings.preset.reflScale * L.refl; const s = this.renderer.getDrawingBufferSize(this._size); if (s.x !== this._bw || s.y !== this._bh || L.refl !== this._br) { this._bw = s.x; this._bh = s.y; this._br = L.refl; this.post?.setSize(s.x, s.y); this.reflection?.setSize(s.x, s.y); this.showroom?.resize(s.x, s.y); } }
  /** Pixels desenhados: densidade da tela até o limite da qualidade, sem passar do teto dela (uma tela 4K não pode custar quatro vezes mais). */
  _pixelRatio() { const p = Settings.preset, r = Math.min(devicePixelRatio || 1, p.maxPixelRatio) * p.pixelRatio, k = Math.min(1, Math.sqrt((p.pixels * 1e6) / Math.max(1, innerWidth * innerHeight * r * r))); this.renderer.setPixelRatio(r * k * (Settings.data.resolution || 1) * Settings.live.res); }
  _resize() { this.fresh = Math.max(this.fresh || 0, 6); const w = innerWidth, h = innerHeight; this._pixelRatio(); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); const s = this.renderer.getDrawingBufferSize(this._size); this.post?.setSize(s.x, s.y); this.reflection?.setSize(s.x, s.y); this.showroom?.resize(s.x, s.y); this._applyText(); this.hud?.resize(); this.touch?.resize(); this._fit?.(); }

  _listen() {
    bus.on('wallet:changed', (w) => { if (w === this.wallet) this.hud.setMoney(w, true); }); addEventListener('resize', () => this._resize()); addEventListener('orientationchange', () => setTimeout(() => this._resize(), 350)); // o iOS só informa o tamanho certo depois de girar
    document.addEventListener('contextmenu', (e) => { if (!e.target.closest?.('input, textarea')) e.preventDefault(); }); // toque longo e botão direito não abrem menu sobre o jogo
    this.canvas.addEventListener('click', () => { this.audio.init(); if (this.state === 'playing' && !this.ui.isOpen) this.input.requestPointerLock(); });
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && Settings.data.touchControls === 'auto' && !this.touchSeen) { this.touchSeen = true; if (this.state === 'playing' && !this.ui.isOpen) this._applyTouch(); } }, true);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing') { this.saveGame(); this.pause(); } if (document.hidden) this.audio.suspend(); else { this.audio.resume(); this.fresh = 6; } });
    // vitrine: arrastar gira, pinça e roda aproximam
    const P = new Map(), free = (t) => this.cam.orbit && !t.closest?.('.box, .stagebar, .panel-msg'); addEventListener('pointerdown', (e) => { if (free(e.target)) P.set(e.pointerId, [e.clientX, e.clientY]); }); addEventListener('pointermove', (e) => { const o = P.get(e.pointerId); if (!o || !this.cam.orbit) return; if (P.size === 1) this.cam.drag(e.clientX - o[0], e.clientY - o[1]); else { const q = [...P].find(([k]) => k !== e.pointerId)[1], a = Math.hypot(o[0] - q[0], o[1] - q[1]), b = Math.hypot(e.clientX - q[0], e.clientY - q[1]); if (a > 8 && b > 8) this.cam.pinch(a / b); } P.set(e.pointerId, [e.clientX, e.clientY]); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => P.delete(e.pointerId)); addEventListener('wheel', (e) => { if (free(e.target)) this.cam.pinch(Math.exp(e.deltaY * 0.0011)); }, { passive: true });
  }

  // ================================================================== configurações
  _applyText() { document.documentElement.style.setProperty('--k', ((Settings.data.textSize || 1) * clamp(innerHeight / 900, 1, 1.4)).toFixed(3)); /* tela grande fica mais longe do olho: o texto cresce junto */ document.documentElement.lang = { pt: 'pt-BR', en: 'en', es: 'es' }[Settings.data.language] || 'pt-BR'; }
  /** Dentro do túnel a luz do dia some aos poucos e volta na saída. */
  _tunnel(dt) { const p = this.camera.position, on = this.layout.regions.inTunnel(p.x, p.z) && p.y < groundHeight(p.x, p.z) + 7 ? 1 : 0; this.env.shade += (on - this.env.shade) * Math.min(1, dt * 3);
    const f = (this.player.vehicle || this.player).pos, r = this.layout.regions.roadAt(f.x, f.z, 9), A = LIGHT.uTunA.value, B = LIGHT.uTunB.value; if (!r || !r.road.tunnel) { A.w = 0; return; } // eixo do túnel junto do carro, para a pintura refletir a abóbada
    const P = r.p, Q = r.road.pts[r.i + 1] || P, dx = P.dx + (Q.dx - P.dx) * r.t, dz = P.dz + (Q.dz - P.dz) * r.t, n = Math.hypot(dx, dz) || 1, [t0, t1] = r.road.tunnel; A.set(P.x + (Q.x - P.x) * r.t, r.y, P.z + (Q.z - P.z) * r.t, clamp(Math.min(r.s - t0, t1 - r.s) / 9 + 0.35, 0, 1)); B.set(dx / n, dz / n, r.s, r.road.w / 2 + 0.75);
  }
  _where(x, z) { const w = this.layout.regions.placeAt(x, z); return { place: w?.zone || '', street: w?.road && w.road !== w.zone ? w.road : w?.zone ? '' : streetAt(x, z) }; }
  _applyEffects() { const S = Settings, f = { bloom: S.effect('bloom'), rays: S.effect('rays'), grade: S.effect('grade'), vol: S.effect('volumetric'), ao: S.effect('ao'), mb: S.effect('motion') && !S.calm && S.data.camera.blur > 0 }; LIGHT.uLampC.value.setRGB(1, f.grade ? 0.82 : 0.91, f.grade ? 0.58 : 0.82); /* sem o filtro de cor, o poste amarelo deixaria tudo marrom */ this.post.configure({ motion: f.mb ? S.preset.mbSteps || 6 : 0, enabled: f.bloom || f.rays || f.grade || f.vol || f.ao || (f.mb && S.data.effects.motion === true), ao: f.ao ? S.preset.aoSteps || 6 : 0, grain: S.effect('film') ? 0.022 : 0, bloom: f.bloom, rays: f.rays, grade: f.grade, volumetric: f.vol ? S.preset.volSteps : 0, samples: S.preset.msaa }); this.reflection.enabled = S.effect('reflections') || (S.data.streets === 'espelhado' && S.data.effects.reflections === 'auto' && S.data.quality !== 'baixa'); this.reflection.scale = S.preset.reflScale * S.live.refl; this.probe.enabled = !!S.preset.probe && S.data.effects.reflections !== false; this.probe.hidden = [this.glow.mesh, this.env.rain, this.fx.points, this.fx.marks, this.carGround.light, this.carGround.shadow, this.builder.lampCones]; this._resize(); }
  /** O jogador usa os botões da tela? (vale também com um menu aberto, quando eles somem) */
  get byTouch() { const t = Settings.data.touchControls; return t === 'sempre' || (t === 'auto' && (isMobile() || !!this.touchSeen)); }
  _applyTouch() { this.touch.setEnabled(this.byTouch && this.state === 'playing' && !this.ui.isOpen); }
  onSettingsChanged(k, auto) {
    this.fresh = 20; this._photo = false;
    if (!auto && /^(quality|resolution|effects|streets|shadows|viewDistance|autoAdjust|fpsLimit)/.test(k)) this.perf.clear(); if (k === 'shadows') this.env.applyQuality(); if (k === 'quality' && Settings.data.quality !== 'baixa') setTextureScale(1); if (k === 'monitor') this.panel.set(Settings.data.monitor);
    if (k === 'quality') { this._pixelRatio(); this.env.applyQuality(); this.builder.applyQuality?.(); this.builder.rebuildTrees(); this.props.rebuild(); this.builder.cull.reset(); this.vehicles.setLodDistance(Settings.preset.vehicleLod); this._applyEffects(); } else if (k === 'resolution') { this._pixelRatio(); this._resize(); } else if (k.startsWith('effects') || k === 'streets' || k === 'reduceMotion' || (k === 'camera.blur' && Settings.data.camera.blur > 0 !== this.post.mb > 0)) this._applyEffects();
    if (k.startsWith('volume')) this.audio.applyVolumes(); if (k === 'textSize' || k === 'language') { setLanguage(Settings.data.language); this._applyText(); this.hud.L = {}; this.hud.setMoney(this.wallet); this.touch.build(); for (const p of this.ui.stack) p.refresh(); } if (k === 'touchSteer') this.touch.build();
    if (/^(driveMode|assists|gearbox|autoClutch|damage)/.test(k)) this._configureCar();
  }
  applyAllSettings() { for (const k of ['quality', 'volume', 'textSize', 'touchSteer', 'driveMode', 'resolution']) this.onSettingsChanged(k); this.input.applyKeys(); }
  _configureCar() { const v = this.player.vehicle; if (v?.phys) v.configureDriving(Settings.driving()); }

  // ================================================================== partida
  resetWorld() {
    this.race.cleanup(); this.traffic.clear(); this.fx.clear(); this.instruments.attach(null); this._leaveVehicle(); this.garage = newGarage(); this.flags = Object.fromEntries([...GIFTS.map(([k]) => k), 'ruaLimpa'].map((k) => [k, true])); this.vehicles.clear(); this.vehicles.spawnFromLayout(this.layout.parking); this.workshop.restore(null); this.wallet = new Wallet(); this.fines = new Fines(); this.trap.reset(); this.hud.setMoney(this.wallet); this.hud.setTimer(null); this.setWaypoint(null); this.radio.set(-1);
    const s = this.layout.spawn; this.player.place(s.x, s.z, s.heading); this._before = null; this.env.fixed = false; this.env.minutes = Settings.data.cityTime === 'noite' ? 1200 : 600; this.env.day = 1; this.env.setWeather('limpo', true); Object.assign(this.cam, { yaw: s.heading - 1.05, pitch: -0.12, zoom: 1, carCam: 'longe' }); this.drift = { score: 0, combo: 0, comboT: 0, mult: 1, show: 0 }; this.raceEnd = null; this.fuelWarn = false;
  }
  loadState(d) {
    const back = dropRetired(d); this.resetWorld(); this.wallet = new Wallet(d.economy); this._refund = back; if (back) this.wallet.receive(back, 'WiseTech Motors: devolução da moto'); this.fines = new Fines(d.fines); this.hud.setMoney(this.wallet); if (Array.isArray(d.vehicles) && d.vehicles.length) { this.vehicles.clear(); this.vehicles.restore(d.vehicles.filter((c) => c.owned || c.id === d.currentVehicle || (c.locked && this.layout.parking.some((p) => p.id === c.id)))); /* carro que não é seu e ficou largado na rua não volta, nem o exposto que saiu da loja */ this.vehicles.spawnFromLayout(this.layout.parking.filter((p) => p.locked && !this.vehicles.byId(p.id))); this._freeSpots(); }
    this.garage = Array.isArray(d.garage) ? d.garage : []; this.workshop.restore(d.workshop); this.race.restore(d.races); this.radio.set(d.radio ?? -1); const p = d.player || this.layout.spawn; this.player.place(p.x, p.z, p.heading ?? 0); this.env.restore(d.world); if (d.camera) { const { carCam, yaw, pitch, zoom } = d.camera; Object.assign(this.cam, { carCam: carCam || 'longe', yaw: yaw ?? 0, pitch: pitch ?? -0.15, zoom: zoom ?? 1 }); }
    this.flags = { ...(d.flags || {}) }; this._gifts(); this._clearStreet(d.currentVehicle); const v = d.currentVehicle && this.vehicles.byId(d.currentVehicle), yaw = d.camera?.yaw; if (v) { this.enterVehicle(v); if (yaw != null) this.cam.yaw = yaw; } else this._ensureCar();
  }
  /** Partida salva antes de um prédio novo existir: o carro que ficou dentro dele vai para a rua mais próxima. */
  _freeSpots() {
    const V = this.vehicles.vehicles, B = this.layout.buildings; for (const p of this.layout.parking) { const v = p.locked && V.find((o) => o.id === p.id && o.locked); if (v && Math.hypot(v.pos.x - p.x, v.pos.z - p.z) > 1) this.race._put(v, { x: p.x, z: p.z, h: p.heading }); } // carro exposto volta para o lugar dele na loja
    for (const v of V) {
      if (v.locked) continue; const { x, z } = v.pos, r = 1.2; if (!B.some((b) => Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r) && !V.some((o) => o.locked && Math.hypot(o.pos.x - x, o.pos.z - z) < 3)) continue;
      const s = this.graph.nearest(x, z), at = this.dealer.freeSpot({ x: s.x - Math.cos(s.h) * 5.3, z: s.z + Math.sin(s.h) * 5.3, heading: s.h }); this.race._put(v, { x: at.x, z: at.z, h: at.heading });
    }
  }
  /** Partida salva antes da chegada de um carro de presente: ele entra uma única vez, já guardado na garagem. */
  _gifts() {
    this._stored = 0; for (const g of GIFTS) { if (this.flags[g[0]]) continue; this.flags[g[0]] = true; if (!this.vehicles.byId(g[1]) && !this.garage.some((c) => c.id === g[1])) { this.garage.push(storedCar(g)); this._stored++; } }
  }
  /** Partida salva antes da 0.15.1, quando os carros começavam na rua: uma única vez, fica só o que o jogador dirige e os outros dele vão para a garagem. */
  _clearStreet(current) {
    this._cleared = 0; if (this.flags.ruaLimpa) return; this.flags.ruaLimpa = true;
    for (const v of [...this.vehicles.vehicles]) { if (v.locked) continue; if (!v.owned) this.vehicles.remove(v); else if (v.id !== current) { this.garage.push(v.serialize()); this.vehicles.remove(v); this._cleared++; } }
  }
  /** O jogador está sempre ao volante. Sem carro (partida antiga salva a pé, carro guardado), assume o mais próximo dos seus. */
  _ensureCar() {
    if (this.player.vehicle) return; const p = this.player.pos, big = (v) => (BIG.includes(v.baseSpec.style) ? 1 : 0), d = (v) => Math.hypot(v.pos.x - p.x, v.pos.z - p.z), G = this.layout.pois.find((q) => q.type === 'garagem').spawn;
    let v = this.vehicles.vehicles.filter((q) => q.owned && !q.testDrive).sort((a, b) => big(a) - big(b) || d(a) - d(b))[0]; if (!v && this.garage.length) v = this.dealer.retrieve(this.garage.find((c) => c.id === MAIN_CAR) || this.garage[0], G).vehicle; if (!v) v = this.vehicles.spawn('popi', { ...this.dealer.freeSpot(G), color: 0xc62828, owned: true, id: 'carro-jogador' }); this.enterVehicle(v);
  }
  startPlaying(msg) { this.builder.finishNow(); this.ui.closeAll(); this.state = 'playing'; this.hud.show(true); this.hud.setMoney(this.wallet); this._applyTouch(); this.cam.snap(); this.input.requestPointerLock(); this.input.endFrame(); this.autosave = AUTOSAVE; this.audio.init(); if (msg) this.hud.toast(msg, 'ok', 3800); if (Settings.data.hud.tips && !this.quick && this.touch.enabled) this.hud.toast('Pedais: desça o dedo para aliviar e suba para usar o nitro ou o freio de mão', '', 6400); if (Settings.data.hud.tips && !this.quick) this.hud.toast(this.touch.enabled ? 'Arraste o lado direito da tela para girar a câmera' : `${T('Clique na tela para olhar com o mouse')}. ${this.input.hint('phone')}: ${T('celular')}, ${this.input.hint('map')}: ${T('mapa')}`, '', 5200); this.clock.getDelta(); }
  serialize() { const pl = this.player, v = pl.vehicle?.testDrive ? this._before : pl.vehicle; return { player: pl.serialize(), economy: this.wallet.serialize(), fines: this.fines.serialize(), vehicles: this.vehicles.serialize(), currentVehicle: v?.id ?? null, garage: this.garage, workshop: this.workshop.serialize(), races: this.race.serialize(), radio: this.radio.serialize(), flags: this.flags, world: this.env.serialize(), camera: this.cam.serialize() }; }
  async saveGame() { if (this.state !== 'playing') return { ok: false, error: T('nenhuma partida em andamento') }; if (this.quick) return { ok: false, error: T('a corrida rápida não é salva') }; const r = await SaveSystem.saveGame(this.serialize()); if (!r.ok) this.hud.toast(`${T('Não foi possível salvar')}: ${r.error}`, 'err'); return r; }

  // ================================================================== trocar de carro
  /** Coloca o jogador ao volante na hora (carregar partida, compra, corrida, troca). */
  enterVehicle(v) { this.player.take(v); this._onDriving(v); this.cam.yaw = v.heading; this.cam.snap(); }
  _onDriving(v) { v.left = false; if (v.traffic) this.traffic.release(v); this.vehicles.current = v; v.startDriving(Settings.driving()); this.audio.setEngineTimbre(v.spec.voice, v.spec.redline, v.mods.exhaust); this.audio.event('start'); this.instruments.attach(v); this.cam.relYaw = this.cam.relPitch = 0; this.lineLock = false; if (this._lc) this._lc.on = false; }
  _leaveVehicle() { this.player.leave(); this.instruments.attach(null); this.vehicles.current = null; }
  /** Troca de carro durante o jogo. O anterior fica estacionado onde está; o de test-drive volta para a loja. */
  switchCar(v) { const old = this.player.vehicle; if (old === v) return; this.enterVehicle(v); if (old?.testDrive) this._returnTest(old); else if (old && !old.owned) old.left = true; /* do trânsito: some quando você se afasta */ this.audio.door(); this.hud.toast(`${T('Você está dirigindo')}: ${v.spec.name}`, 'ok', 2200); }

  /** Troca de carro pela garagem ou pela loja: o seu anterior vai para a garagem, não fica largado na rua. */
  swapCar(v) { const old = this.player.vehicle; this.switchCar(v); if (old && old !== v && old.owned && !old.testDrive) this.dealer.store(old); }

  // ================================================================== laço
  _frame(now) {
    const lim = Settings.data.fpsLimit; if (lim && now - (this._last || 0) < 1000 / lim - 1.5) return; const since = now - (this._last || now); this._last = now; if (this.lost) return; this.perf.begin(); const dt = Math.min(0.1, this.clock.getDelta()), I = this.input, open = this.ui.isOpen, st = this.state; this.time += dt; I.poll(); I.menuMode = open || st !== 'playing';
    if (open) this._menuInput(); else if (st === 'playing') { if (I.wasPressed('pause')) this.pause(); else if (I.wasPressed('map')) this.openMap(); else if (I.wasPressed('phone')) this.openPhone(); }
    this.hud.el.classList.toggle('calm', open || this.showroom.active); this.audio.duckMenu = open; const show = this.showroom.active; if (show) { this.showroom.update(dt); if (this.cam.orbit) this.cam.updateOrbit(dt); } else if (st === 'playing' && !this.ui.isOpen) this._updatePlaying(dt); else if (st === 'menu') this._menuCamera(dt); else if (this.cam.orbit) this.cam.updateOrbit(dt);
    if (st === 'playing') { if (this.ui.isOpen || show) this._audioPaused(dt, show); if ((this._sec = (this._sec || 0) + dt) >= 1) { const el = this._sec; this._sec = 0; const got = this.workshop.tick(el); if (got) { const n = got.reduce((s, o) => s + (o.items?.length || 1), 0); if (!open) this.hud.toast(`${n} ${T(n > 1 ? 'peças chegaram à oficina' : 'peça chegou à oficina')}`, 'ok', 3600); } this.workshopUI.p && this.workshopUI.tick?.(got); this.phoneUI.tick(got); } }
    if (this._still(st, show, since)) { I.endFrame(); this.perf.reset(600); this.panel.update(dt); return; }
    this.renderer.info.reset(); if (show) this.showroom.render(this.post, this.camera, dt); else this._renderWorld(dt, st); I.endFrame(); this.perf.end(); this.perf.tick(since, (st === 'playing' && !open) || show, show); this.panel.update(dt);
  }
  /**
   * Atrás de um menu a cena está parada: guarda a última imagem em vez de desenhar a cidade de novo a cada quadro
   * (era isso que travava os menus em aparelhos fracos). `fresh` pede mais alguns quadros quando algo muda.
   * No menu principal a cena se move a 30 FPS; se nem isso o aparelho aguenta, vira uma foto.
   */
  _still(st, show, since) {
    const key = `${st}|${this.ui.isOpen}|${show}|${!!this.cam.orbit}`; if (key !== this._sk) { this._sk = key; this.fresh = Math.max(this.fresh || 0, 4); this._ms = this._mn = 0; } if (this.fresh > 0) { this.fresh--; return false; }
    if (show || this.cam.orbit) return false; if (st === 'playing') return this.ui.isOpen; if (st !== 'menu') return false;
    if (this._photo) return true; if ((this._mf = !this._mf) && since < 25) return true; this._ms += Math.min(since, 400); if (++this._mn >= (this._ms > 900 ? 3 : 14)) { if (this._ms / this._mn > 90) this._photo = true; this._ms = this._mn = 0; } return false;
  }
  _menuInput() {
    const I = this.input, P = I.pad.pressed, codes = I.pressedCodes, a = document.activeElement, text = a && (a.type === 'text' || a.type === 'number' || a.tagName === 'SELECT'), range = a?.type === 'range'; if ((codes.has('Escape') || P.has('nav:voltar')) && performance.now() - (this.pausedAt || 0) > 280) { this.ui.back(); return; }
    for (const d of ['up', 'down', 'esq', 'dir', 'ok']) if (P.has(`nav:${d}`)) this.ui.nav(d); if (!text) for (const [c, d] of [['ArrowUp', 'up'], ['ArrowDown', 'down'], ['ArrowLeft', 'esq'], ['ArrowRight', 'dir']]) if (codes.has(c) && !(range && (d === 'esq' || d === 'dir'))) this.ui.nav(d); if (codes.has('KeyM') && this.ui.top?.o.cls === 'map') this.ui.back();
  }
  _renderWorld(dt, st) {
    const pl = this.player, f = (pl.vehicle || pl).pos; if (st !== 'playing' || !this.ui.isOpen) { this.env.update(dt, st === 'menu' ? this.camera.position : f, this.camera); this._tunnel(dt); } this.vehicles.updateLod(this.camera.position); this.builder.update(dt, this.camera, this.env); this.props.update(dt, this.camera, this.env); this.fx.update(this.ui.isOpen ? 0 : dt, this.env, this.scene.fog); this.carGround.update(this.vehicles.vehicles, this.camera.position, { dark: Math.max(this.env.night, this.env.shade * 0.9, this.env.w.rain * 0.3), wet: STREET.value.x, mirror: STREET.value.y, tunnel: this.env.shade, current: this.vehicles.current }); this.glow.update(this.vehicles.vehicles, this.camera.position, this._glowOpts(st));
    // o que não aparece não é desenhado: distância e tamanho para tudo, cidade menor nos reflexos, oclusão só na imagem principal
    const cp = this.camera.position, P = Settings.preset, C = this.builder.cull, cur = this.vehicles.current; this.scene.updateMatrixWorld(); C.update(dt, cp, this.scene.fog.far, P.minSize); const half = Settings.live.shadow < 1, SM = this.renderer.shadowMap; this._odd = !this._odd; const dark = this.env.shadowless; SM.autoUpdate = !half && !dark; if (this.probe.enabled || this.reflection.enabled) { C.shrink(230, P.minSize * 2.5); if (!half || this._odd) this.probe.update(this.scene, cp); this.reflection.render(this.scene, this.camera); C.restore(); }
    C.occlude(this.camera, this.vehicles.vehicles, cur, Settings.shadowSize && !dark ? 100 : 0); if (half && !dark) SM.needsUpdate = this._odd; this.post.updateGrading(this.env); this.post.glow = Settings.light(1, 0.14); this.post.setMotion(this.camera, st === 'playing' && !this.cam.orbit ? cur : null, cur ? 0.0145 * Settings.data.camera.blur * clamp((cur.speed - 9) / 30, 0, 1) : 0, this.vehicles.vehicles); this.post.render(this.scene, this.camera, this.env, dt); C.reveal();
  }
  _glowOpts(st) { const e = this.env, o = this._go || (this._go = {}); o.dark = Math.max(e.night, e.shade * 0.9, e.w.rain * 0.35, e.w.fog * 0.6); o.soft = Math.min(1, e.w.fog + e.w.rain * 0.7); o.bloom = this.post.enabled && this.post.bloom; o.k = Settings.light(1, 0.22); o.far = Math.min(700, this.scene.fog.far * 0.9); o.inside = st === 'playing' && this.cam.carCam === 'cockpit' ? this.vehicles.current : null; return o; }
  /** Carro que abre a tela inicial: o principal, na vaga da avenida; se saiu de lá, o primeiro da fila; se não há nenhum, só a cidade. */
  _menuCar() { let a = null; for (const v of this.vehicles.vehicles) { if (!v.owned || v.pos.x < -86 || v.pos.x > -46 || Math.abs(v.pos.z - 5.2) > 0.8) continue; if (v.id === MAIN_CAR) return v; if (!a || v.pos.x > a.pos.x) a = v; } return a; }
  _menuCamera(dt) {
    // passeio lento: o carro do jogador na avenida, depois orla, centro e anel, sempre com algo em primeiro plano
    const car = this._menuCar(), wide = this.camera.aspect > 1, q = wide ? 1 : 1.42, cx = car?.pos.x, cz = car?.pos.z, t = (this._mt = (this._mt || 0) + dt), S = [...(car ? [[[cx + 7.6 * q, 1.5, 0.1], [cx + 5.4 * q, 1.15, -0.1], [cx, 0.75, cz]]] : []), [[-300, 13, 512], [120, 10, 505], [-60, 24, 380]], [[-20, 26, -150], [60, 20, 60], [40, 12, 200]], [[-250, 95, -230], [240, 110, -210], [0, 8, 60]]], D = 17, k = Math.floor(t / D) % S.length, u = (t % D) / D, [a, b, c] = S[k]; this.camera.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u); this.camera.up.set(0, 1, 0); this.camera.lookAt(...c); if (car && !k) { const f = Math.tan(27.5 * Math.PI / 180); if (wide) this.camera.rotateOnWorldAxis(UP, Math.atan(Math.min(0.62, innerHeight > 480 ? 500 / innerWidth : Math.min(480 / innerWidth, 0.66)) * f * this.camera.aspect)); else this.camera.rotateX(-Math.atan(0.3 * f)); } /* o carro fica fora dos botões: à direita na tela deitada, em cima na tela em pé */ if (this.camera.fov !== 55) { this.camera.fov = 55; this.camera.updateProjectionMatrix(); } this.signals.update(dt); this.traffic.update(dt, { x: c[0], z: c[2] }, this._obstacles(null), null); this.vehicles.update(dt, { x: c[0], z: c[2] }, this.env);
  }
  /** O que o trânsito precisa enxergar. Os objetos são reaproveitados de um quadro para o outro. */
  _obstacles(me) { const L = this._ob || (this._ob = []), P = this._obP || (this._obP = []), V = this.vehicles.vehicles; L.length = V.length; for (let i = 0; i < V.length; i++) { const o = V[i], q = P[i] || (P[i] = {}); q.x = o.pos.x; q.z = o.pos.z; q.r = o.spec.W / 2; q.len = o.spec.L; q.self = o; q.player = o === me; L[i] = q; } return L; }

  _updatePlaying(dt) {
    this._ensureCar(); const I = this.input, V = this.vehicles; if (I.wasPressed('monitor')) { const k = ['desligado', 'fps', 'completo']; Settings.set('monitor', k[(k.indexOf(Settings.data.monitor) + 1) % 3]); this.panel.set(Settings.data.monitor); } if (I.wasPressed('camera')) this.hud.toast(this.cam.toggleMode(), '', 1200); const prompt = this._interactions();
    if (this.ui.isOpen) return; const v = this.player.vehicle; this._drive(v, dt); if (this.ui.isOpen) return;
    // ---- cidade viva
    const here = v.pos; this.signals.update(dt); this.traffic.off = !!this.race.noTraffic; const px = here.x, pz = here.z; this.traffic.update(dt, here, this._obstacles(v), (car) => this.audio.honk(Math.hypot(car.pos.x - px, car.pos.z - pz))); this._testDrive(dt);
    (this.slip ||= new Slipstream()).update(dt, this.vehicles.vehicles); const ev = this.race.update(dt); if (ev) this._raceEvent(ev); if (this.raceEnd && (this.raceEnd.t -= dt) <= 0) { const r = this.raceEnd.ev; this.raceEnd = null; this._raceResult(r); }
    // ---- física em sub-passos
    const n = Math.max(1, Math.ceil(dt * 60 - 0.01)), bx = px, bz = pz; V.pilot = this.cam.carCam !== 'cockpit'; for (let i = 0; i < n; i++) V.update(dt / n, here, this.env); this._bounds(v, bx, bz); this.trap.update(dt, v, bx, bz); this._impacts(v, dt);
    this.cam.update(dt, I, v); this._driftScore(v, dt); this._gps(dt); this.hud.setPrompt(this.lcOn && !this.race.active ? this._lcPrompt() : prompt); this._sprint(v, v.controls, dt); const inside = this.cam.carCam === 'cockpit', S = Settings.data, sg = v.model.lights, blink = !!sg && (sg.left > 0 || sg.right > 0); if (blink !== this._bl && v.signal) this.audio.play('ferro6', { vol: 0.05, rate: blink ? 2.4 : 2, send: 0 }); this._bl = blink;
    this.instruments.update(dt, { near: inside, units: S.units, blink, modeName: MODES[S.driveMode].label.toUpperCase(), night: this.env.night, clock: this.env.clockText, station: this.radio.station?.name, street: streetAt(here.x, here.z) || '', gps: this.gpsText }); this._audio(dt, v, inside); this._hud(dt, v, inside, blink);
    if (this.touch.enabled) this.touch.update({ use: this._use, swap: v.speed < 4 && !this.race.active, clutch: v.phys?.box === 'manual' && !v.phys.forceAuto && !Settings.data.autoClutch, nitro: v.phys?.nitroMax > 0 && v.phys.nitro > 0.05, launch: v.speed < 1.5 && !v.spec.electric, manual: v.phys && !(v.phys.box === 'auto' || v.phys.forceAuto) }, { launch: this.lcOn, handbrake: this.lineLock, shiftUp: v.phys?.shiftNow(v.controls.throttle) }, v.gear, !this.lcOn ? 'Launch' : this._lc.held ? 'Solte' : this.race.hold ? 'Espere' : 'Acelere'); this.autosave -= dt; if (this.autosave <= 0) { this.autosave = AUTOSAVE; if (!this.quick && !this.race.active) this.saveGame().then((r) => r.ok && this.hud.toast('Progresso salvo', '', 1300)); }
  }

  /** Comandos do jogador ao volante. */
  _drive(v, dt) {
    const I = this.input, c = v.controls, P = v.phys, S = Settings.data; if (!P) return; I.driveAxis(c, dt, !!P.m.drag || !!this.race.hold || this.lcOn || v.speed < 2); this.gas = c.throttle; c.handbrake = I.isDown('handbrake'); if (c.handbrake !== this._hb) { this._hb = c.handbrake; this.audio.event(c.handbrake ? 'hbOn' : 'hbOff'); if (c.handbrake) I.vibrate(0.2, 0.3, 70); } c.nitro = I.isDown('nitro'); c.hold = !!this.race.hold; this._lineLock(v, c); this._launch(v, c); if (this.race.hold) { const warm = this.lineLock && c.throttle > 0.4; c.brake = warm ? 0 : 1; c.handbrake = !c.launch; } this.race.rules?.control?.(v, c); if (this.raceEnd) { c.throttle = 0; c.brake = Math.max(c.brake, 0.6); }
    const up = I.wasPressed('shiftUp'), dn = I.wasPressed('shiftDown'); if (up || dn) { // borboletas: num câmbio com trocas, assumem o comando por 6 s
      if (P.box === 'auto') { if (!this._mw) { this._mw = true; this.hud.toast(`${T('Câmbio automático. Para trocar as marchas você mesmo, abra Tração e câmbio')} (${this.input.hint('drivetrain')})`, '', 3600); } } else { if (P.forceAuto) { P.forceAuto = false; this._tip = 6; } else if (this._tip > 0) this._tip = 6; if (up) { this._down = 0; P.shift(1); } else if (this._down || (P.gear > 1 && !P.fits(P.gear - 1))) { this._down = Math.min(3, (this._down || 0) + 1); this._downT = 0.8; } else P.shift(-1); }
    }
    this._down = this._memShift(P, c, dt);
    if (this._tip > 0 && (this._tip -= dt) <= 0) P.forceAuto = v.autoShift;
    if (I.wasPressed('driveMode')) { const k = Object.keys(MODES), m = k[(k.indexOf(S.driveMode) + 1) % k.length]; Settings.set('driveMode', m); this._configureCar(); this.hud.toast(`${T('Modo')} ${T(MODES[m].label)}: ${T(MODES[m].tip)}`, 'ok', 2400); } const sig = (k) => { v.signal = v.signal === k ? 0 : k; }; if (I.wasPressed('signalLeft')) sig(1); if (I.wasPressed('signalRight')) sig(-1); if (I.wasPressed('hazard')) sig(2);
    if (I.wasPressed('lights')) { v.lightsMode = { auto: 'on', on: 'high', high: 'off', off: 'auto' }[v.lightsMode] || 'auto'; this.hud.toast(`${T('Faróis')} ${T(LIGHTS[v.lightsMode])}`, '', 1200); }
    if (I.wasPressed('highBeam')) { if (v.lightsMode === 'high') v.lightsMode = v._low || 'auto'; else { v._low = v.lightsMode === 'off' ? 'auto' : v.lightsMode; v.lightsMode = 'high'; } this.hud.toast(v.lightsMode === 'high' ? 'Farol alto' : 'Farol baixo', '', 1000); } if (I.wasPressed('radio')) { const n = this.radio.cycle(); this.hud.toast(n ? `${T('Rádio')}: ${n}` : 'Rádio desligado', '', 1600); if (n) this.hud.caption(`[${T('música')}: ${n}]`); } if (I.wasPressed('reset')) this.resetCar(v); if (I.wasPressed('telemetry')) Settings.set('hud.telemetry', !S.hud.telemetry);
    // seta desliga sozinha depois da curva
    if (Math.abs(v.signal) === 1) { const turning = v.steer * v.signal > 0.12; if (turning) this._sig = true; else if (this._sig && Math.abs(v.steer) < 0.03) { v.signal = 0; this._sig = false; } } if (S.driveMode === 'arcade' && P.nitroMax && !P.nos) P.nitro = Math.min(P.nitroMax, P.nitro + dt * 0.12);
    if (S.assists.brake && !this.race.active) this._autoBrake(v, c); if (v.fuel <= 0 && !this.fuelWarn) { this.fuelWarn = true; this.hud.toast('Sem combustível. Pelo celular você chama o guincho.', 'err', 4200); } if (v.fuel > 0) this.fuelWarn = false;
    for (const e of (v.events || []).splice(0)) { if (e === 'bottom') { if (this._bt > 0) continue; this._bt = 0.22; I.vibrate(0.5, 0.2, 90); this.cam.addShake(0.12); } this.audio.event(e, v.mods); if (e === 'up' && P.lastShift) { if (this.race.shifted(P.lastShift)) this.audio.ui('ok'); P.lastShift = null; } if (e === 'up' && v.speed > 3) this.cam.punch(0.35 + 0.5 * c.throttle); else if (e === 'lcGo') { this.cam.punch(1.1); if (!this.race.active) this._sp = { v, t: 0, u: 0 }; } if (e === 'pop') this.fx.exhaust(v, false); if (e === 'nogear') this.hud.toast('Marcha recusada: o motor passaria do limite', 'err', 1200); else if (e === 'stall') this.hud.toast('O motor morreu. Pise na embreagem e acelere.', 'err', 2200); else if (e === 'chute') { this.hud.toast('Paraquedas aberto', '', 1400); this.cam.addShake(0.18); I.vibrate(0.6, 0.4, 260); } else if (e === 'lcGo') I.vibrate(0.6, 0.4, 260); if (e === 'up' && v.engine.boost > 0.4 && v.rpm > v.spec.redline * 0.7) { this.fx.exhaust(v, false); this.audio.event('pop'); } }
    if (this._bt > 0) this._bt -= dt; if (P.nos) this.fx.exhaust(v, true); if (P.launch === 'armed' && Math.random() < dt * 9) { this.fx.exhaust(v, false); this.audio.event('pop'); } const sk = Math.max(...v.skid); if (sk > 0.35 && v.speed > 5 && (this._rb = (this._rb || 0) + dt) > 0.12) { this._rb = 0; I.vibrate(0, sk * 0.35, 120); }
  }
  /** Redução pedida cedo demais, no meio da freada: fica guardada e entra assim que o giro permite. Devolve quantas ainda faltam. */
  _memShift(P, c, dt) {
    if (!this._down) return 0; if (c.throttle > 0.6 || P.gear < 2) return 0;
    if (P.fits(P.gear - 1)) { if (P.shiftT > 0) return this._down; P.shift(-1); this._downT = 0.8; return this._down - 1; }
    if ((this._downT -= dt) <= 0) { P.shift(-1); return 0; } return this._down; // o tempo acabou: a física recusa e avisa
  }
  /** Tempo real de 0 a 100 km/h (0 a 60 mph) depois de uma saída com launch control. */
  _sprint(v, c, dt) {
    const s = this._sp; if (!s) return; const mph = Settings.data.units === 'mph', goal = mph ? 26.822 : 27.778, u = v.speed; s.t += dt; if (s.v !== v || c.throttle < 0.4 || c.brake > 0.2 || s.t > 20) { this._sp = null; return; }
    if (u >= goal) { const t = s.t - (dt * (u - goal)) / Math.max(0.01, u - s.u); this._sp = null; this.hud.toast(`${T(mph ? '0 a 60 mph em' : '0 a 100 km/h em')} ${dec(t, 2)} s`, 'ok', 3600); } else s.u = u;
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
  /** Aviso enquanto o launch control segura o carro. */
  _lcPrompt() { const key = `<kbd>${this.input.hint('launch')}</kbd>`; return `<span>${T('Launch control armado')}: ${this._lc.held ? (this.touch.enabled ? T('solte o botão para largar') : `${T('solte')} ${key} ${T('para largar')}`) : T('acelere para largar')}</span>`; }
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

  _impacts(v, dt) {
    const cam = this.camera.position; for (const o of this.vehicles.vehicles) { const d = (o.pos.x - cam.x) ** 2 + (o.pos.z - cam.z) ** 2; if (o.driver && d < 90 * 90) this.fx.vehicle(o, dt, this.env, d < 60 * 60); if (!o.impacts.length) continue; let m = 0; for (const h of o.impacts.splice(0)) { m = Math.max(m, h.v); if (d < 6400 && h.v > 3) this.fx.sparks(h.x, h.y, h.z, Math.min(26, 4 + Math.round(h.v * 1.4)), h.nx, h.nz, Math.min(1.4, 0.5 + h.v / 18)); } o.lastImpact = m; if (o === v) { this.cam.addShake(Math.min(1.1, m / 16)); this.input.vibrate(clamp(m / 14, 0.2, 1), clamp(m / 9, 0.2, 1), 120 + m * 14); } }
  }
  _driftScore(v, dt) {
    const D = this.drift; if (this.race.active) { D.combo = 0; D.comboT = 0; return; } D.lost = false; const got = this.race.driftStep(dt, v, D); if (got > 700 && Settings.data.driveMode === 'drift' && !this.wallet.free) { const p = Math.min(150, Math.round(got / 60)); this.wallet.receive(p, 'Vídeo de drift', 'banco'); this.hud.toast(`${T('Drift de')} ${got.toLocaleString(locale())} ${T('pontos')}: +R$ ${p}`, 'ok', 2200); }
  }
  /** Borda do mundo. A leste, na faixa do dragódromo, o terreno continua. */
  _bounds(v, bx, bz) { const lim = CITY.WORLD - 14, far = bx > lim, z0 = far ? EAST.z0 + 14 : -lim, z1 = far ? EAST.z1 - 14 : lim, x1 = bz > EAST.z0 + 14 && bz < EAST.z1 - 14 ? EAST.x1 - 14 : lim, out = v.pos.x > x1 || v.pos.x < -lim || v.pos.z < z0 || v.pos.z > z1; if (!out && groundHeight(v.pos.x, v.pos.z) >= CITY.WATER_Y - 0.3) return; v.pos.x = clamp(bx, -lim, x1); v.pos.z = clamp(bz, z0, z1); v.vel.multiplyScalar(-0.2); if (v.phys) { v.phys.vx = v.vel.x; v.phys.vz = v.vel.y; } this._warn(out ? 'Fim do mapa' : 'Água à frente'); }
  _warn(t) { if (this._wt && this.time - this._wt < 4) return; this._wt = this.time; this.hud.toast(t, 'err'); }
  _testDrive(dt) { const v = this.vehicles.vehicles.find((x) => x.testDrive); if (!v) return; const D = v.testDrive; D.left -= dt; this.hud.setTimer(`${T('Test-drive')} ${Math.max(0, Math.floor(D.left / 60))}:${String(Math.max(0, Math.floor(D.left % 60))).padStart(2, '0')}`); if (D.left <= 0) this._endTestDrive(v); }

  _audio(dt, v, inside) {
    const c = this.camera, p = c.position, e = c.matrixWorld.elements; this.radio.update(true); const cam = this._ca || (this._ca = {}); Object.assign(cam, { x: p.x, z: p.z, rx: e[0], rz: e[2] }); const h = v.pos;
    this.audio.update(dt, { vehicle: v, horn: this.input.isDown('horn'), night: this.env.night, rain: this.env.w.rain, inCity: Math.abs(p.x) < 520 && Math.abs(p.z) < 520, nearSea: clamp(1 - Math.abs(p.z - (CITY.COAST_Z + 30)) / 90, 0, 1), hour: this.env.hour, surface: surfaceAt(h.x, h.z), interior: inside, others: this.vehicles.vehicles, cam, vel: v.vel, tunnel: !!this.layout.regions?.inTunnel(p.x, p.z) }); v.lastImpact = 0; (this.passBy ||= new PassBy(this.audio, this.collision)).update(v, cam, this.vehicles.vehicles, inside);
  }
  _audioPaused(dt, show) { this.radio.update(false); this.audio.update(dt, { vehicle: null, horn: false, night: this.env.night, rain: this.env.w.rain, inCity: true, nearSea: 0, hour: 12, surface: 'asfalto', paused: true, indoor: show, keepEngine: show }); }
  _hud(dt, v, inside, blink) {
    const f = v.pos, R = this.race.active ? this.race.info() : null, D = this.drift, fd = v.phys?.burn ? [`${Math.round(v.phys.hot * 100)}%`, T('Aquecendo os pneus')] : !R && D.combo > 60 ? [Math.round(D.combo).toLocaleString(locale()), `×${D.mult} ${T('drift')}`] : null; this.hud.update(dt, { env: this.env, district: districtAt(f.x, f.z), ...this._where(f.x, f.z), gps: this.gpsText, vehicle: v, x: f.x, z: f.z, camYaw: this.cam.yaw, heading: v.heading, pois: this._pois(), radars: this.trap.shown, radar: this.trap.ahead, vehicles: this.vehicles.vehicles, interior: inside, blink, race: R, freeDrift: fd, calls: this.renderer.info.render.calls });
  }
  _pois() { if (!this._pl) this._pl = [...this.layout.pois, ...(this.layout.regions?.pois || []), ...this.race.events.map((e) => ({ type: 'corrida', x: e.start.x, z: e.start.z, id: e.id, name: e.name }))]; return this.race.active ? [] : this._pl; }

  // ================================================================== interações
  _interactions() {
    this._use = false; if (this.race.active) return null;
    const I = this.input, v = this.player.vehicle, key = (a, t) => `<span>${this.touch.enabled ? '' : `<kbd>${I.hint(a)}</kbd>`}${t}</span>`, near = (type, d) => this.layout.pois.find((p) => p.type === type && Math.hypot(p.x - v.pos.x, p.z - v.pos.z) < (d || p.r)), slow = v.speed < 1.5, out = [];
    if (v.phys?.stalled) return `<span>${T('Motor apagado.')} ${this.byTouch ? `${T('Segure')} <b>${T('Embr.')}</b> ${T('e acelere')}` : `${T('Segure')} <kbd>${I.hint('clutch')}</kbd> ${T('e acelere')}`}</span>`; // fica na tela até o motor pegar
    const posto = near('posto'), ofi = near('oficina'), gar = v.testDrive ? null : near('garagem', 11), conc = near('concessionaria', 14), ev = this.race.events.find((e) => Math.hypot(e.start.x - v.pos.x, e.start.z - v.pos.z) < 11), dp = near('policia'), any = posto || ofi || gar || conc || dp || ev, act = I.wasPressed('interact'), swap = I.wasPressed('vehicle'); this._use = !!any && slow;
    if (any) out.push(slow ? key('interact', posto ? T(v.spec.electric ? 'Carregar no posto' : 'Abastecer') : ofi ? T(ofi.name) : gar ? `${T('Guardar ou retirar carro')} (${this.garage.length}/${GARAGE_SLOTS})` : conc ? T('WiseTech Motors') : dp ? T('Base da Polícia') : `${T('Largar')}: ${T(ev.name)}`) : `<span>${T('Pare para usar')}: ${T(posto?.name || ofi?.name || gar?.name || conc?.name || dp?.name || ev.name)}</span>`);
    if (act && slow && any) { if (posto) this.openFuel(v); else if (ofi) this.openWorkshop(v); else if (gar) this.openGarage(gar, v); else if (conc) this.openDealer(conc); else if (dp) this.openPolice(v); else this.startRace(ev.id); return null; }
    if (I.wasPressed('drivetrain')) { this._freeze(); this.menus.drivetrain(v, () => this.resume()); return null; }
    // carro ao lado: assume o volante dele; sem nenhum por perto, a mesma tecla abre a lista dos seus
    const next = v.speed < 4 ? this.vehicles.beside(v) : null, cop = next?.id?.startsWith?.('viatura'); if (next) out.push(key('vehicle', next.locked ? (cop ? T('Viatura da polícia') : `${next.spec.name}: ${T('em exposição')}`) : `${T('Dirigir')}: ${next.spec.name}`));
    if (swap) { if (v.speed > 4) this.hud.toast('Reduza para trocar de carro', 'err', 1300); else if (cop) this.hud.toast('A viatura é da polícia: fica na base.', 'err', 2600); else if (next?.locked) this.hud.toast('Carro de exposição. Compre ou faça test-drive na WiseTech Motors.', 'err', 3000); else if (next) this.switchCar(next); else this.openPhone('carros'); return null; }
    return out.join('') || null;
  }
}
Object.assign(Game.prototype, GameFlow);
