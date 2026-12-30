/**
 * Chute — o paraquedas do carro de arrancada, quando está aberto. A malha só nasce na primeira vez que ele abre, é uma
 * só (um desenho por quadro) e some quando recolhe. Quem decide abrir, soltar e quanto freia é a física (CarPhysics).
 */
import * as THREE from 'three';
const GORES = 12, RADIUS = 1.25, CORDS = 5.4, YELLOW = [0.62, 0.46, 0.02], DARK = [0.03, 0.03, 0.035], ROPE = [0.35, 0.02, 0.03];
let geo = null, mat = null;

/** Copa de gomos em duas cores e doze cordões, apontando para trás (−z), com o engate na origem. */
function geometry() {
  if (geo) return geo; const p = [], c = [], tri = (a, b, d, col) => { for (const v of [a, b, d]) { p.push(...v); c.push(...col); } }, rings = 5;
  const pt = (g, r) => { const a = (g / GORES) * Math.PI * 2, t = lerpA(r / rings), s = Math.sin(t) * RADIUS * (1 - 0.05 * (g % 1 ? 1 : 0)); return [Math.cos(a) * s, Math.sin(a) * s, -CORDS - Math.cos(t) * RADIUS * 0.72]; };
  function lerpA(k) { return 0.16 + (Math.PI / 2 - 0.10) * k; } // aberta no topo, para o ar vazar
  for (let g = 0; g < GORES; g++) for (let h = 0; h < 2; h++) for (let r = 0; r < rings; r++) { const a = g + h / 2, b = a + 0.5, col = g % 2 ? DARK : YELLOW, A = pt(a, r), B = pt(b, r), C = pt(b, r + 1), D = pt(a, r + 1); tri(A, B, C, col); tri(A, C, D, col); }
  for (let g = 0; g < GORES; g++) { const e = pt(g, rings), w = 0.011; for (const [dx, dy] of [[w, 0], [0, w]]) { const q = [0, 0, 0], q2 = [dx, dy, 0], e2 = [e[0] + dx, e[1] + dy, e[2]]; tri(q, q2, e2, ROPE); tri(q, e2, e, ROPE); } }
  geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.computeVertexNormals(); return geo;
}

/** Atualiza o paraquedas de um modelo. open: 0 recolhido … 1 cheio; at: engate [x, y, z]; t: tempo em segundos, para o balanço. */
export function updateChute(model, open, at, t) {
  let m = model.chute; if (open < 0.03) { if (m) m.visible = false; return; }
  if (!m) { mat = mat || new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m = model.chute = new THREE.Mesh(geometry(), mat); m.name = 'paraquedas'; m.position.set(...at); model.root.add(m); }
  m.visible = true; const f = Math.min(1, open * 1.15), w = 0.14 + 0.86 * f * f; m.scale.set(w, w, 0.35 + 0.65 * f); m.rotation.set(0.035 + 0.025 * Math.sin(t * 5.1), 0.05 * Math.sin(t * 3.7), 0.2 * Math.sin(t * 1.3));
}
