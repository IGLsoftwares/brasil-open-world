/** Dirigibilidade por modo: curva constante, freada em curva, freio de mão, aceleração em curva, chuva, terra. */
import { VEHICLE_SPECS } from '../src/vehicles/VehicleSpecs.js';
import { resolve } from '../src/vehicles/Tuning.js';
import { CarPhysics } from '../src/sim/CarPhysics.js';
const deg = (r) => +(r * 57.3).toFixed(1);
const run = (id, mode, sc, opt = {}) => {
  const r = resolve(VEHICLE_SPECS[id], opt.mods, opt.setup), p = new CarPhysics({ ...r.spec, gearbox: 'auto' }, r.engine, r.setup, mode); if (opt.assists) Object.assign(p.assists, opt.assists);
  const env = { ground: () => 0, surface: () => opt.surf || 'asfalto', wet: opt.wet || 0, rain: opt.rain || 0 }, v0 = sc.v / 3.6;
  p.place(0, 0, 0); p.vz = v0; for (const w of p.wheels) w.w = v0 / p.R; for (let g = 1; g <= r.spec.gears; g++) { p.gear = g; if ((p.ratio(g) * v0) / p.R / 0.10472 < r.engine.redline * 0.7) break; } p.we = Math.max(80, p.ratio() * v0 / p.R); p.locked = true;
  let beta = 0, lat = 0, sm = 0, endB = 0, spin = false, h0 = 0; const dt = 1 / 60;
  for (let t = 0; t < sc.t; t += dt) { p.step(dt, sc.inp(t, p), env); const b = Math.atan2(p.v, Math.max(1, Math.abs(p.u))); if (p.speed > 4) beta = Math.max(beta, Math.abs(b)); if (Math.abs(b) > 1.4 || p.u < -2) spin = true; lat = Math.max(lat, Math.abs(p.ayF) / 9.81); endB = b; }
  return `β${deg(beta)}°→${deg(endB)}° lat${lat.toFixed(2)}g v${(p.speed * 3.6).toFixed(0)}${spin ? ' RODOU' : ''}`;
};
const S = {
  'drift sustentado': { v: 70, t: 7, inp: (t) => ({ throttle: t < 0.9 ? 0.2 : 0.85, brake: 0, steer: t < 1.4 ? 1 : 0.35, handbrake: t > 0.5 && t < 0.95 }) },
  'curva 100 km/h': { v: 100, t: 5, inp: (t, p) => ({ throttle: p.speed < 27.8 ? 0.6 : 0.1, brake: 0, steer: 1 }) },
  'curva + acel.': { v: 60, t: 4, inp: () => ({ throttle: 1, brake: 0, steer: 1 }) },
  'freada na curva': { v: 120, t: 4, inp: (t) => ({ throttle: 0, brake: t > 0.6 ? 1 : 0, steer: 0.8 }) },
  'freio de mão': { v: 80, t: 4, inp: (t) => ({ throttle: t > 1.1 ? 0.8 : 0, brake: 0, steer: t < 1.6 ? 1 : 0, handbrake: t > 0.5 && t < 1.1 }) },
  'troca de faixa 140': { v: 140, t: 4, inp: (t) => ({ throttle: 0.4, brake: 0, steer: t < 0.5 ? 1 : t < 1.2 ? -1 : 0 }) },
};
for (const id of (process.argv[2] || 'popi,kazek,bisao,vortice,cobra1000').split(',')) {
  const rows = {}; for (const [n, sc] of Object.entries(S)) { if (id === 'carreta' && sc.v > 90) continue; rows[n] = Object.fromEntries(['arcade', 'racing', 'drift'].map((m) => [m, run(id, m, sc)])); }
  rows['chuva 130 curva'] = { racing: run(id, 'racing', { v: 130, t: 3, inp: () => ({ throttle: 0.3, brake: 0, steer: 0.6 }) }, { wet: 1, rain: 1 }) }; rows['terra 70 curva'] = { racing: run(id, 'racing', { v: 70, t: 3, inp: () => ({ throttle: 0.6, brake: 0, steer: 1 }) }, { surf: 'terra' }) };
  rows['sem ajudas acel.'] = { racing: run(id, 'racing', S['curva + acel.'], { assists: { tcs: false, esc: false, abs: false } }) };
  console.log(VEHICLE_SPECS[id].name); console.table(rows);
}
