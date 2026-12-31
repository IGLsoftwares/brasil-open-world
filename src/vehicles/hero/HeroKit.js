/**
 * HeroKit — peças da oficina e itens externos comuns às carrocerias realistas: retrovisores, saias,
 * para-choques, capôs, para-lamas, aerofólios, difusores e ponteiras. As peças seguem a curva do carro.
 */
import { K } from '../CarGeo.js';
import { lerp, clamp } from './Surface.js';
import { raceWing, wingKind, canards, raceTips } from '../RaceParts.js';
import { bodyKit, drawTips, hasKit, newTips } from '../BodyKit.js';
const PI = Math.PI;

/** Saídas de escape (os dois lados), conforme a ponteira escolhida na oficina. `D.tipsAt[opção]`: lugares próprios do carro. */
export function exhaustPoints(c) {
  const { D, f, kit, spec } = c, o = kit.exhaustTip || 0; if (spec.electric || kit.ev) return []; if (o && D.tipsAt?.[o]) return D.tipsAt[o]; const E = (o && D.exhaustKit) || D.exhaust, y = E[0][1], z = (x) => E[0][2] ?? f.rearZ(x, y); if (o === 0) return D.single ? E.map((e) => e.slice(0, 3)) : E.flatMap((e) => [[e[0], e[1], e[2]], [-e[0], e[1], e[2]]]);
  if (o > 7) return newTips(o, { x: E[0][0], y, z: (x) => z(Math.abs(x)), f, sill: D.sillY });
  if (o === 7) return [[0, y + 0.05, z(0)], [0.118, y + 0.02, z(0)], [-0.118, y + 0.02, z(0)]]; if (o === 5) return [[-E[0][0], y, z(0.5)]]; if (o === 6) return [[E[0][0], y, z(0.5)], [-E[0][0], y, z(0.5)]];
  if (o === 1) return [[E[0][0], y, z(0.5)], [-E[0][0], y, z(0.5)]]; if (o === 2) { const x = E[0][0]; return [x + 0.02, x - 0.13].flatMap((k) => [[k, y, z(k)], [-k, y, z(k)]]); }
  if (o === 3) return [[0.075, y + 0.02, z(0)], [-0.075, y + 0.02, z(0)]]; const zz = c.aR + (c.RaR ?? c.Ra) + 0.12; return [[f.xSide(zz, 0.2) + 0.02, 0.17, zz]];
}

/** Ponteira com parede grossa, borda polida e interior escuro. */
export function tip(G, x, y, z, r, hi, side = false) {
  const pr = side ? [[-0.1, r * 0.82], [0.02, r * 0.84], [0.028, r * 0.9], [0.024, r], [-0.02, r * 0.99], [-0.12, r * 0.94]] : [[0.12, r * 0.8], [-0.03, r * 0.84], [-0.04, r * 0.9], [-0.036, r], [0.02, r * 0.99], [0.16, r * 0.94]];
  G.lathe(x, y, z, pr, hi ? 24 : 10, K.chrome, { axis: side ? 'x' : 'z', kinds: [K.trim, K.chrome, K.chrome, K.chrome, K.chrome] }); if (!side) G.lathe(x, y, z + 0.06, [[0, r * 0.8], [0, 0.002]], hi ? 18 : 8, K.trim, { axis: 'z' });
}

/** Aba com perfil de asa: x de -w a w, y(x), z(x), corda ch, inclinação ang. */
export function blade(G, w, ch, th, ang, y, z, kind, n = 18, m = 10) {
  G.grid(n, m, (i, j) => { const x = lerp(-w, w, i / n), a = (j / m) * PI * 2, k = Math.cos(a), e = 1 - Math.abs(x / w) ** 10 * 0.35, h = Math.sin(a) * th * (0.55 + 0.45 * k) * (Math.sin(a) < 0 ? 0.7 : 1), d = (k * ch * e) / 2; return [x, y(x) + h - d * ang, z(x) + d]; }, kind, { ref: [0, y(0), z(0)] });
}

