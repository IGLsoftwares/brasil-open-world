/**
 * HeroWheel — rodas, pneus e freios das carrocerias realistas: aro forjado com raios de duas alturas,
 * pneu com sulcos e blocos na banda, flanco com friso, disco ventilado e perfurado e pinça de seis pistões.
 * Mesmo formato de Wheels.buildWheel ({ wheel, caliper }); eixo X, face externa em +X.
 */
import { Matrix4 } from 'three';
import { tireMark } from '../Wheels.js';
import { CarGeo, K } from '../CarGeo.js';
import { lerp, clamp } from './Surface.js';
import { importedPart } from './ImportedBody.js';
const PI = Math.PI, cache = new Map(), RUBBER = [0.017, 0.017, 0.018, 0.9, 0], WALL = [0.024, 0.024, 0.026, 0.68, 0], GROOVE = [0.004, 0.004, 0.004, 1, 0], DARK = [0.05, 0.052, 0.058, 0.35, 0.85], HOLE = [0.012, 0.012, 0.013, 0.8, 0.2];

/** Raio varrido: linha central f(t) → [face, raio, ângulo], meia largura w(t) e chanfro. */
function arm(G, f, w, dep, n, face, edge) {
  const sec = [[-1, -1], [-1, -0.34], [-0.62, 0], [0.62, 0], [1, -0.34], [1, -1]], P = (i, j) => { const t = i / n, [x, r, a] = f(t), [s, d] = sec[j], h = s * w(t), ca = Math.cos(a), sa = Math.sin(a); return [x + d * dep, r * ca - h * sa, r * sa + h * ca]; };
  const [x0, r0, a0] = f(0.5), ref = [x0 - dep * 0.6, r0 * Math.cos(a0), r0 * Math.sin(a0)];
  for (const [j0, j1, k, col] of [[0, 1, K.rim, edge], [1, 2, K.rim, null], [2, 3, K.rim, face], [3, 4, K.rim, null], [4, 5, K.rim, edge]]) G.grid(n, 1, (i, j) => P(i, j ? j1 : j0), k, { ref, col });
}

/**
 * Face "pingo d'água": disco liso com N furos em gota (redondos por fora, ponta para o centro).
 * Cada setor é uma malha entre o contorno do furo e a borda do setor, então o furo é aberto de verdade.
 */
function dropFace(G, N, prof, r0, r1, q, face, edge) {
  const hi = q === 2, w = PI / N, uc = lerp(r0, r1, 0.60), a = Math.min(uc * w * 0.70, (r1 - uc) * 0.80), d = Math.min(a * 2.3, (uc - r0) * 0.90), pt = Math.acos(a / d), [no, ns, ni] = hi ? [8, 6, 2] : [3, 2, 1], E = [];
  const slope = (r) => (prof(r + 0.002) - prof(r - 0.002)) / 0.004, hole = (f) => { const s = PI - Math.abs(f); return s < pt ? a / Math.cos(pt - s) : a; };
  for (let i = 0; i < no; i++) E.push([r1, lerp(-w, w, i / no)]); for (let i = 0; i < ns; i++) E.push([lerp(r1, r0, i / ns), w]); for (let i = 0; i < ni; i++) E.push([r0, lerp(w, -w, i / ni)]); for (let i = 0; i <= ns; i++) E.push([lerp(r0, r1, i / ns), -w]);
  for (let k = 0; k < N; k++) {
    const g = (k / N) * PI * 2, at = (i, j) => { const [r, t] = E[i]; if (j === 0) return [prof(r), r, t + g]; const x = r * Math.cos(t) - uc, y = r * Math.sin(t), f = Math.atan2(y, x), h = hole(f) - (j === 1 ? 0 : 0.0018), hx = uc + h * Math.cos(f), hy = h * Math.sin(f), rr = Math.hypot(hx, hy); return [prof(rr) - [0, 0, 0.0025, 0.034][j], rr, Math.atan2(hy, hx) + g]; };
    const P = (i, j) => { const [x, r, t] = at(i, j); return [x, r * Math.cos(t), r * Math.sin(t)]; }, nrm = (i, j) => { const [, r, t] = at(i, j), m = -slope(r); return [1, m * Math.cos(t), m * Math.sin(t)]; }, c = [prof(uc) - 0.2, uc * Math.cos(g), uc * Math.sin(g)];
    G.grid(E.length - 1, 1, P, K.rim, { ref: c, nrm, col: face }); if (hi) G.grid(E.length - 1, 1, (i, j) => P(i, j + 1), K.rim, { ref: c, col: face }); G.grid(E.length - 1, 1, (i, j) => P(i, j + 2), K.rim, { ref: [prof(uc) - 0.02, c[1], c[2]], inward: true, col: edge });
  }
}

