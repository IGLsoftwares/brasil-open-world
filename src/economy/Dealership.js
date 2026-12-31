/**
 * Dealership — regras de compra, venda, garagem e test-drive de veículos.
 * Não conhece a interface: valida e executa as operações sobre a carteira e o VehicleManager.
 */
import { VEHICLE_SPECS, randomPlate } from '../vehicles/VehicleSpecs.js';
import { performance as measurePerf, partsValue } from '../vehicles/Tuning.js';

export const GARAGE_SLOTS = 53; // 31 dos carros que vêm com o jogo + 22 do jogador
/** O carro principal vem com o jogo; por isso não pode virar dinheiro na revenda. */
export const MAIN_CAR = 'carro-principal';
/**
 * Carros que o jogador ganha: [marca na partida, id do veículo, modelo, cor]. Ficam guardados na garagem; na rua só o principal.
 * Quem já tinha partida salva recebe cada um uma única vez.
 */
export const GIFTS = [['gtr', MAIN_CAR, 'gtr', 0xf3f5f6], ['gol', 'gol-quadrado', 'gol', 0x142a63], ['mustang', 'mustang-gt', 'mustang', 0xb3161d], ['huracan', 'huracan-v10', 'huracan', 0xf2b705], ['carrera', 'porsche-911', 'carrera', 0xb4babf], ['f599', 'ferrari-599', 'f599', 0xc00d12], ['c037', 'concept-037', 'c037', 0x7d3f22], ['supra', 'supra-a80', 'supra', 0x54436c], ['challenger', 'challenger-rt', 'challenger', 0xa9bf6e], ['roadster', 'tesla-roadster', 'roadster', 0xd98a8a], ['gt3rs', 'porsche-gt3-rs', 'gt3rs', 0xc4161c], ['p1', 'mclaren-p1', 'p1', 0xe2620a], ['chiron', 'bugatti-chiron', 'chiron', 0x1650b4], ['dragster', 'bisao-arrancada', 'dragster', 0x5a1fb0], ['amggt3', 'mercedes-amg-gt3', 'amggt3', 0x1f4a30], ['amgone', 'mercedes-amg-one', 'amgone', 0xa9b1b8], ['charger70', 'dodge-charger-1970', 'charger', 0x0d0e10], ['m6', 'bmw-m6', 'm6', 0xa23a10], ['x6', 'bmw-x6-m', 'x6', 0x1b3168], ['jesko', 'koenigsegg-jesko', 'jesko', 0xe6e8e4], ['f458', 'ferrari-458', 'f458', 0xc20d10], ['fusca', 'vw-fusca', 'fusca', 0x6fa8c4], ['kombi', 'vw-kombi', 'kombi', 0xb4402a], ['celta', 'chevrolet-celta', 'celta', 0xe8eaeb], ['civic', 'honda-civic-si', 'civic', 0xb5121b], ['ora', 'gwm-ora-03-gt', 'ora', 0x9ec4b4], ['ftype', 'jaguar-f-type-r', 'ftype', 0x12402c], ['camaro', 'chevrolet-camaro-ss', 'camaro', 0xf4c20d], ['laferrari', 'ferrari-laferrari', 'laferrari', 0xc8100c], ['raptor', 'ford-f150-raptor', 'raptor', 0x1d5fae]];
/** Modelos que saíram do jogo (as motos) e quanto valiam: quem tinha recebe o valor de volta ao abrir a partida. */
const RETIRED = { cobra: 19000, cobra1000: 118000 };
/** Tira de uma partida salva os modelos que não existem mais. Devolve quanto o jogador tem a receber. */
export function dropRetired(d) {
  let back = 0; const keep = (list) => (Array.isArray(list) ? list.filter((c) => { if (VEHICLE_SPECS[c?.type]) return true; if (c?.owned) back += RETIRED[c.type] || 0; return false; }) : list);
  d.vehicles = keep(d.vehicles); d.garage = keep(d.garage); return back;
}
const GIFT_IDS = new Set(GIFTS.map(([, id]) => id));
/** O carro guardado, no mesmo formato de um veículo salvo. */
export const storedCar = ([, id, type, color]) => ({ id, type, color, x: 0, z: 0, heading: 0, plate: randomPlate(), owned: true, fuel: VEHICLE_SPECS[type].fuelCap, dirt: 0, odo: 0, mods: {}, setup: {} });
/** Garagem de uma partida nova: todos os presentes, menos o carro que está na rua, e o Gol G4 do começo (este pode ser vendido). */
export const newGarage = () => [...GIFTS.filter(([, id]) => id !== MAIN_CAR), [, 'carro-jogador', 'popi', 0xc62828]].map(storedCar);
export const TEST_DRIVE_SECONDS = 150;
export const RESALE = 0.62; // fração do preço de tabela na revenda
export const MODS_RESALE = 0.5;

/** Valor de revenda: carro + metade das peças, menos quilometragem e danos. */
export function resaleValue(spec, data = {}) {
  const dmg = data.damage ? Math.max(data.damage.body || 0, data.damage.engine || 0) : 0, km = Math.max(0.75, 1 - (data.odo || 0) * 0.0004);
  return Math.max(500, Math.round(((spec.price * RESALE * km + partsValue(spec, data.mods || {}) * MODS_RESALE) * (1 - dmg * 0.35)) / 100) * 100);
}
/** Desempenho medido na própria simulação do jogo. */
export const performanceOf = (type, mods, setup) => measurePerf(VEHICLE_SPECS[type], mods, setup);

