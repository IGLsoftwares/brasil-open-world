/**
 * TrafficManager — trânsito com inteligência artificial.
 *
 * Cada carro do trânsito é um Vehicle de verdade (mesma física do jogador, então
 * batidas, empurrões e "pegar o carro" funcionam naturalmente), dirigido por um
 * motorista virtual que:
 *  - segue a faixa da direita (mão brasileira) pela malha de ruas da grade;
 *  - escolhe seguir em frente ou virar em cada cruzamento, sem sair da grade;
 *  - respeita semáforos (para na linha de retenção no vermelho/amarelo);
 *  - reduz nas curvas e mantém distância do veículo da frente (modelo IDM simplificado);
 *  - para para o jogador e para outros carros; buzina se ficar bloqueado;
 *  - conduz por "perseguição pura" (pure pursuit) com as mesmas entradas de um jogador.
 * Quem sai de cena não é destruído: fica guardado e volta depois com outra cor (ver VehicleManager.park).
 * Os carros nascem e somem num raio ao redor do jogador (carregamento por região);
 * a quantidade segue a configuração "Trânsito" (desligado a muito).
 */
import { CITY, roadCenter } from '../world/CityLayout.js';
import { clamp, mulberry32 } from '../core/MathUtils.js';
import { VEHICLE_SPECS } from '../vehicles/VehicleSpecs.js';
import { warmModel, isWarm } from '../vehicles/VehicleModel.js';

export const TRAFFIC_LEVELS = { desligado: 0, baixo: 4, medio: 8, alto: 14, muito: 22 };
const LANE = 2.4;
const STOP = 12.6; // distância do centro do cruzamento até a linha de retenção
const SPAWN_MIN = 70, SPAWN_MAX = 230, DESPAWN = 290;

// Frota do trânsito (pesos): maioria popular, alguns utilitários e raros esportivos
const FLEET = [
  // (ônibus e carretas não entram: com entre-eixos longo, invadiriam a contramão nas esquinas de 16 m)
  ['popi', 26], ['aurora', 18], ['praiana', 14], ['serra', 9], ['trilha', 5], ['tropeiro', 8], ['popit', 3], ['presidente', 3],
  ['bisao69', 1.5], ['kazek', 1.5], ['rally', 1.5], ['rotor', 1], ['turismo', 1.5], ['faisca', 1.5], ['bisao', 1.5], ['aguia', 1], ['kaze', 1], ['falke', 1], ['raio', 0.4], ['saetta', 0.4],
];
const COLORS = [0xf5f5f5, 0x1d1d1f, 0x9aa0a6, 0x6c757d, 0xc62828, 0x1565c0, 0xd4d4d4, 0x2e3b4e, 0x8d6e63, 0x2e7d32, 0xf9a825];

const right = (d) => ({ x: -d.z, z: d.x }); // lado direito de uma direção (x leste, z sul)
const left = (d) => ({ x: d.z, z: -d.x });

export class TrafficManager {
  constructor(vehicles, signals, settings) {
    this.vehicles = vehicles; // VehicleManager
    this.signals = signals;
    this.settings = settings;
    this.cars = [];
    this.ready = []; // modelos da frota com a malha pronta
    this.rng = mulberry32(99);
    this.spawnTimer = 0;
    this.aiTimer = 0;
  }

  /** Quantidade desejada. `off` = corrida com a pista fechada. */
  get target() {
    if (this.off) return 0;
    const lvl = TRAFFIC_LEVELS[this.settings.data.traffic] ?? TRAFFIC_LEVELS.medio;
    return lvl ? Math.max(2, Math.round(lvl * this.settings.live.density)) : 0; // o ajuste automático pode reduzir
  }

