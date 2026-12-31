/**
 * Tuning — tudo o que a oficina instala ou ajusta:
 *  PARTS   peças de desempenho por níveis/opções (motor, sobrealimentação, transmissão, chassi);
 *  VISUAL  peças e acabamentos visuais (para-choques, capô, saias, aerofólio, rodas, pintura, adesivos…);
 *  SETUP   acertos contínuos (remap, relações, diferencial, freios, suspensão, aerodinâmica);
 *  ENGINE_* montagem de motor do zero, peça por peça.
 * `resolve(baseSpec, mods, setup)` devolve a especificação efetiva + o motor pronto para a simulação.
 */
import { buildEngine, INDUCTION } from '../sim/EngineModel.js';
import { DEFAULT_SETUP, measure } from '../sim/CarPhysics.js';
import { VEHICLE_SPECS } from './VehicleSpecs.js';
import { EXTRA, FENDER_W, FRONT_DF, RALLY, REAR_DF, SCOOP_COOL, SKID_ARMOR, SKID_KG, SKIRT_DF, WING_DF } from './KitData.js';

const lv = (...names) => names.map((label, i) => ({ id: i, label }));

/** Peças de desempenho. price = custo do nível 1 num popular; cada nível e faixa do carro multiplicam. */
export const PARTS = {
  intake: { group: 'motor', label: 'Admissão e filtro', price: 900, options: lv('Original', 'Filtro esportivo', 'Coletor polido', 'Admissão de competição'), desc: '+2,5% de potência por nível' },
  exhaust: { group: 'motor', label: 'Escapamento', price: 1400, options: lv('Original', 'Esportivo', 'Inox completo', 'Reto de competição'), desc: '+2,5% por nível, ronco mais forte e estalos' },
  cams: { group: 'motor', label: 'Comando de válvulas', price: 1900, options: lv('Original', 'Bravo leve', 'Bravo', 'Competição'), desc: '+3% por nível e giro +200 rpm' },
  internals: { group: 'motor', label: 'Pistões e bielas', price: 3200, options: lv('Originais', 'Reforçados', 'Forjados', 'Forjados de competição'), desc: 'Motor aguenta mais pressão e giro' },
  induction: { group: 'motor', label: 'Sobrealimentação', price: 5200, options: [{ id: 0, label: 'Original' }, { id: 'na', label: 'Aspirado', mult: 0.3 }, { id: 'turbo', label: 'Turbo', mult: 1 }, { id: 'biturbo', label: 'Biturbo', mult: 1.7 }, { id: 'quad', label: 'Quadriturbo', mult: 3.4 }, { id: 'super', label: 'Supercharger', mult: 1.5 }], desc: 'Turbo enche em giro alto; biturbo responde antes; quadriturbo enche cedo e aguenta mais pressão, com 35 kg a mais; supercharger é imediato' },
  turboSize: { group: 'motor', label: 'Tamanho do turbo', price: 2400, options: lv('Original', 'Médio', 'Grande', 'Gigante'), desc: '+0,35 bar seguro por nível, com mais atraso' },
  turboCore: { group: 'motor', label: 'Eixo do turbo', price: 1700, options: lv('Bucha', 'Roletado', 'Roletado de titânio'), desc: 'Gira mais solto: enche antes (-18% de atraso por nível)' },
  bov: { group: 'motor', label: 'Válvula de alívio', price: 700, options: lv('Original', 'Espirro esportivo', 'Dupla de corrida'), desc: 'Segura a pressão quando você tira o pé e muda o som' },
  antilag: { group: 'motor', label: 'Anti-lag', price: 3600, options: lv('Sem', 'De rua', 'De rali'), desc: 'Mantém o turbo cheio sem acelerador. Esquenta o motor e solta fogo no escape' },
  intercooler: { group: 'motor', label: 'Intercooler', price: 1200, options: lv('Original', 'Frontal', 'Grande', 'Água-ar'), desc: 'Segura a temperatura e a batida de pino' },
  flywheel: { group: 'motor', label: 'Volante do motor', price: 850, options: lv('Original', 'Aliviado', 'Alumínio', 'Competição'), desc: 'Mais leve: o giro sobe e cai mais rápido (-13% de inércia por nível)' },
  cooling: { group: 'motor', label: 'Arrefecimento', price: 800, options: lv('Original', 'Radiador de alumínio', 'Radiador + óleo', 'Competição'), desc: 'Motor mais frio em uso pesado' },
  fuel: { group: 'motor', label: 'Sistema de combustível', price: 1300, options: lv('Original', 'Bomba esportiva', 'Bicos maiores', 'Flauta dupla'), desc: '+1,2% de potência e +0,12 bar seguro por nível' },
  ecu: { group: 'motor', label: 'Central eletrônica', price: 2800, options: lv('Original', 'Programável', 'De competição'), desc: '+1,5% por nível. Programável libera a faixa completa do remap. A de competição troca marcha sem tirar o pé e regula a pressão por marcha' },
  nitro: { group: 'motor', label: 'Nitro', price: 2600, options: lv('Sem', '45 cv', '85 cv', '130 cv'), desc: 'Botão de nitro: potência extra por alguns segundos' },
  gearbox: { group: 'transmissao', label: 'Tipo de câmbio', price: 0, free: true, options: [{ id: 0, label: 'Original' }, { id: 'auto', label: 'Automático' }, { id: 'seq', label: 'Sequencial', mult: 1.8 }, { id: 'manual', label: 'Manual', mult: 0.7 }], desc: 'Escolhido na tela Tração e câmbio, sem custo' },
  trans: { group: 'transmissao', label: 'Caixa de marchas', price: 6200, options: [{ id: 0, label: 'Original' },
    { id: 'drag3', label: '3 marchas de arrancada', mult: 1.9, gears: 3, low: 0.4, time: 0.04, kg: -9, hold: 1.5 },
    { id: 'h5', label: '5 marchas reforçada', mult: 0.8, gears: 5, low: 0.28, time: 0.22, kg: 4, hold: 1 },
    { id: 'h6', label: '6 marchas próximas', mult: 1.1, gears: 6, low: 0.34, time: 0.18, kg: 2, hold: 0.5 },
    { id: 'race7', label: '7 marchas de corrida', mult: 2.6, gears: 7, low: 0.32, time: 0.05, kg: -14, hold: 1 },
    { id: 'dct7', label: '7 marchas, dupla embreagem', mult: 2, gears: 7, low: 0.26, time: 0.06, kg: 16, hold: 0.5 },
    { id: 'at8', label: '8 marchas, conversor de torque', mult: 1.3, gears: 8, low: 0.26, time: 0.07, kg: 21, hold: 1 },
    { id: 'at10', label: '10 marchas', mult: 1.8, gears: 10, low: 0.23, time: 0.05, kg: 26, hold: 1 },
    { id: 'rali6', label: '6 marchas de rali, curtas', mult: 2.2, gears: 6, low: 0.36, time: 0.045, kg: -8, hold: 1, short: 1.16 }], desc: 'Muda o número de marchas, o tempo de troca e o peso. Poucas marchas arrancam sem perder tempo trocando; muitas mantêm o motor no melhor giro' },
  shift: { group: 'transmissao', label: 'Trocas', price: 1500, options: lv('Originais', 'Curtas', 'Rápidas', 'Dupla embreagem'), desc: '-22% no tempo de troca por nível' },
  clutch: { group: 'transmissao', label: 'Embreagem', price: 1100, options: lv('Original', 'Reforçada', 'Cerâmica', 'Multidisco'), desc: 'Segura mais torque sem patinar' },
  diff: { group: 'transmissao', label: 'Diferencial', price: 1700, options: lv('Original', 'Blocante 1 via', 'Blocante 2 vias', 'Soldado'), desc: 'Mais tração na saída de curva e no drift. Libera o bloqueio na aba Acerto; soldado gira as duas rodas sempre juntas' },
  drive: { group: 'transmissao', label: 'Tração', price: 0, free: true, options: [{ id: 0, label: 'Original' }, { id: 'FWD', label: 'Dianteira' }, { id: 'RWD', label: 'Traseira' }, { id: 'AWD', label: 'Integral', mult: 1.8 }], desc: 'Escolhida na tela Tração e câmbio, sem custo' },
  brakes: { group: 'chassi', label: 'Freios', price: 1300, options: lv('Originais', 'Esportivos', 'Ventilados', 'Cerâmica'), desc: '+12% por nível e menos fadiga' },
  suspension: { group: 'chassi', label: 'Suspensão', price: 1600, options: [...lv('Original', 'Esportiva', 'Rosca ajustável', 'Competição'), { id: 4, label: 'Rali, curso longo', mult: 3 }, { id: 5, label: 'A ar', mult: 3.4 }], desc: 'Menos rolagem e mais aderência. A rosca libera altura e cambagem; a de rali engole buraco; a ar vai do chão ao alto' },
  tires: { group: 'chassi', label: 'Pneus', price: 1200, options: [...lv('Rua', 'Esportivos', 'Semi-slick', 'Slick'), { id: 4, label: 'Drift', mult: 1 }, { id: 5, label: 'Lama', mult: 1.2 }, { id: 6, label: 'Cascalho, de rali', mult: 1.6 }], desc: 'Slick gruda no seco e aquaplana na chuva; lama é para terra; cascalho é o que mais agarra na terra e ainda anda bem no asfalto' },
  tireW: { group: 'chassi', label: 'Largura dos pneus', price: 900, options: lv('Original', '+10 mm', '+20 mm', '+30 mm'), desc: '+1,3% de aderência por nível; aquaplana um pouco mais cedo' },
  hbrake: { group: 'chassi', label: 'Freio de mão hidráulico', price: 1100, options: lv('Original', 'Hidráulico, de rali'), desc: 'Trava as rodas de trás na hora e corta a tração delas: o carro gira mais fácil no cotovelo e no drift' },
  steerKit: { group: 'chassi', label: 'Kit de ângulo de esterço', price: 1400, options: lv('Original', '+8 graus', '+15 graus'), desc: 'As rodas viram mais: ajuda a segurar o drift e a manobrar' },
  floor: { group: 'chassi', label: 'Assoalho plano', price: 2300, options: lv('Original', 'Parcial', 'Completo com difusor'), desc: 'Mais pressão no chão e menos arrasto em alta velocidade' },
  weight: { group: 'chassi', label: 'Redução de peso', price: 2000, options: lv('Completo', 'Alívio leve', 'Alívio total', 'Fibra de carbono'), desc: '-4,5% de massa por nível' },
  rollcage: { group: 'chassi', label: 'Gaiola de proteção', price: 1500, options: lv('Sem', 'Santo-antônio', 'Gaiola completa'), desc: 'Carroceria deforma menos nas batidas' },
};

