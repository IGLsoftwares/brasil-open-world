/**
 * Porsche 911 GT3 RS (geração 992) — ficha de desenho em tamanho real: 4,572 m × 1,900 m, entre-eixos de 2,457 m,
 * 1,322 m até o alto da asa. Parte das mesmas curvas do 911 Carrera, com para-lamas mais largos e a carroceria mais baixa,
 * e troca o resto: boca preta única de ponta a ponta, duas narinas no capô, guelras em cima das rodas da frente, entradas
 * arredondadas nas ancas, aletas no teto, asa presa por cima mais alta que o teto, escape central e difusor.
 * Orçamento igual ao da Ferrari 599: até 77,5 mil triângulos de perto com as rodas, 18 mil no médio e 5 mil de longe.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp, opening, outline, panel, span, sweep } from './Surface.js';
import { splitter, recess, stripe, pill } from './Detail.js';
import { shape, disc, hole, bars, steps } from './Street.js';
import { SIDE, FRONT, CORNER_F, CORNER_R, REAR, CABIN, RL, carrera, lid } from './carrera.js';
import { swan, outlet, gills, sideVent, fins, keel } from './Aero.js';
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
/** Quanto cada altura da lateral alarga (0 = soleira, 8 = borda do capô) e onde. */
const WJ = [0.7, 0.9, 1, 1, 1, 1, 0.75, 0.3, 0], front4 = (z) => 0.032 * Math.exp(-(((z - 1.24) / 0.52) ** 4)), rear4 = (z) => 0.020 * Math.exp(-(((z + 1.24) / 0.62) ** 4)), wide = (z) => front4(z) + rear4(z);

export const gt3rs = {
  ...carrera, lite: true,
  arch: 0.392, sillY: 0.128, lowR: 0.24, tipR: 0.052, roofPeak: [0.30, 1.290],
  wheel: { id: 'gt3rs', rim: 0.745, spokes: 5, fork: 0.27, arm: 1.15, dish: 0.04, lugs: 0, disc: 0.84, inset: 0.022, rear: [1.12, 1.032], face0: [0.075, 0.078, 0.085, 0.34, 0.85], edge0: [0.05, 0.052, 0.058, 0.4, 0.8] },
  shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.05, 0.05, 0.055],
  lip: { y: 0.135, x: 0.66, stock: null }, sill: [0.034, 0.075, K.gloss],
  exhaust: [[0.082, 0.318, -2.245]],
  hood: { ...carrera.hood, relief: (x, z, u) => sm(0, 0.12, u < 1 ? 1 - u : 0) * sm(1.92, 1.56, z) * sm(0.80, 1.10, z) * -0.016 * (1 - sm(0.37, 0.45, x)) },
  net(kit) {
    const wd = [0, 0.035, 0.07][kit.fenders || 0], g = (z) => Math.exp(-(((z - 1.228) / 0.44) ** 6)) + Math.exp(-(((z + 1.228) / 0.46) ** 6)), wj = [0.7, 1, 1, 1, 1, 0.9, 0.6, 0.25, 0], mouth = kit.frontBumper === 3 ? 0.012 : 0, dn = -0.012;
    return [...FRONT.map(([x, ...r]) => r.map(([z, y], j) => [x * 1.02, y + dn, z + (j < 5 ? 0.030 : 0.014 * (8 - j) / 3) + (j > 0 && j < 4 ? mouth : 0)])), ...CORNER_F.map((r, i) => r.map(([x, y, z], j) => [x + 0.022 * WJ[j], y + dn, z + (i ? 0.004 : 0.018) * (j < 5 ? 1 : 0.4)])),
      ...SIDE.map(([z, ...r]) => r.map(([x, y], j) => [Math.min(x, 0.9 + (x - 0.9) * 0.75) + (wide(z) + wd * g(z)) * (wd ? wj[j] : WJ[j]), y + dn * (j > 5 ? 0.6 : 1), z])),
      ...CORNER_R.map((r) => r.map(([x, y, z], j) => [x + 0.016 * WJ[j], y, z - 0.002])), ...REAR.map(([x, ...r]) => r.map(([z, y]) => [x * 1.015, y, z - 0.002]))];
  },
  cabin: () => CABIN,
  details(c) { front(c); side(c); rear(c); lid(c); },
  wing(c) { swan(c, { w: 0.845, y: 1.205, z: -2.02, ch: 0.35, flap: 0.17, ang: 0.10, x: 0.43, foot: [0.885, -1.70], plate: [0.172, 0.43], bow: 0.010 }); },
  extras(c) {
    const { B, hi, mid, kit, f } = c; if (!kit.frontBumper) { splitter(c, 0.105, 0.016, 0.030, 1.72, K.gloss); if (hi) for (const s of [1, -1]) B.rbox(s * 0.800, 0.165, 1.835, 0.012, 0.115, 0.20, 0.005, K.gloss, { seg: 1, rot: [0, s * -0.32, 0] }); }
    if (!kit.roof && mid) keel(c, c.roof, 0.415, 0.00, -0.72, 0.030);
    // caixa do escape central
    if (mid && !kit.exhaustTip) B.rbox(0, 0.318, f.rearZ(0, 0.32) + 0.050, 0.36, 0.135, 0.11, 0.03, K.trim, { seg: hi ? 3 : 1 });
  },
};

