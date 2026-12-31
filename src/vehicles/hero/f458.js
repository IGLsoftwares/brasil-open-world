/**
 * Ferrari 458 Spider — carroceria, cabine, volante e rodas do modelo de vicent091036 (CC BY 4.0, ver CREDITS.md), só reduzidos
 * para o jogo e sem logotipos. O autor chamou de "458 Italia", mas a carroceria do arquivo é a da Spider com o teto recolhido.
 * Tamanho real: 4,527 m × 1,937 m × 1,211 m, entre-eixos de 2,650 m.
 * Aqui ficam só as medidas de encaixe; a malha vem de public/models/f458.json. `floor`: o arquivo já traz o assoalho;
 * `archR`: vão da roda de trás; `ownTips`: as três ponteiras são do arquivo até o dono trocar;
 * `open`: sem teto, então a oficina não oferece nem monta peça de teto.
 */

export const f458 = {
  file: 'f458', midEngine: true, open: true, shape: { doors: 2, seats: 2, head: 'led' }, cover: [0.30, 0.018, 0.016],
  arch: 0.38, archR: 0.445, yb: 0.12, cowlZ: 1.05, deckZ: -1.34, deckEnd: -1.96, deckW: 0.66, beltY: 0.86, sillY: 0.14, xF: 0.72, xR: 0.80, lowR: 0.22, tipR: 0.044,
  door: { z0: 0.895, z1: -0.382, y: 0.23 }, seat: [0.345, 0.32, -0.03], headroom: 0.72, wheelR: 0.184,
  cabin: { base: [1.26, -0.40], roof: [0.28, -0.32], x: [0.74, 0.58] }, cluster: { at: [0.345, 0.797, 0.822], size: [0.29, 0.1], tilt: 0.2 },
  wheel: { id: 'f458', mesh: 'f458', rim: 0.788, spokes: 5, fork: 0.03, arm: 1.45, dish: 0.03, disc: 0.77, inset: 0.0125, rear: [1.06, 1.0, 0.017], face0: [0.56, 0.565, 0.58, 0.28, 0.85] },
  floor: true, bayDrop: 0.014, flare: 0.05, lip: { x: 0.70, y: 0.14, stock: null }, sill: null, mirror: null, ownTips: true,
  exhaust: [[-0.112, 0.404, -2.085], [0, 0.404, -2.09], [0.112, 0.404, -2.085]], single: true, exhaustKit: [[0.112, 0.404, -2.075]],
  tipsAt: { 2: [-0.129, -0.043, 0.043, 0.129].map((x) => [x, 0.404, -2.075]), 5: [[0, 0.404, -2.07]], 7: [-0.112, 0, 0.112].map((x) => [x, 0.404, -2.075]), 8: [-0.03, -0.125].map((x) => [x, 0.404, -2.085]), 9: [[0.086, 0.404, -2.09], [-0.086, 0.404, -2.09]], 10: [[0.086, 0.404, -2.09], [-0.086, 0.404, -2.09]] },
  farLamps: [[0.772, 0.860, -1.885, 0.082, 'brake', [0, -0.3, 0]], [0.70, 0.655, 1.985, 0.05, 'head', [-0.5, 0.45, 0]]],
  marks: { plateF: [0, 0.40, 2.425], plateR: [0, 0.612, -2.084], badgeF: [0, 0.574, 2.268], badgeTilt: 1.15, badgeScale: 0.6, badgeR: [0, 0.82, -2.035], nameR: [-0.30, 0.82, -2.02], nameLean: 0 },
};