export const VISUAL = {
  frontBumper: { label: 'Para-choque dianteiro', price: 1400, options: [...lv('Original', 'Esportivo', 'Racing com splitter', 'Drift', 'Quebra-mato'), ...EXTRA.frontBumper] },
  rearBumper: { label: 'Para-choque traseiro', price: 1200, options: [...lv('Original', 'Difusor', 'Racing', 'Drift'), ...EXTRA.rearBumper] },
  skirts: { label: 'Saias laterais', price: 900, options: [...lv('Originais', 'Discretas', 'Racing', 'Com aletas'), ...EXTRA.skirts] },
  hood: { label: 'Capô', price: 1100, options: lv('Original', 'Com scoop', 'Ventilado', 'Fibra de carbono', 'Ram air') },
  canards: { label: 'Aletas dianteiras', price: 700, options: lv('Sem', 'Simples', 'Duplas') },
  fenders: { label: 'Body kit (para-lamas)', price: 3800, options: [...lv('Original', 'Alargado', 'Widebody parafusado'), ...EXTRA.fenders] },
  spoiler: { label: 'Aerofólio', price: 1600, options: [...lv('Original', 'Lip', 'Ducktail', 'Asa GT', 'Asa pescoço de cisne', 'Sem aerofólio', 'Asa dupla', 'Time attack', 'Rali, alta'), ...EXTRA.spoiler] },
  wingMat: { label: 'Acabamento do aerofólio', price: 350, options: lv('Padrão da peça', 'Cor da carroceria', 'Preto brilhante', 'Fibra de carbono') },
  roof: { label: 'Teto', price: 1300, options: lv('Pintado', 'Fibra de carbono', 'Preto brilhante', 'Cor secundária') },
  rims: { label: 'Rodas', price: 1800, options: lv('Originais', '5 raios', 'Multirraios', 'Raio duplo', 'Colmeia', 'Bordão (deep dish)', 'Turbofan', 'Clássica', 'Concept', 'Aro off-road', 'Malha de corrida', '6 raios forjada', 'Trava central GT', '10 raios finos') },
  tireMark: { label: 'Faixa no pneu', price: 250, options: lv('Sem', 'Branca', 'Amarela', 'Vermelha', 'Letras brancas') },
  rimSize: { label: 'Aro', price: 700, options: [{ id: 0, label: 'Original' }, { id: 1, label: '+1"' }, { id: 2, label: '+2"' }, { id: 3, label: '+3"' }] },
  tint: { label: 'Insulfilm', price: 450, options: lv('Sem', 'Leve', 'Escuro', 'Limusine') },
  exhaustTip: { label: 'Ponteiras', price: 500, options: [...lv('Originais', 'Dupla', 'Quádrupla', 'Central', 'Lateral', 'Canhão de corrida', 'Titânio queimado', 'Tripla central'), ...EXTRA.exhaustTip] },
  cage: { label: 'Gaiola pintada', price: 400, options: lv('Preta', 'Branca', 'Vermelha', 'Amarela') },
  headTint: { label: 'Cor dos faróis', price: 300, options: lv('Branca', 'Amarela', 'Azulada') },
  tailTint: { label: 'Lanternas', price: 300, options: lv('Originais', 'Fumê', 'Escurecidas') },
  stance: { label: 'Offset das rodas', price: 400, options: lv('Original', 'Rente ao para-lama', 'Para fora') },
  ...RALLY,
};
/** Adesivos e envelopamentos ficaram para uma versão futura (pedido do autor): o desenho continua em Livery.js e o que
 *  estava colado segue gravado na partida, mas nada aparece no carro nem na oficina. true volta com tudo. */
