/**
 * RaceParts — peças de corrida modeladas em código e usadas por todas as carrocerias: aerofólios de competição,
 * aletas, ponteiras, gaiola, o que aparece por baixo do carro (escapamento, câmbio, cardã, diferencial, tanque,
 * assoalho plano) e as molas e braços que se mexem com a suspensão.
 */
import { CarGeo, K } from './CarGeo.js';
const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Material do aerofólio escolhido na oficina; std = o que a peça usa por padrão. */
export const wingKind = (kit, std) => [std, K.paint, K.gloss, K.carbon][kit.wingMat || 0] ?? std;

/** Perfil de asa invertido: bordo de ataque grosso e baixo, fuga fina e alta. */
export function foil(G, w, y, z, ch, th, ang, kd, n = 16, m = 10, sweep = 0.02) {
  G.grid(n, m, (i, j) => { const x = lerp(-w, w, i / n), t = (j / m) * PI * 2, u = Math.cos(t), a = (u * ch) / 2; return [x, y + Math.sin(t) * th * (0.62 + 0.38 * u) - a * ang - 0.05 * ch * (1 - u * u), z + a - sweep * (x / w) ** 2]; }, kd, { ref: [0, y, z] });
}

/**
 * Aerofólios 6 (asa dupla), 7 (time attack) e 8 (rali, alta).
 * o: { w: meia largura, y0: altura da base, z: borda de trás, roof: preso no teto, foot(x, z): altura da lataria }
 */
export function raceWing(G, id, o, kit, hi) {
  const { y0, z, roof } = o, kd = wingKind(kit, K.carbon), n = hi ? 18 : 8, m = hi ? 12 : 7, up = (kit.wingH || 0) * 0.02 - (roof ? 0.1 : 0), ang = 0.1 + (kit.wingA || 0) * 0.035, foot = o.foot || (() => y0 - 0.03), plate = (x, y, zz, h, d, t = 0.01, k = K.gloss) => G.rbox(x, y, zz, t, h, d, 0.004, k, { mirror: true, seg: 1 });
  const post = (x, y, zz, lean = 0.05, d = 0.13) => { const b = foot(x, zz + lean); G.grid(1, 5, (i, j) => { const t = j / 5; return [x + (i - 0.5) * 0.014, lerp(b, y, t), lerp(zz + lean + d / 2, zz + d * 0.36, t)]; }, K.gloss, { mirror: true, ref: [x, (b + y) / 2, zz - 1] }); G.grid(1, 5, (i, j) => { const t = j / 5; return [x + (i - 0.5) * 0.014, lerp(b, y, t), lerp(zz + lean - d / 2, zz - d * 0.36, t)]; }, K.gloss, { mirror: true, ref: [x, (b + y) / 2, zz + 1] }); for (const s of [-1, 1]) G.grid(1, 5, (i, j) => { const t = j / 5; return [x + s * 0.007, lerp(b, y, t), lerp(zz + lean, zz, t) + (i ? 1 : -1) * lerp(d / 2, d * 0.36, t)]; }, K.gloss, { mirror: true, ref: [x - s, (b + y) / 2, zz] }); };
  if (id === 6) {
    const w = o.w * 1.02, y = y0 + 0.27 + up, zz = z + 0.05; foil(G, w, y, zz, 0.27, 0.021, ang, kd, n, m); foil(G, w, y + 0.075, zz - 0.17, 0.13, 0.012, ang + 0.42, kd, n, m);
    plate(w, y + 0.01, zz - 0.06, 0.2, 0.36); post(o.w * 0.5, y - 0.012, zz + 0.02);
  } else if (id === 7) {
    const w = o.w * 1.14, y = y0 + 0.4 + up, zz = z - 0.02; foil(G, w, y, zz, 0.34, 0.026, ang, kd, n, m, 0.03); foil(G, w, y + 0.09, zz - 0.21, 0.16, 0.014, ang + 0.45, kd, n, m, 0.03);
    plate(w, y - 0.02, zz - 0.07, 0.34, 0.52, 0.01, kd === K.carbon ? K.gloss : K.carbon); if (hi) plate(w + 0.012, y - 0.16, zz - 0.05, 0.012, 0.46, 0.03, K.accent);
    // pescoço de cisne: segura a asa por cima e deixa a parte de baixo limpa
    const x = o.w * 0.48, b = foot(x, zz + 0.42); for (const dx of [0]) G.tube([[x + dx, b - 0.01, zz + 0.46], [x + dx, y + 0.02, zz + 0.32], [x + dx, y + 0.13, zz + 0.2], [x + dx, y + 0.135, zz + 0.08], [x + dx, y + 0.02, zz + 0.02]], 0.018, hi ? 8 : 5, K.gloss, { mirror: true });
    if (hi) { G.tube([[x, y - 0.03, zz + 0.38], [o.w * 0.14, foot(0, zz + 0.3) - 0.01, zz + 0.3]], 0.008, 5, K.chrome, { mirror: true }); G.rbox(x, b, zz + 0.46, 0.07, 0.012, 0.13, 0.004, K.gloss, { mirror: true, seg: 1 }); }
  } else {
    const w = o.w * (roof ? 0.92 : 1), y = y0 + 0.12 + up * 0.5, y2 = y0 + 0.31 + up, zz = z + (roof ? -0.02 : 0.04); foil(G, w, y, zz, 0.2, 0.016, ang * 0.7, kd, n, m); foil(G, w * 1.03, y2, zz - 0.05, 0.3, 0.022, ang + 0.06, kd, n, m);
    const bs = foot(w * 0.96, zz + 0.05); G.rbox(w, (bs + y2) / 2 + 0.03, zz - 0.02, 0.014, y2 - bs + 0.09, 0.34, 0.005, kd, { mirror: true, seg: 1 }); for (const x of hi ? [0, w * 0.5] : [0]) G.rbox(x, (y + y2) / 2, zz - 0.03, 0.01, y2 - y, 0.2, 0.003, K.gloss, { mirror: x > 0, seg: 1 }); post(w * 0.45, y - 0.01, zz + 0.02, 0.03, 0.11);
  }
}

