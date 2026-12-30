/**
 * Regions — as terras em volta da cidade: serra com túnel, autódromo, aeroporto, deserto com dunas,
 * ponte sobre a baía e as estradas que ligam tudo ao anel rodoviário.
 *
 * Só dados e matemática (sem Three.js): traçados com altura própria, relevo, piso, muretas, locais e
 * objetos. RegionMeshes transforma isso em malhas; física, GPS, mapa e corridas usam os mesmos números.
 */
import { smoothstep, fbm, clamp, hash2, mulberry32 } from '../core/MathUtils.js';
import { WEST_ROADS, WEST_PADS, WEST_FLAT, WEST_ZONES, WEST_LABELS, islandAt, populateWest, drawWest, drawWestTop } from './West.js';

const STEP = 5;
/** Traçados: pontos [x, z, altura?]. kind: normal | ponte | tunel (por trecho, em metros). */
const DEFS = [
  { id: 'circuito', name: 'Autódromo da WiseTech', w: 14, surf: 'pista', closed: true, kerb: true, pts: [[760, 6], [760, -80], [760, -200], [760, -320], [760, -420], [760, -438], [760, -494.5], [760, -551], [760, -569], [762.9, -591], [771.4, -611.5], [784.9, -629.1], [802.5, -642.6], [823, -651.1], [845, -654], [863, -654], [937.8, -654], [1012.5, -654], [1087.3, -654], [1162, -654], [1180, -654], [1203, -649.4], [1222.4, -636.4], [1235.4, -617], [1240, -594], [1240, -576], [1240, -551], [1240, -533], [1235.8, -512], [1223.9, -494.1], [1206, -482.2], [1185, -478], [1167, -478], [1143.9, -478], [1125.9, -478], [1107.2, -481], [1090.3, -489.6], [1077.1, -503.1], [1065, -520], [1052.9, -536.9], [1039.7, -550.4], [1022.8, -559], [1004.1, -562], [992.1, -562], [980, -562], [959, -557.8], [941.1, -545.9], [929.2, -528], [925, -507], [925, -491.5], [925, -476], [929, -456.1], [940.2, -439.2], [957.1, -428], [977, -424], [995, -424], [1064.5, -424], [1134, -424], [1152, -424], [1175.3, -420.9], [1197, -411.9], [1215.6, -397.6], [1229.9, -379], [1238.9, -357.3], [1242, -334], [1242, -316], [1242, -238.7], [1242, -161.3], [1242, -84], [1242, -66], [1237.9, -45.3], [1226.2, -27.8], [1208.7, -16.1], [1188, -12], [1184, -12], [1163.3, -16.1], [1145.8, -27.8], [1134.1, -45.3], [1130, -66], [1130, -84], [1130, -159], [1130, -234], [1130, -252], [1126.6, -273.6], [1116.6, -293.1], [1101.1, -308.6], [1081.6, -318.6], [1060, -322], [1044, -322], [1028, -322], [1005, -317.4], [985.6, -304.4], [972.6, -285], [968, -262], [968, -242], [968, -222.1], [964.3, -201.4], [953.7, -183.2], [942.1, -169.5], [925.9, -150.5], [914.3, -136.8], [903.7, -118.6], [900, -97.9], [900, -92], [905.1, -73], [919, -59.1], [938, -54], [956, -54], [1019, -54], [1037, -54], [1061, -47.6], [1078.6, -30], [1085, -6], [1085, -5.1], [1078.4, 19.2], [1060.4, 36.8], [1035.9, 42.9], [973, 41.4], [910, 40], [812, 48], [774, 38]] },
  { id: 'acessoAutodromo', name: 'Alameda dos Boxes', w: 11, surf: 'asfalto', pts: [[628, 0], [664, 0], [700, 0], [734, 0], [756, -4]] },
  { id: 'acessoDrift', name: 'Pátio de Drift', w: 11, surf: 'asfalto', pts: [[762, -262], [784, -270], [812, -274]] },
  { id: 'acessoAero', name: 'Estrada do Aeroporto', w: 12, surf: 'asfalto', lamps: true, pts: [[0, -628], [0, -700], [0, -790], [-6, -880], [-26, -948], [-60, -972]] },
  { id: 'serra', name: 'Estrada da Serra Azul', w: 10.5, surf: 'asfalto', rail: true, pts: [[-628, -520, 0], [-680, -522, 0], [-742, -548, 3], [-792, -606, 9], [-786, -676, 16], [-724, -724, 23], [-696, -790, 30], [-742, -846, 37], [-822, -836, 44], [-882, -780, 51], [-950, -760, 58], [-1002, -808, 65], [-988, -884, 72], [-918, -930, 79], [-880, -1000, 86], [-926, -1070, 93], [-1010, -1086, 99], [-1090, -1050, 104], [-1150, -986, 106], [-1186, -900, 102], [-1196, -800, 92], [-1190, -690, 78], [-1150, -590, 62], [-1070, -530, 46], [-980, -512, 31], [-900, -470, 17], [-840, -412, 7], [-770, -372, 1], [-700, -340, 0], [-628, -300, 0]], prof: [[0, 0], [90, 0], [1380, 106], [1500, 106], [2320, 0], [2500, 0]], tunnel: [1690, 1900] },
  { id: 'ponte', name: 'Ponte da Baía', w: 15, surf: 'asfalto', rail: true, lamps: true, pts: [[620, 484, 0], [622, 520, 0.6], [640, 580, 4], [692, 644, 11], [776, 684, 17], [880, 696, 20], [984, 684, 17], [1064, 640, 11], [1112, 576, 4], [1126, 512, 0.6], [1126, 462, 0]], bridge: [30, 760] },
  { id: 'deserto', name: 'Rota das Dunas', w: 9, follow: [[1126, 440], [768, 296]], surf: 'terra', closed: true, pts: [[1126, 440], [1070, 392], [990, 398], [916, 428], [836, 408], [776, 352], [768, 282], [822, 222], [900, 236], [968, 196], [1040, 156], [1130, 170], [1206, 224], [1222, 310], [1190, 396]] },
  { id: 'acessoDrag', name: 'Estrada do Dragódromo', w: 11, surf: 'asfalto', lamps: true, pts: [[0, -744], [36, -750], [76, -758], [118, -760]] },
  { id: 'acessoDeserto', name: 'Estrada do Deserto', w: 10, surf: 'asfalto', pts: [[628, 288], [680, 290], [730, 294], [768, 296]] },
  ...WEST_ROADS,
];