export function buildHeroWheel(R, width, D = {}, inc = 0, q = 2, mark = 0) {
  const own = D.mesh && q ? importedPart(D.mesh, 2 - q, 'rim') : null, key = `${R}:${width}:${D.id}:${inc}:${q}:${mark}${own ? ':arquivo' : ''}`; if (cache.has(key)) return cache.get(key);
  const hi = q === 2, lt = q === 1 && D.lite /* roda de carro do trânsito: nível médio mais leve */, G = new CarGeo(), hw = width / 2, rr = R * ((D.rim ?? 0.735) + 0.026 * inc), seg = lt ? 20 : [16, 26, 60][q];
  // ---- pneu: talão, flanco abaulado, ombro e banda
  const wall = (s) => [[s * hw * 0.80, rr * 0.985], [s * hw * 0.93, rr * 1.02], [s * hw * 0.995, lerp(rr, R, 0.42)], [s * hw * 1.0, lerp(rr, R, 0.58)], [s * hw * 0.965, lerp(rr, R, 0.82)], [s * hw * 0.90, R * 0.985]];
  const side = (s) => { const w = wall(s); G.lathe(0, 0, 0, s > 0 ? w.slice().reverse() : w, seg, K.tire, { col: WALL }); };
  side(-1); side(1); if (mark && q) tireMark(G, mark, hw * 1.0, rr, R, R * 0.985, hw * 0.9 + 0.012, q);
  if (hi) { G.lathe(0, 0, 0, [[hw * 0.992, lerp(rr, R, 0.3)], [hw * 1.006, lerp(rr, R, 0.33)], [hw * 0.998, lerp(rr, R, 0.36)]], seg, K.tire, { col: RUBBER }); G.lathe(0, 0, 0, [[hw * 0.992, lerp(rr, R, 0.68)], [hw * 1.004, lerp(rr, R, 0.71)], [hw * 0.985, lerp(rr, R, 0.74)]], seg, K.tire, { col: RUBBER }); }
  if (q === 0 || lt) G.lathe(0, 0, 0, [[-hw * 0.9, R * 0.985], [0, R], [hw * 0.9, R * 0.985]], seg, K.tire, { col: RUBBER });
  else {
    // quatro sulcos em volta e cortes diagonais nos blocos do ombro e do meio
    const gr = [-0.52, -0.17, 0.17, 0.52], gw = 0.035, dp = hi ? 0.007 : 0.006, rib = [[-0.9, gr[0] - gw], [gr[0] + gw, gr[1] - gw], [gr[1] + gw, gr[2] - gw], [gr[2] + gw, gr[3] - gw], [gr[3] + gw, 0.9]], crown = (u) => R * (1 - 0.015 * Math.abs(u / 0.9) ** 5);
    for (const u of gr) G.lathe(0, 0, 0, hi ? [[hw * (u - gw), crown(u)], [hw * (u - gw * 0.7), R - dp], [hw * (u + gw * 0.7), R - dp], [hw * (u + gw), crown(u)]] : [[hw * (u - gw), crown(u)], [hw * (u + gw), crown(u)]], seg, K.tire, { col: GROOVE });
    if (!hi) for (const [a, b] of rib) G.lathe(0, 0, 0, [[hw * a, crown(a)], [hw * b, crown(b)]], seg, K.tire, { col: RUBBER });
    else for (const [m, [a, b]] of rib.entries()) {
      const blocks = m === 0 || m === 4 ? 44 : 32, cut = 0.16, skew = [0.05, -0.05, 0, 0.05, -0.05][m] * (m === 0 || m === 4 ? 0.6 : 1), full = m === 2;
      if (full) { G.lathe(0, 0, 0, [[hw * a, crown(a)], [hw * b, crown(b)]], seg, K.tire, { col: RUBBER }); continue; }
      G.lathe(0, 0, 0, [[hw * a, R - dp * 0.62], [hw * b, R - dp * 0.62]], 32, K.tire, { col: GROOVE });
      for (let k = 0; k < blocks; k++) { const at = (u, v, d) => { const g = ((k + lerp(cut / 2, 1 - cut / 2, v)) / blocks) * PI * 2 + skew * (u - 0.5) * 2, x = lerp(a, b, u), r = crown(x) - d; return [hw * x, r * Math.cos(g), r * Math.sin(g)]; }, g0 = ((k + 0.5) / blocks) * PI * 2, ref = [0, R * 0.9 * Math.cos(g0), R * 0.9 * Math.sin(g0)]; G.grid(1, 3, (i, j) => at(i, j < 2 ? 0 : 1, j === 0 || j === 3 ? dp * 0.7 : 0), K.tire, { col: RUBBER, ref }); }
    }
  }
  // ---- aro: aba, tambor e fundo
  const face = hw * 0.80, lip = [[hw * 0.80, rr * 1.0], [hw * 0.885, rr * 1.012], [hw * 0.905, rr * 0.996], [hw * 0.885, rr * 0.972], [hw * 0.80, rr * 0.955], [hw * 0.62, rr * 0.925], [-hw * 0.5, rr * 0.885], [-hw * 0.82, rr * 0.955]];
  if (own) G.lathe(0, 0, 0, [[hw * 0.3, rr * 0.93], [-hw * 0.5, rr * 0.9], [-hw * 0.82, rr * 0.955]], seg, K.rim, { col: DARK }); else G.lathe(0, 0, 0, q ? lip : [lip[1], lip[3], lip[7]], seg, K.rim, D.barrel ? { col: D.barrel } : {}); if (q) G.lathe(0, 0, 0, [[-hw * 0.60, rr * 0.9], [-hw * 0.62, 0.02]], hi ? 32 : 14, K.trim);
  // ---- raios
  const hub = R * 0.155, N = D.spokes ?? 7, fork = D.fork ?? 0.13, x0 = face - (D.dish ?? 0.034), x1 = hw * 0.862, r0 = hub * 0.86, r1 = rr * 0.978, prof = (t) => lerp(x0, x1, t ** 1.7) - 0.014 * Math.sin(PI * t);
  const machined = D.face0 || [0.80, 0.81, 0.83, 0.17, 1], edge = D.edge0 || DARK;
  if (own) { // roda do próprio arquivo: vem para o raio do pneu 0,325 m e meia largura 0,1318 m
    const k = rr / (0.325 * D.rim); G.add(own, new Matrix4().makeScale(hw / 0.1318, k, k));
  } else if (D.face === 'drops') {
    const rb = hub * 1.55, re = rr * 0.962, pr = (r) => lerp(x0, x1, clamp((r - rb) / (re - rb), 0, 1) ** 1.6) + 0.006 * Math.sin(PI * clamp((r - rb) / (re - rb), 0, 1)); if (q) dropFace(G, N, pr, rb, re, q, machined, edge); else { G.lathe(0, 0, 0, [[pr(re), re], [pr(rb), rb]], 14, K.rim, { col: machined }); for (let k = 0; k < N; k++) { const a = (k / N) * PI * 2, m = lerp(rb, re, 0.6); G.grid(1, 1, (i, j) => { const r = m + (i - 0.5) * 0.05, t = a + (j - 0.5) * 0.3; return [pr(m) + 0.004, r * Math.cos(t), r * Math.sin(t)]; }, K.trim, { ref: [0, m * Math.cos(a), m * Math.sin(a)] }); } }
    G.lathe(0, 0, 0, [[pr(re), re], [pr(re) + 0.001, rr * 0.985]], seg, K.rim, { col: machined }); G.lathe(0, 0, 0, [[pr(rb), rb], [x0 - 0.004, hub * 1.40], [x0 - 0.007, hub * 1.2]], hi ? 32 : 12, K.rim, { col: machined });
  } else if (D.face === 'steel') { // roda de aço estampada: aro, janelas de ventilação e calota cromada no meio
    const cap = rr * (D.cap ?? 0.52), pr = (r) => { const t = r / rr; return x1 + (t > 0.88 ? lerp(-0.024, 0, (t - 0.88) / 0.097) : t > 0.72 ? lerp(-0.006, -0.024, (t - 0.72) / 0.16) : lerp(-0.014, -0.006, clamp((t - 0.50) / 0.22, 0, 1))); };
    G.lathe(0, 0, 0, (q ? [0.977, 0.925, 0.88, 0.80, 0.72, 0.60, 0.50] : [0.977, 0.88, 0.50]).map((t) => [pr(rr * t), rr * t]), seg, K.rim, { col: machined });
    if (q) for (let k = 0; k < N; k++) { const a = (k / N) * PI * 2, e = hi ? 10 : 5; G.grid(e, 1, (i, j) => { const b = (i / e) * PI * 2, r = rr * (0.795 + (j ? 0.042 * Math.sin(b) : 0)), t = a + (j ? (D.vent ?? 0.13) * Math.cos(b) : 0); return [pr(r) + 0.0022, r * Math.cos(t), r * Math.sin(t)]; }, K.trim, { col: HOLE, ref: [x1 - 0.5, rr * 0.795 * Math.cos(a), rr * 0.795 * Math.sin(a)] }); }
    G.lathe(0, 0, 0, hi ? [[x1 - 0.016, cap], [x1 - 0.004, cap * 0.985], [x1 + 0.004, cap * 0.93], [x1 + 0.007, cap * 0.80], [x1 + 0.022, cap * 0.62], [x1 + 0.030, cap * 0.34], [x1 + 0.032, 0.001]] : [[x1 - 0.016, cap], [x1 + 0.004, cap * 0.93], [x1 + 0.030, cap * 0.34], [x1 + 0.032, 0.001]], q ? seg : 10, K.chrome, { col: [0.74, 0.75, 0.77, 0.17, 0.62] });
  } else if (q === 0) for (let k = 0; k < N; k++) { const a = (k / N) * PI * 2; arm(G, (t) => [prof(t), lerp(r0, r1, t), a], (t) => R * lerp(0.055, 0.10, t), 0.03, 1, machined, edge); }
  else for (let k = 0; k < N; k++) {
    const a = (k / N) * PI * 2, n = hi ? 8 : lt ? 2 : 3;
    for (const s of [-1, 1]) arm(G, (t) => { const o = t < 0.24 ? 0.034 : lerp(0.034, fork, ((t - 0.24) / 0.76) ** 0.85); return [prof(t), lerp(r0, r1, t), a + s * o * (t < 0.24 ? lerp(1.6, 1, t / 0.24) : 1)]; }, (t) => R * lerp(0.034, 0.031, t) * (D.arm ?? 1) * (1 + 0.55 * Math.max(0, (t - 0.86) / 0.14) ** 2), 0.034, n, machined, edge);
  }
  // cubo, tampa central e porcas
  const plate = D.face === 'steel'; if (!own && !plate) G.lathe(0, 0, 0, [[x0 - 0.05, hub * 1.2], [x0 - 0.006, hub * 1.14], [x0 + 0.004, hub * 1.04], [x0 + 0.002, hub * 0.58], [x0 + 0.012, hub * 0.52], [x0 + 0.015, hub * 0.44], [x0 + 0.013, 0.001]], hi ? 32 : 12, K.rim, { col: machined, kinds: [K.rim, K.rim, K.rim, K.gloss, K.chrome, K.gloss] });
  const lugs = D.lugs ?? 5; if (hi && !own && !plate) for (let k = 0; k < lugs; k++) { const a = (k / lugs) * PI * 2 + 0.3, y = Math.cos(a) * hub * 0.80, z = Math.sin(a) * hub * 0.80; G.lathe(x0 + 0.0035, y, z, [[0, 0.0125], [0.0005, 0.001]], 10, K.trim, { col: HOLE }); G.lathe(x0 + 0.003, y, z, [[0, 0.0088], [0.011, 0.0082], [0.013, 0.005], [0.009, 0.001]], 6, K.chrome); }
  // ---- disco ventilado: duas pistas com aletas entre elas, furos em espiral e panela de alumínio
  const dr = rr * (D.disc ?? 0.80), di = dr * 0.60, dx = hw * 0.02, th = 0.016, ds = hi ? 48 : 18; if (q) {
    if (!hi) G.lathe(0, 0, 0, [[dx - th, dr], [dx + th, dr], [dx + th, di]], ds, K.disc); else G.lathe(0, 0, 0, [[dx - th, di], [dx - th, dr], [dx - th * 0.45, dr], [dx - th * 0.45, dr * 0.975], [dx + th * 0.45, dr * 0.975], [dx + th * 0.45, dr], [dx + th, dr], [dx + th, di]], ds, K.disc, { kinds: [K.disc, K.disc, K.disc, K.trim, K.disc, K.disc, K.disc] });
    G.lathe(0, 0, 0, [[dx + th, di], [dx + th + 0.004, di * 0.94], [dx + th + 0.03, di * 0.86], [dx + th + 0.032, hub * 0.6]], hi ? 32 : 12, K.disc, { col: [0.11, 0.112, 0.118, 0.42, 0.8] });
    if (hi) { if (!D.plain) for (let k = 0; k < 14; k++) for (let m = 0; m < 4; m++) { const a = (k / 14) * PI * 2 + m * 0.115, r = lerp(di * 1.12, dr * 0.93, m / 3); G.lathe(dx + th + 0.0006, r * Math.cos(a), r * Math.sin(a), [[0, 0.0042], [0.0002, 0.0003]], 6, K.trim, { col: HOLE }); } for (let k = 0; k < 10; k++) { const a = (k / 10) * PI * 2; G.lathe(dx + th + 0.012, di * 0.93 * Math.cos(a), di * 0.93 * Math.sin(a), [[0, 0.005], [0.006, 0.0045], [0.007, 0.001]], 6, K.chrome); } }
  } else G.lathe(0, 0, 0, [[dx, dr], [dx + 0.001, 0.02]], 14, K.disc);
  const geo = G.geometry(); geo.userData.shared = true;
  // ---- pinça (não gira): corpo em arco com nervuras
  const C = new CarGeo(), n = hi ? 14 : 6, ro = dr + 0.022, ri = dr * 0.70, span = 0.52, ang = (t) => PI * 0.5 + lerp(-span, span, t), taper = (t) => 1 - 0.16 * Math.abs(2 * t - 1) ** 4, sec = [[-0.052, ri], [0.030, ri], [0.044, ri + 0.012], [0.047, ro - 0.02], [0.036, ro], [-0.052, ro], [-0.052, ri]];
  C.grid(n, sec.length - 1, (i, j) => { const t = i / n, [x, r] = sec[j], m = (ro + ri) / 2, rad = m + (r - m) * taper(t), a = ang(t); return [dx + x, rad * Math.cos(a), rad * Math.sin(a)]; }, K.caliper, { ref: [dx, (ro + ri) / 2 * Math.cos(PI / 2), (ro + ri) / 2] });
  for (const t of [0, 1]) { const a = ang(t), m = (ro + ri) / 2; C.grid(1, 1, (i, j) => { const r = m + ((i ? ro : ri) - m) * taper(t); return [dx + (j ? 0.04 : -0.052), r * Math.cos(a), r * Math.sin(a)]; }, K.caliper, { ref: [dx, m * Math.cos(PI / 2), m] }); }
  if (hi) for (const t of [0.22, 0.5, 0.78]) { const a = ang(t), m = lerp(ri, ro, 0.46); C.lathe(dx + 0.044, m * Math.cos(a), m * Math.sin(a), [[0, 0.021], [0.007, 0.0195], [0.008, 0.012], [0.006, 0.001]], 14, K.caliper); }
  const cal = C.geometry(); cal.userData.shared = true; const out = { wheel: geo, caliper: cal, discX: dx }; cache.set(key, out); return out;
}
