/**
 * VehicleModel — monta o veículo na cena: três níveis de detalhe (perto com interior, portas e
 * suspensão; médio; longe), rodas com cambagem e offset, volante, painel, placas e emblemas,
 * peças visuais da oficina, adesivos, luzes, neon e amassados. As geometrias são compartilhadas
 * entre veículos iguais; quem bate ganha uma cópia própria para deformar.
 */
import * as THREE from 'three';
import { Settings } from '../core/Settings.js';
import { CarGeo, K } from './CarGeo.js';
import { buildCarBody, SHAPES } from './CarBody.js';
import { buildHeavy } from './HeavyBody.js';
import { buildConcept, conceptReady, conceptRim, loadConcept } from './ConceptBody.js';
import { buildWheel, DEFAULT_RIM } from './Wheels.js';
import { engineGeometry } from './EngineBay.js';
import { springGeo, armGeo } from './RaceParts.js';
import { buildHero } from './hero/HeroBody.js';
import { buildHeroWheel } from './hero/HeroWheel.js';
import { gtr } from './hero/gtr.js';
import { gol } from './hero/gol.js';
import { fusca } from './hero/fusca.js';
import { kombi } from './hero/kombi.js';
import { golg4 } from './hero/golg4.js';
import { uno } from './hero/uno.js';
import { celta } from './hero/celta.js';
import { raptor } from './hero/raptor.js';
import { laferrari } from './hero/laferrari.js';
import { camaro } from './hero/camaro.js';
import { lfa } from './hero/lfa.js';
import { ftype } from './hero/ftype.js';
import { ora } from './hero/ora.js';
import { jetta } from './hero/jetta.js';
import { civic } from './hero/civic.js';
import { ram } from './hero/ram.js';
import { r34 } from './hero/r34.js';
import { rx7 } from './hero/rx7.js';
import { brz } from './hero/brz.js';
import { m4 } from './hero/m4.js';
import { m6 } from './hero/m6.js';
import { x6 } from './hero/x6.js';
import { jesko } from './hero/jesko.js';
import { f458 } from './hero/f458.js';
import { charger } from './hero/charger.js';
import { mustang } from './hero/mustang.js';
import { huracan } from './hero/huracan.js';
import { carrera } from './hero/carrera.js';
import { gt3rs } from './hero/gt3rs.js';
import { p1 } from './hero/p1.js';
import { chiron } from './hero/chiron.js';
import { dragster } from './hero/dragster.js';
import { amggt3 } from './hero/amggt3.js';
import { amgone } from './hero/amgone.js';
import { f599 } from './hero/f599.js';
import { c037 } from './hero/c037.js';
import { supra } from './hero/supra.js';
import { challenger } from './hero/challenger.js';
import { roadster } from './hero/roadster.js';
import { buildImported, importedReady, loadImported } from './hero/ImportedBody.js';
import { makeCarMaterial, makeGlassMaterial, applyFinish, applyPattern } from './CarMaterial.js';
import { drawLivery, liveryTexture, newLiveryCanvas } from './Livery.js';
import { BRANDS } from './VehicleSpecs.js';
import { lampColor, lampPoints } from './lamps.js';
import { defaultMods, DECALS } from './Tuning.js';
import { FENDER_W } from './KitData.js';

export const MODEL_QUALITY = { physical: true, hiDist: 26, midDist: 95, lowDist: 420, hiQ: 2, livery: 1 };
/** Carrocerias realistas (spec.hero). Cada carro novo do catálogo entra aqui com a própria ficha de desenho. */
const HEROES = { gtr, lfa, gol, golg4, uno, jetta, ram, r34, rx7, brz, m4, mustang, huracan, carrera, gt3rs, p1, chiron, dragster, amggt3, amgone, f599, c037, supra, challenger, charger, roadster, m6, x6, jesko, f458, celta, civic, fusca, kombi, ora, ftype, camaro, laferrari, raptor };
/** Carros cuja carroceria vem de um arquivo, baixado depois do menu; até ele chegar vale uma carroceria simples. */
const fileOf = (spec) => HEROES[spec.hero]?.file, modelReady = (spec) => (spec.model === 'concept' ? conceptReady() : fileOf(spec) ? importedReady(fileOf(spec)) : true);
/** Um pedido de cada vez, do menor para o maior: cada item pode falhar sem segurar os outros. */
export const MODEL_FILES = [...Object.values(HEROES).filter((h) => h.file).map((h) => () => loadImported(h.file)), () => loadConcept()];
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------------ geometrias em cache
const cache = new Map();
const KIT = ['frontBumper', 'rearBumper', 'skirts', 'hood', 'fenders', 'spoiler', 'roof', 'exhaustTip', 'wingH', 'wingA', 'wingMat', 'canards', 'floor', 'rollcage', 'cage', 'ev', 'lampPod', 'flaps', 'roofScoop', 'skid'];
/** ev: carro a combustão convertido para elétrico na oficina (some o escapamento, entram as baterias no assoalho). */
const kitOf = (m) => { const k = {}; for (const x of KIT) k[x] = m[x] || 0; return k; };
let rimData, dirtyBuilds = 0;
export const modelStats = () => ({ geos: cache.size, builds: dirtyBuilds });

function tire(spec) { return spec.tw ? spec.tw : spec.style === 'truck' || spec.style === 'bus' ? 0.32 : clamp(0.19 + (spec.kw || 80) * 0.00022, 0.19, spec.model === 'concept' ? 0.35 : 0.31); }