const cat = (a, b, c, d, t) => { const t2 = t * t, t3 = t2 * t; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3); };
function sample(D) {
  const P = D.pts, n = P.length, at = (i) => (D.closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)]), raw = []; for (let i = 0; i < (D.closed ? n : n - 1); i++) { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], L = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.ceil(L / 1.2); for (let j = 0; j < k; j++) { const t = j / k; raw.push([cat(a[0], b[0], c[0], d[0], t), cat(a[1], b[1], c[1], d[1], t), cat(a[2] || 0, b[2] || 0, c[2] || 0, d[2] || 0, t)]); } } raw.push(D.closed ? raw[0] : [P[n - 1][0], P[n - 1][1], P[n - 1][2] || 0]);
  const q = [[...raw[0], 0]]; let acc = 0, need = STEP; for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); while (acc + L >= need) { const t = (need - acc) / L; q.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.max(0, a[2] + (b[2] - a[2]) * t), need]); need += STEP; } acc += L; } if (!D.closed && acc - q[q.length - 1][3] > 0.5) q.push([...raw[raw.length - 1], acc]); else if (D.closed && acc - q[q.length - 1][3] < STEP * 0.4) q.pop();
  if (D.prof) { const f = (s) => { const P2 = D.prof; let i = 1; while (i < P2.length - 1 && s > P2[i][0]) i++; const a = P2[i - 1], b = P2[i]; return a[1] + (b[1] - a[1]) * clamp((s - a[0]) / (b[0] - a[0]), 0, 1); }; for (const p of q) { let v = 0; for (let k = -8; k <= 8; k++) v += f(p[3] + k * 8); p[2] = v / 17; } } // perfil de altura suavizado
  const m = q.length, pt = (i) => (D.closed ? q[(i + m) % m] : q[clamp(i, 0, m - 1)]), pts = q.map((p, i) => { const a = pt(i - 1), b = pt(i + 1), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: p[0], z: p[1], y: p[2], s: p[3], dx: (b[0] - a[0]) / L, dz: (b[1] - a[1]) / L, k: 0 }; });
  pts.forEach((p, i) => { const a = D.closed ? pts[(i - 3 + m) % m] : pts[Math.max(0, i - 3)], b = D.closed ? pts[(i + 3) % m] : pts[Math.min(m - 1, i + 3)]; p.k = Math.asin(clamp(a.dx * b.dz - a.dz * b.dx, -1, 1)) / (STEP * 6); p.bridge = !!D.bridge && p.s > D.bridge[0] && p.s < D.bridge[1]; p.tunnel = !!D.tunnel && p.s > D.tunnel[0] && p.s < D.tunnel[1]; }); return { ...D, pts, length: acc };
}
export const ROADS = DEFS.map(sample);
export const roadById = (id) => ROADS.find((r) => r.id === id);

/** Áreas planas (pátios, pista de pouso). surf: piso onde se dirige. */
export const PADS = [
  { id: 'pista', x0: -560, x1: 420, z0: -1123, z1: -1077, surf: 'pista' }, { id: 'patio', x0: -230, x1: 130, z0: -1050, z1: -962, surf: 'concreto' }, { id: 'taxi1', x0: -180, x1: -156, z0: -1078, z1: -1049, surf: 'asfalto' }, 
  { id: 'drift', x0: 806, x1: 896, z0: -404, z1: -216, surf: 'asfalto' }, { id: 'paddock', x0: 676, x1: 738, z0: 8, z1: 66, surf: 'asfalto' }, { id: 'boxes', x0: 690, x1: 751, z0: -330, z1: -10, surf: 'concreto' }, { id: 'mirante', x0: -1184, x1: -1156, z0: -1024, z1: -996, surf: 'asfalto', y: 106 },
  // dragódromo: pátio, reta preparada (cola de pista), área de frenagem, caixa de areia e pista de retorno
  { id: 'dragBox', x0: 112, x1: 200, z0: -786, z1: -734, surf: 'concreto' }, { id: 'drag', x0: 200, x1: 1060, z0: -768.5, z1: -751.5, surf: 'arrancada', mesh: 'pista', tint: 0x8d8f92 }, { id: 'dragFreio', x0: 1060, x1: 1570, z0: -768.5, z1: -751.5, surf: 'pista' }, { id: 'dragAreia', x0: 1570, x1: 1650, z0: -768.5, z1: -751.5, surf: 'areia', mesh: 'terra', tint: 0xe7cf9a },
  { id: 'dragRetorno', x0: 200, x1: 1570, z0: -744, z1: -736, surf: 'asfalto' }, { id: 'dragVolta', x0: 1132, x1: 1170, z0: -751.5, z1: -744, surf: 'asfalto' }, { id: 'dragVolta2', x0: 1532, x1: 1570, z0: -751.5, z1: -744, surf: 'asfalto' },
  { id: 'dragVagas', x0: 112, x1: 234, z0: -734, z1: -692, surf: 'asfalto' }, // estacionamento: aberto para o pátio dos carros
  { id: 'dragPosto', x0: 44, x1: 112, z0: -804, z1: -758, surf: 'concreto', late: true }, // posto: encosta na estrada e no pátio da arrancada
  ...WEST_PADS,
];
/** Medidas do dragódromo: as duas raias seguem para +X. line = linha de largada (bico do carro). */
export const DRAG = { z: -760, x: 230, line: 232.4, lane: 4, tree: 243, half: 201.2, full: 402.3, long: 804.7, board: 700, board2: 1100, end: 1650, park: { x0: 121, cols: 38, w: 2.7, d: 5.2, rows: [[-727, 1], [-716.6, -1], [-709.2, 1], [-698.8, -1]] } };
/** Terreno que passa da borda leste do mapa, só na faixa do dragódromo: a pista não cabia nos 2,6 km. */
export const EAST = { x1: 1700, z0: -1100, z1: -500 };
/** Boxes do autódromo: pista de serviço paralela à reta e as oito vagas das equipes. */
export const PIT = { x0: 721, x1: 748.4, z0: -300, z1: -8, box: (i) => ({ x: 729, z: -50 - i * 25 }), path: [[784, 41], [768, 24], [757, 6], [747, -14], [742, -36], [741, -60], [741, -232], [743, -246], [749, -262], [756, -284], [760, -312], [760, -340]] };
const padById = (id) => PADS.find((p) => p.id === id);
const FLAT = [[90, 1672, -808, -704, 60], [-660, 500, -1210, -940, 70], [666, 1256, -676, 84, 60], [-60, 60, -960, -640, 60], WEST_FLAT];

