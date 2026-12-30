/**
 * BodyKit — segunda leva de peças da oficina: para-choques, saias, para-lamas, aerofólios, ponteiras e o que é de rali.
 * Um desenho só serve em todas as carrocerias (a de código, a realista e a que vem de arquivo): cada peça segue o
 * contorno que o carro informa. As peças antigas continuam onde estavam; aqui só entram os números novos.
 *
 * a: { B, LB, f, kit, q, W, xL, yL, xR, yR, sill, wing, roof }
 *   B: malha do carro · LB: malha que sobe com a tampa · f: contorno (frontZ, rearZ, xSide, aF, aR, Ra, R, zF, zR)
 *   xL, yL: meia largura e altura do lábio da frente · xR, yR: o mesmo atrás · sill: altura da soleira
 *   wing: { w, y0, z, foot(x, z) } apoio na tampa · roof: { w, y, z } borda de trás do teto, ou null
 */
import { K } from './CarGeo.js';
import { foil, wingKind } from './RaceParts.js';
const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Aerofólios desta leva: o número salta para não esbarrar nas asas de fábrica de cada carroceria. */
const WING = { pato: 30, arco: 31, prancha: 32, tripla: 33, teto: 34, chassi: 35 };

const ALU = [0.4, 0.41, 0.43, 0.42, 0.8], RUB = [0.022, 0.022, 0.024, 0.7, 0], RED = [0.5, 0.02, 0.02, 0.5, 0];
/** Lente dos faróis auxiliares: o vermelho cheio marca a peça, para o facho continuar saindo dos faróis do carro. */
export const AUX = [1, 0.95, 0.82, 0.08, 0];

