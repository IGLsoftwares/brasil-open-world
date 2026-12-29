/**
 * Player — controle do personagem: caminhar, correr, pular, girar, colidir e
 * entrar/sair de veículos com animação (caminha até a porta, abre, senta, fecha).
 *
 * Estados: 'foot' | 'entering' | 'driving' | 'exiting'
 */
import * as THREE from 'three';
import { CharacterModel, defaultAppearance } from './CharacterModel.js';
import { clamp, damp, dampAngle, lerp, smoothstep } from '../core/MathUtils.js';
import { groundHeight } from '../world/CityLayout.js';
import { makeRig, updateRig } from './driveRig.js';

const WALK = 2.0, RUN = 6.4, JUMP_V = 5.2, GRAVITY = 17, RADIUS = 0.32;

export class Player {
  constructor(scene, world, appearance = defaultAppearance()) {
    this.scene = scene;
    this.world = world;
    this.model = new CharacterModel(appearance);
    scene.add(this.model.root);
    this.pos = new THREE.Vector3(0, 0, 0);
    this.vel = new THREE.Vector3();
    this.heading = 0;
    this.grounded = true;
    this.state = 'foot';
    this.vehicle = null;
    this.seq = null; // sequência de entrada/saída
    this.moveSpeed = 0;
    this.stepPhase = 0;
    this.onStep = null; // callback de som de passos
    this.distanceWalked = 0;
  }

  get appearance() {
    return this.model.appearance;
  }

  setAppearance(a) {
    this.model.setAppearance(a);
  }

  teleport(x, z, heading = this.heading) {
    this.pos.set(x, groundHeight(x, z), z);
    this.vel.set(0, 0, 0);
    this.heading = heading;
    this._sync();
  }

  _sync() {
    const r = this.model.root;
    if (this.state === 'driving') return;
    r.position.copy(this.pos);
    r.rotation.set(0, this.heading, 0);
  }

  // ------------------------------------------------------------------ a pé
  updateFoot(dt, input, cameraYaw, vehicleCircles) {
    const axis = input.moveAxis();
    const run = input.isDown('run') || (input.usingTouch && axis.magnitude > 0.92) || input.virtual.buttons.has('run');
    const target = (run ? RUN : WALK) * axis.magnitude;
    // Direção relativa à câmera
    const fx = Math.sin(cameraYaw), fz = Math.cos(cameraYaw);
    const rx = -Math.cos(cameraYaw), rz = Math.sin(cameraYaw);
    let dx = fx * axis.y + rx * axis.x, dz = fz * axis.y + rz * axis.x;
    const len = Math.hypot(dx, dz);
    if (len > 0.01) {
      dx /= len;
      dz /= len;
      this.heading = dampAngle(this.heading, Math.atan2(dx, dz), 12, dt);
    }
    const accel = this.grounded ? 14 : 3;
    this.vel.x = damp(this.vel.x, dx * target, accel, dt);
    this.vel.z = damp(this.vel.z, dz * target, accel, dt);

    if (this.grounded && input.wasPressed('jump')) {
      this.vel.y = JUMP_V;
      this.grounded = false;
    }
    this.vel.y -= GRAVITY * dt;

    let nx = this.pos.x + this.vel.x * dt;
    let nz = this.pos.z + this.vel.z * dt;
    // Colisão com cenário
    const res = this.world.collision.resolveCircle(nx, nz, RADIUS, this.pos.y);
    nx = res.x;
    nz = res.z;
    // Colisão com veículos
    for (const c of vehicleCircles) {
      const ex = nx - c.x, ez = nz - c.z;
      const rr = RADIUS + c.r * 0.9;
      const d2 = ex * ex + ez * ez;
      if (d2 < rr * rr && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        nx = c.x + (ex / d) * rr;
        nz = c.z + (ez / d) * rr;
        // Veículo em movimento empurra o pedestre
        const vs = c.vehicle ? c.vehicle.speed : 0;
        if (vs > 3) {
          this.vel.x += (ex / d) * vs * 0.6;
          this.vel.z += (ez / d) * vs * 0.6;
          this.vel.y = Math.min(4, vs * 0.3);
          this.grounded = false;
        }
      }
    }

    // Chão: degraus baixos (meio-fio) são subidos automaticamente
    const gy = groundHeight(nx, nz);
    const stepUp = gy - this.pos.y;
    if (this.grounded && stepUp > 0.45) {
      // Degrau alto demais: bloqueia
      nx = this.pos.x;
      nz = this.pos.z;
    }
    const moved = Math.hypot(nx - this.pos.x, nz - this.pos.z);
    this.distanceWalked += moved;
    this.pos.x = nx;
    this.pos.z = nz;
    this.pos.y += this.vel.y * dt;
    const floor = groundHeight(nx, nz);
    if (this.pos.y <= floor) {
      this.pos.y = floor;
      this.vel.y = 0;
      this.grounded = true;
    } else if (this.grounded && this.pos.y - floor < 0.3) {
      this.pos.y = floor; // desce o meio-fio sem "voar"
    } else {
      this.grounded = false;
    }

    this.moveSpeed = Math.hypot(this.vel.x, this.vel.z);
    this.model.animate({ dt, speed: this.moveSpeed, grounded: this.grounded, sitting: false });
    // Passos sincronizados com a animação
    if (this.grounded && this.moveSpeed > 0.5) {
      const prev = Math.sin(this.stepPhase);
      this.stepPhase = this.model.phase;
      if (Math.sign(prev) !== Math.sign(Math.sin(this.stepPhase)) && this.onStep) this.onStep(this.moveSpeed > 4);
    }
    this._sync();
  }

