/**
 * CarBody — gera carrocerias por seções transversais (loft) a partir de um desenho (SHAPES):
 * laterais com arcos de roda recortados, capô e tampa contínuos, frente e traseira curvas,
 * cabine com vidros, colunas, faróis, lanternas, grades, interior completo e as peças da
 * oficina (para-choques, capôs, saias, para-lamas alargados, aerofólios, ponteiras).
 * Eixos: +Z frente, +X esquerda (motorista), Y para cima; origem no chão, entre os eixos.
 */
import { CarGeo, K } from './CarGeo.js';
import { raceWing, wingKind, canards, raceTips, rollCage, underbody } from './RaceParts.js';
import { buildBay } from './EngineBay.js';
import { bodyKit, drawTips, hasKit, newTips } from './BodyKit.js';
import { FENDER_NET } from './KitData.js';
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
const PI = Math.PI;

/**
 * Desenhos. of: parte do balanço na frente; nose/cowl/deck/tail: alturas; drop: ombro abaixo do topo;
 * ws/rf/rr/rg: base do para-brisa, frente do teto, fim do teto e base do vidro traseiro (medidos a partir
 * do eixo dianteiro, para trás); tf/tr: afinamento em planta; rk: inclinação da frente; hf/hr: ressalto dos para-lamas.
 */
const base = { of: 0.46, nose: 0.68, cowl: 0.93, deck: 0.98, tail: 0.94, drop: 0.075, tf: 0.2, tr: 0.13, swF: 0.2, swR: 0.12, rkF: 0.13, rkR: 0.08, ws: 0.32, rf: 1.05, rr: 2.2, rg: 2.85, roofW: 0.74, beltW: 0.88, crown: 0.045, hf: 0.012, hr: 0.016, doors: 4, head: 'led', tail2: 'wide', grille: 'wide', bulge: 0.03, crease: 0.012, wing: 0, black: false, dual: 1, seats: 4 };
export const SHAPES = {
  hatch: { ...base, nose: 0.78, cowl: 0.98, deck: 1.0, tail: 0.98, of: 0.5, tf: 0.17, tr: 0.09, swF: 0.15, swR: 0.07, ws: 0.18, rf: 0.92, rr: 2.62, rg: 2.86, roofW: 0.78, head: 'angled', tail2: 'tall', grille: 'mouth', rkR: 0.03, crown: 0.035 },
  hothatch: { ...base, nose: 0.75, cowl: 0.95, deck: 0.98, tail: 0.96, of: 0.5, tf: 0.18, tr: 0.09, swF: 0.16, swR: 0.07, ws: 0.18, rf: 0.95, rr: 2.66, rg: 2.92, roofW: 0.77, head: 'angled', tail2: 'tall', grille: 'honey', rkR: 0.03, hf: 0.03, hr: 0.035, doors: 2, roofSpoiler: 1, stripe: 1 },
  van: { ...base, nose: 1.0, cowl: 1.1, deck: 1.1, tail: 1.1, of: 0.5, tf: 0.1, tr: 0.06, swF: 0.16, swR: 0.08, rkF: 0.05, rkR: 0.02, ws: -0.5, rf: -0.2, rr: 3.05, rg: 3.2, roofW: 0.84, beltW: 0.95, head: 'round1', tail2: 'smallround', grille: 'none', drop: 0.03, crown: 0.09, two: 1, wins: 3, crease: 0.0 },
  sedan: { ...base, tail2: 'wide', head: 'led', doors: 4 },
  limo: { ...base, nose: 0.7, cowl: 0.93, deck: 0.99, tail: 0.96, ws: 0.42, rf: 1.18, rr: 2.45, rg: 3.2, head: 'led', tail2: 'bar', grille: 'bars', crown: 0.05, chrome: 1, tf: 0.18 },
  suv: { ...base, nose: 0.98, cowl: 1.16, deck: 1.18, tail: 1.14, tf: 0.14, tr: 0.08, swF: 0.14, swR: 0.07, rkF: 0.06, rkR: 0.03, ws: 0.3, rf: 0.98, rr: 2.95, rg: 3.2, roofW: 0.79, head: 'angled', tail2: 'tall', grille: 'split', wins: 3, clad: 1, rack: 1, hf: 0.02, hr: 0.02 },
  jeep: { ...base, nose: 1.12, cowl: 1.2, deck: 1.22, tail: 1.2, tf: 0.03, tr: 0.02, swF: 0.03, swR: 0.02, rkF: 0.01, rkR: 0.0, ws: 0.55, rf: 0.78, rr: 3.02, rg: 3.08, roofW: 0.87, beltW: 0.93, head: 'round1', tail2: 'smallround', grille: 'slots', drop: 0.03, clad: 1, crease: 0, bulge: 0.008, spare: 1, wins: 3, doors: 2, boxy: 1, crown: 0.02 },
  pickup: { ...base, nose: 1.02, cowl: 1.18, deck: 1.16, tail: 1.16, of: 0.42, tf: 0.12, tr: 0.02, swF: 0.12, swR: 0.02, rkF: 0.05, rkR: 0, ws: 0.36, rf: 1.0, rr: 2.15, rg: 2.38, roofW: 0.79, head: 'rect', tail2: 'tall', grille: 'split', bed: 1, clad: 1, hf: 0.02, hr: 0.02 },
  sport: { ...base, nose: 0.63, cowl: 0.8, deck: 0.86, tail: 0.84, ws: 0.62, rf: 1.42, rr: 2.0, rg: 2.95, drop: 0.05, tf: 0.24, tr: 0.16, swF: 0.28, swR: 0.16, rkF: 0.2, hf: 0.045, hr: 0.055, head: 'slim', tail2: 'round2', grille: 'mouth', doors: 2, seats: 2, roofW: 0.7, vents: 1, crown: 0.05 },
  muscle: { ...base, nose: 0.74, cowl: 0.9, deck: 0.95, tail: 0.93, of: 0.42, ws: 0.82, rf: 1.55, rr: 2.25, rg: 3.12, drop: 0.06, tf: 0.14, tr: 0.1, swF: 0.12, swR: 0.07, rkF: 0.04, rkR: 0.08, hf: 0.03, hr: 0.055, head: 'dualround', tail2: 'tri', grille: 'full', doors: 2, roofW: 0.72, scoop: 1, crease: 0.02 },
  classic: { ...base, nose: 0.74, cowl: 0.88, deck: 0.93, tail: 0.9, of: 0.42, ws: 0.86, rf: 1.42, rr: 2.15, rg: 3.25, drop: 0.05, tf: 0.08, tr: 0.08, swF: 0.06, swR: 0.05, rkF: -0.05, rkR: 0.05, hf: 0.01, hr: 0.05, head: 'dualround', tail2: 'classic', grille: 'full', doors: 2, roofW: 0.7, chrome: 1, crease: 0.015, stripe2: 1, crown: 0.06 },
  midus: { ...base, nose: 0.61, cowl: 0.76, deck: 0.93, tail: 0.9, of: 0.52, ws: 0.28, rf: 1.15, rr: 1.6, rg: 2.55, drop: 0.045, tf: 0.26, tr: 0.12, swF: 0.32, swR: 0.14, rkF: 0.22, rkR: 0.1, hf: 0.05, hr: 0.06, head: 'slim', tail2: 'angle', grille: 'intakes', doors: 2, seats: 2, roofW: 0.68, side: 1, deckGlass: 1 },
  driftcoupe: { ...base, nose: 0.64, cowl: 0.84, deck: 0.92, tail: 0.92, ws: 0.52, rf: 1.25, rr: 1.95, rg: 2.75, drop: 0.055, tf: 0.17, tr: 0.11, swF: 0.17, swR: 0.09, rkF: 0.12, hf: 0.02, hr: 0.028, head: 'rect', tail2: 'round2', grille: 'mouth', doors: 2, roofW: 0.72, wing: 2, crown: 0.045 },
  rotor: { ...base, nose: 0.6, cowl: 0.8, deck: 0.9, tail: 0.88, ws: 0.55, rf: 1.3, rr: 1.75, rg: 2.75, drop: 0.05, tf: 0.27, tr: 0.2, swF: 0.32, swR: 0.24, rkF: 0.18, rkR: 0.12, hf: 0.04, hr: 0.045, head: 'popup', tail2: 'round3', grille: 'mouth', doors: 2, seats: 2, roofW: 0.68, crown: 0.07, crease: 0, wing: 2, bulge: 0.05 },
  rally: { ...base, nose: 0.74, cowl: 0.94, deck: 1.02, tail: 1.0, of: 0.5, ws: 0.24, rf: 0.98, rr: 2.12, rg: 2.72, tf: 0.16, tr: 0.1, swF: 0.15, swR: 0.08, hf: 0.03, hr: 0.035, head: 'angled', tail2: 'wide', grille: 'honey', scoop: 1, wing: 3, stripe: 1 },
  gt: { ...base, nose: 0.68, cowl: 0.86, deck: 0.97, tail: 0.96, of: 0.5, ws: 0.52, rf: 1.3, rr: 2.0, rg: 2.98, drop: 0.055, tf: 0.16, tr: 0.09, swF: 0.17, swR: 0.09, rkF: 0.11, hf: 0.03, hr: 0.04, head: 'angled', tail2: 'round4', grille: 'mouth', doors: 2, roofW: 0.7, wing: 3, vents: 1, crease: 0.018 },
  rearcoupe: { ...base, nose: 0.67, cowl: 0.84, deck: 0.86, tail: 0.78, of: 0.44, ws: 0.36, rf: 1.12, rr: 1.55, rg: 2.95, drop: 0.09, tf: 0.2, tr: 0.2, swF: 0.26, swR: 0.24, rkF: 0.12, rkR: 0.14, hf: 0.055, hr: 0.06, head: 'round1', tail2: 'bar', grille: 'intakes', doors: 2, roofW: 0.68, crown: 0.055, crease: 0, bulge: 0.045, wing: 1 },
  fastback: { ...base, nose: 0.68, cowl: 0.88, deck: 0.96, tail: 0.92, ws: 0.5, rf: 1.3, rr: 2.2, rg: 3.5, drop: 0.07, tf: 0.2, tr: 0.16, swF: 0.22, swR: 0.16, rkF: 0.14, rkR: 0.1, hf: 0.035, hr: 0.045, head: 'led', tail2: 'bar', grille: 'intakes', doors: 4, roofW: 0.7, crown: 0.05, crease: 0.01 },
};

