/**
 * ImportedBody — carrocerias prontas, de autores que liberam o uso com crédito (ver CREDITS.md), já reduzidas para o jogo.
 * O arquivo guarda só a metade esquerda do que é simétrico, em três níveis de detalhe, mais uma tabela com o contorno do
 * carro, que serve para assentar as peças da oficina. Entrega o mesmo formato de HeroBody.buildHero.
 * Motor atrás (`lid` no arquivo): quem abre é a tampa traseira, o capô da frente (`bonnet`) fica fixo, a asa de fábrica (`wing`)
 * sobe com a tampa e some quando o dono escolhe outro aerofólio, e a gaiola de fábrica (`cage`) dá lugar à da oficina.
 */
import * as THREE from 'three';
import { CarGeo, K } from '../CarGeo.js';
import { interior } from '../CarBody.js';
import { buildBay } from '../EngineBay.js';
import { rollCage, underbody } from '../RaceParts.js';
import { lerp, clamp } from './Surface.js';
import { heroKit, exhaustPoints } from './HeroKit.js';
import { FENDER_NET } from '../KitData.js';

const files = new Map(), MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);
export const importedReady = (id) => files.has(id);
const asked = new Map();
/** Baixa uma vez só: quem pedir de novo espera o mesmo download; se falhar, o próximo pedido tenta outra vez. */
export function loadImported(id) { if (!asked.has(id)) asked.set(id, fetchBody(id).catch((e) => { asked.delete(id); throw e; })); return asked.get(id); }
async function fetchBody(id, base = './public/models/') {
  const r = await fetch(`${base}${id}.json`); if (!r.ok) throw new Error(`${id}.json`); const m = await r.json();
  m.bin = Uint8Array.from(atob(m.data), (c) => c.charCodeAt(0)).buffer; m.data = null; files.set(id, m);
}

/** Uma peça do arquivo como malha do jogo. `edit(tipo)` troca o material; `push(x, y, z)` alarga a lataria. */
function part(m, lod, name, edit, push) {
  const d = m.lods[lod][name], G = new CarGeo(); if (!d) return G;
  const p = new Int16Array(m.bin, d.p, d.nv * 3), n = new Int8Array(m.bin, d.n, d.nv * 2), look = new Uint8Array(m.bin, d.m, d.nv), s = m.scale / 32767;
  for (let i = 0; i < d.nv; i++) {
    let x = p[i * 3] * s; const y = p[i * 3 + 1] * s, z = p[i * 3 + 2] * s; if (push) x += push(x, z); G.p.push(x, y, z);
    // normal guardada em dois números (octaedro)
    let u = n[i * 2] / 127, v = n[i * 2 + 1] / 127; const w = 1 - Math.abs(u) - Math.abs(v); if (w < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)]; const l = Math.hypot(u, v, w) || 1; G.n.push(u / l, v / l, w / l);
    const [k, r, g, b, ro, me] = m.looks[look[i]], e = edit ? edit(k) : k; if (e !== k) { G.c.push(...LOOK[e].slice(0, 3), e); G.r.push(...LOOK[e].slice(3)); } else { G.c.push(r, g, b, k); G.r.push(ro, me); }
  }
  if (!d.nb) G.i = Array.from(new Uint16Array(m.bin, d.i, d.ni));
  else { const b = new Uint8Array(m.bin, d.i, d.nb); for (let i = 0, top = 0; i < d.nb;) { let v = b[i++]; if (v === 255) { v = b[i] | (b[i + 1] << 8); i += 2; } else v = top - v; G.i.push(v); if (v >= top) top = v + 1; } } // índice em um byte: distância até o maior já visto
  return G;
}
/** Peça solta de um arquivo já baixado (as rodas do próprio carro, por exemplo); null enquanto ele não chega. */
export const importedPart = (id, lod, name) => (files.has(id) ? part(files.get(id), lod, name) : null);
const LOOK = { [K.carbon]: [0.05, 0.05, 0.055, 0.3, 0.2], [K.gloss]: [0.008, 0.008, 0.01, 0.06, 0.1], [K.paint]: [1, 1, 1, 0.3, 0.5] };

/** Leitura suave de uma tabela do contorno. */
function reader(m, name) {
  const t = m.tables[name], a = new Int16Array(m.bin, t.o, t.nu * t.nv), at = (i, j) => a[i * t.nv + j] / 1000;
  return (u, v) => { const x = clamp((u - t.u0) / t.du, 0, t.nu - 1.001), y = clamp((v - t.v0) / t.dv, 0, t.nv - 1.001), i = x | 0, j = y | 0, p = x - i, q = y - j; return lerp(lerp(at(i, j), at(i + 1, j), p), lerp(at(i, j + 1), at(i + 1, j + 1), p), q); };
}

