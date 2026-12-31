/**
 * Showroom — ambientes internos onde o carro é exibido em 360°: oficina, concessionária e garagem.
 * É uma cena separada da cidade, com iluminação própria, mapa de reflexos de estúdio e piso espelhado.
 */
import * as THREE from 'three';
import { indoorLight } from './worldLight.js';
import { MeshBatch } from '../world/MeshBatch.js';
import { CarGround } from './CarGround.js';
import { PlanarReflection } from './PlanarReflection.js';
import { pbrSet, tex, holdTextures } from './assets.js';
import { damp } from '../core/MathUtils.js';
import { wisetech } from '../world/wisetechLogo.js';

/**
 * Vistas da câmera. Cada uma aponta para o lugar de verdade daquele carro (eixos, capô, escape, banco) e diz o
 * tamanho do assunto; a CameraController acha a distância que faz ele caber na área livre da tela.
 * s = ficha, m = VehicleModel, w = proporção da área livre (largura ÷ altura). yaw 0 = de frente.
 */
const src = (m) => m.levels[0]?.entry.src || m.entry?.src || {}, axle = (m, s, i) => m._axles?.[i]?.z ?? (i ? -1 : 1) * s.wheelBase / 2;
/** Quanto cada aerofólio passa do teto: a vista traseira abre para caber. */
const WING = { 3: 0.06, 4: 0.1, 6: 0.1, 7: 0.3, 8: 0.2, 30: 0.04, 31: 0.08, 32: 0.05, 33: 0.32, 35: 0.4 };
export const VIEWS = {
  geral: { label: 'Geral', f: (s) => ({ target: [0, s.H * 0.46, 0], yaw: 0.72, pitch: 0.17, size: [s.W, s.H, s.L] }) },
  frente: { label: 'Frente', f: (s) => ({ target: [0, s.H * 0.45, s.L * 0.4], yaw: 0.2, pitch: 0.08, size: [s.W * 1.04, s.H, 0.7] }) },
  lado: { label: 'Lateral', f: (s) => ({ target: [0, s.H * 0.46, 0], yaw: Math.PI / 2, pitch: 0.05, size: [s.W, s.H, s.L] }) },
  traseira: { label: 'Traseira', f: (s, m) => { const w = WING[m.mods?.spoiler] || 0; return { target: [0, s.H * 0.45 + w * 0.4, -s.L * 0.4], yaw: Math.PI - 0.32, pitch: 0.12, size: [s.W * 1.04, s.H + w, 0.7] }; } },
  rodaD: { label: 'Roda dianteira', f: (s, m) => ({ target: [s.style === 'moto' ? 0.05 : s.W * 0.46, s.wheelR * 1.04, axle(m, s, 0)], yaw: Math.PI / 2 - 0.32, pitch: 0.09, size: [0.25, s.wheelR * 2.5, s.wheelR * 2.5] }) },
  rodaT: { label: 'Roda traseira', f: (s, m) => ({ target: [s.style === 'moto' ? 0.05 : s.W * 0.46, s.wheelR * 1.04, axle(m, s, 1)], yaw: Math.PI / 2 + 0.32, pitch: 0.09, size: [0.25, s.wheelR * 2.5, s.wheelR * 2.5] }) },
  motor: { label: 'Motor', has: (s, m) => m.hasHood, hood: 1, f: (s, m) => { const b = src(m).f?.bay, z = b ? (b.z0 + b.z1) / 2 : s.L * 0.3, back = z < 0; return { target: [0, b ? b.yT - 0.08 : s.H * 0.55, z], yaw: back ? Math.PI - 0.3 : 0.3, pitch: 0.72, size: [s.W * 0.78, 0.3, b ? Math.abs(b.z1 - b.z0) : 1] }; } },
  asa: { label: 'Aerofólio', has: (s) => !['moto', 'truck', 'bus', 'van'].includes(s.style), f: (s, m) => { const f = src(m).f, z = f ? f.zR : -s.L / 2; return { target: [0, (f?.top?.(z + 0.2) ?? s.H * 0.65) + 0.16, z + 0.2], yaw: Math.PI - 0.6, pitch: 0.3, size: [s.W * 0.92, 0.6, 0.5] }; } },
  escape: { label: 'Escapamento', has: (s, m) => !s.electric && !!src(m).points?.exhaust?.length, f: (s, m) => { const e = src(m).points.exhaust, a = e[0], side = Math.abs(a[0]) > s.W * 0.46 || m.mods?.exhaustTip > 10 || s.style === 'moto'; return side ? { target: [a[0] * 0.8, a[1] + 0.05, a[2] + 0.15], yaw: Math.sign(a[0] || 1) * (Math.PI / 2 + 0.5), pitch: 0.1, size: [0.3, 0.5, 0.9] } : { target: [0, a[1] + 0.12, a[2] + 0.1], yaw: Math.PI - 0.35, pitch: 0.06, size: [s.W * 0.86, 0.5, 0.3] }; } },
  interior: { label: 'Interior', has: (s, m) => m.hasDoor && !!src(m).points?.seat && s.style !== 'moto', door: 1, f: (s, m) => { const p = src(m).points, b = p.seat; return { target: [b[0] * 0.75, b[1] + 0.28, b[2] + 0.2], yaw: Math.PI / 2 + 0.28, pitch: 0.2, size: [0.7, 0.86, 1.15] }; } },
  baixo: { label: 'Por baixo', has: (s, m) => !m.moto && !m.heavy, lift: 1, f: (s, m, w) => ({ target: [0, 0.2, 0], yaw: w > 1.1 ? 2.32 : 2.8, pitch: -0.56, size: [s.W, 0.3, s.L * (w > 1.1 ? 0.7 : 0.42)] }) },
  cima: { label: 'De cima', f: (s, m, w) => ({ target: [0, s.H * 0.5, 0], yaw: w > 1.15 ? Math.PI / 2 : 0.001, pitch: 1.38, size: [s.W, s.H * 0.4, s.L] }) },
};
export const viewsOf = (v) => Object.entries(VIEWS).filter(([, w]) => !w.has || w.has(v.spec, v.model));
const LIFT = 1.85; // altura do elevador erguido
const INDOOR = { fixed: true, night: 0.45, elevation: -1, sunDir: new THREE.Vector3(0, 1, 0), sun: { color: new THREE.Color(1, 1, 1) }, w: { fog: 0, rain: 0, cloud: 0 } };

