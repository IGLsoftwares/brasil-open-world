/**
 * EngineBay — o que aparece quando o capô abre: o cofre (paredes, piso, bordas internas) e o motor.
 * O cofre faz parte da carroceria do nível detalhado. O motor é uma malha à parte, criada só na primeira
 * vez em que o capô abre, e muda com o que está instalado: cilindros, turbo, biturbo, supercharger,
 * intercooler, radiador e barra de amarração.
 */
import { CarGeo, K } from './CarGeo.js';
const lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI;

/**
 * Cofre do motor. z0 = parede do painel, z1 = frente (ou traseira, no motor central), w(z) = meia largura
 * da abertura, top(x, z) = altura da lataria. Guarda em f.bay as medidas que o motor vai usar.
 */
export function buildBay(G, f, { z0, z1, w, top, half }) {
  const y0 = f.yb + 0.07, xi = Math.min(half, f.W / 2 - 0.43), n = 6, zs = (i) => lerp(z0, z1, i / n), ref = [0, y0 + 0.2, (z0 + z1) / 2], inn = { inward: true, ref }, wall = [0.03, 0.031, 0.034, 0.7, 0.1], bend = ([x, y, z]) => [x, y, f.warp ? f.warp(x, y, z) : z]; // as paredes acompanham a curva da carroceria em vez de furar os cantos
  G.grid(2, n, (i, j) => bend([lerp(-xi, xi, i / 2), y0, zs(j)]), K.trim, { ...inn, col: wall });
  G.grid(n, 3, (i, j) => { const z = zs(i), W = Math.max(xi, w(z)), yt = top(W, z) - 0.012; return bend([[xi, xi, W - 0.03, W][j], [y0, yt - 0.075, yt - 0.055, yt][j], z]); }, K.trim, { ...inn, mirror: true, col: wall });
  // longarinas, travessa e torres dos amortecedores
  for (const s of [1, -1]) { G.rbox(s * (xi - 0.06), y0 + 0.07, (z0 + z1) / 2, 0.1, 0.12, Math.abs(z1 - z0) - 0.04, 0.012, K.trim, { seg: 1, col: [0.045, 0.047, 0.05, 0.5, 0.3] }); const zt = z0 > 0 ? f.aF : f.aR, yt = top(xi, zt) - 0.1; if ((zt - z0) * (zt - z1) < -0.02 && yt > y0 + 0.2) { G.lathe(s * (xi - 0.015), y0, zt, [[0, 0.13], [yt - y0 - 0.05, 0.12], [yt - y0, 0.1], [yt - y0 + 0.004, 0.002]], 18, K.trim, { axis: 'y', col: [0.05, 0.052, 0.056, 0.5, 0.3] }); G.lathe(s * (xi - 0.015), yt, zt, [[0, 0.05], [0.014, 0.046], [0.016, 0.018], [0.034, 0.016], [0.036, 0.001]], 14, K.trim, { axis: 'y', col: [0.4, 0.41, 0.43, 0.35, 0.9] }); } }
  G.rbox(0, y0 + 0.05, lerp(z0, z1, 0.6), xi * 1.8, 0.09, 0.12, 0.012, K.trim, { seg: 1, col: [0.045, 0.047, 0.05, 0.5, 0.3] });
  for (const z of [z0, z1]) G.grid(14, 1, (i, j) => { const W = Math.max(xi, w(z)), x = lerp(-W, W, i / 14); return bend([j ? x : lerp(-xi, xi, i / 14), j ? top(x, z) - 0.014 : y0, z]); }, K.trim, { ...inn, col: wall });
  f.bay = { z0, z1, y0, xi, yT: Math.min(top(0, lerp(z0, z1, 0.25)), top(0, lerp(z0, z1, 0.6))) - 0.045, dir: Math.sign(z1 - z0) };
}

