/**
 * Ferrari 599 GTO — carroceria do modelo de Black Snow (CC BY 4.0, ver CREDITS.md), reduzida para o jogo, sem logotipos e
 * sem o aerofólio que o autor acrescentou. Tamanho real: 4,71 m × 1,962 m × 1,326 m, entre-eixos de 2,75 m.
 * Aqui ficam só as medidas de encaixe; a lataria vem de public/models/f599.json.
 */

export const f599 = {
  file: 'f599', shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.42, 0.03, 0.02],
  arch: 0.37, yb: 0.125, cowlZ: 0.56, deckZ: -1.74, deckEnd: -2.21, deckW: 0.66, beltY: 0.93, sillY: 0.125, xF: 0.72, xR: 0.80, lowR: 0.2, tipR: 0.046,
  door: { z0: 0.463, z1: -0.86, y: 0.22 }, seat: [0.4, 0.32, -0.40], wheelR: 0.174,
  cabin: { base: [0.40, -1.25], roof: [-0.18, -0.95], x: [0.73, 0.56] }, cluster: { at: [0.411, 0.9, 0.157], size: [0.29, 0.1], tilt: 0.23 },
  wheel: { id: 'f599', rim: 0.735, spokes: 5, fork: 0.16, dish: 0.035, face0: [0.36, 0.365, 0.38, 0.26, 1] },
  lip: { x: 0.70, y: 0.165, stock: null }, sill: null, mirror: null, exhaust: [[0.53, 0.29, -2.285], [0.645, 0.29, -2.265]],
  farLamps: [[0.682, 0.831, -2.17, 0.072, 'brake', [0, -0.36, 0]], [0.722, 0.625, 1.94, 0.045, 'head', [-0.3, 0.35, 0]]],
  marks: { plateF: [0, 0.36, 2.275], plateR: [0, 0.64, -2.345], badgeF: [0, 0.487, 2.236], badgeTilt: 0.98, badgeScale: 0.72, badgeR: [0, 0.845, -2.315], nameR: [-0.42, 0.80, -2.30], nameLean: 0 },
};