/** Aletas dianteiras (canards): n por lado, com a ponta virada para cima. */
export function canards(G, f, n, z0, z1, ys) {
  for (let k = 0; k < n; k++) { const y0 = ys[k]; G.grid(5, 3, (i, j) => { const t = i / 5, z = lerp(z0, z1, t), y = y0 + 0.05 * t, x = f.xSide(z, y), w = 0.105 * Math.sin(PI * (0.22 + 0.62 * t)); return [x + [-0.012, w * 0.55, w, w + 0.006][j], y + [0, 0, 0.004, 0.034][j], f.warp(x, y, z)]; }, K.carbon, { mirror: true, ref: [0, -5, 0] }); }
}

const TI = [[0.045, 0.1, 0.42, 0.2, 1], [0.2, 0.07, 0.4, 0.2, 1], [0.5, 0.28, 0.08, 0.22, 1], [0.46, 0.45, 0.43, 0.26, 1]];
/** Ponteiras de corrida: 5 = canhão, 6 = titânio queimado, 7 = tripla central. */
export function raceTips(G, pts, id, hi) {
  const sg = hi ? 26 : 10;
  for (const [x, y, z] of pts) {
    if (id === 6) { const r = 0.052, L = [[-0.075, r * 0.9], [-0.07, r], [-0.045, r], [-0.02, r], [0.02, r], [0.2, r * 0.94]]; for (let k = 0; k < L.length - 1; k++) G.lathe(x, y, z, [L[k], L[k + 1]], sg, K.trim, { axis: 'z', col: TI[Math.min(3, Math.max(0, k - 1))] }); G.lathe(x, y, z, [[0.12, r * 0.72], [-0.075, r * 0.9]], sg, K.trim, { axis: 'z', col: [0.09, 0.08, 0.075, 0.55, 0.7] }); G.lathe(x, y, z, [[0.1, r * 0.76], [0.1, 0.002]], sg, K.trim, { axis: 'z' }); }
    else { const r = id === 5 ? 0.076 : 0.049; G.lathe(x, y, z, [[0.14, r * 0.8], [-0.07, r * 0.84], [-0.084, r * 0.92], [-0.08, r], [-0.02, r], [0.24, r * 0.96]], sg, K.chrome, { axis: 'z', kinds: [K.trim, K.chrome, K.chrome, K.chrome, K.chrome] }); G.lathe(x, y, z, [[0.05, r * 0.8], [0.05, 0.002]], sg, K.trim, { axis: 'z' });
      if (id === 5 && hi) { G.lathe(x, y, z, [[0.06, r * 0.5], [-0.05, r * 0.5], [-0.055, r * 0.56], [0.06, r * 0.56]], sg, K.trim, { axis: 'z', col: [0.16, 0.155, 0.15, 0.4, 0.9] }); for (let k = 0; k < 10; k++) { const a = (k / 10) * PI * 2; G.rbox(x + Math.cos(a) * r * 0.57, y + Math.sin(a) * r * 0.57, z - 0.03, 0.008, 0.008, 0.012, 0.003, K.trim, { seg: 1 }); } } }
  }
}

