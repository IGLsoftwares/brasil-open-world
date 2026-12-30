/**
 * SpeedCameraMeshes — as placas de limite dos radares (todas numa malha só) e o lampejo de quando um deles registra
 * alguém. Os postes e as caixas dos radares são caixas comuns do cenário, criadas em CityServices.
 */
import * as THREE from 'three';
import { flat } from '../render/worldLight.js';

const F = '"Barlow Condensed", "Arial Narrow", sans-serif', LIMITS = [60, 80, 110];

/** Folha 512×256: três discos de limite, um canto cinza (verso) e a placa de fiscalização embaixo. */
function sheet() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#8f969b'; g.fillRect(0, 0, 512, 256); g.textAlign = 'center'; g.textBaseline = 'middle';
  LIMITS.forEach((n, i) => { const x = 64 + i * 128; g.fillStyle = '#c4161c'; g.fillRect(i * 128, 0, 128, 128); g.fillStyle = '#f7f7f4'; g.beginPath(); g.arc(x, 64, 46, 0, 7); g.fill(); g.fillStyle = '#141617'; g.font = `800 ${n > 99 ? 54 : 66}px ${F}`; g.fillText(n, x, 62); g.font = `700 17px ${F}`; g.fillText('km/h', x, 94); });
  g.fillStyle = '#f7f7f4'; g.fillRect(0, 130, 512, 126); g.strokeStyle = '#141617'; g.lineWidth = 7; g.strokeRect(9, 139, 494, 108); g.fillStyle = '#141617'; g.font = `800 50px ${F}`; g.fillText('FISCALIZAÇÃO', 306, 170); g.fillText('ELETRÔNICA', 306, 218); g.fillRect(34, 172, 78, 50); g.fillRect(56, 160, 34, 14); g.fillStyle = '#f7f7f4'; g.beginPath(); g.arc(73, 197, 16, 0, 7); g.fill(); g.fillStyle = '#141617'; g.beginPath(); g.arc(73, 197, 9, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildSpeedCameras(root, radars) {
  const pos = [], nor = [], uv = [], G = new THREE.Group(); G.name = 'Radares'; root.add(G);
  for (const R of radars) for (const s of R.signs) { // a placa olha para quem vem: contra o rumo s.h
    const n = [-Math.sin(s.h), -Math.cos(s.h)], r = [-n[1], n[0]], put = (u, v, d, a, b, side) => { pos.push(s.x + r[0] * u * -1 + n[0] * d, s.y + v, s.z + r[1] * u * -1 + n[1] * d); nor.push(n[0] * side, 0, n[1] * side); uv.push(a, b); }, k = s.k, cy = 2.62 * k, q = 0.44 * k, i = LIMITS.indexOf(R.limit), N = 18;
    for (let j = 0; j < N; j++) { const a = (j / N) * 6.28319, b = ((j + 1) / N) * 6.28319; for (const t of [null, a, b]) put(t === null ? 0 : Math.cos(t) * q, cy + (t === null ? 0 : Math.sin(t) * q), 0.06, (64 + i * 128 + (t === null ? 0 : Math.cos(t) * 62)) / 512, 1 - (64 - (t === null ? 0 : Math.sin(t) * 62)) / 256, 1); for (const t of [null, b, a]) put(t === null ? 0 : Math.cos(t) * q, cy + (t === null ? 0 : Math.sin(t) * q), 0.045, 448 / 512, 1 - 64 / 256, -1); }
    const w = 0.5 * k, y0 = 1.72 * k, y1 = 1.98 * k, f = [[-w, y0, 0, 0], [w, y0, 1, 0], [w, y1, 1, 0.49], [-w, y1, 0, 0.49]]; for (const j of [0, 1, 2, 0, 2, 3]) put(f[j][0], f[j][1], 0.06, f[j][2], f[j][3], 1); for (const j of [0, 2, 1, 0, 3, 2]) put(f[j][0], f[j][1], 0.045, 448 / 512, 0.75, -1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeBoundingSphere();
  const map = sheet(), m = new THREE.Mesh(g, flat({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.16 })); m.name = 'Placas dos radares'; m.matrixAutoUpdate = false; G.add(m); return G;
}

/** Lampejo do radar: uma bolinha clara na caixa, por dois instantes. Fica fora da cena o resto do tempo. */
export class CameraFlash {
  constructor(scene) { this.scene = scene; this.mesh = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshBasicMaterial({ color: 0xf4f7ff })); this.t = 0; }
  fire(eye) { this.mesh.position.set(eye.x, eye.y, eye.z); this.mesh.updateMatrix(); this.mesh.updateMatrixWorld(true); if (!this.t) this.scene.add(this.mesh); this.t = 0.26; }
  update(dt) { if (!this.t) return; this.t -= dt; if (this.t <= 0) { this.t = 0; this.scene.remove(this.mesh); return; } this.mesh.visible = this.t > 0.18 || this.t < 0.09; }
}
