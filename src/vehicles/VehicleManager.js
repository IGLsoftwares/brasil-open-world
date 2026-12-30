/**
 * VehicleManager — cria, atualiza e gerencia todos os veículos do mundo. Cuida também de:
 *  - níveis de detalhe por distância, construindo no máximo um modelo por quadro (sem engasgos);
 *  - colisões veículo-veículo com impulso e amassados;
 *  - carros do trânsito reaproveitados: quem sai de cena espera guardado e volta com outra cor em outro lugar;
 *  - farol real (SpotLight) do veículo dirigido e motoristas do trânsito.
 */
import * as THREE from 'three';
import { Vehicle } from './Vehicle.js';
import { MODEL_QUALITY } from './VehicleModel.js';
import { VEHICLE_SPECS, randomPlate } from './VehicleSpecs.js';
import { mulberry32 } from '../core/MathUtils.js';
import { Settings } from '../core/Settings.js';
import { dummyDriver } from '../player/DummyDriver.js';
import { LIGHT } from '../render/worldLight.js';
import { BEAM, beamReady } from '../render/headlightBeam.js';
import { lampColor } from './lamps.js';
import { LAMP_RANGE } from './KitData.js';

export class VehicleManager {
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.vehicles = []; this.current = null; this.rng = mulberry32(777);
    this.pool = []; this.poolMax = 12; this.made = this.reused = 0; // carros guardados para voltar ao trânsito
    // SpotLights reaproveitados (não recompila shaders ao ligar/desligar)
    this.headlight = new THREE.SpotLight(0xfff1d6, 0, 80, 0.6, 0.55, 0.2); this.headlight.castShadow = false;
    scene.add(this.headlight, this.headlight.target);
  }

  spawn(type, opts) {
    const spec = VEHICLE_SPECS[type];
    if (!spec) throw new Error(`Veículo desconhecido: ${type}`);
    const v = new Vehicle(spec, { plate: opts.plate || randomPlate(this.rng), ...opts });
    this.scene.add(v.object); this.vehicles.push(v);
    return v;
  }
  /** Carro do trânsito: usa um guardado do mesmo modelo, se houver; senão cria. */
  spawnTraffic(type, opts) {
    const i = this.pool.findIndex((v) => v.baseSpec.id === type); if (i < 0) { this.made++; return this.spawn(type, { ...opts, far: true }); }
    const v = this.pool.splice(i, 1)[0]; this.reused++; v.recycle(opts); this.scene.add(v.object); this.vehicles.push(v); return v;
  }
  /** Tira do mundo sem destruir. Com o depósito cheio, o mais antigo é destruído de verdade. */
  park(v) {
    if (v.model.stale || !this.poolMax) return this.remove(v); const i = this.vehicles.indexOf(v); if (i >= 0) this.vehicles.splice(i, 1); this.scene.remove(v.object); v.model.setLevel(3); this.pool.push(v); while (this.pool.length > this.poolMax) this.pool.shift().model.dispose();
  }
  drain() { for (const v of this.pool) v.model.dispose(); this.pool.length = 0; }
  spawnFromLayout(parking) { for (const p of parking) this.spawn(p.type, { x: p.x, z: p.z, heading: p.heading, color: p.color ?? 0xbdbdbd, owned: p.owned, id: p.id, locked: p.locked, mods: p.mods }); }
  restore(list) { for (const d of list) if (VEHICLE_SPECS[d.type]) this.spawn(d.type, d); }

  remove(v) {
    const i = this.vehicles.indexOf(v); if (i >= 0) this.vehicles.splice(i, 1);
    this.scene.remove(v.object); if (this.current === v) this.current = null;
    v.model.dispose();
  }
  clear() { for (const v of [...this.vehicles]) this.remove(v); this.current = null; }

  setLodDistance(preset) { Object.assign(MODEL_QUALITY, preset); }
  byId(id) { return this.vehicles.find((v) => v.id === id) || null; }

  /** Níveis de detalhe: até 1 construção por quadro; quem ainda não tem o nível espera a vez. */
  updateLod(cam) {
    const Q = MODEL_QUALITY; let near = 1e9, pick = null, to = 0;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.pos.x - cam.x, v.pos.z - cam.z, v.groundY - cam.y) - (v === this.current ? 12 : 0), k = v.model.level, h = 1.12; // histerese
      const want = d < Q.hiDist * (k === 0 ? h : 1) ? 0 : d < Q.midDist * (k === 1 ? h : 1) ? 1 : d < Q.lowDist * (k === 2 ? h : 1) ? 2 : 3;
      if (want === 2 && v.model.levels[2]) v.model.setTiny(d > Q.tinyDist * (v.model.levels[2].full ? 0.92 : 1)); if (want === k) continue; if (want > 2 || v.model.levels[want]) v.model.setLevel(want); // já montado: troca na hora
      else if (d < near) { near = d; pick = v; to = want; }
    }
    if (pick) pick.model.setLevel(to);
    if (this._sp !== this.current) { this._sp?.model.setSusp(false); this._sp = this.current; } this.current?.model.setSusp(true); // molas e braços visíveis no carro dirigido
  }

  /** Carro ao lado do seu (menos de 2,6 m entre as latarias), que dá para assumir ou que está em exposição. */
  beside(me, gap = 2.6) {
    let best = null, bd = gap; const A = me.circles([]), B = [];
    for (const v of this.vehicles) {
      if (v === me || v.racer || v.testDrive || (v.driver && !v.traffic) || v.speed > 3) continue; const reach = (v.spec.L + me.spec.L) / 2 + gap; if (Math.abs(v.pos.x - me.pos.x) > reach || Math.abs(v.pos.z - me.pos.z) > reach) continue;
      v.circles(B); for (const p of A) for (const q of B) { const d = Math.hypot(p.x - q.x, p.z - q.z) - p.r - q.r; if (d < bd) { bd = d; best = v; } }
    }
    return best;
  }

  update(dt, focus, env) {
    const world = this._w || (this._w = {}); world.collision = this.world.collision; world.night = env.night; world.fog = env.w.fog; world.wetness = env.wetness; world.rain = env.w.rain;
    for (const v of this.vehicles) {
      if (!v.driver && (Math.abs(v.pos.x - focus.x) > 400 || Math.abs(v.pos.z - focus.z) > 400)) continue;
      v.update(dt, world);
      // piloto visível pelo vidro; no carro do jogador, some na câmera interna
      const want = !!v.driver && v.model.level < 2 && (v !== this.current || this.pilot !== false);
      if (want && !v._dummy) { v._dummy = dummyDriver(v); v.model.body.add(v._dummy); } else if (v._dummy) { if (!v.driver) { v.model.body.remove(v._dummy); v._dummy = null; } else v._dummy.visible = want; }
    }
    this._vehicleCollisions();
    this._updateHeadlight();
  }

  _vehicleCollisions() {
    const all = this.vehicles, ca = this._ca || (this._ca = []), cb = this._cb || (this._cb = []);
    for (let i = 0; i < all.length; i++) {
      const a = all[i]; if (a.sleeping && !a.driver) continue;
      for (let j = 0; j < all.length; j++) {
        const b = all[j]; if (a === b || ((!b.sleeping || b.driver) && j < i)) continue;
        const reach = (a.spec.L + b.spec.L) / 2 + 1; if (Math.abs(a.pos.x - b.pos.x) > reach || Math.abs(a.pos.z - b.pos.z) > reach) continue;
        a.circles(ca); b.circles(cb);
        let best = null, pen = 0;
        for (const p of ca) for (const q of cb) { const dx = p.x - q.x, dz = p.z - q.z, rr = (p.r + q.r) * 0.95, d2 = dx * dx + dz * dz; if (d2 >= rr * rr || d2 < 1e-6) continue; const d = Math.sqrt(d2); if (rr - d > pen) { pen = rr - d; best = { nx: dx / d, nz: dz / d, x: q.x + (dx / d) * q.r, z: q.z + (dz / d) * q.r }; } }
        if (!best) continue;
        const { nx, nz, x, z } = best, ma = a.spec.mass, mb = b.locked ? 1e6 : b.spec.mass, wa = mb / (ma + mb);
        a.pos.x += nx * pen * wa; a.pos.z += nz * pen * wa; b.pos.x -= nx * pen * (1 - wa); b.pos.z -= nz * pen * (1 - wa);
        const ra = a.phys ? a.phys.r : 0, rb = b.phys ? b.phys.r : 0;
        const rvx = a.vel.x + ra * (z - a.pos.z) - b.vel.x - rb * (z - b.pos.z), rvz = a.vel.y - ra * (x - a.pos.x) - b.vel.y + rb * (x - b.pos.x), rv = rvx * nx + rvz * nz;
        b.sleeping = false;
        if (rv >= 0) continue;
        const arm = (v) => { const rx = x - v.pos.x, rz = z - v.pos.z, t = rz * nx - rx * nz; return (t * t * 12) / (v.spec.mass * (v.spec.L ** 2 + v.spec.W ** 2)); };
        const J = (-1.18 * rv) / (1 / ma + 1 / mb + arm(a) + (b.locked ? 0 : arm(b)));
        const tx = -nz, tz = nx, vt = rvx * tx + rvz * tz, Jt = Math.max(-0.25 * J, Math.min(0.25 * J, (-vt * ma * mb) / (ma + mb) * 0.5));
        a.applyImpulse(J * nx + Jt * tx, J * nz + Jt * tz, x, z); if (!b.locked) b.applyImpulse(-J * nx - Jt * tx, -J * nz - Jt * tz, x, z);
        const sev = -rv; a.hit(sev * wa * 1.4, x, z, nx, nz); b.hit(sev * (1 - wa) * 1.4, x, z, -nx, -nz);
      }
    }
  }

  _updateHeadlight() {
    const v = this.current, L = this.headlight, tail = v ? Math.min(1.5, v.model.lights?.brake || 0) : 0; LIGHT.uHeadK.value.setScalar(0); LIGHT.uTailK.value.setRGB(1.5 * tail, 0.06 * tail, 0.05 * tail);
    if (v) LIGHT.uTailP.value.set(v.pos.x - Math.sin(v.heading) * (v.spec.L / 2 + 0.1), v.groundY + 0.8, v.pos.z - Math.cos(v.heading) * (v.spec.L / 2 + 0.1));
    const U = v?.model.lights, on = U ? Math.max(0, (U.head - 0.16) / 0.84) : 0; if (!on || !v.headlightsOn) { L.intensity = 0; return; }
    // o facho sai da lente, segue a ladeira e acompanha a carroceria: na freada ele abaixa, na arrancada sobe
    const M = v.model, P = M.lamps.head, moto = v.spec.style === 'moto', fx = Math.sin(v.heading), fz = Math.cos(v.heading), p = v.terrainPitch + (v.pitch || 0) * 0.7, high = U.high || 0, c = lampColor(v.spec, v.mods.headTint).beam, y = v.groundY + P[1] + M.pose.y + M.lowerOffset + Math.sin(p) * P[2];
    L.position.set(v.pos.x + fx * P[2], y, v.pos.z + fz * P[2]); L.target.position.set(L.position.x + fx * 28, y + Math.tan(p) * 28 - (beamReady ? 0 : 1.9), L.position.z + fz * 28); L.color.setRGB(c[0], c[1], c[2]);
    if (beamReady) { L.decay = -(1 + (moto ? 0 : P[0])); const aux = LAMP_RANGE[v.mods.lampPod] || 0; L.distance = (BEAM.low + (BEAM.high - BEAM.low) * high) * (1 + aux); L.intensity = Settings.light(moto ? 17 : 30, 0.42) * on * (1 + 0.5 * aux); } // faróis auxiliares: mais longe, com pouco brilho a mais else L.intensity = Settings.light(12, 0.42) * on;
    LIGHT.uHeadP.value.copy(L.position); LIGHT.uHeadD.value.set(fx, Math.tan(p) - 0.03 * (1 - high), fz).normalize(); LIGHT.uHeadK.value.copy(L.color).multiplyScalar(Settings.light(on, 0.5) * (1 + 0.6 * high));
  }

  serialize() { return this.vehicles.filter((v) => !v.traffic && !v.testDrive && !v.racer).map((v) => v.serialize()); }
}
