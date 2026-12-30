/**
 * ConceptBody — superesportivos feitos a partir do modelo livre "Car Concept"
 * (Eric Chadwick / Darmstadt Graphics Group, CC BY 4.0 — ver CREDITS.md), otimizado para o jogo.
 * Cada carro da linha recebe proporções, aerodinâmica e tomadas de ar próprias.
 */
import { raceTips, raceWing, wingKind } from './RaceParts.js';
import * as THREE from 'three';
import { CarGeo, K } from './CarGeo.js';
import { bodyKit, drawTips, hasKit } from './BodyKit.js';
import { FENDER_NET } from './KitData.js';
let meta = null, bin = null;
const lerp = (a, b, t) => a + (b - a) * t;
export const conceptReady = () => !!bin;
export async function loadConcept(base = './public/models/') {
  const r = await fetch(`${base}concept.json`); if (!r.ok) throw new Error('concept.json'); meta = await r.json(); // os vértices vêm em base64 no campo data
  bin = Uint8Array.from(atob(meta.data), (c) => c.charCodeAt(0)).buffer; meta.data = null;
}
function part(name, lod) {
  const d = meta.lods[lod][name], G = new CarGeo(); if (!d) return G;
  const p = new Int16Array(bin, d.p, d.nv * 4), n = new Int8Array(bin, d.n, d.nv * 4), c = new Uint8Array(bin, d.c, d.nv * 4), r = new Uint8Array(bin, d.r, d.nv * 4), ix = d.i32 ? new Uint32Array(bin, d.i, d.ni) : new Uint16Array(bin, d.i, d.ni);
  G.p = new Array(d.nv * 3); G.n = new Array(d.nv * 3); G.c = new Array(d.nv * 4); G.r = new Array(d.nv * 2);
  for (let i = 0; i < d.nv; i++) { for (let k = 0; k < 3; k++) { G.p[i * 3 + k] = (p[i * 4 + k] / 32767) * meta.scale; G.n[i * 3 + k] = n[i * 4 + k] / 127; G.c[i * 4 + k] = Math.pow(c[i * 4 + k] / 255, 2.2); } G.c[i * 4 + 3] = c[i * 4 + 3]; G.r[i * 2] = r[i * 4] / 255; G.r[i * 2 + 1] = r[i * 4 + 1] / 255; }
  G.i = Array.from(ix); return G;
}
const V = { saetta: { nose: 1.04, tail: 1.02, wing: 0 }, vortice: { nose: 0.97, tail: 1.0, wing: 1, fins: 1 }, zero: { nose: 1.0, tail: 1.07, wing: 2, fins: 1, spine: 1, splitter: 1 }, raio: { nose: 0.96, tail: 0.94, wing: 0 } };