// ------------------------------------------------------------------ dianteira
function front(a) {
  const { B, f, kit, q, xL, yL, W } = a, id = kit.frontBumper || 0, hi = q === 2, mid = q > 0; if (id < 5) return;
  const face = (x, y = yL + 0.05) => f.frontZ(Math.min(Math.abs(x), xL), y) - Math.max(0, Math.abs(x) - xL) * 2.2;
  const lip = (out, y, th, kd, w = 1, back = -0.12) => { const n = hi ? 24 : 10; B.grid(n, 4, (i, j) => { const u = lerp(-1, 1, i / n), x = u * xL * w, e = 1 - Math.abs(u) ** 6 * 0.4, o = [[-0.03, th], [out * e, th], [out * e + 0.006, th / 2], [out * e, 0], [back, 0]][j]; return [x, y + o[1], face(x) + o[0]]; }, kd, { ref: [0, y + th / 2, f.zF - 0.4] }); };
  if (id === 5) { // rua: dois lábios com um vão entre eles
    lip(0.035, yL - 0.008, 0.034, K.paint, 1.01); lip(0.075, yL - 0.05, 0.014, K.gloss, 1.04);
    if (mid) for (const x of [xL * 0.3, xL * 0.68]) B.rbox(x, yL - 0.022, face(x) + 0.03, 0.01, 0.036, 0.07, 0.003, K.gloss, { mirror: true, seg: 1 });
  } else if (id === 6) { // time attack: prancha larga com cercas, tirantes e uma aleta grande de cada lado
    lip(0.19, yL - 0.05, 0.014, K.carbon, 1.12, -0.3); const xe = xL * 1.12, ze = face(xe);
    B.rbox(xe, yL + 0.012, ze - 0.03, 0.01, 0.13, 0.4, 0.004, K.carbon, { mirror: true, seg: 1 });
    if (mid) { for (const x of [xL * 0.34, xL * 0.72]) B.tube([[x, yL - 0.036, face(x) + 0.13], [x, yL + 0.13, f.frontZ(x, yL + 0.13) - 0.01]], 0.008, 6, K.chrome, { mirror: true });
      const z0 = Math.min(f.aF + f.Ra + 0.34, f.zF - 0.3), z1 = f.aF + f.Ra + 0.03; if (!kit.canards && z0 - z1 > 0.1) for (const y of [yL + 0.2]) B.grid(6, 4, (i, j) => { const t = i / 6, z = lerp(z0, z1, t), yy = y + 0.1 * t, x = f.xSide(z, yy), w = 0.15 * Math.sin(PI * (0.2 + 0.66 * t)); return [x + [-0.012, w * 0.5, w, w + 0.006, w + 0.004][j], yy + [0, 0, 0.006, 0.07, 0.075][j], f.warp(x, yy, z)]; }, K.carbon, { mirror: true, ref: [0, -5, 0] }); }
  } else if (id === 7) { // dutos de freio redondos nos cantos
    lip(0.06, yL - 0.03, 0.018, K.carbon, 1.03); const x = xL * 0.76, y = yL + 0.115, z = f.frontZ(x, y), r = 0.062;
    if (mid) { B.lathe(x, y, z, [[-0.05, r * 1.06], [0.022, r], [0.026, r * 0.93], [0.012, r * 0.84], [-0.07, r * 0.72]], hi ? 24 : 10, K.gloss, { axis: 'z', mirror: true, kinds: [K.gloss, K.gloss, K.gloss, K.trim] }); B.lathe(x, y, z, [[-0.02, r * 0.8], [-0.02, 0.002]], hi ? 18 : 8, K.trim, { axis: 'z', mirror: true });
      if (hi) for (const k of [-0.024, 0, 0.024]) B.rbox(x, y + k, z - 0.012, r * 1.5, 0.004, 0.006, 0.002, K.chrome, { mirror: true, seg: 1 }); }
  } else if (id === 8) { // rali: chapa de alumínio que protege o cárter e ganchos de reboque
    const w = Math.min(0.52, xL * 0.72), y0 = Math.max(yL + 0.045, Math.min(yL + 0.13, (f.plateF ? f.plateF[1] : 9) - 0.105)), y1 = Math.max(0.06, yL - 0.035), n = hi ? 10 : 5;
    B.grid(n, 5, (i, j) => { const x = lerp(-w, w, i / n), t = j / 5; return [x * lerp(1, 0.9, t), lerp(y0, y1, Math.min(1, t * 1.35)), lerp(face(x, y0) + 0.05, f.aF + f.Ra * 0.55, t ** 1.4)]; }, K.trim, { ref: [0, yL + 0.4, f.aF], col: ALU });
    if (mid) { B.tube([[-w, y0 + 0.004, face(w, y0) + 0.05], [-w * 0.6, y0 + 0.012, face(w * 0.6, y0) + 0.056], [0, y0 + 0.014, face(0, y0) + 0.058], [w * 0.6, y0 + 0.012, face(w * 0.6, y0) + 0.056], [w, y0 + 0.004, face(w, y0) + 0.05]], 0.02, 8, K.trim);
      if (hi) { for (let k = -2; k <= 2; k++) B.rbox(k * w * 0.32, lerp(y0, y1, 0.42) + 0.012, face(0, y0) - 0.02, 0.03, 0.09, 0.03, 0.008, K.trim, { seg: 1, rot: [0.7, 0, 0] }); }
      const xg = xL * 0.66; B.tube([[xg, yL + 0.07, face(xg) - 0.03], [xg, yL + 0.07, face(xg) + 0.075], [xg, yL + 0.105, face(xg) + 0.095], [xg, yL + 0.13, face(xg) + 0.07], [xg, yL + 0.12, face(xg) + 0.03]], 0.011, 6, K.trim, { mirror: true, col: RED }); }
  } else if (id === 9) { // arrancada: saia lisa que desce quase até o chão e corta o ar por baixo
    const n = hi ? 28 : 12, yb = Math.max(0.055, yL - 0.115); B.grid(n, 5, (i, j) => { const u = lerp(-1, 1, i / n), k = 1 - 0.55 * Math.abs(u) ** 8, x = u * xL * 1.01, yy = lerp(yL + 0.02, yb, k); return [x, [yL + 0.075, yL + 0.045, lerp(yL, yy, 0.55), yy + 0.012, yy, yy][j], face(x) + [-0.016, 0.006, 0.004, -0.004, -0.018, -0.12][j]]; }, K.paint, { ref: [0, yL, f.zF - 0.5] });
    lip(0.012, yb - 0.008, 0.012, K.gloss, 0.9, -0.14);
  }
  void W;
}

