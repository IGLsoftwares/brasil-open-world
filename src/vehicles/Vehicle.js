/**
 * Vehicle — um veículo do mundo: estado, peças, combustível, danos, luzes e a ligação entre a
 * simulação e o modelo 3D.
 *
 * Duas físicas:
 *  - carro do JOGADOR: `CarPhysics` completa (motor, câmbio, pneus, suspensão, ABS/TCS/ESC, launch…);
 *  - trânsito, adversários e carros parados: modelo leve (bicicleta + limites de aderência e tração),
 *    para dezenas de carros caberem no quadro.
 */
import * as THREE from 'three';
import { updateChute } from './Chute.js';
import { buildVehicleModel } from './VehicleModel.js';
import { resolve, defaultMods } from './Tuning.js';
import { FLAP_DIRT } from './KitData.js';
import { CarPhysics } from '../sim/CarPhysics.js';
import { lampKind } from './lamps.js';
import { DRAG_CUT } from '../sim/Slipstream.js';
import { clamp, damp, lerp } from '../core/MathUtils.js';
import { groundHeight, surfaceAt } from '../world/CityLayout.js';

let nextId = 1;
export const newDamage = () => ({ engine: 0, body: 0, steering: 0, wheels: 0 });

export class Vehicle {
  constructor(spec, opts = {}) {
    this.baseSpec = spec;
    this.mods = { ...defaultMods(), ...(opts.mods || {}) };
    this.setup = { ...(opts.setup || {}) };
    this._resolve();
    this.color = opts.color ?? 0xcccccc;
    this.plate = opts.plate;
    this.model = buildVehicleModel(spec, this.color, this.plate, this.mods, this.spec, opts.far);
    this.object = this.model.root;
    this.object.name = `Veículo ${spec.name}`;
    this.object.rotation.order = 'YXZ';
    this.radius = spec.W / 2;
    this.lampRate = lampKind(spec).rate;
    this._start(opts);
  }

  /**
   * Reaproveita este carro do trânsito como se fosse outro do mesmo modelo: cor, lugar e estado novos, sem criar
   * nem destruir malhas, texturas e materiais. A placa continua a mesma (redesenhá-la custaria um envio à placa de vídeo).
   */
  recycle(opts) {
    if (this.model.dents.length) this.model.repair();
    this.color = opts.color ?? this.color; this.model.setColor(this.color); this._L = null; this.racer = this.testDrive = this.ai = null; this._start(opts); return this;
  }

  /** Estado inicial, de um carro novo ou reaproveitado. */
  _start(opts) {
    this.locked = !!opts.locked; // carro de exposição da concessionária
    this.traffic = false; // controlado pela IA do trânsito
    this.id = opts.id || `v${nextId++}-${this.baseSpec.id}`;
    this.owned = !!opts.owned;
    this.hand = opts.hand ?? null; // o jogador troca as marchas? null = padrão das Configurações
    (this.pos ||= new THREE.Vector3()).set(opts.x || 0, 0, opts.z || 0);
    this.heading = opts.heading || 0;
    (this.vel ||= new THREE.Vector2()).set(0, 0); // (x, z) no mundo
    this.steer = 0;
    this.fuel = opts.fuel ?? this.baseSpec.fuelCap * 0.7;
    this.controls = { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false, launch: false, clutch: 0, analog: false };
    this.driver = null;
    this.phys = null;
    this.engineOn = false;
    this.lightsMode = opts.lightsMode || 'auto'; // auto | on | high | off
    this.signal = 0; // -1 direita, 1 esquerda, 2 alerta
    this.headlightsOn = this.braking = this.reversing = false;
    this.rpm = 0; this.gear = 'N'; this.slip = 0; this.boost = 0; this.temp = opts.temp ?? 60;
    this.skid = [0, 0, 0, 0];
    this.lastImpact = 0; this.impacts = [];
    this.doorOpen = this.doorTarget = 0;
    this.hoodOpen = this.hoodTarget = 0;
    this.lean = 0;
    this.damage = { ...newDamage(), ...(opts.damage || {}) };
    this.dirt = opts.dirt ?? 0.05;
    this.odo = opts.odo || 0; // quilômetros rodados
    this.damageScale = 1;
    this.pitch = this.pitchVel = this.roll = this.rollVel = this.bodyY = this.bodyYVel = 0;
    this.groundY = groundHeight(this.pos.x, this.pos.z);
    this.terrainPitch = this.terrainRoll = 0;
    this.wheelSpin = 0; this.sleeping = true; this.display = null; this.lastAccel = 0; this.yawRate = 0; this.wheelspin = 0; this.shiftTimer = 0; this.gearN = 1;
    this.blink = 0;
    if (opts.dents) for (const d of opts.dents) this.model.deform(d.x, d.y, d.z, d.nx, d.nz, d.depth, d.r);
    this.model.setDamage(this.damage.body);
    this._dirtShown = -1;
    this._updateVisuals(0, 0, { night: 0 });
    this._sync();
  }