// ------------------------------------------------------------------ índice espacial das estradas
const CELL = 40, index = new Map(), key = (i, j) => i * 4096 + j;
ROADS.forEach((r) => { r.pts.forEach((p, i) => { const q = r.pts[i + 1] || (r.closed ? r.pts[0] : null); if (!q) return; const k = key(Math.floor((p.x + 1400) / CELL), Math.floor((p.z + 1400) / CELL)); let a = index.get(k); if (!a) index.set(k, (a = [])); a.push(r, i); }); });
const HIT = { road: null, d: 0, lat: 0, y: 0, s: 0, i: 0, t: 0, p: null };
/** Trecho de estrada mais próximo de (x, z), até `reach` metros do eixo. O objeto devolvido é reutilizado. */
export function roadAt(x, z, reach = 16, skip = null) {
  if (x > -610 && x < 610 && z > -610 && z < 500) return null; const n = Math.ceil((reach + STEP) / CELL), ci = Math.floor((x + 1400) / CELL), cj = Math.floor((z + 1400) / CELL); let bd = reach * reach, hit = false;
  for (let a = ci - n; a <= ci + n; a++) for (let b = cj - n; b <= cj + n; b++) { const L = index.get(key(a, b)); if (!L) continue; for (let k = 0; k < L.length; k += 2) { const r = L[k], i = L[k + 1], p = r.pts[i], q = r.pts[i + 1] || r.pts[0], ux = q.x - p.x, uz = q.z - p.z, LL = ux * ux + uz * uz || 1; if (skip && skip(p)) continue; const t = clamp(((x - p.x) * ux + (z - p.z) * uz) / LL, 0, 1), ex = x - p.x - ux * t, ez = z - p.z - uz * t, d = ex * ex + ez * ez; if (d < bd) { bd = d; hit = true; HIT.road = r; HIT.i = i; HIT.t = t; HIT.p = p; HIT.y = p.y + (q.y - p.y) * t; HIT.s = p.s + STEP * t; HIT.lat = ex * p.dz - ez * p.dx; } } }
  if (!hit) return null; HIT.d = Math.sqrt(bd); return HIT;
}
export function padAt(x, z) { if (x > -610 && x < 610 && z > -610) return null; for (const p of PADS) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1) return p; return null; }

// ------------------------------------------------------------------ relevo
const SERRA = roadById('serra').pts.filter((p, i) => i % 7 === 0), TUN = roadById('serra').pts.find((p) => p.s >= 1795);
const inRect = (x, z, x0, x1, z0, z1, f) => smoothstep(-f, 0, Math.min(x - x0, x1 - x, z - z0, z1 - z));
export const desertK = (x, z) => inRect(x, z, 690, 1400, 100, 470, 60); export const serraK = (x, z) => inRect(x, z, -1400, -700, -1400, -460, 120);
/** Relevo natural das regiões, sobre a altura base da zona rural. */
export function naturalHeight(x, z, base) {
  let h = base; const s = serraK(x, z); if (s > 0) { // a montanha acompanha a altura da estrada (média pela distância) e cresce longe dela
    let w = 0, y = 0, near = 1e9; for (const p of SERRA) { const q = (p.x - x) ** 2 + (p.z - z) ** 2, k = 1 / (q + 700) ** 1.5; w += k; y += p.y * k; if (q < near) near = q; } const r = 1 - Math.abs(fbm(x * 0.006, z * 0.006, 4, 21) * 2 - 1), far = smoothstep(14, 150, Math.sqrt(near)), b = 40 * Math.exp(-((x - TUN.x) ** 2 + (z - TUN.z) ** 2) / 9800); h = h * (1 - s) + s * (y / w + far * (r * 62 - 22) + (fbm(x * 0.03, z * 0.03, 2, 4) - 0.5) * 7 * far + b); }
  const d = desertK(x, z); if (d > 0) { const w = Math.sin((x * 0.8 + z * 0.35) * 0.03 + fbm(x * 0.008, z * 0.008, 2, 5) * 6); h = h * (1 - d) + d * ((0.5 + 0.5 * w) ** 1.6 * 9 * (0.5 + fbm(x * 0.005, z * 0.005, 2, 8)) + 0.5); }
  for (const [x0, x1, z0, z1, e] of FLAT) { const k = inRect(x, z, x0, x1, z0, z1, e); if (k > 0) h *= 1 - k; } return h;
}
// trilhas de terra acompanham o relevo (suavizado) e nivelam nas junções com outras vias
for (const r of ROADS) if (r.follow) { const n = r.pts.length, h = r.pts.map((p) => naturalHeight(p.x, p.z, 0)); r.pts.forEach((p, i) => { let v = 0, w = 0; for (let k = -7; k <= 7; k++) { const j = r.closed ? (i + k + n) % n : clamp(i + k, 0, n - 1), g = 8 - Math.abs(k); v += h[j] * g; w += g; } p.y = v / w; for (const [x, z] of r.follow) p.y *= smoothstep(14, 85, Math.hypot(p.x - x, p.z - z)); }); }
/** Altura da malha: o terreno se molda às estradas (corte e aterro). */
/** Oásis do deserto: água rasa em uma cova suave. */
export const OASIS = { x: 1000, z: 238, r: 17, y: 0.02 };
export function shapedHeight(x, z, base) {
  let h = naturalHeight(x, z, base); const oq = Math.hypot(x - OASIS.x, z - OASIS.z); if (oq < OASIS.r + 24) { const k = smoothstep(OASIS.r * 0.6, OASIS.r + 24, oq); h = -0.5 * (1 - k) + Math.max(h, 1.3) * k; } for (const p of PADS) if (!p.y && x > p.x0 - 9 && x < p.x1 + 9 && z > p.z0 - 9 && z < p.z1 + 9) h = Math.min(h, -0.14); const pad = padById('mirante'), pk = inRect(x, z, pad.x0, pad.x1, pad.z0, pad.z1, 26); if (pk > 0) h = h * (1 - pk) + (pad.y - 0.12) * pk; const r = roadAt(x, z, 95, (p) => p.bridge || p.tunnel); if (!r) return h; const inner = r.road.w / 2 + 6, fall = 14 + Math.abs(h - r.y) * 1.25; if (r.d > inner + fall) return h; const k = smoothstep(inner, inner + fall, r.d); return (r.y - 0.22) * (1 - k) + h * k;
}

