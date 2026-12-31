/**
 * Porsche 911 GT3 RS (geração 991.2) — carroceria, cabine, gaiola, volante e rodas do modelo de jasonUWU (CC BY 4.0, ver
 * CREDITS.md), só reduzidos para o jogo, sem logotipos nem placas. Tamanho real: 4,557 m × 1,880 m × 1,297 m, entre-eixos de 2,453 m.
 * Aqui ficam só as medidas de encaixe; a malha vem de public/models/gt3rs.json. Teto e capô saem de fibra de carbono, como no arquivo.
 */
import { K } from '../CarGeo.js';

export const gt3rs = {
  file: 'gt3rs', midEngine: true, shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.05, 0.05, 0.055], roof: 'carbon', topK: K.carbon,
  arch: 0.34, archR: 0.352, yb: 0.105, cowlZ: 0.70, deckZ: -1.60, deckEnd: -2.10, deckW: 0.58, beltY: 0.86, sillY: 0.12, xF: 0.66, xR: 0.74, lowR: 0.2, tipR: 0.052,
  door: { z0: 0.695, z1: -0.556, y: 0.25 }, seat: [0.367, 0.30, -0.36], headroom: 0.76, wheelR: 0.208,
  cabin: { base: [0.70, -1.45], roof: [0.06, -0.60], x: [0.72, 0.55] }, cluster: { at: [0.367, 0.80, 0.52], size: [0.26, 0.09], tilt: 0.25, stand: true },
  wheel: { id: 'gt3rs', mesh: 'gt3rs', rim: 0.79, spokes: 10, fork: 0.03, arm: 0.7, dish: 0.03, disc: 0.75, inset: 0.095, rear: [1.2, 1.007, -0.0405], face0: [0.30, 0.155, 0.062, 0.45, 0.6], edge0: [0.16, 0.085, 0.036, 0.5, 0.6], barrel: [0.26, 0.135, 0.056, 0.4, 0.7] },
  floor: true, bayDrop: 0.012, flare: 0.05, lip: { x: 0.64, y: 0.12, stock: null }, sill: null, mirror: null, ownTips: true, exhaust: [[0.078, 0.29, -2.235]],
  tipsAt: { 2: [-0.15, -0.05, 0.05, 0.15].map((x) => [x, 0.295, -2.22]), 5: [[0, 0.29, -2.22]], 7: [-0.115, 0, 0.115].map((x) => [x, 0.295, -2.22]) },
  farLamps: [[0.62, 0.75, -2.12, 0.05, 'brake', [0, -0.3, 0]], [0.62, 0.66, 1.80, 0.06, 'head', [-0.6, 0.35, 0]]],
  marks: { plateF: [0, 0.36, 2.215], plateR: [0, 0.50, -2.215], badgeF: [0, 0.600, 1.985], badgeTilt: 0.7, badgeScale: 0.6, badgeR: [0, 0.695, -2.300], nameR: [-0.10, 0.695, -2.290], nameLean: 0 },
};