// ------------------------------------------------------------------ traseira
function rear(a) {
  const { B, f, kit, q, xR, yR } = a, id = kit.rearBumper || 0, hi = q === 2, mid = q > 0; if (id < 4) return;
  const face = (x) => f.rearZ(Math.min(Math.abs(x), xR), yR + 0.14), ex = f.tips || [];
  const tray = (w, rise, out, kd) => { const n = hi ? 16 : 8; B.grid(n, 5, (i, j) => { const x = lerp(-w, w, i / n), t = j / 4; return [x, j === 5 ? yR + rise - 0.03 : yR - 0.06 + (rise + 0.016) * Math.min(1, t) ** 1.6, face(x) + (j === 5 ? -out + 0.01 : lerp(0.42, -out, Math.min(1, t)))]; }, kd, { ref: [0, yR + 0.5, f.zR + 0.6] }); };
  const fins = (n, w, h, out, kd) => { for (let k = 0; k < n; k++) { const x = lerp(-w, w, k / (n - 1)); if (ex.some((e) => Math.abs(e[0] - x) < 0.07 && e[1] < yR + 0.16)) continue; B.rbox(x, yR + h * 0.32 - 0.03, face(x) - out * 0.35, 0.01, h, 0.3 + out * 0.6, 0.003, kd, { seg: 1 }); } };
  if (id === 4) { const w = xR * 0.86; tray(w, 0.13, 0.17, K.carbon); if (mid) { fins(hi ? 9 : 5, w * 0.9, 0.15, 0.13, K.carbon); B.rbox(w, yR + 0.04, face(w) - 0.02, 0.012, 0.18, 0.4, 0.004, K.gloss, { mirror: true, seg: 1 }); } }
  else if (id === 5) { // luz central, como nos carros de pista: acende com o freio
    const w = xR * 0.7; tray(w, 0.1, 0.09, K.gloss); if (mid) { fins(6, w * 0.86, 0.12, 0.06, K.gloss); const z = face(0) - 0.075; B.rbox(0, yR + 0.085, z + 0.02, 0.13, 0.085, 0.09, 0.012, K.gloss, { seg: 1 }); B.rbox(0, yR + 0.085, z - 0.022, 0.1, 0.056, 0.02, 0.006, K.brake, { seg: 1 }); if (hi) for (const y of [-0.014, 0.014]) B.rbox(0, yR + 0.085 + y, z - 0.033, 0.1, 0.003, 0.004, 0.001, K.gloss, { seg: 1 }); }
  } else if (id === 6) { // três aletas por canto e respiro atrás da roda
    tray(xR * 0.62, 0.07, 0.04, K.gloss); if (mid) for (let k = 0; k < 3; k++) { const y = yR + 0.12 + k * 0.105, z0 = f.aR - (f.RaR ?? f.Ra) - 0.05, z1 = Math.max(f.zR + 0.12, f.rearZ(xR * 0.96, y) + 0.1); if (z0 - z1 < 0.1) break; B.grid(5, 3, (i, j) => { const t = i / 5, z = lerp(z0, z1, t), yy = y + 0.035 * t, x = f.xSide(z, yy), w = 0.06 * Math.sin(PI * (0.25 + 0.6 * t)); return [x + [-0.012, w * 0.6, w, w + 0.004][j], yy + [0, 0, 0.004, 0.024][j], f.warp(x, yy, z)]; }, K.carbon, { mirror: true, ref: [0, -5, 0] }); }
  } else if (id === 7) { // rali: chapa, barra e ganchos
    const w = Math.min(0.5, xR * 0.62), n = 8; B.grid(n, 4, (i, j) => { const x = lerp(-w, w, i / n), t = j / 4; return [x, lerp(yR - 0.04, yR + 0.12, t ** 1.5), lerp(face(x) + 0.34, face(x) - 0.045, t)]; }, K.trim, { ref: [0, yR + 0.6, f.zR + 0.6], col: ALU });
    if (mid) { const p = (u) => [u * xR, yR + 0.155, face(u * xR) - 0.05]; B.tube([p(-0.86), p(-0.5), p(0), p(0.5), p(0.86)], 0.024, 8, K.trim); const xg = xR * 0.55, z = face(xg); B.tube([[xg, yR + 0.03, z + 0.03], [xg, yR + 0.03, z - 0.08], [xg, yR + 0.065, z - 0.1], [xg, yR + 0.09, z - 0.075]], 0.011, 6, K.trim, { mirror: true, col: RED }); }
  }
}