const CAGE = [[0.03, 0.03, 0.033, 0.4, 0.2], [0.75, 0.76, 0.76, 0.35, 0.05], [0.55, 0.02, 0.02, 0.32, 0.1], [0.8, 0.52, 0.02, 0.32, 0.1]];
/** Gaiola: nível 1 = arco, travas traseiras e X; nível 2 = completa, com colunas dianteiras, teto e barras de porta. */
export function rollCage(G, f, seatZ, level, color, hi) {
  const zh = seatZ - 0.44, col = CAGE[color || 0], sg = hi ? 8 : 5, r = 0.021, tb = (p, m = true) => G.tube(p, r, sg, K.trim, { col, mirror: m }), top = (s) => { const p = f.cab(s, 0.95); return [p[0] - 0.055, p[1] - 0.045, p[2]]; };
  let sh = 0, bd = 9; for (let k = 0; k <= 40; k++) { const d = Math.abs(f.cab(k / 40, 0.95)[2] - zh); if (d < bd) { bd = d; sh = k / 40; } }
  const T = top(sh), y0 = f.yb + 0.07, xb = Math.min(f.halfW(zh) - 0.15, T[0] + 0.16), zb = Math.max(zh - 0.72, f.zR + 0.35), belt = f.top(zh);
  tb([[xb, y0, zh], [xb, belt - 0.05, zh], [T[0], T[1] - 0.05, zh], [T[0] - 0.07, T[1], zh], [0, T[1] + 0.004, zh]]); tb([[T[0] - 0.02, T[1] - 0.04, zh], [xb * 0.86, y0 + 0.34, zb]]);
  tb([[xb, y0 + 0.2, zh + 0.012], [-T[0] + 0.03, T[1] - 0.04, zh + 0.012]], false); tb([[-xb, y0 + 0.2, zh - 0.012], [T[0] - 0.03, T[1] - 0.04, zh - 0.012]], false);
  if (level > 1) { const A = top(0.03), W = f.cab(0.02, 0.1); tb([[T[0], T[1] - 0.03, zh], [lerp(T[0], A[0], 0.5), Math.max(T[1], A[1]) - 0.008, lerp(zh, A[2], 0.5)], [A[0], A[1] - 0.01, A[2]], [W[0] - 0.09, W[1] + 0.01, W[2] - 0.06], [W[0] - 0.09, y0 + 0.2, W[2] - 0.1]]); tb([[A[0], A[1] - 0.008, A[2]], [0, A[1] + 0.006, A[2]]]); tb([[xb, y0 + 0.26, zh], [xb - 0.015, y0 + 0.36, lerp(zh, W[2], 0.5)], [W[0] - 0.09, y0 + 0.3, W[2] - 0.1]]); }
}