export const DECALS = false;
export const FINISHES = [{ id: 0, label: 'Metálica' }, { id: 1, label: 'Sólida' }, { id: 2, label: 'Perolada' }, { id: 3, label: 'Fosca' }, { id: 4, label: 'Acetinada' }, { id: 5, label: 'Cromada' }, { id: 6, label: 'Candy' }, { id: 7, label: 'Flocos grandes' }, { id: 8, label: 'Camaleão' }, { id: 9, label: 'Metal escovado' }, { id: 10, label: 'Metálica fosca' }];
/** Desenhos de pintura, calculados na própria lataria (CarMaterial): não cortam nas curvas nem borram de perto. */
export const PATTERNS = [{ id: 0, label: 'Uma cor só' }, { id: 1, label: 'Faixas duplas' }, { id: 2, label: 'Faixa central' }, { id: 3, label: 'Faixa de um lado' }, { id: 4, label: 'Saia e blusa' }, { id: 5, label: 'Teto e colunas' }, { id: 6, label: 'Degradê para trás' }, { id: 7, label: 'Degradê para baixo' }, { id: 8, label: 'Corte diagonal' }, { id: 9, label: 'Bico em outra cor' }, { id: 10, label: 'Metade e metade' }, { id: 11, label: 'Filete na cintura' }, { id: 12, label: 'Camuflada' }, { id: 13, label: 'Três faixas que sobem' }, { id: 14, label: 'Listras para trás' }];
export const PAT_MATS = [{ id: 0, label: 'Igual à pintura' }, { id: 1, label: 'Fosca' }, { id: 2, label: 'Brilhante' }, { id: 3, label: 'Fibra de carbono' }];
export const WRAPS = [{ id: 0, label: 'Sem envelopamento' }, { id: 1, label: 'Faixas de corrida' }, { id: 2, label: 'Faixa central' }, { id: 3, label: 'Duas cores' }, { id: 4, label: 'Raio lateral' }, { id: 5, label: 'Camuflado' }, { id: 6, label: 'Geométrico' }, { id: 7, label: 'Chamas' }, { id: 8, label: 'Degradê' }, { id: 9, label: 'Rabiscos' }, { id: 10, label: 'Retrô rali' }, { id: 11, label: 'Calçadão' }, { id: 12, label: 'Endurance' }, { id: 13, label: 'Time attack' }, { id: 14, label: 'GP WiseTech' }, { id: 15, label: 'Rali de fábrica' }, { id: 16, label: 'Quadriculado' }, { id: 17, label: 'Hexágonos' }];
export const STICKERS = [
  { id: 'num', label: 'Número de corrida' }, { id: 'txt', label: 'Texto' }, { id: 'raio', label: 'Raio' }, { id: 'caveira', label: 'Caveira' }, { id: 'onca', label: 'Onça' }, { id: 'arara', label: 'Arara' }, { id: 'estrela', label: 'Estrela' }, { id: 'chama', label: 'Chama' },
  { id: 'xadrez', label: 'Xadrez' }, { id: 'turbo', label: 'TURBO' }, { id: 'oficina', label: 'Oficina do Jorge' }, { id: 'motors', label: 'WiseTech Motors' }, { id: 'posto', label: 'Posto WiseTech' }, { id: 'drift', label: 'DRIFT BR' }, { id: 'sol', label: 'Sol nascente' }, { id: 'coracao', label: 'Coração' },
];
export const STICKER_ZONES = [{ id: 'sides', label: 'Laterais' }, { id: 'hood', label: 'Capô' }, { id: 'roof', label: 'Teto' }, { id: 'rear', label: 'Traseira' }];