export class Dealership {
  constructor(game) { this.game = game; }
  get wallet() { return this.game.wallet; }

  /** Primeira vaga livre a partir de um ponto (fila dupla para trás). */
  freeSpot(spot) {
    const V = this.game.vehicles.vehicles, fx = Math.sin(spot.heading), fz = Math.cos(spot.heading), rx = -fz, rz = fx, C = this.game.world.collision;
    for (let row = 0; row < 3; row++) for (let k = 0; k < 9; k++) {
      const x = spot.x - fx * 7 * k + rx * 3.2 * row, z = spot.z - fz * 7 * k + rz * 3.2 * row;
      if (V.some((v) => Math.hypot(v.pos.x - x, v.pos.z - z) < 5.4) || C.resolveCircle(x, z, 1.2, 0.2, 0.5).hit) continue;
      return { x, z, heading: spot.heading };
    }
    return { x: spot.x, z: spot.z, heading: spot.heading };
  }

  buy(type, color, method, spot, mods) {
    const spec = VEHICLE_SPECS[type]; if (!spec) return { ok: false, reason: 'Modelo indisponível' };
    const r = this.wallet.pay(spec.price, `WiseTech Motors — ${spec.name}`, method); if (!r.ok) return r;
    const v = this.game.vehicles.spawn(type, { ...this.freeSpot(spot), color, mods, owned: true, id: `meu-${type}-${Date.now().toString(36)}`, plate: randomPlate(), fuel: spec.fuelCap, dirt: 0 });
    return { ok: true, vehicle: v, method: r.method };
  }

  /** Compra feita de dentro da garagem: o carro é entregue guardado, sem passar pela rua. */
  buyStored(type, color, method) {
    const spec = VEHICLE_SPECS[type]; if (!spec) return { ok: false, reason: 'Modelo indisponível' };
    if (this.game.garage.length >= GARAGE_SLOTS) return { ok: false, reason: `Garagem cheia (${GARAGE_SLOTS} vagas)` };
    const r = this.wallet.pay(spec.price, `WiseTech Motors — ${spec.name}`, method); if (!r.ok) return r;
    const d = storedCar([, `meu-${type}-${Date.now().toString(36)}`, type, color]); this.game.garage.push(d);
    return { ok: true, data: d, method: r.method };
  }

  /** Lista de veículos do jogador (no mundo e na garagem). */
  owned() {
    const list = [];
    for (const v of this.game.vehicles.vehicles) if (v.owned && !v.testDrive) list.push({ where: 'rua', v, spec: v.baseSpec, data: v.serialize() });
    for (const d of this.game.garage) list.push({ where: 'garagem', data: d, spec: VEHICLE_SPECS[d.type] });
    return list;
  }

  sell(entry) {
    if (entry.data.id === MAIN_CAR) return { ok: false, reason: 'Este é o seu carro principal: não pode ser vendido' }; if (GIFT_IDS.has(entry.data.id)) return { ok: false, reason: 'Este carro foi um presente: não pode ser vendido' };
    const value = resaleValue(entry.spec, entry.data);
    if (entry.where === 'rua') { if (this.game.player.vehicle === entry.v) return { ok: false, reason: 'Você está dirigindo este carro. Troque de carro para vendê-lo' }; this.game.vehicles.remove(entry.v); }
    else { const i = this.game.garage.findIndex((d) => d.id === entry.data.id); if (i < 0) return { ok: false, reason: 'Veículo não encontrado' }; this.game.garage.splice(i, 1); }
    this.wallet.receive(value, `Venda — ${entry.spec.name} (${entry.data.plate})`, 'banco');
    return { ok: true, value };
  }

  startTestDrive(type, color, spot) {
    const spec = VEHICLE_SPECS[type], v = this.game.vehicles.spawn(type, { ...this.freeSpot(spot), color, plate: 'TESTE01', fuel: spec.fuelCap, dirt: 0 });
    v.testDrive = { left: TEST_DRIVE_SECONDS };
    return v;
  }

  // -------------------------------------------------------------- garagem
  store(v) {
    if (!v.owned) return { ok: false, reason: 'Só é possível guardar veículos seus' };
    if (this.game.garage.length >= GARAGE_SLOTS) return { ok: false, reason: `Garagem cheia (${GARAGE_SLOTS} vagas)` };
    this.game.garage.push(v.serialize()); this.game.vehicles.remove(v);
    return { ok: true };
  }
  /** Vagas de um estacionamento (mansão): livres, ou os carros do jogador parados nelas. */
  lotFree(lot) { const V = this.game.vehicles.vehicles; return lot.filter((s) => !V.some((v) => Math.hypot(v.pos.x - s.x, v.pos.z - s.z) < 2.6)); }
  lotCars(lot) { return this.game.vehicles.vehicles.filter((v) => v.owned && !v.testDrive && v !== this.game.player.vehicle && lot.some((s) => Math.hypot(v.pos.x - s.x, v.pos.z - s.z) < 2.6)); }
  /** Tira da coleção para a rua. Com `lot`, o carro nasce na primeira vaga livre do estacionamento. */
  retrieve(data, spot, lot) {
    const i = this.game.garage.findIndex((d) => d.id === data.id); if (i < 0) return { ok: false, reason: 'Veículo não encontrado' };
    this.game.garage.splice(i, 1);
    return { ok: true, vehicle: this.game.vehicles.spawn(data.type, { ...data, ...((lot && this.lotFree(lot)[0]) || this.freeSpot(spot)) }) };
  }
}