  _pickType() {
    // com o depósito cheio, quase sempre volta um carro que já existe
    const P = this.vehicles.pool; if (P.length && P.length >= this.vehicles.poolMax && this.rng() < 0.9) return P[Math.floor(this.rng() * P.length)].baseSpec.id;
    // só entram modelos com a malha já pronta: montar uma no meio do trânsito daria um engasgo
    const L = this.ready.length ? this.ready : FLEET; let r = this.rng() * L.reduce((s, f) => s + f[1], 0);
    for (const [t, w] of L) if ((r -= w) <= 0) return t;
    return L[0][0];
  }

  /** Prepara a malha do próximo modelo da frota. Chamado no carregamento e com o jogo parado. Devolve false quando acabou. */
  prepare() {
    const f = FLEET.find((q) => !isWarm(q[0])); if (!f) return false; warmModel(VEHICLE_SPECS[f[0]]); this.ready.push(f); return true;
  }
  /** O mesmo para a versão média dos carros desenhados em detalhe, que é a mais demorada de montar no meio do trânsito. */
  prepareMid() {
    const f = FLEET.find((q) => VEHICLE_SPECS[q[0]].hero && !isWarm(q[0], true)); if (!f) return false; warmModel(VEHICLE_SPECS[f[0]], true); return true;
  }

  /** Ponto da faixa (em mundo) para quem segue a direção d na via que passa pelo nó. */
  _lanePoint(nodeX, nodeZ, d, along) {
    const r = right(d);
    return { x: nodeX + d.x * along + r.x * LANE, z: nodeZ + d.z * along + r.z * LANE };
  }

  /** Acrescenta à rota o trecho até o próximo cruzamento e a travessia dele. */
  _extend(ai) {
    const { k, m } = ai.next; // cruzamento à frente
    const d = ai.dir;
    const cx = roadCenter(k), cz = roadCenter(m);
    const A = this._lanePoint(cx, cz, d, -STOP);
    const stopPoint = { x: A.x, z: A.z, stop: { k, m, axis: d.x !== 0 ? 'x' : 'z' } };
    ai.path.push(stopPoint);
    // Escolha da saída (sem retorno, sem sair da grade)
    const options = [];
    const can = (e) => {
      const nk = k + e.x, nm = m + e.z;
      return nk >= 0 && nk <= CITY.N && nm >= 0 && nm <= CITY.N;
    };
    if (can(d)) options.push([d, 0.62]);
    const R = right(d), Lf = left(d);
    if (can(R)) options.push([R, 0.2]);
    if (can(Lf)) options.push([Lf, 0.18]);
    let e = options[0]?.[0] || { x: -d.x, z: -d.z };
    const tot = options.reduce((s, o) => s + o[1], 0);
    let r = this.rng() * tot;
    for (const [o, w] of options) if ((r -= w) <= 0) { e = o; break; }
    const E = this._lanePoint(cx, cz, e, STOP);
    stopPoint.stop.exit = this._lanePoint(cx, cz, e, STOP); // onde o carro precisa caber depois do cruzamento
    stopPoint.stop.exitDir = e;
    if (e === d) {
      ai.path.push({ x: (A.x + E.x) / 2, z: (A.z + E.z) / 2 });
    } else {
      // curva: Bézier quadrática com controle no encontro das duas faixas
      const along = (E.x - A.x) * d.x + (E.z - A.z) * d.z;
      const Q = { x: A.x + d.x * along, z: A.z + d.z * along };
      for (const t of [0.25, 0.5, 0.75]) {
        const u = 1 - t;
        ai.path.push({ x: u * u * A.x + 2 * u * t * Q.x + t * t * E.x, z: u * u * A.z + 2 * u * t * Q.z + t * t * E.z, turn: true });
      }
    }
    ai.path.push({ x: E.x, z: E.z });
    ai.dir = e;
    ai.next = { k: k + e.x, m: m + e.z };
  }

