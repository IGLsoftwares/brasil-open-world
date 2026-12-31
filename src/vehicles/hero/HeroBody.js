/**
 * HeroBody — monta uma carroceria realista a partir de uma ficha de desenho (ex.: gtr.js) e devolve
 * exatamente o mesmo contrato de CarBody.buildCarBody (grupos, pontos de encaixe, funções de medida),
 * então portas, bancos, painel, amassados, adesivos, oficina e física funcionam sem mudança.
 *
 * Ficha: { net(kit), glassNet(), roofPeak, side: {…}, details(ctx) } em metros, no tamanho real do carro.
 */
import * as THREE from 'three';
import { bed } from './Bed.js';
import { CarGeo, K } from '../CarGeo.js';
import { interior } from '../CarBody.js';
import { buildBay } from '../EngineBay.js';
import { rollCage, underbody } from '../RaceParts.js';
import { Net, arch, carve, lattice, coons, lerp, clamp, panel, seam, sheet, span, sweep } from './Surface.js';
import { heroKit, exhaustPoints } from './HeroKit.js';
import { FENDER_NET } from '../KitData.js';
const PI = Math.PI, MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1), sm = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
export { sm };

export function buildHero(spec, D, kit = {}, q = 2) {
  const hi = q === 2, mid = q > 0, net = new Net(D.net(kit.fenders > 2 ? { ...kit, fenders: FENDER_NET[kit.fenders] } : kit), D.crease), cab = new Net(D.cabin(), D.cabCrease), { W, H } = spec, wb = spec.wheelBase, aF = wb / 2, aR = -wb / 2, R = spec.wheelR, Ra = D.arch, [RaR, Rr] = D.rearArch || [Ra, R] /* caixa de roda traseira maior: [raio, altura do centro] */, I = net.I, J = net.J, gI = cab.I, gJ = cab.J, roofK = kit.roof === 1 ? K.carbon : kit.roof === 2 ? K.gloss : kit.roof === 3 ? K.paint2 : D.roofK ?? D.topK ?? K.paint;
  const lt = q === 1 && D.lite /* carro que circula no trânsito: nível médio mais leve */, ds = lt ? 1.0 : [0.8, 1.7, 3.1][q], dt = lt ? 0.52 : [0.45, 0.85, 1.75][q], L = new CarGeo(), DL = new CarGeo(), GL = new CarGeo(), DG = new CarGeo(); // L: metade esquerda
  const holes = [arch(net, aF, R, Ra), arch(net, aR, Rr, RaR)], c = { net, cab, spec, D, kit, q, hi, mid, L, DL, GL, DG, K, holes, seams: [], aF, aR, R, Ra, RaR, I, J };
  // ---- medidas usadas pelo resto do jogo
  const TM = net.T(3), zF = net.p(0, TM)[2], zR = net.p(I, TM)[2], sSide = (z) => net.sz(clamp(z, D.side.z1, D.side.z0), net.T(4)), cs = D.cabS;
  const f = { L: spec.L, W, H, wb, R, yb: net.p(net.sz(0, net.T(2)), 0)[1], zF, zR, aF, aR, Ra, RaR, Rr, yc: R, zWS: D.cowlZ, zRG: D.deckZ, zRF: 0, zRR: -1, zDF: D.door.z0, zDR: D.door.z1, doorY: D.door.y, roofY: H - 0.012, driverX: W * 0.2, Wf: 0.8, Wr: 0.86,
    halfW: (z) => net.p(sSide(z), TM)[0], top: (z) => (z > D.cowlZ ? c.hood(0, clamp((c.hood(0, 0)[2] - z) / (c.hood(0, 0)[2] - c.hood(0, 1)[2]), 0, 1))[1] : z < D.deckZ ? c.deck(0, 0.5)[1] : net.p(sSide(z), J)[1]), shoulder: (z) => net.p(sSide(z), net.T(6))[1], low: () => net.p(I / 2, net.T(1))[1],
    xSide: (z, y) => { const s = net.sz(z, TM); return net.p(s, net.ty(s, y))[0]; }, frontZ: (x, y) => { x = Math.abs(x); const [s, t] = net.loc('f', Math.min(x, D.xF), y); return net.p(s, t)[2]; }, rearZ: (x, y) => { x = Math.abs(x); const [s, t] = net.loc('r', Math.min(x, D.xR), y); return net.p(s, t)[2]; },
    cab: (s, t) => cab.p(lerp(cs.A1, cs.C0 + 0.4, s), t * gJ), flare: () => 0, warp: (x, y, z) => z, lowF: net.p(0, net.T(1))[1], lowR: net.p(I, net.T(1))[1] };
  c.f = f; if (hi && !D.fixedHood) c.HL = new CarGeo(); // metade esquerda do capô, que abre
  // ---- capô e tampa traseira: quatro bordas + linha central
  const h0 = { ...D.hood, s: net.S(D.hood.s) }, sB = net.sz(h0.zc, J), F1 = (u) => net.p(u * h0.s, J), hb = net.p(sB, J), sG = cab.sz(h0.zc + 0.02, 0);
  const Bk = (u) => { const g = cab.p(u * sG, 0), k = u ** 7; return [u === 0 ? 0 : lerp(g[0] * 1.01, hb[0], k), lerp(g[1] - 0.012, hb[1], k), lerp(g[2] + h0.gap, hb[2], k)]; }; // a borda de trás do capô acompanha a base do para-brisa
  c.hood = coons(F1, Bk, (v) => net.p(lerp(h0.s, sB, v), J), (v) => { const a = F1(0), b = Bk(0); return [0, lerp(a[1], b[1], v) + h0.crown * 4 * v * (1 - v), lerp(a[2], b[2], v)]; }, h0.relief);
  const d0 = { ...D.deck, sr: net.S(D.deck.sr) }, sD = net.sz(d0.z, J), dk = net.p(sD, J), gB = (s) => cab.p(s, 0), e6 = d0.hug ?? 6, e4 = d0.hug ?? 4 /* hug: a tampa acompanha o pé do vidro até mais perto do canto */, Fd = (u) => { const p = gB(lerp(gI, d0.s, u)); return [u === 1 ? dk[0] : lerp(p[0], dk[0], u ** e6), lerp(p[1] - 0.004, dk[1], u ** e4), lerp(p[2], dk[2], u ** e6)]; };
  c.deck = coons(Fd, (u) => net.p(lerp(I, d0.sr, u), J), (v) => net.p(lerp(sD, d0.sr, v), J), (v) => { const a = Fd(0), b = net.p(I, J); return [0, lerp(a[1], b[1], v) + (d0.crown || 0) * 4 * v * (1 - v), lerp(a[2], b[2], v)]; }, d0.relief);
  // ---- detalhes do modelo: abrem buracos (faróis, grade, lanternas) antes da lataria ser cortada
  D.details(c);
  // ---- lataria em volta do carro, com a porta separada no nível alto
  const lat = lattice(net, dt, Object.keys(D.crease?.t || {}).map(Number)), two = D.lower, sF = net.sz(aF, TM), sR = net.sz(aR, TM), [eF, eR] = two?.z ? two.z.map((z) => net.sz(z, TM)) : [sF, sR] /* two.z: onde a cor das pontas termina */, tS = (s) => (s < eF || s > eR ? two.y ? net.ty(s, two.y) : net.T(two.ends) : net.T(two.side)); // two.y: divisa em altura fixa
  // pintura em dois tons (D.lower): para-choques e parte de baixo em outro material, divididos por uma linha da própria chapa
  const cut = (G, a, b, lo = 0, hi2 = J) => { if (!two) return carve(G, net, a, b, lo, hi2, holes, K.paint, ds, lat, null, D.hood.pin ? [h0.s] : []); /* pin: a lataria ganha um vértice no canto do capô */ const l = typeof lo === 'function' ? lo : () => lo, m = (s) => Math.max(l(s), tS(s)), X = holes.filter((h) => h.arch).flatMap((h, i) => { const mid = i ? sR : sF, g = (s) => h.hi(s) - tS(s); return [net._solve(g, h.a + 1e-4, mid - 1e-4), net._solve(g, mid + 1e-4, h.b - 1e-4)]; }); if (two.z) X.push(eF - 2e-3, eF + 2e-3, eR - 2e-3, eR + 2e-3); X.sort((x, y) => x - y); /* onde o arco da roda cruza a divisa das cores */ carve(G, net, a, b, lo, m, holes, two.kind, ds, lat, two.col, X); carve(G, net, a, b, m, hi2, holes, K.paint, ds, lat, null, X); };
  const s0 = net.sz(D.door.z0, TM), s1 = net.sz(D.door.z1, TM), dLo = (s) => net.ty(s, D.door.y);
  if (hi) { cut(L, 0, s0); cut(L, s1, I); cut(L, s0, s1, 0, dLo); cut(DL, s0, s1, dLo, J); } else cut(L, 0, I);
  const topK = D.topK ?? K.paint, hoodK = kit.hood === 3 ? K.carbon : topK; /* topK: capô, teto e tampa em outra cor de fábrica */ const HF = D.midEngine ? L : c.HL || L; sheet(HF, c.hood, [3, 7, 16][q], [3, 8, 16][q], hoodK, h0.pin && hi ? { us: [...span(0, 1, 16), 0.955, 0.98, 0.993].sort((x, y) => x - y), vs: [...span(0, 1, 16), 0.007, 0.02, 0.04].sort((x, y) => x - y) } : {}); // com motor central, quem abre é a tampa de trás
  if (c.HL && D.midEngine) { const F0 = c.deck(0, 0), F2 = c.deck(0, 1), vz = (z) => clamp((F0[2] - z) / (F0[2] - F2[2]), 0, 1), w = (z) => c.deck(1, vz(z))[0]; c.bay = { z0: D.bayZ, z1: F2[2] + (D.deck.bay ?? 0.06), w, half: w(aR) - 0.05, top: (x, z) => c.deck(clamp(Math.abs(x) / w(z), 0, 1), vz(z))[1] }; f.hoodAt = [0, F0[1], F0[2]]; f.glassBay = D.glassBay !== false; } else if (c.HL) { const F0 = c.hood(0, 0), F2 = c.hood(0, 1), zc = (v) => clamp((F0[2] - v) / (F0[2] - F2[2]), 0, 1), w = (z) => c.hood(1, zc(z))[0]; c.bay = { z0: F2[2] + 0.03, z1: F0[2] - (D.hood.bay ?? 0.05), w, half: w(aF) - 0.05, top: (x, z) => c.hood(clamp(Math.abs(x) / w(z), 0, 1), zc(z))[1] }; if (D.hood.fit) { /* fit: a boca do cofre segue a borda curva do capô, ponto a ponto */ const at = (u, z) => { let a = 0, b = 1; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (c.hood(u, m)[2] > z) a = m; else b = m; } return c.hood(u, (a + b) / 2); }, w1 = (z) => at(1, z)[0]; c.bay.w = w1; c.bay.half = Math.min(c.bay.half, w1(c.bay.z0) - 0.02); c.bay.top = (x, z) => at(clamp(Math.abs(x) / w1(z), 0, 1), z)[1]; } f.hoodAt = [0, F2[1], F2[2]]; } if (D.bed) bed(c, sD, D.bed); /* picape: caçamba aberta no lugar da tampa */ else sheet((D.midEngine && c.HL) || L, c.deck, [2, 5, 9][q], [2, 4, 7][q], topK);
  // caixas de roda, bordas do arco e assoalho
  for (const [a0, R, Ra] of [[aF, f.R, f.Ra], [aR, Rr, RaR]]) {
    // o arco continua reto até embaixo, dos dois lados da roda
    const m = [6, 10, 20][q], n = m + 2, ang = (i) => PI * clamp((i - 1) / m, 0, 1), foot = (z) => net.p(net.sz(z, TM), 0)[1] + 0.003, yz = (r, i) => { const z = a0 - r * Math.cos(ang(i)); return [i === 0 || i === n ? foot(z) : Math.max(foot(z), R + r * Math.sin(ang(i))), z]; }, pt = (r, i) => { const [y, z] = yz(r, i); return [f.xSide(z, y), y, z]; };
    // archTop: para-lama baixo, menor que o arco — a borda pintada para no ombro em vez de passar por cima da lataria
    const edge = !D.archTop ? pt : (r, i) => { const [y0, z] = yz(r, i), t = (net.T(6) + net.T(7)) / 2, y = Math.min(y0, net.p(net.sz(z, t), t)[1] - 0.002); return [f.xSide(z, y), y, z]; };
    if (mid) { const al = D.archLip ?? 1, P = [[0.05 * al, -0.001], [0.036 * al, 0.003], [0.014 * al, 0.009], [0, 0.007], [-0.004, -0.004], [-0.004, -0.03]], C = P.map(([d]) => Array.from({ length: n + 1 }, (_, i) => edge(Ra + Math.max(-0.001, d), i))); L.grid(n, P.length - 1, (i, j) => { const p = C[j][i]; return [p[0] + P[j][1], p[1] - (j > 3 ? 0.004 * Math.sin(ang(i)) : 0), p[2] + (j > 3 ? 0.004 * Math.cos(ang(i)) : 0)]; }, D.archK ?? K.paint, { ref: [0, R, a0], nrm: (i, j) => { if (j > 1) return null; const [y, z] = yz(Ra + P[j][0], i), s = net.sz(z, TM); return net.n(s, net.ty(s, y)); } }); }
    const xi = W / 2 - 0.4; L.grid(n, 1, (i, j) => { const p = pt(Ra, i); return [j ? xi : p[0] - 0.012, p[1], p[2]]; }, K.trim, { ref: [W / 2 - 0.2, R, a0], inward: true }); if (mid) L.grid(n, 1, (i, j) => { const p = yz(Ra, i); return [xi, j ? Math.min(p[0], Math.max(R - 0.2, D.sillY + 0.01)) : p[0], p[1]]; }, K.trim, { ref: [0, R, a0] });
  }
  { const S = span(0, I, [10, 18, 30][q]); L.grid(S.length - 1, 2, (i, j) => { const p = net.p(S[i], 0); return [p[0] * (1 - j / 2), p[1] + 0.004 * j, p[2]]; }, K.trim, { ref: [0, 0.6, 0] }); }
  // ---- cabine: para-brisa, colunas, vidros laterais, vidro traseiro e teto
  const nt = [2, 3, 6][q], P = (G, S, lo, up, k, o, n = nt) => panel(G, cab, S, lo, up, n, k, o), sp = (a, b, k) => span(a, b, Math.max(1, Math.ceil((b - a) * ds * 0.8)), false, k);
  const win = D.window(cab, c), sW = sp(cs.A1, cs.C0, [cs.B0, ...(win.knots || [])]), wl = win.lo, wh = win.hi;
  P(GL, sp(0, cs.A0), 0.05, gJ - 0.06, K.glass); P(L, sp(0, cs.A0), gJ - 0.06, gJ, roofK, {}, 1); P(L, sp(0, cs.A0), 0, 0.05, K.gloss, {}, 1); P(L, sp(cs.A0, cs.A1), 0, gJ, D.pillarK ?? topK);
  if (hi) { P(DG, sp(cs.A1, cs.B0), wl, wh, K.glass); } // o vidro da porta esquerda abre junto com ela
  P(GL, sp(hi ? cs.B0 : cs.A1, cs.C0, win.knots), wl, wh, K.glass); if (hi) P(DL, sp(cs.A1, cs.B0), 0, wl, K.gloss, {}, 1); { const S = hi ? sp(cs.B0, cs.C0, win.knots) : sW, wb = win.band; if (!wb) P(L, S, 0, wl, K.gloss, {}, 1); else { const m = (s) => Math.min(wl(s), wb); P(L, S, 0, m, K.gloss, {}, 1); P(L, S, m, wl, K.paint, {}, 1); } } /* janela que fecha em curva: embaixo dela volta a lataria */ P(L, sW, wh, gJ, D.railK ?? roofK, {}, 1); P(L, sp(cs.C0, cs.C1), 0, gJ, D.pillarC ?? topK, {}, nt); P(GL, sp(cs.C1, gI), 0.1, gJ - 0.1, K.glass); P(L, sp(cs.C1, gI), gJ - 0.1, gJ, roofK, {}, 1); P(L, sp(cs.C1, gI), 0, 0.1, K.gloss, {}, 1);
  if (mid) { P(L, sp(cs.B0 - 0.09, cs.B0 + 0.12), wl, wh, K.gloss, { off: 0.0022 }, 3); const fr = (a, b, lo, up) => P(L, sp(a, b), lo, up, K.gloss, { off: 0.0018 }, 1); fr(0, cs.A0, gJ - 0.24, gJ - 0.06); fr(0, cs.A0, 0.05, 0.16); fr(cs.A0 - 0.09, cs.A0, 0.05, gJ - 0.06); fr(cs.C1, gI, gJ - 0.24, gJ - 0.1); fr(cs.C1, gI, 0.1, 0.22); fr(cs.C1, cs.C1 + 0.13, 0.1, gJ - 0.1); const e = win.frame; if (e) P(L, sW, (s) => wh(s) - Math.min(e, (wh(s) - wl(s)) * 0.5), wh, K.gloss, { off: 0.0016 }, 1); }
  c.roof = coons((u) => cab.p(u * cs.roofA, gJ), (u) => cab.p(lerp(gI, cs.roofC, u), gJ), (v) => cab.p(lerp(cs.roofA, cs.roofC, v), gJ), (v) => { const a = cab.p(0, gJ), b = cab.p(gI, gJ), [vk, yk] = D.roofPeak, B2 = (yk - a[1] - vk * (b[1] - a[1])) / (vk * vk - vk), A2 = b[1] - a[1] - B2; return [0, a[1] + A2 * v + B2 * v * v, lerp(a[2], b[2], v)]; });
  sheet(L, c.roof, [2, 5, 10][q], [3, 6, 12][q], roofK);
  // união lataria × vidros: base do para-brisa, friso da janela e pé da coluna traseira
  const gz = (z) => cab.sz(z, 0), rule = (G, a, b, n, k) => { const S = span(a, b, n), A = S.map((s) => net.p(s, J)), B = A.map((p) => cab.p(gz(p[2]), 0)); G.grid(n, 1, (i, j) => (j ? B[i] : A[i]), k, { ref: [0, 0, 0], nrm: k !== K.trim ? (i, j) => { const u = net.n(S[i], J), w = cab.n(gz(A[i][2]), 0), m = j ? 0.55 : 0; return [lerp(u[0], w[0], m), lerp(u[1], w[1], m), lerp(u[2], w[2], m)]; } : null }); };
  const sT = net.sz(cab.p(cs.C0 - 0.15, 0)[2], J); if (hi) { const a = net.sz(D.door.z0, J), b = net.sz(D.door.z1, J); rule(L, sB, a, 3, K.trim); rule(DL, a, b, 9, K.trim); rule(L, b, sT, 5, K.trim); } else rule(L, sB, sT, [3, 7, 14][q], K.trim); rule(L, sT, sD, [2, 4, 8][q], topK);
  { const n = [2, 6, 12][q], sEnd = sG; L.grid(n, 2, (i, j) => { const u = i / n, a = Bk(u), b = cab.p(u * sEnd, 0); return [lerp(a[0], b[0], j / 2), lerp(a[1], b[1], j / 2) - (j === 1 ? 0.016 : 0.003), lerp(a[2], b[2], j / 2)]; }, K.trim, { ref: [0, 0, 0] }); }
  if (mid) { const n = hi ? 26 : 10, pts = Array.from({ length: n + 1 }, (_, i) => [lerp(c.hoodFrom ?? h0.s, sB, i / n), J - 0.02]); seam(L, net, pts, 0.007, K.trim, 0.0014); } // fresta entre capô e para-lama
  if (mid) for (const [a, b, kc = K.paint] of [[0, h0.s], [sD, d0.sr, topK], [d0.sr, I]]) { const n = Math.max(4, Math.ceil((b - a) * ds * 1.5)); sweep(L, net, { pts: span(a, b, n).map((v) => [v, J]), open: true, noSnap: true }, [[-0.009, -0.0005], [0.009, -0.0005, kc]]); } // capa fina sobre as emendas: não deixa fresta aparecer
  if (hi) for (const s of c.seams) seam(s[4] || L, net, net.path(s[0], s[1], 0.03), s[2] || 0.006, s[3] ?? K.trim, 0.0022);
  // ---- peças da oficina, retrovisores e montagem das duas metades
  const B = new CarGeo(), G = { body: B, glass: new CarGeo(), door: DL, doorGlass: DG }; c.B = B; c.G = G; if (c.HL) { G.hood = new CarGeo(); G.hood.add(c.HL).add(c.HL, MIRROR); buildBay(B, f, c.bay); } heroKit(c); D.extras?.(c);
  B.add(L); B.add(L, MIRROR); if (DL.i.length) B.add(DL, MIRROR); G.glass.add(GL).add(GL, MIRROR); if (DG.i.length) G.glass.add(DG, MIRROR);
  const sh = { ...D.shape, cowl: D.beltY - 0.03, crown: 0.03, drop: 0.06 }, edge = (z) => net.p(sSide(z), J); if (mid) { const fi = { ...f, ...(D.midEngine ? { zRG: D.bayZ + 0.07 } : {}), halfW: (z) => Math.min(f.halfW(z), edge(z)[0] + (D.inW ?? 0.1)), top: (z) => Math.min(f.top(z), edge(z)[1] - 0.02) }; if (D.dashIn) { fi.wallW = edge(D.cowlZ)[0] - 0.06; fi.dashZ = (x) => { let a = 0, b = cs.B0; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (cab.p(m, 0)[0] < Math.abs(x)) a = m; else b = m; } return cab.p(a, 0)[2] - 0.02; }; } /* dashIn: bico baixo, painel e parede de fogo ficam por dentro do vidro */ interior(G, fi, sh, spec, hi); Object.assign(f, { cluster: fi.cluster, screen: fi.screen, shifter: fi.shifter }); } // o interior cabe dentro da cabine
  if (!hi) { delete G.door; delete G.doorGlass; }
  if (hi) underbody(B, { ...f, low: () => f.yb }, { drive: spec.drive, rear: D.midEngine, electric: kit.ev, floor: kit.floor, tips: exhaustPoints(c), side: kit.exhaustTip === 12 || (D.ownTips && !kit.exhaustTip) ? 2 : kit.exhaustTip === 4 || kit.exhaustTip === 11, big: kit.exhaustTip === 5 || kit.exhaustTip === 6 ? 2 : 1 });
  const cage = kit.rollcage || D.cage; if (cage && mid) rollCage(B, { ...f, top: (z) => Math.min(f.top(z), D.beltY) }, f.zWS - 0.98 - (sh.seats === 2 ? 0.05 : 0), cage, kit.cage, hi);
  const seatZ = f.zWS - 0.98 - (sh.seats === 2 ? 0.05 : 0), cush = Math.max(f.yb + 0.2, Math.min(H - 1.02, sh.cowl * 0.55)), lean = H < 1.38 ? 0.42 : 0.26;
  return { groups: G, f, shape: sh, hero: true, points: { seat: [f.driverX, cush, seatZ], lean, headroom: H < 1.2 ? H - 0.05 - cush : 0, wheel: [f.driverX, Math.min(sh.cowl, cush + 0.5), seatZ + 0.5], wheelTilt: 0.42, wheelR: 0.178, pedals: [f.driverX, f.yb + 0.12, seatZ + 0.87], door: [f.xSide(f.zDF, 0.6), 0.6, f.zDF], doorOut: [W / 2 + 0.62, 0, lerp(f.zDF, f.zDR, 0.55)], belt: sh.cowl, exhaust: exhaustPoints(c), hoodZ: [f.zWS, zF], roof: [f.roofY, 0.1, -1] } };
}
