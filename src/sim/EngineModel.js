/**
 * EngineModel — modelo do motor: curva de torque, indução forçada (turbo, biturbo, quadriturbo,
 * supercharger), remapeamento (pressão, ponto de ignição, mistura, corte de giro),
 * batida de pino (knock) e calor. Módulo puro: roda no navegador e no Node (testes/servidor).
 */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const RPM = Math.PI / 30; // rpm -> rad/s

/** Tipos de indução. lag: s; spool: fração do giro máximo em que a pressão enche; max: pressão segura (bar). */
export const INDUCTION = {
  na: { label: 'Aspirado', max: 0, lag: 0.1, spool: 0 },
  turbo: { label: 'Turbo', max: 1.6, lag: 0.42, spool: 0.42 },
  biturbo: { label: 'Biturbo', max: 1.8, lag: 0.24, spool: 0.32 },
  quad: { label: 'Quadriturbo', max: 2.2, lag: 0.27, spool: 0.25 }, // dois pequenos enchem cedo, dois grandes seguram o giro alto
  super: { label: 'Supercharger', max: 1.1, lag: 0.05, spool: 0 },
};
/** Quanto cada bar de pressão acrescenta de torque. */
export const BOOST_GAIN = 0.72;

/** Forma da curva de torque aspirada (0..1) para x = giro/giro máximo. cam: 0 = torcudo, 1 = girador. */
export function naShape(x, cam) {
  const xp = 0.4 + 0.32 * cam;
  if (x < 0.04) return 0.3;
  if (x <= xp) { const d = (xp - x) / xp; return 1 - (0.3 + 0.28 * cam) * d * d; }
  const d = (x - xp) / (1.02 - xp);
  return 1 - 0.3 * d * d;
}

/**
 * Constrói o motor efetivo.
 * base: { kw, redline, idle, cyl, cam, induction, boost } — kw já inclui a pressão original.
 * parts: resultado de peças { powerMul, induction?, boostMax?, redlineAdd, cooling, strength, lagMul, inertiaMul }
 * map: remap { boost, ignition, afr, rev, throttleMap }
 */
export function buildEngine(base, parts = {}, map = {}) {
  const ind = parts.induction || base.induction || 'na';
  const I = INDUCTION[ind];
  const redline = base.redline + (parts.redlineAdd || 0) + (map.rev || 0);
  const stockBoost = base.induction && base.induction !== 'na' ? base.boost || 0.8 : 0;
  // torque aspirado de referência (sem a pressão original)
  let peakPw = 0;
  for (let x = 0.2; x <= 1; x += 0.01) {
    const b = base.induction === 'super' ? stockBoost * (0.35 + 0.65 * x) : stockBoost * smooth(INDUCTION[base.induction || 'na'].spool * 0.55, INDUCTION[base.induction || 'na'].spool * 1.1 + 1e-3, x);
    peakPw = Math.max(peakPw, naShape(x, base.cam) * (1 + BOOST_GAIN * b) * x * base.redline * RPM);
  }
  const Tna = ((base.kw * 1000) / peakPw) * (parts.powerMul || 1);
  const boostLimit = ind === 'na' ? 0 : (parts.boostMax ?? Math.max(stockBoost * 1.35, I.max * 0.6));
  const wanted = ind === 'na' ? 0 : clamp(map.boost ?? parts.boostDefault ?? stockBoost, 0, 3);
  const boost = Math.min(wanted, boostLimit * 1.25); // dá para exagerar 25% além do seguro — com risco
  const ign = map.ignition ?? 0; // graus além do original
  const afr = map.afr ?? 12.8;
  const strength = parts.strength ?? 1; // resistência das peças internas
  // Batida de pino: pressão acima do seguro, ponto adiantado demais e mistura pobre sob pressão
  const knock = Math.max(0, (boost - boostLimit) * 1.6) + Math.max(0, ign - (6 - boost * 2.4) * strength) * 0.12 + Math.max(0, afr - 13.2) * (0.12 + boost * 0.35);
  const ignMul = 1 + 0.0085 * ign - 0.0006 * ign * ign;
  const afrMul = 1 - 0.016 * (afr - 12.7) ** 2;
  const knockMul = 1 - Math.min(0.35, knock * 0.22);
  const heat = (1 + Math.max(0, afr - 12.8) * 0.09 + boost * 0.16 + knock * 0.8) / (parts.cooling || 1);
  const lag = I.lag * (parts.lagMul ?? 1), spool = I.spool * (parts.spoolMul ?? 1);
  const eng = {
    induction: ind, redline, idle: base.idle, cyl: base.cyl, cam: base.cam, boost, boostLimit, knock, heat, lag, strength, hold: parts.hold || 0.09, antilag: ind === 'na' || ind === 'super' ? 0 : parts.antilag || 0,
    inertia: 0.0055 * Math.pow(base.kw, 0.62) * (parts.inertiaMul || 1) * (base.heavy ? 7 : 1) * (base.light ? 0.35 : 1), electric: !!base.electric,
    /** Pressão de equilíbrio (bar) em um giro/acelerador. */
    boostTarget(rpm, thr) {
      if (ind === 'na') return 0;
      const x = rpm / redline;
      if (ind === 'super') return boost * (0.35 + 0.65 * clamp(x, 0, 1)) * thr;
      return boost * smooth(spool * 0.55, spool * 1.1, x) * thr;
    },
    /** Torque de tração (N·m) a plena carga com a pressão atual. */
    torque(rpm, b) {
      if (base.electric) { const w = Math.max(rpm * RPM, 1); return Math.min(base.kw * 1000 * (parts.powerMul || 1) / w, base.maxTorque); }
      const x = clamp(rpm / (base.redline + (parts.redlineAdd || 0)), 0, 1.15);
      const high = x > 1 ? 1 - (x - 1) * 2.2 : 1;
      return Tna * naShape(Math.min(x, 1), base.cam) * high * (1 + BOOST_GAIN * b) * ignMul * afrMul * knockMul * (ind === 'super' ? 0.96 : 1);
    },
    friction(rpm) { return Tna * (0.07 + 0.13 * clamp(rpm / redline, 0, 1.2)); },
  };
  let hp = 0, hpRpm = 0, tq = 0, tqRpm = 0;
  const curve = [];
  for (let r = 800; r <= redline; r += Math.max(50, redline / 90)) {
    const T = eng.torque(r, eng.boostTarget(r, 1)), cv = (T * r * RPM) / 735.5;
    curve.push({ rpm: Math.round(r), nm: T, cv, bar: eng.boostTarget(r, 1) });
    if (cv > hp) { hp = cv; hpRpm = r; }
    if (T > tq) { tq = T; tqRpm = r; }
  }
  Object.assign(eng, { cv: Math.round(hp), cvRpm: Math.round(hpRpm / 50) * 50, nm: Math.round(tq), nmRpm: Math.round(tqRpm / 50) * 50, curve });
  return eng;
}