/** Faixas dos acertos. need: peça que libera; tip: o que muda na pista. Todos agem na simulação. */
const pc = { unit: '%', pct: true };
export const SETUP_FIELDS = [
  { id: 'boost', group: 'remap', label: 'Pressão do turbo', unit: 'bar', min: 0, max: 2.6, step: 0.05, basic: 1.3, tip: 'Mais pressão dá mais força. Acima do seguro, o motor bate pino e quebra' },
  { id: 'boost1', group: 'remap', label: 'Pressão na 1ª marcha', ...pc, min: 0.3, max: 1, step: 0.05, need: ['ecu', 2], turbo: true, tip: 'Menos pressão na saída evita patinar' },
  { id: 'boost2', group: 'remap', label: 'Pressão na 2ª marcha', ...pc, min: 0.3, max: 1, step: 0.05, need: ['ecu', 2], turbo: true, tip: 'Segure um pouco se o carro ainda patina em segunda' },
  { id: 'ignition', group: 'remap', label: 'Ponto de ignição', unit: '°', min: -8, max: 12, step: 0.5, basic: 4, tip: 'Adiantar dá torque; com muita pressão, causa batida de pino' },
  { id: 'afr', group: 'remap', label: 'Mistura ar/combustível', unit: ':1', min: 11, max: 15, step: 0.1, tip: 'Perto de 12,7 rende mais. Mais pobre esquenta; mais rica protege' },
  { id: 'rev', group: 'remap', label: 'Corte de giro', unit: 'rpm', min: -800, max: 1200, step: 50, basic: 300, rel: true, tip: 'Mais giro estica as marchas' },
  { id: 'launchRpm', group: 'remap', label: 'Giro do launch control', unit: '% do corte', min: 0.35, max: 0.95, step: 0.01, pct: true, tip: 'Alto demais queima pneu; baixo demais o carro engasga' },
  { id: 'throttleMap', group: 'remap', label: 'Resposta do acelerador', unit: '', min: -2, max: 3, step: 1, tip: 'Mais alto: o motor responde com menos pedal' },
  { id: 'tcsSlip', group: 'remap', label: 'Controle de tração: patinagem permitida', ...pc, min: 0.5, max: 2, step: 0.05, tip: 'Mais patinagem ajuda na terra e no drift; menos deixa o carro mais seguro' },
  { id: 'finalDrive', group: 'cambio', label: 'Relação final (longa → curta)', unit: '×', min: 0.8, max: 1.3, step: 0.01, tip: 'Curta arranca mais; longa corre mais no fim da reta' },
  { id: 'gearTrim', group: 'cambio', label: 'Escalonamento da 1ª marcha', unit: '', min: -1.5, max: 1.5, step: 0.1, tip: 'Negativo: 1ª mais curta e marchas mais separadas' },
  ...Array.from({ length: 10 }, (_, i) => ({ id: `gr${i + 1}`, group: 'cambio', label: `${i + 1}ª marcha`, unit: '×', min: 0.75, max: 1.35, step: 0.01, gear: i + 1, def: 1, tip: i ? '' : 'Maior = mais curta, com mais força. Menor = mais longa' })),
  { id: 'diffR', group: 'diferencial', label: 'Bloqueio traseiro acelerando', ...pc, min: 0, max: 1, step: 0.05, tip: 'Mais bloqueio traciona nas saídas e solta a traseira' },
  { id: 'coast', group: 'diferencial', label: 'Bloqueio traseiro sem acelerador', ...pc, min: 0, max: 1, step: 0.05, tip: 'Mais bloqueio deixa a freada estável e a entrada de curva mais presa' },
  { id: 'diffF', group: 'diferencial', label: 'Bloqueio do diferencial dianteiro', ...pc, min: 0, max: 1, step: 0.05, tip: 'Mais bloqueio puxa o carro para fora na aceleração, mas traciona melhor' },
  { id: 'center', group: 'diferencial', label: 'Torque na dianteira (integral)', ...pc, min: 0.1, max: 0.7, step: 0.02, tip: 'Mais na frente: estável. Mais atrás: solto, como tração traseira' },
  { id: 'brakeForce', group: 'freios', label: 'Força de frenagem', ...pc, min: 0.6, max: 1.3, step: 0.02, tip: 'Alta demais trava as rodas se o ABS estiver desligado' },
  { id: 'brakeBias', group: 'freios', label: 'Freio na dianteira', ...pc, min: 0.45, max: 0.8, step: 0.01, tip: 'Mais na frente: estável. Mais atrás: ajuda a girar na entrada da curva' },
  { id: 'rideH', group: 'chassi', label: 'Altura da suspensão', unit: 'cm', min: -8, max: 8, step: 0.5, tip: 'Baixo rola menos, mas bate o fundo em lombada' },
  { id: 'rake', group: 'chassi', label: 'Traseira mais alta', unit: 'cm', min: -3, max: 4, step: 0.5, tip: 'Joga pressão do ar na dianteira: o carro aponta mais' },
  { id: 'springF', group: 'chassi', label: 'Molas dianteiras', unit: '', min: -5, max: 5, step: 1, tip: 'Mais duras: menos mergulho na freada e mais saída de frente' },
  { id: 'springR', group: 'chassi', label: 'Molas traseiras', unit: '', min: -5, max: 5, step: 1, tip: 'Mais duras: traseira mais solta. Mais macias: mais tração' },
  { id: 'damper', group: 'chassi', label: 'Amortecedor na compressão', unit: '', min: -5, max: 5, step: 1, tip: 'Segura a carroceria quando a roda sobe' },
  { id: 'rebound', group: 'chassi', label: 'Amortecedor no retorno', unit: '', min: -5, max: 5, step: 1, tip: 'Segura a carroceria quando a roda desce. Baixo demais, o carro fica quicando' },
  { id: 'arbF', group: 'chassi', label: 'Barra estabilizadora dianteira', unit: '', min: -5, max: 5, step: 1, tip: 'Mais dura: rola menos e sai mais de frente' },
  { id: 'arbR', group: 'chassi', label: 'Barra estabilizadora traseira', unit: '', min: -5, max: 5, step: 1, tip: 'Mais dura: rola menos e sai mais de traseira' },
  { id: 'camberF', group: 'rodas', label: 'Cambagem dianteira', unit: '°', min: -9, max: 1, step: 0.25, tip: 'Um pouco negativa gruda mais na curva; exagero perde pneu' },
  { id: 'camberR', group: 'rodas', label: 'Cambagem traseira', unit: '°', min: -9, max: 1, step: 0.25, tip: 'Um pouco negativa gruda mais na curva; exagero perde pneu' },
  { id: 'toeF', group: 'rodas', label: 'Convergência dianteira', unit: '°', min: -1.5, max: 1.5, step: 0.05, tip: 'Negativa (abrindo): entra mais rápido na curva e fica arisco na reta' },
  { id: 'toeR', group: 'rodas', label: 'Convergência traseira', unit: '°', min: -1.5, max: 1.5, step: 0.05, tip: 'Positiva (fechando): traseira firme. Negativa: traseira solta' },
  { id: 'pressure', group: 'rodas', label: 'Pressão dos pneus', unit: 'psi', min: 22, max: 42, step: 1, tip: 'Perto de 28 gruda mais; cheio rola solto e responde rápido' },
  { id: 'pressR', group: 'rodas', label: 'Diferença nos traseiros', unit: 'psi', min: -8, max: 8, step: 1, tip: 'Menos ar atrás ajuda a tracionar' },
  { id: 'aeroF', group: 'aero', label: 'Pressão aerodinâmica dianteira', unit: '', min: 0, max: 5, step: 1, tip: 'Mais frente em curva rápida, com mais arrasto' },
  { id: 'aeroR', group: 'aero', label: 'Pressão aerodinâmica traseira', unit: '', min: 0, max: 5, step: 1, tip: 'Traseira presa em curva rápida, com mais arrasto' },
];
export const SETUP_GROUPS = [{ id: 'remap', label: 'Motor' }, { id: 'cambio', label: 'Câmbio' }, { id: 'diferencial', label: 'Diferencial' }, { id: 'freios', label: 'Freios' }, { id: 'chassi', label: 'Suspensão' }, { id: 'rodas', label: 'Rodas e pneus' }, { id: 'aero', label: 'Aerodinâmica' }];
/** Acertos prontos. O remap do jogador é mantido. */
export const PRESETS = [
  { id: 'rua', label: 'Rua', info: 'Confortável e previsível', set: {} },
  { id: 'pista', label: 'Pista', info: 'Baixo, firme e colado', set: { rideH: -3, rake: 1, springF: 2, springR: 2, damper: 2, rebound: 2, arbF: 2, arbR: 1, camberF: -2.5, camberR: -1.75, toeF: -0.1, toeR: 0.15, pressure: 29, brakeForce: 1.1, aeroF: 2, aeroR: 3, throttleMap: 1, diffR: 0.5, coast: 0.3 } },
  { id: 'drift', label: 'Drift', info: 'Traseira solta e fácil de segurar', set: { rideH: -3, springF: 1, springR: 3, rebound: 1, arbF: 1, arbR: 3, camberF: -2.5, camberR: -0.5, toeF: -0.3, toeR: 0, pressure: 32, pressR: 6, brakeBias: 0.6, diffR: 1, coast: 0.8, finalDrive: 1.08, throttleMap: 2, tcsSlip: 2 } },
  { id: 'arrancada', label: 'Arrancada', info: 'Traseira macia e pneu murcho', set: { springF: 2, springR: -3, damper: -1, rebound: -2, arbR: 3, pressure: 34, pressR: -8, diffR: 1, finalDrive: 1.06, gearTrim: 0.3, camberF: 0, camberR: 0, toeF: 0, toeR: 0, launchRpm: 0.62, throttleMap: 2 } },
  { id: 'rali', label: 'Rali', info: 'Alto e macio para terra', set: { rideH: 3, springF: -2, springR: -2, damper: 1, rebound: 0, arbF: -2, arbR: -1, camberF: -1, camberR: -0.5, pressure: 27, diffR: 0.7, coast: 0.5, diffF: 0.35, tcsSlip: 1.5, finalDrive: 1.08 } },
  { id: 'chuva', label: 'Chuva', info: 'Macio, com entrega suave', set: { springF: -2, springR: -2, arbF: -2, arbR: -3, pressure: 30, brakeForce: 0.92, brakeBias: 0.62, diffR: 0.2, throttleMap: -1, tcsSlip: 0.7, aeroF: 3, aeroR: 4 } },
];
/** A peça que libera este acerto está no carro? */
export const setupOpen = (f, mods) => !f.need || (mods?.[f.need[0]] || 0) >= f.need[1];

export function defaultMods() {
  const m = {}; for (const k in PARTS) m[k] = 0; for (const k in VISUAL) m[k] = 0;
  return { ...m, finish: 0, color2: null, rimColor: 0xc8ccd0, tint: 1, neon: 0, caliper: 0xb01818, interior: null, pattern: 0, patC: 0x15171a, patL: 0xf2f2f2, patO: 0, patW: 1, patM: 0, wrap: 0, wrapC1: 0xffffff, wrapC2: 0x111111, stickers: [], wingH: 0, wingA: 0, badge: '', setups: [], swap: null };
}
export const defaultSetup = () => ({ ...DEFAULT_SETUP });

/** Fator de preço pela faixa do veículo. */
export const priceTier = (spec) => Math.max(1, Math.pow(spec.price / 60000, 0.42));
const r10 = (v) => Math.round(v / 10) * 10;
export function partPrice(spec, key, option) {
  const p = PARTS[key], o = p.options.find((x) => x.id === option) || p.options[0];
  if (o.id === 0) return 0;
  return r10(p.price * (o.mult ?? (typeof o.id === 'number' ? Math.pow(o.id, 1.25) : 1)) * priceTier(spec));
}
export function visualPrice(key, option) { const v = VISUAL[key], mu = option ? v.options.find((o) => o.id === option)?.mult : 0; if (mu) return r10(v.price * mu); return option === 0 ? 0 : r10(v.price * (1 + 0.35 * (Math.min(5, option) - 1))); }
export const COSMETIC_PRICE = { paint: 350, finish: 280, color2: 250, rimColor: 300, neon: 900, caliper: 220, interior: 800, pattern: 900, wrap: 1200, sticker: 80, badge: 120, plate: 150 };

