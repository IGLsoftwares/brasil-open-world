/** HeavyBody — motos, caminhão e ônibus, no mesmo construtor/material dos carros. */
import { CarGeo, K } from './CarGeo.js';
const lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;
const WHITE = [0.8, 0.8, 0.82, 0.45, 0.05], DARK = [0.03, 0.03, 0.034, 0.5, 0.2], STEEL = [0.3, 0.3, 0.32, 0.42, 0.9];

/** Quadrilátero subdividido; a,b,c,d em ordem; out = lado para onde aponta a normal. */
const quad = (G, a, b, c, d, kind, from, o = {}, n = 1) => G.grid(n, n, (i, j) => { const u = i / n, v = j / n; return [0, 1, 2].map((k) => lerp(lerp(a[k], b[k], u), lerp(d[k], c[k], u), v)); }, kind, { ref: from, ...o });

/** Parede (u ao longo de a→b, v vertical) com janelas recortadas: wins = [[u0,u1,v0,v1], …]. */
function wall(B, GL, P, wins, kind, from, o = {}) {
  const us = [...new Set([0, 1, ...wins.flatMap((w) => [w[0], w[1]])])].sort((a, b) => a - b), vs = [...new Set([0, 1, ...wins.flatMap((w) => [w[2], w[3]])])].sort((a, b) => a - b);
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) {
    const u = (us[i] + us[i + 1]) / 2, v = (vs[j] + vs[j + 1]) / 2, w = wins.some((x) => u > x[0] && u < x[1] && v > x[2] && v < x[3]);
    if (!w) quad(B, P(us[i], vs[j]), P(us[i + 1], vs[j]), P(us[i + 1], vs[j + 1]), P(us[i], vs[j + 1]), kind, from, o);
  }
  for (const w of wins) { quad(GL, P(w[0], w[2]), P(w[1], w[2]), P(w[1], w[3]), P(w[0], w[3]), K.glass, from); const e = 0.02 / Math.hypot(...P(0, 0).map((c, k) => c - P(1, 0)[k])); for (const u of [w[0], w[1]]) quad(B, P(u - e, w[2]), P(u + e, w[2]), P(u + e, w[3]), P(u - e, w[3]), K.gloss, from); }
}