function front(c) {
  const { net, L, hi, mid, holes, f, kit, GL } = c, big = kit.frontBumper === 3, y0 = big ? 0.152 : 0.160, [lx, ly0, lr] = RL, ly = ly0 - 0.008, lamp = disc(net, net.loc('f', lx, ly), lr + 0.013, hi ? 14 : 8, { ky: 1.14 });
  // boca preta única, que sobe nos cantos, e o rasgo fino da luz diurna logo acima
  const mouth = shape(net, 'f', [[0, y0], [0.440, y0], [0.700, y0 + 0.004], [0.832, 0.200]], [[0, 0.386], [0.440, 0.390], [0.580, 0.404], [0.700, 0.446], [0.832, 0.474]], 1);
  f.badgeF = [0, 0.655, f.frontZ(0, 0.655) + 0.004]; f.badgeTilt = 1.2; f.badgeScale = 0.8; f.plateF = [0, 0.292, f.frontZ(0, 0.292) + 0.012];
  if (!mid) { const S = (h, n) => span(h.a, h.b, n); panel(L, net, S(mouth, 5), mouth.lo, mouth.hi, 1, K.trim, { off: 0.02 }); panel(L, net, S(lamp, 5), lamp.lo, lamp.hi, 2, K.head, { off: 0.014 }); f.badgeF = null; return; }
  holes.push(lamp); hole(c, mouth, 0.085, { edge: K.gloss, r: 0.010, n: [34, 13] });
  // lâminas deitadas, asa ativa embaixo e as duas divisórias que separam o radiador dos dutos de freio
  bars(c, 'f', 0, 0.470, steps(0.268, 0.360, hi ? 5 : 2), hi ? 0.008 : 0.016, K.gloss, 0.045); stripe(c, 'f', [[0, y0 + 0.030], [0.480, y0 + 0.030]], 0.034, K.carbon, 0.010); for (const [x, y] of [[0.505, 0.390], [0.660, 0.424]]) stripe(c, 'f', [[x, y0 + 0.006], [x + 0.020, y]], x < 0.6 ? 0.026 : 0.014, K.gloss, 0.012);
  // luz diurna e seta acima das entradas
  { const a = net.loc('f', 0.600, 0.478)[0], b = net.loc('f', 0.806, 0.508)[0], y = (s) => lerp(0.476, 0.508, (s - a) / (b - a)), bar = (y1, y2, k, o) => panel(L, net, span(a, b, hi ? 8 : 4), (s) => net.ty(s, y(s) + y1), (s) => net.ty(s, y(s) + y2), 1, k, { off: o }); bar(-0.012, 0.012, K.gloss, 0.0015); bar(-0.007, 0.001, K.head, 0.003); bar(0.002, 0.008, K.signal, 0.003); }
  // farol redondo de quatro pontos
  sweep(L, net, outline(net, lamp, hi ? 32 : 15), [[0, 0], [0.002, 0.003, K.paint], [0.005, 0.004, K.gloss], [0.010, 0.030, K.gloss]]); const SL = span(lamp.a, lamp.b, hi ? 20 : 10, true); panel(L, net, SL, lamp.lo, lamp.hi, hi ? 4 : 2, K.gloss, { off: -0.03 });
  { const [s, t] = net.loc('f', lx, ly), p = net.p(s, t), n = net.n(s, t), d = [n[0] * 0.35, n[1] * 0.35, 1], l = Math.hypot(...d), rot = [-Math.asin(d[1] / l), Math.atan2(d[0], d[2]), 0], r = 0.044, o = 0.026; L.lathe(p[0] - n[0] * o, p[1] - n[1] * o, p[2] - n[2] * o, [[-0.015, r * 1.15], [0.008, r * 1.15], [0.012, r], [0.006, r * 0.9], [0.014, r * 0.6], [0.018, 0.001]], hi ? 20 : 10, K.chrome, { axis: 'z', rot, kinds: [K.gloss, K.chrome, K.chrome, K.head, K.head] });
    for (const [dx, dy] of [[-0.058, 0.050], [0.052, 0.054], [-0.062, -0.046], [0.050, -0.050]]) { const q = net.loc('f', lx + dx, ly + dy), a = net.sx(lx + dx - 0.015, q[1]), b = net.sx(lx + dx + 0.015, q[1]); panel(L, net, span(Math.min(a, b), Math.max(a, b), 3), (e) => net.ty(e, ly + dy - 0.008), (e) => net.ty(e, ly + dy + 0.008), 1, K.head, { off: -0.010 }); } }
  panel(GL, net, SL, lamp.lo, lamp.hi, hi ? 5 : 2, K.glass, { off: (u, v) => 0.001 + 0.006 * Math.sin(Math.PI * clamp(u, 0, 1)) * Math.sin(Math.PI * clamp(v, 0, 1)) });
  // duas saídas do radiador no capô, separadas pela espinha central, e guelras em cima das rodas
  outlet(c, c.hood, 1.560, 1.220, (z) => lerp(0.115, 0.060, clamp((1.56 - z) / 0.34, 0, 1)), (z) => lerp(0.255, 0.385, clamp((1.56 - z) / 0.34, 0, 1)), { n: 2, lip: 0.012, slat: K.trim }); gills(c, 0.720, 0.880, 1.37, 1.05, 4, { slat: K.gloss });
  c.hoodFrom = net.S(2.9); c.seams.push(['f', [[0, 0.607], [0.30, 0.612], [0.52, 0.630]], 0.005], ['f', [[0.52, 0.630], [0.575, 0.680]], 0.005]);
}

