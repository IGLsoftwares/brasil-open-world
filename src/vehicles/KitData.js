/**
 * KitData — números e listas da segunda leva de peças da oficina (o desenho está em BodyKit.js).
 * Fica separado porque a conta de desempenho (Tuning.js) usa estes valores sem precisar do 3D.
 * As posições 0 a 4 repetem o que já valia antes: quem tem um carro montado não perde nem ganha nada.
 */
const lv = (from, list) => list.map(([label, mult], i) => ({ id: from + i, label, mult }));

/** Peças novas de cada lista. mult: preço em relação ao da peça mais simples. */
export const EXTRA = {
  frontBumper: lv(5, [['Rua, lábio duplo', 1.3], ['Time attack', 3.2], ['Com dutos de freio', 2.3], ['Rali com protetor', 1.9], ['Arrancada, saia baixa', 1.6]]),
  rearBumper: lv(4, [['Difusor de pista', 2.7], ['Difusor com luz central', 2.4], ['Aletas laterais', 1.9], ['Rali com protetor', 1.7]]),
  skirts: lv(4, [['Lâmina de carbono', 2.2], ['Com entrada de ar', 1.9], ['Time attack largas', 2.9], ['Rali, tubo de proteção', 1.5], ['Duplas', 1.7]]),
  fenders: lv(3, [['Widebody liso', 1.7], ['Time attack com respiros', 2.3], ['Rali em caixa', 1.6]]),
  spoiler: [{ id: 30, label: 'Rabo de pato alto', mult: 1.2 }, { id: 31, label: 'Asa em arco', mult: 1.6 }, { id: 32, label: 'Prancha de arrancada', mult: 1.9 }, { id: 33, label: 'Asa tripla', mult: 3 }, { id: 34, label: 'Aerofólio no teto', mult: 0.8 }, { id: 35, label: 'Asa presa no chassi', mult: 3.6 }],
  exhaustTip: lv(8, [['Duplas de um lado', 1.3], ['Ovais', 1.6], ['Retangulares', 1.8], ['Laterais duplas', 2.2], ['Diretas no para-lama', 2.9]]),
};
/** Peças de rali. Cada uma muda alguma coisa na pista: farol mais longe, menos barro, motor mais frio, menos estrago. */
export const RALLY = {
  lampPod: { label: 'Faróis auxiliares', price: 950, desc: 'Acendem junto com o farol e iluminam mais longe', options: [{ id: 0, label: 'Sem' }, { id: 1, label: 'Dois na grade', mult: 1 }, { id: 2, label: 'Quatro no capô', mult: 1.8 }, { id: 3, label: 'Barra no teto', mult: 1.5 }] },
  flaps: { label: 'Para-barros', price: 260, desc: 'O carro suja 40% mais devagar', options: [{ id: 0, label: 'Sem' }, { id: 1, label: 'Pretos', mult: 1 }, { id: 2, label: 'Vermelhos', mult: 1.1 }, { id: 3, label: 'Amarelos', mult: 1.1 }] },
  roofScoop: { label: 'Tomada de ar no teto', price: 720, desc: 'Ajuda a tirar calor: o motor trabalha um pouco mais frio', options: [{ id: 0, label: 'Sem' }, { id: 1, label: 'Baixa', mult: 1 }, { id: 2, label: 'Alta, de rali', mult: 1.4 }] },
  skid: { label: 'Protetor de cárter', price: 680, desc: 'Batida de frente estraga menos o motor e a direção; pesa um pouco', options: [{ id: 0, label: 'Sem' }, { id: 1, label: 'Alumínio, 8 kg', mult: 1 }, { id: 2, label: 'Aço, 19 kg', mult: 1.3 }] },
};
export const LAMP_RANGE = [0, 0.2, 0.4, 0.3], FLAP_DIRT = [1, 0.6, 0.6, 0.6], SCOOP_COOL = [0, 0.06, 0.1], SKID_ARMOR = [1, 1.6, 2.2], SKID_KG = [0, 8, 19];