/** Perfil da traseira do modelo: para cada (x, y), a que distância está a superfície. Serve para assentar lanternas e escapamento. */
const rears = {};
function rearZ(lod) {
  if (rears[lod]) return rears[lod]; const G = part('body', lod), T = []; for (let i = 0; i < G.i.length; i += 3) { const t = [G.i[i], G.i[i + 1], G.i[i + 2]]; if (t.every((k) => G.p[k * 3 + 2] < -1.2 && G.c[k * 4 + 3] <= K.paint2)) T.push(t.flatMap((k) => [G.p[k * 3], G.p[k * 3 + 1], G.p[k * 3 + 2]])); }
  const memo = new Map(); return (rears[lod] = (x, y) => {
    x = Math.abs(x); const key = `${x.toFixed(3)},${y.toFixed(3)}`; if (memo.has(key)) return memo.get(key); let z = 0;
    for (const t of T) { const d = (t[4] - t[7]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[1] - t[7]); if (Math.abs(d) < 1e-9) continue; const a = ((t[4] - t[7]) * (x - t[6]) + (t[6] - t[3]) * (y - t[7])) / d, b = ((t[7] - t[1]) * (x - t[6]) + (t[0] - t[6]) * (y - t[7])) / d, c = 1 - a - b; if (a >= -1e-4 && b >= -1e-4 && c >= -1e-4) z = Math.min(z, a * t[2] + b * t[5] + c * t[8]); }
    if (z > -1.4) z = -1.86; memo.set(key, z); return z;
  });
}
/** Lanternas: lente fumê moldada na traseira e o desenho de luz de cada carro. */
function tailLights(B, id, S, hi) {
  const at = (off) => ([x, y]) => S(x, y, off), sg = hi ? 8 : 5, ref = [0, 0.7, -1], line = (pts, r, kd = K.brake) => B.tube(pts.map(at(0.014)), r, sg, kd, { mirror: true }), lens = (x0, x1, lo, up, kd = K.gloss) => { const n = hi ? 24 : 10, m = 6; B.grid(n, m, (i, j) => { const t = Math.min(1, Math.max(0, (i - 1) / (n - 2))), e = i === 0 || i === n || j === 0 || j === m, k = Math.min(1, Math.max(0, (j - 1) / (m - 2))); return S(lerp(x0, x1, t), lerp(lo(t), up(t), k), e ? -0.004 : 0.009); }, kd, { mirror: true, ref }); };
  const run = (a, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]);
  if (id === 'saetta') { lens(0.5, 0.965, (t) => 0.715 - 0.012 * t, (t) => 0.79 + 0.012 * t); line([...run([0.54, 0.735], [0.93, 0.725]), [0.945, 0.745], [0.94, 0.775], ...run([0.92, 0.785], [0.56, 0.773])], 0.0085); line(run([0.6, 0.754], [0.86, 0.754]), 0.0055, K.signal); line(run([0.54, 0.735], [0.54, 0.771], 2), 0.007); }
  else if (id === 'vortice') { lens(0.42, 0.965, (t) => 0.735 - 0.055 * t, (t) => 0.765 + 0.05 * t); for (const [o, r] of [[0, 0.009], [0.13, 0.006]]) { line(run([0.46 + o, 0.75], [0.66 + o, 0.75], 4), r); line(run([0.66 + o, 0.75], [0.8 + o, 0.795], 4), r); line(run([0.66 + o, 0.75], [0.8 + o, 0.705], 4), r); } line(run([0.8, 0.75], [0.94, 0.75], 4), 0.0055, K.signal); }
  else if (id === 'zero') { lens(0.001, 0.965, () => 0.775, () => 0.815); line(run([0.001, 0.795], [0.94, 0.795], 16), 0.0095); lens(0.72, 0.945, (t) => 0.64 + 0.03 * t, () => 0.76); for (const x of [0.76, 0.82, 0.88]) line(run([x, 0.75], [x + 0.012, 0.665 + (x - 0.76) * 0.2], 3), 0.008); line(run([0.915, 0.745], [0.92, 0.7], 2), 0.006, K.signal); }
  else { lens(0.001, 0.965, () => 0.7, () => 0.785); line(run([0.001, 0.765], [0.945, 0.765], 16), 0.0085); line(run([0.34, 0.72], [0.945, 0.72], 12), 0.005); line(run([0.72, 0.742], [0.93, 0.742], 5), 0.006, K.signal); }
  line(run([0.3, 0.235], [0.38, 0.235], 2), 0.009, K.reverse); if (id === 'vortice') lens(0.001, 0.2, () => 0.497, (t) => 0.655 - 0.05 * t ** 3, K.trim); else if (id === 'zero') lens(0.001, 0.2, () => 0.497, (t) => 0.705 - 0.12 * t ** 1.5, K.trim); // moldura escura em volta das saídas centrais
}
/** Saídas de escape no espaço do modelo original: [x, y]. */
const TIPS = { saetta: [[0.46, 0.31], [-0.46, 0.31]], vortice: [[0.066, 0.575], [-0.066, 0.575]], zero: [[0, 0.63], [0.075, 0.555], [-0.075, 0.555]] };

