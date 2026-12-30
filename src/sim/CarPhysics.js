/**
 * CarPhysics — simulador do carro do jogador (módulo puro, testado no Node).
 *
 * Chassi com 3 graus de liberdade no plano + altura, arfagem e rolagem apoiadas em 4 suspensões, e 4 rodas independentes:
 *  - suspensão por roda: mola, amortecedor (compressão e retorno), barra estabilizadora, batente e curso; a carga de cada
 *    pneu É a força da sua mola, então frear afunda a frente, buraco descarrega a roda e lombada joga o carro para cima;
 *  - pneus com escorregamento combinado (tração/freio + curva), sensibilidade à carga e pico/queda de atrito;
 *  - transferência de carga longitudinal e lateral (barras, molas, altura do CG, aerodinâmica);
 *  - motor com inércia, turbo com atraso, embreagem que patina/trava, câmbio automático,
 *    sequencial ou manual com embreagem, diferenciais com bloqueio, tração FWD/RWD/AWD;
 *  - ABS, controle de tração, controle de estabilidade, launch control e nitro;
 *  - temperatura do motor e dos freios, aquaplanagem, terreno, inclinação, dano.
 *
 * Eixos do corpo: u = frente, v = esquerda, r = guinada (anti-horária, vista de cima).
 */
import { DRAG_CUT } from './Slipstream.js';
import { RPM } from './EngineModel.js';
const G = 9.81;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));

/**
 * Modos de condução. Além do pneu (mu, alpha, kappa…), cada modo tem um jeito próprio de fazer curva:
 *  lat [devagar, a 180 km/h]  aderência lateral extra (não muda arrancada nem frenagem em linha reta);
 *  aero    asa ativa: pressão extra a 180 km/h, em fração do peso, só quando o carro vira ou freia; airbrake: arrasto dela;
 *  agil    força que leva a guinada ao que o volante pede; rate: velocidade do volante no teclado [virar, voltar];
 *  ease    quanto o motor alivia com o volante todo virado; prior: quanto do pneu fica reservado para a curva;
 *  plant   quanto a traseira segura a mais que a frente em curva;
 *  scrub   quanto a roda esterçada freia o carro (1 = pneu de verdade);
 *  turnIn  frear ou soltar o acelerador já virando ajuda o carro a apontar.
 */
export const MODES = {
  arcade: { label: 'Arcade', desc: 'Modo de rua: o carro gruda, aponta na hora e alivia o motor sozinho nas curvas fechadas.', tip: 'gruda e aponta na hora', mu: 1.3, muR: 1.02, alpha: 0.15, kappa: 0.13, slide: 0.94, align: 0.85, steer: 1, abs: 1, tcs: 1, esc: 0.8, damp: 1.6, power: 1.08, forceAssists: true, lat: [1.62, 1.4], aero: 0.22, airbrake: 0.1, agil: 5, rate: [5.6, 7.5], ease: 0.72, prior: 0.6, turnIn: 0.25, plant: 1.14, scrub: 0.4 },
  racing: { label: 'Racing', desc: 'Pista: a asa gruda mais quanto mais rápido você vai. Freie antes da curva, aponte e dose o acelerador.', tip: 'freie antes e dose o acelerador', mu: 1.0, muR: 1.0, alpha: 0.115, kappa: 0.1, slide: 0.86, align: 0.5, steer: 1, abs: null, tcs: null, esc: null, betaK: 1, damp: 0.35, power: 1, driftAssist: 0, lat: [1.52, 1.4], aero: 0.6, airbrake: 0.45, agil: 3, rate: [4.6, 7], ease: 0, prior: 0.4, turnIn: 1, plant: 1.05, scrub: 0.6 },
  drift: { label: 'Drift', desc: 'Traseira solta em qualquer tração, mais esterço, contraesterço assistido e pontuação de drift.', tip: 'jogue a traseira e segure no acelerador', mu: 1.04, muR: 0.84, alpha: 0.17, kappa: 0.16, slide: 0.93, align: 0.92, steer: 1.45, abs: 1, tcs: 0, esc: 0, damp: 0.5, power: 1.18, lock: 0.9, driftAssist: 1, lat: [1.12, 1.05], aero: 0, agil: 0, rate: [6, 8], ease: 0, prior: 0, turnIn: 0.6, rearK: 0.3, looseR: { FWD: 0.2, AWD: 0.11 } },
  arrancada: { label: 'Arrancada', desc: 'Para sair colado: tração extra nas rodas motrizes, trocas rápidas e carro firme em linha reta. Freio de mão com acelerador aquece os pneus.', tip: 'tudo para a largada, volante mais pesado', mu: 1.12, muR: 1, muD: 1.28, alpha: 0.13, kappa: 0.13, slide: 0.92, align: 0.7, steer: 0.9, abs: 1, tcs: 1, esc: 1, betaK: 1, damp: 2, power: 1.1, lock: 0.6, shiftK: 0.4, drag: true, lat: [1.3, 1.15], aero: 0.1, airbrake: 0.1, agil: 2.6, rate: [3.8, 6.5], ease: 0.45, prior: 0.5, turnIn: 0.2, plant: 1.1, scrub: 0.6 },
};
/** Ficha técnica (0–100, máxima, frenagem e aderência da concessionária e da oficina): pneu de rua, sem ajuda nenhuma na curva. */
const SHEET = { ...MODES.racing, slide: 0.8, lat: null, aero: 0, agil: 0, rate: null, ease: 0, prior: 0, turnIn: 0, plant: 1, scrub: 1 };
const modeOf = (id) => (id === 'ficha' ? SHEET : MODES[id]);

/** Superfícies: atrito, resistência ao rolamento e aspereza (trepidação). */
export const SURFACES = {
  asfalto: { mu: 1, roll: 0.013, rough: 0.0, wet: 0.24 },
  pista: { mu: 1.08, roll: 0.012, rough: 0.0, wet: 0.24 },
  arrancada: { mu: 1.16, roll: 0.012, rough: 0.0, wet: 0.34 }, // reta de arrancada preparada com cola de pista
  concreto: { mu: 0.97, roll: 0.014, rough: 0.002, wet: 0.24 },
  zebra: { mu: 0.9, roll: 0.02, rough: 0.012, wet: 0.45 },
  terra: { mu: 0.66, roll: 0.035, rough: 0.012, wet: 0.35 },
  grama: { mu: 0.52, roll: 0.06, rough: 0.012, wet: 0.35 },
  areia: { mu: 0.5, roll: 0.11, rough: 0.008, wet: 0.05 },
};

export const DEFAULT_SETUP = {
  finalDrive: 1, gearTrim: 0, diffR: null, diffF: null, center: 0.38, brakeBias: 0.66, brakeForce: 1, springF: 0, springR: 0, damper: 0, arbF: 0, arbR: 0,
  rideH: 0, rake: 0, rebound: 0, camberF: -1, camberR: -0.8, toeF: 0, toeR: 0.1, pressure: 32, pressR: 0, coast: null, tcsSlip: 1, boost1: 1, boost2: 1,  aeroF: 0, aeroR: 0, launchRpm: 0.55, throttleMap: 0,
  boost: null, ignition: 0, afr: 12.8, rev: 0,
};