function mirrors(c) {
  const { D, G, B, hi, mid, spec } = c, M = D.mirror; if (!mid || !M) return; void spec; const n = hi ? 14 : 8, m = hi ? 9 : 5, { x, y, z, w, h, d } = M;
  for (const [T, s] of [[hi ? G.door : B, 1], [B, -1]]) {
    // casca: superelipse achatada atrás (espelho) e arredondada na frente; k menor = cantos mais vivos
    const pt = (i, j) => { const a = (i / n) * PI * 2, t = j / m, r = Math.sqrt(Math.max(0, 1 - t ** 2.4)), ca = Math.cos(a), sa = Math.sin(a), k = (v, p) => Math.sign(v) * Math.abs(v) ** p; return [s * (x + k(ca, M.k ?? 0.72) * (w / 2) * r - 0.025 * t), y + k(sa, M.k ?? 0.72) * (h / 2) * r * (1 + 0.12 * ca) + 0.012 * t, z + t * d]; };
    T.grid(n, m, pt, M.kind ?? K.paint, { ref: [s * x, y, z + d * 0.3] }); T.grid(n, 1, (i, j) => { const p = pt(i, 0); return j ? [s * x + (p[0] - s * x) * 0.9, y + (p[1] - y) * 0.88, z - 0.004] : p; }, K.gloss, { ref: [s * x, y, z + 0.2] }); T.grid(n, 1, (i, j) => { const p = pt(i, 0); return j ? [s * x, y, z + 0.006] : [s * x + (p[0] - s * x) * 0.9, y + (p[1] - y) * 0.88, z + 0.004]; }, K.mirror, { ref: [s * x, y, z + 0.2] });
    T.grid(3, 6, (i, j) => { const a = (j / 6) * PI * 2, t = i / 3; return [s * lerp(x - w * 0.36, M.fx, t), lerp(y - h * 0.28, M.fy, t) + Math.sin(a) * 0.014, lerp(z + d * 0.35, M.fz, t) + Math.cos(a) * 0.034]; }, M.kind ?? K.gloss, { ref: [s * lerp(x, M.fx, 0.5), y - h * 0.3, z + d * 0.35] });
    if (hi) T.grid(5, 1, (i, j) => { const u = lerp(-0.1, 0.9, i / 5), r = Math.sqrt(1 - 0.62 ** 2.4) + 0.012; return [s * (x + u * (w / 2) * r), y + 0.004 + 0.012 * j, z + d * 0.62 + 0.004]; }, K.signal, { ref: [s * x, y, z] });
  }
}