export function buildConcept(spec, kit = {}, q = 2) {
  const v = V[spec.id] || V.saetta, lod = q === 2 ? 0 : 1, pv = meta.pivots, aF = 1.486, aR = -1.314, cz = (aF + aR) / 2, sz = spec.wheelBase / (aF - aR), sx = spec.W / 2.02, sy = spec.H / 1.149, hb = spec.wheelBase / 2, R = spec.wheelR, wide = [0, 0.04, 0.075][FENDER_NET[kit.fenders] || 0];
  const X = (x, y, z) => { let Z = (z - cz) * sz; if (Z > hb + 0.35) Z = hb + 0.35 + (Z - hb - 0.35) * v.nose ** 4; if (Z < -hb - 0.35) Z = -hb - 0.35 + (Z + hb + 0.35) * v.tail ** 4; const e = Math.sign(x) * wide * Math.min(1, Math.max(0, (Math.abs(x) - 0.75) / 0.2)) * Math.max(Math.exp(-(((Z - hb) / 0.45) ** 6)), Math.exp(-(((Z + hb) / 0.5) ** 6))); return [x * sx + e, y * sy, Z]; };
  const T = (G) => { for (let i = 0; i < G.p.length; i += 3) { const a = X(G.p[i], G.p[i + 1], G.p[i + 2]); G.p[i] = a[0]; G.p[i + 1] = a[1]; G.p[i + 2] = a[2]; const nx = G.n[i] / sx, ny = G.n[i + 1] / sy, nz = G.n[i + 2] / sz, l = Math.hypot(nx, ny, nz) || 1; G.n[i] = nx / l; G.n[i + 1] = ny / l; G.n[i + 2] = nz / l; } return G; };
  const body = T(part('body', lod)), glass = T(part('body_g', lod)); body.add(T(part('hood', lod)));
  body.add(T(part('doorR', lod))); glass.add(T(part('doorR_g', lod))); const door = T(part('doorL', lod)), doorGlass = T(part('doorL_g', lod));
  if (kit.hood === 3) for (let i = 0; i < body.p.length / 3; i++) if (body.c[i * 4 + 3] === K.paint && body.p[i * 3 + 2] > hb * 0.45 && body.n[i * 3 + 1] > 0.5 && Math.abs(body.p[i * 3]) < 0.5) body.c[i * 4 + 3] = K.carbon;
  const zR = X(0, 0.5, -1.94)[2], zF = X(0, 0.4, 2.417)[2], Wr = 0.95 * sx, yb = 0.12, top = 0.93 * sy, sp = kit.spoiler === 5 || kit.spoiler >= 30 ? 0 : kit.spoiler || (v.wing ? 10 + v.wing : 0), B = body;
  if (sp === 1 || sp === 2) B.grid(14, 3, (i, j) => { const x = lerp(-1, 1, i / 14) * Wr * 0.82, h = sp === 2 ? 0.09 : 0.035; return [x, top - 0.03 + [-0.01, h, h - 0.012, -0.02][j] - 0.03 * (x / Wr) ** 2, zR + 0.18 + 0.12 * (x / Wr) ** 2 + [0.2, 0, -0.02, 0.02][j]]; }, wingKind(kit, sp === 2 ? K.paint : K.carbon), { ref: [0, top - 0.1, zR + 0.3] });
  else if (sp >= 6 && sp <= 8) raceWing(B, sp, { w: Wr, y0: top, z: zR + 0.12, foot: () => top - 0.12 }, kit, q === 2);
  else if (sp) { const big = sp === 3 || sp === 4 || sp === 12, up = (big ? 0.28 : 0.14) + (kit.wingH || 0) * 0.02, w = Wr * (big ? 1.02 : 0.9), y = top + up, z = zR + 0.16, ch = big ? 0.32 : 0.24, ang = 0.1 + (kit.wingA || 0) * 0.035; B.grid(16, 9, (i, j) => { const x = lerp(-w, w, i / 16), t = (j / 9) * Math.PI * 2, a = Math.cos(t) * ch / 2; return [x, y + Math.sin(t) * 0.02 - a * ang - (sp === 11 ? 0.06 * Math.abs(x / w) ** 3 : 0), z + a - 0.05 * (x / w) ** 2]; }, wingKind(kit, K.carbon), { ref: [0, y, z] }); if (big) B.rbox(w, y - 0.03, z - 0.04, 0.012, 0.2, ch * 1.15, 0.004, K.carbon, { mirror: true, seg: 1 }); const x = Wr * 0.45; if (sp === 4 || sp === 12) B.tube([[x, top - 0.12, z + 0.3], [x, y + 0.1, z + 0.18], [x, y + 0.12, z + 0.05], [x, y + 0.015, z]], 0.015, 6, K.gloss, { mirror: true }); else B.rbox(x, top + up / 2 - 0.07, z + 0.02, 0.02, up + 0.14, 0.13, 0.006, K.gloss, { mirror: true, seg: 1 }); }
  if (v.spine) B.grid(8, 1, (i, j) => { const t = i / 8, z = lerp(-0.35, zR + 0.35, t); return [0, (j ? 1 : 0) * (0.09 + 0.12 * t) + lerp(spec.H - 0.03, top - 0.04, t), z]; }, K.carbon, { ref: [-1, 1, 0], flip: false }), B.grid(8, 1, (i, j) => { const t = i / 8, z = lerp(-0.35, zR + 0.35, t); return [0.012, (j ? 1 : 0) * (0.09 + 0.12 * t) + lerp(spec.H - 0.03, top - 0.04, t), z]; }, K.carbon, { ref: [-1, 1, 0], flip: true });
  if (v.fins || kit.frontBumper === 2 || kit.canards) for (const k of kit.canards === 1 && !v.fins ? [0] : kit.canards === 2 ? [0, 1, 2] : [0, 1]) B.grid(4, 1, (i, j) => { const t = i / 4; return [(0.86 + 0.02 * k) * sx + (j ? 0.1 : 0), 0.3 + k * 0.12 + 0.03 * t, zF - 0.62 + 0.05 * k - 0.22 * t]; }, K.carbon, { mirror: true, ref: [0, 0, 0] });
  if (v.splitter || (kit.frontBumper && kit.frontBumper < 4)) { const o = [0.05, 0.05, 0.09, 0.07][kit.frontBumper || 0] ?? 0.05; B.grid(14, 3, (i, j) => { const u = lerp(-1, 1, i / 14), z = zF - 0.05 - 0.5 * Math.abs(u) ** 2.6, k = [[0, 0.025], [o, 0.025], [o, 0], [0, 0]][j]; return [u * 0.93 * sx, yb - 0.03 + k[1], z + k[0]]; }, K.carbon, { ref: [0, yb - 0.02, 0] }); }
  if (kit.skirts && kit.skirts < 4) { const o = [0, 0.02, 0.045, 0.07][kit.skirts]; B.grid(8, 3, (i, j) => { const z = lerp(-hb + R + 0.12, hb - R - 0.12, i / 8), k = [[0, 0.09], [o, 0.06], [o, 0], [-0.05, 0]][j]; return [0.985 * sx + k[0], yb - 0.02 + k[1], z]; }, K.carbon, { mirror: true, ref: [0, 0.4, 0] }); }
  // ---- traseira: lanternas, difusor com aletas e escapamento
  const rz = rearZ(lod), S = (x, y, off = 0) => X(x, y, rz(x, y) - off), hi = q === 2, o = kit.exhaustTip || 0, rb = kit.rearBumper || 0; tailLights(B, spec.id, S, hi);
  { const ex = [0.02, 0.05, 0.09, 0.14][rb] ?? 0.05, fins = [4, 5, 6, 7][rb] ?? 5, w = 0.68, tray = (t) => X(0, lerp(0.1, 0.19, t ** 1.4), lerp(-1.42, -1.9 - ex, t)); B.grid(12, 5, (i, j) => { const t = Math.min(1, j / 4), p = tray(t); return [lerp(-w, w, i / 12) * sx, p[1] + (j === 5 ? 0.016 : 0), p[2]]; }, K.carbon, { ref: [0, 0.5, -1] });
    for (let k = 0; k < fins; k++) { const x = ((k + 0.5) / fins) * w * sx; B.grid(6, 1, (i, j) => { const t = lerp(0.15, 1, i / 6), p = tray(t); return [x, p[1] - j * lerp(0.012, 0.075 + ex * 0.3, t), p[2]]; }, K.carbon, { mirror: true, ref: [x - 1, 0.1, -1.6] }); B.grid(6, 1, (i, j) => { const t = lerp(0.15, 1, i / 6), p = tray(t); return [x + 0.008, p[1] - j * lerp(0.012, 0.075 + ex * 0.3, t), p[2]]; }, K.carbon, { mirror: true, ref: [x + 1, 0.1, -1.6], flip: null, inward: false }); } }
  const out = spec.electric || kit.ev ? [] : o === 4 ? [[0.99 * sx, yb + 0.03, -hb + R + 0.16], [-0.99 * sx, yb + 0.03, -hb + R + 0.16]] : (o === 0 ? TIPS[spec.id] : { 1: TIPS.saetta, 2: [[0.4, 0.31], [0.53, 0.31], [-0.4, 0.31], [-0.53, 0.31]], 3: TIPS.vortice, 5: [[-0.46, 0.31]], 6: TIPS.saetta, 7: [[0, 0.61], [0.118, 0.575], [-0.118, 0.575]], 8: [[-0.405, 0.31], [-0.515, 0.31]], 9: TIPS.saetta, 10: TIPS.saetta }[o] || TIPS.saetta).map(([x, y]) => S(x, y, 0.012));
  if (o > 7) drawTips(B, out, o, hi); else if (o > 4) raceTips(B, out.map(([x, y, z]) => [x, y, z - 0.052]), o, hi); else for (const [x, y, z] of out) { const side = o === 4, r = o === 2 ? 0.045 : o === 0 && spec.id === 'zero' ? 0.05 : 0.056, s = Math.sign(x) || 1; if (side) B.lathe(x, y, z, [[-0.1 * s, r * 0.84], [0.025 * s, r * 0.84], [0.032 * s, r], [-0.1 * s, r]], 16, K.chrome, { axis: 'x', kinds: [K.trim, K.chrome, K.chrome] }); else B.lathe(x, y, z, [[0.09, r * 0.8], [-0.05, r * 0.84], [-0.058, r * 0.94], [-0.052, r], [0.12, r]], hi ? 24 : 10, K.chrome, { axis: 'z', kinds: [K.trim, K.chrome, K.chrome, K.chrome] }); if (!side) B.lathe(x, y, z, [[-0.004, r * 0.82], [-0.004, 0.002]], hi ? 18 : 8, K.trim, { axis: 'z' }); }
  if (hasKit(kit)) { const fk = { zF, zR, aF: hb, aR: -hb, R, Ra: R + 0.05, W: spec.W, yb, warp: (x, y, z) => z, xSide: () => 0.985 * sx, frontZ: (x) => zF - 0.05 - 0.5 * Math.abs(x / (0.93 * sx)) ** 2.6, rearZ: (x, y) => S(x / sx, Math.max(0.3, y / sy))[2] };
    bodyKit({ B, LB: B, f: fk, kit, q, W: spec.W, xL: 0.93 * sx, yL: yb + 0.02, xR: 0.7 * sx, yR: 0.2, sill: yb - 0.01, wing: { w: Wr, y0: top, z: zR + 0.12, foot: () => top - 0.12 }, roof: null, roofF: null }); }
  const pt = (n) => X(...pv[n]), st = pt('InteriorSteeringCylinder'), ax = pv.steerAxis, dh = pt('BodyDoorLColor1');
  const steer = part('steer', lod), sp0 = pv.InteriorSteeringCylinder; for (let i = 0; i < steer.p.length; i += 3) { steer.p[i] -= sp0[0]; steer.p[i + 1] -= sp0[1]; steer.p[i + 2] -= sp0[2]; }
  for (const G of [door, doorGlass]) for (let i = 0; i < G.p.length; i += 3) { G.p[i] -= dh[0]; G.p[i + 1] -= dh[1]; G.p[i + 2] -= dh[2]; }
  // a tela do modelo original vira o quadro de instrumentos: acha o plano dela pela cor do material
  let dn = 0; const dc = [0, 0, 0]; for (let i = 0; i < body.p.length / 3; i++) if (body.c[i * 4 + 3] === K.dash && body.n[i * 3 + 2] < -0.93 && Math.abs(body.n[i * 3 + 1] - 0.326) < 0.06) { dn++; for (let k = 0; k < 3; k++) dc[k] += body.p[i * 3 + k]; }
  const cluster = dn ? [-0.006 * sx, dc[1] / dn - 0.02, dc[2] / dn - 0.014] : [0, st[1] + 0.12, st[2] + 0.16];
  void ax; void THREE;
  return { groups: { body, glass, door, doorGlass, steer }, concept: true, doorAt: dh, shape: { doors: 2 }, f: { plateF: null, plateR: [0, 0.42 * sy, zR - 0.02], badgeF: [0, 0.56 * sy, zF - 0.06], badgeR: [0, 0.74 * sy, zR + 0.03], cluster, clusterSize: [0.235, 0.078], clusterTilt: 0.33, screen: null, zF, zR },
    points: { seat: [0, 0.27 * sy, st[2] - 0.66], lean: 0.55, wheel: st, wheelTilt: 0.42, wheelR: 0.16, pedals: [0, 0.2, st[2] + 0.4], doorOut: [spec.W / 2 + 0.62, 0, dh[2] - 0.55], exhaust: out } };
}
export function conceptRim() { if (!bin) return null; const G = part('rim', 0), pw = meta.pivots.WheelFrontL; if (Math.abs(G.p[0]) > 0.5 || Math.abs(G.p[1]) > 0.4) for (let i = 0; i < G.p.length; i += 3) { G.p[i] -= pw[0]; G.p[i + 1] -= pw[1]; G.p[i + 2] -= pw[2]; } return G; }