const ALU = [0.52, 0.53, 0.55, 0.36, 0.85], IRON = [0.16, 0.165, 0.17, 0.55, 0.7], HOT = [0.33, 0.2, 0.12, 0.45, 0.85], RUB = [0.02, 0.02, 0.022, 0.62, 0], PIPE = [0.6, 0.61, 0.63, 0.2, 0.95], WHITE = [0.62, 0.64, 0.6, 0.5, 0];
const cache = new Map();

/** Motor no lugar. e: { cyl, ind, cover:[r,g,b], cooler, cooling, brace, electric, sound } */
export function engineGeometry(bay, e) {
  const key = JSON.stringify([bay.z0, bay.z1, bay.yT, bay.xi, e]); if (cache.has(key)) return cache.get(key);
  const G = new CarGeo(), { z0, z1, y0, xi, yT, dir } = bay, L = Math.abs(z1 - z0), Z = (d) => z0 + dir * d, h = yT - y0, cover = [...(e.cover || [0.42, 0.02, 0.02]), 0.38, 0.25], box = (x, y, z, w, hh, d, r, col, o = {}) => G.rbox(x, y, z, w, hh, d, r, K.trim, { seg: 1, col, ...o }), pipe = (pts, r, col) => G.tube(pts, r, 8, K.trim, { col });
  const rad = Math.min(0.075, L * 0.08), room = L - rad - 0.17; // espaço entre o painel e o radiador
  if (e.electric) { box(0, y0 + h * 0.42, Z(room * 0.5), xi * 1.3, h * 0.62, room * 0.72, 0.05, ALU); for (const s of [1, -1]) pipe([[s * 0.12, y0 + h * 0.72, Z(room * 0.2)], [s * 0.2, yT - 0.02, Z(room * 0.45)], [s * 0.26, y0 + h * 0.5, Z(room * 0.8)]], 0.014, [0.85, 0.26, 0.02, 0.5, 0]); }
  else {
    const w16 = e.cyl === 16, vee = e.cyl >= 6 && !['six'].includes(e.sound) || e.cyl >= 8, rot = e.sound === 'rotary', boxer = e.sound === 'boxer', banks = boxer ? 2 : vee ? 2 : 1, per = w16 ? 4 : Math.ceil(e.cyl / banks), len = Math.min(room - 0.05, rot ? 0.42 : per * (w16 ? 0.132 : 0.114) + 0.1), zc = Z(0.05 + len / 2), y1 = y0 + h * 0.5, ps = len / per;
    box(0, y0 + h * 0.28, zc, 0.42, h * 0.52, len, 0.03, IRON); // bloco
    const heads = boxer ? [[xi * 0.62, y0 + h * 0.34, 0]] : w16 ? [[0.115, y1 + h * 0.2, 0.34], [Math.min(0.3, xi * 0.7), y1 + h * 0.02, 1.02]] /* quatro bancadas de quatro cilindros */ : vee ? [[0.172, y1 + h * 0.15, 0.6]] : [[0, y1 + h * 0.2, 0]];
    for (const [hx, hy, tilt] of heads) for (const s of banks === 2 ? [1, -1] : [1]) {
      const r = [0, 0, -s * tilt]; box(s * hx, hy - 0.05, zc, 0.23, 0.1, len, 0.012, ALU, { rot: r }); box(s * hx + (tilt ? s * 0.025 : 0), hy + 0.012, zc, 0.2, 0.066, len * 0.97, 0.024, cover, { rot: r, seg: 2 });
      for (let k = 0; k < per; k++) { const z = zc + (k - (per - 1) / 2) * ps; box(s * hx + (tilt ? s * 0.043 : 0), hy + 0.044, z, 0.034, 0.03, 0.04, 0.006, RUB, { rot: r }); }
      for (let k = 0; k < 3; k++) box(s * hx + (tilt ? s * 0.045 : 0) + s * (banks === 2 ? 0.045 : 0.052), hy + 0.036, zc + (k - 1) * len * 0.3, 0.012, 0.012, len * 0.22, 0.003, cover, { rot: r });
    }
    // admissão: plenum e dutos (no vale do V, no alto do boxer, ao lado no motor em linha)
    const px = banks === 2 ? 0 : -0.24, py = banks === 2 ? Math.min(yT - 0.055, y1 + h * 0.3) : y1 + h * 0.2, sup = e.ind === 'super';
    if (sup) { box(px, py, zc, 0.19, 0.1, len * 0.82, 0.02, ALU, { seg: 2 }); for (let k = 0; k < 7; k++) box(px, py + 0.052, zc + (k - 3) * len * 0.105, 0.17, 0.012, 0.012, 0.003, ALU); G.lathe(px, py, zc + dir * (len * 0.41 + 0.03), [[-0.02, 0.05], [0.02, 0.05], [0.022, 0.018], [0.03, 0.002]], 18, K.trim, { axis: 'z', col: IRON }); }
    else { box(px, py, zc, 0.15, 0.095, len * 0.9, 0.04, ALU, { seg: 2 }); for (let k = 0; k < per; k++) for (const s of banks === 2 ? [1, -1] : [1]) { const z = zc + (k - (per - 1) / 2) * ps, hx = heads[0][0]; pipe(banks === 2 ? [[s * 0.04, py + 0.01, z], [s * 0.085, py - 0.01, z], [s * Math.min(hx, 0.13) * 0.85, y1 + h * 0.08, z]] : [[px + 0.03, py, z], [px + 0.12, py + 0.012, z], [-0.075, y1 + h * 0.14, z]], 0.018, ALU); } }
    // escape e turbos
    const nt = e.ind === 'quad' ? 4 : e.ind === 'biturbo' ? 2 : e.ind === 'turbo' ? 1 : 0, sideX = Math.min(xi - 0.075, banks === 2 ? 0.37 : 0.27);
    for (const s of banks === 2 ? [1, -1] : [1]) for (let k = 0; k < per; k++) { const z = zc + (k - (per - 1) / 2) * ps; pipe([[s * (banks === 2 ? 0.21 : 0.09), y1 + 0.01, z], [s * sideX, y1 - 0.02, z + dir * 0.02], [s * sideX, y0 + h * 0.3, zc + dir * len * 0.18]], 0.0145, HOT); }
    const fz = Z(room - 0.015);
    for (let k = 0; k < nt; k++) { const four = nt === 4, s = nt > 1 ? (k % 2 ? -1 : 1) : 1, R = (four ? 0.05 : 0.06) * (1 + 0.16 * (e.turbo || 0)), x = s * sideX, y = y0 + h * (four && banks === 1 && k % 2 ? 0.36 : 0.62), z = zc + dir * (len * 0.5 - (four ? (k >> 1) * 0.17 : nt === 2 && banks === 1 ? k * 0.16 : 0)); const X = nt > 1 && banks === 1 ? sideX : x;
      G.lathe(X, y, z - dir * 0.045, [[-0.03, R * 0.5], [-0.026, R * 1.12], [0.016, R * 1.12], [0.024, R * 0.4]], 18, K.trim, { axis: 'z', col: HOT }); G.lathe(X, y, z + dir * 0.03, [[-0.026, R * 0.4], [-0.02, R * 1.2], [0.022, R * 1.2], [0.03, R * 0.72], [0.062, R * 0.68], [0.06, R * 0.5]], 18, K.trim, { axis: 'z', col: PIPE });
      pipe([[X, y + R, z + dir * 0.03], [X * 0.92, Math.min(yT - 0.03, y + 0.15), z + dir * 0.05], [lerp(X, px, 0.6), Math.min(yT - 0.035, py + 0.09), lerp(z, zc, 0.35)], [px, Math.min(yT - 0.04, py + 0.05), zc + dir * len * 0.42]], 0.026, e.cooler ? PIPE : RUB);
      if (e.cooler) pipe([[X, y - R, z + dir * 0.04], [X * 1.02, y0 + h * 0.3, fz - dir * 0.02], [X * 0.8, y0 + 0.08, fz + dir * 0.03]], 0.024, PIPE); }
    // filtro de ar, bateria, reservatórios e correias
    const ax = nt ? -xi + 0.12 : xi - 0.13, az = Z(room - 0.12); if (e.intake) { G.lathe(ax, y0 + h * 0.66, az, [[-0.075, 0.03], [-0.07, 0.066], [0.06, 0.052], [0.066, 0.002]], 16, K.trim, { axis: 'z', col: [0.4, 0.02, 0.02, 0.8, 0] }); pipe([[ax, y0 + h * 0.66, az - dir * 0.07], [ax * 0.8, y0 + h * 0.72, az - dir * 0.16], [px * 0.9, py, zc + dir * len * 0.48]], 0.032, PIPE); } else { box(ax, y0 + h * 0.58, az, 0.2, 0.15, 0.2, 0.025, RUB, { seg: 2 }); pipe([[ax * 0.8, y0 + h * 0.62, az - dir * 0.05], [ax * 0.45, y0 + h * 0.74, az - dir * 0.08], [px * 0.9, py, zc + dir * len * 0.48]], 0.034, RUB); }
    box(-ax, y0 + h * 0.5, Z(0.13), 0.17, 0.16, 0.21, 0.012, RUB); for (const s of [1, -1]) G.lathe(-ax + s * 0.05, y0 + h * 0.5 + 0.08, Z(0.13), [[0, 0.011], [0.018, 0.009], [0.019, 0.001]], 8, K.trim, { axis: 'y', col: s > 0 ? [0.5, 0.02, 0.02, 0.5, 0] : IRON });
    box(-ax * 0.98, y0 + h * 0.62, Z(room * 0.72), 0.11, 0.1, 0.13, 0.03, WHITE, { seg: 2 }); G.lathe(-ax * 0.98, y0 + h * 0.62 + 0.05, Z(room * 0.72), [[0, 0.02], [0.018, 0.019], [0.02, 0.001]], 12, K.trim, { axis: 'y', col: [0.02, 0.1, 0.4, 0.5, 0] });
    for (const [x, y, r] of [[0, y0 + h * 0.2, 0.07], [0.12, y0 + h * 0.44, 0.042], [-0.12, y0 + h * 0.46, 0.046]]) G.lathe(x, y, zc + dir * (len / 2 + 0.03), [[-0.018, r], [0.018, r], [0.018, r * 0.3], [0.024, 0.002]], 18, K.trim, { axis: 'z', col: IRON });
  }
  // radiador com ventoinha, mangueiras e barra de amarração
  const rz = Z(L - 0.09); box(0, y0 + h * 0.42, rz, xi * 1.75, h * 0.72, rad, 0.01, e.cooling ? ALU : RUB); for (const s of [1, -1]) G.lathe(s * xi * 0.42, y0 + h * 0.42, rz - dir * (rad / 2 + 0.012), [[0, Math.min(0.15, h * 0.32)], [dir * -0.012, Math.min(0.15, h * 0.32)], [0, 0.03], [dir * -0.014, 0.002]], 18, K.trim, { axis: 'z', col: RUB }); pipe([[xi * 0.7, y0 + h * 0.7, rz - dir * 0.03], [xi * 0.62, y0 + h * 0.8, rz - dir * 0.18], [0.1, y0 + h * 0.6, Z(room * 0.62)]], 0.02, RUB);
  if (e.brace) { const bz = Z(L * 0.42), by = yT - 0.012; for (const s of [1, -1]) G.lathe(s * (xi - 0.02), by - 0.03, bz, [[0, 0.07], [0.016, 0.07], [0.024, 0.03], [0.03, 0.002]], 18, K.trim, { axis: 'y', col: IRON }); pipe([[-xi + 0.02, by, bz], [0, by + 0.006, bz], [xi - 0.02, by, bz]], 0.013, [0.42, 0.02, 0.02, 0.3, 0.4]); }
  const g = G.geometry(); g.userData.shared = true; if (cache.size > 24) { const [k, old] = cache.entries().next().value; old.dispose(); cache.delete(k); } cache.set(key, g); return g;
}
void PI;
