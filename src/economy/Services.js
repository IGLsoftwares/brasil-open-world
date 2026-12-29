/**
 * Services — pontos de serviço do mundo com regras de negócio:
 *  - Posto Aurora: abastecimento (R$ por litro) pago pela carteira/conta.
 *  - Oficina do Jorge: repintura do veículo.
 *  - Aurora Modas & Barbearia: roupas, cabelo e acessórios.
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

export const SHOP_PRICES = {
  shirt: 59.9,
  pants: 89.9,
  shoes: 129.9,
  hairStyle: 35,
  hairColor: 45,
  accessory: 39.9,
};

export function refuel(wallet, vehicle, liters, method) {
  const space = vehicle.spec.fuelCap - vehicle.fuel;
  const l = Math.min(liters, space);
  if (l < 0.1) return { ok: false, reason: vehicle.spec.electric ? 'A bateria já está cheia' : 'O tanque já está cheio' };
  const cost = Math.round(l * (vehicle.spec.electric ? KWH_PRICE : FUEL_PRICE) * 100) / 100;
  const r = wallet.pay(cost, `Posto Aurora — ${l.toFixed(1)} L`, method);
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

export function buyLook(wallet, player, key, value, method) {
  const price = SHOP_PRICES[key];
  if (price === undefined) return { ok: false, reason: 'Item indisponível' };
  if (player.appearance[key] === value) return { ok: false, reason: 'Você já está usando isto' };
  const r = wallet.pay(price, `Aurora Modas — ${key === 'hairStyle' || key === 'hairColor' ? 'barbearia' : 'compra de roupa'}`, method);
  if (!r.ok) return r;
  player.setAppearance({ ...player.appearance, [key]: value });
  return { ok: true, method: r.method };
}