/** Entrada pequena: vão de verdade só de perto; no médio, uma chapa escura rente, que não recorta a lataria e pesa menos. */
function vent(c, low, high, o = {}) { if (c.hi || !c.mid) return sideVent(c, low, high, o); const h = opening(c.net, o.view || 's', low, high, 0.05); panel(c.L, c.net, span(h.a, h.b, 3, false, h.knots), h.lo, h.hi, 2, K.trim, { off: 0.004 }); return h; }

function side(c) {
  const { net, L, hi, mid } = c, D = c.D.door, S = c.seams;
  // saída atrás da roda dianteira, com lâmina da cor do carro, e entrada em pé na frente da roda traseira
  vent(c, [[0.832, 0.262], [0.745, 0.262]], [[0.832, 0.560], [0.775, 0.640], [0.745, 0.632]], { depth: 0.05 });
  { const h = pill(net, 's', -0.655, -0.790, 0.596, 0.850, 0.062, hi ? 4 : 2); if (hi) recess(c, L, h, [[0, 0], [0.006, 0.004, K.paint], [0.014, 0.070, K.trim]], K.trim, 20); else panel(L, net, span(h.a, h.b, 4, false, h.knots), h.lo, h.hi, 2, K.trim, { off: mid ? 0.004 : 0.014 }); }
  if (!hi) return;
  S.push(['s', [[D.z0, 0.855], [D.z0 + 0.008, 0.65], [D.z0 - 0.025, 0.33], [D.z0 - 0.08, D.y], [D.z1 + 0.13, D.y], [D.z1 + 0.03, 0.33], [D.z1 - 0.02, 0.61], [D.z1 + 0.01, 0.915]], 0.006]);
  S.push(['s', [[-1.62, 0.61], [-1.78, 0.635], [-1.92, 0.655]], 0.005]);
  // rebaixo comprido na porta, atrás da saída de ar
  S.push(['s', [[0.60, 0.300], [0.10, 0.330], [-0.42, 0.330]], 0.010, K.gloss]);
  const a = net.loc('s', -0.30, 0.742), b = net.loc('s', -0.50, 0.750), y = (s) => lerp(0.742, 0.750, (s - a[0]) / (b[0] - a[0])); panel(c.DL, net, span(a[0], b[0], 6), (s) => net.ty(s, y(s) - 0.016), (s) => net.ty(s, y(s) + 0.016), 2, K.gloss, { off: 0.0012 }); panel(c.DL, net, span(a[0], b[0], 8), (s) => net.ty(s, y(s) - 0.013), (s) => net.ty(s, y(s) + 0.013), 2, K.paint, { off: 0.0035 });
}