/** Diferencial traseiro: faixa de bloqueio acelerando (min, max, std) e na reduzida (c…), conforme a peça. */
const LSD = ['laferrari', 'camaro', 'ftype', 'civic', 'f458', 'jesko', 'x6', 'm6', 'faisca', 'bisao', 'aguia', 'kazek', 'rotor', 'rally', 'kaze', 'gtr', 'mustang', 'huracan', 'carrera', 'gt3rs', 'p1', 'chiron', 'dragster', 'amggt3', 'amgone', 'f599', 'c037', 'supra', 'challenger', 'charger', 'roadster', 'falke', 'saetta', 'vortice', 'zero', 'raio', 'turismo'];
export function diffOf(base, m) { const f = LSD.includes(base.id) ? 0.4 : 0.05; return [{ min: Math.min(f, 0.05), max: f, std: f, cmin: 0, cmax: f * 0.4, cstd: f * 0.4 }, { min: 0.2, max: 0.7, std: 0.5, cmin: 0, cmax: 0.15, cstd: 0.1 }, { min: 0.2, max: 0.95, std: 0.65, cmin: 0.1, cmax: 0.9, cstd: 0.45 }, { min: 1, max: 1, std: 1, cmin: 1, cmax: 1, cstd: 1 }][m.diff || 0]; }
/** Suspensões: k = nível de firmeza, travel = curso, low = quanto abaixa (cm), h = faixa de altura, adj = libera cambagem e convergência. */
export const SUSP = [{ k: 0, travel: 1, low: 0, h: [-3, 3] }, { k: 1, travel: 0.95, low: 1.2, h: [-3, 3] }, { k: 2, travel: 0.9, low: 2.4, h: [-8, 6], adj: 1 }, { k: 3, travel: 0.85, low: 3.6, h: [-8, 6], adj: 1 }, { k: 0.8, travel: 1.9, low: -4, h: [-3, 10], adj: 1, off: 1.08 }, { k: 1.6, travel: 1.1, low: 1, h: [-11, 11], adj: 1 }];
/** Limites do remap conforme as peças. */
export function setupLimits(field, mods, spec) {
  let { min, max } = field;
  if (field.basic !== undefined && !mods.ecu) max = Math.min(max, field.id === 'boost' ? Math.max(0.6, (mods.swap?.boost ?? spec.boost ?? 0) * field.basic) : field.basic);
  const su = SUSP[mods.suspension || 0]; if (field.id === 'rideH') { min = su.h[0]; max = su.h[1]; } if (['camberF', 'camberR'].includes(field.id) && !su.adj) { min = -2.5; max = 0; } if (['toeF', 'toeR'].includes(field.id) && !su.adj) { min = -0.5; max = 0.5; }
  if (field.id === 'diffF' && (mods.drive || spec.drive) === 'FWD') { const D = diffOf(spec, mods); return { min: D.min, max: D.max }; } // na tração dianteira, o diferencial instalado é o da frente
  if (field.id === 'diffR' || field.id === 'coast') { const D = diffOf(spec, mods); return field.id === 'coast' ? { min: D.cmin, max: D.cmax } : { min: D.min, max: D.max }; }
  return { min, max };
}

/** Especificação efetiva + motor, a partir do carro de fábrica, das peças e do acerto. */
/** Voz do motor: o mesmo bloco soa diferente conforme cilindros e arquitetura. key: id do carro, ou do bloco numa troca de motor. */
export const voiceOf = (sound, cyl, key) => sound === 'boxer' && cyl === 6 ? 'flat6' : sound === 'sport' && cyl === 10 ? 'v10' : sound === 'six' && ['gtr', 'kaze', 'presidente', 'v6', 'amgone'].includes(key) ? 'v6' : sound;
/** Peças de motor a combustão: não existem num carro elétrico, nem de fábrica nem convertido na oficina. */
export const COMBUSTION = ['intake', 'exhaust', 'cams', 'internals', 'induction', 'turboSize', 'intercooler', 'fuel', 'turboCore', 'bov', 'antilag', 'flywheel', 'ecu', 'gearbox', 'trans', 'shift', 'clutch', 'nitro'];
export function resolve(base, mods, setup) {
  mods = mods || {}; setup = setup || {};
  const m = { ...defaultMods(), ...mods }, st = { ...DEFAULT_SETUP, ...setup }, s = { ...base };
  const swap = m.swap, el = !!(swap ? swap.electric : base.electric); // motor trocado (catálogo ou montado do zero)
  if (swap?.electric) for (const k of COMBUSTION) m[k] = 0; // continuam no carro, paradas, até o motor a combustão voltar
  const bx = m.trans ? PARTS.trans.options.find((o) => o.id === m.trans) : null;
  const eb = swap ? { kw: swap.kw, redline: swap.redline, idle: el ? 0 : swap.idle || 850, cyl: swap.cyl, cam: swap.cam, induction: swap.induction, boost: swap.boost, electric: el, maxTorque: swap.maxTorque } : { kw: base.kw, redline: base.redline, idle: base.idleRpm, cyl: base.cyl, cam: base.cam, induction: base.induction, boost: base.boost, electric: base.electric, maxTorque: base.maxTorque, heavy: base.heavy, light: base.style === 'moto' };
  const ind = m.induction && m.induction !== 0 && !el ? m.induction : eb.induction || 'na';
  const added = ind !== 'na' && (eb.induction || 'na') === 'na';
  const strength = (swap?.strength ?? 1) + 0.35 * m.internals + 0.08 * m.fuel;
  const stock = eb.boost || (added ? (ind === 'super' ? 0.5 : ind === 'quad' ? 0.75 : 0.6) : 0), quad = ind === 'quad' && eb.induction !== 'quad' ? 1 : 0;
  const parts = {
    induction: ind, strength,
    powerMul: el ? 1 + 0.02 * m.cooling : (1 + 0.025 * m.intake) * (1 + 0.025 * m.exhaust) * (1 + 0.03 * m.cams) * (1 + 0.012 * m.fuel) * (1 + 0.015 * m.ecu),
    redlineAdd: el ? 0 : m.cams * 200 + m.internals * 150,
    boostMax: ind === 'na' ? 0 : stock * 1.12 + 0.3 * m.turboSize + 0.12 * m.fuel + 0.22 * m.internals + 0.06 * m.intercooler + 0.4 * quad,
    boostDefault: ind === 'na' ? 0 : stock + 0.2 * m.turboSize + 0.2 * quad,
    cooling: 1 + 0.2 * m.cooling + 0.12 * m.intercooler + (SCOOP_COOL[m.roofScoop] || 0), lagMul: (1 + 0.16 * m.turboSize) * (1 - 0.05 * m.exhaust) * (1 - 0.18 * m.turboCore), spoolMul: (1 + 0.05 * m.turboSize) * (1 - 0.08 * m.turboCore), hold: [0.09, 0.3, 0.55][m.bov] || 0.09, antilag: [0, 0.5, 0.85][m.antilag] || 0, inertiaMul: (1 - 0.07 * m.clutch) * (1 - 0.13 * m.flywheel),
  };
  const map = { boost: st.boost, ignition: st.ignition, afr: st.afr, rev: st.rev };
  const engine = buildEngine(eb, parts, map);
  s.kw = engine.cv * 0.7355; s.redline = engine.redline; s.cyl = eb.cyl; s.sound = swap?.sound || base.sound; s.voice = voiceOf(s.sound, s.cyl, swap ? swap.block : base.id); s.idleRpm = eb.idle;
  if (swap) { s.electric = el; if (el) { s.gears = 1; s.fuelCap = swap.battery; } }
  if (bx) { s.gears = bx.gears; s.low = bx.low; s.short = bx.short; }
  s.gearbox = swap?.electric ? 'auto' : m.gearbox || base.gearbox; s.drive = m.drive || base.drive;
  s.shiftTime = Math.max(0.03, (bx?.time ?? base.shiftTime) * (1 - 0.22 * m.shift) * (m.gearbox === 'seq' && base.gearbox !== 'seq' ? 0.55 : 1));
  s.clutch = m.clutch + (bx?.hold || 0); s.nitro = m.nitro;
  const tire = [{ mu: 1, tread: 1 }, { mu: 1.06, tread: 1.05 }, { mu: 1.13, tread: 1.25 }, { mu: 1.2, tread: 1.6 }, { mu: 0.98, tread: 1.1 }, { mu: 0.94, tread: 0.7, off: true }, { mu: 0.97, tread: 0.8, off: 1.42 }][m.tires] || { mu: 1, tread: 1 };
  const fw = FENDER_W[m.fenders] || 0, su = SUSP[m.suspension] || SUSP[0]; s.travel = su.travel * (base.offroad ? 1.45 : 1); s.boostGear = m.ecu >= 2; s.flatShift = m.ecu >= 2 ? 0.55 : 0; s.steerMax = base.steerMax + [0, 0.14, 0.26][m.steerKit]; s.dragMul = 1 - 0.02 * m.floor;
  s.mu = base.mu * tire.mu * (1 + 0.012 * su.k) * (1 + 0.008 * m.rimSize) * (1 + 0.015 * fw) * (1 + 0.013 * m.tireW); s.tread = tire.tread * (1 + 0.07 * m.tireW); s.offroad = base.offroad || !!tire.off || !!su.off; if (tire.off > 1) s.offMul = tire.off; s.hyd = !!m.hbrake;
  s.grip = base.grip * tire.mu * (1 + 0.03 * su.k);
  s.brake = base.brake * (1 + 0.12 * m.brakes); s.susp = base.susp * (1 - 0.17 * su.k);
  s.mass = Math.max(120, base.mass * (1 - 0.045 * m.weight) + (swap ? swap.mass - 40 * base.cyl : 0) * (base.mass > 600 ? 0.5 : 0) + (m.rollcage || 0) * 14 + m.tireW * 4 - m.flywheel * 2 + (bx?.kg || 0) + quad * 35 + (SKID_KG[m.skid] || 0));
  const wing = WING_DF[m.spoiler] || 0;
  s.downforce = Math.max(0, (base.downforce || 0) + wing + m.wingA * 0.04 + (FRONT_DF[m.frontBumper] || 0) + (REAR_DF[m.rearBumper] || 0) + (SKIRT_DF[m.skirts] || 0) + 0.05 * m.canards + [0, 0.08, 0.2][m.floor]);
  s.maxSpeed = base.maxSpeed * Math.cbrt(Math.max(0.3, s.kw / base.kw)) * (1 - wing * 0.03) * Math.min(1, engine.redline / engine.redline);
  s.clearance = Math.max(0.03, base.clearance + (st.rideH - su.low) * 0.01); s.track = base.track ? base.track + 0.05 * fw + 0.025 * m.stance : base.track;
  s.armor = 1 + 0.35 * m.rollcage; s.skid = SKID_ARMOR[m.skid] || 1; s.power = base.power * (s.kw / base.kw);
  // acerto dentro do que as peças permitem: tirar a peça desfaz o que ela liberava
  const D = diffOf(base, m); st.diffR = Math.min(D.max, Math.max(D.min, setup.diffR ?? D.std)); st.diffF = s.drive === 'FWD' ? Math.min(D.max, Math.max(D.min, setup.diffF ?? D.std)) : setup.diffF ?? 0.2; st.coast = Math.min(D.cmax, Math.max(D.cmin, setup.coast ?? D.cstd));
  for (const f of SETUP_FIELDS) if (st[f.id] != null && !['boost', 'ignition', 'rev'].includes(f.id)) { if (!setupOpen(f, m)) st[f.id] = DEFAULT_SETUP[f.id] ?? f.def; else { const L = setupLimits(f, m, base); st[f.id] = Math.max(L.min, Math.min(L.max, st[f.id])); } }
  s.mods = m;
  return { spec: s, engine, setup: st };
}