/** Piso das regiões (ou null). */
export function regionSurface(x, z) {
  const r = roadAt(x, z, 12); if (r) { const e = r.road.w / 2; if (r.d < e) return r.road.kerb && r.d > e - 1.1 && Math.abs(r.p.k) > 0.006 ? 'zebra' : r.road.surf; if (r.road.kerb && r.d < e + 1.1 && Math.abs(r.p.k) > 0.006) return 'zebra'; } const p = padAt(x, z); if (p) return p.surf; if (x > 610 && desertK(x, z) > 0.5) return 'areia'; return null;
}
/** Altura do piso pavimentado sobre a malha (ou null). grid = altura do terreno ali. */
export function regionGround(x, z, grid) {
  const isle = islandAt(x, z); if (isle !== null) return isle;
  const r = roadAt(x, z, 11); if (r) { const e = r.road.w / 2, y = r.y + 0.03; if (r.d <= e + (r.p.tunnel || r.p.bridge ? 1.2 : 0)) return y; if (r.d < e + 2.4 && !r.p.bridge) { const k = (r.d - e) / 2.4; return y * (1 - k) + grid * k; } } const p = padAt(x, z); return p ? (p.y || 0) + 0.02 : grid;
}
/** Piso acrescentado depois (late): quem sorteia plantas pula só o que cairia nele, sem mudar o resto do sorteio. */
export const onLatePad = (x, z, m = 1.5) => PADS.some((p) => p.late && x > p.x0 - m && x < p.x1 + m && z > p.z0 - m && z < p.z1 + m);
/** Livre para árvores e objetos soltos? */
const LATE = new Set(ROADS.filter((r) => r.late).flatMap((r) => r.pts)), isLate = (p) => LATE.has(p);
export function regionFree(x, z, m = 5) { if (x > -600 && x < 600 && z > -600) return true; const r = roadAt(x, z, 26, isLate); if (r && r.d < r.road.w / 2 + m) return false; for (const p of PADS) if (!p.late && x > p.x0 - m && x < p.x1 + m && z > p.z0 - m && z < p.z1 + m) return false; if (x > 676 && z > -690 && z < 74) { const k = roadAt(x, z, 34, isLate); if (k && k.d < 16) return false; } if (x > 100 && x < 1664 && z > -800 && z < -706) return false; return !(x > -620 && x < 470 && z > -1160 && z < -880) && !(x > 668 && x < 756 && z > -340 && z < 70); }

const ZONES = [...WEST_ZONES, ['Dragódromo da WiseTech', 44, 1690, -806, -686], ['Autódromo da WiseTech', 660, 1270, -680, 90], ['Aeroporto da Baía', -640, 480, -1200, -870], ['Serra Azul', -1300, -690, -1300, -440], ['Deserto das Dunas', 690, 1300, 100, 487], ['Ponte da Baía', 610, 1200, 487, 740]];
export const LABELS = [...WEST_LABELS, ['Dragódromo da WiseTech', 640, -690], ['Autódromo da WiseTech', 1020, -128], ['Aeroporto da Baía', -60, -1150], ['Serra Azul', -960, -990], ['Deserto das Dunas', 990, 300], ['Ponte da Baía', 880, 740]];
/** Nome do lugar: região e, se estiver numa estrada, o nome dela. */
export function placeAt(x, z) { const r = roadAt(x, z, 10); let zone = null; for (const [n, x0, x1, z0, z1] of ZONES) if (x > x0 && x < x1 && z > z0 && z < z1) { zone = n; break; } if (!r && !zone) return null; return { zone, road: r && r.d < r.road.w / 2 + 1 ? r.road.name : null }; }
export function inTunnel(x, z) { const r = roadAt(x, z, 7); return !!r && r.p.tunnel; }