export class CarPhysics {
  constructor(spec, engine, setup, mode = 'arcade') {
    this.wheels = [0, 1, 2, 3].map((i) => ({ w: 0, k: 0, a: 0, load: 1, abs: 1, sat: 0, comp: 0, spin: 0, fx: 0, fy: 0 }));
    this.x = this.z = 0; this.h = 0; this.vx = this.vz = 0; this.r = 0;
    this.we = 0; this.gear = 1; this.shiftT = 0; this.sinceShift = 1; this.locked = true; this.boost = 0; this.tcs = 0; this.steer = 0; this.sIn = 0;
    this.ax = this.ay = 0; this.axF = this.ayF = 0; this.temp = 88; this.brakeTemp = 40; this.nitro = 0; this.nitroMax = 0;
    this.y = 0; this.vy = 0; this.pitchA = 0; this.pitchV = 0; this.rollA = 0; this.rollV = 0; this.airborne = false; // posição absoluta da carroceria
    this.gy = 0; this.tp = 0; this.tr = 0; // plano do chão sob as rodas
    this.launch = 'off'; this.events = []; this.aqua = 0; this.knockT = 0; this.stalled = false;
    this.damage = { engine: 0, body: 0, steering: 0, wheels: 0 };
    this.burn = false; this.hot = 0; this.wear = 0; // aquecimento (modo Arrancada) e desgaste (endurance) dos pneus
    this.assists = { abs: true, tcs: true, esc: true, brake: false, clutch: true };
    this.configure(spec, engine, setup, mode);
  }

  configure(spec, engine, setup = {}, mode = 'arcade') {
    this.s = spec; this.e = engine; this.set = { ...DEFAULT_SETUP, ...setup }; this.modeId = modeOf(mode) ? mode : 'arcade'; this.m = modeOf(this.modeId);
    const s = spec, st = this.set;
    this.wb = s.wheelBase; this.a = s.wheelBase * (1 - s.wf); this.b = s.wheelBase * s.wf; this.t = Math.max(0.5, s.track || 0.5);
    this.cgh = Math.max(0.2, s.cgh + st.rideH * 0.01);
    this.R = s.wheelR; this.Iz = (s.mass * (s.L * s.L + s.W * s.W)) / 12 * 1.05;
    this.Iw = 0.5 * (s.mass > 5000 ? 90 : s.mass < 400 ? 6 : 19) * this.R * this.R;
    this.box = s.gearbox || 'auto'; this.shiftTime = s.shiftTime * (this.m.shiftK ?? 1);
    this.nitroMax = s.nitro ? [0, 6, 9, 13][s.nitro] : 0; // segundos de uso
    if (this.nitro === 0 || this.nitro > this.nitroMax) this.nitro = this.nitroMax;
    // relações: a última marcha atinge a velocidade máxima perto do corte; a 1ª, ~27% dela
    const n = s.gears, vTop = s.maxSpeed * 1.05, w = engine.redline * RPM * this.R, top1 = s.electric ? 1 : (s.low ?? 0.27) + st.gearTrim * 0.05; // low: alcance da 1ª na caixa instalada
    this.ratios = []; this._ideal = null;
    for (let g = 1; g <= n; g++) this.ratios.push((w / (vTop * (n === 1 ? 1 : Math.pow(top1, (n - g) / (n - 1))))) * st.finalDrive * (s.short || 1) * clamp(st[`gr${g}`] ?? 1, 0.6, 1.6));
    const P = s.kw * 1000 * 0.88, V = s.maxSpeed;
    this.cda = Math.max(0.2, (P - 0.013 * s.mass * G * V) / (0.6 * V * V * V)) + (st.aeroF + st.aeroR) * 0.035; this.cda *= s.dragMul ?? 1;
    this.down = (s.downforce || 0) + st.aeroF * 0.22 + st.aeroR * 0.22;
    this.aeroBal = clamp(0.45 + (st.aeroF - st.aeroR) * 0.06 + st.rake * 0.02, 0.2, 0.7); // traseira mais alta (rake) joga pressão na frente
    this.split = s.drive === 'FWD' ? 1 : s.drive === 'RWD' ? 0 : st.center; // fração dianteira do torque
    this.rollF = clamp(0.54 + (st.arbF - st.arbR) * 0.05 + (st.springF - st.springR) * 0.025 - st.rake * 0.009, 0.3, 0.78);
    this.lockR = Math.max(st.diffR ?? 0.12, this.m.lock || 0); this.lockC = Math.max(st.coast ?? 0.08, this.m.lock || 0); this.lockF = st.diffF ?? 0.2;
    const cam = (c) => 1 + 0.018 * Math.min(3, -c) - 0.02 * Math.max(0, -c - 3.2);
    this.latF = cam(st.camberF); this.latR = cam(st.camberR);
    // pneu mais murcho apoia mais borracha e responde devagar; mais cheio rola solto e gruda menos
    const pr = [st.pressure, st.pressure + st.pressR], muP = (p) => 1 + 0.0035 * (32 - p) - 0.00045 * (p - 32) ** 2; this.press = pr.map(muP); this.rollP = pr.map((p) => 1 + (32 - p) * 0.012); this.alphaP = pr.map((p) => 1 + (32 - p) * 0.008);
    this.toe = [-st.toeF, st.toeF, -st.toeR, st.toeR].map((d) => (d * Math.PI) / 180); if (!s.track) this.toe = [0, 0, 0, 0];
    this._springs();
    if (this.gear > n) this.gear = n;
  }

  /** Molas, amortecedores, barras e curso de cada roda, a partir da ficha do carro e do acerto. */
  _springs() {
    const s = this.s, st = this.set, soft = clamp(s.susp, 0.3, 2.2), heavy = s.mass > 5000, w = (2 * Math.PI * 1.62) / Math.sqrt(soft); // ~1,6 Hz num carro de rua: mais macio balança mais devagar
    const mc = [s.mass * s.wf / 2, s.mass * (1 - s.wf) / 2], sp = [1 + st.springF * 0.09, 1 + st.springR * 0.09], kw = [0, 1].map((a) => mc[a] * w * w * sp[a]), H = s.H || 1.4, t2 = this.t * this.t;
    const phiS = kw.map((k) => (k * t2) / 2), sum = phiS[0] + phiS[1], tot = sum * (heavy ? 1.9 : 1.5 + (st.arbF + st.arbR) * 0.05), want = [tot * this.rollF, tot * (1 - this.rollF)];
    const z = [0.34 + st.damper * 0.035, 0.5 + st.rebound * 0.05]; // fração do amortecimento crítico: compressão e retorno
    const travel = s.travel || 1, low = st.rideH * 0.01;
    this.sus = [0, 1].map((a) => ({ k: kw[a], x0: (mc[a] * G) / kw[a], cb: 2 * z[0] * Math.sqrt(kw[a] * mc[a]), cr: 2 * z[1] * Math.sqrt(kw[a] * mc[a]), arb: Math.max(0, want[a] - phiS[a]) / t2, bump: clamp((0.075 + low * 0.7) * travel * (heavy ? 1.3 : 1), 0.022, 0.3), droop: clamp(0.085 * travel * Math.sqrt(soft), 0.05, 0.28) }));
    this.Ip = (s.mass * (s.L * s.L + H * H)) / 12 * 0.95; this.Ir = (s.mass * (s.W * s.W + H * H)) / 12 * 1.05;
  }
  /** Inclinação da carroceria em relação ao chão (o que se vê). */
  get pitch() { return this.pitchA - this.tp; }
  get roll() { return this.rollA - this.tr; }

  place(x, z, h, y = 0) {
    this.x = x; this.z = z; this.h = h; this.y = y; this.vy = 0; this.vx = this.vz = this.r = 0; this.we = this.e.idle * RPM;
    for (const w of this.wheels) { w.w = 0; w.k = w.a = 0; }
    this.gear = 1; this.boost = 0; this.launch = 'off'; this.burn = false; this.stalled = false; this.axF = this.ayF = 0; this.gy = y; this.pitchA = this.pitchV = this.rollA = this.rollV = this.tp = this.tr = 0; for (const w of this.wheels) w.g = undefined;
  }