export function buildImported(spec, D, kit = {}, q = 2) {
  const m = files.get(D.file), hi = q === 2, mid = q > 0, lod = 2 - q, { W, H, wheelR: R } = spec, aF = spec.wheelBase / 2, aR = -aF, Ra = D.arch, [zR, zF] = m.z, sideT = reader(m, 'side'), topT = reader(m, 'top'), frontT = reader(m, 'front'), rearT = reader(m, 'rear');
  // ---- para-lamas da oficina: alargam a lataria só em volta das rodas
  const wide = [0, 0.04, 0.075][FENDER_NET[kit.fenders] || 0], near = (z) => Math.exp(-(((z - aF) / 0.44) ** 6)) + Math.exp(-(((z - aR) / 0.5) ** 6)), push = wide ? (x, z) => wide * clamp((x - 0.74) / 0.18, 0, 1) * near(z) : null;
  const roofK = [K[D.roof || 'paint2'], K.carbon, K.gloss, K.paint2][kit.roof || 0], body = roofK === K.paint2 ? null : (k) => (k === K.paint2 ? roofK : k), hoodE = kit.hood === 3 ? (k) => (k === K.paint ? K.carbon : k) : null, P = (name, e, w) => part(m, lod, name, e, w);
  // ---- medidas usadas pelo resto do jogo
  const xSide = (z, y) => sideT(z, y) + wide * near(z), own = !m.steer, seatZ = (D.cabinZ ?? D.cowlZ) - 1.03, cush = Math.max(D.yb + 0.2, Math.min(H - 1.02, D.beltY * 0.55)), S = own ? [W * 0.2, cush, seatZ] : D.seat, [cx, cy, cz] = own ? [W * 0.2, Math.min(D.beltY - 0.03, cush + 0.5), seatZ + 0.5] : m.steer.at; // sem cabine no arquivo (own), entra o interior do jogo
  const f = { L: spec.L, W, H, wb: spec.wheelBase, R, yb: D.yb, yc: R, zF, zR, aF, aR, Ra, zWS: D.cowlZ, zRG: D.deckZ, zRF: -0.15, zRR: -0.95, zDF: D.door.z0, zDR: D.door.z1, doorY: D.door.y, roofY: H - 0.012, driverX: cx, Wf: 0.8, Wr: 0.86,
    halfW: (z) => xSide(z, 0.5), top: (z) => topT(z, 0), shoulder: (z) => topT(z, 0.7), low: () => D.yb, xSide, frontZ: (x, y) => frontT(Math.min(Math.abs(x), D.xF), y), rearZ: (x, y) => rearT(Math.min(Math.abs(x), D.xR), y),
    cab: (s, t) => { const z = lerp(lerp(D.cabin.base[0], D.cabin.base[1], s), lerp(D.cabin.roof[0], D.cabin.roof[1], s), t), x = lerp(D.cabin.x[0], D.cabin.x[1], t); return [x, lerp(D.beltY, topT(z, x * 0.96), t), z]; }, flare: () => 0, warp: (x, y, z) => z, lowF: D.yb, lowR: D.yb,
    ...(own ? {} : { cluster: D.cluster.at, clusterSize: D.cluster.size, clusterTilt: D.cluster.tilt }), screen: null, ...D.marks };
  // ---- montagem: metade esquerda + espelho; porta e capô ficam soltos só no nível de perto
  const B = new CarGeo(), G = { body: B, glass: new CarGeo() }, both = (to, g) => to.add(g).add(g, MIRROR), door = P('door', null, push), doorGlass = P('door_g');
  both(B, P('half', body, push)); B.add(P('full')); both(G.glass, P('half_g')); B.add(door, MIRROR); G.glass.add(doorGlass, MIRROR);
  if (hi) { G.door = door; G.doorGlass = doorGlass; G.hood = both(new CarGeo(), P('hood', hoodE)); } else { B.add(door); G.glass.add(doorGlass); both(B, P('hood', hoodE)); }
  const lid = m.lid; if (lid) { const T = hi ? G.hood : B; both(T, P('lid')); if (!kit.spoiler) both(T, P('wing')); both(B, P('bonnet', hoodE)); if (!kit.rollcage) both(B, P('cage')); }
  if (mid && !own) G.steer = m.lods[lod].steer_h ? both(new CarGeo(), P('steer_h')) : P('steer'); // o volante gira: fica sempre à parte (steer_h: só metade, espelhada)
  if (!kit.exhaustTip) both(B, P('tips')); // ponteiras do arquivo: saem quando o dono troca
  const shape = { ...D.shape, cowl: D.beltY - 0.03, crown: 0.03, drop: 0.06 };
  if (mid && own) { const fi = { ...f, zWS: D.cabinZ ?? D.cowlZ, zRG: D.cabinBack, aF: m.hood.back + Ra + 0.02, /* o cofre começa logo à frente do painel */ halfW: (z) => Math.min(xSide(z, 0.5), 0.85), top: (z) => Math.min(topT(z, 0.8) - 0.02, D.beltY) }; interior(G, fi, shape, spec, hi); Object.assign(f, { cluster: fi.cluster, screen: fi.screen, shifter: fi.shifter }); }
  if (!mid) for (const [x, y, z, r, k, rot] of D.farLamps) B.lathe(x, y, z, k === 'brake' ? [[0, 0.001], [0, r]] : [[0, r], [0, 0.001]], 8, K[k], { axis: 'z', mirror: true, rot }); // de longe, um disco basta para a luz aparecer
  // ---- peças da oficina: o mesmo kit dos outros carros, apoiado no contorno do modelo
  const hw = (z, w = m.hood.w) => { let i = 0; while (i < w.length - 2 && w[i + 1][0] < z) i++; return lerp(w[i][1], w[i + 1][1], clamp((z - w[i][0]) / (w[i + 1][0] - w[i][0]), 0, 1)); }, lw = lid && ((z) => hw(z, lid.w));
  const sheet = (z0, z1, w) => (u, v) => { const z = lerp(z0, z1, v), x = u * w(z); return [x, topT(z, x * 0.97), z]; }, hood = sheet(m.hood.front, m.hood.back, hw), deck = sheet(D.deckZ, D.deckEnd, () => D.deckW);
  const [rz0, rz1] = D.cabin.roof, rw = D.cabin.x[1], c = { D, f, kit, q, hi, mid, B, G, spec, aF, aR, Ra, RaR: D.archR, hood, deck, roofOf: D.open ? null /* carro sem teto: peça de teto da oficina não entra */ : { w: rw * 0.96, wf: rw * 0.96, y: topT(rz1, 0), z: rz1, zf: rz0, at: (x) => topT(rz1, Math.abs(x)), top: (x, z) => topT(z, Math.abs(x)) } };
  if (hi && lid) { // cofre atrás: da parede da cabine até a borda de trás da tampa
    buildBay(B, f, { z0: lid.front - 0.02, z1: lid.back + 0.03, w: lw, half: lw(Math.max(aR, lid.back + 0.1)) - 0.05, top: (x, z) => topT(z, Math.abs(x)) - (D.bayDrop || 0) }); f.hoodAt = [0, topT(lid.front, 0), lid.front];
  } else if (hi) {
    // o cofre acompanha a frente curva do capô: a parede dianteira recua nos cantos junto com a abertura
    const z0 = m.hood.back + 0.03, z1 = m.hood.front - 0.03, edge = (x) => { const w = m.hood.w; let i = w.length - 1; while (i > 0 && w[i][1] < x) i--; return i === w.length - 1 ? z1 : Math.min(z1, w[i][0] - 0.02); };
    const bent = { ...f, warp: (x, y, z) => { const t = clamp((z - aF) / (z1 - aF), 0, 1); return z - (z1 - edge(Math.abs(x))) * t * t; } }; buildBay(B, bent, { z0, z1, w: hw, half: hw(aF) - 0.05, top: (x, z) => topT(bent.warp(x, 0, z), Math.abs(x)) - (D.bayDrop || 0) }); f.bay = { ...bent.bay, z1: z1 - 0.2, yT: Math.min(bent.bay.yT, topT(z1 - 0.2, 0.42) - 0.05) }; f.hoodAt = [0, topT(m.hood.back, 0), m.hood.back];
  }
  if (D.cluster?.stand && mid) { const [x, y, z] = D.cluster.at, [w, h] = D.cluster.size, a = D.cluster.tilt; B.rbox(x, y - 0.007 * Math.sin(a), z + 0.009, w + 0.012, h + 0.012, 0.012, 0.005, K.gloss, { seg: 1, rot: [a, 0, 0] }); B.rbox(x, y - h / 2 - 0.012, z + 0.03, w * 0.5, 0.03, 0.03, 0.008, K.trim, { seg: 1 }); } // tela do painel sobre o painel liso do arquivo
  heroKit(c);
  if (hi && !(D.floor && !kit.floor)) underbody(B, f, { drive: spec.drive, electric: spec.electric || kit.ev, floor: kit.floor, tips: exhaustPoints(c), side: kit.exhaustTip === 12 ? 2 : kit.exhaustTip === 4 || kit.exhaustTip === 11, big: kit.exhaustTip === 5 || kit.exhaustTip === 6 ? 2 : 1 });
  if (kit.rollcage && mid) rollCage(B, { ...f, top: (z) => Math.min(topT(z, 0.5), D.beltY) }, S[2], kit.rollcage, kit.cage, hi);
  return { groups: G, f, shape, hero: true, points: { seat: S, lean: 0.42, ...(own ? { headroom: H - 0.05 - S[1] } : D.headroom ? { headroom: D.headroom } : {}), wheel: [cx, cy, cz], wheelTilt: own ? 0.42 : m.steer.tilt, wheelR: own ? 0.178 : D.wheelR, pedals: [cx, D.yb + 0.12, own ? seatZ + 0.87 : cz + 0.45], door: [xSide(D.door.z0, 0.6), 0.6, D.door.z0], doorOut: [W / 2 + 0.62, 0, lerp(D.door.z0, D.door.z1, 0.55)], belt: D.beltY - 0.03, exhaust: exhaustPoints(c), hoodZ: [D.cowlZ, zF], roof: [f.roofY, 0.1, -1] } };
}