  _spawn(focus) {
    // escolhe um trecho de rua aleatório a uma distância adequada do jogador
    for (let tries = 0; tries < 12; tries++) {
      const k = Math.floor(this.rng() * (CITY.N + 1)), m = Math.floor(this.rng() * (CITY.N + 1));
      const dirs = [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }];
      const d = dirs[Math.floor(this.rng() * 4)];
      const pk = k - d.x, pm = m - d.z; // cruzamento anterior
      if (pk < 0 || pm < 0 || pk > CITY.N || pm > CITY.N) continue;
      const t = 0.25 + this.rng() * 0.5;
      const cx = roadCenter(k), cz = roadCenter(m);
      const p = this._lanePoint(cx, cz, d, -CITY.PITCH * (1 - t));
      const dist = Math.hypot(p.x - focus.x, p.z - focus.z);
      if (dist < SPAWN_MIN || dist > SPAWN_MAX) continue;
      if (this.vehicles.vehicles.some((v) => Math.abs(v.pos.x - p.x) < 14 && Math.abs(v.pos.z - p.z) < 14)) continue;
      const type = this._pickType();
      const v = this.vehicles.spawnTraffic(type, { x: p.x, z: p.z, heading: Math.atan2(d.x, d.z), color: COLORS[Math.floor(this.rng() * COLORS.length)], fuel: 40, dirt: this.rng() * 0.6 });
      v.traffic = true;
      v.sleeping = false;
      const cruise = (type === 'circular' || type === 'carreta' ? 10 : 12.5) * (0.85 + this.rng() * 0.3);
      v.ai = { dir: d, next: { k, m }, path: [], cruise, stuck: 0, honk: 0, wait: 0 };
      v.driver = v.ai; // "motorista" virtual: a física aceita os comandos
      const sp = cruise * 0.7;
      v.vel.set(d.x * sp, d.z * sp);
      this._extend(v.ai);
      this.cars.push(v);
      return v;
    }
    return null;
  }

  _remove(v) {
    this.cars.splice(this.cars.indexOf(v), 1);
    this.vehicles.park(v);
  }

  /** O jogador assumiu este carro: ele sai do controle da IA e vira um veículo comum. */
  release(v) {
    if (!v.traffic) return;
    v.traffic = false;
    v.ai = null;
    const i = this.cars.indexOf(v);
    if (i >= 0) this.cars.splice(i, 1);
  }

  clear() {
    for (const v of [...this.cars]) this._remove(v);
  }

  /** Obstáculos dinâmicos que o motorista virtual precisa considerar. */
  update(dt, focus, obstacles, onHonk) {
    const want = this.target;
    // nascimento/remoção (região ao redor do jogador)
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.25;
      for (const v of [...this.cars]) {
        const d = Math.hypot(v.pos.x - focus.x, v.pos.z - focus.z);
        // remove: longe demais, excesso, ou preso há muito tempo fora da vista do jogador
        if (d > DESPAWN || this.cars.length > want || ((v.ai.stuckT || 0) > 20 && d > 45)) this._remove(v);
      }
      for (const v of [...this.vehicles.vehicles]) if (v.left && Math.hypot(v.pos.x - focus.x, v.pos.z - focus.z) > DESPAWN) this.vehicles.remove(v); // carro do trânsito que o jogador usou e largou
      if (this.cars.length < want) this._spawn(focus);
    }
    // Quem está longe decide menos vezes por segundo (a física continua a cada quadro)
    this._n = (this._n || 0) + 1;
    for (let i = 0; i < this.cars.length; i++) {
      const v = this.cars[i], ai = v.ai, d2 = (v.pos.x - focus.x) ** 2 + (v.pos.z - focus.z) ** 2, every = d2 > 25600 ? 6 : d2 > 6400 ? 3 : 1; ai.dt = (ai.dt || 0) + dt;
      if ((this._n + i) % every === 0) { this._drive(v, ai.dt, obstacles, onHonk); ai.dt = 0; }
    }
  }

  _drive(v, dt, obstacles, onHonk) {
    const ai = v.ai;
    const s = v.spec;
    const c = v.controls;
    // seta: a partir de 32 m do cruzamento até terminar a curva
    ai.sig = Math.max(0, (ai.sig || 0) - dt);
    if (ai.sig <= 0) v.signal = 0;
    // descarta pontos já alcançados
    while (ai.path.length) {
      const p = ai.path[0];
      const dx = p.x - v.pos.x, dz = p.z - v.pos.z;
      const fwd = dx * Math.sin(v.heading) + dz * Math.cos(v.heading);
      // a linha de retenção só sai da rota depois de ultrapassada (senão o carro "esquece" o sinal)
      if (p.stop ? fwd < -0.5 : Math.hypot(dx, dz) < 3.2 || fwd < -1) {
        ai.path.shift();
        continue;
      }
      break;
    }
    while (ai.path.length < 6) this._extend(ai);

    const vF = v.forwardSpeed;
    // ponto-alvo à distância de antecipação (pure pursuit)
    const ld = clamp(4 + Math.abs(vF) * 0.55, 5, 13);
    let target = ai.path[ai.path.length - 1], acc = 0, px = v.pos.x, pz = v.pos.z;
    for (const p of ai.path) {
      const seg = Math.hypot(p.x - px, p.z - pz);
      if (acc + seg >= ld) {
        const t = (ld - acc) / seg;
        target = { x: px + (p.x - px) * t, z: pz + (p.z - pz) * t };
        break;
      }
      acc += seg;
      px = p.x; pz = p.z;
    }
    const fx = Math.sin(v.heading), fz = Math.cos(v.heading), lx = Math.cos(v.heading), lz = -Math.sin(v.heading);
    const tx = target.x - v.pos.x, tz = target.z - v.pos.z;
    const alpha = Math.atan2(tx * lx + tz * lz, tx * fx + tz * fz);
    const steerAngle = Math.atan((2 * s.wheelBase * Math.sin(alpha)) / ld);
    const speedFactor = 1 / (1 + Math.abs(vF) * (s.style === 'moto' ? 0.05 : 0.035));
    c.steer = clamp(steerAngle / (s.steerMax * speedFactor), -1, 1);

    // velocidade desejada
    let desired = ai.cruise;
    // curvas à frente
    let distAlong = 0; px = v.pos.x; pz = v.pos.z;
    for (const p of ai.path) {
      distAlong += Math.hypot(p.x - px, p.z - pz);
      px = p.x; pz = p.z;
      if (distAlong > 30) break;
      if (p.turn) { desired = Math.min(desired, 5.5 + distAlong * 0.25); break; }
    }
    // semáforo: próxima linha de retenção
    distAlong = 0; px = v.pos.x; pz = v.pos.z;
    for (const p of ai.path) {
      distAlong += Math.hypot(p.x - px, p.z - pz);
      px = p.x; pz = p.z;
      if (distAlong > 60) break;
      if (p.stop) {
        const e = p.stop.exitDir;
        if (distAlong < 32 && e) { const cr = Math.cos(v.heading) * e.x - Math.sin(v.heading) * e.z; if (Math.abs(cr) > 0.6) { v.signal = Math.sign(cr); ai.sig = 3.2; } }
        const st = this.signals.state(p.stop.k, p.stop.m, p.stop.axis);
        const gap = distAlong - s.L / 2 - 0.5;
        const canStop = vF * vF / (2 * 4.5) < gap + 2;
        // "Não bloqueie o cruzamento": no verde, só entra se houver espaço depois dele
        let exitBlocked = false;
        if (st === 'green' && gap < 14 && gap > -1) {
          const ex = p.stop.exit, ed = p.stop.exitDir;
          for (const o of obstacles) {
            if (!o.self || o.self === v || o.self.speed > 1.5) continue;
            const dx = o.x - ex.x, dz = o.z - ex.z;
            const along = dx * ed.x + dz * ed.z, lat = Math.abs(dx * ed.z - dz * ed.x);
            // só a própria faixa de saída, até ~1,3 carro além da faixa de pedestres
            if (lat < 1.4 && along > -2 && along < s.L + 3) { exitBlocked = true; break; }
          }
        }
        if (st === 'red' || exitBlocked || (st === 'yellow' && canStop)) desired = Math.min(desired, Math.sqrt(Math.max(0, 2 * 3.5 * Math.max(0, gap - 0.5))));
        break;
      }
    }
    // veículo ou jogador à frente (na faixa)
    let gapMin = Infinity, blockedByPlayer = false;
    for (const o of obstacles) {
      if (o.self === v) continue;
      const dx = o.x - v.pos.x, dz = o.z - v.pos.z;
      if (Math.abs(dx) > 40 || Math.abs(dz) > 40) continue;
      const along = dx * fx + dz * fz;
      if (along < 0 || along > 38) continue;
      const lat = dx * lx + dz * lz;
      // a faixa "curva" junto com o esterço: tolera desvio proporcional à distância
      const laneHalf = 1.6 + (o.r || 1) * 0.6 + Math.abs(c.steer) * along * 0.12;
      if (Math.abs(lat - Math.sin(steerAngle) * along * 0.5) > laneHalf) continue;
      const gap = along - s.L / 2 - (o.len || 1) / 2;
      if (gap < gapMin) {
        gapMin = gap;
        blockedByPlayer = !!o.player;
      }
    }
    if (gapMin < Infinity && ai.creep > 0 && gapMin > 1.2) gapMin = Infinity; // destravando: avança devagar
    if (gapMin < Infinity) {
      const minGap = 2.2 + Math.abs(vF) * 1.1; // ~1,1 s de distância
      desired = Math.min(desired, Math.sqrt(Math.max(0, 2 * 4 * (gapMin - minGap * 0.6))));
      if (gapMin < 1.5) desired = 0;
    }
    // depois de uma batida forte, espera um pouco
    if (v.lastImpact > 6) { ai.wait = 1.5; v.lastImpact = 0; }
    if (ai.wait > 0) {
      ai.wait -= dt;
      desired = 0;
    }

    // acelerador/freio (sem engatar a ré: parado, segura no freio de mão)
    const err = desired - vF;
    c.handbrake = false;
    if (desired < 0.3 && vF < 0.6) {
      c.throttle = 0;
      c.brake = 0;
      c.handbrake = true;
    } else if (err > 0.4) {
      c.throttle = clamp(err * 0.3, 0.15, 0.85);
      c.brake = 0;
    } else if (err < -0.6 && vF > 0.6) {
      c.throttle = 0;
      c.brake = clamp(-err * 0.25, 0.1, 1);
    } else {
      c.throttle = clamp(err * 0.3, 0, 0.3);
      c.brake = 0;
    }

    // carro parado sem motivo de sinal: conta o tempo preso; depois de 10 s tenta avançar devagar
    ai.stuckT = vF < 0.3 && !(ai.wait > 0) ? (ai.stuckT || 0) + dt : 0;
    ai.creep = Math.max(0, (ai.creep || 0) - dt);
    if (ai.stuckT > 10 && ai.creep <= 0 && !blockedByPlayer) {
      ai.creep = 2.5;
      ai.stuckT = 6;
    }
    if (ai.creep > 0) desired = Math.min(Math.max(desired, 2), 2.5);

    // buzina quando bloqueado pelo jogador
    if (blockedByPlayer && desired < 0.5 && vF < 0.5) {
      ai.stuck += dt;
      if (ai.stuck > 2.5 && ai.honk <= 0) {
        ai.honk = 4 + Math.random() * 3;
        onHonk?.(v);
      }
    } else ai.stuck = 0;
    ai.honk -= dt;
  }
}