const ALU = [0.4, 0.41, 0.43, 0.42, 0.8], IRON = [0.11, 0.112, 0.118, 0.55, 0.6], STEEL = [0.34, 0.33, 0.32, 0.36, 0.9], BLUED = [0.22, 0.17, 0.2, 0.34, 0.95], RUB = [0.022, 0.022, 0.024, 0.7, 0], RAIL = [0.05, 0.052, 0.056, 0.55, 0.3];
/** Mecânica por baixo do carro. o: { drive, rear: motor atrás, electric, floor: assoalho plano, tips: saídas, big: escapamento esportivo } */
export function underbody(G, f, o) {
  const y = f.yb - 0.004, { aF, aR, Ra, zR, zF } = f, box = (x, yy, z, w, h, d, r, col, k = K.trim, e = {}) => G.rbox(x, yy, z, w, h, d, r, k, { seg: 1, col, ...e }), pipe = (p, r, col, e = {}) => G.tube(p, r, 10, K.trim, { col, ...e }), za = aR + Ra + 0.06, zb = aF - Ra - 0.06, wi = f.W / 2 - 0.44, en = o.rear ? aR + 0.25 : aF - 0.02, d = o.rear ? 1 : -1;
  for (const x of [0.46]) if (x < wi + 0.1) box(x, y, (za + zb) / 2, 0.075, 0.03, zb - za, 0.008, RAIL, K.trim, { mirror: true });
  if (o.floor) { const kd = K.carbon, full = o.floor > 1; G.grid(1, 6, (i, j) => { const z = lerp(full ? aR + 0.1 : za + 0.4, zF - 0.22, j / 6), w = Math.min(wi + 0.02, Math.abs(z - aF) < Ra + 0.03 || Math.abs(z - aR) < Ra + 0.03 ? wi - 0.06 : f.W / 2 - 0.16); return [lerp(-w, w, i), y - 0.036, z]; }, kd, { ref: [0, 5, 0] }); if (full) { const zd = zR + 0.05; G.grid(6, 5, (i, j) => { const t = j / 5; return [lerp(-wi, wi, i / 6), y - 0.036 + 0.17 * t ** 1.5, lerp(aR + 0.1, zd, t)]; }, kd, { ref: [0, 5, 0] }); for (let k = -2; k <= 2; k++) G.rbox(k * wi * 0.42, y + 0.02, (aR + zd) / 2 - 0.12, 0.008, 0.12, (aR - zd) * 0.72, 0.003, K.gloss, { seg: 1 }); if (o.electric) return; } }
  if (o.electric) { box(0, y - 0.006, (za + zb) / 2, wi * 1.7, 0.05, zb - za, 0.02, ALU); for (let k = 1; k < 5; k++) box(0, y - 0.034, lerp(za, zb, k / 5), wi * 1.6, 0.008, 0.03, 0.003, RAIL); for (const z of [aR, aF]) box(0, y + 0.03, z, 0.42, 0.13, 0.3, 0.05, ALU, K.trim, { seg: 2 }); return; }
  // cárter com aletas, caixa de câmbio e eixo
  box(0, y, en, 0.36, 0.06, 0.42, 0.02, ALU); for (let k = -2; k <= 2; k++) box(k * 0.06, y - 0.033, en, 0.008, 0.01, 0.34, 0.003, ALU);
  if (o.drive !== 'FWD' && !o.rear) { G.lathe(0, y + 0.05, en - 0.24, [[0, 0.135], [-0.16, 0.12], [-0.3, 0.085], [-0.52, 0.07], [-0.56, 0.045]], 14, K.trim, { axis: 'z', col: ALU }); pipe([[0, y + 0.055, en - 0.78], [0, y + 0.05, aR + 0.16]], 0.034, STEEL); } else box(o.rear ? 0 : 0.3, y + 0.02, en + (o.rear ? -0.36 : 0), 0.26, 0.09, 0.28, 0.04, ALU, K.trim, { seg: 2 });
  if (o.drive !== 'FWD') { box(0, y + 0.03, aR, 0.24, 0.13, 0.26, 0.05, IRON, K.trim, { seg: 2 }); for (let k = -2; k <= 2; k++) box(k * 0.04, y - 0.035, aR - 0.02, 0.006, 0.014, 0.18, 0.002, ALU); }
  for (const [z, on] of [[aR, o.drive !== 'FWD'], [aF, o.drive !== 'RWD']]) if (on) pipe([[0.1, y + 0.06, z], [wi, f.R - 0.05, z], [wi + 0.16, f.R, z]], 0.017, STEEL, { mirror: true });
  if (!o.rear && za + 0.55 < zb) box(-0.3, y - 0.002, za + 0.24, 0.4, 0.05, 0.4, 0.02, RUB, K.trim, { seg: 2 }); // tanque
  // escapamento: coletor, catalisador, tubo, silencioso e saídas
  const tips = o.tips || [], side = o.side, big = o.big ? 1.25 : 1, r = 0.026 * big, ye = y - 0.012, zm = o.rear ? aR - Ra * 0.75 : lerp(aR - Ra * 0.6, zR, 0.42), sx = 0.17;
  if (side === 2) return; // escape direto no para-lama: nada passa por baixo
  if (!o.rear) { pipe([[0.08, y + 0.03, en - 0.1], [sx, ye, en - 0.3], [sx, ye, en - 0.42]], r, BLUED); G.lathe(sx, ye, en - 0.42, [[0, r], [-0.05, 0.055], [-0.24, 0.055], [-0.3, r]], 14, K.trim, { axis: 'z', col: BLUED }); pipe([[sx, ye, en - 0.7], [sx, ye, aR + 0.45], [sx + 0.03, ye + 0.01, aR + 0.1], [sx, ye + 0.03, zm + 0.14]], r, STEEL); }
  else pipe([[0.14, y + 0.04, en - 0.1], [0.2, ye + 0.03, aR - 0.1], [0.14, ye + 0.05, zm + 0.1]], r, BLUED, { mirror: true });
  if (side) { for (const [tx, ty, tz] of tips.slice(0, 2)) pipe([[sx, ye, aR + 0.6], [tx * 0.6, ye, tz + 0.06], [tx - 0.05 * Math.sign(tx), ty, tz]], r, STEEL); return; }
  const my = Math.max(ye + 0.055, f.low ? f.low(zm) - 0.005 : 0); if (o.big > 1) G.lathe(0, my, zm, [[-0.27, r], [-0.25, 0.062], [0.25, 0.062], [0.27, r]], 16, K.trim, { axis: 'x', col: STEEL }); else box(0, my, zm, 0.62, 0.12, 0.2, 0.05, STEEL, K.trim, { seg: 2 });
  for (const [tx, ty, tz] of tips) pipe([[clamp(tx, -0.28, 0.28), my, zm - 0.06], [lerp(clamp(tx, -0.28, 0.28), tx, 0.6), lerp(my, ty, 0.7), lerp(zm, tz, 0.55)], [tx, ty, tz + 0.05]], Math.min(r, 0.034), STEEL);
}