export function buildMoto(spec, kit = {}, q = 2) {
  const B = new CarGeo(), S = new CarGeo(), GL = new CarGeo(), r = spec.wheelR, hb = spec.wheelBase / 2, sport = spec.id === 'cobra1000', hi = q === 2, sg = [8, 12, 20][q], ref = { ref: [0, r + 0.3, 0] };
  // quadro e motor
  B.tube([[0, r + 0.52, hb - 0.36], [0.1, r + 0.36, 0.1], [0.11, r + 0.12, -0.18], [0.05, r, -hb]], 0.026, 6, K.trim, { mirror: true, col: STEEL });
  B.rbox(0, r + 0.0, 0.02, 0.27, 0.25, 0.36, 0.05, K.trim, { col: STEEL }); B.rbox(0.13, r - 0.02, -0.02, 0.05, 0.17, 0.2, 0.025, K.chrome, { mirror: true });
  if (q) for (let k = 0; k < 5; k++) B.rbox(0, r + 0.15 + k * 0.026, 0.12, sport ? 0.34 : 0.2, 0.013, 0.21, 0.005, K.trim, { col: STEEL, seg: 1 });
  // tanque: seções elípticas
  const tank = [[0.36, 0.05, 0.5], [0.3, 0.13, 0.55], [0.16, 0.165, 0.585], [0.0, 0.15, 0.56], [-0.13, 0.1, 0.49], [-0.17, 0.05, 0.455]];
  B.grid(tank.length - 1, sg, (i, j) => { const [z, w, y] = tank[i], a = (j / sg) * PI * 2; return [Math.cos(a) * w * (1 - 0.18 * Math.max(0, Math.sin(a))), r + y - 0.13 + Math.sin(a) * 0.115, z]; }, K.paint, ref);
  // banco e rabeta
  B.grid(6, 6, (i, j) => { const t = i / 6, x = lerp(-1, 1, j / 6), z = lerp(-0.1, -0.68, t); return [x * lerp(0.1, 0.13, t), r + 0.38 + 0.07 * t * t - 0.035 * x * x + (sport && t > 0.6 ? 0.06 : 0), z]; }, K.interior, { ref: [0, 0, 0] });
  B.grid(6, 5, (i, j) => { const t = i / 6, a = (j / 5) * PI, z = lerp(-0.12, sport ? -0.9 : -0.82, t), w = lerp(0.12, 0.075, t); return [Math.cos(a) * w, r + lerp(0.36, 0.5, t) - Math.sin(a) * lerp(0.17, 0.06, t), z]; }, K.paint, ref);
  B.rbox(0, r + (sport ? 0.5 : 0.45), sport ? -0.9 : -0.83, 0.13, 0.05, 0.04, 0.015, K.brake); B.rbox(0.13, r + 0.4, -0.78, 0.06, 0.035, 0.03, 0.01, K.signal, { mirror: true, seg: 1 });
  B.rbox(0, r + 0.28, -0.86, 0.17, 0.02, 0.22, 0.006, K.trim, { rot: [-0.5, 0, 0], seg: 1 });
  // balança, corrente, escape
  B.rbox(0.085, r, -hb / 2 - 0.05, 0.035, 0.05, hb + 0.06, 0.012, K.trim, { mirror: true, col: STEEL }); B.lathe(-0.075, r, -hb, [[-0.01, 0.1], [0.01, 0.1], [0.01, 0.02]], 16, K.chrome);
  B.tube([[0.09, r - 0.02, 0.24], [0.12, r - 0.14, 0.2], [0.12, r - 0.17, -0.1], [0.15, r - 0.04, -0.4]], 0.022, 8, K.chrome); B.lathe(0.165, r + 0.05, -0.55, [[-0.2, 0.03], [-0.19, 0.055], [0.17, 0.05], [0.2, 0.03], [0.2, 0.001]], sg, K.chrome, { axis: 'z', kinds: [K.chrome, kit.exhaustTip ? K.carbon : K.chrome, K.chrome, K.trim] });
  if (sport) { // carenagem
    for (const s of [1, -1]) B.grid(12, 6, (i, j) => { const t = i / 12, v = j / 6, z = lerp(hb - 0.06, -0.16, t), top = r + lerp(0.5, 0.36, t), bot = r + lerp(0.26, -0.17, Math.min(1, t * 2.2) ** 0.8) + (t > 0.7 ? (t - 0.7) * 0.75 : 0), y = lerp(top, bot, v), x = (0.1 + 0.115 * Math.sin(PI * Math.min(1, t * 1.15 + 0.12))) * (1 - 0.55 * Math.max(0, v - 0.45) ** 1.5 * 2) + 0.012 * Math.sin(v * 9); return [s * x, y, z - 0.05 * v]; }, K.paint, { ref: [0, r + 0.1, 0.1] });
    for (const s of [1, -1]) B.grid(3, 3, (i, j) => { const z = 0.12 - 0.05 * i + 0.03 * j, y = r + 0.24 - 0.05 * j; return [s * 0.222, y, z]; }, K.gloss, { ref: [0, r, 0] });
    B.grid(6, 6, (i, j) => { const u = lerp(-1, 1, i / 6), v = j / 6; return [u * lerp(0.16, 0.12, v), r + lerp(0.3, 0.62, v), hb - 0.02 + 0.05 - 0.14 * u * u - 0.2 * v * v]; }, K.paint, ref);
    B.rbox(0.075, r + 0.43, hb - 0.01, 0.085, 0.032, 0.05, 0.012, K.head, { mirror: true, rot: [0, 0, 0.2] }); GL.grid(6, 4, (i, j) => { const u = lerp(-1, 1, i / 6), v = j / 4; return [u * lerp(0.12, 0.07, v), r + lerp(0.6, 0.78, v), hb - 0.18 - 0.1 * u * u - 0.16 * v]; }, K.glass, ref);
  }
  // conjunto da direção (gira): garfo, guidão, painel, para-lama, retrovisores — origem na mesa
  const p = [0, r + 0.6, hb - 0.3], T = (x, y, z) => [x, y - p[1], z - p[2]];
  S.tube([T(0.09, r, hb), T(0.09, r + 0.62, hb - 0.28)], 0.021, 8, K.chrome, { mirror: true }); S.rbox(...T(0, r + 0.6, hb - 0.27), 0.22, 0.03, 0.07, 0.01, K.trim, { seg: 1 });
  S.grid(8, 4, (i, j) => { const a = lerp(-0.55, 1.1, i / 8), x = lerp(-0.075, 0.075, j / 4); return T(x, r + Math.cos(a) * (r + 0.03) - 0.02 * (j / 2 - 1) ** 2, hb - Math.sin(a) * (r + 0.03)); }, K.paint, { ref: T(0, r, hb) });
  const bh = sport ? r + 0.62 : r + 0.74, bz = hb - 0.33; S.tube([T(0.04, r + 0.63, hb - 0.28), T(0.13, bh, bz), T(0.33, bh - 0.01, bz - 0.1)], 0.013, 8, K.trim, { mirror: true }); S.lathe(...T(0.32, bh - 0.01, bz - 0.095), [[-0.07, 0.018], [0.06, 0.018], [0.065, 0.001]], 10, K.trim, { mirror: true });
  S.tube([T(0.2, bh + 0.01, bz - 0.02), T(0.25, bh + 0.15, bz - 0.0)], 0.006, 5, K.trim, { mirror: true }); S.rbox(...T(0.27, bh + 0.18, bz), 0.12, 0.07, 0.025, 0.012, K.trim, { mirror: true }); S.grid(1, 1, (i, j) => T(0.27 + (i - 0.5) * 0.1, bh + 0.18 + (j - 0.5) * 0.055, bz - 0.014), K.mirror, { mirror: true, ref: T(0.27, bh + 0.18, bz) });
  if (!sport) { S.lathe(...T(0, r + 0.52, hb - 0.16), [[-0.09, 0.05], [-0.02, 0.092], [0.02, 0.095]], sg, K.paint, { axis: 'z' }); S.lathe(...T(0, r + 0.52, hb - 0.14), [[0.0, 0.088], [0.012, 0.06], [0.02, 0.001]], sg, K.head, { axis: 'z' }); S.rbox(...T(0.15, r + 0.52, hb - 0.2), 0.07, 0.035, 0.03, 0.01, K.signal, { mirror: true, seg: 1 }); }
  S.rbox(...T(0, bh + 0.02, bz + 0.03), 0.16, 0.08, 0.04, 0.015, K.gloss, { rot: [0.5, 0, 0] }); B.weld(46);
  return { groups: { body: B, glass: GL, steer: S }, moto: true, f: { plateR: [0, r + 0.27, -0.965 + (sport ? 0 : 0.03)], plateScale: 0.55, badgeF: null, badgeR: null, cluster: null }, points: { seat: [0, r + 0.44, -0.2], lean: sport ? -0.55 : -0.12, wheel: p, wheelTilt: 0, wheelR: 0.33, grip: [0.33, bh - p[1], bz - 0.1 - p[2]], pedals: [0.16, r - 0.05, -0.14], doorOut: [0.8, 0, -0.2], exhaust: [[0.165, r + 0.05, -0.76]], cluster: [0, bh + 0.02 - p[1], bz + 0.008 - p[2]] } };
}