  get rpm() { return this.we / RPM; }
  get u() { return this.vx * Math.sin(this.h) + this.vz * Math.cos(this.h); }
  get v() { return this.vx * Math.cos(this.h) - this.vz * Math.sin(this.h); }
  get speed() { return Math.hypot(this.vx, this.vz); }
  get gearLabel() { return this.gear < 0 ? 'R' : this.gear === 0 ? 'N' : String(this.gear); }
  ratio(g = this.gear) { return g > 0 ? this.ratios[g - 1] : g < 0 ? -this.ratios[0] * 0.92 : 0; }

  shift(dir) {
    const n = this.s.gears;
    let g = this.gear + dir;
    if (g > n || g < -1) return false;
    if (g === -1 && this.u > 2.5) return false;
    if (g >= 1 && this.gear >= 1 && dir < 0 && !this.fits(g)) { this.events.push('nogear'); return false; } // proteção contra sobregiro
    // troca feita pelo jogador: guarda o giro da troca e o giro ideal, para dizer se saiu perfeita
    if (dir > 0 && this.gear > 0 && !this.e.electric) this.lastShift = { x: this.rpm / this.idealShift(this.gear), cut: this.rpm > this.e.redline * 0.992, gear: g };
    this._setGear(g);
    return true;
  }

  /** A marcha g aguenta a velocidade atual sem passar do limite do motor? */
  fits(g) { return this.ratio(g) * (this.u / this.R) / RPM <= this.e.redline * 1.06; }

  /** Giro em que a marcha seguinte passa a empurrar mais que a atual: a hora certa de trocar. */
  idealShift(g) {
    const C = this._ideal || (this._ideal = []); if (C[g]) return C[g]; const e = this.e, r = this.ratio(g), q = this.ratio(g + 1), red = e.redline; let n = red * 0.55;
    for (; n < red * 0.985; n += 50) { const m = (n * q) / r; if (e.torque(m, e.boostTarget(m, 1)) * q >= e.torque(n, e.boostTarget(n, 1)) * r) break; } return (C[g] = Math.min(n, red * 0.985));
  }

  /** Hora de subir a marcha: quem troca é o jogador, há marcha acima e o giro chegou ao ideal. */
  shiftNow(gas) { return gas > 0.5 && !this.e.electric && this.gear > 0 && this.gear < this.s.gears && this.box !== 'auto' && !this.forceAuto && this.rpm > this.idealShift(this.gear) * 0.965; }

  _setGear(g) {
    if (g === this.gear) return;
    const up = g > this.gear;
    this.gear = g; this.shiftT = this.shiftTime * (this.box === 'manual' ? 1.15 : 1); this.shiftMax = this.shiftT; this.sinceShift = 0; this.locked = false;
    this.events.push(up ? 'up' : 'down');
  }

  _autoBox(dt, inp) {
    const u = this.u, n = this.s.gears;
    if (this.box !== 'auto' && !this.forceAuto) {
      // sequencial/manual: só ajuda a engatar ré/1ª parado
      return;
    }
    if (inp.wantReverse) { if (this.gear !== -1 && u < 1.2) this._setGear(-1); return; }
    if (this.gear < 1) { if (inp.throttle > 0.05 && u > -1.2) this._setGear(1); else if (this.gear < 0 && u > -0.3) this._setGear(1); return; }
    if (this.shiftT > 0 || this.sinceShift < this.shiftTime + 0.3) return;
    const x = this.rpm / this.e.redline, thr = inp.throttle;
    const upAt = this.e.electric ? 9 : 0.5 + 0.46 * smooth(0.25, 0.9, thr);
    // roda patinando não é velocidade: só sobe a marcha quando o carro acompanha o giro (ou se ficou preso no corte)
    const road = (this.ratio() * Math.max(u, 0)) / this.R / RPM / this.e.redline, spin = road < upAt * 0.72;
    this.capT = spin && x > 0.95 && u > 4 ? (this.capT || 0) + dt : 0;
    if (x > upAt && this.gear < n && u > 1.5 && !(thr < 0.05 && x < 0.7) && (!spin || this.e.electric || (this.m.driftAssist && u > 8) || this.capT > 0.25)) { this._setGear(this.gear + 1); return; }
    if (this.gear > 1) {
      const xl = (this.ratio(this.gear - 1) * Math.max(u, 0)) / this.R / RPM / this.e.redline;
      const downAt = 0.3 + 0.52 * smooth(0.4, 0.95, thr) + (inp.brake > 0.3 ? 0.25 : 0);
      // sem controle de tração, reduzir com o pé no fundo só faria a roda patinar de novo: segura a marcha
      const skate = thr > 0.6 && !this.tcsOn && !this.m.driftAssist && x > 0.3 && this.e.torque(Math.min(xl, 1) * this.e.redline, this.boost) * this.ratio(this.gear - 1) * 0.92 > (this.gripT || 0) * 1.08;
      if ((xl < downAt && !skate) || x < 0.22) this._setGear(this.gear - 1);
    }
  }

  /** env: { ground(x,z), surface(x,z) -> nome, wet 0..1, rain 0..1 } */
  step(dt, inp, env) {
    if (this.events.length > 16) this.events.length = 0; // quem lê é que limpa: a troca manual acontece entre dois passos
    const n = Math.max(1, Math.ceil(dt * 480));
    this._pre(dt, inp, env);
    for (let i = 0; i < n; i++) this._sub(dt / n, inp, env);
    this._post(dt, inp, env);
  }