  // -------------------------------------------------------------- veículos
  beginEnter(vehicle) {
    if (this.state !== 'foot') return false;
    // Escolhe o ponto de acesso mais próximo (porta do motorista ou passageiro)
    const pts = vehicle.model.exitPoints.map((p) => vehicle.localToWorldXZ(p));
    let idx = 0;
    if (pts[1] && pts[1].distanceTo(this.pos) < pts[0].distanceTo(this.pos) - 0.5 && vehicle.model.door === null) idx = 1;
    this.state = 'entering';
    this.vehicle = vehicle;
    vehicle.driver = this;
    vehicle.sleeping = false;
    this.seq = { t: 0, start: this.pos.clone(), startHeading: this.heading, access: vehicle.model.exitPoints[idx].clone(), hasDoor: !!vehicle.model.door };
    this.vel.set(0, 0, 0);
    return true;
  }

  beginExit() {
    if (this.state !== 'driving') return false;
    const v = this.vehicle;
    // Procura um ponto de saída livre
    let access = null;
    for (const p of v.model.exitPoints) {
      const w = v.localToWorldXZ(p);
      const res = this.world.collision.resolveCircle(w.x, w.z, RADIUS + 0.05, w.y);
      if (!res.hit) {
        access = p.clone();
        break;
      }
    }
    if (!access) return false;
    this.state = 'exiting';
    this.seq = { t: 0, access, hasDoor: !!v.model.door };
    // Reanexa o modelo à cena
    this._detachFromVehicle();
    return true;
  }

  _attachToVehicle() {
    const v = this.vehicle;
    const r = this.model.root;
    v.model.body.add(r);
    r.position.copy(v.model.seat);
    r.rotation.set(0, 0, 0);
    this.rig = makeRig(v.model);
  }

  _detachFromVehicle() {
    const r = this.model.root;
    this.scene.add(r);
    this.rig = null;
    this.model.setFirstPerson(false);
  }

  /** Entra direto no veículo (test-drive, corrida, jogo carregado). */
  putInVehicle(v) {
    if (this.vehicle && this.vehicle !== v) this.takeOut();
    this.state = 'driving'; this.vehicle = v; this.seq = null; this._attachedOnce = false; v.driver = this; v.sleeping = false; v.doorTarget = 0; this._attachToVehicle();
  }
  /** Sai na hora, ficando em pé na posição atual (garagem, fim do test-drive). */
  takeOut() {
    const v = this.vehicle; if (v) { v.driver = null; v.doorTarget = 0; v.stopDriving(); }
    this.state = 'foot'; this.vehicle = null; this.seq = null; this._attachedOnce = false; this._detachFromVehicle(); this.model.root.rotation.set(0, this.heading, 0); this.model.root.visible = true;
  }