function rear(c) {
  const { net, L, hi, mid, holes, f, kit } = c, I = net.I; f.plateR = [0, 0.520, f.rearZ(0, 0.520) - 0.008];
  if (!mid) { const sa = net.sx(0.745, net.T(5), true), sd = net.sx(0.72, net.T(2), true); panel(L, net, span(sa, I, 6), (s) => net.ty(s, 0.712), (s) => net.ty(s, 0.752), 1, K.brake, { off: 0.012 }); panel(L, net, span(sd, I, 4), (s) => net.ty(s, 0.262), (s) => net.ty(s, 0.400), 1, K.trim, { off: 0.016 }); return; }
  const b = opening(net, 'r', [[0.768, 0.692], [0.50, 0.710], [0, 0.714]], [[0.768, 0.768], [0.50, 0.750], [0, 0.744]], 0.05); holes.push(b); sweep(L, net, outline(net, b, hi ? 28 : 12), [[0, 0], [0.003, 0.003, K.paint], [0.007, 0.018, K.gloss]]); panel(L, net, span(b.a, b.b, hi ? 24 : 12, false, b.knots), b.lo, b.hi, 1, K.gloss, { off: -0.018 });
  panel(L, net, span(lerp(b.a, b.b, 0.03), b.b, hi ? 28 : 12, false, b.knots), (s) => lerp(b.lo(s), b.hi(s), 0.30), (s) => lerp(b.lo(s), b.hi(s), 0.76), hi ? 3 : 1, K.brake, { off: hi ? (u, v) => -0.004 + 0.007 * Math.sin(Math.PI * v) : 0 });
  // tela preta de lado a lado abaixo da luz
  const g = opening(net, 'r', [[0.640, 0.628], [0, 0.628]], [[0.660, 0.672], [0, 0.690]], 0.05); holes.push(g); sweep(L, net, outline(net, g, hi ? 20 : 10), [[0, 0], [0.004, 0.003, K.paint], [0.008, 0.028, K.gloss]]); panel(L, net, span(g.a, g.b, hi ? 16 : 8, false, g.knots), g.lo, g.hi, 1, K.trim, { off: -0.028 }); for (const v of hi ? [0.3, 0.62] : [0.46]) panel(L, net, span(lerp(g.a, g.b, 0.03), g.b, hi ? 14 : 6), (s) => lerp(g.lo(s), g.hi(s), v), (s) => lerp(g.lo(s), g.hi(s), v + 0.10), 1, K.gloss, { off: -0.010 });
  panel(L, net, span(net.loc('r', 0.46, 0.605)[0], net.loc('r', 0.40, 0.605)[0], 3), (s) => net.ty(s, 0.598), (s) => net.ty(s, 0.613), 1, K.reverse, { off: 0.004 });
  const plate = opening(net, 'r', [[0.272, 0.455], [0.245, 0.435], [0, 0.435]], [[0.272, 0.565], [0.245, 0.590], [0, 0.590]], 0.05); holes.push(plate); sweep(L, net, outline(net, plate, 8), [[0, 0], [0.005, 0.004, K.paint], [0.012, 0.026, K.gloss]]); panel(L, net, span(plate.a, plate.b, 4), plate.lo, plate.hi, 1, K.trim, { off: -0.026 }); f.plateR = [0, 0.512, f.rearZ(0, 0.512) + 0.016];
  vent(c, [[0.792, 0.420], [0.735, 0.412]], [[0.792, 0.600], [0.735, 0.612]], { view: 'r', depth: 0.05, bars: 3 });
  // difusor alto com aletas; o escape sai no meio
  const dif = opening(net, 'r', [[0.770, 0.268], [0.70, 0.258], [0, 0.258]], [[0.770, 0.335], [0.68, 0.410], [0, 0.410]], 0.05); holes.push(dif); sweep(L, net, outline(net, dif, hi ? 24 : 8), [[0, 0], [0.005, 0.005, K.paint], [0.012, 0.014, K.gloss], [0.018, 0.07, K.trim]]); panel(L, net, span(dif.a, dif.b, hi ? 14 : 7, false, dif.knots), dif.lo, dif.hi, 1, K.trim, { off: -0.07 });
  if (!kit.rearBumper) fins(c, [0.215, 0.335, 0.455, 0.575], 0.214, 0.10, 0.10, 0.026);
  f.nameR = [-0.10, 0.652, f.rearZ(0.10, 0.652) - 0.004]; f.nameLean = 0.012;
}
