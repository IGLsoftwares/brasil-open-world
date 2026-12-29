/** Mede todos os veículos na simulação real (Node, sem navegador). Uso: npm run test:physics */
import { VEHICLE_SPECS } from '../src/vehicles/VehicleSpecs.js';
import { performance as perf } from '../src/vehicles/Tuning.js';
const rows = {}; let bad = 0; const t0 = Date.now();
for (const s of Object.values(VEHICLE_SPECS)) {
  const p = perf(s, {}, null, 'racing');
  rows[s.name] = { cv: p.cv, nm: p.nm, tr: s.drive, '0-100': p.t100?.toFixed(1), '0-200': p.t200?.toFixed(1), '400m': p.q && `${p.q.t.toFixed(1)}s@${p.q.v.toFixed(0)}`, max: p.top, alvo: Math.round(s.maxSpeed * 3.6), 'freio100': p.stop };
  if (!(p.top > 60) || !(p.stop > 20 && p.stop < 90)) bad++;
}
console.table(rows); console.log(`${Date.now() - t0} ms; suspeitos: ${bad}`); process.exit(bad ? 1 : 0);