  _pre(dt, inp, env) {
    const s = this.s, m = this.m, u = this.u, sp = this.speed;
    this.sinceShift += dt; if (this.shiftT > 0) this.shiftT = Math.max(0, this.shiftT - dt);
    // superfície por roda
    const c = Math.cos(this.h), sn = Math.sin(this.h);
    this.surf = this.surf || [];
    let water = 0, fresh = false;
    for (let i = 0; i < 4; i++) {
      const lx = (i % 2 ? -1 : 1) * this.t / 2, lz = i < 2 ? this.a : -this.b;
      const wx = this.x + lx * c + lz * sn, wz = this.z - lx * sn + lz * c;
      this.surf[i] = SURFACES[env.surface(wx, wz)] || SURFACES.asfalto;
      // relevo miúdo do piso: ondulação do asfalto, pedras e valas da terra, dentes da zebra (sempre igual no mesmo lugar)
      // quanto mais rápido, mais o pneu passa por cima das pedras sem descer em cada buraco
      const w = this.wheels[i], sf = this.surf[i], am = (0.0016 + sf.rough * 1.5) / (1 + (sp / 24) ** 2); w.gh = env.ground(wx, wz) + am * (Math.sin(wx * 1.7 + wz * 0.9) * Math.sin(wx * 0.6 - wz * 1.9) + (sf.rough ? 0.7 * Math.sin(wx * 4.3 + 1) * Math.sin(wz * 3.9) / (1 + (sp / 9) ** 2) : 0));
      if (w.g === undefined) { w.g = w.gh; w.gv = 0; fresh = true; }
    }
    if (fresh) { // acabou de ser colocado no chão: já nasce acompanhando a ladeira, sem quicar
      const [a, b, d, e] = this.wheels.map((w) => w.g), f = (a + b) / 2, r = (d + e) / 2; this.y = (f * this.b + r * this.a) / this.wb; this.vy = this.pitchV = this.rollV = 0; this.pitchA = this.tp = Math.atan2(f - r, this.wb); this.rollA = this.tr = s.track ? Math.atan2((a + d - b - e) / 2, this.t) : 0;
    }
    // o pneu engole o degrau: a roda sobe na guia em alguns centésimos de segundo, não de uma vez
    for (const w of this.wheels) { const d = clamp((w.gh - w.g) * (1 - Math.exp(-34 * dt)), -5 * dt, 5 * dt); w.gv = d / Math.max(dt, 1e-4); w.g0 = w.g; w.g += d; }
    this.subT = 0; this.stepT = dt;
    water = (env.rain || 0) * (env.wet || 0);
    this.aqua = damp(this.aqua, water * smooth(21, 36, sp) * (this.surf[0].mu > 0.8 ? 1 : 0.3) * (s.tread ?? 1), 5, dt);
    // direção: limite conforme a velocidade + autoalinhamento (caster), base do contraesterço
    const inS = clamp(inp.steer, -1, 1), turnR = m.rate || [3.6, 6.5], rate = Math.abs(inS) > Math.abs(this.sIn) && inS * this.sIn >= 0 ? turnR[0] * (m.rate ? 0.42 + 1.25 * Math.abs(this.sIn) : 1) : turnR[1]; // toque curto corrige de leve; segurar vira de verdade
    this.sIn = inp.analog ? damp(this.sIn, inS, 18, dt) : this.sIn + clamp(inS - this.sIn, -rate * dt, rate * dt);
    // aderência lateral do modo: cheia no asfalto, metade do ganho na terra; a chuva e a aquaplanagem tiram de tudo
    const f0 = this.surf[0], grip = f0.mu * (1 - (env.wet || 0) * f0.wet) * (1 - this.aqua * 0.72); this.latK = m.lat && s.track ? 1 + (m.lat[0] + (m.lat[1] - m.lat[0]) * smooth(16, 50, sp) - 1) * (f0.mu < 0.8 ? 0.5 : 1 - 0.4 * (env.wet || 0)) * (s.mass > 5000 ? 0.35 : 1) : 1; if (s.side) this.latK *= s.side; // side: pneu feito só para a reta (carro de arrancada)
    // asa ativa: levanta para virar ou frear e deita na reta, então a velocidade máxima não muda
    this.wing = damp(this.wing || 0, m.aero && u > 8 ? Math.max(Math.abs(this.sIn), clamp(inp.brake, 0, 1)) : 0, 7, dt); this.wingN = (m.aero || 0) * this.wing * s.mass * G * Math.min(1.6, (u / 50) ** 2);
    const max = Math.min(0.95, s.steerMax * m.steer), muG = s.mu * m.mu * G * this.latK * (1 + this.wingN / (s.mass * G));
    const lim = Math.min(max, Math.atan((this.wb * muG) / Math.max(sp * sp, 1)) + m.alpha * 1.15);
    const vf = this.v + this.a * this.r;
    const flow = u > 3 ? Math.atan2(vf, u) * smooth(3, 8, u) : 0; // direção do fluxo na roda dianteira
    const pull = this.damage.steering * 0.05 * Math.sin(this.damageSide || 1);
    const target = clamp(this.sIn * lim + flow * m.align + pull, -max, max);
    this.steer = damp(this.steer, target, 22, dt);
    // guinada que o jogador está pedindo: o raio que o volante faz ou o máximo que o pneu aguenta, o que for menor
    this.rWant = u > 3 ? this.sIn * Math.min((u * Math.tan(max)) / this.wb, (0.88 * muG * grip) / Math.max(u, 3)) : 0;
    this.ease = (m.ease || 0) * smooth(0.35, 0.95, Math.abs(this.sIn)) * smooth(11, 20, u) * (inp.handbrake ? 0 : 1);
    this.hold = (m.prior || 0) * smooth(0.25, 0.8, Math.abs(this.sIn)) * smooth(6, 14, Math.abs(u)); // parte do pneu guardada para a curva
    this.loose = m.driftAssist ? damp(this.loose || 0, Math.max(Math.abs(this.sIn), inp.handbrake ? 1 : 0, u > 4 ? smooth(0.1, 0.3, Math.abs(Math.atan2(this.v, u))) : 0), 8, dt) : 0; // no Drift, a traseira só solta quando o carro vira: em linha reta ele traciona normal
    // launch control
    const canArm = inp.launch && Math.abs(u) < 1.2 && !this.e.electric;
    if (canArm && inp.throttle > 0.4) { if (this.launch !== 'armed') this.events.push('lcArm'); this.launch = 'armed'; if (this.gear !== 1) { this.gear = 1; this.shiftT = 0; } this.locked = false; }
    else if (this.launch === 'armed') { if (inp.throttle > 0.4) { this.launch = 'go'; this.events.push('lcGo'); } else this.launch = 'off'; }
    else if (this.launch === 'go' && (inp.throttle < 0.4 || inp.brake > 0.2 || (u > 30 && this.driveSat < 0.9) || (u > 7 && Math.abs(this.sIn) > 0.55))) this.launch = 'off';
    // giro em que a embreagem patina na saída: o do launch control ou, na largada comum, conforme o pé
    const foot = smooth(0.3, 0.95, inp.throttle) * (this.gear === 1 || this.gear === -1 ? 1 : 0);
    this.slipQ = this.launch === 'go' ? 1 : foot; this.slipRpm = this.launch === 'go' ? this.e.redline * clamp(this.set.launchRpm, 0.3, 0.95) : this.e.redline * 0.33;
    if (this.launch !== 'armed') this._autoBox(dt, inp);
    // nitro
    if (this.burn) { this.slipQ = 1; this.slipRpm = this.e.redline * 0.7; }
    this.nos = inp.nitro && this.nitro > 0 && inp.throttle > 0.3 && this.gear > 0 && this.rpm > this.e.idle * 1.8;
    if (this.nos) this.nitro = Math.max(0, this.nitro - dt);
    this.absOn = m.abs ?? (this.assists.abs && s.abs !== false ? 1 : 0); this.tcsOn = m.tcs ?? (this.assists.tcs && s.tcs !== false ? 1 : 0); this.escOn = m.esc ?? (this.assists.esc ? (s.esc !== false ? 0.7 : 0.4) : 0); // sem ESC de fábrica, a ajuda ligada dá uma versão mais fraca
    if (this.launch === 'go') this.tcsOn = 1;
    this.burn = !!m.drag && inp.handbrake && inp.throttle > 0.4 && Math.abs(u) < 4 && inp.brake < 0.3 && this.launch === 'off' && !this.e.electric && this.gear > 0; if (this.burn) this.tcsOn = this.escOn = 0;
  }