const cache = new Map();
/** Desempenho medido na própria simulação (guardado por combinação). */
export function performance(base, mods, setup, mode = 'racing') {
  const key = perfKey(base, mods, setup, mode);
  if (!cache.has(key)) { const r = resolve(base, mods, setup); if (cache.size > 300) cache.clear(); cache.set(key, { ...measure(r.spec, r.engine, r.setup, mode), mass: Math.round(r.spec.mass), engine: r.engine }); }
  return cache.get(key);
}
/** Resultado já medido desta combinação, ou null (medir leva alguns décimos de segundo no celular). */
export const performanceCached = (base, mods, setup, mode = 'racing') => cache.get(perfKey(base, mods, setup, mode)) || null;
function perfKey(base, mods, setup, mode) {
  const pick = {}; for (const k in PARTS) pick[k] = mods?.[k] || 0; const st = {}; for (const f of SETUP_FIELDS) { const x = setup?.[f.id]; if (x != null && x !== (DEFAULT_SETUP[f.id] ?? f.def)) st[f.id] = x; }
  return JSON.stringify([base.id, pick, mods?.swap?.id, mods?.swap?.kw, mods?.spoiler, mods?.frontBumper, mods?.rearBumper, mods?.wingA, mods?.skirts, mods?.canards, mods?.fenders, mods?.rimSize, ...(mods?.skid || mods?.roofScoop ? [mods.skid, mods.roofScoop] : []), st, mode]);
}
export function partsValue(spec, mods = {}) {
  let v = 0;
  for (const k in PARTS) { const o = mods[k]; if (!o) continue; if (typeof o === 'number') for (let i = 1; i <= Math.min(o, 3); i++) v += partPrice(spec, k, i) * 0.6; else v += partPrice(spec, k, o); }
  for (const k in VISUAL) if (mods[k]) v += visualPrice(k, mods[k]);
  if (mods.swap) v += mods.swap.value || 0;
  return v;
}