  /** Atualiza sequências de entrada/saída e a pose ao dirigir. */
  updateVehicleStates(dt) {
    const v = this.vehicle;
    if (!v) return;
    const seq = this.seq;
    const seatWorld = () => {
      const w = v.localToWorldXZ(v.model.seat);
      w.y = v.groundY + v.model.seat.y;
      return w;
    };

    if (this.state === 'entering') {
      seq.t += dt;
      const T1 = 0.45, T2 = seq.hasDoor ? 0.8 : 0.45, T3 = T2 + 0.45, T4 = T3 + (seq.hasDoor ? 0.35 : 0);
      const access = v.localToWorldXZ(seq.access);
      if (seq.t < T1) {
        // Caminha até a porta
        const k = smoothstep(0, T1, seq.t);
        this.pos.lerpVectors(seq.start, access, k);
        this.heading = dampAngle(this.heading, v.heading + Math.PI / 2 * (seq.access.x > 0 ? -1 : 1), 10, dt);
        this.model.animate({ dt, speed: 2, grounded: true, sitting: false });
      } else if (seq.t < T2) {
        // Abre a porta
        if (seq.hasDoor) v.doorTarget = 1;
        this.pos.copy(access);
        this.model.animate({ dt, speed: 0, grounded: true, sitting: false });
      } else if (seq.t < T3) {
        // Entra e senta
        const k = smoothstep(T2, T3, seq.t);
        const seat = seatWorld();
        this.pos.lerpVectors(access, seat, k);
        this.heading = dampAngle(this.heading, v.heading, 12, dt);
        this.model.animate({ dt, speed: 0, grounded: true, sitting: k > 0.3 });
      } else {
        if (!this._attachedOnce) {
          this._attachToVehicle();
          this._attachedOnce = true;
        }
        if (seq.hasDoor) v.doorTarget = 0;
        this.model.animate({ dt, speed: 0, grounded: true, sitting: true, moto: v.spec.style === 'moto' });
        if (seq.t >= T4) {
          this.state = 'driving';
          this.seq = null;
          this._attachedOnce = false;
        }
      }
      if (this.state === 'entering' && seq.t < T3) {
        this.model.root.position.copy(this.pos);
        this.model.root.rotation.set(0, this.heading, 0);
      }
      return;
    }

    if (this.state === 'driving') {
      this.model.animate({ dt, speed: 0, grounded: true, sitting: true, moto: v.spec.style === 'moto', lean: v.model.seatLean, drive: updateRig(this.rig || (this.rig = makeRig(v.model)), v) });
      const seat = seatWorld();
      this.pos.copy(seat);
      this.heading = v.heading;
      return;
    }

    if (this.state === 'exiting') {
      seq.t += dt;
      const T1 = seq.hasDoor ? 0.35 : 0, T2 = T1 + 0.45, T3 = T2 + (seq.hasDoor ? 0.35 : 0.05);
      const access = v.localToWorldXZ(seq.access);
      const seat = seatWorld();
      if (seq.t < T1) {
        v.doorTarget = 1;
        this.pos.copy(seat);
        this.heading = v.heading;
        this.model.animate({ dt, speed: 0, grounded: true, sitting: true, moto: v.spec.style === 'moto' });
      } else if (seq.t < T2) {
        const k = smoothstep(T1, T2, seq.t);
        this.pos.lerpVectors(seat, access, k);
        this.heading = dampAngle(this.heading, v.heading + Math.PI / 2 * (seq.access.x > 0 ? 1 : -1), 10, dt);
        this.model.animate({ dt, speed: 0.5, grounded: true, sitting: k < 0.5 });
      } else {
        if (seq.hasDoor) v.doorTarget = 0;
        this.pos.copy(access);
        this.model.animate({ dt, speed: 0, grounded: true, sitting: false });
        if (seq.t >= T3) {
          v.driver = null;
          v.stopDriving();
          this.vehicle = null;
          this.state = 'foot';
          this.seq = null;
          this.pos.y = groundHeight(this.pos.x, this.pos.z);
        }
      }
      this.model.root.position.copy(this.pos);
      this.model.root.rotation.set(0, this.heading, 0);
    }
  }

  serialize() {
    return { x: this.pos.x, y: this.pos.y, z: this.pos.z, heading: this.heading, appearance: this.appearance };
  }
}