  _sub(dt, inp, env) {
    const s = this.s, m = this.m, st = this.set, e = this.e, W = this.wheels, R = this.R;
    const sh = Math.sin(this.h), ch = Math.cos(this.h);
    let u = this.vx * sh + this.vz * ch, v = this.vx * ch - this.vz * sh;
    const mass = s.mass, wet = env.wet || 0;
    // ---- suspensão: cada roda tem a sua mola; a soma das forças levanta, arfa e rola a carroceria
    this.subT += dt; const kt = Math.min(1, this.subT / this.stepT), bike = !s.track, Wt = mass * G, down = this.down * 0.6 * u * u, L = this._L4 || (this._L4 = [0, 0, 0, 0]);
    let gF = 0, gR = 0, gL = 0, gRi = 0, sumF = 0, Mp = 0, Mr = 0;
    for (let i = 0; i < 4; i++) {
      const w = W[i], S = this.sus[i >> 1], lz = i < 2 ? this.a : -this.b, lx = bike ? 0 : (i % 2 ? -1 : 1) * this.t / 2, g = w.g0 + (w.g - w.g0) * kt;
      if (i < 2) gF += g / 2; else gR += g / 2; if (i % 2) gRi += g / 2; else gL += g / 2;
      w.x = S.x0 + g - (this.y + this.pitchA * lz + this.rollA * lx); w.xv = w.gv - (this.vy + this.pitchV * lz + this.rollV * lx);
    }
    for (let i = 0; i < 4; i++) {
      const w = W[i], S = this.sus[i >> 1], o = W[i ^ 1], over = w.x - S.x0 - S.bump, on = w.x > S.x0 - S.droop;
      let f = on ? S.k * w.x + (w.xv > 0 ? S.cb : S.cr) * w.xv + (bike ? 0 : S.arb * (clamp(w.x, S.x0 - S.droop, 1) - clamp(o.x, S.x0 - S.droop, 1))) : 0;
      if (over > 0) { f += S.k * 9 * over + S.cb * 1.5 * Math.max(0, w.xv); if (w.xv > 1.1 && !w.hit) { w.hit = 1; this.events.push('bottom'); } } else w.hit = 0; // batente
      f = clamp(f, 0, Wt * 1.6); L[i] = f; w.comp = w.x - S.x0; sumF += f; Mp += f * (i < 2 ? this.a : -this.b); if (!bike) Mr += f * (i % 2 ? -1 : 1) * this.t / 2;
    }
    const gy = (gF * this.b + gR * this.a) / this.wb, dF = down * this.aeroBal, dR = down - dF; this.gy = gy; // altura do chão embaixo do centro de massa
    this.vy += ((sumF - down) / mass - G) * dt; this.y += this.vy * dt;
    this.pitchV += ((Mp - dF * this.a + dR * this.b + mass * this.ax * this.cgh) / this.Ip) * dt; this.pitchA += this.pitchV * dt;
    if (bike) { this.rollA = this.rollV = 0; } else { this.rollV += ((Mr + (mass * this.ay * this.cgh) / this.latK) / this.Ir) * dt; this.rollA += this.rollV * dt; }
    this.tp = Math.atan2(gF - gR, this.wb); this.tr = bike ? 0 : Math.atan2(gL - gRi, this.t);
    // limites: a carroceria não atravessa o chão nem capota
    if (this.y < gy - 0.16) { this.y = gy - 0.16; if (this.vy < 0) this.vy *= -0.1; }
    this.airborne = sumF < Wt * 0.02;
    if (!this.airborne) { const pr = this.pitchA - this.tp, rr = this.rollA - this.tr; if (Math.abs(pr) > 0.13) { this.pitchA = this.tp + Math.sign(pr) * 0.13; this.pitchV *= 0.5; } if (Math.abs(rr) > 0.13) { this.rollA = this.tr + Math.sign(rr) * 0.13; this.rollV *= 0.5; } } else { this.pitchV *= 1 - 0.6 * dt; this.rollV *= 1 - 0.6 * dt; }
    const loadK = clamp(sumF / Wt, 0, 2.2);
    // ---- trem de força
    const muR = m.muR - (m.looseR?.[s.drive] || 0) * this.loose, split = this.burn && this.split < 1 ? 0 : this.split < 1 && m.rearK ? this.split * (1 - (1 - m.rearK) * this.loose) : this.split, share = [split / 2, split / 2, (1 - split) / 2, (1 - split) / 2]; // integral: solta o eixo dianteiro para aquecer os traseiros
    const ratio = this.shiftT > 0 ? 0 : this.ratio();
    let wg = 0; for (let i = 0; i < 4; i++) wg += share[i] * W[i].w; // velocidade do diferencial
    const rpm = this.we / RPM;
    let thr = clamp(inp.throttle, 0, 1);
    thr = Math.pow(thr, 1 - st.throttleMap * 0.15);
    const limiter = this.launch === 'armed' ? e.redline * clamp(st.launchRpm, 0.3, 0.95) : e.redline;
    if (rpm > limiter) this.cut = 0.03; if (this.cut > 0) this.cut -= dt;
    let bt = this.launch === 'off' && !this.burn ? e.boostTarget(rpm, thr) : Math.max(e.boost * thr, e.boostTarget(rpm, thr)); // com o launch, o turbo fica cheio até o carro embalar
    if (e.boost && this.gear > 0 && this.gear < 3 && s.boostGear) bt *= clamp(this.gear === 1 ? st.boost1 : st.boost2, 0.2, 1); // central de competição: pressão por marcha
    this.als = !!(e.antilag && thr < 0.15 && this.launch === 'off' && rpm > e.redline * 0.42 && this.temp < 118); if (this.als) bt = Math.max(bt, e.boost * e.antilag); // anti-lag: queima no coletor e mantém a turbina girando
    const lag = bt > this.boost ? e.lag : e.hold;
    if (bt < this.boost - 0.35 && thr < 0.15 && this.boost > 0.45 && !(this.bov > 0)) { this.events.push('bov'); this.bov = 0.4; }
    if (this.bov > 0) this.bov -= dt;
    this.boost += (bt - this.boost) * Math.min(1, dt / Math.max(0.03, lag));
    const health = (1 - this.damage.engine * 0.6) * (this.temp > 116 ? clamp(1 - (this.temp - 116) / 45, 0.45, 1) : 1);
    let Te = this.stalled || inp.noFuel ? 0 : e.torque(rpm, this.boost) * thr * health * m.power;
    if (this.nos) Te += (([0, 45, 85, 130][s.nitro] || 0) * 735.5) / Math.max(rpm * RPM, 200);
    if (this.cut > 0 || (this.shiftT > 0 && this.box !== 'manual')) Te *= this.cut > 0 ? 0 : s.flatShift || 0;
    if (this.shiftT > 0 && this.box === 'manual') Te *= 0.15;
    // controle de tração: reduz torque se a roda motriz patina
    let kMax = 0; for (let i = 0; i < 4; i++) if (share[i] > 0) kMax = Math.max(kMax, W[i].k * Math.sign(ratio || 1));
    const slipK = clamp(st.tcsSlip, 0.4, 2.2), kT = m.kappa * 1.15 * slipK * (1 - this.hold), go = this.launch === 'go';
    // Em linha reta (e sempre no launch), o controle de tração entrega exatamente o torque que os pneus aguentam, corrigido pelo
    // escorregamento medido. Em curva, corta o motor quando a roda passa do limite.
    const exact = !this.airborne && (go || (this.tcsOn && Math.abs(this.sIn) < 0.25 && Math.abs(v) < 1.2)) && ratio !== 0;
    const Tgrip = exact ? (Math.max(0, this.gripT || 0) / (Math.abs(ratio) * 0.92)) * (1 + clamp(1 - kMax / (m.kappa * 0.95 * (go ? 1 : slipK)), -1.6, 0.45) * 0.45) : Infinity;
    if (exact) this.tcs = 0; else if (this.tcsOn && !this.airborne) this.tcs = clamp(this.tcs + (kMax > kT ? (kMax - kT) * 90 : -3.2) * dt, 0, 0.94); else this.tcs = 0;
    this.tcsCut = exact && Te > Tgrip ? 1 - Tgrip / Te : this.tcs;
    Te *= (1 - this.tcs) * (go ? 1 : 1 - this.ease);
    if (thr < 0.98 || this.cut > 0 || this.shiftT > 0) Te -= e.friction(rpm) * (1 - thr);
    if (!this.stalled && !inp.noFuel && rpm < e.idle && !e.electric) Te += Math.min(e.nm * 0.35, (e.idle - rpm) * e.nm * 0.004);
    // embreagem
    const gdRpm = Math.abs(wg * ratio) / RPM;
    let eng = 1;
    if (ratio === 0 || this.launch === 'armed') eng = 0;
    else if (e.electric) eng = 1;
    else if (this.box === 'manual' && !this.assists.clutch) eng = 1 - clamp(inp.clutch || 0, 0, 1);
    else {
      const q = this.slipQ, h = this.slipRpm; // pé leve: acopla perto da marcha lenta; pé fundo: patina em cima do giro bom
      eng = smooth(e.idle * 1.02 * (1 - q) + h * 0.72 * q, e.idle * 1.9 * (1 - q) + h * 1.12 * q, Math.max(rpm, gdRpm));
      if (thr < 0.03 && gdRpm < e.idle * 0.95) eng = 0;
      if (this.sinceShift < this.shiftTime + 0.12) eng *= clamp((this.sinceShift - this.shiftTime) / 0.12, 0.15, 1);
      if (inp.clutch) eng *= 1 - inp.clutch;
    }
    this.clutchEng = eng;
    const cap = e.nm * (1.7 + (s.clutch || 0) * 0.6) * eng;
    const we2 = wg * ratio; // velocidade do motor se travado
    let Tshaft = 0, refl = 0;
    if (cap <= 0.01) {
      this.locked = false; this.we += (Te / e.inertia) * dt;
      // durante a troca o giro acompanha a próxima marcha (punta-taco automático)
      if (this.shiftT > 0 && this.gear !== 0) { const goal = Math.max(e.idle * RPM, Math.abs(wg * this.ratio())); this.we += (Math.min(goal, e.redline * RPM) - this.we) * Math.min(1, dt * 14); }
    }
    else {
      const slip = this.we - we2; // no launch, o torque que sobra segura o giro enquanto a embreagem patina
      if (!this.locked && Math.abs(slip) < Math.max(3, (Math.abs(Te) + cap) / e.inertia * dt * 1.5) && Math.abs(Te) < cap) this.locked = true;
      if (this.locked && (Math.abs(Te) > cap * 1.02 || (gdRpm < e.idle * 0.7 && !e.electric && !(this.box === 'manual' && !this.assists.clutch)))) this.locked = false;
      if (this.locked) { const Tl = Tgrip + (e.inertia * Math.abs(ratio) * Math.max(0, this.axF)) / R; if (Te > Tl) Te = Tl; Tshaft = Te; refl = e.inertia * ratio * ratio; }
      else { Tshaft = Math.sign(slip) * Math.min(cap, slip > 0 && !this.tcsOn && !this.burn && this.assists.clutch && !m.driftAssist && ratio ? Math.min(Tgrip, (this.gripT || 1e9) * 0.98 / (Math.abs(ratio) * 0.92)) : Tgrip); // embreagem automática não arranca os pneus do chão na saída
        if ((go || (this.slipQ > 0 && this.assists.clutch && !m.driftAssist)) && slip > 0 && Te > Tshaft) Te = Math.min(Te, Math.max(0, Tshaft + (this.slipRpm * RPM - this.we) * e.inertia * 14)); this.we += ((Te - Tshaft) / e.inertia) * dt; }
      if (this.box === 'manual' && !this.assists.clutch && this.locked && gdRpm < e.idle * 0.45 && !e.electric) { this.stalled = true; this.events.push('stall'); }
    }
    this.we = Math.max(0, this.we);
    const Tw = Tshaft * ratio * 0.92;
    // ---- rodas e pneus
    const brake = clamp(inp.brake, 0, 1), fade = this.brakeTemp > 480 ? clamp(1 - (this.brakeTemp - 480) / 600, 0.55, 1) : 1;
    const FbT = s.brake * 1.12 * st.brakeForce * fade * brake * R;
    let Fu = 0, Fv = 0, Mz = 0, driveSat = 0, gripT = 0;
    for (let i = 0; i < 4; i++) {
      const w = W[i], front = i < 2, y = (i % 2 ? -1 : 1) * this.t / 2, x = front ? this.a : -this.b;
      const load = L[i] > 0 ? L[i] + (this.wingN * (front ? s.wf : 1 - s.wf)) / 2 : 0; w.load = L[i];
      const vu = u - this.r * y, vv = v + this.r * x;
      const an = (front ? this.steer : 0) + this.toe[i], c = Math.cos(an), sn = Math.sin(an);
      const vx = vu * c + vv * sn, vy = -vu * sn + vv * c; // no referencial da roda
      const den = Math.max(Math.abs(vx), 3.2);
      const sf = this.surf[i];
      const N0 = (Wt * (front ? s.wf : 1 - s.wf)) / 2;
      let mu = s.mu * m.mu * (front ? 1 : muR) * (sf.mu < 0.8 ? sf.mu * (s.offroad ? s.offMul || 1.28 : 1) : sf.mu) * (1 - wet * sf.wet) * (1 - this.aqua * 0.72) * this.press[i >> 1] * (1 - 0.3 * this.wear * this.wear);
      if (m.muD && share[i] > 0) mu *= m.muD * (1 + 0.1 * this.hot);
      mu *= 1 - 0.09 * clamp(load / Math.max(N0, 1) - 1, -1, 2);
      const hb = this.burn ? share[i] === 0 : inp.handbrake && !front;
      const kp = m.kappa * (sf.mu < 0.8 ? 1.7 : 1), ap = m.alpha * (sf.mu < 0.8 ? 1.5 : 1) * this.alphaP[i >> 1];
      const force = (om) => {
        const k = (om * R - vx) / den, a = vy / den;
        const sx = k / kp, sy = a / ap, sg = Math.hypot(sx, sy) || 1e-6;
        const f = sg < 1 ? sg * (1.5 - 0.5 * sg * sg) : m.slide + (1 - m.slide) * Math.exp(-(sg - 1) * 0.9);
        const F = mu * load * f;
        return { k, a, sg, fx: (F * sx) / sg, fy: (-F * sy) / sg * (front ? this.latF : this.latR * (m.plant || 1)) * this.latK };
      };
      const f0 = force(w.w);
      const slope = f0.sg < 1 ? (mu * load * 1.5 * R) / (kp * den) : (mu * load * 0.25 * R) / (kp * den);
      const I = this.Iw + refl * share[i];
      const Td = hb && s.hyd ? 0 : Tw * share[i]; // o freio de mão hidráulico abre a embreagem das rodas de trás
      let wn = w.w + (dt * (Td - R * f0.fx - Math.sign(w.w) * sf.roll * this.rollP[i >> 1] * load * R * 0.5)) / (I + dt * R * slope);
      let Tb = FbT * (front ? st.brakeBias : 1 - st.brakeBias) / 2;
      if (this.absOn && Tb > 0 && Math.abs(vx) > 2.5) {
        const lock = -f0.k * Math.sign(vx);
        const lim = kp * 1.25 * (1 - this.hold * 0.7); w.abs = clamp(w.abs + (lock > lim ? -(lock - lim) * 60 : 5) * dt, 0.12, 1);
        Tb *= w.abs;
      } else w.abs = 1;
      if (hb) Tb += mu * load * R * (s.hyd ? 2.6 : 1.6);
      if (this.launch === 'armed') Tb += s.brake * R;
      const db = (dt * Tb) / (I + dt * R * slope);
      wn = Math.abs(wn) <= db ? 0 : wn - Math.sign(wn) * db;
      w.w = wn;
      const f = force(wn);
      w.k = f.k; w.a = f.a; w.sat = f.sg; w.fx = f.fx; w.fy = f.fy;
      if (share[i] > 0) { driveSat = Math.max(driveSat, f.sg); const lat = Math.min(0.92, Math.abs(f.a) / ap); gripT += mu * load * R * Math.sqrt(1 - lat * lat); } // o que sobra do pneu para tracionar, fora o que a curva já usa
      const fx = f.fx * c - f.fy * sn * (front ? m.scrub ?? 1 : 1), fy = f.fx * sn + f.fy * c;
      Fu += fx; Fv += fy; Mz += x * fy - y * fx;
    }
    // diferenciais: o aberto só tem o atrito das engrenagens; o blocante passa à roda presa uma fração do torque; o soldado gira tudo junto
    const lockPair = (i, j, lock, Tax) => {
      const A = W[i], B = W[j], d = A.w - B.w; if (Math.abs(d) < 1e-4) return;
      const Ii = this.Iw + refl * share[i], J = Math.min(lock > 0.98 ? Infinity : (6 + 40 * lock + 0.5 * lock * Math.abs(Tax)) * dt, 0.5 * Ii * Math.abs(d)) * Math.sign(d);
      A.w -= J / Ii; B.w += J / Ii;
    };
    if (split < 1) lockPair(2, 3, Tw >= 0 ? this.lockR : this.lockC, Tw); if (split > 0) lockPair(0, 1, this.lockF, Tw);
    if (split > 0 && split < 1) { lockPair(0, 2, 0.5, Tw); lockPair(1, 3, 0.5, Tw); }
    if (this.locked) { wg = 0; for (let i = 0; i < 4; i++) wg += share[i] * W[i].w; this.we = Math.max(0, wg * ratio); }
    // ---- chassi
    const sfR = (this.surf[0].roll * this.rollP[0] + this.surf[2].roll * this.rollP[1]) / 2;
    // paraquedas: abre ao frear forte acima de 160 km/h e solta sozinho abaixo de 45 km/h
    if (s.chute) { if (!this.chuteOn && brake > 0.4 && u > 44.5) { this.chuteOn = true; this.events.push('chute'); } else if (this.chuteOn && (u < 12.5 || thr > 0.6)) this.chuteOn = false; this.chute = damp(this.chute || 0, this.chuteOn ? 1 : 0, 4, dt); }
    const drag = (0.6 * s.chute * (this.chute || 0) || 0) * u * Math.abs(u) + 0.6 * this.cda * (1 + (m.airbrake || 0) * this.wing) * (1 - DRAG_CUT * (this.draft || 0)) * u * Math.abs(u) + (Math.abs(u) > 0.1 ? Math.sign(u) * sfR * Wt * loadK : 0);
    const gradF = this.airborne ? 0 : (gF - gR) / this.wb, gradL = this.airborne ? 0 : (gL - gRi) / this.t;
    const au = (Fu - drag) / mass - G * clamp(gradF, -0.7, 0.7), av = (Fv - 0.4 * v * Math.abs(v)) / mass - G * clamp(gradL, -0.7, 0.7);
    let Myaw = Mz;
    // estabilidade: leva a guinada de volta ao que o volante pede
    if (this.escOn && u > 6 && !inp.handbrake && !this.airborne) {
      const ref = clamp((u * Math.tan(this.steer)) / this.wb, -(s.mu * m.mu * this.latK * G) / u, (s.mu * m.mu * this.latK * G) / u);
      const err = this.r - ref;
      if (Math.abs(err) > 0.12) { Myaw -= clamp(err - Math.sign(err) * 0.12, -1.2, 1.2) * this.Iz * 5.5 * this.escOn; this.escActive = 0.15; }
      // a traseira passou do ângulo de recuperação: puxa o carro de volta antes de rodar
      const beta = Math.atan2(v, u), ab = Math.abs(beta), k = m.betaK || m.agil ? smooth(0.13, 0.26, ab) * this.escOn : 0;
      if (k > 0) { Myaw += this.Iz * k * (Math.sign(beta) * Math.min(0.5, ab - 0.13) * 16 - (this.r - this.ay / Math.max(8, this.speed)) * 3); this.escActive = 0.15; }
    }
    if (!this.airborne) Myaw -= this.r * this.Iz * m.damp * (s.side ? 5 : 1) * (inp.handbrake ? (s.hyd ? 0.22 : 0.4) : 1) * (m.agil ? 1 - 0.85 * Math.abs(this.sIn) : 1);
    // o carro aponta para onde o volante manda; frear ou aliviar já virando joga peso na frente e ajuda mais
    if ((m.agil || m.turnIn) && u > 3 && !this.airborne && Math.abs(this.sIn) > 0.04 && !(inp.handbrake && !m.agil)) {
      const e2 = this.rWant - this.r, more = e2 * this.rWant > 0, ab = Math.abs(Math.atan2(v, u)), k = more ? 1 - smooth(0.05, 0.14, ab) * (m.driftAssist ? 0 : 1) : 0.6, off = more ? (m.turnIn || 0) * Math.max(brake, (1 - thr) * 0.35) * k : 0; // com a traseira já saindo, para de empurrar
      Myaw += this.Iz * clamp(e2, -1.4, 1.4) * ((m.agil || 0) * k + off * 2.6) * smooth(3, 8, u) * (inp.handbrake ? 0.3 : 1);
    }
    // assistência de drift: segura o ângulo que o jogador pede e impede de rodar
    const da = Math.max(m.driftAssist || 0, s.track ? 0 : 0.8);
    if (da && u > 3 && !this.airborne) {
      const beta = Math.atan2(v, u), ab = Math.abs(beta);
      if (ab > 0.12) {
        const into = clamp(-Math.sign(beta) * this.sIn, -1, 1); // >0: jogador ainda vira para dentro do drift
        const hold = clamp(0.5 + 0.32 * into, 0.12, 0.85) * (0.45 + 0.55 * thr) * (s.track ? 1 : 0.4), path = this.ay / Math.max(6, this.speed);
        const k = smooth(0.12, 0.4, ab) * da;
        if (m.driftAssist && thr > 0.3) { const pu = 3.4 * thr * k / Math.max(1, this.speed); this.vx += this.vx * pu * dt; this.vz += this.vz * pu * dt; u = this.vx * sh + this.vz * ch; v = this.vx * ch - this.vz * sh; } // mantém o embalo
        Myaw += this.Iz * k * (inp.handbrake && s.hyd ? 0.35 : 1) * (-(this.r - path) * 3.4 + Math.sign(beta) * Math.max(0, ab - hold) * 13);
      }
    }
    const nu = u + au * dt, nv = v + av * dt;
    this.vx = nu * sh + nv * ch; this.vz = nu * ch - nv * sh;
    this.r += (Myaw / this.Iz) * dt; this.h += this.r * dt;
    this.x += this.vx * dt; this.z += this.vz * dt;
    const f = Math.min(1, dt * 9); // aceleração suavizada: inclinação da moto, câmera e som
    this.ax = Fu / mass; this.ay = Fv / mass;
    this.axF += (this.ax - this.axF) * f; this.ayF += (this.ay - this.ayF) * f;
    this.escActive = Math.max(0, (this.escActive || 0) - dt);
    if (this.burn) { const k = Math.exp(-40 * dt); this.vx *= k; this.vz *= k; this.r *= k; }
    // parado: segura o carro
    if (Math.abs(nu) < 0.35 && Math.abs(nv) < 0.35 && thr < 0.04) {
      const hold = brake > 0.05 || inp.handbrake || this.launch === 'armed' || Math.abs(gradF) < 0.03 ? 14 : 1.5;
      const k = Math.exp(-hold * dt); this.vx *= k; this.vz *= k; this.r *= k; if (brake > 0.05 || inp.handbrake) for (const w of W) w.w *= k;
    }
    this.driveSat = driveSat; this.gripT = gripT; this.gradF = gradF; this.gradL = gradL;
  }