export function heroKit(c) {
  const { D, f, kit, q, hi, mid, B, spec, aF, aR, Ra } = c, zF = f.zF, zR = f.zR, fb = kit.frontBumper || 0, rb = kit.rearBumper || 0, yL = D.lip.y, xL = D.lip.x; mirrors(c);
  // ---- dianteira
  const fz = (x) => f.frontZ(Math.min(Math.abs(x), xL), yL + 0.04), lip = (out, y, th, kd, w) => { const n = hi ? 22 : 10; B.grid(n, 4, (i, j) => { const u = lerp(-1, 1, i / n), x = u * xL * w, e = 1 - Math.abs(u) ** 6 * 0.4, z = fz(x) - (Math.abs(x) > xL ? (Math.abs(x) - xL) * 2.6 : 0), o = [[-0.03, th], [out * e, th], [out * e + 0.006, th / 2], [out * e, 0], [-0.12, 0]][j]; return [x, y + o[1], z + o[0]]; }, kd, { ref: [0, y + th / 2, zF - 0.4] }); };
  if (fb === 0) { if (D.lip.stock) lip(...D.lip.stock); } else if (fb === 1) lip(0.05, yL - 0.02, 0.03, K.gloss, 1.02); else if (fb === 2) { lip(0.11, yL - 0.035, 0.016, K.carbon, 1.06); if (mid && !kit.canards) for (const y of [0.33, 0.47]) B.grid(4, 1, (i, j) => { const z = aF + Ra + 0.34 - 0.24 * (i / 4), yy = y + 0.03 * (i / 4); return [f.xSide(z, yy) + (j ? 0.075 : -0.02), yy, z]; }, K.carbon, { mirror: true, ref: [0, 0, 0] }); }
  else if (fb === 3) { lip(0.075, yL - 0.03, 0.055, K.gloss, 1.03); if (mid) for (const s of [1, -1]) B.rbox(s * xL * 0.55, yL + 0.02, fz(xL * 0.55) + 0.03, 0.014, 0.1, 0.1, 0.004, K.gloss, { seg: 1 }); }
  else if (fb === 4) { const z = zF + 0.08, w = Math.min(0.8, spec.W * 0.43); B.tube([[-w, 0.36, z - 0.24], [-w + 0.3, 0.36, z], [w - 0.3, 0.36, z], [w, 0.36, z - 0.24]], 0.032, 8, K.trim); B.tube([[-0.4, 0.34, z], [-0.38, 0.8, z - 0.05], [0.38, 0.8, z - 0.05], [0.4, 0.34, z]], 0.028, 8, K.trim); B.tube([[-0.39, 0.58, z - 0.02], [0.39, 0.58, z - 0.02]], 0.022, 6, K.trim); if (mid) for (const x of [0.22, -0.22]) B.lathe(x, 0.86, z - 0.03, [[-0.06, 0.03], [-0.02, 0.066], [0.02, 0.066], [0.03, 0.055], [0.036, 0.002]], 16, K.gloss, { axis: 'z', kinds: [K.gloss, K.gloss, K.chrome, K.head] }); }
  // ---- saias
  const za = aR + (c.RaR ?? Ra) + 0.02, zb = aF - Ra - 0.02, sk = kit.skirts || 0, S = [D.sill, [0.02, 0.07, K.paint], [0.055, 0.1, K.gloss], [0.075, 0.09, K.carbon]][sk]; if (S) { const [out, hh, kd, mn = 0] = S, n = hi ? 12 : 6; B.grid(n, 4, (i, j) => { const t = i / n, z = lerp(za, zb, t), e = Math.max(mn, Math.min(1, Math.min(t, 1 - t) * 9)), y = D.sillY + [hh, hh * 0.62, 0.012, -0.004, -0.004][j]; return [f.xSide(z, Math.max(D.sillY + 0.02, y)) + [0.001, out * e, out * e, out * e - 0.012, -0.09][j], y, z]; }, kd, { mirror: true, ref: [0, 0.4, 0] }); if (sk === 3 && hi) for (const [z, s] of [[za + 0.05, 0.15], [zb - 0.12, 0.1]]) B.rbox(f.xSide(z, 0.2) + 0.055, D.sillY + s / 2, z, 0.01, s, 0.14, 0.004, K.carbon, { mirror: true, seg: 1 }); }
  // ---- para-lamas parafusados
  if (kit.fenders === 2 && mid) for (const [a0, Ra, yA] of [[aF, c.Ra, f.R], [aR, c.RaR ?? c.Ra, f.Rr ?? f.R]]) { const n = hi ? 22 : 10, w = D.flare ?? 0.1, at = (r, a) => { const z = a0 - r * Math.cos(a), y0 = Math.max(D.sillY, yA + r * Math.sin(a)), y = D.flareTop ? Math.min(y0, c.net.p(c.net.sz(z, c.net.T(D.flareTop)), c.net.T(D.flareTop))[1]) : y0 /* flareTop: para-lama baixo, o alargador para nesta linha do ombro */; return [f.xSide(z, y), y, z]; }; B.grid(n, 4, (i, j) => { const a = lerp(-0.08, PI + 0.08, i / n), p = at(Ra + [0, 0, 0.03, w * 0.75, w][j], a); return [p[0] + [-0.03, 0.026, 0.032, 0.022, 0.001][j], p[1], p[2]]; }, K.gloss, { mirror: true, ref: [0, yA, a0] }); if (hi) for (let k = 0; k < 8; k++) { const p = at(Ra + w * 0.62, PI * (0.08 + 0.12 * k)); B.lathe(p[0] + 0.026, p[1], p[2], [[0, 0.009], [0.008, 0.009], [0.012, 0.001]], 6, K.chrome, { mirror: true }); } }
  // ---- capô
  const HB = (!D.midEngine && c.G.hood) || B, hd = kit.hood || 0, H = (x, z) => { const z0 = c.hood(0, 0)[2], z1 = c.hood(0, 1)[2], v = clamp((z0 - z) / (z0 - z1), 0, 1), w = c.hood(1, v)[0]; return c.hood(clamp(Math.abs(x) / w, 0, 1), v)[1]; }, z1 = f.zWS + 0.24, sm = (t) => t * t * (3 - 2 * t);
  if (hd === 1 || hd === 4) { const w = hd === 4 ? 0.3 : 0.21, hh = hd === 4 ? 0.075 : 0.06, z2 = z1 + (hd === 4 ? 0.62 : 0.42), n = hi ? 10 : 6, e = (x) => Math.sqrt(Math.min(1, (1 - Math.abs(x) / w) * 5)); HB.grid(n, 6, (i, j) => { const x = lerp(-w, w, i / n), t = j / 6, z = lerp(z1, z2, t); return [x, H(x, z) + hh * sm(Math.min(1, t / 0.65)) * e(x) + 0.002, z]; }, D.topK ?? K.paint, { ref: [0, 0.4, z1] }); HB.grid(n, 1, (i, j) => { const x = lerp(-w * 0.93, w * 0.93, i / n); return [x, H(x, z2) + (j ? hh * e(x) : -0.01), z2 + 0.002]; }, K.trim, { ref: [0, 0.4, 0] }); }
  if (hd === 2 || hd === 3) for (const s of [1, -1]) for (let k = 0; k < 4; k++) { const z = aF - 0.12 + k * 0.07; HB.grid(3, 1, (i, j) => { const x = s * (0.17 + 0.2 * (i / 3)); return [x, H(x, z) + (j ? 0.004 : 0.02), z + j * 0.045]; }, K.gloss, { ref: [0, 0.3, z] }); }
  // ---- traseira
  if (rb && rb < 4) { const w = [0, 0.62, 0.7, 0.6][rb], y0 = D.lowR ?? 0.2, hh = [0, 0.14, 0.17, 0.1][rb], kd = rb === 2 ? K.carbon : K.gloss, n = hi ? 16 : 8, zz = (x) => f.rearZ(Math.min(Math.abs(x), D.xR), y0 + 0.16); B.grid(n, 3, (i, j) => { const x = lerp(-w, w, i / n); return [x, y0 - 0.05 + [0.05, 0, 0, 0.012][j], zz(x) + [0.03, -0.05, 0.4, 0.4][j]]; }, kd, { ref: [0, 0.4, zR + 0.5] }); if (mid) for (let k = 0; k < (rb === 2 ? 7 : 5); k++) { const x = lerp(-w * 0.86, w * 0.86, k / (rb === 2 ? 6 : 4)); if (D.exhaust[0] && Math.abs(Math.abs(x) - D.exhaust[0][0]) < 0.07) continue; B.rbox(x, y0 - 0.02 + hh * 0.3, zz(x) + 0.02, 0.01, hh, 0.22, 0.003, kd, { seg: 1 }); } if (rb === 3) B.tube([[-0.55, y0 + 0.12, zR - 0.04], [0.55, y0 + 0.12, zR - 0.04]], 0.028, 8, K.accent); }
  if (kit.canards && mid) canards(B, f, kit.canards, aF + Ra + 0.36, aF + Ra + 0.04, [0.36, 0.52]);
  // ---- escape
  const side = kit.exhaustTip === 4; if (mid && kit.exhaustTip > 7) drawTips(B, exhaustPoints(c), kit.exhaustTip, hi); else if (mid && kit.exhaustTip > 4) raceTips(B, exhaustPoints(c), kit.exhaustTip, hi); else if (mid && !(D.ownTips && !kit.exhaustTip)) for (const [x, y, z] of exhaustPoints(c)) tip(B, x, y, z, D.tipR * [1, 1.1, 0.95, 1, 0.85][kit.exhaustTip || 0], hi, side);
  // ---- aerofólio
  const sp = kit.spoiler || 0, dz = c.deck(0, 1), y0 = dz[1], w0 = D.deckW, zd = (x) => dz[2] + 0.1 * (x / w0) ** 2; if (sp === 0) D.wing?.(c); else if (sp >= 6 && sp <= 8) raceWing(B, sp, { w: w0 * 1.08, y0, z: dz[2], foot: (x, z) => c.deck(clamp(Math.abs(x) / w0, 0, 1), clamp((c.deck(0, 0)[2] - z) / (c.deck(0, 0)[2] - dz[2]), 0, 1))[1] - 0.012 }, kit, hi);
  else if (sp === 1 || sp === 2) { const h = sp === 1 ? 0.035 : 0.1, n = hi ? 18 : 8; B.grid(n, 4, (i, j) => { const x = lerp(-1, 1, i / n) * w0, e = 1 - Math.abs(x / w0) ** 6 * 0.7; return [x, y0 + [-0.006, 0.4 * h, h, h - 0.012, -0.03][j] * (j ? e : 1) - 0.01 * (x / w0) ** 2, zd(x) + [0.26, 0.12, -0.03, -0.045, -0.01][j]]; }, wingKind(kit, K.paint), { ref: [0, y0 - 0.08, dz[2] + 0.1] }); }
  else if (sp === 3 || sp === 4) { const w = w0 * 1.12, y = y0 + 0.28 + (kit.wingH || 0) * 0.02, z = dz[2] + 0.06, ch = 0.29, ang = 0.1 + (kit.wingA || 0) * 0.035; blade(B, w, ch, 0.024, ang, () => y, (x) => z - 0.03 * (x / w) ** 2, wingKind(kit, K.carbon), hi ? 18 : 8, hi ? 12 : 7); B.rbox(w, y - 0.03, z - 0.03, 0.01, 0.2, ch * 1.15, 0.004, wingKind(kit, K.carbon), { mirror: true, seg: 1 }); const x = 0.44; if (sp === 4) B.tube([[x, y0 - 0.02, z + 0.26], [x, y + 0.08, z + 0.2], [x, y + 0.11, z + 0.08], [x, y + 0.016, z + 0.01]], 0.013, 6, K.gloss, { mirror: true }); else B.rbox(x, (y0 + y) / 2 - 0.02, z + 0.04, 0.014, y - y0 + 0.03, 0.13, 0.004, K.gloss, { mirror: true, seg: 1 }); }
  // ---- segunda leva de peças (BodyKit)
  if (hasKit(kit)) { const foot = (x, z) => c.deck(clamp(Math.abs(x) / w0, 0, 1), clamp((c.deck(0, 0)[2] - z) / (c.deck(0, 0)[2] - dz[2]), 0, 1))[1] - 0.012, R = c.roofOf || heroRoof(c);
    bodyKit({ B, LB: B, f, kit, q, W: spec.W, xL, yL, xR: D.xR, yR: D.lowR ?? 0.2, sill: D.sillY, wing: { w: w0 * 1.04, y0, z: dz[2], foot }, roof: R, roofF: R && { w: R.wf, y: R.top(0, R.zf - 0.08), z: R.zf - 0.08 }, hoodY: H }); }
}
/** Teto das carrocerias de código realista: largura, bordas e altura em qualquer ponto. */
function heroRoof(c) {
  if (!c.roof) return null; const a = c.roof(0, 0), b = c.roof(0, 1), v = (z) => clamp((a[2] - z) / (a[2] - b[2]), 0, 1), top = (x, z) => c.roof(clamp(Math.abs(x) / c.roof(1, v(z))[0], 0, 1), v(z))[1], e = c.roof(1, 1);
  return { w: e[0], wf: c.roof(1, 0)[0], y: b[1], z: b[2], zf: a[2], at: (x) => top(x, b[2]), top };
}