/** Seções e funções de superfície de um desenho aplicado às medidas do carro. */
function frame(spec, sh, kit) {
  const L = spec.L, W = spec.W, H = spec.H, wb = spec.wheelBase, R = spec.wheelR, yb = Math.max(0.1, spec.clearance + 0.02);
  const over = L - wb, zF = wb / 2 + over * sh.of, zR = -(wb / 2 + over * (1 - sh.of)), aF = wb / 2, aR = -wb / 2, Ra = R + (sh.clad ? 0.085 : 0.05), yc = R;
  const zWS = aF - sh.ws, zRF = aF - sh.rf, zRR = Math.max(aF - sh.rr, zR + 0.12), zRG = Math.max(aF - sh.rg, zR + 0.05);
  const wide = [0, 0.045, 0.085][FENDER_NET[kit.fenders] || 0];
  const flare = (z) => sh.hf * Math.exp(-(((z - aF) / 0.44) ** 4)) + sh.hr * Math.exp(-(((z - aR) / 0.48) ** 4));
  const halfW = (z) => {
    const f = clamp((z - (aF - 0.1)) / (zF - aF + 0.1), 0, 1), r = clamp((aR + 0.1 - z) / (aR + 0.1 - zR), 0, 1);
    return (W / 2 - 0.02) * (1 - sh.tf * f ** 2.3) * (1 - sh.tr * r ** 2.3) * (1 - 0.012 * Math.exp(-((z / 0.8) ** 2))) + flare(z) * 0.75 + wide * (Math.exp(-(((z - aF) / 0.42) ** 6)) + Math.exp(-(((z - aR) / 0.44) ** 6)));
  };
  const minT = Ra + yc + 0.05, archK = (z) => Math.max(Math.exp(-(Math.abs((z - aF) / (z > aF ? 0.62 : 0.8)) ** 2.4)), Math.exp(-(Math.abs((z - aR) / 0.8) ** 2.4)));
  const top = (z) => { const t = top0(z), m = minT * archK(z), d = t - m; return d > 0.12 ? t : d < -0.12 ? m : (t + m) / 2 + d * d / 0.48 + 0.03; }; // o capô acompanha a altura da caixa de roda
  const top0 = (z) => { // altura no centro
    if (z >= zWS) { const t = clamp((z - zWS) / (zF - zWS), 0, 1); return lerp(sh.cowl, sh.nose, sh.boxy ? t * t * 0.7 + t * 0.3 : t ** 1.45) * 1; }
    if (z <= zRG) { const t = clamp((zRG - z) / Math.max(0.05, zRG - zR), 0, 1); return lerp(sh.deck, sh.tail, t ** 1.6); }
    return lerp(sh.deck, sh.cowl, (z - zRG) / (zWS - zRG));
  };
  const minS = Ra + yc + 0.035;
  const shoulder = (z) => { let s = top(z) - sh.drop + flare(z) * 0.9; const k = Math.max(Math.exp(-(Math.abs((z - aF) / 0.5) ** 2.6)), Math.exp(-(Math.abs((z - aR) / 0.5) ** 2.6))); return Math.max(s, lerp(s, minS, k)); };
  const low = (z) => yb + 0.1 * sm(aF + Ra, zF, z) * (sh.boxy ? 2.2 : 0.6) + 0.13 * sm(-(aR - Ra), -zR, -z);
  const prof = (q, z) => { q = clamp(q, 0, 1.05); const tuck = Math.max(0, 1 - q) ** 2.6 * (sh.boxy ? 0.03 : 0.085), cr = sh.crease * Math.exp(-(((q - 0.72) / 0.09) ** 2)); return 1 - tuck - sh.bulge * (q - 0.55) ** 2 * 2.2 + cr * (1 - Math.abs(z) / L); };
  const xSide = (z, y) => halfW(z) * prof((y - low(z)) / (shoulder(z) - low(z)), z);
  const f = { L, W, H, wb, R, yb, zF, zR, aF, aR, Ra, yc, zWS, zRF, zRR, zRG, halfW, top, shoulder, low, xSide, flare, wide };
  // curvatura da frente e da traseira (varredura em planta + inclinação em perfil)
  const Wf = xSide(zF, shoulder(zF)), Wr = xSide(zR, shoulder(zR));
  const rake = (y, a, bot, up, k) => { const m = lerp(bot, up, 0.42); y = Math.max(y, bot); return y > m ? k * Math.min(1.08, (y - m) / (up - m)) ** 1.7 : Math.abs(k) * 0.55 * ((m - y) / (m - bot)) ** 2; };
  // a curva em planta + inclinação cabe no balanço (entre a caixa de roda e a ponta), sem dobrar a malha
  const rF = zF - aF - Ra * 0.96, rR = -(zR - aR) - Ra * 0.96, kF = Math.min(1, (0.74 * rF) / (1.26 * sh.swF + 1.14 * Math.abs(sh.rkF))), kR = Math.min(1, (0.74 * rR) / (1.26 * sh.swR + 1.14 * Math.abs(sh.rkR)));
  f.frontZ = (x, y) => zF - kF * (sh.swF * Math.min(1.1, Math.abs(x) / Wf) ** 2.4 + rake(y, 0, low(zF), top(zF), sh.rkF));
  f.rearZ = (x, y) => zR + kR * (sh.swR * Math.min(1.1, Math.abs(x) / Wr) ** 2.6 + rake(y, 0, low(zR), top(zR), sh.rkR));
  f.warp = (x, y, z) => { const bF = clamp((z - zF + rF) / rF, 0, 1) ** 1.25, bR = clamp((zR + rR - z) / rR, 0, 1) ** 1.25; if (bF > 0) return z - bF * (zF - f.frontZ(x, y)); if (bR > 0) return z + bR * (f.rearZ(x, y) - zR); return z; };
  f.Wf = Wf; f.Wr = Wr;
  // cabine: ponto da lateral (s: 0 frente..1 trás; t: 0 cintura..1 teto)
  const roofY = H - 0.012, sag = sh.boxy ? 0.012 : 0.035;
  f.wbelt = (z) => halfW(z) * sh.beltW - 0.01;
  f.cab = (s, t) => {
    const zb = lerp(zWS, zRG, s), zt = lerp(zRF, zRR, s), xb = Math.min(f.wbelt(zb), halfW(zb) - 0.03), xt = (W / 2) * sh.roofW * (1 - 0.05 * s - 0.03 * (1 - s)), yb2 = top(zb) - 0.004, yt = roofY - sag * (2 * s - 0.85) ** 2 - 0.035;
    const b = Math.sin(PI * t) * 0.022; return [lerp(xb, xt, t ** 1.08) + b, lerp(yb2, yt, t), lerp(zb, zt, t)];
  };
  f.roofY = roofY; f.zDF = zWS - 0.02; f.zDR = Math.max(sh.doors === 2 ? lerp(zWS, zRG, 0.58) : lerp(zWS, zRG, 0.44), aR + Ra + 0.06); f.driverX = W * (spec.W > 1.7 ? 0.205 : 0.2);
  return f;
}

/** Lista de seções ao longo do comprimento, concentradas nos arcos de roda. */
function stations(f, q) {
  const S = [], step = [0.42, 0.24, 0.13][q], arc = [4, 7, 12][q];
  for (let z = f.zR; z < f.zF - 0.02; z += step) S.push(z); S.push(f.zF);
  for (let k = 1; k <= 3; k++) { S.push(f.zF - 0.045 * k * k); S.push(f.zR + 0.045 * k * k); }
  for (const c of [f.aF, f.aR]) { for (let k = S.length - 1; k >= 0; k--) if (Math.abs(S[k] - c) < f.Ra + 0.02) S.splice(k, 1); for (let k = 0; k <= arc; k++) S.push(c - f.Ra * Math.cos((k / arc) * PI)); }
  S.push(f.zWS, f.zRG, f.zDF, f.zDR);
  S.sort((a, b) => a - b); const out = []; for (const z of S) if (!out.length || z - out[out.length - 1] > 0.012) out.push(z); else if ([f.zWS, f.zRG, f.zDR, f.zF, f.aF - f.Ra, f.aF + f.Ra, f.aR - f.Ra, f.aR + f.Ra].some((v) => Math.abs(v - z) < 1e-9)) out[out.length - 1] = z;
  const st = []; for (const z of out) { const e = [f.aF, f.aR].map((c) => (Math.abs(z - (c - f.Ra)) < 1e-6 ? -1 : Math.abs(z - (c + f.Ra)) < 1e-6 ? 1 : 0)).find((v) => v) || 0; const cab = z > f.zRG + 1e-6 && z < f.zWS - 1e-6; if (e === -1) st.push({ z, arch: 0, cab }, { z, arch: 1, cab }); else if (e === 1) st.push({ z, arch: 1, cab }, { z, arch: 0, cab }); else { const a = [f.aF, f.aR].some((c) => Math.abs(z - c) < f.Ra) ? 1 : 0; if (Math.abs(z - f.zRG) < 1e-6) st.push({ z, arch: a, cab: false }, { z, arch: a, cab: true }); else if (Math.abs(z - f.zWS) < 1e-6) st.push({ z, arch: a, cab: true }, { z, arch: a, cab: false }); else st.push({ z, arch: a, cab }); } }
  return st;
}

/**
 * Constrói o carro. kit: { frontBumper, rearBumper, hood, skirts, fenders, spoiler, wingH, wingA, exhaustTip, roof }.
 * q: 2 perto, 1 médio, 0 longe. Devolve grupos de geometria e pontos de encaixe.
 */