  _post(dt, inp, env) {
    const e = this.e, s = this.s, sp = this.speed, rpm = this.rpm;
    if (this.als) { this.alsT = (this.alsT || 0) - dt; if (this.alsT <= 0) { this.alsT = 0.07 + Math.random() * 0.12; this.events.push('pop'); } }
    // temperatura do motor
    const load = clamp((e.torque(rpm, this.boost) * inp.throttle * rpm * RPM) / (e.cv * 735.5 || 1), 0, 1.6);
    const heatIn = (0.35 + load * 2.6 + rpm / e.redline * 0.6 + (this.als ? 2.2 : 0)) * e.heat, cool = ((this.temp - 25) / 65) * (0.42 + clamp(sp / 28, 0, 1) * 1.6 + (this.temp > 98 ? 0.9 : 0)) * (this.temp > 86 ? 1 : 0.15) * (1 - this.damage.body * 0.35);
    this.temp = clamp(this.temp + (heatIn - cool) * dt * 0.55, 25, 150);
    // dano por superaquecimento, knock e sobregiro
    if (this.temp > 125) this.damage.engine = Math.min(1, this.damage.engine + ((this.temp - 125) / 25) * dt * 0.02 / e.strength);
    if (e.knock > 0.15 && load > 0.6) { this.knockT += dt; this.damage.engine = Math.min(1, this.damage.engine + e.knock * dt * 0.006 / e.strength); if (this.knockT > 0.5) { this.knockT = 0; this.events.push('knock'); } }
    // pneus: o aquecimento sobe em ~3,5 s e se perde aos poucos
    this.hot = clamp(this.hot + (this.burn && this.driveSat > 1.5 ? 0.3 : -0.012) * dt, 0, 1);
    // freios
    this.brakeTemp += inp.brake * sp * sp * 0.045 * dt * (s.mass / 1300) - (this.brakeTemp - 30) * (0.05 + sp * 0.004) * dt;
    if (this.stalled && inp.throttle > 0.1 && (inp.clutch > 0.5 || this.gear === 0 || this.assists.clutch)) { this.stalled = false; this.we = e.idle * RPM; this.events.push('start'); }
    this.slipRear = Math.max(Math.abs(this.wheels[2].a), Math.abs(this.wheels[3].a)); this.slipSkid = 0;
    for (let i = 0; i < 4; i++) { const w = this.wheels[i]; w.spin += w.w * dt; const vis = w.load > 50 ? clamp((w.sat - 1.15) / 1.6, 0, 1) * clamp((sp + Math.abs(w.w * this.R)) / 7, 0, 1) : 0; w.skid = vis; this.slipSkid = Math.max(this.slipSkid, vis * (this.surf[i].mu > 0.8 ? 1 : 0.3)); }
    if (!Number.isFinite(this.vx + this.vz + this.r + this.we + this.x + this.z + this.y + this.pitchA + this.rollA)) { this.vx = this.vz = this.r = this.vy = this.pitchA = this.pitchV = this.rollA = this.rollV = 0; this.y = this.wheels[0].gh || 0; for (const w of this.wheels) w.g = undefined; this.we = e.idle * RPM; for (const w of this.wheels) w.w = 0; if (!Number.isFinite(this.x + this.z)) { this.x = this.lastX || 0; this.z = this.lastZ || 0; } }
    this.lastX = this.x; this.lastZ = this.z;
  }