// ------------------------------------------------------------------ mola, amortecedor e braço (uma malha por roda, escalada pelo curso)
const geos = {};
const SPR = [[0.03, 0.03, 0.033, 0.45, 0.4], [0.5, 0.02, 0.02, 0.35, 0.3], [0.78, 0.48, 0.02, 0.35, 0.3], [0.02, 0.1, 0.45, 0.35, 0.3], [0.8, 0.22, 0.02, 0.35, 0.3]];
/** Conjunto mola-amortecedor com altura 1 (y de 0 a 1); kind = suspensão instalada. */
export function springGeo(kind) {
  if (geos[kind]) return geos[kind]; const G = new CarGeo(), ax = { axis: 'y' };
  if (kind === 5) { const p = [[0, 0.03], [0.04, 0.05]]; for (let k = 0; k < 4; k++) p.push([0.1 + k * 0.17, 0.062], [0.18 + k * 0.17, 0.048]); p.push([0.8, 0.055], [0.86, 0.02]); G.lathe(0, 0, 0, p, 18, K.trim, { ...ax, col: RUB }); }
  else { const n = 84, pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = t * 6.5 * PI * 2; return [Math.cos(a) * 0.05, 0.22 + 0.7 * t, Math.sin(a) * 0.05]; }); G.tube(pts, 0.0078, 5, K.trim, { col: SPR[kind] || SPR[0] }); }
  G.lathe(0, 0, 0, [[-0.02, 0.018], [0.0, 0.026], [0.5, 0.026], [0.51, 0.012], [0.98, 0.0105]], 14, K.trim, { ...ax, col: kind > 1 ? ALU : IRON }); G.lathe(0, 0, 0, [[0.19, 0.03], [0.2, 0.06], [0.215, 0.06], [0.22, 0.03]], 16, K.trim, { ...ax, col: IRON }); G.lathe(0, 0, 0, [[0.92, 0.03], [0.93, 0.066], [1.0, 0.06], [1.01, 0.02]], 16, K.trim, { ...ax, col: IRON });
  if (kind === 3 || kind === 4) { G.lathe(0.052, 0, 0.035, [[0.12, 0.004], [0.13, 0.019], [0.62, 0.019], [0.63, 0.004]], 10, K.trim, { ...ax, col: ALU }); }
  const g = G.geometry(); g.userData.shared = true; return (geos[kind] = g);
}
/** Braço triangular com comprimento 1 em X. */
export function armGeo() {
  if (geos.arm) return geos.arm; const G = new CarGeo(); for (const z of [0.15, -0.15]) { G.tube([[0, 0, z], [0.72, 0, z * 0.24], [1, 0, 0]], 0.0145, 7, K.trim, { col: IRON }); G.lathe(0, 0, z, [[-0.03, 0.002], [-0.03, 0.022], [0.03, 0.022], [0.03, 0.002]], 10, K.trim, { axis: 'z', col: RUB }); } G.rbox(0.96, 0, 0, 0.08, 0.05, 0.07, 0.015, K.trim, { seg: 1, col: IRON });
  const g = G.geometry(); g.userData.shared = true; return (geos.arm = g);
}
