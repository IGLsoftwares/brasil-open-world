/**
 * Tesla Roadster — carroceria, cabine, volante e rodas do modelo de metarex.4d (CC BY 4.0, ver CREDITS.md), só reduzidos para
 * o jogo e sem logotipos. É o protótipo apresentado em 2017, no tamanho do arquivo: 4,626 m × 1,890 m × 1,177 m, entre-eixos de 2,922 m.
 * Aqui ficam só as medidas de encaixe; a malha vem de public/models/roadster.json. `floor`: o arquivo já traz o assoalho fechado; `bayDrop`: o cofre fica 12 mm abaixo do capô.
 * O modelo não tem mostradores: o painel digital é do jogo.
 */

export const roadster = {
  file: 'roadster', shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.05, 0.05, 0.055],
  arch: 0.335, yb: 0.12, cowlZ: 1.12, deckZ: -1.98, deckEnd: -2.2, deckW: 0.66, beltY: 0.80, sillY: 0.12, xF: 0.72, xR: 0.78, lowR: 0.2, tipR: 0.046,
  door: { z0: 0.88, z1: -0.42, y: 0.19 }, seat: [0.349, 0.32, -0.22], headroom: 0.695, wheelR: 0.196,
  cabin: { base: [1.0, -1.6], roof: [0.08, -0.55], x: [0.74, 0.53] }, cluster: { at: [0.349, 0.752, 0.545], size: [0.24, 0.078], tilt: 0.3, stand: true },
  wheel: { id: 'roadster', mesh: 'roadster', rim: 0.792, spokes: 10, fork: 0.03, arm: 0.6, dish: 0.03, disc: 0.713, inset: 0.032, rear: [1.17, 1.0593], face0: [0.30, 0.305, 0.32, 0.3, 1] },
  floor: true, bayDrop: 0.012, flare: 0.05, lip: { x: 0.74, y: 0.12, stock: null }, sill: null, mirror: null, exhaust: [],
  farLamps: [[0.655, 0.772, -2.0, 0.06, 'brake', [0, -0.5, 0]], [0.6, 0.53, 1.99, 0.05, 'head', [-0.35, 0.45, 0]]],
  marks: { plateF: [0, 0.36, 2.31], plateR: [0, 0.545, -2.262], badgeF: [0, 0.497, 2.145], badgeTilt: 1.2, badgeScale: 0.6, badgeR: [0, 0.768, -2.235], nameR: [-0.3, 0.768, -2.205], nameLean: 0 },
};