export function buildCarBody(spec, kit = {}, q = 2) {
  const sh = SHAPES[spec.style] || SHAPES.sedan, f = frame(spec, sh, kit), G = { body: new CarGeo(), glass: new CarGeo(), door: new CarGeo(), doorGlass: new CarGeo() };
  const { zF, zR, aF, aR, Ra, yc, yb, zWS, zRG, zRF, zRR } = f, B = G.body, hi = q === 2, ref = [0, 0.55, 0];
  const st = stations(f, q), nS = [3, 5, 8][q], nT = [3, 5, 9][q], hoodK = kit.hood === 3 ? K.carbon : K.paint;
  // ---- casco: lateral (0..nS) + topo (nS..nS+nT)
  const sec = st.map((s) => {
    const z = s.z, S = f.shoulder(z), T = f.top(z), y0 = s.arch ? Math.max(f.low(z), yc + Math.sqrt(Math.max(0, Ra * Ra - Math.min((z - aF) ** 2, (z - aR) ** 2)))) : f.low(z), pts = [];
    for (let j = 0; j <= nS; j++) { const y = lerp(y0, S, j / nS); pts.push([f.xSide(z, y), y]); }
    const xs = pts[nS][0], xi = s.cab ? f.wbelt(z) - 0.012 : 0, fp = f.flare(z);
    for (let j = 1; j <= nT; j++) { const a = (j / nT) * PI / 2, k = Math.cos(a) ** (sh.boxy ? 0.32 : 0.58), x = s.cab ? lerp(xs, xi, 1 - k) : xs * k; let y = S + (T - S) * Math.sin(a) ** (sh.boxy ? 0.7 : 1); y += (s.cab ? 0 : sh.crown * 0.35 * (1 - (x / xs) ** 2)); y += fp * 1.1 * Math.exp(-(((x / xs - 0.78) / 0.17) ** 2)); if (!s.cab && z > zWS && hi) y += 0.012 * Math.exp(-(((x / xs - 0.42) / 0.07) ** 2)) * sm(zF, zF - 0.5, z) * (sh.crease ? 1 : 0); pts.push([j === nT && !s.cab ? 0 : x, y]); }
    return pts;
  });
  const P = (i, j) => { const [x, y] = sec[i][j]; return [x, y, f.warp(x, y, st[i].z)]; };
  const isDoor = (i, j) => hi && j < nS + (st[i].cab && st[i + 1].cab ? nT : 1) && st[i].z >= f.zDR - 1e-6 && st[i + 1].z <= f.zDF + 1e-6;
  const bed = (i, j) => sh.bed && st[i + 1].z <= zRG + 1e-6 && j >= nS + 1;
  // tampa do motor: na frente, ou atrás do vidro traseiro nos carros de motor central/traseiro. No nível detalhado é uma peça solta que abre
  const back = spec.style === 'midus' || spec.style === 'rearcoupe', jH = nS + Math.ceil(nT * 0.5), lid = (i, j) => j >= jH && (back ? st[i + 1].z <= zRG + 1e-6 && st[i].z >= zR + 0.12 : st[i].z >= zWS - 1e-6 && st[i + 1].z <= zF - 0.1);
  const opens = hi && spec.style !== 'van', hoodQ = (i, j) => (back ? st[i].z >= zWS - 1e-6 && j >= jH : lid(i, j));
  const nU = st.length - 1, nV = nS + nT, surf = (z, y) => { const x = f.xSide(z, y); return [x, y, f.warp(x, y, z)]; };
  const nrm = (i, j, m = 1) => { if (j > nS - 1) return null; const z = st[i].z, y = sec[i][j][1], h = 0.012, z0 = clamp(z - h, f.zR, f.zF), z1 = clamp(z + h, f.zR, f.zF), a = surf(z0, y), b = surf(z1, y), c = surf(z, y - h), d = surf(z, y + h), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]; const n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], k = n[0] < 0 ? -1 : 1; return [n[0] * k * m, n[1] * k, n[2] * k]; };
  const opt = { ref, mirror: true, nrm };
  B.grid(nU, nV, P, K.paint, { ...opt, mask: (i, j) => isDoor(i, j) || bed(i, j) || (hoodK !== K.paint && hoodQ(i, j)) || (opens && lid(i, j)) });
  if (opens) {
    G.hood = new CarGeo(); G.hood.grid(nU, nV, P, back ? K.paint : hoodK, { ...opt, mask: (i, j) => !lid(i, j) });
    const L = st.filter((s, i) => i < nU && lid(i, jH)).map((s) => s.z), za = Math.min(...L), zb = Math.max(...L.map((z) => st[st.findIndex((s) => s.z === z) + 1]?.z ?? z), ...st.filter((s, i) => i > 0 && lid(i - 1, jH)).map((s) => s.z)), at = (z) => sec[st.reduce((b, s, i) => (Math.abs(s.z - z) < Math.abs(st[b].z - z) ? i : b), 0)], w = (z) => at(z)[jH][0], top = (x, z) => { const s = at(z), k = Math.min(1, Math.abs(x) / Math.max(0.1, s[jH][0])); return lerp(s[nV][1], s[jH][1], k ** 2); };
    buildBay(B, f, { z0: back ? zb : za, z1: back ? za : zb, w, top, half: w(aF) }); f.hoodAt = [0, f.top(back ? zRG : zWS), back ? zRG : zWS];
  }
  if (hoodK !== K.paint && (back || !opens)) B.grid(nU, nV, P, hoodK, { ...opt, mask: (i, j) => !hoodQ(i, j) });
  if (hi) { // porta esquerda separada (abre), direita fixa
    const right = (i, j) => { const p = P(i, j); return [-p[0], p[1], p[2]]; };
    B.grid(nU, nV, right, K.paint, { ref, nrm: (i, j) => nrm(i, j, -1), mask: (i, j) => !isDoor(i, j) }); G.door.grid(nU, nV, P, K.paint, { ref, nrm, mask: (i, j) => !isDoor(i, j) });
  }
  // ---- frente e traseira: linhas horizontais nas mesmas alturas da seção final
  const cap = (i, surf, n) => { const s = sec[i]; return (a, j) => { const [x, y] = s[j]; const xx = lerp(-x, x, a / n); return [xx, y, surf(xx, y)]; }; };
  const nC = [4, 8, 16][q]; B.grid(nC, nV, cap(nU, f.frontZ, nC), K.paint, { ref }); B.grid(nC, nV, cap(0, f.rearZ, nC), K.paint, { ref });
  // assoalho, caixas de roda
  B.grid(4, st.length - 1, (a, j) => { const y = f.low(st[j].z) + 0.012, x = lerp(-1, 1, a / 4) * f.xSide(st[j].z, y) * 0.97; return [x, y, f.warp(x, y, st[j].z) * 0.995]; }, K.trim, { ref });
  if (q > 0) for (const c of [aF, aR]) { const n = hi ? 14 : 7; B.grid(n, 1, (i, j) => { const a = PI * (i / n), z = c - Ra * Math.cos(a), y = yc + Ra * Math.sin(a); return [j ? f.W / 2 - 0.42 : f.xSide(z, y) - 0.004, y, z]; }, K.trim, { mirror: true, ref: [f.W / 2 - 0.2, yc, c], inward: true }); B.grid(n, 1, (i, j) => { const a = PI * (i / n); return [f.W / 2 - 0.42, j ? yc - 0.16 : yc + Ra * Math.sin(a), c - Ra * Math.cos(a)]; }, K.trim, { mirror: true, ref: [0, yc, c] }); }
  // ---- cabine
  const nW = [2, 4, 8][q], wins = sh.wins || (sh.doors === 2 ? 1 : 2), len = Math.abs(zWS - zRG), pil = 0.055 / len * (sh.boxy ? 1.4 : 1), sB = (z) => clamp((zWS - z) / (zWS - zRG), 0, 1);
  const cuts = [[0, pil * 1.15, K.paint]]; const last = 1 - (sh.bed || sh.boxy ? 0.05 : 0.085); const bz = sB(f.zDR);
  if (wins === 1) cuts.push([pil * 1.15, bz - pil * 0.35, K.glass], [bz - pil * 0.35, bz + pil * 0.5, K.gloss], [bz + pil * 0.5, Math.max(bz + pil, last - 0.08), K.glass], [Math.max(bz + pil, last - 0.08), 1, K.paint]);
  else { const w = [pil * 1.15, bz]; if (wins === 3) w.push(lerp(bz, last, 0.56)); w.push(last); for (let k = 0; k < w.length - 1; k++) { cuts.push([w[k] + (k ? pil * 0.5 : 0), w[k + 1] - (k < w.length - 2 ? pil * 0.4 : 0), K.glass]); if (k < w.length - 2) cuts.push([w[k + 1] - pil * 0.4, w[k + 1] + pil * 0.5, K.gloss]); } cuts.push([last, 1, K.paint]); }
  const roofK = kit.roof === 1 ? K.carbon : kit.roof === 2 ? K.gloss : kit.roof === 3 ? K.paint2 : K.paint;
  for (const [s0, s1, kd] of cuts) {
    if (s1 - s0 < 0.004) continue; const n = Math.max(1, Math.round(nW * (s1 - s0) * 1.6)), pt = (t0, t1, m) => (i, j) => { const p = f.cab(lerp(s0, s1, i / n), lerp(t0, t1, j / nW)); return [p[0] * m, p[1], p[2]]; };
    const isD = hi && kd === K.glass && s0 < bz - 0.02;
    if (kd === K.glass) { if (isD) { G.doorGlass.grid(n, nW, pt(0.03, 0.94, 1), K.glass, { ref: [0, 1, 0] }); G.glass.grid(n, nW, pt(0.03, 0.94, -1), K.glass, { ref: [0, 1, 0] }); } else G.glass.grid(n, nW, pt(0.03, 0.94, 1), K.glass, { ref: [0, 1, 0], mirror: true }); for (const m of [1, -1]) (isD && m > 0 ? G.door : B).grid(n, 1, (i, j) => { const p = f.cab(lerp(s0, s1, i / n), j ? 0.035 : 0); return [p[0] * m, p[1], p[2]]; }, sh.chrome ? K.chrome : K.gloss, { ref: [0, 1, 0] }); B.grid(n, 1, (i, j) => f.cab(lerp(s0, s1, i / n), j ? 1 : 0.935), roofK, { ref: [0, 1, 0], mirror: true }); }
    else B.grid(n, nW, pt(0, 1, 1), kd === K.paint && roofK !== K.paint ? roofK : kd, { ref: [0, 1, 0], mirror: true });
  }
  const across = [4, 8, 14][q], bowF = sh.boxy ? 0.03 : 0.13, bowR = sh.boxy ? 0.01 : 0.1, bowT = sh.boxy ? 0.01 : 0.05;
  const screen = (s, bow, dir) => (i, j) => { const u = lerp(-1, 1, i / across), t = j / nW, p = f.cab(s, t), c = 1 - u * u, z = p[2] + dir * lerp(bow, bowT, t) * c; let y = p[1] + sh.crown * 0.5 * c * t; if (t < 0.3) y += (Math.max(f.top(z) - p[1], -0.03) * 0.9 + sh.crown * 0.3) * c * (1 - t / 0.3); return [p[0] * u, y, z]; };
  G.glass.grid(across, nW, screen(0, bowF, 1), K.glass, { ref: [0, 1, 0] }); G.glass.grid(across, nW, screen(1, bowR, -1), K.glass, { ref: [0, 1, 0] });
  const nR = [2, 4, 8][q]; B.grid(across, nR, (i, j) => { const u = lerp(-1, 1, i / across), s = j / nR, p = f.cab(s, 1), c = 1 - u * u; return [p[0] * u, p[1] + sh.crown * (0.5 + 0.5 * Math.sin(PI * s)) * c + 0.004, p[2] + lerp(bowT, -bowT, s) * c]; }, roofK, { ref: [0, 0.8, 0] });
  if (q > 0) B.grid(across, 1, (i, j) => { const u = lerp(-1, 1, i / across), p = f.cab(0, 0), c = 1 - u * u; return [p[0] * u, p[1] + 0.006 + c * 0.004, j ? p[2] + bowF * c + 0.05 : p[2] - 0.12]; }, K.trim, { ref: [0, 0, 0] });

  detail(G, f, sh, spec, kit, q);
  const mid2 = spec.style === 'midus' || spec.style === 'rearcoupe', seat0 = zWS - (sh.two ? 0.75 : 0.98) - (sh.seats === 2 ? 0.05 : 0);
  if (hi) underbody(B, f, { drive: spec.drive || 'FWD', rear: mid2, electric: spec.electric || kit.ev, floor: kit.floor, tips: exhaustPoints(f, sh, kit), side: kit.exhaustTip === 12 ? 2 : kit.exhaustTip === 4 || kit.exhaustTip === 11, big: kit.exhaustTip === 5 || kit.exhaustTip === 6 ? 2 : sh.doors === 2 ? 1 : 0 });
  if (kit.rollcage && q > 0 && !sh.two) rollCage(B, f, seat0, kit.rollcage, kit.cage, hi);
  if (sh.bed) pickupBed(B, f, spec);
  if (q > 0) interior(G, f, sh, spec, hi);
  B.weld(46); if (hi) G.door.weld(46); if (G.hood) G.hood.weld(46);
  const seatZ = zWS - (sh.two ? 0.75 : 0.98) - (sh.seats === 2 ? 0.05 : 0), cush = Math.max(yb + 0.2, Math.min(f.H - 1.02, sh.cowl * 0.55)), wheel = [f.driverX, Math.min(sh.cowl + 0.0, cush + 0.5), seatZ + 0.5];
  return { groups: G, f, shape: sh, points: { seat: [f.driverX, cush, seatZ], lean: spec.H < 1.35 ? 0.42 : spec.H > 1.65 ? 0.12 : 0.26, wheel, wheelTilt: sh.two ? 1.05 : 0.42, wheelR: 0.178, pedals: [f.driverX, yb + 0.12, seatZ + 0.87], door: [f.xSide(f.zDF, 0.6), 0.6, f.zDF], doorOut: [f.W / 2 + 0.62, 0, lerp(f.zDF, f.zDR, 0.55)], belt: sh.cowl, exhaust: exhaustPoints(f, sh, kit), hoodZ: [zWS, zF], roof: [f.roofY, zRF, zRR] } };
}

