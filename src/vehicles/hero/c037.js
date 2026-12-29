/**
 * Concept 037 — carroceria do modelo "Concept Car 037", de Unity Fan (domínio público segundo o autor, ver CREDITS.md),
 * reduzida para o jogo e sem os textos do original. É um carro de fantasia: 5,17 m × 1,966 m × 1,131 m, entre-eixos de 2,878 m.
 * Aqui ficam só as medidas de encaixe; a lataria vem de public/models/c037.json. O modelo não tem cabine: o interior é o do jogo.
 */

export const c037 = {
  file: 'c037', shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.44, 0.03, 0.02],
  arch: 0.398, yb: 0.13, cowlZ: 0.06, deckZ: -1.98, deckEnd: -2.36, deckW: 0.66, beltY: 0.90, sillY: 0.13, xF: 0.8, xR: 0.8, lowR: 0.2, tipR: 0.044, roof: 'paint', cabinZ: 0.24, cabinBack: -1.44,
  door: { z0: 0.16, z1: -0.92, y: 0.36 },
  cabin: { base: [0.05, -1.90], roof: [-0.36, -1.22], x: [0.74, 0.50] },
  wheel: { id: 'c037', rim: 0.76, spokes: 5, fork: 0.2, dish: 0.03, face0: [0.62, 0.63, 0.65, 0.2, 1] },
  lip: { x: 0.80, y: 0.15, stock: null }, sill: null, exhaust: [[0.47, 0.215, -2.93], [0.58, 0.215, -2.92]],
  mirror: { x: 0.985, y: 0.965, z: -0.06, w: 0.165, h: 0.085, d: 0.13, fx: 0.86, fy: 0.90, fz: -0.03 },
  farLamps: [[0.78, 0.72, -2.30, 0.055, 'brake', [0, -0.5, 0]], [0.80, 0.33, -2.80, 0.05, 'brake', [0, -0.5, 0]], [0.66, 0.79, 1.71, 0.05, 'head', [-0.2, 0.2, 0]]],
  marks: { plateF: [0, 0.35, 1.90], plateR: [0, 0.42, -2.80], rearTilt: 0.80, badgeF: [0, 0.905, 1.70], badgeTilt: 1.42, badgeScale: 0.72, badgeR: [0, 0.66, -2.55], nameR: [-0.46, 0.66, -2.525] },
};