/** Junta malhas prontas (mesmos atributos) em uma só. parts: [{ geo, m: Matrix4 }]. */
function joinGeo(parts) {
  let nv = 0, ni = 0; for (const p of parts) { nv += p.geo.attributes.position.count; ni += p.geo.index.count; }
  const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Uint8Array(nv * 4), R = new Uint8Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), v = new THREE.Vector3(), nm = new THREE.Matrix3(); let b = 0, k = 0;
  for (const { geo, m } of parts) {
    const a = geo.attributes, p = a.position.array, n = a.normal.array, c = a.position.count, ix = geo.index.array; nm.getNormalMatrix(m); C.set(a.aC.array, b * 4); R.set(a.aP.array, b * 4);
    for (let i = 0; i < c; i++) { v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).applyMatrix4(m).toArray(P, (b + i) * 3); v.set(n[i * 4], n[i * 4 + 1], n[i * 4 + 2]).applyMatrix3(nm).normalize(); N[(b + i) * 4] = v.x * 127; N[(b + i) * 4 + 1] = v.y * 127; N[(b + i) * 4 + 2] = v.z * 127; }
    for (let i = 0; i < ix.length; i++) I[k++] = ix[i] + b; b += c;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4)); g.setAttribute('aP', new THREE.BufferAttribute(R, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}

/**
 * Versão mínima de uma malha, para o carro que já é só uma silhueta na avenida: vértices no mesmo cubinho de `cell`
 * metros (e do mesmo material) viram um só, e os triângulos que somem saem. Vale para qualquer carroceria, sem desenho à parte.
 */
function clusterGeo(geo, cell) {
  const a = geo.attributes, p = a.position.array, n = a.normal.array, c = a.aC.array, r = a.aP.array, ix = geo.index.array, at = new Map(), of = new Uint32Array(a.position.count), S = [];
  for (let i = 0; i < of.length; i++) {
    const key = ((Math.round(p[i * 3] / cell) + 64) * 128 + Math.round(p[i * 3 + 1] / cell) + 8) * 8192 + (Math.round(p[i * 3 + 2] / cell) + 128) * 32 + (c[i * 4 + 3] & 31); let k = at.get(key); if (k === undefined) { at.set(key, (k = S.length)); S.push([0, 0, 0, 0, 0, 0, 0, i]); }
    of[i] = k; const s = S[k]; for (let j = 0; j < 3; j++) { s[j] += p[i * 3 + j]; s[3 + j] += n[i * 4 + j]; } s[6]++;
  }
  const N = S.length, P = new Float32Array(N * 3), M = new Int8Array(N * 4), C = new Uint8Array(N * 4), R = new Uint8Array(N * 4), I = []; S.forEach((s, k) => { const L = Math.hypot(s[3], s[4], s[5]) || 1, i = s[7] * 4; for (let j = 0; j < 3; j++) { P[k * 3 + j] = s[j] / s[6]; M[k * 4 + j] = (s[3 + j] / L) * 127; } for (let j = 0; j < 4; j++) { C[k * 4 + j] = c[i + j]; R[k * 4 + j] = r[i + j]; } });
  const seen = new Set(); for (let i = 0; i < ix.length; i += 3) { const x = of[ix[i]], y = of[ix[i + 1]], z = of[ix[i + 2]]; if (x === y || y === z || x === z) continue; const lo = Math.min(x, y, z), hi = Math.max(x, y, z), key = (lo * N + x + y + z - lo - hi) * N + hi; if (seen.has(key)) continue; seen.add(key); I.push(x, y, z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(M, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4)); g.setAttribute('aP', new THREE.BufferAttribute(R, 4, true)); g.setIndex(I); g.computeBoundingSphere(); g.userData.shared = true; return g;
}

/** `wheels` (só no nível de longe): { key, stock, parts } — as rodas entram na mesma malha da carroceria. */
function bodyFor(spec, kit, q, wheels = null) {
  const key = `${spec.id}|${KIT.map((k) => kit[k]).join(',')}|${q}${wheels ? `|${wheels.key}` : ''}${modelReady(spec) ? '' : '|simples'}`; let e = cache.get(key);
  if (!e) {
    dirtyBuilds++;
    const concept = spec.model === 'concept' && conceptReady(), src = spec.style === 'truck' || spec.style === 'bus' ? buildHeavy(spec, kit, q) : spec.hero ? (!fileOf(spec) ? buildHero(spec, HEROES[spec.hero], kit, q) : modelReady(spec) ? buildImported(spec, HEROES[spec.hero], kit, q) : buildCarBody({ ...spec, style: 'gt' }, kit, q)) : concept ? buildConcept(spec, kit, q) : buildCarBody(spec, kit, q), G = src.groups;
    if (q === 0) { // tudo em uma malha só
      const all = G.body; for (const n of ['door', 'doorGlass']) if (G[n]) { const m = src.doorAt ? new THREE.Matrix4().makeTranslation(...src.doorAt) : null; (n === 'door' ? all : G.glass).add(G[n], m); }
      if (G.steer) all.add(G.steer, new THREE.Matrix4().makeTranslation(...src.points.wheel)); const gl = G.glass; for (let i = 0; i < gl.c.length; i += 4) { gl.c[i] = 0.012; gl.c[i + 1] = 0.014; gl.c[i + 2] = 0.017; gl.c[i + 3] = K.gloss; } all.add(gl); src.groups = { body: all, glass: new CarGeo() };
    }
    const geo = {}; for (const n in src.groups) if (src.groups[n].i.length) { geo[n] = src.groups[n].geometry(); geo[n].userData.shared = true; }
    if (wheels) { const all = joinGeo([{ geo: geo.body, m: new THREE.Matrix4() }, ...wheels.parts()]); geo.body.dispose(); all.userData.shared = true; geo.body = all; }
    e = { key, spec, src: { ...src, groups: null }, geo, refs: 0, stock: KIT.every((k) => !kit[k]) && (!wheels || wheels.stock) }; cache.set(key, e);
  }
  e.refs++; return e;
}
function release(e) { if (!e) return; e.refs--; if (e.refs <= 0 && (!e.stock || (e.key.endsWith('simples') && modelReady(e.spec)))) { cache.delete(e.key); for (const n in e.geo) e.geo[n].dispose(); } }

let steerCache = new Map();
function steeringGeo(r, sporty) {
  const key = `${r}:${sporty}`; if (steerCache.has(key)) return steerCache.get(key);
  const G = new CarGeo(), n = 40, pts = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; let y = Math.cos(a) * r; if (sporty) y = Math.max(y, -r * 0.84); pts.push([Math.sin(a) * r, y, 0]); }
  G.grid(n, 9, (i, j) => { const a = (i / n) * Math.PI * 2, b = (j / 9) * Math.PI * 2, rr = r + Math.cos(b) * 0.0155; let y = Math.cos(a) * rr; if (sporty) y = Math.max(y, -r * 0.86 + Math.cos(b) * -0.0155); return [Math.sin(a) * rr, y, Math.sin(b) * 0.0155]; }, K.interior, { ref: [0, 0, 0], flip: false });
  { const k = (n >> 3) * 10, a = ((n >> 3) / n) * Math.PI * 2; if (G.n[k * 3] * Math.sin(a) + G.n[k * 3 + 1] * Math.cos(a) < 0) { for (let i = 0; i < G.n.length; i++) G.n[i] = -G.n[i]; for (let i = 0; i < G.i.length; i += 3) [G.i[i + 1], G.i[i + 2]] = [G.i[i + 2], G.i[i + 1]]; } } // normais para fora do tubo
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) { const x = Math.sin(a), y = Math.cos(a); G.rbox(x * r * 0.58, y * r * 0.56, 0.012, Math.abs(x) > 0.5 ? r * 0.75 : 0.035, Math.abs(x) > 0.5 ? 0.034 : r * 0.62, 0.014, 0.006, K.trim, { seg: 1 }); }
  G.rbox(0, 0, 0.004, r * 0.72, r * 0.6, 0.045, 0.02, K.interior); G.rbox(0, r - 0.001, 0, 0.02, 0.033, 0.034, 0.012, K.accent, { seg: 1 }); G.tube([[0, 0, 0.02], [0, 0, 0.2]], 0.026, 8, K.trim);
  for (const s of [1, -1]) { G.rbox(s * r * 0.62, 0.028, 0.03, 0.05, 0.075, 0.006, 0.003, sporty ? K.accent : K.trim, { seg: 1 }); G.rbox(s * r * 0.86, 0.012, 0.055, 0.1, 0.014, 0.014, 0.005, K.trim, { seg: 1 }); }
  const g = G.geometry(); g.userData.shared = true; steerCache.set(key, g); return g;
}