  _resolve() {
    const r = resolve(this.baseSpec, this.mods, this.setup);
    this.spec = r.spec; this.engine = r.engine; this.effSetup = r.setup;
  }

  get speed() { return this.vel.length(); }
  get forwardSpeed() { return this.vel.x * Math.sin(this.heading) + this.vel.y * Math.cos(this.heading); }
  get kmh() { return Math.abs(this.forwardSpeed) * 3.6; }
  /** Saúde geral (1 = perfeito). */
  get health() { const d = this.damage; return clamp(1 - Math.max(d.body * 0.8, d.engine, d.steering * 0.7), 0, 1); }

  setColor(hex) { this.color = hex; this.model.setColor(hex); }
  setPlate(p) { this.plate = p; this.model.setPlate(p); }

  /** Instala peças e acertos: atualiza simulação e visual. */
  setMods(mods, setup = this.setup) {
    this.mods = { ...defaultMods(), ...mods }; this.setup = { ...setup };
    this._resolve();
    this.model.applyMods(this.mods, this.spec);
    if (this.phys) this.phys.configure(this.spec, this.engine, this.effSetup, this.phys.modeId);
    this._updateVisuals(0, 0, this._lastWorld || { night: 0 }); this._sync();
  }
  /** Tração (FWD | RWD | AWD) e câmbio (auto | seq | manual) escolhidos pelo jogador: valem na hora e ficam no carro. */
  setDrivetrain({ drive, box }) {
    const b = this.baseSpec, m = { ...this.mods }; if (drive) m.drive = drive === b.drive ? 0 : drive;
    if (box) { m.gearbox = box === 'auto' || box === (b.gearbox || 'auto') ? 0 : box; this.hand = box !== 'auto'; }
    this.setMods(m); if (this.phys) this.configureDriving(this.cfg);
  }
  /** Câmbio em uso. Sem escolha neste carro, vale o padrão das Configurações (autoShift). */
  boxMode(autoShift) { const b = this.spec.gearbox || 'auto'; return b === 'auto' || (this.hand == null ? autoShift : !this.hand) ? 'auto' : b; }
  setSetup(setup) { this.setMods(this.mods, setup); }

  repair(what = 'tudo') {
    const d = this.damage;
    if (what === 'tudo' || what === 'motor') d.engine = 0;
    if (what === 'tudo' || what === 'lataria') { d.body = 0; this.model.repair(); }
    if (what === 'tudo' || what === 'direcao') { d.steering = 0; d.wheels = 0; }
    this.model.setDamage(d.body);
  }
  wash() { this.dirt = 0; this.model.u.uDirt.value = 0; this._dirtShown = 0; }

  /** O jogador assume a direção: liga a simulação completa. */
  startDriving(cfg) {
    if (!this.phys) {
      this.phys = new CarPhysics(this.spec, this.engine, this.effSetup, cfg.mode);
      const p = this.phys; p.place(this.pos.x, this.pos.z, this.heading, this.groundY);
      p.vx = this.vel.x; p.vz = this.vel.y; p.damage = this.damage; p.temp = this.temp;
      const om = this.forwardSpeed / p.R; for (const w of p.wheels) w.w = om;
    }
    this.configureDriving(cfg);
  }
  configureDriving(cfg) {
    const p = this.phys; if (!p) return; this.cfg = cfg;
    if (p.modeId !== cfg.mode) p.configure(this.spec, this.engine, this.effSetup, cfg.mode);
    Object.assign(p.assists, cfg.assists); p.forceAuto = this.autoShift = this.hand == null ? cfg.autoShift : !this.hand; this.damageScale = cfg.damage;
  }
  stopDriving() { if (this.phys) { this.temp = this.phys.temp; this.phys = null; } this.skid = [0, 0, 0, 0]; this.controls.nitro = this.controls.launch = false; this.signal = 0; }