  /** Impulso de colisão em um ponto (px,pz) com normal (nx,nz) para fora do obstáculo. Devolve a intensidade (m/s). */
  collide(px, pz, nx, nz, e = 0.18, fric = 0.35, otherV = null) {
    const rx = px - this.x, rz = pz - this.z;
    // velocidade no ponto: v + r × (guinada anti-horária vista de cima: heading cresce para a esquerda)
    const vpx = this.vx + this.r * rz - (otherV ? otherV.x : 0), vpz = this.vz - this.r * rx - (otherV ? otherV.y : 0);
    const vn = vpx * nx + vpz * nz; if (vn >= 0) return 0;
    const tq = rz * nx - rx * nz; // braço de alavanca
    const invM = 1 / this.s.mass + (tq * tq) / this.Iz;
    const j = (-(1 + e) * vn) / invM;
    const tx = -nz, tz = nx, vt = vpx * tx + vpz * tz, jt = clamp(-vt / invM, -fric * j, fric * j);
    const ix = j * nx + jt * tx, iz = j * nz + jt * tz;
    this.vx += ix / this.s.mass; this.vz += iz / this.s.mass; this.r += (rz * ix - rx * iz) / this.Iz;
    this.r = clamp(this.r, -5, 5);
    return -vn;
  }
}

