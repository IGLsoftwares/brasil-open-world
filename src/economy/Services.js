/**
 * Services — pontos de serviço do mundo com regras de negócio:
 *  - Posto WiseTech: abastecimento (R$ por litro) pago pela carteira/conta.
 *  - Oficina do Jorge: repintura do veículo.
 *
 * Este módulo não conhece a interface: apenas valida e executa as operações.
 */
export const FUEL_PRICE = 6.29; // R$ por litro (gasolina comum)
export const KWH_PRICE = 1.9; // R$ por kWh no carregador
export const PAINT_PRICE = 350;
export const PAINT_COLORS = [
  { hex: 0xf5f5f5, name: 'Branco Polar' }, { hex: 0x1d1d1f, name: 'Preto Ônix' }, { hex: 0x9aa0a6, name: 'Prata Lunar' },
  { hex: 0xc62828, name: 'Vermelho Urucum' }, { hex: 0x1565c0, name: 'Azul Atlântico' }, { hex: 0x2e7d32, name: 'Verde Mata' },
  { hex: 0xf9a825, name: 'Amarelo Ipê' }, { hex: 0x6a1b9a, name: 'Roxo Açaí' }, { hex: 0xef6c00, name: 'Laranja Pôr do Sol' },
  { hex: 0x00897b, name: 'Turquesa Noronha' },
];
/** Catálogo da oficina, por família de cor. */
export const PAINT_FAMILIES = [
  { label: 'Claras e cinzas', colors: [[0xf5f5f5, 'Branco Polar'], [0xe9e4d6, 'Branco Pérola'], [0xd9cdb4, 'Areia'], [0x9aa0a6, 'Prata Lunar'], [0x868b8f, 'Cinza Cimento'], [0x5a6066, 'Cinza Chumbo'], [0x3b4046, 'Grafite'], [0x1d1d1f, 'Preto Ônix']] },
  { label: 'Quentes', colors: [[0xc62828, 'Vermelho Urucum'], [0xe21b1b, 'Vermelho Corrida'], [0x7a1012, 'Vinho'], [0xef6c00, 'Laranja Pôr do Sol'], [0xff8a1f, 'Laranja Papaia'], [0xf9a825, 'Amarelo Ipê'], [0xffe01f, 'Amarelo Limão'], [0xc9a15a, 'Dourado'], [0x8a4b24, 'Cobre'], [0x5a3b24, 'Marrom Café']] },
  { label: 'Frias', colors: [[0x1565c0, 'Azul Atlântico'], [0x122c6b, 'Azul Meia-Noite'], [0x5aa9e6, 'Azul Céu'], [0x2f6df0, 'Azul Elétrico'], [0x00897b, 'Turquesa Noronha'], [0x9fd8cb, 'Verde Água'], [0x2e7d32, 'Verde Mata'], [0x0b3d2a, 'Verde Inglês'], [0x9ad13c, 'Verde-limão'], [0x6b7a3a, 'Verde Oliva']] },
  { label: 'Vibrantes', colors: [[0x6a1b9a, 'Roxo Açaí'], [0x3f1d78, 'Roxo Noite'], [0xb49ae0, 'Lilás'], [0xe0389a, 'Rosa Choque'], [0xf4a6c0, 'Rosa Claro'], [0x00c2d6, 'Ciano']] },
];

export function refuel(wallet, vehicle, liters, method) {
  const space = vehicle.spec.fuelCap - vehicle.fuel;
  const l = Math.min(liters, space);
  if (l < 0.1) return { ok: false, reason: vehicle.spec.electric ? 'A bateria já está cheia' : 'O tanque já está cheio' };
  const cost = Math.round(l * (vehicle.spec.electric ? KWH_PRICE : FUEL_PRICE) * 100) / 100;
  const r = wallet.pay(cost, `Posto WiseTech — ${l.toFixed(1)} L`, method);
  if (!r.ok) return r;
  vehicle.fuel += l;
  return { ok: true, liters: l, cost, method: r.method };
}

export function repaint(wallet, vehicle, hex, method) {
  if (vehicle.color === hex) return { ok: false, reason: 'O veículo já tem esta cor' };
  const r = wallet.pay(PAINT_PRICE, `Oficina do Jorge — pintura ${vehicle.spec.name}`, method);
  if (!r.ok) return r;
  vehicle.setColor(hex);
  return { ok: true, method: r.method };
}