// ------------------------------------------------------------------ montagem de motor
export const TIERS = [{ id: 'std', label: 'Reposição', q: 0, mult: 1 }, { id: 'sport', label: 'Esportiva', q: 1, mult: 2.2 }, { id: 'race', label: 'Competição', q: 2, mult: 4.6 }];
/** Blocos: potência-base aspirada (kW), giro, cilindros e som. */
export const BLOCKS = {
  l3: { label: '3 em linha 1.0', cyl: 3, layout: 'I', disp: 1.0, kw: 58, redline: 6400, cam: 0.35, mass: 95, sound: 'small', price: 1800 },
  l4: { label: '4 em linha 2.0', cyl: 4, layout: 'I', disp: 2.0, kw: 118, redline: 7000, cam: 0.45, mass: 135, sound: 'four', price: 3600 },
  b4: { label: 'Boxer 4 2.5', cyl: 4, layout: 'B', disp: 2.5, kw: 132, redline: 6800, cam: 0.35, mass: 140, sound: 'boxer', price: 4700 },
  l6: { label: '6 em linha 3.0', cyl: 6, layout: 'I', disp: 3.0, kw: 178, redline: 7200, cam: 0.45, mass: 195, sound: 'six', price: 7800 },
  v6: { label: 'V6 3.5', cyl: 6, layout: 'V', disp: 3.5, kw: 205, redline: 7000, cam: 0.45, mass: 185, sound: 'six', price: 8400 },
  v8: { label: 'V8 5.0', cyl: 8, layout: 'V', disp: 5.0, kw: 310, redline: 7200, cam: 0.45, mass: 230, sound: 'v8', price: 14500 },
  v8b: { label: 'V8 7.0', cyl: 8, layout: 'V', disp: 7.0, kw: 365, redline: 6400, cam: 0.2, mass: 265, sound: 'v8', price: 16500 },
  v10: { label: 'V10 5.2', cyl: 10, layout: 'V', disp: 5.2, kw: 420, redline: 8600, cam: 0.8, mass: 245, sound: 'sport', price: 38000 },
  v12: { label: 'V12 6.5', cyl: 12, layout: 'V', disp: 6.5, kw: 540, redline: 8800, cam: 0.85, mass: 280, sound: 'v12', price: 72000 },
  w16: { label: 'W16 8.0', cyl: 16, layout: 'W', disp: 8.0, kw: 520, redline: 6700, cam: 0.2, mass: 400, sound: 'w16', price: 145000 },
  jz1: { label: '1JZ 2.5', cyl: 6, layout: 'I', disp: 2.5, kw: 147, redline: 7200, cam: 0.45, mass: 205, sound: 'six', price: 7200, str: 0.25 },
  jz2: { label: '2JZ 3.0', cyl: 6, layout: 'I', disp: 3.0, kw: 162, redline: 6900, cam: 0.4, mass: 230, sound: 'six', price: 9800, str: 0.5 },
};
/** Ordem de montagem. bolts = parafusos a apertar; w = peso nos ganhos; per = quantidade por cilindro ('c') ou fixa. */
export const ENGINE_STEPS = [
  { id: 'block', label: 'Bloco', bolts: 0, info: 'A base do motor. Vai preso no cavalete.' },
  { id: 'crank', label: 'Virabrequim e bronzinas', bolts: 5, price: 900, str: 0.22, rev: 120, info: 'Transforma o vaivém dos pistões em rotação.' },
  { id: 'pistons', label: 'Pistões e anéis', per: 'c', bolts: 0, price: 260, str: 0.24, pw: 0.03, info: 'Um por cilindro. Pistão forjado aguenta mais pressão.' },
  { id: 'rods', label: 'Bielas e parafusos de biela', per: 'c', bolts: 2, price: 240, str: 0.26, rev: 200, info: 'Ligam os pistões ao virabrequim.' },
  { id: 'oil', label: 'Bomba de óleo e cárter', bolts: 6, price: 420, cool: 0.08, info: 'Sem óleo, nada feito.' },
  { id: 'gasket', label: 'Junta do cabeçote', bolts: 0, price: 180, str: 0.12, info: 'Vedação entre bloco e cabeçote.' },
  { id: 'head', label: 'Cabeçote', bolts: 8, price: 1300, pw: 0.05, info: 'Aperte em cruz, do centro para fora.' },
  { id: 'valves', label: 'Válvulas e molas', per: 'c', bolts: 0, price: 150, pw: 0.03, rev: 260, info: 'Molas mais fortes = mais giro.' },
  { id: 'cam', label: 'Comando de válvulas', bolts: 4, price: 700, pw: 0.05, rev: 180, cam: 0.12, info: 'Define o caráter: torcudo ou girador.' },
  { id: 'timing', label: 'Correia e polias', bolts: 3, price: 260, rev: 60, info: 'Sincroniza virabrequim e comando.' },
  { id: 'water', label: "Bomba d'água", bolts: 4, price: 240, cool: 0.12, info: 'Circula o líquido de arrefecimento.' },
  { id: 'intake', label: 'Coletor de admissão', bolts: 6, price: 640, pw: 0.05, info: 'Leva o ar aos cilindros.' },
  { id: 'inject', label: 'Bicos e flauta', bolts: 2, price: 520, pw: 0.02, fuel: 1, info: 'Mais vazão para mais pressão.' },
  { id: 'plugs', label: 'Velas e bobinas', per: 'c', bolts: 1, price: 60, pw: 0.01, info: 'A faísca.' },
  { id: 'exman', label: 'Coletor de escape', bolts: 6, price: 720, pw: 0.05, info: 'Dimensionado = mais fluxo.' },
  { id: 'charger', label: 'Turbo / supercharger', bolts: 4, price: 2600, optional: true, info: 'Opcional: turbo, biturbo ou supercharger.' },
  { id: 'cooler', label: 'Intercooler', bolts: 4, price: 800, optional: true, cool: 0.14, info: 'Esfria o ar comprimido.' },
  { id: 'fly', label: 'Volante do motor', bolts: 6, price: 380, info: 'Mais leve = sobe de giro mais rápido.' },
  { id: 'ecu', label: 'Central e chicote', bolts: 2, price: 1100, pw: 0.02, info: 'O cérebro do motor.' },
];
export const stepCount = (step, block) => (step.per === 'c' ? BLOCKS[block].cyl : 1);
export function enginePartPrice(block, step, tier) {
  const B = BLOCKS[block], t = TIERS.find((x) => x.id === tier) || TIERS[0];
  if (step === 'block') return r10(B.price * [1, 1.6, 2.6][t.q]);
  const s = ENGINE_STEPS.find((x) => x.id === step);
  return r10(s.price * (s.per === 'c' ? B.cyl : 1) * (0.7 + B.disp * 0.12) * t.mult);
}
/** Motor resultante de um projeto { block, tiers:{step:tier}, charger, installed:{step:true} }. */
export function buildFromProject(p) {
  const B = BLOCKS[p.block]; if (!B) return null;
  let str = 0.75 + (B.str || 0), pw = 1, rev = 0, cool = 1, cam = B.cam, value = 0, q = 0, n = 0;
  for (const s of ENGINE_STEPS) {
    const tier = p.tiers?.[s.id]; if (!tier || !p.installed?.[s.id]) continue;
    const t = TIERS.find((x) => x.id === tier); value += enginePartPrice(p.block, s.id, tier) * 0.7; q += t.q; n++;
    str += (s.str || 0) * (0.35 + t.q); pw += (s.pw || 0) * t.q; rev += (s.rev || 0) * t.q; cool += (s.cool || 0) * t.q; cam += (s.cam || 0) * (t.q - 0.5);
  }
  const charged = p.charger && p.charger !== 'na' && p.installed?.charger, qc = TIERS.find((x) => x.id === p.tiers?.charger)?.q || 0;
  const boost = charged ? (p.charger === 'super' ? 0.5 : p.charger === 'quad' ? 0.95 : 0.7) + 0.25 * qc : 0;
  const kw = B.kw * pw * (1 + 0.72 * boost * 0.92);
  return { id: `proj-${p.id || 'x'}`, name: p.name || `${B.label} ${charged ? INDUCTION[p.charger].label.toLowerCase() : 'aspirado'}`, block: p.block, cyl: B.cyl, kw, redline: Math.round((B.redline + rev) / 50) * 50, idle: 780 + B.cam * 250, cam: Math.max(0.05, Math.min(1, cam)), induction: charged ? p.charger : 'na', boost, strength: str, cooling: cool, mass: B.mass + (charged ? 18 : 0), sound: B.sound, value: Math.round(value), custom: true };
}
/** Famílias de motor na oficina, na ordem em que aparecem. */
export const ENGINE_FAMILIES = [['l4', '4 em linha'], ['l6', '6 em linha'], ['v6', 'V6'], ['v8', 'V8'], ['v10', 'V10'], ['v12', 'V12'], ['w16', 'W16'], ['ev', 'Elétrico'], ['rot', 'Rotativo']];
/**
 * Motores prontos para troca direta (swap). fam: família; block: arquitetura, quando a voz ou o desenho dependem dela.
 * Elétrico: maxTorque (N·m), battery (kWh, no lugar do tanque) e mass já com as baterias.
 */