const seatRow = (B, x, y, z, w = 0.44) => { B.rbox(x, y + 0.42, z, w, 0.1, 0.42, 0.03, K.accent, { seg: 1 }); B.rbox(x, y + 0.8, z - 0.24, w, 0.72, 0.09, 0.03, K.accent, { seg: 1, rot: [-0.12, 0, 0] }); B.rbox(x, y + 0.2, z, 0.06, 0.4, 0.3, 0.01, K.trim, { seg: 1 }); };

export function buildHeavy(spec, kit = {}, q = 2) {
  const B = new CarGeo(), GL = new CarGeo(), { L, W, H, wheelR: R, clearance: cl } = spec, bus = spec.style === 'bus', hi = q === 2, w = W / 2, zF = L / 2, zR = -L / 2, c = [0, (cl + H) / 2, 0], axles = bus ? [zF - 2.6, zR + 3.0] : [zF - 1.35, zR + 2.55, zR + 1.25];
  const zc = bus ? zR : zF - 2.35, floor = cl + (bus ? 0.35 : 0.75), beltY = cl + (bus ? 1.0 : 1.35), topW = bus ? H - 0.42 : H - 0.85, u = (y) => (y - cl) / (H - 0.12 - cl), len = zF - zc, rake = bus ? 0.1 : 0.14;
  const zfr = (y) => zF - rake * Math.max(0, u(y) - 0.3) ** 1.4 * 1.6;
  // laterais (com arcos de roda) e janelas
  const wins = []; if (bus) { const n = 6; for (let k = 0; k < n; k++) wins.push([0.035 + (k / n) * 0.8, 0.035 + ((k + 1) / n) * 0.8 - 0.012, u(beltY), u(topW)]); wins.push([0.885, 0.985, u(beltY - 0.15), u(topW)]); } else wins.push([0.42, 0.93, u(beltY), u(topW)]);
  for (const s of [1, -1]) {
    const P = (a, v) => { const y = cl + v * (H - 0.12 - cl), z = zc + a * (zfr(y) - zc); return [s * (w - 0.05 * Math.max(0, v - 0.55) ** 1.5), y, z]; };
    const doorW = bus && s < 0 ? [[0.885, 0.985, 0.02, u(topW)], [0.44, 0.545, 0.02, u(topW)]] : null; const ws = doorW ? [...wins.filter((x) => x[0] < 0.88 && !(x[1] > 0.44 && x[0] < 0.545)), [0.3, 0.428, u(beltY), u(topW)], [0.558, 0.69, u(beltY), u(topW)], ...doorW].filter((x, i, a) => !a.some((y, j) => j > i && x[0] < y[1] - 0.001 && x[1] > y[0] + 0.001)) : wins;
    wall(B, GL, P, ws, K.paint, c);
  }
  if (bus) for (const s of [1, -1]) quad(B, [s * (w + 0.003), cl, zR], [s * (w + 0.003), cl, zF - 0.02], [s * (w + 0.003), cl + 0.42, zF - 0.02], [s * (w + 0.003), cl + 0.42, zR], K.paint2, c);
  // arcos das rodas (painel escuro sobreposto) e saias
  for (const z of axles) for (const s of [1, -1]) { if (z < zc - 0.2) continue; const n = hi ? 16 : 8; B.grid(n, 1, (i, j) => { const a = PI * (i / n), r2 = j ? R + 0.13 : 0.02; return [s * (w + 0.006), Math.max(cl, R + Math.sin(a) * r2), z - Math.cos(a) * r2]; }, K.trim, { ref: c }); B.grid(n, 1, (i, j) => { const a = PI * (i / n), r2 = j ? R + 0.17 : R + 0.12; return [s * (w + 0.02), Math.max(cl, R + Math.sin(a) * r2), z - Math.cos(a) * r2]; }, K.gloss, { ref: c }); }
  // frente com para-brisa, teto, fundo
  const bl = u(bus ? beltY - 0.25 : beltY), F = (a, v) => { const y = cl + v * (H - 0.12 - cl), x = lerp(-1, 1, a) * (w - 0.05 * Math.max(0, v - 0.55) ** 1.5); return [x, y, zfr(y) + 0.07 * (1 - (2 * a - 1) ** 2)]; };
  const across = 8, vs = [0, bl, u(topW), 1]; for (let k = 0; k < 3; k++) (k === 1 ? GL : B).grid(across, 2, (i, j) => (k === 1 ? F(lerp(0.04, 0.96, i / across), lerp(vs[1], vs[2], j / 2)) : F(i / across, lerp(vs[k], vs[k + 1], j / 2))), k === 1 ? K.glass : K.paint, { ref: c });
  for (const s of [0, 1]) B.grid(1, 2, (i, j) => F(s ? 0.96 + i * 0.04 : i * 0.04, lerp(vs[1], vs[2], j / 2)), K.gloss, { ref: c });
  B.grid(8, 8, (i, j) => { const a = i / 8, x = lerp(-1, 1, a) * (w - 0.02), y = H - 0.12 * Math.abs(2 * a - 1) ** 3; return [x, y, lerp(zc, zfr(H - 0.12) + 0.05 * (1 - (2 * a - 1) ** 2), j / 8)]; }, K.paint, { ref: c });
  const wallB = (a, v) => [lerp(-1, 1, a) * w, cl + v * (H - 0.12 - cl), zc]; wall(B, GL, wallB, bus ? [[0.12, 0.88, u(beltY + 0.2), u(topW)]] : [[0.3, 0.7, u(beltY + 0.15), u(topW)]], K.paint, c); B.grid(8, 1, (i, j) => [lerp(-1, 1, i / 8) * w, j ? H - 0.12 * Math.abs(i / 4 - 1) ** 3 : H - 0.12, zc], K.paint, { ref: c });
  quad(B, [-w, cl, zc], [w, cl, zc], [w, cl, zF], [-w, cl, zF], K.trim, c); quad(B, [-w + 0.03, floor, zc], [w - 0.03, floor, zc], [w - 0.03, floor, zF - 0.1], [-w + 0.03, floor, zF - 0.1], K.interior, [0, 0, 0]);
  for (const s of [1, -1]) quad(B, [s * (w - 0.04), floor, zc], [s * (w - 0.04), floor, zF - 0.12], [s * (w - 0.04), beltY, zF - 0.12], [s * (w - 0.04), beltY, zc], K.interior, c, { inward: true });
  // faróis, para-choque, grade, lanternas
  const fz = (x) => F((x / w + 1) / 2, 0.15)[2]; B.rbox(0, cl + 0.12, zF + 0.05, W * 0.985, bus ? 0.32 : 0.42, 0.2, 0.06, bus ? K.trim : K.paint, { seg: 1 });
  for (const s of [1, -1]) { const x = s * (w - 0.34), y = cl + (bus ? 0.48 : 0.2), z = bus ? fz(x) + 0.02 : zF + 0.15; B.rbox(x, y, z, 0.52, 0.2, 0.05, 0.03, K.gloss, { seg: 1 }); for (const d of [-0.12, 0.1]) { B.lathe(x + d, y, z + 0.02, [[0, 0.082], [0.012, 0.072]], 16, K.chrome, { axis: 'z' }); B.lathe(x + d, y, z + 0.022, [[0.006, 0.07], [0.016, 0.04], [0.02, 0.001]], 16, K.head, { axis: 'z' }); } B.rbox(x + s * 0.24, y, z + 0.012, 0.05, 0.16, 0.04, 0.01, K.signal, { seg: 1 }); }
  if (!bus) { for (let k = 0; k < 7; k++) B.rbox(0, cl + 0.5 + k * 0.1, F(0.5, 0.2)[2] - 0.01, W * 0.68, 0.055, 0.05, 0.015, k % 2 ? K.trim : K.chrome, { seg: 1 }); B.rbox(0, H + 0.05, zF - 0.62, W * 0.86, 0.1, 0.3, 0.05, K.paint, { seg: 1 }); for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) B.rbox(x, H + 0.02, zF - 0.3, 0.1, 0.04, 0.05, 0.012, K.signal, { seg: 1 }); }
  const bz = zR - 0.012; for (const s of [1, -1]) { const y = cl + (bus ? 0.65 : 0.12), x = s * (w - 0.2); B.rbox(x, y + 0.14, bz, 0.2, 0.16, 0.05, 0.015, K.brake, { seg: 1 }); B.rbox(x, y - 0.02, bz, 0.2, 0.12, 0.05, 0.015, K.signal, { seg: 1 }); B.rbox(x, y - 0.14, bz, 0.2, 0.1, 0.05, 0.015, K.reverse, { seg: 1 }); }
  // retrovisores
  for (const s of [1, -1]) { const x = s * (w + 0.24), y = topW - 0.35, z = zF - 0.1; B.tube([[s * (w - 0.05), y + 0.32, z - 0.12], [x, y + 0.32, z + 0.05], [x, y + 0.2, z + 0.03]], 0.018, 6, K.trim); B.rbox(x, y, z, 0.2, 0.48, 0.09, 0.04, K.trim); B.grid(1, 1, (i, j) => [x + (i - 0.5) * 0.16, y + (j - 0.5) * 0.42, z - 0.047], K.mirror, { ref: [x, y, z] }); }
  // interior
  const dx = bus ? w * 0.52 : w * 0.5, sz = zF - (bus ? 1.15 : 1.28), sy = floor + (bus ? 0.62 : 0.62);
  B.grid(8, 4, (i, j) => [lerp(-w + 0.06, w - 0.06, i / 8), beltY - (bus ? 0.3 : 0.12) + [0.02, 0.06, 0, -0.22, -0.4][j], zF - 0.12 - [0, 0.2, 0.42, 0.44, 0.3][j]], K.interior, { ref: [0, floor, zF] });
  if (q) { B.rbox(dx, sy - 0.06, sz, 0.5, 0.13, 0.5, 0.05, K.accent); B.rbox(dx, sy + 0.32, sz - 0.28, 0.48, 0.72, 0.12, 0.05, K.accent, { rot: [-0.12, 0, 0] }); B.rbox(dx, sy + 0.78, sz - 0.34, 0.28, 0.18, 0.1, 0.04, K.interior); B.rbox(dx, sy - 0.32, sz, 0.3, 0.4, 0.3, 0.03, K.trim, { seg: 1 }); if (!bus) B.rbox(-dx, sy - 0.06, sz, 0.5, 0.13, 0.5, 0.05, K.accent), B.rbox(-dx, sy + 0.32, sz - 0.28, 0.48, 0.72, 0.12, 0.05, K.accent, { rot: [-0.12, 0, 0] }); }
  if (bus) { for (let z = zF - 2.9; z > zR + 0.8; z -= 0.86) for (const x of [w - 0.3, w - 0.76, -w + 0.3, -w + 0.76]) { if (x < 0 && Math.abs(z - (zc + 0.49 * len)) < 0.85) continue; if (q) seatRow(B, x, floor, z); } if (hi) for (let z = zF - 2.4; z > zR + 1; z -= 1.8) for (const x of [0.32, -0.32]) B.tube([[x, floor, z], [x, H - 0.2, z]], 0.016, 6, K.accent, { col: [1, 0.75, 0.1, 0.35, 0.2] }); B.rbox(0, H - 0.27, zfr(H - 0.27) + 0.08, W * 0.78, 0.28, 0.09, 0.02, K.gloss, { seg: 1 }); }
  else { // chassi, tanques, baú
    B.rbox(0.42, cl + 0.35, (zR + zc) / 2, 0.12, 0.26, zc - zR + 1.2, 0.02, K.trim, { mirror: true, seg: 1, col: DARK }); for (const s of [1, -1]) { B.lathe(s * (w - 0.36), cl + 0.22, zc - 1.05, [[-0.6, 0.02], [-0.58, 0.31], [0.58, 0.31], [0.6, 0.02]], 20, K.chrome, { axis: 'z' }); B.rbox(s * (w - 0.12), cl + 0.25, (zc - 1.7 + axles[1] + 0.7) / 2, 0.05, 0.42, Math.max(0.4, zc - 1.8 - axles[1] - 0.7), 0.02, K.trim, { seg: 1, col: DARK }); B.tube([[s * 0.95, cl + 0.6, zc - 0.18], [s * 0.95, H + 0.1, zc - 0.18], [s * 0.95, H + 0.28, zc - 0.28]], 0.075, 10, K.chrome); }
    const y0 = cl + 0.52, y1 = H + 0.25, z1 = zc - 0.42, W2 = { col: WHITE }; B.rbox(0, (y0 + y1) / 2, (zR + z1) / 2, W, y1 - y0, z1 - zR, 0.04, K.trim, { seg: 1, ...W2 });
    if (hi) { for (let z = zR + 0.4; z < z1 - 0.2; z += 0.55) B.rbox(w + 0.004, (y0 + y1) / 2, z, 0.012, y1 - y0 - 0.2, 0.05, 0.004, K.trim, { mirror: true, seg: 1, ...W2 }); for (const x of [0.02, 0.35, -0.35]) B.rbox(x, (y0 + y1) / 2, zR - 0.012, 0.03, y1 - y0 - 0.1, 0.03, 0.008, K.chrome, { seg: 1 }); }
    B.rbox(0, cl - 0.12, zR + 0.1, W * 0.96, 0.12, 0.08, 0.02, K.accent, { seg: 1, col: [0.9, 0.12, 0.08, 0.4, 0] }); for (const z of axles.slice(1)) B.grid(10, 1, (i, j) => { const a = lerp(0.15, PI - 0.15, i / 10); return [j ? w : w - 0.55, R + Math.sin(a) * (R + 0.09), z - Math.cos(a) * (R + 0.09)]; }, K.trim, { mirror: true, ref: [w - 0.2, R, z] }); }
  B.rbox(dx, sy + 0.28, sz + 0.92, 0.4, 0.36, 0.16, 0.05, K.interior); // painel atrás do volante
  B.weld(40);
  const ds = bus ? -1 : 1;
  return { groups: { body: B, glass: GL }, axles: axles.map((z, i) => ({ z, front: i === 0, dual: i > 0 })), f: { plateR: [0, cl + 0.12, zR - 0.02], plateF: [0, cl + 0.08, zF + 0.17], badgeF: [0, bus ? cl + 0.62 : cl + 1.3, F(0.5, 0.25)[2] + 0.02], badgeR: null, badgeScale: 2.2, cluster: [dx, sy + 0.37, sz + 0.822], clusterSize: [0.27, 0.09], clusterTilt: 0.3, screen: null }, sign: bus ? { front: [0, H - 0.27, zfr(H - 0.27) + 0.13, W * 0.74, 0.24] } : { side: [w + 0.018, (cl + H) / 2 + 0.5, (zR + zc - 0.42) / 2, (zc - 0.42 - zR) * 0.72] },
    points: { seat: [dx, sy, sz], lean: 0.1, wheel: [dx, sy + 0.4, sz + 0.5], wheelTilt: 0.95, wheelR: 0.225, pedals: [dx, floor + 0.1, sz + 0.75], doorOut: [ds * (w + 0.75), 0, zF - 0.9], exhaust: bus ? [[-0.8, cl, zR]] : [[0.95, H + 0.3, zc - 0.3], [-0.95, H + 0.3, zc - 0.3]] } };
}