// ------------------------------------------------------------------ saias
function skirts(a) {
  const { B, f, kit, q, sill } = a, id = kit.skirts || 0, hi = q === 2, mid = q > 0; if (id < 4) return;
  const za = f.aR + (f.RaR ?? f.Ra) + 0.03, zb = f.aF - f.Ra - 0.03, n = hi ? 14 : 6, X = (z, y) => f.xSide(z, Math.max(sill + 0.02, y));
  const run = (prof, kd, ends = 9) => B.grid(n, prof.length - 1, (i, j) => { const t = i / n, z = lerp(za, zb, t), e = Math.min(1, Math.min(t, 1 - t) * ends), y = sill + prof[j][1]; return [X(z, y) + (j === prof.length - 1 || j === 0 ? prof[j][0] : prof[j][0] * e), y, z]; }, kd, { mirror: true, ref: [0, 0.4, 0] });
  if (id === 4) { run([[-0.05, -0.022], [0.09, -0.022], [0.1, -0.012], [0.09, -0.008], [-0.05, -0.008]], K.carbon, 5); if (mid) { for (const t of [0.12, 0.5, 0.88]) { const z = lerp(za, zb, t); B.rbox(X(z, sill) + 0.035, sill + 0.01, z, 0.06, 0.05, 0.012, 0.004, K.gloss, { mirror: true, seg: 1 }); } const z = za + 0.05; B.rbox(X(z, sill) + 0.085, sill + 0.03, z, 0.008, 0.1, 0.17, 0.003, K.carbon, { mirror: true, seg: 1 }); } }
  else if (id === 5) { // boca de ar que alimenta o freio de trás
    run([[0.001, 0.11], [0.05, 0.075], [0.055, 0.01], [0.045, -0.006], [-0.08, -0.006]], K.paint); const z0 = za + 0.01, z1 = Math.min(zb - 0.2, za + 0.36), m = hi ? 8 : 4;
    B.grid(m, 5, (i, j) => { const t = i / m, z = lerp(z0, z1, t), o = 0.028 + 0.062 * t, y = sill + [0.09, 0.105, 0.2 + 0.05 * t, 0.265 + 0.05 * t, 0.28 + 0.05 * t, 0.285 + 0.05 * t][j]; return [f.xSide(z, y) + [0.0, o, o, o * 0.8, 0.004, -0.004][j], y, z]; }, K.gloss, { mirror: true, ref: [0, 0.4, 0] });
    B.grid(3, 3, (i, j) => { const y = sill + lerp(0.1, 0.32, i / 3); return [f.xSide(z1, y) + lerp(-0.002, 0.08, j / 3) * (i === 3 ? 0.4 : 1), y, z1 - 0.012]; }, K.trim, { mirror: true, ref: [0, 0.4, z1 - 0.5] });
  } else if (id === 6) { // prancha larga com cerca
    run([[-0.06, -0.03], [0.14, -0.03], [0.146, -0.02], [0.14, -0.016], [-0.06, -0.016]], K.carbon, 7); if (mid) { B.rbox(X(za + 0.12, sill) + 0.138, sill + 0.045, za + 0.13, 0.008, 0.15, 0.3, 0.003, K.carbon, { mirror: true, seg: 1 }); if (hi) for (const t of [0.32, 0.6, 0.88]) { const z = lerp(za, zb, t); B.tube([[X(z, sill) + 0.115, sill - 0.018, z], [f.xSide(z, sill + 0.1) - 0.005, sill + 0.1, z]], 0.006, 5, K.chrome, { mirror: true }); } }
  } else if (id === 7) { // rali: tubo que protege a soleira
    const y = sill + 0.005, o = 0.075, p = (t, k) => { const z = lerp(za + 0.03, zb - 0.03, t); return [X(z, y) + k, y, z]; }; B.tube([p(0, -0.02), p(0.03, o * 0.7), p(0.1, o), p(0.5, o), p(0.9, o), p(0.97, o * 0.7), p(1, -0.02)], 0.03, hi ? 10 : 6, K.trim, { mirror: true });
    if (mid) for (const t of [0.24, 0.5, 0.76]) { const A = p(t, -0.04), C = p(t, o); B.tube([A, C], 0.018, 6, K.trim, { mirror: true }); }
  } else if (id === 8) { run([[0.001, 0.13], [0.036, 0.1], [0.046, 0.05], [0.04, 0.034], [-0.05, 0.034]], K.paint); run([[-0.05, 0.026], [0.07, 0.022], [0.08, 0.004], [0.07, -0.01], [-0.05, -0.01]], K.gloss, 7); }
}

// ------------------------------------------------------------------ para-lamas
function fenders(a) {
  const { B, f, kit, q, sill } = a, id = kit.fenders || 0, hi = q === 2; if (id < 3 || !q) return;
  const box = id === 5, w = box ? 0.1 : 0.15, n = hi ? 26 : 12, low = f.low ? Math.min(f.low(f.aF), sill + 0.02) : sill;
  const yc = (c) => (c === f.aR ? f.Rr ?? f.R : f.R), ra = (c) => (c === f.aR ? f.RaR ?? f.Ra : f.Ra); // a caixa de trás pode ser maior
  const at = (r, an, c) => { const e = box ? 1 / Math.max(Math.abs(Math.cos(an)) ** 8 + Math.abs(Math.sin(an)) ** 8, 0.3) ** 0.125 : 1, z = c - r * Math.min(e, 1.16) * Math.cos(an), y = Math.max(low, yc(c) + r * Math.min(e, 1.16) * Math.sin(an)); return [f.xSide(z, y), y, z]; };
  for (const c of [f.aF, f.aR]) {
    const P = box ? [[0, -0.04], [0, 0.05], [0.012, 0.056], [w * 0.86, 0.05], [w, 0.036], [w * 1.08, -0.004]] : [[0, -0.04], [0, 0.034], [0.014, 0.042], [w * 0.42, 0.034], [w * 0.78, 0.014], [w, -0.003]];
    B.grid(n, P.length - 1, (i, j) => { const an = lerp(-0.1, PI + 0.1, i / n), p = at(ra(c) + P[j][0], an, c), k = Math.min(1, Math.min(i, n - i) / 3); return [p[0] + P[j][1] * (P[j][1] > 0 ? lerp(0.55, 1, k) : 1), p[1], p[2]]; }, K.paint, { mirror: true, ref: [0, yc(c), c] });
    if (box && hi) B.grid(n, 1, (i, j) => { const p = at(ra(c) + 0.004 + j * 0.02, lerp(-0.1, PI + 0.1, i / n), c); return [p[0] + 0.058, p[1], p[2]]; }, K.gloss, { mirror: true, ref: [0, yc(c), c] });
    if (id === 4) for (let k = 0; k < (hi ? 5 : 3); k++) { // respiros: soltam o ar preso na caixa de roda
      const an = PI * (0.36 + 0.075 * k), A = at(ra(c) + 0.035, an, c), C = at(ra(c) + w * 0.95, an, c), D = at(ra(c) + w * 0.95, an + 0.075, c), E = at(ra(c) + 0.035, an + 0.075, c);
      B.grid(1, 1, (i, j) => { const p = [[A, E], [C, D]][i][j]; return [p[0] + (i ? 0.012 : 0.044), p[1] + 0.004, p[2]]; }, K.trim, { mirror: true, ref: [0, yc(c), c] }); B.grid(1, 1, (i, j) => { const p = [A, C][i]; return [p[0] + (i ? 0.03 : 0.06) * (j ? 1 : 0.6), p[1] + 0.012 * (j ? 1 : 0), p[2]]; }, K.carbon, { mirror: true, ref: [0, yc(c), c] });
    }
  }
}

