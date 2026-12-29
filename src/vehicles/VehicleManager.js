/**
 * VehicleManager — cria, atualiza e gerencia todos os veículos do mundo. Cuida também de:
 *  - níveis de detalhe por distância, construindo no máximo um modelo por quadro (sem engasgos);
 *  - colisões veículo-veículo com impulso e amassados;
 *  - farol real (SpotLight) do veículo dirigido e motoristas do trânsito.
 */
import * as THREE from 'three';
import { Vehicle } from './Vehicle.js';
import { MODEL_QUALITY } from './VehicleModel.js';
import { VEHICLE_SPECS, randomPlate } from './VehicleSpecs.js';
import { mulberry32 } from '../core/MathUtils.js';
import { dummyDriver } from '../player/DummyDriver.js';
import { LIGHT } from '../render/worldLight.js';

/** Cor do facho: branco quente, amarelo, azulado. */
const HEADL = [[1, 0.88, 0.68], [1, 0.62, 0.16], [0.62, 0.78, 1]];

export class VehicleManager {
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.vehicles = []; this.current = null; this.rng = mulberry32(777);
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
    const Q = MODEL_QUALITY, list = this._lod || (this._lod = []); list.length = 0;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.pos.x - cam.x, v.pos.z - cam.z, v.groundY - cam.y) - (v === this.current ? 12 : 0), k = v.model.level, h = 1.12; // histerese
      const want = d < Q.hiDist * (k === 0 ? h : 1) ? 0 : d < Q.midDist * (k === 1 ? h : 1) ? 1 : d < Q.lowDist * (k === 2 ? h : 1) ? 2 : 3;
      if (want !== k) list.push([d, v, want]);
    }
    list.sort((a, b) => a[0] - b[0]);
    for (const [, v, want] of list) { if (v.model.setLevel(want)) break; }
    if (this._sp !== this.current) { this._sp?.model.setSusp(false); this._sp = this.current; } this.current?.model.setSusp(true); // molas e braços visíveis no carro dirigido
  }

  /** Veículo cuja porta (ou lateral) está ao alcance. */
  nearestEnterable(pos, maxDist = 2.6) {
    let best = null, bestD = maxDist; const tmp = new THREE.Vector3();
    for (const v of this.vehicles) {
      if ((v.driver && !v.traffic) || v.racer) continue; // carros do trânsito podem ser tomados
      const dx = v.pos.x - pos.x, dz = v.pos.z - pos.z; if (dx * dx + dz * dz > (v.spec.L + 4) ** 2) continue;
      for (const p of v.model.exitPoints) { v.localToWorldXZ(p, tmp); const d = Math.hypot(tmp.x - pos.x, tmp.z - pos.z); if (d < bestD) { bestD = d; best = v; } }
      const fx = Math.sin(v.heading), fz = Math.cos(v.heading), along = -dx * fx - dz * fz, side = Math.abs(dx * Math.cos(v.heading) - dz * Math.sin(v.heading));
      if (Math.abs(along) < v.spec.L / 2 && side < v.spec.W / 2 + 1 && bestD > 1.6) { best = v; bestD = 1.6; }
    }
    return best;
  }

  obstacleCircles(x, z, range = 15) {
    const out = [];
    for (const v of this.vehicles) { if (Math.abs(v.pos.x - x) > range || Math.abs(v.pos.z - z) > range) continue; for (const c of v.circles([])) out.push({ ...c, vehicle: v }); }
    return out;
  }

  update(dt, focus, env) {
    const world = this._w || (this._w = {}); Object.assign(world, { collision: this.world.collision, night: env.night, fog: env.w.fog, wetness: env.wetness, rain: env.w.rain });
    for (const v of this.vehicles) {
      if (!v.driver && (Math.abs(v.pos.x - focus.x) > 400 || Math.abs(v.pos.z - focus.z) > 400)) continue;
      v.update(dt, world);
      // motorista visível nos carros da IA
      const want = !!v.driver && (v.traffic || !!v.racer) && v.model.level < 2;
      if (want && !v._dummy) { v._dummy = dummyDriver(v); v.model.body.add(v._dummy); } else if (v._dummy) { if (!v.driver || !(v.traffic || v.racer)) { v.model.body.remove(v._dummy); v._dummy = null; } else v._dummy.visible = want; }
    }
    this._vehicleCollisions();
    this._updateHeadlight();
  }

  _vehicleCollisions() {
    const all = this.vehicles, ca = [], cb = [];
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
    if (!v || !v.headlightsOn) { L.intensity = 0; return; }
    const fx = Math.sin(v.heading), fz = Math.cos(v.heading), y = v.groundY + v.spec.clearance + 0.55;
    L.position.set(v.pos.x + fx * (v.spec.L / 2 - 0.1), y, v.pos.z + fz * (v.spec.L / 2 - 0.1));
    L.target.position.set(v.pos.x + fx * 28, y - 1.9 + Math.sin(v.terrainPitch) * 28, v.pos.z + fz * 28);
    L.color.setRGB(...(HEADL[v.mods.headTint] || HEADL[0])); L.intensity = 12; LIGHT.uHeadP.value.copy(L.position); LIGHT.uHeadD.value.subVectors(L.target.position, L.position).normalize(); LIGHT.uHeadK.value.copy(L.color); // queda suave: não estoura quando há uma parede logo à frente
  }

  serialize() { return this.vehicles.filter((v) => !v.traffic && !v.testDrive && !v.racer).map((v) => v.serialize()); }
}