function exhaustPoints(f, sh, kit) {
  if (kit.ev) return []; const y = f.yb + 0.1, z = f.rearZ(0.4, y), o = kit.exhaustTip || 0; if (o > 7) return newTips(o, { x: f.Wr * 0.56, y: y + 0.01, z: (x) => f.rearZ(x, y), f, sill: f.yb });
  if (o === 7) return [[0, y + 0.13, f.rearZ(0, y)], [0.118, y + 0.1, f.rearZ(0, y)], [-0.118, y + 0.1, f.rearZ(0, y)]]; if (o === 5) return [[-f.Wr * 0.5, y + 0.02, z]]; if (o === 6) return [[f.Wr * 0.56, y + 0.01, z], [-f.Wr * 0.56, y + 0.01, z]];
  if (o === 3) return [[0.07, y + 0.1, f.rearZ(0, y)], [-0.07, y + 0.1, f.rearZ(0, y)]]; if (o === 4) return [[f.xSide(f.aR + f.Ra + 0.1, f.yb) + 0.02, f.yb + 0.03, f.aR + f.Ra + 0.12]];
  if (o === 2) return [0.62, 0.5].flatMap((k) => [[f.Wr * k, y, z], [-f.Wr * k, y, z]]); if (o === 1 || sh.seats === 2 || sh.doors === 2) return [[f.Wr * 0.58, y, z], [-f.Wr * 0.58, y, z]];
  return [[-f.Wr * 0.55, y, z]];
}

/** Faixa colada na frente (dir=1) ou traseira (dir=-1): x de xa a xb, altura entre lo(x) e hi(x). */
const strip = (G, f, dir) => (xa, xb, lo, hi, kind, off = 0.004, nx = 8, ny = 2, opts = {}) => {
  off += 0.006; if (nx > 3) nx = Math.max(nx, Math.round(Math.abs(xb - xa) * 14)); 
  const S = dir > 0 ? f.frontZ : f.rearZ, L = typeof lo === 'function' ? lo : () => lo, H = typeof hi === 'function' ? hi : () => hi;
  G.grid(nx, ny, (i, j) => { const x = lerp(xa, xb, i / nx), y = lerp(L(x), H(x), j / ny); return [x, y, S(x, y) + dir * off]; }, kind, { ref: [0, 0.5, 0], ...opts });
};
const disc = (G, f, dir, x, y, r, kind, off = 0.006, dome = 0.02, seg = 18, mirror = true) => { off += 0.006; const S = dir > 0 ? f.frontZ : f.rearZ, z = S(x, y); G.grid(3, seg, (i, j) => { const a = (j / seg) * PI * 2, k = r * (i / 3), px = x + Math.cos(a) * k, py = y + Math.sin(a) * k; return [px, py, lerp(S(px, py), z, 0.5) + dir * (off + dome * (1 - (i / 3) ** 2))]; }, kind, { ref: [0, 0.5, 0], mirror }); };