// ------------------------------------------------------------------ aerofólios
function wing(a) {
  const { LB: G, f, kit, q, wing: s, roof } = a, id = kit.spoiler || 0, hi = q === 2; if (id < 30) return;
  const n = hi ? 20 : 8, m = hi ? 12 : 7, up = (kit.wingH || 0) * 0.02 - (s.low || 0), ang = 0.1 + (kit.wingA || 0) * 0.035, { w, y0, z, foot } = s, plate = (x, y, zz, h, d, kd, t = 0.01) => G.rbox(x, y, zz, t, h, d, 0.004, kd, { mirror: true, seg: 1 });
  if (id === WING.pato) { const h = 0.17; G.grid(n, 5, (i, j) => { const u = lerp(-1, 1, i / n), e = 1 - Math.abs(u) ** 5 * 0.55, x = u * w * 0.98, c = 0.1 * u * u; return [x, (j === 0 ? foot(x, z + 0.42 + c) + 0.004 : j === 5 ? y0 - 0.04 : y0 + [0, 0.045, 0.12, h, h - 0.016][j] * e) - 0.012 * u * u, z + c + [0.42, 0.22, 0.05, -0.05, -0.07, -0.006][j]]; }, wingKind(kit, K.paint), { ref: [0, y0 - 0.1, z + 0.12] }); }
  else if (id === WING.arco) { // asa em arco: as pontas descem até os cantos da tampa
    const kd = wingKind(kit, K.paint), h = 0.24 + up, ch = 0.24; const W2 = w * 0.96; G.grid(hi ? 34 : 14, m, (i, j) => { const t = i / (hi ? 34 : 14), th = lerp(PI, 0, t), cs = Math.cos(th), sn = Math.sin(th), k = 0.34, x = Math.sign(cs) * Math.abs(cs) ** k * W2, y = y0 - 0.03 + (h + 0.03) * Math.abs(sn) ** k, aa = (j / m) * PI * 2, u = Math.cos(aa), flat = Math.min(1, Math.abs(sn) * 1.6), th2 = 0.017 * (0.62 + 0.38 * u) * Math.sin(aa); return [x + (1 - flat) * th2 * Math.sign(cs || 1) * 1.2, y + flat * th2 - (u * ch * 0.5) * ang * flat, z + 0.08 + u * ch * 0.5 + 0.04 * (1 - flat)]; }, kd, { ref: [0, y0 + h * 0.4, z + 0.08] });
  } else if (id === WING.prancha) { // arrancada: chapa longa que passa do fim do carro
    const kd = wingKind(kit, K.gloss), L = 0.46, z0 = z + 0.14; G.grid(n, 4, (i, j) => { const x = lerp(-w, w, i / n) * 0.97; return [x, [foot(x, z0) + 0.012, y0 + 0.075, y0 + 0.13, y0 + 0.118, y0 + 0.02][j], z0 - [0, L * 0.45, L, L, 0.1][j]]; }, kd, { ref: [0, y0 + 0.02, z - 0.1] });
    G.grid(1, 6, (i, j) => { const t = j / 6, zz = z0 - t * (L + 0.01); return [w * 0.975, (i ? 1 : 0) * lerp(0.05, 0.13, t) + lerp(foot(w * 0.9, Math.max(z, zz)) - 0.02, y0 + 0.07, t), zz]; }, K.carbon, { mirror: true, ref: [w * 0.9, y0, z] }); G.grid(1, 6, (i, j) => { const t = j / 6, zz = z0 - t * (L + 0.01); return [w * 0.975 - 0.008, (i ? 1 : 0) * lerp(0.05, 0.13, t) + lerp(foot(w * 0.9, Math.max(z, zz)) - 0.02, y0 + 0.07, t), zz]; }, K.carbon, { mirror: true, ref: [w * 1.1, y0, z] });
    if (hi) for (const x of [w * 0.3, w * 0.66]) G.tube([[x, y0 - 0.06, f.rearZ(x, y0 - 0.06)], [x, y0 + 0.095, z0 - L * 0.9]], 0.008, 6, K.chrome, { mirror: true });
  } else if (id === WING.tripla || id === WING.chassi) {
    const big = id === WING.chassi, kd = wingKind(kit, K.carbon), W2 = big ? Math.max(w * 1.24, f.W / 2 - 0.01) : w * 1.1, y = y0 + (big ? 0.46 : 0.36) + up, zz = z - (big ? 0.16 : 0.0), ch = big ? 0.36 : 0.3;
    foil(G, W2, y, zz, ch, 0.025, ang, kd, n, m, 0.03); foil(G, W2, y + 0.085, zz - ch * 0.6, ch * 0.45, 0.013, ang + 0.42, kd, n, m, 0.03); if (!big) foil(G, W2, y + 0.18, zz - ch * 0.88, ch * 0.34, 0.01, ang + 0.7, kd, n, m, 0.03);
    plate(W2, y + 0.03, zz - 0.08, big ? 0.36 : 0.34, 0.52, kd === K.carbon ? K.gloss : K.carbon);
    if (big) { // montantes presos na estrutura, por trás do para-choque
      const x = Math.min(0.5, w * 0.62), yl = Math.max(0.3, y0 - 0.42); for (const s1 of [0]) { void s1; G.grid(1, 5, (i, j) => { const t = j / 5; return [x + 0.006, lerp(yl, y - 0.01, t), (t < 0.5 ? lerp(f.rearZ(x, yl) - 0.03, z - 0.13, t * 2) : lerp(z - 0.13, zz, t * 2 - 1)) + (i ? 0.06 : -0.06)]; }, K.gloss, { mirror: true, ref: [x - 1, y0, z] }); G.grid(1, 5, (i, j) => { const t = j / 5; return [x - 0.006, lerp(yl, y - 0.01, t), (t < 0.5 ? lerp(f.rearZ(x, yl) - 0.03, z - 0.13, t * 2) : lerp(z - 0.13, zz, t * 2 - 1)) + (i ? 0.06 : -0.06)]; }, K.gloss, { mirror: true, ref: [x + 1, y0, z] }); }
      if (hi) G.tube([[x, yl + 0.03, f.rearZ(x, yl + 0.03) + 0.04], [x, yl + 0.03, f.rearZ(x, yl) - 0.05]], 0.022, 8, K.trim, { mirror: true });
    } else { const x = w * 0.46, b = foot(x, zz + 0.4); G.tube([[x, b - 0.01, zz + 0.44], [x, y + 0.02, zz + 0.3], [x, y + 0.115, zz + 0.18], [x, y + 0.12, zz + 0.07], [x, y + 0.02, zz + 0.01]], 0.016, hi ? 8 : 5, K.gloss, { mirror: true }); }
  } else if (id === WING.teto && roof) { const { w: rw, y, z: rz } = roof; G.grid(n, 4, (i, j) => { const u = lerp(-1, 1, i / n), x = u * rw * 0.97, c = 0.03 * u * u; return [x, (roof.at ? roof.at(x) : y) + [0.004, 0.024, 0.03, 0.014, -0.014][j], rz + c + [0.12, -0.02, -0.17, -0.18, 0.0][j]]; }, wingKind(kit, K.paint), { ref: [0, y - 0.05, rz - 0.04] }); if (hi) for (const x of [0, rw * 0.5]) G.rbox(x, y + 0.03, rz - 0.06, 0.006, 0.036, 0.16, 0.002, K.gloss, { mirror: x > 0, seg: 1 }); }
}