  /** Círculos de colisão ao longo da carroceria (coordenadas do mundo). */
  circles(out = []) {
    const s = this.spec, r = s.W / 2, n = Math.max(1, Math.round((s.L / s.W) * 1.25)), fx = Math.sin(this.heading), fz = Math.cos(this.heading), span = s.L / 2 - r * 0.92;
    for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : -span + (2 * span * i) / (n - 1), o = out[i] || (out[i] = { x: 0, z: 0, r: 0, t: 0 }); o.x = this.pos.x + fx * t; o.z = this.pos.z + fz * t; o.r = r; o.t = t; }
    out.length = n;
    return out;
  }

  localToWorldXZ(local, target = new THREE.Vector3()) {
    const c = Math.cos(this.heading), s = Math.sin(this.heading);
    target.set(this.pos.x + local.x * c + local.z * s, 0, this.pos.z - local.x * s + local.z * c);
    target.y = groundHeight(target.x, target.z) + (local.y || 0);
    return target;
  }

  /** Impulso (N·s) em um ponto do mundo. */
  applyImpulse(ix, iz, px, pz) {
    const m = this.spec.mass, I = this.phys ? this.phys.Iz : (m * (this.spec.L ** 2 + this.spec.W ** 2)) / 12, rx = px - this.pos.x, rz = pz - this.pos.z;
    this.vel.x += ix / m; this.vel.y += iz / m;
    const dr = (rz * ix - rx * iz) / I;
    if (this.phys) { this.phys.vx = this.vel.x; this.phys.vz = this.vel.y; this.phys.r = clamp(this.phys.r + dr, -5, 5); } else this.heading += clamp(dr * 0.12, -0.12, 0.12);
    this.sleeping = false;
  }

  /** Registra uma pancada: amassa, arranha e pode danificar motor/direção. v em m/s. */
  hit(v, px, pz, nx, nz, soft = 1) {
    this.lastImpact = Math.max(this.lastImpact, v);
    if (v < 1.2) return;
    const c = Math.cos(this.heading), s = Math.sin(this.heading), dx = px - this.pos.x, dz = pz - this.pos.z;
    const lx = dx * c - dz * s, lz = dx * s + dz * c, nlx = nx * c - nz * s, nlz = nx * s + nz * c, k = this.damageScale * soft / (this.spec.armor || 1), S = this.spec;
    this.impacts.push({ v, x: px, z: pz, y: this.groundY + 0.5, nx, nz });
    if (this.impacts.length > 6) this.impacts.shift();
    if (k <= 0 || v < 2.2 || this.locked) return;
    const e = (v - 2) * k, d = this.damage;
    if (this.model.level < 2 || this.phys) this.model.deform(clamp(lx, -S.W / 2, S.W / 2), S.clearance + S.H * 0.32, clamp(lz, -S.L / 2, S.L / 2), nlx, nlz, e * 0.014, 0.42 + Math.min(0.5, e * 0.03));
    d.body = clamp(d.body + e * 0.011, 0, 1);
    const front = lz > S.L * 0.28, eng = S.style === 'midus' || S.model === 'concept' || S.style === 'rearcoupe' ? lz < -S.L * 0.28 : front;
    const sk = front ? S.skid || 1 : 1; if (eng && v > 6) d.engine = clamp(d.engine + ((v - 6) * k * 0.008) / sk, 0, 0.92); // o protetor de cárter segura parte da pancada
    if (front && v > 7) { d.steering = clamp(d.steering + ((v - 7) * k * 0.012) / sk, 0, 1); if (this.phys) this.phys.damageSide = lx > 0 ? 1 : -1; }
    this.model.setDamage(d.body);
  }

  update(dt, world) {
    this._lastWorld = world;
    this.lastImpact = 0;
    const animating = Math.abs(this.doorOpen - this.doorTarget) > 0.001 || Math.abs(this.hoodOpen - this.hoodTarget) > 0.001;
    if (!this.driver && this.sleeping && this.speed < 0.05 && !animating) { this.vel.set(0, 0); return; }
    this.sleeping = false;
    const vF = this.phys && this.driver ? this._stepPlayer(dt, world) : this._stepSimple(dt, world);
    this.odo += (Math.abs(vF) * dt) / 1000;
    this._updateVisuals(dt, vF, world);
    this._sync();
    if (!this.driver && this.speed < 0.05) { this.vel.set(0, 0); if (Math.abs(this.doorOpen - this.doorTarget) < 0.001) this.sleeping = true; }
  }

  // ------------------------------------------------------------ jogador
  _stepPlayer(dt, world) {
    const p = this.phys, c = this.controls, S = this.spec;
    p.x = this.pos.x; p.z = this.pos.z; p.vx = this.vel.x; p.vz = this.vel.y; p.h = this.heading;
    let thr = c.throttle, brk = c.brake, wantReverse = false;
    if (p.box === 'auto' || p.forceAuto) { // a mesma tecla freia e engata a ré
      if (brk < 0.05) this._stopT = 0; else if (p.u > 3) this._stopT = 0.35; else if (p.u < 0.9 && this._stopT > 0) this._stopT -= dt; // quem freou até parar fica parado um instante; a ré só entra se continuar segurando
      if (brk > 0.05 && thr < 0.05 && p.u < 0.9 && !(this._stopT > 0) && !c.launch && !c.hold) { wantReverse = true; if (p.gear === -1) { thr = brk; brk = 0; } }
      else if (p.gear === -1 && thr > 0.05 && p.u < -0.9) { brk = thr; thr = 0; }
    }
    const inp = this._inp || (this._inp = {}), env = this._env || (this._env = { ground: groundHeight, surface: surfaceAt, wet: 0, rain: 0 });
    Object.assign(inp, { throttle: thr, brake: brk, steer: c.steer, handbrake: c.handbrake, clutch: c.clutch, nitro: c.nitro, launch: c.launch, analog: c.analog, wantReverse, noFuel: this.fuel <= 0 });
    env.wet = world.wetness || 0; env.rain = world.rain || 0;
    p.step(dt, inp, env);
    this.events = p.events.length ? [...(this.events || []), ...p.events].slice(-8) : this.events || []; p.events.length = 0;
    this.pos.x = p.x; this.pos.z = p.z; this.vel.set(p.vx, p.vz); this.heading = p.h;
    this._collide(world.collision);
    this.engineOn = this.fuel > 0 && !p.stalled;
    this.braking = brk > 0.05 || p.launch === 'armed'; this.reversing = p.gear === -1;
    this.rpm = p.rpm; this.gear = p.gearLabel; this.boost = p.boost; this.steer = p.steer; this.temp = p.temp; this.yawRate = p.r; this.lastAccel = p.ax;
    for (let i = 0; i < 4; i++) this.skid[i] = p.wheels[i].skid; this.slip = p.slipSkid * 10; this.wheelspin = p.gear > 0 ? clamp((p.driveSat - 1.2) / 2, 0, 1) : 0;
    // consumo: potência usada + marcha lenta (escala do jogo: 3x o real)
    if (this.engineOn && !S.electric) { const kw = (this.engine.torque(p.rpm, p.boost) * thr * p.rpm * 0.10472) / 1000; this.fuel = Math.max(0, this.fuel - ((kw * 0.32 + 0.7) / 3600) * 3 * dt); }
    else if (S.electric) this.fuel = Math.max(0, this.fuel - ((S.kw * thr * 0.12 + 0.3) / 3600) * dt);
    // o que a suspensão calculou vira pose: o chão inclina o conjunto, a carroceria se move por cima e cada roda segue o seu piso
    const W = p.wheels, moto = S.style === 'moto'; this.groundY = Math.max(p.gy, p.y - 0.12); this.bodyY = clamp(p.y - this.groundY, -0.13, 0.12);
    this.terrainPitch = damp(this.terrainPitch, p.airborne ? p.pitchA : p.tp, 18, dt); this.terrainRoll = moto ? 0 : damp(this.terrainRoll, p.airborne ? p.rollA : p.tr, 18, dt);
    this.wheelBump = this.wheelBump || [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) { const lz = i < 2 ? p.a : -p.b, lx = moto ? 0 : (i % 2 ? -1 : 1) * p.t / 2, hub = Math.max(W[i].g, p.y + p.pitchA * lz + p.rollA * lx - p.sus[i >> 1].droop); this.wheelBump[i] = damp(this.wheelBump[i], clamp(hub - (this.groundY + this.terrainPitch * lz + this.terrainRoll * lx), -0.2, 0.12), 45, dt); }
    this.pitch = p.pitchA - this.terrainPitch; this.roll = moto ? 0 : p.rollA - this.terrainRoll;
    if (moto) this.lean = damp(this.lean, -Math.atan(clamp(p.ayF / 9.81, -1.15, 1.15)), 9, dt);
    return p.u;
  }

  // ------------------------------------------------------------ trânsito, adversários e carros soltos
  _stepSimple(dt, world) {
    const s = this.spec, c = this.controls, driven = !!this.driver;
    if (!driven) { c.throttle = c.steer = c.brake = 0; c.handbrake = true; }
    const h = this.heading, fx = Math.sin(h), fz = Math.cos(h), lx = Math.cos(h), lz = -Math.sin(h);
    const vF = this.vel.x * fx + this.vel.y * fz, vL = this.vel.x * lx + this.vel.y * lz, av = Math.abs(vF);
    this.steer = damp(this.steer, c.steer * s.steerMax / (1 + av * (s.style === 'moto' ? 0.05 : 0.035)), 7, dt);
    this.engineOn = driven && this.fuel > 0;
    const G = 9.81, wet = 1 - (world.wetness || 0) * 0.18, W = s.mass * G + (s.downforce || 0) * 0.6 * vF * vF, muW = s.mu * wet * W;
    const drivenW = s.drive === 'AWD' ? 1 : s.drive === 'FWD' ? s.wf * 0.92 : (1 - s.wf) * 1.1;
    this._gears(dt, av, c.throttle);
    let F = 0; this.braking = this.reversing = false;
    if (c.throttle > 0) { if (vF < -0.5) { F += Math.min(s.brake * c.throttle, muW); this.braking = true; } else if (this.engineOn && this.shiftTimer <= 0) F += Math.min((s.kw * 860) / Math.max(av, 2), muW * drivenW * 0.95) * c.throttle; }
    if (c.brake > 0) { if (vF > 0.5) { F -= Math.min(s.brake * c.brake, muW); this.braking = true; } else if (this.engineOn && vF > -s.maxReverse) { F -= muW * drivenW * 0.4 * c.brake; this.reversing = true; } }
    if (c.handbrake) F -= Math.sign(vF) * Math.min(s.brake * (driven ? 0.45 : 1.2), muW * 0.6);
    const cda = this._cda ?? (this._cda = Math.max(0.2, (s.kw * 900 - 0.013 * s.mass * G * s.maxSpeed) / (0.6 * s.maxSpeed ** 3)));
    const roll = 0.013 * s.mass * G + (driven && !c.throttle && !c.brake ? s.mass * 0.35 : 0);
    let nF = vF + ((F - Math.sign(vF) * roll - 0.6 * cda * (1 - DRAG_CUT * (this.draft || 0)) * vF * av) / s.mass) * dt;
    if (vF !== 0 && Math.sign(nF) !== Math.sign(vF) && Math.abs(F) < roll) nF = 0;
    this.lastAccel = clamp((nF - vF) / Math.max(dt, 1e-4), -15, 15);
    const grip = s.grip * wet * (driven ? 1 : 0.35), nL = vL * Math.exp(-grip * dt), maxLat = s.mu * wet * W / s.mass;
    this.slip = Math.abs(nL); this.wheelspin = 0;
    const yaw = clamp((nF * Math.tan(this.steer)) / s.wheelBase, -maxLat / Math.max(Math.abs(nF), 1), maxLat / Math.max(Math.abs(nF), 1)), dH = yaw * dt;
    this.yawRate = yaw; this.heading += dH;
    const a = dH * 0.92, cs = Math.cos(a), sn = Math.sin(a), vx = fx * nF + lx * nL, vz = fz * nF + lz * nL;
    this.vel.set(vx * cs + vz * sn, -vx * sn + vz * cs); this.pos.x += this.vel.x * dt; this.pos.z += this.vel.y * dt;
    this._collide(world.collision);
    // suspensão simplificada
    const hw = (s.track || 0.2) / 2, hb = s.wheelBase / 2, C = Math.cos(this.heading), S = Math.sin(this.heading), g = (x, z) => groundHeight(this.pos.x + x * C + z * S, this.pos.z - x * S + z * C);
    const f = [g(hw, hb), g(-hw, hb), g(hw, -hb), g(-hw, -hb)], front = (f[0] + f[1]) / 2, rear = (f[2] + f[3]) / 2, moto = s.style === 'moto';
    // o chão mexe primeiro; a carroceria tem inércia e chega depois, apoiada na mola (versão leve da suspensão do jogador)
    const y0 = this.groundY, p0 = this.terrainPitch, r0 = this.terrainRoll; this.groundY = damp(y0, (front + rear) / 2, 20, dt); this.terrainPitch = damp(p0, Math.atan2(front - rear, s.wheelBase), 15, dt);
    this.terrainRoll = moto ? 0 : damp(r0, Math.atan2((f[0] + f[2] - f[1] - f[3]) / 2, s.track || 1), 15, dt); const near = av > 0.5 && dt < 0.1 ? 0.8 : 0;
    this.pitch = clamp(this.pitch - (this.terrainPitch - p0) * near, -0.12, 0.12); this.roll = clamp(this.roll - (this.terrainRoll - r0) * near, -0.12, 0.12); this.bodyY = clamp(this.bodyY - (this.groundY - y0) * near, -0.09, 0.09);
    const ws = 95 / Math.max(0.4, s.susp); this.bodyYVel += (-this.bodyY * ws - this.bodyYVel * 0.8 * Math.sqrt(ws)) * dt; this.bodyY += this.bodyYVel * dt;
    const lat = nF * yaw;
    this.pitchVel += (-(this.pitch - clamp(this.lastAccel * 0.006 * s.susp, -0.08, 0.08)) * 60 - this.pitchVel * 9) * dt; this.pitch += this.pitchVel * dt;
    this.rollVel += (-(this.roll - (moto ? 0 : clamp(lat * 0.007 * s.susp, -0.09, 0.09))) * 60 - this.rollVel * 9) * dt; this.roll += this.rollVel * dt;
    if (moto) this.lean = damp(this.lean, clamp(-lat * 0.06, -0.6, 0.6), 6, dt);
    this.wheelSpin += (nF / s.wheelR) * dt;
    return nF;
  }

  _gears(dt, v, thr) {
    const s = this.spec; this.shiftTimer = Math.max(0, this.shiftTimer - dt);
    const q = Math.pow(0.26, 1 / Math.max(1, s.gears - 1)), top = (g) => s.maxSpeed * 1.04 * Math.pow(q, s.gears - g);
    if (this.shiftTimer <= 0) { const rn = v / top(this.gearN); if (rn > (thr > 0.6 ? 0.95 : 0.7) && this.gearN < s.gears) { this.gearN++; this.shiftTimer = s.shiftTime; } else if (rn < 0.4 && this.gearN > 1) { this.gearN--; this.shiftTimer = s.shiftTime * 0.6; } }
    this.gear = this.reversing ? 'R' : v < 0.4 && !thr ? 'N' : String(this.gearN);
    this.rpm = this.engineOn ? lerp(this.rpm, Math.max(s.idleRpm, Math.min(1, v / top(this.gearN)) * s.redline), 0.25) : lerp(this.rpm, 0, 0.1);
  }

  _collide(collision) {
    const cs = this.circles(this._circ || (this._circ = []));
    for (const ci of cs) {
      const r = collision.resolveCircle(ci.x, ci.z, ci.r * 0.95, this.groundY, 0.5);
      if (!r.hit) continue;
      const dx = r.x - ci.x, dz = r.z - ci.z; this.pos.x += dx; this.pos.z += dz;
      const px = ci.x - r.nx * ci.r, pz = ci.z - r.nz * ci.r;
      if (this.phys && this.driver) {
        const p = this.phys; p.x = this.pos.x; p.z = this.pos.z; const v = p.collide(px, pz, r.nx, r.nz); this.vel.set(p.vx, p.vz);
        if (v > 0.3) this.hit(v, px, pz, r.nx, r.nz);
      } else {
        const vn = this.vel.x * r.nx + this.vel.y * r.nz;
        if (vn < 0) { this.vel.x -= 1.25 * vn * r.nx; this.vel.y -= 1.25 * vn * r.nz; this.vel.multiplyScalar(0.9); this.heading += clamp(ci.t * vn * 0.004, -0.05, 0.05); this.hit(-vn, px, pz, r.nx, r.nz); }
      }
    }
  }

  // ------------------------------------------------------------ visual
  _updateVisuals(dt, vF, world) {
    const m = this.model, P = this.phys;
    this.doorOpen = damp(this.doorOpen, this.doorTarget, 9, dt); if (Math.abs(this.doorOpen - this.doorTarget) < 0.004) this.doorOpen = this.doorTarget;
    this.hoodOpen = damp(this.hoodOpen, this.hoodTarget, 6, dt); if (Math.abs(this.hoodOpen - this.hoodTarget) < 0.004) this.hoodOpen = this.hoodTarget;
    const st = this.effSetup, cam = [st.camberF, st.camberR];
    for (const w of m.wheels) {
      const i = (w.front ? 0 : 2) + (w.side < 0 ? 1 : 0);
      w.spin.rotation.x = P ? P.wheels[i].spin : this.wheelSpin;
      w.pivot.rotation.y = (w.front ? this.steer : 0) - w.side * ((w.front ? st.toeF : st.toeR) || 0) * Math.PI / 180;
      w.tilt.rotation.z = (-(cam[w.front ? 0 : 1] || 0) * Math.PI / 180) * w.side * (this.spec.style === 'moto' ? 0 : 1) + this.roll * 0.3;
      w.pivot.position.y = w.baseY + (P && this.wheelBump ? this.wheelBump[i] : 0);
    }
    const rk = ((st.rake || 0) * 0.01) / this.spec.wheelBase; // acerto de inclinação: traseira mais alta
    Object.assign(m.pose, { pitch: this.pitch - rk, roll: this.roll, y: this.bodyY, door: this.doorOpen, hood: this.hoodOpen, steer: this.steer });
    m.refreshPose(); if (this.spec.chute) updateChute(m, (P && this.driver && P.chute) || 0, [0, 0.8, -this.spec.L / 2 - 0.2], (this._cht = (this._cht || 0) + dt));
    // luzes
    const dark = world.night > 0.35 || (world.fog || 0) > 0.5 || (world.wetness || 0) > 0.6;
    this.headlightsOn = this.lightsMode === 'on' || this.lightsMode === 'high' || (this.lightsMode === 'auto' && dark && !!this.driver);
    this.blink = (this.blink + dt) % 0.8; const on = this.blink < 0.42 ? 1 : 0, sg = this.signal;
    const L = this._L || (this._L = {}); const q = dt ? 1 - Math.exp(-this.lampRate * dt) : 1, to = (k, v) => { const a = L[k] || 0; L[k] = Math.abs(v - a) < 0.01 ? v : a + (v - a) * q; }; // lâmpada demora a esquentar; LED não
    to('head', this.headlightsOn ? 1 : this.driver ? 0.16 : 0); to('high', this.headlightsOn && this.lightsMode === 'high' ? 1 : 0); to('brake', this.braking ? 1 : this.headlightsOn ? 0.28 : 0); L.reverse = this.reversing ? 1 : 0; L.dash = this.driver ? 1 : 0; L.left = (sg === 1 || sg === 2) ? on : 0; L.right = (sg === -1 || sg === 2) ? on : 0;
    m.setLights(L);
    // sujeira acumulada
    if (this.driver && dt) { const wet = world.wetness || 0, sf = this.phys ? this.phys.surf?.[0] : null; this.dirt = clamp(this.dirt + Math.abs(vF) * dt * (sf && sf.mu < 0.8 ? 0.0011 : 0.000022 + wet * 0.00006) * (FLAP_DIRT[this.mods.flaps] || 1) - (world.rain || 0) * 0.0009 * dt, 0, 1); }
    if (Math.abs(this.dirt - this._dirtShown) > 0.01) { this._dirtShown = this.dirt; m.u.uDirt.value = this.dirt; m.u.uScratch.value = Math.min(0.5, 0.05 + this.odo * 0.0004 + this.damage.body * 0.3); }
  }

  _sync() {
    const o = this.object, D = this.display;
    if (D) { o.position.set(0, D.y, 0); o.rotation.set(0, D.h, 0); return; } // em exibição na oficina/loja
    o.position.set(this.pos.x, this.groundY, this.pos.z);
    o.rotation.set(-this.terrainPitch, this.heading, this.terrainRoll + this.lean, 'YXZ');
  }

  serialize() {
    const r = (v, n = 3) => +v.toFixed(n);
    return {
      id: this.id, type: this.baseSpec.id, x: r(this.pos.x), z: r(this.pos.z), heading: r(this.heading), color: this.color, fuel: r(this.fuel), plate: this.plate, owned: this.owned, hand: this.hand,
      lightsMode: this.lightsMode, mods: this.mods, setup: this.setup, locked: this.locked, damage: { ...this.damage }, dents: this.model.dents, dirt: r(this.dirt), odo: r(this.odo),
    };
  }
}