function detail(G, f, sh, spec, kit, q) {
  const B = G.body, F = strip(B, f, 1), R = strip(B, f, -1), hi = q === 2, m = { mirror: true }, yT = f.top(f.zF), yL = f.low(f.zF), Wf = f.Wf, h = yT - yL, ty = f.top(f.zR), tl = f.low(f.zR), Wr = f.Wr, th = ty - tl, fb = kit.frontBumper || 0, rb = kit.rearBumper > 3 ? 0 : kit.rearBumper || 0, n = hi ? 10 : 4;
  // ---- faróis
  const hy = lerp(yL, yT, sh.boxy ? 0.66 : 0.7), led = (xa, xb, lo, hi2, t = 0.012) => { F(xa, xb, lo, hi2, K.gloss, 0.004, n, 2, m); if (hi) { const L = typeof lo === 'function' ? lo : () => lo, H = typeof hi2 === 'function' ? hi2 : () => hi2; F(xa + 0.02, xb - 0.02, (x) => H(x) - t - 0.012, (x) => H(x) - 0.012, K.head, 0.008, n, 1, m); const cx = lerp(xa, xb, 0.42), cy = lerp(L(cx), H(cx), 0.42), r = Math.min(0.055, (H(cx) - L(cx)) * 0.36); if (r > 0.018) { disc(B, f, 1, cx, cy, r, K.chrome, 0.007, 0.012, 14); disc(B, f, 1, cx, cy, r * 0.7, K.head, 0.014, 0.014, 12); disc(B, f, 1, cx + (xb - xa) * 0.28, cy + 0.006, r * 0.8, K.chrome, 0.007, 0.012, 12); disc(B, f, 1, cx + (xb - xa) * 0.28, cy + 0.006, r * 0.55, K.head, 0.014, 0.012, 12); } } };
  const x0 = Wf * 0.48, x1 = Wf * 0.965;
  if (sh.head === 'led') led(x0, x1, (x) => hy - 0.035 + (x - x0) * 0.06, (x) => hy + 0.055 + (x - x0) * 0.12);
  else if (sh.head === 'angled') led(x0 * 1.05, x1, (x) => hy - 0.05 + (x - x0) * 0.16, (x) => hy + 0.05 + (x - x0) * 0.2, 0.014);
  else if (sh.head === 'slim') led(Wf * 0.5, x1, (x) => hy - 0.012 + (x - x0) * 0.2, (x) => hy + 0.045 + (x - x0) * 0.28, 0.011);
  else if (sh.head === 'rect') led(Wf * 0.55, x1, hy - 0.075, hy + 0.06, 0.014);
  else if (sh.head === 'popup') { F(Wf * 0.56, x1 * 0.98, hy - 0.05, hy + 0.0, K.gloss, 0.004, n, 1, m); F(Wf * 0.58, x1 * 0.8, hy - 0.04, hy - 0.012, K.head, 0.008, n, 1, m); F(x1 * 0.82, x1 * 0.96, hy - 0.04, hy - 0.012, K.signal, 0.008, 3, 1, m); }
  else if (sh.head === 'round1') { const r = sh.boxy ? 0.092 : 0.1, x = Wf * 0.7; disc(B, f, 1, x, hy + 0.01, r * 1.16, sh.boxy || sh.two ? K.chrome : K.gloss, 0.004, 0.012, 22); disc(B, f, 1, x, hy + 0.01, r, K.head, 0.01, 0.035, 20); if (hi) { F(Wf * 0.62, Wf * 0.82, hy - r * 1.9, hy - r * 1.55, K.signal, 0.005, 4, 1, m); } }
  else if (sh.head === 'dualround') { F(Wf * 0.42, Wf * 0.95, hy - 0.1, hy + 0.09, K.gloss, 0.002, n, 2, m); for (const x of [Wf * 0.56, Wf * 0.8]) { disc(B, f, 1, x, hy - 0.005, 0.083, K.chrome, 0.006, 0.01, 18); disc(B, f, 1, x, hy - 0.005, 0.068, K.head, 0.014, 0.025, 16); } }
  if (hi && !['dualround', 'round1', 'popup'].includes(sh.head)) F(Wf * 0.86, Wf * 0.965, hy - 0.075, hy - 0.06, K.signal, 0.006, 3, 1, m);
  // ---- grade e tomadas de ar conforme o para-choque
  const gb = yL + h * 0.1, mesh = (xa, xb, lo, hi2, bars = 5, vert = false) => { F(xa, xb, lo, hi2, K.trim, 0.003, hi ? 12 : 4, 2); if (hi) for (let k = 1; k < bars; k++) { if (vert) { const x = lerp(xa, xb, k / bars); F(x - 0.006, x + 0.006, lo, hi2, K.gloss, 0.009, 1, 2); } else { const y = lerp(typeof lo === 'function' ? lo(0) : lo, typeof hi2 === 'function' ? hi2(0) : hi2, k / bars); F(xa + 0.01, xb - 0.01, y - 0.005, y + 0.005, K.gloss, 0.009, 10, 1); } } };
  const stock = fb === 0 || fb === 4 || fb === 8;
  const gw = { wide: 0.46, split: 0.5, mouth: 0.5, bars: 0.34, honey: 0.52, full: 0.95, slots: 0.42, intakes: 0, none: 0 }[sh.grille] ?? 0.46;
  if (sh.grille === 'full') mesh(-Wf * 0.4, Wf * 0.4, hy - 0.09, hy + 0.08, 6);
  else if (sh.grille === 'slots') for (let k = -3; k <= 3; k++) { const x = k * 0.085; F(x - 0.024, x + 0.024, hy - 0.12, hy + 0.11, K.trim, 0.004, 1, 2); }
  else if (sh.grille === 'bars') { mesh(-Wf * gw, Wf * gw, hy - 0.13, hy + 0.08, 9, true); F(-Wf * gw - 0.012, Wf * gw + 0.012, hy + 0.08, hy + 0.098, K.chrome, 0.012, 8, 1); F(-Wf * gw - 0.012, Wf * gw + 0.012, hy - 0.145, hy - 0.13, K.chrome, 0.012, 8, 1); }
  else if (sh.grille === 'split' || sh.grille === 'wide') { mesh(-Wf * gw, Wf * gw, hy - 0.05, hy + 0.06, 4); if (sh.grille === 'split') F(-Wf * gw, Wf * gw, hy - 0.005, hy + 0.022, sh.clad ? K.chrome : K.paint, 0.014, 8, 1); }
  if (stock) { if (sh.grille !== 'none' && !sh.boxy) { if (sh.grille === 'intakes') { mesh(-Wf * 0.3, Wf * 0.3, gb, gb + h * 0.2, 4); F(Wf * 0.42, Wf * 0.86, gb, (x) => gb + h * 0.3 + (x - Wf * 0.42) * 0.1, K.trim, 0.003, n, 2, m); } else mesh(-Wf * 0.62, Wf * 0.62, gb, gb + h * (sh.grille === 'mouth' || sh.grille === 'honey' ? 0.36 : 0.22), sh.grille === 'honey' ? 7 : 4); } if (hi && !sh.boxy && sh.grille !== 'intakes') F(Wf * 0.7, Wf * 0.9, gb + 0.03, gb + 0.09, K.gloss, 0.004, 4, 1, m); }
  else { const big = fb === 3 ? 0.52 : 0.42; mesh(-Wf * 0.66, Wf * 0.66, gb - 0.01, gb + h * big, fb === 3 ? 3 : 6); F(Wf * 0.7, Wf * 0.93, gb, (x) => gb + h * (big - 0.04) - (x - Wf * 0.7) * 0.2, K.trim, 0.004, 5, 2, m); if (fb === 3 && hi) F(-Wf * 0.56, Wf * 0.56, gb + 0.03, gb + h * 0.34, K.chrome, 0.006, 10, 2); }
  // lábio / splitter / aletas / quebra-mato
  const lip = (out, y, th2, kd, w = 1.0) => B.grid(12, 3, (i, j) => { const x = lerp(-1, 1, i / 12) * Wf * w, z = f.frontZ(x, yL + 0.05), o = [[0, th2], [out, th2], [out, 0], [0, 0]][j]; return [x, y + o[1], z + o[0] - 0.02]; }, kd, { ref: [0, y + th2 / 2, f.zF - 0.3] });
  if (fb === 1) lip(0.05, yL - 0.012, 0.03, K.gloss); if (fb === 2) { lip(0.11, yL - 0.03, 0.018, K.carbon, 1.05); if (hi && !kit.canards) for (const y of [0.32, 0.45]) B.grid(4, 1, (i, j) => { const z = f.zF - 0.16 - 0.24 * (i / 4), yy = lerp(yL, yT, y) + 0.03 * (i / 4), x = f.xSide(z, yy); return [x + (j ? 0.075 : -0.01), yy, f.warp(x, yy, z)]; }, K.carbon, { mirror: true, ref: [0, 0, 0] }); }
  if (fb === 3) lip(0.07, yL - 0.02, 0.05, K.gloss, 1.02);
  if (fb === 4) { const z = f.zF + 0.09; B.tube([[-Wf * 0.95, yL + 0.1, z - 0.18], [-Wf * 0.55, yL + 0.12, z], [Wf * 0.55, yL + 0.12, z], [Wf * 0.95, yL + 0.1, z - 0.18]], 0.032, 8, K.trim); B.tube([[-Wf * 0.42, yL + 0.1, z], [-Wf * 0.4, yT + 0.04, z - 0.02], [Wf * 0.4, yT + 0.04, z - 0.02], [Wf * 0.42, yL + 0.1, z]], 0.028, 8, K.trim); B.tube([[-Wf * 0.41, lerp(yL, yT, 0.62), z], [Wf * 0.41, lerp(yL, yT, 0.62), z]], 0.022, 6, K.trim); for (const x of [0.24, -0.24]) disc(B, f, 1, x * Wf * 2, yT + 0.0, 0.06, K.head, 0.13, 0.02, 14, false); }
  if (sh.clad && stock) F(-Wf * 0.98, Wf * 0.98, yL, yL + 0.13, K.trim, 0.012, 12, 1);
  if (sh.chrome && sh.head === 'dualround') { F(-Wf, Wf, gb + 0.02, gb + 0.1, K.chrome, 0.05, 12, 2); R(-Wr, Wr, tl + 0.12, tl + 0.2, K.chrome, 0.05, 12, 2); }
  // ---- lanternas
  const ly = lerp(tl, ty, 0.72), T = sh.tail2, tail = (xa, xb, lo, hi2, k = K.brake, off = 0.005, mm = m) => R(xa, xb, lo, hi2, k, off, n, 2, mm);
  if (T === 'wide') { tail(Wr * 0.52, Wr * 0.97, ly - 0.06, ly + 0.06); tail(Wr * 0.52, Wr * 0.64, ly - 0.05, ly - 0.015, K.reverse, 0.008); tail(Wr * 0.84, Wr * 0.96, ly - 0.05, ly - 0.02, K.signal, 0.008); }
  else if (T === 'bar') { tail(-Wr * 0.96, Wr * 0.96, ly - 0.005, ly + 0.022, K.brake, 0.006, {}); tail(Wr * 0.6, Wr * 0.97, ly - 0.035, ly + 0.03); tail(Wr * 0.62, Wr * 0.72, ly - 0.055, ly - 0.036, K.reverse, 0.006); tail(Wr * 0.84, Wr * 0.95, ly - 0.055, ly - 0.037, K.signal, 0.006); }
  else if (T === 'tall') { const top2 = sh.bed ? ty - 0.06 : Math.min(ty + 0.0, ly + 0.17); tail(Wr * 0.8, Wr * 0.985, ly - 0.17, top2); tail(Wr * 0.81, Wr * 0.97, ly - 0.09, ly - 0.05, K.reverse, 0.008); tail(Wr * 0.81, Wr * 0.97, ly - 0.15, ly - 0.105, K.signal, 0.008); }
  else if (/^round/.test(T)) { const c = { round2: [0.62, 0.84], round3: [0.5, 0.67, 0.84], round4: [0.58, 0.83] }[T] || [0.8], r = T === 'round4' ? 0.082 : T === 'round3' ? 0.056 : 0.068; R(Wr * (c[0] - 0.13), Wr * 0.97, ly - r * 1.25, ly + r * 1.2, K.gloss, 0.002, n, 2, m); c.forEach((k, i) => { disc(B, f, -1, Wr * k, ly, r, K.brake, 0.006, 0.018, 18); if (hi) disc(B, f, -1, Wr * k, ly, r * 0.45, i === c.length - 1 ? K.signal : i === 0 && T !== 'round4' ? K.reverse : K.brake, 0.022, 0.006, 12); }); }
  else if (T === 'tri') for (let k = 0; k < 3; k++) tail(Wr * (0.58 + k * 0.13), Wr * (0.68 + k * 0.13), ly - 0.075, ly + 0.055, k === 2 ? K.brake : K.brake, 0.006);
  else if (T === 'classic') { for (let k = 0; k < 4; k++) tail(Wr * (0.42 + k * 0.135), Wr * (0.53 + k * 0.135), ly - 0.05, ly + 0.03); tail(Wr * 0.25, Wr * 0.36, ly - 0.04, ly + 0.02, K.reverse); }
  else if (T === 'angle') { tail(Wr * 0.52, Wr * 0.97, (x) => ly - 0.02 + (x - Wr * 0.52) * 0.08, (x) => ly + 0.015 + (x - Wr * 0.52) * 0.14); tail(Wr * 0.52, Wr * 0.6, ly - 0.07, ly - 0.02); tail(Wr * 0.62, Wr * 0.8, ly - 0.045, ly - 0.022, K.signal); }
  else { disc(B, f, -1, Wr * 0.86, ly - 0.05, 0.06, K.brake, 0.008, 0.02, 16); disc(B, f, -1, Wr * 0.86, ly - 0.2, 0.042, K.signal, 0.008, 0.015, 14); disc(B, f, -1, Wr * 0.86, ly - 0.3, 0.036, K.reverse, 0.008, 0.012, 12); }
  // placa e emblema
  const py = T === 'bar' || sh.seats === 2 ? tl + th * 0.42 : ly - 0.02 - (T === 'classic' ? 0.2 : 0); R(-0.225, 0.225, py - 0.085, py + 0.075, K.trim, 0.003, 4, 1); f.plateR = [0, py - 0.005, f.rearZ(0, py) - 0.012]; f.plateF = [0, yL + h * 0.2, f.frontZ(0, yL + h * 0.2) + (fb ? 0.05 : 0.02)];
  f.badgeF = [0, hy + (sh.grille === 'bars' ? 0.12 : gw && sh.grille !== 'mouth' && sh.grille !== 'honey' ? 0.0 : 0.05), 0]; f.badgeF[2] = f.frontZ(0, f.badgeF[1]) + 0.016; f.badgeR = [0, Math.min(ty - 0.05, ly + 0.09), 0]; f.badgeR[2] = f.rearZ(0, f.badgeR[1]) - 0.008;
  // ---- traseira: difusor, saídas
  if (rb || sh.seats === 2) { const w = Wr * (rb ? 0.72 : 0.6), hh = [0.11, 0.17, 0.22, 0.12][rb]; R(-w, w, tl - 0.01, tl + hh, rb === 2 ? K.carbon : K.trim, 0.006, 10, 2); if (hi) for (let k = 0; k < (rb === 2 ? 7 : 5); k++) { const x = lerp(-w * 0.86, w * 0.86, k / (rb === 2 ? 6 : 4)); B.rbox(x, tl + hh * 0.42 - 0.02, f.rearZ(x, tl + 0.05) - (rb === 2 ? 0.04 : 0.0), 0.012, hh * 0.95, rb === 2 ? 0.2 : 0.12, 0.004, K.gloss, { seg: 1 }); } }
  if (rb === 3) { B.tube([[-Wr * 0.7, tl + 0.16, f.rearZ(0.6, tl) - 0.05], [Wr * 0.7, tl + 0.16, f.rearZ(0.6, tl) - 0.05]], 0.03, 8, K.accent); R(-Wr * 0.75, Wr * 0.75, tl, tl + 0.24, K.trim, 0.004, 8, 1); }
  if (q > 0 && kit.canards) { const z0 = f.zF - 0.14; canards(B, f, kit.canards, z0, Math.max(z0 - 0.34, f.aF + f.Ra + 0.02), [lerp(yL, yT, 0.3), lerp(yL, yT, 0.56)]); }
  if (q > 0 && kit.exhaustTip > 7) drawTips(B, exhaustPoints(f, sh, kit), kit.exhaustTip, hi); else if (q > 0 && kit.exhaustTip > 4) raceTips(B, exhaustPoints(f, sh, kit), kit.exhaustTip, hi);
  else if (q > 0) for (const [x, y, z] of exhaustPoints(f, sh, kit)) { const side = kit.exhaustTip === 4, r = kit.exhaustTip === 3 ? 0.055 : 0.043; if (side) B.lathe(x, y, z, [[-0.08, r * 0.86], [0.02, r * 0.86], [0.025, r], [-0.08, r]], 14, K.chrome, { axis: 'x', kinds: [K.trim, K.chrome, K.chrome] }); else B.lathe(x, y, z, [[0.06, r * 0.86], [-0.045, r * 0.86], [-0.05, r], [0.08, r]], hi ? 16 : 8, K.chrome, { axis: 'z', kinds: [K.trim, K.chrome, K.chrome] }); }
  // ---- laterais: maçanetas, retrovisores, frisos, saias, para-lamas
  const hyd = f.shoulder(f.zDR) - 0.09, hx = f.xSide(f.zDR + 0.16, hyd);
  if (hi) { for (const [g, s] of [[G.door, 1], [B, -1]]) g.rbox(s * (hx + 0.012), hyd, f.zDR + 0.16, 0.022, 0.026, 0.17, 0.01, sh.chrome ? K.chrome : K.paint, { seg: 1 }); if (sh.doors === 4) { const z4 = Math.max(f.zRG + 0.3, f.aR + f.Ra * 0.75); B.rbox(f.xSide(z4, hyd) + 0.012, hyd, z4, 0.022, 0.026, 0.17, 0.01, sh.chrome ? K.chrome : K.paint, { mirror: true, seg: 1 }); } }
  if (q > 0) { const mz = f.zWS - 0.2, my = f.top(mz) + 0.075, mx = f.halfW(mz) + 0.07; for (const [g, s] of [[hi ? G.door : B, 1], [B, -1]]) { g.rbox(s * mx, my, mz, 0.17, sh.boxy ? 0.17 : 0.115, 0.1, 0.035, sh.chrome ? K.chrome : K.paint, { seg: hi ? 2 : 1 }); g.grid(1, 1, (i, j) => [s * mx + (i - 0.5) * 0.13, my + (j - 0.5) * (sh.boxy ? 0.13 : 0.078), mz - 0.0515], K.mirror, { ref: [s * mx, my, mz] }); g.rbox(s * (mx - 0.08), my - 0.05, mz + 0.01, 0.1, 0.025, 0.05, 0.01, K.trim, { seg: 1 }); } }
  if ((sh.clad && !(kit.fenders > 2)) || (kit.fenders && kit.fenders < 3)) for (const c of [f.aF, f.aR]) { const n2 = hi ? 18 : 8, o = kit.fenders === 2 ? 0.028 : kit.fenders ? 0.014 : 0.02, w = kit.fenders === 2 ? 0.1 : 0.06, kd = kit.fenders === 2 ? K.gloss : kit.fenders ? K.paint : K.trim; B.grid(n2, 3, (i, j) => { const a = lerp(-0.1, PI + 0.1, i / n2), r = f.Ra + [0, 0, w * 0.7, w][j], z = c - r * Math.cos(a), y = Math.max(f.low(z), f.yc + r * Math.sin(a)); return [f.xSide(z, y) + [-0.05, o, o * 0.9, -0.004][j], y, z]; }, kd, { mirror: true, ref: [0, f.yc, c] }); if (kit.fenders === 2 && hi) for (let k = 0; k < 7; k++) { const a = PI * (0.08 + 0.14 * k), r = f.Ra + w * 0.62, z = c - r * Math.cos(a), y = f.yc + r * Math.sin(a); B.lathe(f.xSide(z, y) + o, y, z, [[0, 0.009], [0.008, 0.009], [0.012, 0.001]], 6, K.chrome, { mirror: true }); } }
  const sk = kit.skirts > 3 ? 0 : kit.skirts || (sh.seats === 2 || sh.stripe ? 1 : 0), za = f.aR + f.Ra + 0.03, zb = f.aF - f.Ra - 0.03;
  if (sk || sh.clad) { const out = [0.012, 0.022, 0.055, 0.075][sk], hh = [0.13, 0.07, 0.1, 0.09][sk], kd = sk === 2 ? K.gloss : sk === 3 ? K.carbon : sk ? K.paint : K.trim; B.grid(8, 3, (i, j) => { const z = lerp(za, zb, i / 8), y = f.yb + [hh, hh * 0.72, -0.012, -0.012][j], x = f.xSide(z, Math.max(f.yb, y)) + [0, out, out, -0.05][j]; return [x, y, z]; }, kd, { mirror: true, ref: [0, 0.4, 0] }); if (sk === 3 && hi) for (const [z, s] of [[za + 0.03, 0.14], [zb - 0.1, 0.1]]) B.rbox(f.xSide(z, f.yb + 0.05) + 0.05, f.yb + s / 2, z, 0.01, s, 0.13, 0.004, K.carbon, { mirror: true, seg: 1 }); }
  if (sh.side || kit.fenders === 2) { const z = f.aR + f.Ra + 0.12; if (sh.side) B.grid(6, 3, (i, j) => { const zz = z + 0.42 * (i / 6), lo = 0.38 + 0.1 * (i / 6), y = lerp(lo, 0.72, j / 3); return [f.xSide(zz, y) + 0.005, y, zz]; }, K.trim, { mirror: true, ref: [0, 0.5, 0] }); }
  if (sh.stripe && hi) B.grid(10, 1, (i, j) => { const z = lerp(za, zb, i / 10), y = f.yb + 0.115 + j * 0.022; return [f.xSide(z, y) + 0.004, y, z]; }, K.accent, { mirror: true, ref: [0, 0.4, 0] });
  // ---- capô
  const back = spec.style === 'midus' || spec.style === 'rearcoupe', HB = G.hood && !back ? G.hood : B, LB = G.hood && back ? G.hood : B; // o que sobe junto com o capô e com a tampa traseira
  const hood = kit.hood || (sh.scoop ? 1 : 0), ht = (x, z) => f.top(z) + sh.crown * 0.35 * (1 - (x / f.halfW(z)) ** 2);
  if (hood === 1 || hood === 4) { const z1 = lerp(f.zWS, f.zF, hood === 4 ? 0.62 : 0.4), z0 = f.zWS + 0.16, w = hood === 4 ? 0.3 : 0.21, hh = hood === 4 ? 0.075 : 0.06; HB.grid(6, 6, (i, j) => { const x = lerp(-w, w, i / 6), t = j / 6, z = lerp(z0, z1, t), e = Math.min(1, (1 - Math.abs(x) / w) * 5); return [x, ht(x, z) + hh * sm(0, 0.65, t) * Math.sqrt(e) + 0.002, z]; }, K.paint, { ref: [0, 0.4, f.zWS + 0.4] }); HB.grid(6, 1, (i, j) => { const x = lerp(-w * 0.93, w * 0.93, i / 6), e = Math.min(1, (1 - Math.abs(x) / w) * 5); return [x, ht(x, z1) + (j ? hh * Math.sqrt(e) : -0.01), z1 + 0.002]; }, K.trim, { ref: [0, 0.4, 0] }); }
  if (hood === 2 || hood === 3 || sh.vents) for (const s of [1, -1]) for (let k = 0; k < 4; k++) { const z = lerp(f.zWS, f.zF, 0.34) + k * 0.07; HB.grid(3, 1, (i, j) => { const x = s * (0.17 + 0.2 * (i / 3)); return [x, ht(x, z) + (j ? 0.004 : 0.02), z + j * 0.045]; }, K.gloss, { ref: [0, 0.3, z] }); }
  // ---- aerofólio
  const sp = kit.spoiler === 5 || kit.spoiler >= 30 ? 0 : kit.spoiler || (sh.wing ? sh.wing + 10 : sh.roofSpoiler ? 20 : 0), dz = f.zR + 0.16, dy = f.top(f.zR), tail2 = !(sh.boxy || sh.wins === 3 || ['hatch', 'hothatch', 'van'].includes(spec.style));
  const lipK = wingKind(kit, K.paint);
  if (sp >= 6 && sp <= 8) { const p = f.cab(1, 1), roof = !tail2 && !sh.bed; raceWing(LB, sp, { w: roof ? p[0] * 1.08 : Wr, y0: roof ? f.roofY - 0.02 : dy, z: roof ? p[2] : f.zR, roof, foot: roof ? () => f.roofY - 0.05 : (x, z) => f.top(clamp(z, f.zR, f.zRG)) - 0.035 }, kit, hi); }
  else if (sp === 20 || (!tail2 && (sp === 1 || sp === 2))) { const p = f.cab(1, 1), dk = sp === 2 ? 1 : 0; LB.grid(10, 3, (i, j) => { const x = lerp(-1, 1, i / 10) * p[0] * 0.98; return [x, f.roofY + sh.crown * 0.4 * (1 - (x / p[0]) ** 2) - 0.03 + [0.004, dk ? 0.055 : 0.012, dk ? 0.03 : -0.012, -0.03][j], p[2] + [0.1, dk ? -0.27 : -0.16, dk ? -0.285 : -0.17, 0.02][j]]; }, lipK, { ref: [0, f.roofY - 0.05, p[2] - 0.03] }); }
  else if (sp === 1 || sp === 11) LB.grid(12, 3, (i, j) => { const x = lerp(-1, 1, i / 12) * Wr * 0.93, z = f.rearZ(x, dy); return [x, dy + [-0.004, 0.032, 0.02, -0.01][j] - 0.02 * (x / Wr) ** 2, z + [0.16, 0.0, -0.02, 0.02][j]]; }, lipK, { ref: [0, dy - 0.05, dz] });
  else if (sp === 2) LB.grid(12, 4, (i, j) => { const x = lerp(-1, 1, i / 12) * Wr * 0.95, z = f.rearZ(x, dy); return [x, dy + [-0.004, 0.03, 0.105, 0.09, -0.02][j] - 0.03 * (x / Wr) ** 2, z + [0.34, 0.16, -0.03, -0.05, 0.03][j]]; }, lipK, { ref: [0, dy, dz] });
  else if (sp) { const gt = sp === 3 || sp === 4, roofM = !tail2, yB = roofM ? f.roofY - 0.02 : dy, up = (gt ? 0.3 : sp === 13 ? 0.24 : 0.15) + (kit.wingH || 0) * 0.02 - (roofM ? 0.12 : 0), w = Wr * (gt ? 1.02 : 0.96), z = (roofM ? f.cab(1, 1)[2] : f.zR) + (gt ? 0.02 : 0.1), ang = 0.1 + (kit.wingA || 0) * 0.035, kd = wingKind(kit, gt ? K.carbon : K.paint), y = yB + up, ch = gt ? 0.28 : 0.2;
    LB.grid(14, 9, (i, j) => { const x = lerp(-w, w, i / 14), t = (j / 9) * PI * 2, a = Math.cos(t) * ch / 2, b = Math.sin(t) * 0.02 - (sp === 12 && Math.abs(x) > w * 0.82 ? (Math.abs(x) / w - 0.82) * up * 5 : 0); return [x, y + b + -a * ang + 0.0, z + a - 0.02 * (x / w) ** 2]; }, kd, { ref: [0, y, z] });
    if (gt || sp === 13) LB.rbox(w, y - 0.015, z, 0.012, gt ? 0.17 : 0.1, ch * 1.12, 0.004, kd, { mirror: true, seg: 1 });
    if (sp !== 12) { const x = Wr * 0.5; if (sp === 4) LB.tube([[x, yB - 0.03, z + 0.28], [x, y + 0.09, z + 0.18], [x, y + 0.11, z + 0.06], [x, y + 0.015, z]], 0.014, 6, K.gloss, { mirror: true }); else LB.rbox(x, (yB + y) / 2 - 0.02, z + 0.04, 0.018, up + 0.04, 0.12, 0.005, gt ? K.gloss : K.paint, { mirror: true, seg: 1 }); } }
  if (sh.rack && q > 0) B.tube([[f.W * 0.34, f.roofY - 0.01, f.zRF - 0.15], [f.W * 0.34, f.roofY + 0.045, f.zRF - 0.3], [f.W * 0.34, f.roofY + 0.04, f.zRR + 0.25], [f.W * 0.34, f.roofY - 0.02, f.zRR + 0.1]], 0.014, 6, K.trim, { mirror: true });
  if (sh.spare && q > 0) { const y = lerp(tl, ty, 0.72); B.lathe(0.12, y, f.zR - 0.13, [[-0.12, 0.2], [-0.12, f.R * 0.92], [0.1, f.R * 0.92], [0.12, 0.2], [0.09, 0.16], [0.09, 0.01]], 20, K.tire, { axis: 'z', kinds: [K.tire, K.tire, K.tire, K.rim, K.rim] }); }
  if (sh.deckGlass && hi) for (let k = 0; k < 5; k++) { const z = lerp(f.zRG, f.zR, 0.3 + k * 0.14); LB.grid(6, 1, (i, j) => { const x = lerp(-0.34, 0.34, i / 6); return [x, f.top(z) + sh.crown * 0.35 + (j ? 0.022 : 0.004), z - j * 0.055]; }, K.gloss, { ref: [0, 0.3, z] }); }
  // ---- segunda leva de peças da oficina (BodyKit)
  if (hasKit(kit)) { const p = f.cab(1, 1), p0 = f.cab(0, 1), roofM = !tail2 && !sh.bed, crown = (x, z) => { const s = clamp((p0[2] - z) / (p0[2] - p[2]), 0, 1), e = f.cab(s, 1), u = clamp(x / e[0], -1, 1); return e[1] + sh.crown * (0.5 + 0.5 * Math.sin(PI * s)) * (1 - u * u) + 0.004; };
    bodyKit({ B, LB, f, kit, q, W: f.W, xL: Wf * 1.0, yL, xR: Wr * 0.95, yR: tl, sill: f.yb, wing: { low: roofM ? 0.13 : 0, w: roofM ? p[0] * 1.08 : Wr, y0: roofM ? f.roofY - 0.02 : dy, z: roofM ? p[2] : f.zR, foot: roofM ? () => f.roofY - 0.05 : (x, z) => f.top(clamp(z, f.zR, f.zRG)) - 0.035 },
      roof: { w: p[0], y: p[1], z: p[2], zf: p0[2], at: (x) => crown(x, p[2]), top: crown }, roofF: { w: p0[0], y: p0[1] + sh.crown * 0.5, z: p0[2] - 0.08 }, hoodY: (x, z) => ht(x, Math.min(z, f.zF - 0.02)) }); }
  // limpadores e antena
  if (hi) { const p = f.cab(0, 0.06); for (const s of [0.55, -0.1]) B.tube([[p[0] * s, p[1] + 0.02, p[2] + 0.11], [p[0] * (s - 0.62), p[1] + 0.035, p[2] + 0.095]], 0.008, 4, K.trim); { const a = f.cab(0.93, 1); B.rbox(0, a[1] + sh.crown * 0.62 + 0.012, a[2], 0.035, 0.05, 0.12, 0.012, K.gloss, { seg: 1 }); } }
}