/** Quanto cada para-lama alarga bitola e pneu, e que largura de carroceria ele pede (0 original, 1 alargado, 2 widebody). */
export const FENDER_W = [0, 1, 2, 2, 2, 1.5], FENDER_NET = [0, 1, 2, 2, 2, 1];
/** Pressão do ar de cada aerofólio, para-choque e saia. */
export const WING_DF = { 0: 0, 1: 0.1, 2: 0.18, 3: 0.55, 4: 0.7, 5: -0.05, 6: 0.85, 7: 1.05, 8: 0.5, 30: 0.26, 31: 0.42, 32: 0.38, 33: 1.2, 34: 0.12, 35: 1.35 };
export const FRONT_DF = [0, 0.05, 0.25, 0.08, -0.05, 0.09, 0.36, 0.1, -0.04, 0.16], REAR_DF = [0, 0.12, 0.2, 0, 0.32, 0.22, 0.1, -0.03], SKIRT_DF = [0, 0.02, 0.05, 0.08, 0.07, 0.04, 0.14, 0, 0.05];
/** Asas com altura e ângulo reguláveis. */
export const WING_ADJ = [3, 4, 6, 7, 8, 31, 33, 35];

/** Seções da aba Visual. Peça fora da lista cai em Carroceria. */
export const VISUAL_GROUPS = [['kits', 'Kits prontos'], ['corpo', 'Carroceria'], ['asa', 'Asa e escape'], ['rodas', 'Rodas'], ['rali', 'Rali'], ['luz', 'Luzes e vidros']];
export const VISUAL_GROUP = { spoiler: 'asa', wingMat: 'asa', exhaustTip: 'asa', rims: 'rodas', rimSize: 'rodas', tireMark: 'rodas', stance: 'rodas', lampPod: 'rali', flaps: 'rali', roofScoop: 'rali', skid: 'rali', tint: 'luz', headTint: 'luz', tailTint: 'luz' };

/** Conjuntos prontos: põem na prévia as peças que combinam; o que não serve no carro fica de fora. */
export const KITS = [
  { id: 'rua', label: 'Rua', desc: 'Lábio duplo, saias duplas e rabo de pato', set: { frontBumper: 5, rearBumper: 1, skirts: 8, fenders: 1, spoiler: 2, exhaustTip: 9 } },
  { id: 'pista', label: 'Pista', desc: 'Splitter, difusor de pista e asa pescoço de cisne', set: { frontBumper: 2, rearBumper: 4, skirts: 4, canards: 2, hood: 2, spoiler: 4, exhaustTip: 6 } },
  { id: 'gt', label: 'GT de fábrica', desc: 'Dutos de freio, para-lamas lisos e luz no difusor', set: { frontBumper: 7, rearBumper: 5, skirts: 5, fenders: 3, spoiler: 6, exhaustTip: 10 } },
  { id: 'ataque', label: 'Time attack', desc: 'O máximo de pressão do ar: tudo largo e a asa presa no chassi', set: { frontBumper: 6, rearBumper: 4, skirts: 6, fenders: 4, hood: 3, spoiler: 35, exhaustTip: 5 } },
  { id: 'drift', label: 'Drift', desc: 'Para-choque de drift, widebody parafusado e asa em arco', set: { frontBumper: 3, rearBumper: 6, skirts: 2, fenders: 2, spoiler: 31, exhaustTip: 8, stance: 1 } },
  { id: 'rali', label: 'Rali', desc: 'Protetores, para-lamas em caixa, faróis, para-barros e tomada de ar', set: { frontBumper: 8, rearBumper: 7, skirts: 7, fenders: 5, spoiler: 8, lampPod: 2, flaps: 2, roofScoop: 2, skid: 1 } },
  { id: 'arrancada', label: 'Arrancada', desc: 'Saia baixa, capô ram air, prancha atrás e escape no para-lama', set: { frontBumper: 9, skirts: 1, hood: 4, spoiler: 32, exhaustTip: 12 } },
];
/** Peças que o botão "Voltar ao original" zera. */
export const KIT_KEYS = ['frontBumper', 'rearBumper', 'skirts', 'fenders', 'hood', 'canards', 'spoiler', 'exhaustTip', 'stance', 'lampPod', 'flaps', 'roofScoop', 'skid'];