export class Showroom {
  constructor(game) { this.g = game; this.kind = null; this.v = null; this.rooms = {}; this.spin = 0; }
  get active() { return !!this.kind; }

  _init() {
    if (this.scene) return; const g = this.g, S = (this.scene = new THREE.Scene()); S.background = new THREE.Color(0x0b0d0f);
    // mapa de reflexos: caixas de luz de estúdio
    const e = new THREE.Scene(), box = (x, y, z, w, h, d, i, c = 0xffffff) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); e.add(m); };
    const r = new THREE.Mesh(new THREE.BoxGeometry(24, 8, 24), new THREE.MeshBasicMaterial({ color: 0x15181b, side: THREE.BackSide })); r.position.y = 3; e.add(r); const fl = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshBasicMaterial({ color: 0x24282b })); fl.rotation.x = -Math.PI / 2; fl.position.y = -0.95; e.add(fl);
    for (const x of [-3.6, 0, 3.6]) box(x, 5.2, 0, 1.1, 0.1, 13, 9); box(-9, 2.6, 0, 0.1, 2.2, 10, 2.4, 0xd7e6ff); box(9, 2.6, 0, 0.1, 2.2, 10, 2, 0xffe8c8); box(0, 2.4, 11, 9, 1.4, 0.1, 1.6);
    const pm = new THREE.PMREMGenerator(g.renderer); this.env = pm.fromScene(e, 0.02).texture; pm.dispose(); S.environment = this.env; S.environmentIntensity = 0.85;
    const key = (this.key = new THREE.SpotLight(0xfff4e2, 120, 30, 0.75, 0.7, 1.7)); key.position.set(3.5, 7.2, 4.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.camera.near = 2; key.shadow.camera.far = 16; S.add(key, key.target);
    const rim = (this.rimL = new THREE.SpotLight(0xbfd8ff, 80, 26, 0.8, 0.8, 1.7)); rim.position.set(-5, 6, -6); S.add(rim, rim.target); S.add((this.hemi = new THREE.HemisphereLight(0xe8eef4, 0x3a3630, 0.75)));
    this.ground = new CarGround(S, 1); this.refl = new PlanarReflection(g.renderer, 0.002); this.reflK = { value: 0.6 };
  }

  _room(kind) {
    if (this.rooms[kind]) return this.rooms[kind]; if (kind === 'loja') return this._store(); const G = new THREE.Group(), W = 9.4, D = 10.4, H = 6.4, b = new MeshBatch(), lit = new MeshBatch(), plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }), glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    const wall = (w, h, x, y, z, ry, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; G.add(m); return m; };
    const floorMat = new THREE.MeshStandardMaterial({ ...pbrSet('piso_oficina', kind === 'garagem' ? [5, 5] : [4, 4], 0.7), color: kind === 'garagem' ? 0xb9bcbd : 0xffffff });
    this.refl.apply(floorMat, { value: 0.16 }, 0.012); const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; G.add(floor); G.userData.floor = floor;
    const wm = new THREE.MeshStandardMaterial({ map: tex('l_reboco_c.webp', { srgb: true, repeat: [7, 2] }), normalMap: tex('l_reboco_n.webp', { repeat: [7, 2] }), color: kind === 'garagem' ? 0xd6dadb : 0xf1efe6, roughness: 0.85 }), dm = new THREE.MeshStandardMaterial({ ...pbrSet('porta_aco', [3, 2], 1), color: kind === 'oficina' ? 0xc9ccc8 : 0xa5acb0 });
    wall(W * 2, H, 0, H / 2, -D, 0, wm); wall(W * 2, H, 0, H / 2, D, Math.PI, dm); wall(D * 2, H, -W, H / 2, 0, Math.PI / 2, wm); wall(D * 2, H, W, H / 2, 0, -Math.PI / 2, wm); const roof = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), new THREE.MeshStandardMaterial({ color: 0x6b7276, roughness: 0.9, emissive: 0x565d61 })); roof.rotation.x = Math.PI / 2; roof.position.y = H; G.add(roof);
    for (const x of [-3.6, 0, 3.6]) { lit.box(x, H - 0.24, 0, 0.5, 0.06, 13, [5, 5, 4.7]); b.box(x, H - 0.18, 0, 0.66, 0.1, 13.2, 0x565c60); } for (let k = -3; k <= 3; k++) b.box(0, H - 0.12, k * 3, W * 2, 0.12, 0.16, 0x8a9296);
    const sgn = (t, col, x, y, z, ry, w) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d'); g.font = '800 128px "Barlow Condensed", "Arial Narrow", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, 512, 84, 1000); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.156), new THREE.MeshBasicMaterial({ map: tx, transparent: true, color: new THREE.Color(1.9, 1.9, 1.9) })); m.position.set(x, y, z); m.rotation.y = ry; G.add(m); };
    { const c = kind === 'oficina' ? 0x1d6a50 : 0x3c4a55; b.box(0, 0, -D + 0.015, W * 2, 1.35, 0.03, c); for (const q of [1, -1]) b.box(q * (W - 0.015), 0, 0, 0.03, 1.35, D * 2, c); b.box(0, 1.35, -D + 0.02, W * 2, 0.07, 0.04, 0xffc51f); for (const q of [1, -1]) b.box(q * (W - 0.02), 1.35, 0, 0.04, 0.07, D * 2, 0xffc51f); } // barra pintada
    if (kind === 'oficina') {
      sgn('OFICINA DO JORGE', '#ffc51f', 0, 4.5, -D + 0.06, 0, 7);
      { const S = this.g.textures.signs, p = new MeshBatch(); for (const [x, y, w, h, k] of [[-4.6, 2.75, 1.4, 2.1, 'DEV_POSTER'], [4.6, 2.75, 1.4, 2.1, 'DRAG_POSTER'], [0, 3.45, 4.4, 0.55, 'DEV']]) p.plate(x, y, -D + 0.05, w, h, 0, S.uvOf(k)); G.add(p.toMesh(new THREE.MeshStandardMaterial({ map: S.map, roughness: 0.7 }), {})); } // pôsteres e placa com a assinatura do jogo
      for (let k = 0; k < 3; k++) { const z = -6.5 + k * 1.75, x = -W + 0.62; b.box(x, 0.14, z, 0.95, 1.1, 1.55, 0xb3271e); for (let d = 0; d < 5; d++) { b.box(x + 0.49, 0.2 + d * 0.2, z, 0.02, 0.16, 1.45, 0xd23a2d); b.box(x + 0.515, 0.3 + d * 0.2, z, 0.03, 0.025, 1.0, 0xcfd4d6); } }
      b.box(-W + 0.6, 0.86, 2.4, 1.1, 0.09, 5, 0x6d5136); for (const z of [0.1, 4.7]) b.box(-W + 0.6, 0, z, 0.9, 0.86, 0.1, 0x4b5054); b.box(-W + 0.06, 1.35, 2.4, 0.04, 1.5, 4.8, 0x39424a);
      for (let k = 0; k < 14; k++) b.box(-W + 0.11, 1.55 + (k % 3) * 0.36, 0.4 + k * 0.31, 0.03, 0.12 + ((k * 7) % 5) * 0.06, 0.05, [0xcdd2d4, 0xe0a92c, 0xb3271e, 0x9aa1a5][k % 4]); // painel de ferramentas
      for (let s = 0; s < 3; s++) for (let k = 0; k < 4; k++) b.cylinder(W - 0.8 - (s % 2) * 0.05, k * 0.235, -7.6 + s * 1.05, 0.36, 0.225, 20, 0x17191b);
      b.box(W - 0.5, 0, 0.5, 0.8, 1.5, 1.2, 0x2f7d53); b.box(W - 0.5, 1.5, 0.5, 0.6, 0.45, 0.9, 0x1d2022); lit.box(W - 0.81, 1.56, 0.5, 0.02, 0.32, 0.7, [0.2, 1.1, 0.7]); b.box(W - 0.4, 0, 4.4, 0.6, 2.1, 3, 0x4e565b); for (let k = 0; k < 4; k++) b.box(W - 0.42, 0.4 + k * 0.48, 4.4, 0.66, 0.05, 3, 0x7b858b); for (let k = 0; k < 9; k++) b.box(W - 0.42, 0.45 + (k % 3) * 0.48, 3.3 + Math.floor(k / 3) * 0.95, 0.42, 0.28, 0.6, [0x8a6b42, 0x2f5f97, 0xb08a4f][k % 3]);
      for (const s of [1, -1]) { b.box(s * 1.9, 0.003, 0.2, 0.09, 0.004, 7.4, 0xe2b016); b.box(0, 0.003, 0.2 + s * 3.7, 3.89, 0.004, 0.09, 0xe2b016); } b.box(3.3, 0, -3.2, 0.34, 1.15, 0.26, 0x1f5fa8); b.box(3.3, 0.95, -3.05, 0.2, 0.14, 0.04, 0x15181b); lit.box(3.26, 1.0, -3.028, 0.03, 0.03, 0.01, [0.2, 2.2, 0.5]); lit.box(3.34, 1.0, -3.028, 0.03, 0.03, 0.01, [2.4, 0.2, 0.15]); // demarcação e comando do elevador
    } else {
      for (const [x, z] of [[-W + 0.3, -5], [W - 0.3, -5], [-W + 0.3, 5], [W - 0.3, 5]]) { b.box(x, 0, z, 0.55, H, 0.55, 0xb9bbb8); for (let k = 0; k < 5; k++) b.box(x, 0.15 + k * 0.26, z, 0.57, 0.13, 0.57, k % 2 ? 0x1c1e20 : 0xe6b414); }
      for (const s of [1, -1]) b.box(s * 1.75, 0.003, 0, 0.1, 0.004, 6.2, 0xf1efe8); b.box(0, 0.003, -3.1, 3.6, 0.004, 0.1, 0xf1efe8); b.box(0, 0, -D + 0.45, 7, 2, 0.6, 0x4e565b); for (let k = 0; k < 10; k++) b.box(-3 + k * 0.67, 1.0 + (k % 2) * 0.55, -D + 0.5, 0.45, 0.35, 0.45, [0x8a6b42, 0xb3271e, 0x2f5f97][k % 3]); sgn('SUA GARAGEM', '#f4f2ec', 0, 4.3, -D + 0.06, 0, 5.4);
    }
    const m = b.toMesh(plain, { castShadow: true, receiveShadow: true }); G.add(m); const l = lit.toMesh(glow, {}); G.add(l); this.rooms[kind] = G; G.userData.solid = m; return G;
  }

  /**
   * Salão da concessionária: parede ripada com a marca, painéis claros com linhas de luz, teto branco com moldura
   * luminosa e piso polido. Paredes, teto e móveis são uma malha só; as luzes, outra; marca e quadros, mais duas.
   */
  _store() {
    const G = new THREE.Group(), W = 9.4, D = 10.4, H = 6.4, b = new MeshBatch(), lit = new MeshBatch(), LINE = [1.75, 1.62, 1.36], WOOD = 0x6f4c31, SLAT = 0x8a6242, WALL = 0xd8d2c6, INK = 0x1b1e21;
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x6b675f, roughness: 0.32, metalness: 0.05 }); this.refl.apply(floorMat, { value: 0.2 }, 0.012); const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; G.add(floor); G.userData.floor = floor;
    // paredes: ripado no fundo, painéis claros dos lados e a fachada de vidro escuro atrás da câmera
    b.quad([-W, 0, -D], [W, 0, -D], [W, H, -D], [-W, H, -D], WALL); b.quad([-W, 0, D], [-W, 0, -D], [-W, H, -D], [-W, H, D], WALL); b.quad([W, 0, -D], [W, 0, D], [W, H, D], [W, H, -D], WALL); b.quad([W, 0, D], [-W, 0, D], [-W, H, D], [W, H, D], 0x141b22);
    b.box(0, 0, -D + 0.05, 12.4, H, 0.1, WOOD); for (let k = 0; k < 31; k++) b.box(-6 + k * 0.4, 0, -D + 0.14, 0.2, H, 0.1, SLAT, { bottom: false }); for (const s of [1, -1]) { lit.box(s * 6.28, 0, -D + 0.06, 0.05, H, 0.05, LINE); for (const z of [-5.2, 0, 5.2]) { lit.box(s * (W - 0.03), 0.35, z - 2.45, 0.03, H - 1.1, 0.05, LINE); b.box(s * (W - 0.02), 0, z, 0.04, 0.16, 4.9, INK); } }
    for (let k = -2; k <= 2; k++) b.box(k * 3.7, 0, D - 0.06, 0.1, H, 0.12, INK); b.box(0, 3.1, D - 0.06, W * 2, 0.1, 0.12, INK);
    // teto branco (cor própria: a luz vem dele) com moldura de luz sobre o carro
    lit.quad([-W, H, -D], [W, H, -D], [W, H, D], [-W, H, D], [0.5, 0.48, 0.44]); for (const s of [1, -1]) { lit.box(s * 3.4, H - 0.1, 0, 0.16, 0.05, 9.6, [2.6, 2.45, 2.15]); lit.box(0, H - 0.1, s * 4.72, 6.96, 0.05, 0.16, [2.6, 2.45, 2.15]); lit.box(s * 6.6, H - 0.06, 0, 0.06, 0.03, 18, LINE); }
    // plataforma do carro com um filete de luz
    b.cylinder(0, 0, 0, 3.4, 0.012, 56, 0x33383c); for (let k = 0; k < 64; k++) { const P = (i, r) => [Math.cos((i / 64) * Math.PI * 2) * r, 0.014, Math.sin((i / 64) * Math.PI * 2) * r]; lit.quad(P(k, 3.42), P(k + 1, 3.42), P(k + 1, 3.47), P(k, 3.47), LINE); }
    // balcão da recepção, aparador sob a marca e um sofá junto da parede
    b.box(-6.9, 0, -6.6, 3.1, 1.02, 0.85, INK); b.box(-6.9, 1.02, -6.6, 3.3, 0.05, 1, 0xe9e5dc); lit.box(-6.9, 0.06, -6.16, 2.9, 0.04, 0.02, LINE); b.box(0, 0.35, -D + 0.45, 5.4, 0.5, 0.5, INK); lit.box(0, 0.3, -D + 0.5, 5.2, 0.03, 0.03, LINE);
    b.box(W - 0.75, 0.12, -4.6, 0.95, 0.32, 2.8, 0x7a5b41); b.box(W - 0.32, 0.12, -4.6, 0.26, 0.76, 2.8, 0x6b4e37); for (const z of [-5.86, -3.34]) b.box(W - 0.72, 0.12, z, 1.05, 0.5, 0.24, 0x6b4e37);
    // marca acesa na parede ripada e quadros nas laterais
    { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); wisetech(g, 312, 10, 400, '#fff', 'simbolo'); g.font = '700 104px "Barlow Condensed", "Arial Narrow", Arial'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('WISETECH MOTORS', 512, 330, 1000); g.fillStyle = '#d8b36a'; g.fillRect(212, 368, 600, 5); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshBasicMaterial({ map: tx, transparent: true, color: new THREE.Color(1.25, 1.22, 1.15) })); m.position.set(-2.4, 3.3, -D + 0.22); G.add(m); }
    { const S = this.g.textures.signs, p = new MeshBatch(); for (const [s, z, k] of [[-1, -2.6, 'VELOZES_POSTER'], [-1, 2.6, 'CLASSICOS_POSTER'], [1, 0, 'LUAN_POSTER'], [1, 5.2, 'WT_POSTER']]) { p.plate(s * (W - 0.06), 2.35, z, 1.7, 2.53, (-s * Math.PI) / 2, S.uvOf(k)); b.box(s * (W - 0.03), 1.03, z, 0.05, 2.64, 1.8, INK); } G.add(p.toMesh(new THREE.MeshStandardMaterial({ map: S.map, roughness: 0.6 }), {})); }
    const solid = b.toMesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 }), { castShadow: true, receiveShadow: true }); G.add(solid, lit.toMesh(new THREE.MeshBasicMaterial({ vertexColors: true }), {})); G.userData.solid = solid; return (this.rooms.loja = G);
  }

  /** Elevador de duas colunas: quatro braços seguram o carro pelas soleiras e deixam rodas, molas e mecânica à vista. Só aparece quando sobe. */
  _lift() {
    if (this.lift) return this.lift; const L = new THREE.Group(), blue = new THREE.MeshStandardMaterial({ color: 0x1f5fa8, roughness: 0.42, metalness: 0.35 }), steel = new THREE.MeshStandardMaterial({ color: 0x5a6165, roughness: 0.5, metalness: 0.6 }), rub = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9 }), box = (w, h, d, mt, p) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
    L.userData.sides = [1, -1].map((s) => {
      const g = new THREE.Group(); L.add(g); const col = box(0.2, 2.75, 0.3, blue, g); col.position.y = 1.375; const foot = box(0.46, 0.03, 0.62, steel, g); foot.position.y = 0.015; const slot = box(0.02, 2.5, 0.1, rub, g); slot.position.set(-s * 0.101, 1.4, 0);
      const car = new THREE.Group(); g.add(car); const cart = box(0.16, 0.52, 0.36, steel, car); cart.position.set(-s * 0.13, 0.2, 0);
      const arms = [1, -1].map((k) => { const a = new THREE.Group(); a.position.set(-s * 0.2, -0.02, k * 0.13); car.add(a); const beam = box(1, 0.075, 0.09, blue, a); beam.position.x = 0.5; const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.09, 14), rub); pad.position.y = 0.055; car.add(pad); return { k, a, beam, pad }; });
      return { s, g, car, arms };
    });
    this.lift = L; return L;
  }
  _liftPose() {
    const v = this.v, L = this.lift, y = this.liftY; if (!L) return; L.visible = !!v && y > 0.02 && !this.bench; if (!L.visible) return; const s = v.spec, f = v.model.levels[0]?.entry?.src?.f, x = s.W / 2 + 0.42, sill = (f?.low?.() ?? f?.yb ?? s.clearance) + v.model.pose.y + v.model.lowerOffset, zc = 0.08, px = s.W / 2 - 0.3, pz = s.wheelBase / 2 - s.wheelR - 0.28;
    for (const q of L.userData.sides) {
      q.g.position.set(q.s * x, 0, zc); q.car.position.y = Math.max(0.06, y + sill - 0.1);
      for (const { k, a, beam, pad } of q.arms) { const dx = -(x - px) * q.s + q.s * 0.2, dz = k * pz - k * 0.13, len = Math.hypot(dx, dz); beam.scale.x = len; beam.position.x = len / 2; a.rotation.y = Math.atan2(-dz, dx); pad.position.set(-q.s * (x - px), 0.055, k * pz); }
    }
  }
  setLift(on) { this.liftOn = !!on && !!this.v && this.canLift; if (on && this.liftOn) this.g.audio?.ui?.('tick'); }
  get canLift() { return this.kind === 'oficina' && !!this.v && !this.v.model.moto && !this.v.model.heavy; }

  /** Abre o ambiente com um carro do mundo (volta para a cidade ao fechar) ou só de exposição. */
  open(kind, v = null, temp = false) {
    this._init(); if (this.kind) this.close(); this.kind = kind; this.liftY = 0; this.liftOn = false; { const loja = kind === 'loja'; this.hemi.intensity = loja ? 1.25 : 0.75; this.hemi.groundColor.set(loja ? 0x8a8378 : 0x3a3630); this.scene.environmentIntensity = loja ? 1 : 0.85; } if (kind === 'oficina') this.scene.add(this._lift()); else if (this.lift) this.scene.remove(this.lift); for (const k in this.rooms) this.scene.remove(this.rooms[k]); const R = this._room(kind); this.scene.add(R); holdTextures((this.held = R), true); this.refl.hidden = [R.userData.floor, this.ground.shadow, this.ground.light]; this.refl.enabled = !!this.g.settings.effect('reflections'); this.refl.scale = 0.5; const s = this.g.renderer.getDrawingBufferSize(new THREE.Vector2()); this.refl.setSize(s.x, s.y);
    this.setVehicle(v, temp); this.g.cam.startOrbit({ target: [0, 0.7, 0], yaw: 0.72, pitch: 0.2, dist: 6.6, min: 0.9, max: 9, auto: true, floor: 0.16, room: { w: 8.1, d: 9.2, h: 5.85, floor: 0.16 } }); this.view('geral');
  }
  setVehicle(v, temp = false) {
    this._drop(); this.v = v; this.temp = temp; if (!v) return; v.display = { y: 0, h: 0 }; this.scene.add(v.object); this._crew(v, false); v.hoodTarget = v.doorTarget = 0; this.liftY = 0; this.liftOn = false; v._sync(); this._lod = v.model.level; v.model.setLevel(0); v.model.showcase(true); this.spin = 0;
  }
  _drop() {
    const v = this.v; if (!v) return; this._crew(v, true); v.display = null; v.hoodTarget = 0; v.doorTarget = 0; this.v = null;
    if (this.temp) { this.scene.remove(v.object); v.model.dispose(); } else { v.model.showcase(false); this.g.scene.add(v.object); v._sync(); v.sleeping = false; }
  }
  /** O piloto não aparece enquanto o carro está exposto. */
  _crew(v, on) { if (v._dummy) v._dummy.visible = on; }
  /** Aponta a câmera. A vista abre o que precisa ser visto (capô, porta) ou ergue o carro, e fecha ao sair. */
  view(id) {
    const v = this.v, w = VIEWS[id] || VIEWS.geral, was = VIEWS[this.viewId]; if (!VIEWS[id] || (v && w.has && !w.has(v.spec, v.model))) return id === 'geral' ? null : this.view('geral'); this.viewId = id; if (!v) return;
    const I = this.g.cam.inset || { right: 0, bottom: 0 }, f = (this._f = w.f(v.spec, v.model, (this.g.camera.aspect * (1 - Math.abs(I.right))) / (1 - I.bottom))); this.g.cam.focus(f);
    if (w.hood || was?.hood) v.hoodTarget = w.hood ? 1 : 0; if (w.door || was?.door) v.doorTarget = w.door ? 1 : 0; if (w.lift && this.canLift) this.setLift(true); else if (was?.lift) this.setLift(false);
    const o = this.g.cam.orbit; if (o && f.pitch < 0 && !this.canLift) o.p = 0.03;
  }
  resize(w, h) { this.refl?.setSize(w, h); }
  close() { if (!this.kind) return; this._drop(); this.bench?.close(); this.bench = null; this.kind = null; holdTextures(this.held, false); this.g.cam.endOrbit(); }
  /** Troca o carro pela bancada de motor (e volta). */
  setBench(b) { if (this.bench === b) return; if (this.bench) this.scene.remove(this.bench.root); this.bench = b; if (b) this.scene.add(b.root); if (this.v) this.v.object.visible = !b; this._liftPose(); if (!b) this.view('geral'); }

  update(dt) {
    const v = this.v; this.bench?.update(dt); if (!v) return; const e = this.fx || {}, o = this.g.cam.orbit, to = this.liftOn ? LIFT : 0;
    if (this.liftY !== to) { const d = to - this.liftY; this.liftY = Math.abs(d) < 0.004 ? to : this.liftY + Math.sign(d) * Math.min(Math.abs(d), dt * 0.95); v.display.y = this.liftY; } this._liftPose(); if (o && !this.bench && this._f) { o.tg.y = this._f.target[1] + this.liftY; o.low = this.liftY > 0.9 ? -0.6 : -0.12; }
    if (e.wheels) v.wheelSpin += e.wheels * dt; const st = v.controls; void st; v._updateVisuals(dt, 0, { night: e.lights ? 1 : 0 }); if (e.lights) v.model.setLights({ head: 1, brake: 0.3, dash: 1 }); v._sync();
    if (e.turn) { v.steer = damp(v.steer, e.turn, 4, dt); } else v.steer = damp(v.steer, 0, 4, dt);
  }
  /** Fotógrafo de estúdio: pintura clara pede refletor mais fraco, senão o branco estoura e some o volume da lataria. */
  _expose() { const c = this.v?.model?.u?.uPaint?.value, l = c ? Math.min(1, 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) : 0.2, k = 1 - 0.62 * l ** 0.8; this.key.intensity = 120 * k; this.rimL.intensity = 80 * k;
    // com o carro erguido, o refletor de trás desce e ilumina a parte de baixo, como a lâmpada de trabalho do mecânico
    const u = this.v && !this.bench ? Math.max(0, Math.min(1, (this.liftY - 0.5) / 0.9)) : 0, z = this.v ? -this.v.spec.L * 0.42 : 0; this.rimL.position.set(-5 + u * 5.2, 6 - u * 5.85, -6 + u * (6 + z)); this.rimL.target.position.set(0, u * (LIFT + 0.1), u * 0.5); this.rimL.intensity = 80 * k * (1 - u) + 22 * u; this.key.intensity *= 1 - 0.45 * u;
  }
  render(post, camera, dt) { const SM = this.g.renderer.shadowMap; SM.autoUpdate = true; SM.needsUpdate = true; /* a cidade congela as sombras à noite; aqui a sombra é sempre do carro na vitrine */ indoorLight(); this._expose(); this.ground.update(this.v && !this.bench ? [this.v] : [], camera.position, { dark: 0.55, mirror: 0.8, stage: true }); this.g.renderer.toneMappingExposure = 0.95; if (this.refl.enabled) this.refl.render(this.scene, camera); else this.refl.uniforms.reflEnabled.value = 0; post.updateGrading(INDOOR); post.render(this.scene, camera, INDOOR, dt); }
}