// ------------------------------------------------------------------ rali: faróis, para-barros, tomada de ar e chapa do cárter
function rally(a) {
  const { B, f, kit, q, xL, yL, sill, roof, roofF } = a, hi = q === 2;
  const pod = (x, y, z, r) => { B.lathe(x, y, z, [[-0.075, 0.012], [-0.06, r * 0.72], [0.0, r], [0.012, r], [0.016, r * 0.92]], hi ? 20 : 8, K.gloss, { axis: 'z', mirror: true }); B.lathe(x, y, z, [[0.012, r * 0.93], [0.022, r * 0.5], [0.024, 0.002]], hi ? 18 : 8, K.head, { axis: 'z', mirror: true, col: AUX }); };
  const L = kit.lampPod || 0; if (L && q > 0) {
    if (L === 1) { const x = xL * 0.42, y = yL + 0.17, z = f.frontZ(x, y) + 0.07; pod(x, y, z, 0.07); B.tube([[x, y - 0.075, z - 0.12], [x, y - 0.075, z - 0.03], [x, y - 0.05, z - 0.02]], 0.01, 6, K.trim, { mirror: true }); }
    else if (L === 2) { const zl = f.zF - 0.2, yt = (x) => (a.hoodY ? a.hoodY(x, f.frontZ(x, yL + 0.3) - 0.14) : f.top(zl)); for (const x of [xL * 0.17, xL * 0.5]) { const z = f.frontZ(x, yL + 0.3) - 0.12; pod(x, yt(x) + 0.075, z, 0.078); if (hi) B.rbox(x, yt(x) + 0.004, z - 0.03, 0.03, 0.03, 0.05, 0.006, K.trim, { mirror: true, seg: 1 }); } }
    else if (L === 3 && roofF) { const { w, y, z } = roofF, n = hi ? 10 : 5; B.rbox(0, y + 0.045, z, w * 1.5, 0.055, 0.06, 0.016, K.gloss, { seg: 1 }); for (let k = 0; k < n; k++) { const x = ((k + 0.5) / n) * w * 0.73; B.rbox(x, y + 0.045, z + 0.031, (w * 0.73) / n - 0.008, 0.038, 0.008, 0.003, K.head, { mirror: true, seg: 1, col: AUX }); } B.rbox(w * 0.62, y + 0.012, z, 0.03, 0.04, 0.04, 0.006, K.trim, { mirror: true, seg: 1 }); }
  }
  const F = kit.flaps || 0; if (F && q > 0) for (const c of [f.aF, f.aR]) { // atrás de cada roda
    const z = c - f.Ra - 0.035, x1 = f.xSide(z, Math.max(sill + 0.03, 0.2)) + 0.012, x0 = x1 - 0.27, yb = 0.07, yt = sill + 0.08; B.grid(1, 3, (i, j) => [i ? x1 : x0, lerp(yt, yb, j / 3), z - 0.02 * (j / 3)], K.trim, { mirror: true, ref: [0.6, 0.2, z - 1], col: [RUB, RUB, RED, [0.72, 0.5, 0.02, 0.5, 0]][F] }); B.grid(1, 3, (i, j) => [i ? x1 : x0, lerp(yt, yb, j / 3), z - 0.008 - 0.02 * (j / 3)], K.trim, { mirror: true, ref: [0.6, 0.2, z + 1], col: [RUB, RUB, RED, [0.72, 0.5, 0.02, 0.5, 0]][F] });
  }
  const T = kit.roofScoop || 0; if (T && q > 0 && roof) { const w = T === 2 ? 0.19 : 0.23, h = T === 2 ? 0.115 : 0.06, z1 = roof.zf - 0.16, z0 = z1 - (T === 2 ? 0.44 : 0.52), Y = (x, z) => roof.top(x, z), n = hi ? 12 : 6, e = (u) => (1 - Math.abs(u) ** 3) ** 0.5, sm = (t) => t * t * (3 - 2 * t);
    B.grid(n, 6, (i, j) => { const u = lerp(-1, 1, i / n), t = j / 6, z = lerp(z0, z1, t), x = u * w * lerp(0.8, 1, t); return [x, Y(x, z) + 0.002 + h * sm(Math.min(1, t / 0.8)) * e(u), z]; }, K.paint, { ref: [0, Y(0, z0) - 0.2, (z0 + z1) / 2] });
    B.grid(n, 1, (i, j) => { const u = lerp(-0.95, 0.95, i / n), x = u * w; return [x, Y(x, z1) + (j ? h * 0.94 * e(u) : -0.004), z1 - 0.012]; }, K.trim, { ref: [0, Y(0, z1), z0] }); }
  if (kit.skid && hi) { const y = f.yb - 0.03, z1 = Math.min(f.zF - 0.16, f.aF + f.Ra + 0.24), z0 = f.aF - f.Ra - 0.1, w = 0.4, steel = kit.skid === 2; B.grid(4, 5, (i, j) => { const t = j / 5, k = Math.max(0, t - 0.7) / 0.3; return [lerp(-w, w, i / 4), y + 0.07 * k * k, lerp(z0, z1, t)]; }, K.trim, { ref: [0, 5, f.aF], col: steel ? [0.2, 0.2, 0.21, 0.5, 0.8] : ALU }); for (let k = -1; k <= 1; k++) B.rbox(k * 0.2, y - 0.006, lerp(z0, z1, 0.38), 0.03, 0.01, (z1 - z0) * 0.62, 0.003, K.trim, { seg: 1, col: steel ? [0.14, 0.14, 0.15, 0.5, 0.8] : ALU }); }
}