/**
 * Curva longa a 95 km/h, virando cada vez mais, sem ajudas eletrônicas. Devolve a maior aderência lateral (g) e o
 * equilíbrio no limite: positivo = sai de frente, negativo = sai de traseira (diferença de escorregamento em graus).
 */
export function cornering(spec, engine, setup) {
  const env = { ground: () => 0, surface: () => 'asfalto', wet: 0, rain: 0 }, V = Math.min(26.4, spec.maxSpeed * 0.7), p = new CarPhysics({ ...spec, gearbox: 'auto' }, engine, setup, 'ficha');
  p.assists = { ...p.assists, abs: false, tcs: false, esc: false }; p.place(0, 0, 0); p.vz = V; for (const w of p.wheels) w.w = V / p.R; p.gear = Math.min(4, spec.gears); p.we = Math.min((p.ratio() * V) / p.R, engine.redline * RPM);
  const inp = { throttle: 0.2, brake: 0, steer: 0, analog: true }; let ay = 0, best = 0, bal = 0, n = 0;
  for (let t = 0; t < 7; t += 1 / 60) {
    inp.steer = Math.min(1, t / 6.5); inp.throttle = clamp((V - p.speed) * 0.35 + 0.18, 0, 0.8); p.temp = 90; p.step(1 / 60, inp, env); ay += (Math.abs(p.ay) - ay) * 0.12;
    const [a, b, c, d] = p.wheels, f = (Math.abs(a.a) * a.load + Math.abs(b.a) * b.load) / (a.load + b.load + 1), r = (Math.abs(c.a) * c.load + Math.abs(d.a) * d.load) / (c.load + d.load + 1);
    if (ay > best * 1.003) best = ay; if (ay > best * 0.97 && t > 0.8) { bal += ((f - r) * 180 / Math.PI - bal) * 0.15; n++; } else if (n > 40 && ay < best * 0.85) break;
  }
  return { g: best / G, bal };
}

/** Mede o carro na própria simulação: 0–100, 0–200, 400 m, máxima, frenagem 100–0 e aderência lateral. */
export function measure(spec, engine, setup, mode = 'racing') {
  if (mode === 'racing') mode = 'ficha';
  const env = { ground: () => 0, surface: () => 'asfalto', wet: 0, rain: 0 };
  const box = spec.gearbox; const p = new CarPhysics({ ...spec, gearbox: 'auto' }, engine, setup, mode); void box;
  p.place(0, 0, 0); const inp = { throttle: 1, brake: 0, steer: 0, handbrake: false, launch: true };
  for (let i = 0; i < 60; i++) p.step(1 / 60, inp, env);
  inp.launch = false; p.x = p.z = 0; let t = 0, t100 = null, t200 = null, q = null, last = 0, top = 0; const dt = 1 / 60;
  while (t < 70) {
    p.step(dt, inp, env); p.temp = 90; t += dt; const k = p.speed * 3.6; top = Math.max(top, k);
    if (t100 === null && k >= 100) t100 = t; if (t200 === null && k >= 200) t200 = t; if (q === null && p.z >= 402) q = { t, v: k };
    if (Math.floor(t) % 4 === 0 && Math.abs(t % 4) < dt) { if (t > 16 && k - last < 0.35) break; last = k; }
  }
  const B = new CarPhysics({ ...spec, gearbox: 'auto' }, engine, setup, mode); B.place(0, 0, 0); B.vz = 27.78; for (const w of B.wheels) w.w = 27.78 / B.R; B.gear = Math.min(3, spec.gears); B.we = Math.min(B.ratio() * 27.78 / B.R, engine.redline * RPM);
  const bi = { throttle: 0, brake: 1, steer: 0 }; let bt = 0; while (B.speed > 0.4 && bt < 12) { B.step(dt, bi, env); bt += dt; }
  const C = cornering(spec, engine, setup);
  return { t100, t200, q, top: Math.round(top), stop: Math.round(B.z * 10) / 10, lat: Math.round(C.g * 100) / 100, bal: Math.round(C.bal * 10) / 10, cv: engine.cv, nm: engine.nm };
}