function pickupBed(B, f, spec) {
  const z0 = f.zR + 0.07, z1 = f.zRG - 0.04, w = f.halfW(f.aR) - f.wide - 0.12, y0 = 0.74, y1 = f.top(f.zR) - 0.02; void spec;
  B.grid(1, 6, (i, j) => [i ? w : -w, y0, lerp(z0, z1, j / 6)], K.trim, { ref: [0, 0, 0] });
  for (const [a, b] of [[[w, z0], [w, z1]], [[-w, z1], [-w, z0]], [[-w, z0], [w, z0]], [[w, z1], [-w, z1]]]) B.grid(4, 1, (i, j) => [lerp(a[0], b[0], i / 4), j ? y1 : y0, lerp(a[1], b[1], i / 4)], K.trim, { ref: [0, 0.95, (z0 + z1) / 2], inward: true });
  B.grid(8, 1, (i, j) => { const z = lerp(z0 - 0.06, z1 + 0.04, i / 8); return [j ? w : f.xSide(z, f.shoulder(z)) - 0.02, y1 + 0.022, z]; }, K.trim, { mirror: true, ref: [0, 0, 0] });
  B.grid(4, 1, (i, j) => [lerp(-w, w, i / 4), y1 + 0.022, j ? z0 : f.zR + 0.01], K.trim, { ref: [0, 0, 0] });
  B.tube([[w * 0.92, y1, z1 - 0.12], [w * 0.8, f.roofY - 0.1, z1 - 0.02], [-w * 0.8, f.roofY - 0.1, z1 - 0.02], [-w * 0.92, y1, z1 - 0.12]], 0.03, 8, K.trim);
}

