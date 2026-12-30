/**
 * DragTree — objetos vivos do dragódromo: o semáforo de largada ("árvore de Natal") entre as raias e os
 * dois painéis de tempo depois da chegada dos 402 m, repetidos depois dos 804 m. Quem decide o que acende é DragRace; aqui só se desenha.
 */
import * as THREE from 'three';
import { DRAG } from '../world/Regions.js';
import { flat } from '../render/worldLight.js';

const OFF = 0x1a1c1e, HEIGHTS = [2.3, 2.1, 1.82, 1.54, 1.26, 0.98, 0.7]; // pré-alinhado, alinhado, 3 amarelas, verde, vermelha
const ON = [0xfff2c8, 0xfff2c8, 0xffa51f, 0xffa51f, 0xffa51f, 0x27ff6a, 0xff2a1c];

export class DragTree {
  constructor(scene) {
    const G = (this.group = new THREE.Group()); G.position.set(DRAG.tree, 0.02, DRAG.z); G.name = 'Dragódromo'; scene.add(G);
    const dark = flat({ color: 0x23272a }), box = (w, h, d, x, y, z, m = dark) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; G.add(o); return o; };
    box(0.5, 0.42, 0.7, 0, 0.21, 0); box(0.12, 2.3, 0.12, 0, 1.3, 0); box(0.16, 1.95, 0.72, 0, 1.52, 0);
    // lâmpadas: 7 por raia, viradas para os carros (que vêm de -X)
    this.lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.105, 10, 7), new THREE.MeshBasicMaterial({ toneMapped: false }), 14); const M = new THREE.Matrix4(); this.col = new THREE.Color(); this.state = [];
    for (let s = 0; s < 2; s++) for (let i = 0; i < 7; i++) { const small = i < 2 ? 0.62 : 1; M.makeScale(0.5 * small, small, small); M.setPosition(-0.1, HEIGHTS[i], s ? 0.2 : -0.2); this.lamps.setMatrixAt(s * 7 + i, M); this.lamps.setColorAt(s * 7 + i, this.col.set(OFF)); } this.lamps.computeBoundingSphere(); this.lamps.userData.cull = { far: 40 }; /* as luzes da largada aparecem de longe */ G.add(this.lamps);
    // painéis de tempo num pórtico depois da chegada
    const PX = [DRAG.board, DRAG.board2].map((x) => x - DRAG.tree); for (const px of PX) { for (const z of [-9.6, 9.6]) box(0.5, 8.4, 0.5, px, 4.2, z); box(0.6, 0.6, 19.7, px, 8.5, 0); }
    this.boards = [-1, 1].map((s) => { const c = document.createElement('canvas'); c.width = 512; c.height = 192; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const mat = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); for (const px of PX) { const m = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 3.15), mat); m.rotation.y = -Math.PI / 2; m.position.set(px - 0.34, 6.6, s * DRAG.lane * 1.12); G.add(m); box(0.3, 3.4, 8.7, px, 6.6, s * DRAG.lane * 1.12); } return { c, t, g: c.getContext('2d') }; }); this.idle();
  }
  /** Acende as lâmpadas de uma raia. side: 0 = esquerda, 1 = direita; on: 7 valores verdadeiros/falsos. */
  set(side, on) { let ch = false; for (let i = 0; i < 7; i++) { const k = side * 7 + i, v = !!on[i]; if (this.state[k] === v) continue; this.state[k] = v; ch = true; this.col.set(v ? ON[i] : OFF); if (v) this.col.multiplyScalar(2.6); this.lamps.setColorAt(k, this.col); } if (ch) this.lamps.instanceColor.needsUpdate = true; }
  /** Escreve no painel de uma raia: título, tempo e velocidade. */
  board(side, title, big, small = '', win = false) { const { g, t } = this.boards[side]; g.fillStyle = '#07090a'; g.fillRect(0, 0, 512, 192); g.fillStyle = win ? '#27ff6a' : '#ffb62e'; g.textAlign = 'center'; g.textBaseline = 'middle'; const f = '"Barlow Condensed", "Arial Narrow", sans-serif'; g.font = `600 34px ${f}`; g.fillText(title, 256, 26); g.font = `800 98px ${f}`; g.fillText(big, 256, 96, 490); g.font = `700 40px ${f}`; g.fillText(small, 256, 166, 490); t.needsUpdate = true; }
  idle() { for (const s of [0, 1]) { this.set(s, []); this.board(s, 'NOVA AURORA', '-.---', '402 m'); } }
}