// ------------------------------------------------------------------ placa + emblemas (uma textura por carro)
function idTexture(model) {
  const { spec, plate, mods } = model, B = BRANDS[spec.brand] || { name: spec.name, mark: 'N', color: '#19c37d' }, c = model._idCanvas || (model._idCanvas = document.createElement('canvas')), big = model._idBig; c.width = big ? 512 : 256; c.height = big ? 256 : 128; const g = c.getContext('2d'); g.scale(c.width / 512, c.height / 256);
  g.fillStyle = '#f4f5f2'; g.fillRect(0, 0, 512, 168); g.fillStyle = '#0a3fa0'; g.fillRect(0, 0, 512, 36); g.fillStyle = '#fff'; g.font = 'bold 26px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BRASIL', 256, 19); g.strokeStyle = '#15171c'; g.lineWidth = 6; g.strokeRect(4, 4, 504, 160);
  g.fillStyle = '#15171c'; g.font = '900 104px "Arial Narrow", Arial, sans-serif'; g.fillText(String(plate || '').slice(0, 8), 256, 104, 470);
  // emblema redondo
  const cx = 44, cy = 212, r = 40; const q = g.createRadialGradient(cx - 10, cy - 12, 4, cx, cy, r); q.addColorStop(0, '#fff'); q.addColorStop(0.6, '#b8bcc2'); q.addColorStop(1, '#6b7078'); g.fillStyle = q; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.fillStyle = B.color; g.beginPath(); g.arc(cx, cy, r * 0.8, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `italic 900 46px Arial, sans-serif`; g.fillText(spec.mark || B.mark, cx, cy + 3);
  // nome (personalizável)
  const t = String(mods.badge || spec.badge || spec.name).toUpperCase().slice(0, 18); g.font = 'italic 900 58px "Arial Black", Arial, sans-serif'; g.lineWidth = 7; g.strokeStyle = 'rgba(20,22,26,.9)'; g.strokeText(t, 300, 214, 400); const l = g.createLinearGradient(0, 190, 0, 240); l.addColorStop(0, '#fff'); l.addColorStop(1, '#9aa0a8'); g.fillStyle = l; g.fillText(t, 300, 214, 400);
  if (!model._idTex) { model._idTex = new THREE.CanvasTexture(c); model._idTex.colorSpace = THREE.SRGBColorSpace; model._idTex.anisotropy = 4; } else model._idTex.dispose(); model._idTex.needsUpdate = true; return model._idTex;
}
function idGeometry(f, shape) {
  const P = [], U = [], I = [], add = (p, w, h, back, uv, lean = 0) => { const s = back ? -1 : 1, b = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(p[0] + (x * w * s) / 2, p[1] + (y * h) / 2, p[2] - y * lean * s); U.push(lerp(uv[0], uv[2], (x + 1) / 2), lerp(uv[1], uv[3], (y + 1) / 2)); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const pl = [0, 88 / 256, 1, 1], em = [4 / 512, 4 / 256, 84 / 512, 84 / 256], nm = [98 / 512, 8 / 256, 502 / 512, 80 / 256], k = f.plateScale || 1, bs = f.badgeScale || 1, rt = f.rearTilt || 0, rc = Math.cos(rt), rs = Math.sin(rt) / 2; // rearTilt: traseira inclinada para a frente, a placa deita junto
  if (f.plateR) add(f.plateR, 0.4 * k, 0.132 * k * rc, true, pl, 0.132 * k * rs); if (f.plateF) add(f.plateF, 0.4, 0.132, false, pl); if (f.badgeF) { const a = f.badgeTilt || 0, h = 0.085 * bs; add(f.badgeF, h, h * Math.cos(a), false, em, a ? (h / 2) * Math.sin(a) : 0.006); } /* emblema deitado sobre capô inclinado */ if (f.nameR && !f.badgeR) add(f.nameR, 0.2, 0.036, true, nm, f.nameLean || 0); if (f.badgeR) { add([f.badgeR[0], f.badgeR[1], f.badgeR[2]], 0.075 * bs, 0.075 * bs * rc, true, em, rt ? 0.075 * bs * rs : -0.004); f.nameR ? add(f.nameR, 0.2, 0.036 * rc, true, nm, rt ? 0.036 * rs : f.nameLean || 0) : add([f.badgeR[0] - (shape?.boxy ? 0.3 : 0.42), f.badgeR[1] - 0.012, f.badgeR[2] + 0.02], 0.26, 0.045, true, nm, -0.004); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
let signTex = {};
function textSign(t, fg, bg) { const k = t + fg; if (signTex[k]) return signTex[k]; const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 128); g.fillStyle = fg; g.font = '900 88px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 512, 70, 980); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; return (signTex[k] = x); }
let neonTex = null;
const neonTexture = () => { if (neonTex) return neonTex; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.55, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return (neonTex = new THREE.CanvasTexture(c)); };

const stockLivery = new Map();
const hiddenMat = new THREE.MeshBasicMaterial({ color: 0x050608 }); hiddenMat.userData.shared = true;

export class VehicleModel {
  constructor(spec, color, plate, mods, eff = spec, far = false) {
    this.spec = spec; this.plate = plate; this.mods = { ...defaultMods(), ...(mods || {}) }; this.color = color;
    this.root = new THREE.Group(); this.root.name = spec.name; this.level = -1; this.levels = []; this.dents = []; this.wheels = [];
    this.mat = makeCarMaterial({ physical: MODEL_QUALITY.physical }); this.u = this.mat.userData.u; this.glassMat = makeGlassMaterial(); this.idMat = new THREE.MeshStandardMaterial({ map: null, roughness: 0.4, metalness: 0.1, alphaTest: 0.4 });
    this.lights = { head: 0, brake: 0, reverse: 0, dash: 0, left: 0, right: 0 }; this.heavy = spec.style === 'truck' || spec.style === 'bus'; this.moto = spec.style === 'moto';
    this.lowerOffset = 0; this.pose = { pitch: 0, roll: 0, y: 0, door: 0, hood: 0, steer: 0 }; this.body = new THREE.Group(); this.root.add(this.body); this._points();
    this.setColor(color); this.applyMods(this.mods, eff); this.setLevel(far ? 2 : 1);
    this.root.updateMatrixWorld = onlyShown;
  }

  /** Pontos de encaixe, calculados no nível leve (não depende de construir o detalhado). */
  _points() {
    const spec = this.spec; this._full = modelReady(spec); this._rims = conceptReady(); this._axles = null;
    const e = bodyFor(spec, kitOf(this.mods), 1); this._probe = e; const p = e.src.points; this.points = p; this.f = e.src.f; this.lamps = p.lamps ||= lampPoints(e.geo.body, spec);
    this.seat = new THREE.Vector3(...p.seat); this.seatLean = p.lean; this.headroom = p.headroom || 0; this.eye = new THREE.Vector3(p.seat[0], p.seat[1] + (this.moto ? 0.78 : 0.7), p.seat[2] - Math.sin(Math.max(0, p.lean)) * 0.45 + 0.1); this.hasDoor = !!e.geo.door || !(this.moto || this.heavy);
    const d = new THREE.Vector3(...p.doorOut); this.doorPoint = d; this.exitPoints = [d.clone(), new THREE.Vector3(-d.x, 0, d.z)]; this.door = this.hasDoor ? {} : null;
  }

  /** O arquivo da carroceria (ou do aro) chegou depois que este carro foi montado com a versão simples? */
  get stale() { return (!this._full && modelReady(this.spec)) || (!this._rims && conceptReady() && (this.mods.rims || DEFAULT_RIM[this.spec.style]) === 8); }
  refit() {
    const lv = Math.max(0, this.level); for (const l of this.levels) this._drop(l); this.levels = []; this.level = -1; if (this._probe) { release(this._probe); this._probe = null; } this._points(); this._wheelKey = null; this.applyMods(this.mods, this.eff); this.setLevel(lv);
  }

  setColor(hex) { this.color = hex; this.u.uPaint.value.set(hex); this._color2(); }
  /** Segunda cor: a escolhida na oficina, a de fábrica do modelo (dois tons) ou a da carroceria escurecida. */
  _color2() { const u = this.u.uPaint2.value, c = this.mods.color2 ?? this.spec.color2; if (c != null) u.set(c); else u.set(this.color).multiplyScalar(0.25); }

  /** Aplica peças, cores, adesivos e altura. eff = especificação efetiva (clearance/track). */
  applyMods(mods, eff = this.spec) {
    const old = this._kitKey, m = (this.mods = { ...defaultMods(), ...mods, ev: mods?.swap?.electric ? 1 : 0 }), u = this.u; this.eff = eff;
    applyFinish(this.mat, m.finish); applyPattern(this.mat, m); this._color2(); u.uRim.value.set(m.rimColor); u.uCaliper.value.set(m.caliper); u.uAccent.value.set(m.interior ?? INTERIOR[this.spec.style] ?? 0x2b2d31); u.uHeadC.value.setRGB(...lampColor(this.spec, m.headTint).glass); u.uTail.value = [1, 0.42, 0.14][m.tailTint] ?? 1;
    const tint = [0.22, 0.42, 0.68, 0.9][m.tint] ?? 0.4; this.glassMat.opacity = tint; this.glassMat.color.setHex([0x1c2a26, 0x10151a, 0x07090b, 0x030404][m.tint] ?? 0x10151a);
    this.lowerOffset = (eff.clearance ?? this.spec.clearance) - this.spec.clearance;
    this._kitKey = KIT.map((k) => m[k]).join(','); if (old !== undefined && old !== this._kitKey) { for (const l of this.levels) this._drop(l); this.levels = []; const lv = this.level; this.level = -1; if (this._probe) { release(this._probe); this._probe = null; } this.setLevel(Math.max(0, lv)); }
    if (this.levels[0]?.engine) this._engine(this.levels[0]); this._wheels(); this._livery(); this.refreshId(); this._neon(); this.refreshPose();
  }

  refreshId() { this._idOld = true; if (this._near) this._id(); }
  _id() { const big = this._show || this.level === 0; if (!this._idOld && (this._idBig || !big)) return; this._idOld = false; this._idBig = big; const had = this.idMat.map; this.idMat.map = idTexture(this); if (!had) this.idMat.needsUpdate = true; }
  /** Texturas próprias do carro só ficam na memória de vídeo enquanto ele está perto. O Three.js as envia de novo se ele voltar. */
  _textures(near) {
    if (near) this._id(); if (near === !!this._near) return; this._near = near; if (!near) this._idTex?.dispose(); this._lines(near);
  }
  /** Vincos e frisos de fábrica: uma textura por modelo, dividida entre todos os carros iguais que estão perto. */
  _lines(on) {
    const S = this._stock; if (S?.used && (!on || S.key !== S.held.key)) { S.used = false; if (--S.held.refs === 0) { S.held.tex.dispose(); if (stockLivery.size > 8) stockLivery.delete(S.held.key); } S.held = null; }
    if (!S || !S.key) return; if (!on) { this._tex(null); return; } if (S.used) return;
    let e = stockLivery.get(S.key); if (!e) { const c = newLiveryCanvas(MODEL_QUALITY.livery >= 2 ? 1 : 0.5); drawLivery(c.getContext('2d'), S.dims, null); stockLivery.set(S.key, (e = { key: S.key, tex: liveryTexture(c), refs: 0 })); } e.refs++; S.held = e; S.used = true; this._tex(e.tex);
  }
  setPlate(p) { this.plate = p; this.refreshId(); }

  /** Textura projetada na carroceria (linhas de porta, viatura). Sem ela, o material nem consulta a textura. */
  _tex(t) { this.u.uLivery.value = t || this._blank; this.u.uLivOn.value = t ? 1 : 0; }
  _livery() {
    const m = this.mods, custom = m.wrap === 90 || (DECALS && (m.wrap || m.stickers?.length)), concept = this.spec.model === 'concept', noLines = concept || this.moto || this.heavy || !!this.spec.hero;
    const s = this.spec, f = this.f, zF = f.zF ?? s.L / 2, zR = f.zR ?? -s.L / 2, dims = { zMid: (zF + zR) / 2, zHalf: (zF - zR) / 2 + 0.02, W2: s.W / 2 + 0.06, H: s.H, f: noLines ? null : f, shape: SHAPES[s.style] || HEROES[s.hero]?.shape };
    this.u.uDims.value.set(dims.zMid, dims.zHalf, dims.W2, dims.H);
    if (this._ownLivery) { this._ownLivery.dispose(); this._ownLivery = null; }
    if (!this._blank) this._blank = this.u.uLivery.value; const S = this._stock || (this._stock = { used: false, held: null }); S.key = custom || noLines ? null : `${s.id}:${m.fenders}`; S.dims = dims;
    if (!custom) { this._tex(S.used && S.held.key === S.key ? S.held.tex : null); this._lines(!!this._near); return; } this._lines(false);
    const c = this._canvas || (this._canvas = newLiveryCanvas()); drawLivery(c.getContext('2d'), dims, m); this._ownLivery = liveryTexture(c); this._tex(this._ownLivery);
  }

  _neon() {
    const n = this.mods.neon; if (!n) { if (this.neon) this.neon.visible = false; return; }
    if (!this.neon) { const g = new THREE.PlaneGeometry(this.spec.W * 1.9, this.spec.L * 1.25); g.rotateX(-Math.PI / 2); this.neon = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: neonTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.neon.position.y = 0.04; this.neon.renderOrder = 4; this.root.add(this.neon); }
    this.neon.visible = true; this.neon.material.color.setHex(n).multiplyScalar(2.4);
  }

  /** Cria (ou refaz) as rodas do nível detalhado/médio. */
  _wheels() {
    const s = this.spec, m = this.mods, eff = this.eff, tw = tire(s) * (1 + 0.1 * (FENDER_W[m.fenders] || 0) + 0.05 * m.stance + 0.05 * m.tireW), style = m.rims || DEFAULT_RIM[s.style] || 1, mk = m.tireMark || 0, stock = this.heavy || this.moto, axles = this._axles || (this._axles = this._probeSrc().axles || [{ z: s.wheelBase / 2, front: true }, { z: -s.wheelBase / 2, front: false }]);
    if (rimData === undefined && conceptReady()) rimData = conceptRim();
    const key = `${style}:${m.rimSize}:${tw.toFixed(3)}:${eff.track}:${this.hiQ}:${mk}:${m.suspension}`; if (this._wheelKey === key) return; this._wheelKey = key; if (this.levels[2]) { this._drop(this.levels[2]); this.levels[2] = null; if (this.level === 2) { this.level = -1; this._redo = true; } }
    for (const w of this.wheels) this.root.remove(w.pivot); this.wheels = [];
    const hw = s.hero && !m.rims ? HEROES[s.hero].wheel : null; // roda original das carrocerias realistas
    const hiQ = this.hiQ, inc = stock ? 0 : m.rimSize, wheel = (q) => (hw ? buildHeroWheel(s.wheelR, tw, hw, m.rimSize, q === 2 ? hiQ : q, q ? mk : 0) : buildWheel(s.wheelR, tw, style === 8 && q < 2 ? 1 : style, inc, q === 2 ? hiQ : q, q === 2 ? rimData || null : null, q ? mk : 0)), sides = this.moto ? [0] : [1, -1];
    this._wheelSet = { key, hi: () => wheel(2), mid: () => wheel(1), far: () => wheel(0).wheel };
    const half = s.W / 2, tr = this.moto ? 0 : s.model === 'concept' ? half * 0.965 - tw * 0.5 + 0.02 * m.stance + 0.03 * (FENDER_W[m.fenders] || 0) : this.heavy ? half - tw * 0.5 + 0.018   : half - tw * 0.5 - (s.hero ? HEROES[s.hero].wheel.inset ?? 0.012 : 0.035) + (0.018 * m.stance + 0.03 * (FENDER_W[m.fenders] || 0));
    for (const ax of axles) for (const side of sides) {
      const pivot = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group(), [kx, kr, dx = 0] = (!ax.front && HEROES[s.hero]?.wheel.rear) || [1, 1], y = s.wheelR * kr; pivot.position.set(side * (tr - dx), y, ax.z); /* dx: quanto a roda de trás entra na carroceria */ pivot.add(tilt); tilt.add(spin); pivot.rotation.order = 'YXZ'; if (kr !== 1) tilt.scale.set(kx, kr, kr); // roda traseira maior que a dianteira
      this.root.add(pivot); this.wheels.push({ pivot, tilt, spin, hi: null, mid: null, caliper: null, dual: !!ax.dual, front: ax.front, side, z: ax.z, baseY: y, kx, kr, xi: tr - dx - (tw * kx) / 2 });
    }
    this._springsOff(); this._springs();
    this._lvlVis(); if (this._redo) { this._redo = false; this.setLevel(2); }
  }
  /** As malhas das rodas nascem quando o nível de detalhe que as usa aparece pela primeira vez. */
  _wheelParts(n) {
    if (n > 1 || n < 0 || !this.wheels.length || this.wheels[0][n ? 'mid' : 'hi']) return; const S = this._wheelSet, g = n ? S.mid() : S.hi(), add = (w, geo, to) => { const o = new THREE.Mesh(geo, this.mat); to.add(o); return o; };
    for (const w of this.wheels) {
      const o = (w[n ? 'mid' : 'hi'] = add(w, g.wheel, w.spin)); o.castShadow = true; if (w.side < 0) o.rotation.y = Math.PI;
      if (w.dual && !w.twin) { w.twin = add(w, S.mid().wheel, w.spin); w.twin.position.x = -w.side * 0.36; if (w.side < 0) w.twin.rotation.y = Math.PI; }
      if (!n && !this.heavy) { const c = (w.caliper = add(w, g.caliper, w.tilt)); if (this.moto) c.position.x = 0.07; c.rotation.x = w.front ? Math.PI * 0.95 : 0.1; }
    }
  }
  /** Rodas simples, paradas, para entrar na malha do carro visto de longe. */
  _farWheels() {
    const s = this.spec, m = this.mods, F = this._wheelSet, y0 = this.lowerOffset; return { key: `${F.key}:${y0.toFixed(3)}`, stock: !m.rims && !m.rimSize && !m.tireMark && !m.tireW && !m.stance && !m.fenders && !y0, parts: () => { const g = F.far(), out = []; for (const w of this.wheels) { const M = new THREE.Matrix4().makeRotationY(w.side < 0 ? Math.PI : 0); if (w.kr !== 1) M.scale(new THREE.Vector3(w.kx, w.kr, w.kr)); M.setPosition(w.pivot.position.x, s.wheelR * w.kr - y0, w.z); out.push({ geo: g, m: M }); if (w.dual) out.push({ geo: g, m: M.clone().setPosition(w.pivot.position.x - w.side * 0.36, s.wheelR - y0, w.z) }); } return out; } };
  }
  /** Molas, amortecedores e braços visíveis: só no carro que o jogador dirige e no da vitrine, e só de perto. */
  setSusp(on) { on = !!on && MODEL_QUALITY.hiQ > 1; if (this._susp === on) return; this._susp = on; if (!on && !this._show) this._springsOff(); else this._springs(); }
  _springsOff() { for (const w of this.wheels) if (w.spring) { this.root.remove(w.spring, w.arm); w.spring = w.arm = null; } }
  _springs() {
    if (!(this._susp || this._show) || this.moto || this.heavy) return; const s = this.spec, k = this.mods.suspension || 0;
    for (const w of this.wheels) { if (w.spring) continue; w.spring = new THREE.Mesh(springGeo(k), this.mat); w.arm = new THREE.Mesh(armGeo(), this.mat); const wall = s.W / 2 - (s.model === 'concept' ? 0.4 : 0.42); w.sx = w.side * Math.min(w.xi - 0.02, Math.max(wall + 0.05, w.xi - 0.065)); w.sy = s.wheelR * 2 + 0.02; w.ax = w.side * Math.max(0.2, wall - 0.16); w.spring.position.set(w.sx, 0, w.z); w.arm.position.z = w.z; this.root.add(w.spring, w.arm); }
    this._lvlVis(); this.poseSprings();
  }
  /** Estica e comprime cada mola conforme a distância entre a roda e a carroceria. */
  poseSprings() {
    if (this.level !== 0) return; const p = this.pose, up = p.y + this.lowerOffset;
    for (const w of this.wheels) { if (!w.spring) return; const y = w.pivot.position.y, at = (x) => up + w.z * p.pitch + x * p.roll, b = y - 0.03, t = w.sy + at(w.sx); w.spring.position.y = b; w.spring.scale.y = Math.max(0.08, t - b); const ya = this.spec.wheelR - 0.13 + at(w.ax), xb = w.side * w.xi, dy = y - 0.12 - ya, dx = Math.abs(xb - w.ax); w.arm.position.set(w.ax, ya, w.z); w.arm.scale.x = Math.hypot(dx, dy); w.arm.rotation.set(0, w.side < 0 ? Math.PI : 0, Math.atan2(dy, dx), 'YXZ'); }
  }
  _probeSrc() { if (!this._probe) this._probe = bodyFor(this.spec, kitOf(this.mods), 1); return this._probe.src; }

  _drop(l) { if (!l) return; for (const g of l.own) g.dispose(); this.body.remove(l.group); this.root.remove(l.group); release(l.entry); l.idGeo?.dispose(); l.lidGeo?.dispose(); }

  _build(n) {
    const q = [this.hiQ, 1, 0][n], e = bodyFor(this.spec, kitOf(this.mods), q, n === 2 ? this._farWheels() : null), g = new THREE.Group(), l = { group: g, entry: e, own: [], meshes: {} }, P = e.src.points, mesh = (name, parent, mat = this.mat, cast = true) => { if (!e.geo[name]) return null; const m = new THREE.Mesh(e.geo[name], mat); m.castShadow = cast; m.receiveShadow = true; parent.add(m); l.meshes[name] = m; return m; };
    mesh('body', g); const gl = mesh('glass', g, this.glassMat, false); if (gl) gl.renderOrder = 3;
    const lid = e.geo.hood && e.src.f.lidPlate /* placa presa à tampa do motor (Fusca): sobe junto com ela */; if (n < 2) { l.idGeo = idGeometry(lid ? { ...e.src.f, plateR: null } : e.src.f, e.src.shape); const id = new THREE.Mesh(l.idGeo, this.idMat); g.add(id); }
    if (e.geo.door) { const piv = e.src.doorAt || P.door, dg = new THREE.Group(); dg.position.set(...piv); g.add(dg); const o = e.src.doorAt ? [0, 0, 0] : [-piv[0], -piv[1], -piv[2]]; for (const [nm, mt] of [['door', this.mat], ['doorGlass', this.glassMat]]) { const m = mesh(nm, dg, mt, nm === 'door'); if (m) { m.position.set(...o); if (nm !== 'door') m.renderOrder = 3; m.userData.off = piv; } } l.door = dg; }
    if (e.geo.hood) { const at = e.src.f.hoodAt, hg = new THREE.Group(); hg.position.set(...at); g.add(hg); const m = mesh('hood', hg); m.position.set(-at[0], -at[1], -at[2]); m.userData.off0 = true; if (lid) { const pg = idGeometry({ plateR: e.src.f.plateR, plateScale: e.src.f.plateScale, rearTilt: e.src.f.rearTilt }, e.src.shape), pm = new THREE.Mesh(pg, this.idMat); pm.position.copy(m.position); hg.add(pm); l.lidGeo = pg; } l.hood = hg; l.hoodDir = e.src.f.bay.dir; }
    if (n === 0 || (n === 1 && this.moto)) { const col = new THREE.Group(), sw = new THREE.Group(); col.position.set(...P.wheel); col.rotation.x = P.wheelTilt; col.add(sw); g.add(col); if (e.geo.steer) mesh('steer', sw); else { const m = new THREE.Mesh(steeringGeo(P.wheelR, this.spec.H < 1.4), this.mat); sw.add(m); } if (e.src.concept) { col.rotation.x = 0; } l.steer = sw; l.column = col; }
    const cl = this.moto ? P.cluster : e.src.f.cluster; if (n === 0 && cl) { const c = new THREE.Mesh(new THREE.PlaneGeometry(...(this.moto ? [0.13, 0.065] : e.src.f.clusterSize || [0.3, 0.1])), hiddenMat); c.position.set(...cl); c.rotation.set(this.moto ? 0.7 : -(e.src.f.clusterTilt ?? 0.2), Math.PI, 0, 'YXZ'); (this.moto ? l.steer : g).add(c); l.cluster = c; if (e.src.f.screen) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.226, 0.128), hiddenMat); s.position.set(...e.src.f.screen); s.rotation.set(0.12, Math.PI, 0, 'YXZ'); g.add(s); l.screen = s; } }
    if (n < 2 && e.src.sign) { const S = e.src.sign, mk = (t, w, h, fg, bg, em) => { const x = textSign(t, fg, bg), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: x, emissive: em ? 0xffffff : 0, emissiveMap: em ? x : null, emissiveIntensity: 1.3, roughness: 0.6 })); g.add(m); return m; }; if (S.front) { const m = mk('110 CIRCULAR · CENTRO', S.front[3], S.front[4], '#ffb000', '#0a0a0a', true); m.position.set(...S.front.slice(0, 3)); } if (S.side) for (const s of [1, -1]) { const m = mk('WISETECH LOGÍSTICA', S.side[3], S.side[3] / 8, '#1e6091', '#e4e4e6', false); m.position.set(S.side[0] * s, S.side[1], S.side[2]); m.rotation.y = (s * Math.PI) / 2; } }
    this.body.add(g); g.visible = false; for (const d of this.dents) this._dent(l, d); return l;
  }

  /** Na vitrine há um carro só: ele usa sempre o detalhe máximo (portas e capô que abrem), em qualquer aparelho. */
  get hiQ() { return this._show ? 2 : MODEL_QUALITY.hiQ; }
  showcase(on) {
    const was = this.hiQ; this._show = !!on; if (this._near) this._id(); if (on) this._springs(); else if (!this._susp) this._springsOff(); if (this.hiQ === was || !this.levels[0]) { this.refreshPose(); return; } const lv = this.level; this._drop(this.levels[0]); this.levels[0] = null; this.level = -1; this.setLevel(Math.max(0, lv)); this._wheels(); this._lvlVis(); this.refreshPose();
  }

  /** 0 perto, 1 médio, 2 longe, 3 invisível. Constrói sob demanda. Devolve true se construiu. */
  setLevel(n) {
    if (n === this.level) return false; let built = false; if (n < 3 && !this.levels[n]) { this.levels[n] = this._build(n); built = true; }
    this.level = n; this._lvlVis(); if (this._probe && this.levels[1]) { release(this._probe); this._probe = null; } this.refreshPose(); return built;
  }
  /** Monta um nível antes da hora, com o jogo parado, para a troca depois ser instantânea. Devolve true se havia o que montar. */
  prepare(n) { if (this.levels[n]) return false; this.levels[n] = this._build(n); return true; }
  _lvlVis() { const n = this.level; this._wheelParts(n); this._textures(n < 2 && n >= 0); this.root.visible = n < 3; for (let i = 0; i < 3; i++) if (this.levels[i]) this.levels[i].group.visible = i === n; for (const w of this.wheels) { w.pivot.visible = n < 2; if (w.hi) w.hi.visible = n === 0; if (w.mid) w.mid.visible = n === 1; if (w.caliper) w.caliper.visible = n === 0; if (w.spring) w.spring.visible = w.arm.visible = n === 0; } const l = this.levels[n]; this.steering = l?.steer || null; this.clusterMesh = l?.cluster || null; this.screenMesh = l?.screen || null; }
  /** Bem longe, troca a malha do nível 2 pela silhueta (uns 700 triângulos em vez de 5 mil). */
  setTiny(on) {
    const l = this.levels[2], m = l?.meshes.body; if (!m || !!l.full === on) return; if (on) { l.full = m.geometry; m.geometry = l.entry.geo.tiny ||= clusterGeo(l.entry.geo.body, this.heavy ? 0.34 : this.moto ? 0.1 : 0.2); } else { m.geometry = l.full; l.full = null; }
  }
  setInstruments(cl, sc) { const l = this.levels[0]; if (l?.cluster) l.cluster.material = cl || hiddenMat; if (l?.screen) l.screen.material = sc || hiddenMat; }

  refreshPose() {
    const p = this.pose, l = this.levels[this.level]; this.body.rotation.x = -p.pitch; this.body.rotation.z = p.roll; this.body.position.y = p.y + this.lowerOffset; if (!l) return; this.poseSprings();
    if (l.door) { const sc = this.spec.model === 'concept'; l.door.rotation.set(sc ? -p.door * 0.95 : 0, sc ? -p.door * 0.18 : -p.door * 1.1, 0); }
    if (l.hood) { l.hood.rotation.x = -l.hoodDir * p.hood * 0.98; const on = p.hood > 0.01 || !!(this._show && l.entry.src.f.glassBay); /* motor central aparece pelo vidro na vitrine */ if (on && !l.engine) this._engine(l); if (l.engine) l.engine.visible = on; }
    if (l.steer) { if (this.moto) l.steer.rotation.y = p.steer; else if (l.entry.src.concept) l.steer.setRotationFromAxisAngle(COLAX, p.steer * 7); else l.steer.rotation.z = -p.steer * 7.5; }
  }

  get hasHood() { return !(this.moto || this.heavy || this.spec.model === 'concept' || this.spec.style === 'van' || HEROES[this.spec.hero]?.fixedHood); }
  /** Motor visível sob o capô, montado conforme as peças instaladas (só existe depois que o capô abre). */
  _engine(l) {
    const m = this.mods, s = this.spec, sw = m.swap, ind = (m.induction && m.induction !== 0 ? m.induction : sw ? sw.induction : s.induction) || 'na', COVER = { small: [0.02, 0.02, 0.022], four: [0.42, 0.02, 0.02], six: [0.02, 0.05, 0.16], v8: [0.02, 0.09, 0.32], v12: [0.5, 0.05, 0.02], w16: [0.05, 0.05, 0.055], rotary: [0.3, 0.3, 0.32], boxer: [0.02, 0.02, 0.022] }, snd = sw?.sound || s.sound || (s.cyl === 4 ? 'four' : s.cyl < 4 ? 'small' : 'six');
    const g = engineGeometry(l.entry.src.f.bay, { cyl: sw?.cyl || s.cyl, ind, sound: (sw?.cyl || s.cyl) === 6 && !['rotary', 'boxer'].includes(snd) ? ((sw ? sw.block === 'v6' : (s.hero && !s.straight) || s.style === 'gt' || s.style === 'limo') ? 'v6' : 'six') : snd, cover: s.hero && !sw ? HEROES[s.hero].cover : COVER[snd] || [0.05, 0.05, 0.055], cooler: ind !== 'na' && (m.intercooler > 0 || (s.induction || 'na') !== 'na'), cooling: m.cooling, intake: m.intake > 0, turbo: m.turboSize || 0, brace: m.suspension > 1 || m.rollcage > 0, electric: sw ? !!sw.electric : !!s.electric });
    if (l.engine) l.engine.geometry = g; else { l.engine = new THREE.Mesh(g, this.mat); l.engine.castShadow = l.engine.receiveShadow = true; l.group.add(l.engine); }
  }

  setLights(o) { const L = Object.assign(this.lights, o), u = this.u, k = Settings.light(1, 0.45); u.uL.value.set(L.head * k, L.brake * k, L.reverse * k, L.dash); u.uSig.value.set(L.left * (0.4 + 0.6 * k), L.right * (0.4 + 0.6 * k)); }

  // -------------------------------------------------------------- amassados
  /** Amassa a carroceria: ponto e direção no espaço do veículo; depth em metros. */
  deform(x, y, z, nx, nz, depth, r = 0.55) {
    depth = Math.min(depth, 0.2); if (depth < 0.012) return; const near = this.dents.filter((d) => Math.hypot(d.x - x, d.z - z) < 0.45).reduce((a, d) => a + d.depth, 0); depth = Math.min(depth, 0.3 - near); if (depth < 0.01) return;
    const d = { x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), nx: +nx.toFixed(2), nz: +nz.toFixed(2), depth: +depth.toFixed(3), r }; if (this.dents.length > 28) this.dents.shift(); this.dents.push(d); this.setTiny(false); for (const l of this.levels) if (l) this._dent(l, d);
  }
  _dent(l, d) {
    for (const nm of ['body', 'glass', 'door', 'doorGlass', 'hood']) { const m = l.meshes[nm]; if (!m) continue; const off = m.userData.off && l.entry.src.doorAt ? m.userData.off : [0, 0, 0]; let g = m.geometry; if (g.userData.shared) { g = g.clone(); g.userData = {}; m.geometry = g; l.own.push(g); }
      const P = g.attributes.position, N = g.attributes.normal, a = P.array, b = N.array, r2 = d.r * d.r, ry = 0.62; let hit = false;
      for (let i = 0; i < P.count; i++) { const x = a[i * 3] + off[0], y = a[i * 3 + 1] + off[1], z = a[i * 3 + 2] + off[2], dx = x - d.x, dy = (y - d.y) * ry, dz = z - d.z, q = (dx * dx + dy * dy + dz * dz) / r2; if (q >= 1) continue; hit = true; const w = (1 - q) * (1 - q), h1 = Math.sin(x * 31 + y * 17 + z * 23), h2 = Math.sin(x * 19 - y * 37 + z * 29), k = d.depth * w; a[i * 3] += d.nx * k * (1 + 0.35 * h1) ; a[i * 3 + 1] += k * 0.25 * h2; a[i * 3 + 2] += d.nz * k * (1 + 0.35 * h2); const c = Math.min(1, d.depth * 7) * w * 60; b[i * 4] = clamp(b[i * 4] + h1 * c, -127, 127); b[i * 4 + 1] = clamp(b[i * 4 + 1] + h2 * c, -127, 127); b[i * 4 + 2] = clamp(b[i * 4 + 2] - h1 * h2 * c, -127, 127); }
      if (hit) { P.needsUpdate = true; N.needsUpdate = true; } }
  }
  setDamage(k) { this.u.uDamage.value = k; this.glassMat.userData.crack.value = clamp((k - 0.35) * 1.8, 0, 1); }
  repair() { this.setTiny(false); this.dents = []; this.setDamage(0); for (const l of this.levels) if (l) { for (const nm in l.meshes) if (l.entry.geo[nm]) l.meshes[nm].geometry = l.entry.geo[nm]; for (const g of l.own) g.dispose(); l.own = []; } }

  dispose() { this._lines(false); for (const l of this.levels) this._drop(l); if (this._probe) release(this._probe); this.mat.dispose(); this.glassMat.dispose(); this.idMat.dispose(); this._idTex?.dispose(); this._ownLivery?.dispose(); this.neon?.geometry.dispose(); this.neon?.material.dispose(); }
}
/** Cor da luz dos faróis: branca, amarela, azulada. */
/** Cor de bancos e detalhes quando o dono não escolheu outra. */
const INTERIOR = { lfa: 0x6e1a1c, raptor: 0x1d1e21, laferrari: 0x1c1c1e, camaro: 0x17181a, ftype: 0x2a1512, ora: 0x3a3f3d, kombi: 0x5a4a38, fusca: 0x3a352e, civic: 0x1d1e22, celta: 0x33353a, hatch: 0x34373c, hothatch: 0x1c1d20, van: 0xa08a63, sedan: 0x4a4e55, limo: 0x9a7448, suv: 0x5a4632, jeep: 0x3a3d33, pickup: 0x47423a, sport: 0x7a1518, muscle: 0x1b1b1d, classic: 0x8a5a2b, midus: 0x8c1a1a, driftcoupe: 0x23252a, rotor: 0x1b1b1d, rally: 0x1b3a7a, gt: 0x2a2b2f, gtr: 0x1c1d21, gol: 0x24272d, golg4: 0x2b2d31, uno: 0x24262b, jetta: 0x1d1e22, ram: 0x2e2a27, r34: 0x1b1c20, rx7: 0x1a1a1c, brz: 0x1c1c1f, f458: 0x8a5a34, jesko: 0x3a2214, x6: 0x2a1a1c, m6: 0x1f2024, m4: 0x3a2417, charger: 0x17181a, mustang: 0x1d1e22, huracan: 0x1c1c20, carrera: 0x231f1e, gt3rs: 0x17181a, p1: 0x1a1b1d, chiron: 0x6b3a22, dragster: 0x17181a, amggt3: 0x17181a, amgone: 0x1b2a2a, f599: 0x3a3b3f, c037: 0x5a3a26, supra: 0x1f2023, challenger: 0x1b1b1d, roadster: 0x1a1b1e, rearcoupe: 0x6b3a22, fastback: 0x8a7a66, berlinetta: 0x8c1a1a, supercar: 0x26272b, hyper: 0x1d1d20, ev: 0xb9b4aa, truck: 0x30343b, bus: 0x1f4e8c, moto: 0x1a1a1a };
const COLAX = new THREE.Vector3(0, 0.3694, -0.9293).normalize();
export function buildVehicleModel(spec, color, plate, mods, eff, far) { return new VehicleModel(spec, color, plate, mods, eff, far); }

/** Posições no mundo só do que está à mostra: cada carro tem dezenas de peças dos outros níveis de detalhe esperando escondidas. */
function onlyShown() {
  if (this.matrixAutoUpdate) this.updateMatrix(); this.parent ? this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix) : this.matrixWorld.copy(this.matrix); this.matrixWorldNeedsUpdate = false; if (this.visible) shown(this);
}
function shown(o) { for (const c of o.children) { if (!c.visible) continue; if (c.matrixAutoUpdate) c.updateMatrix(); c.matrixWorld.multiplyMatrices(o.matrixWorld, c.matrix); c.matrixWorldNeedsUpdate = false; if (c.children.length) shown(c); } }

/** Deixa prontas as malhas de um modelo (médio e longe), para ele entrar no trânsito sem engasgo. Devolve false se já estavam prontas. */
export function warmModel(spec, mid = false) { const id = spec.id + (mid ? '|1' : ''); if (warm.has(id)) return false; warm.add(id); const m = new VehicleModel(spec, 0xffffff, '', {}, spec, true); if (mid) m.prepare(1); else m.setTiny(true); m.dispose(); return true; }
const warm = new Set();
export const isWarm = (id, mid = false) => warm.has(id + (mid ? '|1' : ''));