/** Interior: assoalho, painel com instrumentos, console, bancos com encosto de cabeça, forros e retrovisor. */
export function interior(G, f, sh, spec, hi) {
  const B = G.body, y0 = sh.floor ?? f.yb + 0.05, zF = sh.front ?? Math.min(f.zWS + 0.14, f.aF - f.Ra - 0.015) /* floor, front, cush: cabine avançada (Kombi), com piso e bancos por cima das rodas */, zB = sh.bed ? f.zRG + 0.02 : Math.max(f.zRG - 0.05, f.zR + 0.1), wI = (z) => lerp(f.halfW(z) - 0.085, f.W / 2 - 0.44, sm(f.Ra + 0.16, f.Ra + 0.04, Math.abs(z - f.aR))), cowl = sh.cowl, inn = { inward: true, ref: [0, 0.7, (zF + zB) / 2] }, seatZ = f.zWS - (sh.two ? 0.75 : 0.98) - (sh.seats === 2 ? 0.05 : 0), cush = sh.cush ?? Math.max(f.yb + 0.2, Math.min(f.H - 1.02, cowl * 0.55)), dx = f.driverX;
  B.grid(2, 16, (i, j) => { const z = lerp(zB, zF, j / 16); return [lerp(-1, 1, i / 2) * wI(z), y0, z]; }, K.interior, { ref: [0, 0, 0] });
  const skin = (x, z) => { if (z > f.zRG + 0.02 || sh.bed) return f.top(z) - 0.01; const S = f.shoulder(z), xs = f.xSide(z, S), c = Math.min(1, (Math.abs(x) / xs) ** (1 / 0.58)); return S + (f.top(z) - S) * Math.sqrt(1 - c * c) - 0.022; }; // forração por baixo da lataria: desce junto com o canto do porta-malas
  const wall = (G2, s, za, zb) => { G2.grid(12, 3, (i, j) => { const z = lerp(za, zb, i / 12), x = wI(z) + [0, 0.012, -0.01, 0.03][j]; return [s * x, lerp(y0, skin(x, z), [0, 0.45, 0.62, 1][j]), z]; }, K.interior, inn); if (hi) { const z = lerp(za, zb, 0.5); G2.rbox(s * (wI(z) - 0.03), y0 + 0.36, z, 0.07, 0.04, 0.34, 0.015, K.accent, { seg: 1 }); G2.rbox(s * (wI(z) - 0.012), y0 + 0.17, z + 0.06, 0.03, 0.16, 0.42, 0.012, K.trim, { seg: 1 }); } };
  if (hi) { // batentes da porta: fecham o vão entre a lataria e o forro quando ela abre
    const yb = Math.max(y0, f.doorY ?? y0), ins = (t) => (t < 0.45 ? lerp(0, 0.012, t / 0.45) : t < 0.62 ? lerp(0.012, -0.01, (t - 0.45) / 0.17) : lerp(-0.01, 0.03, (t - 0.62) / 0.38)), xi = (z, y) => wI(z) + ins(clamp((y - y0) / (f.top(z) - 0.01 - y0), 0, 1)), mz = (f.zDF + f.zDR) / 2;
    for (const z of [f.zDF - 0.004, f.zDR + 0.004]) G.door.grid(1, 8, (i, j) => { const y = lerp(yb, f.top(z) - 0.012, j / 8); return [i ? xi(z, y) : f.xSide(z, y) - 0.003, y, z]; }, K.paint, { ref: [wI(z), 0.6, mz] });
    G.door.grid(8, 1, (i, j) => { const z = lerp(f.zDR, f.zDF, i / 8); return [j ? xi(z, yb) : f.xSide(z, yb) - 0.003, yb, z]; }, K.paint, { ref: [wI(mz), 5, mz] }); G.door.grid(8, 1, (i, j) => { const z = lerp(f.zDR, f.zDF, i / 8), y = f.top(z) - 0.012; return [j ? xi(z, y) - 0.004 : f.xSide(z, y) - 0.004, y + 0.003, z]; }, K.trim, { ref: [wI(mz), -5, mz] });
  }
  if (hi) { wall(G.door, 1, f.zDR, f.zDF); wall(B, -1, f.zDR, f.zDF); wall(B, 1, zB, f.zDR); wall(B, -1, zB, f.zDR); } else { wall(B, 1, zB, zF); wall(B, -1, zB, zF); }
  B.grid(2, 1, (i, j) => [lerp(-1, 1, i / 2) * (f.wallW ?? f.halfW(zF) - 0.02), j ? cowl - 0.02 : y0, zF], K.trim, inn); B.grid(12, 1, (i, j) => { const x = lerp(-1, 1, i / 12) * wI(zB); return [x, j ? skin(x, zB) : y0, zB]; }, K.interior, inn);
  // painel: seção curva extrudada
  const dw = wI(f.zWS) - 0.01, dz = seatZ + 0.78, sec = [[0.3, 0.012], [0.1, 0.03], [0.0, 0.012], [-0.035, -0.045], [0.0, -0.11], [-0.01, -0.24], [0.12, -0.32]];
  B.grid(8, sec.length - 1, (i, j) => { const x = lerp(-dw, dw, i / 8); return [x, cowl - 0.035 + sec[j][1] + (x > dx - 0.24 && x < dx + 0.24 ? 0.0 : -0.01), Math.min(dz + sec[j][0] + 0.05 * (x / dw) ** 2, f.dashZ ? f.dashZ(x) : 9)]; /* dashZ: o painel termina antes da base do para-brisa */ }, K.interior, { ref: [0, cowl - 0.2, dz + 0.3] });
  // quadro de instrumentos e tela central (em todos os níveis: são lidos em primeira pessoa)
  const cy = cowl - 0.035; B.rbox(dx, cy + 0.035, dz + 0.045, 0.36, 0.1, 0.13, 0.04, K.interior); f.cluster = [dx, cy + 0.034, dz - 0.034]; B.rbox(0, cy + 0.0, dz - 0.012, 0.25, 0.15, 0.025, 0.01, K.gloss, { seg: 1, rot: [-0.12, 0, 0] }); f.screen = [0, cy + 0.0, dz - 0.027];
  if (!hi) { for (const x of [dx, -dx]) { B.rbox(x, cush - 0.07, seatZ, 0.48, 0.15, 0.5, 0.05, K.interior, { seg: 1 }); B.rbox(x, cush + 0.27, seatZ - 0.3, 0.46, 0.62, 0.12, 0.05, K.interior, { seg: 1, rot: [-0.25, 0, 0] }); } return; }
  for (const x of [dw - 0.09, -(dw - 0.09), 0.17, -0.17]) B.lathe(x, cy - 0.035, dz - 0.045, [[0, 0.036], [-0.012, 0.04], [-0.014, 0.03], [-0.004, 0.004]], 14, K.gloss, { axis: 'z', kinds: [K.accent, K.chrome, K.trim] });
  if (!sh.two) { B.rbox(0, y0 + 0.13, seatZ + 0.26, 0.21, 0.27, 0.95, 0.05, K.interior); B.rbox(0, y0 + 0.31, seatZ - 0.08, 0.19, 0.08, 0.34, 0.03, K.accent); f.shifter = [0.0, y0 + 0.27, seatZ + 0.36]; } else f.shifter = [0.02, y0 + 0.05, seatZ + 0.42];
  // bancos
  const seat = (x, z, lean, w = 0.5) => { B.rbox(x, cush - 0.075, z + 0.03, w * 0.78, 0.13, 0.52, 0.05, K.accent); B.rbox(x + w * 0.43, cush - 0.05, z + 0.02, 0.09, 0.15, 0.5, 0.04, K.interior); B.rbox(x - w * 0.43, cush - 0.05, z + 0.02, 0.09, 0.15, 0.5, 0.04, K.interior); const r = [-lean, 0, 0], at = (h, o) => [cush + Math.cos(lean) * h, z - 0.25 - Math.sin(lean) * h + o]; let [y, zz] = at(0.3, 0); B.rbox(x, y, zz, w * 0.72, 0.6, 0.1, 0.045, K.accent, { rot: r }); [y, zz] = at(0.3, 0.02); B.rbox(x + w * 0.41, y, zz, 0.09, 0.52, 0.15, 0.04, K.interior, { rot: r }); B.rbox(x - w * 0.41, y, zz, 0.09, 0.52, 0.15, 0.04, K.interior, { rot: r }); [y, zz] = at(0.67, 0.01); B.rbox(x, y, zz, 0.25, 0.17, 0.09, 0.04, K.interior, { rot: r }); };
  const lean = spec.H < 1.35 ? 0.42 : spec.H > 1.65 ? 0.12 : 0.26; seat(dx, seatZ, lean); seat(-dx, seatZ, lean);
  if (sh.bench && seatZ - zB > (sh.bench.min ?? 1.05)) { const z = seatZ - sh.bench.dz, w = wI(z) * 2 - 0.1, h = sh.bench.h, r = [-sh.bench.lean, 0, 0], k = Math.sin(sh.bench.lean); B.rbox(0, cush - 0.06, z + 0.06, w, 0.15, 0.46, 0.05, K.interior); B.rbox(0, cush + h / 2 - 0.02, z - 0.19 - (k * h) / 2, w, h, 0.11, 0.045, K.interior, { rot: r }); for (const s of [1, -1]) { B.rbox(s * w * 0.25, cush + 0.012, z + 0.07, w * 0.4, 0.03, 0.36, 0.014, K.accent); B.rbox(s * w * 0.25, cush + h / 2, z - 0.135 - (k * h) / 2, w * 0.4, h * 0.74, 0.03, 0.014, K.accent, { rot: r }); } // banco traseiro inteiriço, sem encosto de cabeça
    const y = f.top(z) - 0.03, za = z - 0.30 - k * h, zb = zB + 0.02; if (za > zb + 0.1) B.grid(4, 1, (i, j) => { const zz = j ? zb : za; return [lerp(-1, 1, i / 4) * (wI(zz) + 0.04), y, zz]; }, K.interior, { ref: [0, 0, za] }); } // tampão do porta-malas
  else if (sh.seats > 2 && seatZ - zB > 1.15) for (const x of [dx, -dx]) seat(x, seatZ - 0.88, Math.min(0.3, lean), 0.52); if (sh.wins === 3 && !sh.boxy && seatZ - zB > 2.1) for (const x of [dx, -dx]) seat(x, seatZ - 1.7, 0.15, 0.5);
  // pedais, retrovisor, para-sóis
  const pz = seatZ + 0.88; for (const [x, w] of [[dx - 0.13, 0.05], [dx - 0.01, 0.075], [dx + 0.12, 0.06]]) B.rbox(x, y0 + 0.13, pz, w, 0.1, 0.014, 0.005, K.chrome, { rot: [0.5, 0, 0], seg: 1 });
  const m = f.cab(0, 0.86); B.rbox(0, m[1] - 0.01, m[2] - 0.0, 0.22, 0.06, 0.025, 0.012, K.gloss, { seg: 1 }); B.grid(1, 1, (i, j) => [(i - 0.5) * 0.2, m[1] - 0.01 + (j - 0.5) * 0.045, m[2] - 0.0135], K.mirror, { ref: [0, m[1], m[2]] });
  const rc = f.cab(0.5, 0.98); B.grid(4, 4, (i, j) => { const s = lerp(0.02, 0.98, j / 4), p = f.cab(s, 0.965); return [lerp(-1, 1, i / 4) * p[0] * 0.97, p[1] + sh.crown * 0.6 * (1 - (i / 2 - 1) ** 2) - 0.02, p[2]]; }, K.interior, { ref: [0, rc[1] + 5, 0] });
}