/** O carro usa alguma peça desta leva? */
export const hasKit = (k) => k.frontBumper > 4 || k.rearBumper > 3 || k.skirts > 3 || k.fenders > 2 || k.spoiler >= 30 || !!(k.lampPod || k.flaps || k.roofScoop || k.skid);
/** Todas as peças novas escolhidas para este carro. */
export function bodyKit(a) { front(a); rear(a); skirts(a); fenders(a); wing(a); rally(a); }

// ------------------------------------------------------------------ escapamento
/** Saídas das ponteiras novas (8 a 12). x: meia distância das saídas de fábrica; y, z(x): altura e fundo do para-choque. */
export function newTips(id, { x, y, z, f, sill }) {
  if (id === 8) return [[-x + 0.055, y, z(x)], [-x - 0.055, y, z(x)]];
  if (id === 9 || id === 10) return [[x, y, z(x)], [-x, y, z(x)]];
  if (id === 11) { const zz = f.aR + (f.RaR ?? f.Ra); return [0.12, 0.25].flatMap((d) => [1, -1].map((s) => [s * Math.max(f.xSide(zz + d, sill + 0.05) + 0.02, f.xSide(zz + d, sill + 0.24) - 0.015), sill + 0.01, zz + d])); }
  const zz = f.aF - f.Ra; return [0.08, 0.17, 0.26, 0.35].flatMap((d) => [1, -1].map((s) => [s * (f.xSide(zz - d, 0.36) + 0.05), 0.36, zz - d - 0.05]));
}
/** Desenha as ponteiras novas: dupla de um lado, ovais, retangulares, laterais e diretas no para-lama. */
export function drawTips(G, pts, id, hi) {
  const sg = hi ? 24 : 10;
  for (const [x, y, z] of pts) {
    const s = Math.sign(x) || 1;
    if (id === 8) { const r = 0.046; G.lathe(x, y, z, [[0.12, r * 0.8], [-0.05, r * 0.84], [-0.062, r * 0.92], [-0.056, r], [0.18, r * 0.96]], sg, K.chrome, { axis: 'z', kinds: [K.trim, K.chrome, K.chrome, K.chrome] }); G.lathe(x, y, z, [[0.03, 0.002], [0.03, r * 0.8]], sg, K.trim, { axis: 'z' }); }
    else if (id === 9 || id === 10) { // seção oval ou retangular de cantos redondos
      const sup = id === 9 ? 1 : 0.42, W = id === 9 ? 0.085 : 0.095, H = id === 9 ? 0.048 : 0.042, ring = (k, dz) => (j) => { const t = (j / sg) * PI * 2, c = Math.cos(t), n = Math.sin(t); return [x + Math.sign(c) * Math.abs(c) ** sup * W * k, y + Math.sign(n) * Math.abs(n) ** sup * H * k + (id === 10 ? 0.1 * (x + Math.sign(c) * Math.abs(c) ** sup * W - x) * s * 0.4 : 0), z + dz]; };
      const R = [ring(0.82, 0.12), ring(0.84, -0.04), ring(0.94, -0.052), ring(1, -0.044), ring(0.98, 0.16)], kd = [K.trim, K.chrome, K.chrome, K.chrome]; for (let i = 0; i < 4; i++) G.grid(1, sg, (u, j) => R[i + u](j), kd[i], { ref: i ? [x, y, z + 0.06] : [x, y, z], inward: i === 0 }); G.grid(1, sg, (u, j) => (u ? [x, y, z + 0.03] : ring(0.82, 0.03)(j)), K.trim, { ref: [x, y, z + 1] });
    } else if (id === 11) { const r = 0.036, dir = (P) => (s > 0 ? P : P.reverse()); G.lathe(x, y, z, dir([[-0.12 * s, r], [0.03 * s, r], [0.036 * s, r * 0.95], [0.03 * s, r * 0.86], [-0.12 * s, r * 0.86]]), hi ? 18 : 8, K.chrome, { axis: 'x', kinds: dir([K.chrome, K.chrome, K.chrome, K.trim]) }); G.lathe(x, y, z, dir([[-0.01 * s, r * 0.86], [-0.01 * s, 0.002]]), hi ? 14 : 6, K.trim, { axis: 'x' }); }
    else { const r = 0.026; G.tube([[x - 0.11 * s, y - 0.03, z + 0.07], [x - 0.05 * s, y, z + 0.055], [x - 0.012 * s, y + 0.045, z + 0.02], [x, y + 0.075, z - 0.015]], r, hi ? 12 : 6, K.trim, { col: [0.32, 0.26, 0.22, 0.32, 1] }); G.lathe(x, y + 0.075, z - 0.015, [[0, r * 0.94], [0, 0.002]], hi ? 12 : 6, K.trim, { axis: 'x' }); }
  }
}