/** Desenha as regiões no mapa. */
export function drawMap(g, w2c, S) {
  const R = (x0, z0, x1, z1, c) => { const [a, b] = w2c(x0, z0); g.fillStyle = c; g.fillRect(a, b, (x1 - x0) * S, (z1 - z0) * S); }; const soft = (x, z, r, c) => { const [a, b] = w2c(x, z), gr = g.createRadialGradient(a, b, r * S * 0.2, a, b, r * S); gr.addColorStop(0, c); gr.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr; g.fillRect(a - r * S, b - r * S, r * 2 * S, r * 2 * S); };
  g.save(); g.beginPath(); g.rect(...w2c(-1300, -1300), 2600 * S, 1788 * S); g.clip(); soft(-1000, -920, 380, 'rgba(128,122,104,.95)'); soft(990, 300, 340, 'rgba(204,170,112,1)'); { const [a, b] = w2c(OASIS.x, OASIS.z); g.fillStyle = '#3f8ea0'; g.beginPath(); g.arc(a, b, (OASIS.r + 3) * S, 0, 6.29); g.fill(); } g.restore(); drawWest(R); for (const p of PADS) R(p.x0, p.z0, p.x1, p.z1, p.surf === 'pista' || p.surf === 'arrancada' ? '#2a2e31' : p.surf === 'areia' ? '#cdb27a' : p.tint ? '#bdb5a4' : '#6d716e'); drawWestTop(R);
  for (const r of ROADS) { const line = (w, c) => { g.beginPath(); r.pts.forEach((p, i) => { const [a, b] = w2c(p.x, p.z); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); if (r.closed) g.closePath(); g.lineWidth = w * S; g.strokeStyle = c; g.lineJoin = g.lineCap = 'round'; g.stroke(); }; if (r.plain) { line(r.w, '#bdb5a4'); continue; } line(r.w + 7, 'rgba(20,24,26,.6)'); line(r.w + 3, r.surf === 'terra' ? '#b98d5a' : r.surf === 'pista' ? '#f0efe9' : '#e2c04c'); }
}

/** Muretas, guarda-corpos e paredes do túnel como colisores; devolve também os trechos para desenhar. */
function barriers() {
  const cols = [], rails = []; const run = (r, side, from, to, off, h, kind) => { let cur = null; for (let i = 0; i < r.pts.length; i++) { const p = r.pts[i]; if (!(p.s >= from && p.s <= to)) { cur = null; continue; } const o = side * (r.w / 2 + off), q = { x: p.x + p.dz * o, z: p.z - p.dx * o, y: p.y }; if (!cur) { cur = { kind, pts: [] }; rails.push(cur); } const a = cur.pts[cur.pts.length - 1]; if (a) cols.push({ type: 'seg', ax: a.x, az: a.z, bx: q.x, bz: q.z, r: 0.18, h: Math.max(a.y, q.y) + h, y0: Math.min(a.y, q.y) - 1.5 }); cur.pts.push(q); } };
  const S = roadById('serra'), B = roadById('ponte'); for (const s of [1, -1]) { run(B, s, B.bridge[0] - 8, B.bridge[1] + 8, 0.35, 1.05, 'ponte'); run(S, s, S.tunnel[0] - 2, S.tunnel[1] + 2, 0.75, 6, 'tunel'); }
  // na serra só há guard-rail no lado do barranco
  for (const s of [1, -1]) { let a = null; const flush = (i) => { if (a !== null && i - a > 4) run(S, s, S.pts[a].s, S.pts[i].s, 0.9, 0.85, 'rail'); a = null; }; S.pts.forEach((p, i) => { const x = p.x + p.dz * s * 32, z = p.z - p.dx * s * 32, drop = p.y - naturalHeight(x, z, 0), pad = padById('mirante'), open = p.x > pad.x0 - 14 && p.x < pad.x1 + 14 && p.z > pad.z0 - 14 && p.z < pad.z1 + 14; if (drop > 3.5 && p.y > 4 && !p.tunnel && !open) { if (a === null) a = i; } else flush(i); }); flush(S.pts.length - 1); }
  // autódromo: muro dos boxes e pneus nas saídas de curva
  const C = roadById('circuito'); const L = C.length; run(C, 1, 40, 250, 4.5, 1, 'muro'); run(C, 1, 290, 420, 4.5, 1, 'muro'); for (let i = 0; i < C.pts.length; i++) { const p = C.pts[i]; if (Math.abs(p.k) > 0.017 && p.s > 470 && p.s < L - 30) { const s = p.k > 0 ? 1 : -1, o = s * (C.w / 2 + 11), x = p.x + p.dz * o, z = p.z - p.dx * o; if (!roadClose(C, x, z, i)) { rails.push({ kind: 'pneus', pts: [{ x, z, y: 0 }] }); cols.push({ type: 'circle', x, z, r: 1.5, h: 1.3 }); } } }
  // dragódromo: muros dos dois lados (abertos no pátio e na volta) e pneus no fim da areia
  const wall = (z, x0, x1) => { const pts = []; for (let x = x0; x <= x1 + 0.1; x += (x1 - x0) / Math.ceil((x1 - x0) / 20)) pts.push({ x, z, y: 0 }); rails.push({ kind: 'muro', pts }); for (let i = 1; i < pts.length; i++) cols.push({ type: 'seg', ax: pts[i - 1].x, az: z, bx: pts[i].x, bz: z, r: 0.18, h: 1, y0: -1.5 }); }; wall(-769.2, 226, DRAG.end); wall(-750.8, 226, 1130); wall(-750.8, 1172, 1530); wall(-750.8, 1572, DRAG.end); for (let z = -767; z <= -753; z += 2.8) { rails.push({ kind: 'pneus', pts: [{ x: DRAG.end + 2, z, y: 0 }] }); cols.push({ type: 'circle', x: DRAG.end + 2, z, r: 1.5, h: 1.3 }); }
  return { cols, rails };
}
const roadClose = (r, x, z, me) => r.pts.some((p, i) => Math.abs(i - me) > 6 && Math.hypot(p.x - x, p.z - z) < r.w / 2 + 3);

/** Luz e estacionamento do dragódromo. Os postes ficam dos dois lados, intercalados: a pista inteira recebe luz, sem trecho escuro. */
function dragLights(L, h, sign) {
  const { x: X, park: P } = DRAG, z = DRAG.z; for (let i = 0; i < 25; i++) { L.lamps.push({ x: 236 + i * 55, z: z - 10.6, dir: [0, 1], tall: true, white: 0.5 }); const x = 263.5 + i * 55; if (i < 24 && (x < 1128 || x > 1174) && (x < 1528 || x > 1574)) L.lamps.push({ x, z: z + 12.4, dir: [0, -1], tall: true, white: 0.5 }); }
  for (const [x, lz] of [[118, -789], [184, -789], [118, -688.5], [172, -688.5], [228, -688.5]]) L.lamps.push({ x, z: lz, dir: [0, lz < z ? 1 : -1], tall: true }); for (const x of [148, 202]) { L.lamps.push({ x, z: -721.8, dir: [0, 1], tall: true, k: 0.7 }); L.colliders.push({ type: 'circle', x, z: -721.8, r: 0.16, h: 10 }); }
  // torres de refletores: largada, chegada dos 402 e chegada dos 804. A luz delas é uma mancha larga e baixa no mapa de postes
  L.floods = []; for (const [x, tx] of [[X - 12, X - 8], [X + 74, X + 52], [DRAG.line + DRAG.full + 14, DRAG.line + DRAG.full - 6], [DRAG.line + DRAG.long + 14, DRAG.line + DRAG.long - 6]]) for (const s of [-1, 1]) { const tz = z + (s < 0 ? -12.6 : 14); L.floods.push({ x, z: tz, y: 17, tx, tz: z + s * 3, r: 46, k: 0.42 }); L.colliders.push({ type: 'circle', x, z: tz, r: 0.45, h: 18 }); }
  // vagas: carros parados (podem ser usados) e placa na entrada
  const at = (r, c) => ({ x: P.x0 + (c + 0.5) * P.w, z: P.rows[r][0] + P.rows[r][1] * P.d / 2, heading: P.rows[r][1] > 0 ? Math.PI : 0 }), cars = [[0, 3, 'kazek', 0x7b2fb0], [0, 12, 'bisao', 0xd2691e], [1, 7, 'popit', 0xf2c200], [1, 20, 'faisca', 0x1a5fb4], [2, 5, 'tropeiro', 0x2f3a44], [2, 17, 'rotor', 0xc0392b], [3, 11, 'aurora', 0xdfe3e6], [3, 27, 'serra', 0x20242a]];
  for (const [r, c, type, color] of cars) L.parking.push({ ...at(r, c), type, color, id: `vaga-drag-${type}`, once: 'dragPark' }); sign(110.6, 4.6, -722, 9, -Math.PI / 2, 'ESTACIONA', 1);
}

/** Luz do autódromo: postes em toda a volta, no lado de dentro das curvas e alternados nas retas, e torres baixas de brilho nas freadas. */
function trackLights(L) {
  const C = roadById('circuito'), D = padById('drift'), at = (p, s, off) => { const o = s * (C.w / 2 + off); return [p.x + p.dz * o, p.z - p.dx * o, [-p.dz * s, p.dx * s]]; }, free = (x, z, m = 1.5) => { const r = roadAt(x, z, 20); return (!r || r.d > r.road.w / 2 + m) && !padAt(x, z); };
  for (let i = 0, n = 0; i < C.pts.length - 2; i += 8) {
    const p = C.pts[i]; if (p.s < 420) continue; const side = Math.abs(p.k) > 0.006 ? -Math.sign(p.k) : n++ % 2 ? 1 : -1, [x, z, dir] = at(p, side, 8); // longe o bastante para não virar armadilha de quem passa reto
    if (free(x, z)) L.lamps.push({ x, z, dir, tall: true, white: 0.5 });
  }
  for (let i = 0; i < 6; i++) L.lamps.push({ x: D.x1 + 1.5, z: -396 + i * 34, dir: [-1, 0], tall: true }); // o outro lado do pátio de drift
  const tower = (x, z, tx, tz) => { if (!free(x, z)) return; L.floods.push({ x, z, y: 17, tx, tz, r: 46, k: 0.42 }); L.colliders.push({ type: 'circle', x, z, r: 0.45, h: 18 }); };
  for (const z of [-20, -75, -130, -185, -240, -298, -350, -404]) tower(z < -30 && z > -200 ? 797.5 : 779, z, 762, z); // reta dos boxes: o outro lado já tem postes; estas ficam atrás da arquibancada, fora do alcance dos carros
  for (const a of [0, 1]) for (const b of [0, 1]) tower(a ? D.x1 + 4 : D.x0 - 4, b ? D.z1 + 4 : D.z0 - 4, a ? D.x1 - 27 : D.x0 + 27, b ? D.z1 - 42 : D.z0 + 42); // cantos do pátio de drift
  for (const m of brakeMarks()) { const p = C.pts.find((q) => q.s >= m.s + 46), [x, z] = at(p, p.k > 0 ? 1 : -1, 15.5); tower(x, z, p.x, p.z); }
}

/** Entradas de curva depois de uma reta: é onde ficam as placas de 150, 100 e 50 m e a torre de luz. */
let marks = null;
export function brakeMarks() {
  if (marks) return marks; const C = roadById('circuito'), n = C.pts.length, k = (i) => Math.abs(C.pts[(i + n) % n].k); marks = [];
  for (let i = 0; i < n; i++) { if (k(i) < 0.011 || k(i - 1) >= 0.011) continue; let r = 1; while (r < 60 && k(i - r) < 0.011) r++; if (r < 30) continue; const p = C.pts[i], side = p.k > 0 ? 1 : -1; marks.push({ s: p.s, side, boards: [150, 100, 50].map((d) => { const q = C.pts[(i - Math.round(d / 5) + n) % n], o = side * (C.w / 2 + 3.2); return { d, x: q.x + q.dz * o, z: q.z - q.dx * o, ry: Math.atan2(-q.dx, -q.dz) }; }) }); }
  return marks;
}

/** Deserto: oásis, arco de pedra sobre a Rota das Dunas, pórtico da largada do rali, barracas, estacas nas curvas e postes baixos de luz quente. */
function desert(L, h, cacti, rocks, sign) {
  const R = roadById('deserto'), { sample } = h, at = (p, o) => [p.x + p.dz * o, p.z - p.dx * o], near = (m) => R.pts.find((p) => p.s >= m), arch = near(1062), tents = [[1156, 452, 0xc2a06a, 'x'], [1169, 461, 0x7d8a63, 'z'], [1153, 467, 0xa9553c, 'x']], big = [[1092, 292, 1], [862, 318, 0.8], [1254, 184, 0.9], [905, 300, 0.7]];
  // tira o que ficaria dentro das peças novas e as árvores de campo, que não combinam com a areia
  const out = [[OASIS.x, OASIS.z, OASIS.r + 11], [...at(arch, 11.5), 6], [...at(arch, -11.5), 6], ...tents.map(([x, z]) => [x, z, 6]), ...big.map(([x, z, k]) => [x, z, 13 * k])], gone = new Set(), hit = (o, m = 0) => out.some(([x, z, q]) => Math.hypot(o.x - x, o.z - z) < q + m), keep = (list, bad) => { let n = 0; for (const o of list) if (bad(o)) gone.add(`${o.x},${o.z}`); else list[n++] = o; list.length = n; };
  keep(L.trees, (o) => o.x > 640 && desertK(o.x, o.z) > 0.3 && (o.type !== 'palm' || hit(o))); keep(cacti, (o) => hit(o)); keep(rocks, (o) => o.desert && hit(o, o.s)); const was = gone.size; if (was) keep(L.colliders, (o) => o.type === 'circle' && gone.has(`${o.x},${o.z}`));
  const solid = (x, z, r) => L.colliders.push({ type: 'circle', x, z, r, h: 400 }), stone = (x, y, z, s, r) => rocks.push({ x, y, z, s, r, desert: true });
  // oásis: palmeiras em volta da água, com um vão do lado da pista
  for (let i = 0; i < 9; i++) { const a = -1.05 + i * 0.6, q = OASIS.r + 8 + (i % 3) * 2.6, x = OASIS.x + Math.cos(a) * q, z = OASIS.z + Math.sin(a) * q; L.trees.push({ x, z, y: sample(x, z) - 0.05, type: 'palm', s: 1.15 + (i % 4) * 0.16 }); solid(x, z, 0.45); }
  for (let i = 0; i < 7; i++) { const a = 0.4 + i * 0.93, q = OASIS.r + 4.5 + (i % 2) * 3, x = OASIS.x + Math.cos(a) * q, z = OASIS.z + Math.sin(a) * q; stone(x, sample(x, z), z, 0.5 + (i % 3) * 0.28, i); }
  // arco de pedra: dois pilares fora da pista e a travessa por cima
  const ry = Math.atan2(arch.dx, arch.dz); for (const k of [-1, 1]) { const [x, z] = at(arch, k * 11.5), y = sample(x, z), top = arch.y + 9.4 - y; for (const [u, w, o, q] of [[0.1, 4.1, 0.2, 0], [0.42, 3.4, 0, 1.3], [0.74, 3.1, -0.4, 2.9], [1, 3.3, -0.9, 4.2]]) { const [a, b] = at(arch, k * (11.5 + o)); stone(a, y + top * u, b, [w, top * 0.43, w * 0.92], ry + q * k); } solid(x, z, 3.5); } for (let i = -3; i <= 3; i++) { const [x, z] = at(arch, i * 3); stone(x, arch.y + 10.6 - Math.abs(i) * 0.3, z, [3.3, 2.2, 2.7], ry + i * 0.5); }
  // blocos altos no horizonte
  for (const [x, z, k] of big) { const y = sample(x, z); stone(x, y + 3 * k, z, [7.5 * k, 9 * k, 6.5 * k], x); stone(x + 6 * k, y + 1.4 * k, z + 3.5 * k, [4.6 * k, 4.8 * k, 5 * k], z); stone(x - 5 * k, y + k, z + 4 * k, [4 * k, 3.4 * k, 3.6 * k], x + z); solid(x, z, 6.6 * k); solid(x + 6 * k, z + 3.5 * k, 4.2 * k); solid(x - 5 * k, z + 4 * k, 3.4 * k); }
  const go = near(60); sign(go.x, go.y + 6.1, go.z, 13, Math.atan2(-go.dx, -go.dz), 'DESERTO', 1);
  for (const [x, z, , ax] of tents) L.colliders.push({ type: 'box', minX: x - (ax === 'x' ? 2.6 : 2), maxX: x + (ax === 'x' ? 2.6 : 2), minZ: z - (ax === 'x' ? 2 : 2.6), maxZ: z + (ax === 'x' ? 2 : 2.6), h: 40 });
  // estacas no lado de fora das curvas e um poste baixo a cada 45 m, alternando o lado
  const stakes = [], clear = (x, z) => { const q = roadAt(x, z, 14); return (!q || q.d > q.road.w / 2 + 0.8) && !padAt(x, z); }; R.pts.forEach((p, i) => { if (i % 3 || Math.abs(p.k) < 0.007) return; const [x, z] = at(p, Math.sign(p.k) * (R.w / 2 + 1.6)); if (clear(x, z)) stakes.push({ x, y: p.y - 0.25, z, ry: Math.atan2(p.dx, p.dz) }); });
  for (let i = 4, n = 0; i < R.pts.length; i += 9) { const p = R.pts[i]; for (const s of n++ % 2 ? [1, -1] : [-1, 1]) { const [x, z] = at(p, s * (R.w / 2 + 6)); if (Math.abs(p.s - arch.s) > 8 && clear(x, z)) { L.lamps.push({ x, z, dir: [-p.dz * s, p.dx * s], y: p.y - 0.2 }); break; } } }
  L.lamps.push({ x: 1161, z: 459, dir: [0, 1], y: sample(1161, 459) }, { x: OASIS.x - 3, z: OASIS.z - OASIS.r - 12, dir: [0, 1], y: sample(OASIS.x - 3, OASIS.z - OASIS.r - 12) });
  return { stakes, tents: tents.map(([x, z, color, ax]) => ({ x, y: sample(x, z), z, color, ax })) };
}

/** Preenche o mundo com o conteúdo das regiões. L = dados da cidade; h = funções de CityLayout. */
export function populateRegions(L, h) {
  const { addBuilding, addBox, sample } = h, rng = mulberry32(77), B = barriers(); L.colliders.push(...B.cols); const sign = (x, y, z, w, ry, k, posts = 0) => { L.signs.push({ x, y: y + (posts ? 0 : 0), z, w, h: w / 8, rotY: ry, key: k, double: true }); if (posts) for (const s of [-1, 1]) addBox({ x: x + Math.cos(ry) * s * (w * 0.5 + 0.14), z: z - Math.sin(ry) * s * (w * 0.5 + 0.14), y0: sample(x, z), w: 0.28, h: y - sample(x, z) + w / 16, d: 0.28, color: 0x6d7378 }); };
  // --- autódromo: boxes, arquibancadas, torre e pórtico de largada
  addBuilding({ x: 712, z: -170, w: 16, d: 280, h: 8, y0: 0, facade: 'office', color: 0xe6e9ec, front: 'E', tag: 'boxes' }); addBuilding({ x: 712, z: -318, w: 12, d: 12, h: 21, y0: 0, facade: 'office', color: 0xdfe5ea, front: 'E' }); const stands = []; stands.push({ x: 786, z: -120, len: 150, ry: -Math.PI / 2 }, { x: 930, z: 68, len: 120, ry: Math.PI }, { x: 960, z: -620, len: 120, ry: Math.PI }, { x: 1184, z: 22, len: 80, ry: Math.PI }); for (const s of stands) { const along = Math.abs(Math.sin(s.ry)) > 0.5; L.colliders.push({ type: 'box', minX: s.x - (along ? 9 : s.len / 2), maxX: s.x + (along ? 9 : s.len / 2), minZ: s.z - (along ? s.len / 2 : 9), maxZ: s.z + (along ? s.len / 2 : 9), h: 10 }); }
  sign(700, 6.2, 14, 12, -Math.PI / 2, 'AUTODROMO', 1); L.pois.push({ type: 'posto', x: 716, z: 48, r: 11, name: 'Posto dos Boxes' }); h.gasStation(716, 48, 16, 20); for (let i = 0; i < 5; i++) L.parking.push({ x: 682, z: 16 + i * 7, heading: Math.PI / 2, type: ['popi', 'faisca', 'kaze', 'serra', 'aurora'][i], color: [0xd8dadc, 0x1f3f77, 0x9d1f1f, 0x2b2e33, 0x6b7d62][i] });
  // --- dragódromo: arquibancadas dos dois lados da largada, torre de cronometragem e placa de entrada
  for (const s of [{ x: 318, z: -784, len: 120, ry: 0, g: 1 }, { x: 318, z: -722, len: 120, ry: Math.PI, g: 1 }]) { stands.push(s); L.colliders.push({ type: 'box', minX: s.x - s.len / 2, maxX: s.x + s.len / 2, minZ: s.z - 9, maxZ: s.z + 9, h: 10 }); } addBuilding({ x: 222, z: -782, w: 12, d: 10, h: 12, y0: 0, facade: 'office', color: 0xe4e8eb, front: 'S', tag: 'torreDrag' }); sign(116, 6.4, -760, 14, -Math.PI / 2, 'DRAGODROMO', 1); sign(116, 4.95, -760, 9, -Math.PI / 2, 'DEV'); // assinatura embaixo da placa de entrada
  // outdoor depois da arquibancada, de frente para quem acelera, e faixa na torre, de frente para o pátio
  L.signs.push({ x: 399.7, y: 7.2, z: -780, w: 12, h: 6, rotY: -Math.PI / 2, key: 'DEV_OUTDOOR' }, { x: 215.86, y: 8.2, z: -782, w: 8, h: 4, rotY: -Math.PI / 2, key: 'DEV_OUTDOOR' }); addBox({ x: 399.95, z: -780, y0: 4.05, w: 0.3, h: 6.3, d: 12.3, color: 0x3a4146 }, false); for (const s of [-1, 1]) addBox({ x: 400.3, z: -780 + s * 4.2, y0: 0, w: 0.4, h: 9.6, d: 0.4, color: 0x59626a });
  L.colliders.push({ type: 'circle', x: DRAG.tree, z: DRAG.z, r: 0.28, h: 2.4 }); dragLights(L, h, sign);
  // --- pista de pouso: só um hangar de cenário; o lugar existe para a arrancada
  addBuilding({ x: -290, z: -1008, w: 44, d: 40, h: 13, y0: 0, facade: 'warehouse', color: 0xb9c3ca, front: 'S' });
  sign(-19.5, 5.4, -872, 12, 0, 'AEROPORTO', 1);
  // --- serra e deserto
  sign(-664, 4.6, -508, 9, -Math.PI / 2, 'SERRA', 1); sign(700, 4.4, 304, 9, Math.PI / 2, 'DESERTO', 1); addBuilding({ x: 742, z: 250, w: 12, d: 9, h: 3.6, y0: sample(742, 250) - 0.1, facade: 'house', color: 0xe3c79b, roof: 'gable', roofColor: 0x8f6a45 });
  for (const p of [{ type: 'sol', x: 1126, z: 440, name: 'Deserto das Dunas' }, { type: 'montanha', x: -1168, z: -1010, name: 'Mirante da Serra' }, { type: 'aero', x: -60, z: -972, name: 'Aeroporto da Baía' }]) L.pois.push({ r: 8, ...p });
  // --- árvores da serra e cactos do deserto
  const tree = (x, z, type, s) => { L.trees.push({ x, z, y: sample(x, z) - 0.05, type, s }); L.colliders.push({ type: 'circle', x, z, r: 0.45 * Math.min(1.4, s), h: 400 }); }; for (let k = 0; k < 760; k++) { const x = -1290 + rng() * 620, z = -1290 + rng() * 850; if (!regionFree(x, z, 5) || fbm(x * 0.01, z * 0.01, 2, 41) < 0.42) continue; tree(x, z, sample(x, z) > 34 || rng() < 0.4 ? 'pine' : 'tree', 1 + rng() * 0.9); } const cacti = []; for (let k = 0; k < 170; k++) { const x = 700 + rng() * 580, z = 110 + rng() * 350; if (!regionFree(x, z, 4) || desertK(x, z) < 0.6) continue; cacti.push({ x, z, y: sample(x, z), s: 0.8 + rng() * 1.1, r: rng() * 6.28 }); L.colliders.push({ type: 'circle', x, z, r: 0.35, h: 30 }); }
  // --- pedras grandes
  const rocks = []; for (let k = 0; k < 260; k++) { const a = k % 2, x = a === 0 ? 700 + rng() * 580 : -1290 + rng() * 620, z = a === 0 ? 110 + rng() * 350 : -1280 + rng() * 800, s = 0.6 + rng() ** 3 * 4.2; if (!regionFree(x, z, 4 + s)) continue; rocks.push({ x, z, y: sample(x, z) - s * 0.25, s, r: rng() * 6.28, desert: a === 0 }); if (s > 1) L.colliders.push({ type: 'circle', x, z, r: s * 0.85, h: 400 }); }
  const camp = desert(L, h, cacti, rocks, sign), west = populateWest(L, { ...h, sign, roadAt, padAt, roads: ROADS }, [L.trees, rocks]);
  // --- luminárias das estradas novas
  for (const r of ROADS) if (r.lamps) for (let i = 4; i < r.pts.length; i += 7) { const p = r.pts[i], s = (i / 7) % 2 < 1 ? 1 : -1, o = s * (r.w / 2 + 0.6); L.lamps.push({ x: p.x + p.dz * o, z: p.z - p.dx * o, dir: [-p.dz * s, p.dx * s], tall: true, y: p.y }); } for (let i = 0; i < 6; i++) L.lamps.push({ x: 803, z: -396 + i * 34, dir: [1, 0], tall: true }, { x: 752.5, z: -40 - i * 56, dir: [1, 0], tall: true });
  trackLights(L);
  return { roads: ROADS.map((r) => ({ pts: (r.closed ? [...r.pts, r.pts[0]] : r.pts).filter((p, i, a) => i % 4 === 0 || i === a.length - 1).map((p) => [p.x, p.z]), weight: r.surf === 'terra' ? 1.35 : r.id === 'circuito' ? 1.6 : 1 })), pads: PADS, rails: B.rails, floods: L.floods, stands, brakes: brakeMarks(), camp, west, cacti, rocks, pois: [], labels: LABELS, placeAt, inTunnel, roadAt, drawMap };
}
export { hash2 };