export const SWAPS = [
  { id: 'sw-l4a', fam: 'l4', name: '2.0 aspirado de giro alto', cyl: 4, kw: 184, redline: 8900, idle: 950, cam: 0.9, induction: 'na', boost: 0, strength: 1.2, mass: 140, sound: 'four', value: 31000, info: 'Vazio embaixo e bravo em cima: só acorda depois dos 6.000 rpm.' },
  { id: 'sw-l4t', fam: 'l4', name: '2.0 turbo Kaze', cyl: 4, kw: 190, redline: 7600, idle: 850, cam: 0.45, induction: 'turbo', boost: 1.1, strength: 1.3, mass: 150, sound: 'four', value: 28000, info: 'Leve, forte no meio do giro e fácil de preparar.' },
  { id: 'sw-l4r', fam: 'l4', name: '2.0 turbo de competição', cyl: 4, kw: 390, redline: 8400, idle: 1100, cam: 0.6, induction: 'turbo', boost: 2.1, strength: 1.9, mass: 155, sound: 'four', value: 98000, info: 'Turbo grande: demora a encher e chega de uma vez.' },
  { id: 'sw-1jz', fam: 'l6', name: '1JZ 2.5 biturbo', cyl: 6, kw: 206, redline: 7200, idle: 700, cam: 0.45, induction: 'biturbo', boost: 0.75, strength: 1.6, mass: 207, sound: 'six', value: 42000, info: 'Gira solto e aguenta mais pressão do que traz de fábrica. Querido de quem faz drift.' },
  { id: 'sw-2jz', fam: 'l6', name: '2JZ 3.0 biturbo', cyl: 6, kw: 240, redline: 7000, idle: 700, cam: 0.38, induction: 'biturbo', boost: 0.85, strength: 2.2, mass: 230, sound: 'six', value: 68000, info: 'Bloco de ferro que segura o dobro da potência original sem abrir o motor.' },
  { id: 'sw-2jzs', fam: 'l6', name: '2JZ preparado, turbo único', cyl: 6, kw: 610, redline: 8200, idle: 950, cam: 0.6, induction: 'turbo', boost: 2.3, strength: 2.6, mass: 226, sound: 'six', value: 175000, info: 'Um turbo só, enorme. Nada até a metade do giro e tudo depois dela.' },
  { id: 'sw-l6t', fam: 'l6', name: '3.0 seis em linha biturbo', cyl: 6, kw: 240, redline: 7400, idle: 750, cam: 0.42, induction: 'biturbo', boost: 0.95, strength: 1.7, mass: 210, sound: 'six', value: 52000, info: 'Liso, com força desde baixo.' },
  { id: 'sw-v6', fam: 'v6', block: 'v6', name: 'V6 3.7 aspirado', cyl: 6, kw: 248, redline: 7600, idle: 750, cam: 0.6, induction: 'na', boost: 0, strength: 1.2, mass: 175, sound: 'six', value: 39000, info: 'Curto e leve: cabe bem em carro pequeno.' },
  { id: 'sw-v6t', fam: 'v6', block: 'v6', name: 'V6 3.8 biturbo', cyl: 6, kw: 420, redline: 7200, idle: 750, cam: 0.42, induction: 'biturbo', boost: 1.1, strength: 1.7, mass: 235, sound: 'six', value: 135000, info: 'Força em qualquer giro.' },
  { id: 'sw-v8', fam: 'v8', name: 'V8 5.0 Bisão', cyl: 8, kw: 345, redline: 7400, idle: 750, cam: 0.5, induction: 'na', boost: 0, strength: 1.35, mass: 235, sound: 'v8', value: 64000, info: 'Aspirado, com resposta na hora.' },
  { id: 'sw-v8f', fam: 'v8', name: 'V8 4.5 de virabrequim plano', cyl: 8, kw: 425, redline: 9000, idle: 950, cam: 0.85, induction: 'na', boost: 0, strength: 1.25, mass: 205, sound: 'sport', value: 168000, info: 'Gira até 9.000 rpm e grita em vez de roncar.' },
  { id: 'sw-v8t', fam: 'v8', name: 'V8 4.0 biturbo', cyl: 8, kw: 485, redline: 7100, idle: 750, cam: 0.35, induction: 'biturbo', boost: 1.3, strength: 1.7, mass: 225, sound: 'v8', value: 152000, info: 'Torque de caminhão desde os 2.500 rpm.' },
  { id: 'sw-v8s', fam: 'v8', name: 'V8 6.2 supercharger', cyl: 8, kw: 520, redline: 6700, idle: 800, cam: 0.25, induction: 'super', boost: 0.8, strength: 1.5, mass: 275, sound: 'v8', value: 118000, info: 'Pressão imediata, sem esperar turbo.' },
  { id: 'sw-v10t', fam: 'v10', name: 'V10 8.4', cyl: 10, kw: 475, redline: 6500, idle: 750, cam: 0.18, induction: 'na', boost: 0, strength: 1.5, mass: 290, sound: 'sport', value: 145000, info: 'Oito litros e meio: empurra em qualquer marcha.' },
  { id: 'sw-v10', fam: 'v10', name: 'V10 5.2', cyl: 10, kw: 455, redline: 8700, idle: 950, cam: 0.8, induction: 'na', boost: 0, strength: 1.3, mass: 245, sound: 'sport', value: 210000, info: 'Giro alto e grito de corrida.' },
  { id: 'sw-v12b', fam: 'v12', name: 'V12 6.0 biturbo', cyl: 12, kw: 463, redline: 6000, idle: 650, cam: 0.12, induction: 'biturbo', boost: 1.2, strength: 1.6, mass: 300, sound: 'v12', value: 235000, info: 'Silencioso, liso e com torque de sobra logo cedo.' },
  { id: 'sw-v12', fam: 'v12', name: 'V12 6.5 Vórtice', cyl: 12, kw: 566, redline: 9000, idle: 1000, cam: 0.85, induction: 'na', boost: 0, strength: 1.35, mass: 280, sound: 'v12', value: 390000, info: 'Doze cilindros aspirados a 9.000 rpm.' },
  { id: 'sw-w16', fam: 'w16', name: 'W16 8.0 quadriturbo', cyl: 16, kw: 883, redline: 6700, idle: 750, cam: 0.15, induction: 'quad', boost: 1.25, strength: 2.1, mass: 400, sound: 'w16', value: 980000, info: 'Dezesseis cilindros e quatro turbos. Pesa como um carro pequeno e empurra como avião.' },
  { id: 'sw-w16s', fam: 'w16', name: 'W16 8.0 quadriturbo de recorde', cyl: 16, kw: 1177, redline: 7100, idle: 800, cam: 0.2, induction: 'quad', boost: 1.8, strength: 2.6, mass: 405, sound: 'w16', value: 1950000, info: 'Turbos maiores e peças de titânio. Peça pneu e freio junto.' },
  { id: 'sw-ev1', fam: 'ev', name: 'Elétrico, um motor', cyl: 0, kw: 220, redline: 16000, cam: 0, induction: 'na', boost: 0, electric: true, maxTorque: 400, battery: 58, mass: 400, sound: 'ev', value: 92000, info: 'Força total desde parado, uma marcha só e sem barulho.' },
  { id: 'sw-ev2', fam: 'ev', name: 'Elétrico, dois motores', cyl: 0, kw: 500, redline: 16000, cam: 0, induction: 'na', boost: 0, electric: true, maxTorque: 850, battery: 82, mass: 560, sound: 'ev', value: 245000, info: 'Mais força e mais bateria, com mais peso.' },
  { id: 'sw-ev3', fam: 'ev', name: 'Elétrico, três motores', cyl: 0, kw: 760, redline: 16000, cam: 0, induction: 'na', boost: 0, electric: true, maxTorque: 1300, battery: 100, mass: 690, sound: 'ev', value: 520000, info: 'Acelera como poucos carros no mundo. Escolha tração integral para aproveitar.' },
  { id: 'sw-rot', fam: 'rot', name: 'Dois rotores biturbo', cyl: 6, kw: 230, redline: 9000, idle: 950, cam: 0.95, induction: 'biturbo', boost: 0.9, strength: 0.9, mass: 125, sound: 'rotary', value: 47000, info: 'O mais leve de todos. Gira muito e não gosta de pressão demais.' },
];
export { VEHICLE_SPECS, INDUCTION };
