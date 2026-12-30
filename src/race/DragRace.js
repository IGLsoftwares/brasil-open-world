/**
 * DragRace — regras da arrancada no dragódromo: alinhamento, aquecimento de pneus, árvore de Natal,
 * tempo de reação, queima de largada e parciais de 18, 201, 402 e 804 metros.
 *
 * O adversário anda sobre uma passada ideal calculada com a física do próprio carro do jogador,
 * esticada conforme a dificuldade: a disputa é sempre justa, com carro 1.0 ou com carro de 1.400 cv.
 */
import { CarPhysics } from '../sim/CarPhysics.js';
import { clamp } from '../core/MathUtils.js';
import { Settings } from '../core/Settings.js';
import { DragTree } from './DragTree.js';
import { dec } from '../core/I18n.js';

const PACE = { facil: 1.1, medio: 1.055, dificil: 1.022, lendario: 0.998 }, REACT = { facil: 0.34, medio: 0.23, dificil: 0.14, lendario: 0.06 };
const AMBER = 0.5, AUTO = 0.22; // intervalo entre as amarelas; atraso de quem deixa o acelerador no fundo desde antes

/** Passada perfeita (já armada) do carro na reta preparada: lista de [tempo, distância, velocidade]. */
export function idealRun(phys, mode, dist) {
  const p = new CarPhysics(phys.s, phys.e, phys.set, mode), inp = { throttle: 1, brake: phys.e.electric ? 1 : 0, steer: 0, handbrake: false, launch: !phys.e.electric, hold: true }, env = { ground: () => 0, surface: () => 'arrancada', wet: 0, rain: 0 }, dt = 1 / 60, out = [];
  Object.assign(p.assists, phys.assists); p.forceAuto = true; p.hot = 0.5; p.place(0, 0, 0); for (let i = 0; i < 100; i++) p.step(dt, inp, env); inp.launch = inp.hold = false; inp.brake = 0; const z0 = p.z; for (let t = 0; t < 40; t += dt) { const s = p.z - z0; if (s >= dist) { out.push([t - (s - dist) / Math.max(1, p.speed), dist, p.speed]); break; } out.push([t, s, p.speed]); p.step(dt, inp, env); } return out;
}

export class DragRace {
  constructor(R) {
    this.R = R; const g = R.g, e = R.ev; this.tree = R.tree || (R.tree = new DragTree(g.scene)); this.tree.idle(); this.dist = e.dist; this.phase = 'alinhar'; this.t = 0; this.ready = 0; this.lit = 0; this.pg = false; this.pb = false; this.moved = null; this.foul = false; this.marks = {}; this.delay = 0.7 + R.rng() * 0.9; this.et = null; this.s0 = { x: R.v.pos.x, z: R.v.pos.z };
    const d = Settings.data.difficulty, r = R.rivals[0]; if (r) { const f = (PACE[d] || 1.055) * (0.99 + R.rng() * 0.025); this.f = f; this._plan(); this.rrt = (REACT[d] ?? 0.23) + R.rng() * 0.12; r.spec.mu = 4; r.spec.kw *= 3; r.spec.maxSpeed = Math.max(r.spec.maxSpeed, this.run[this.run.length - 1][2] * 1.06); r.racer.lane = e.lane; r.racer.marks = {}; }
    R.v.phys.hot = 0;
  }
  _plan() { this.mode = Settings.data.driveMode; this.run = idealRun(this.R.v.phys, this.mode, this.dist).map(([t, s, v]) => [t * this.f, s, v / this.f]); this.roll = this.run.find((q) => q[1] >= 0.25)?.[0] || 0; this.end = this.run[this.run.length - 1][0]; } // roll: tempo até o carro sair do feixe; conta como reação, igual ao do jogador
  /** Antes do verde. Devolve 'go' quando a corrida começa a contar. */
  grid(dt) {
    const R = this.R, g = R.g, P = R.v.phys, gas = g.gas > 0.4, btn = g.input.isDown('launch'); this.t += dt; const moved = Math.hypot(R.v.pos.x - this.s0.x, R.v.pos.z - this.s0.z) > 0.25;
    if (this.phase === 'alinhar') {
      R.hold = true; R.v.pos.x = this.s0.x; R.v.pos.z = this.s0.z; // aquecer os pneus não tira o carro do alinhamento
      if (this.run && this.mode !== Settings.data.driveMode) this._plan(); // trocou de modo no alinhamento
      this.ready = !P.burn && (g.lcOn || (gas && !g.lineLock)) ? this.ready + dt : 0; this.lamps(0, 2);
      if (this.ready > 0.7 || this.t > 16) { this.phase = 'arvore'; this.t = 0; R.hold = true; }
    } else {
      // soltar o Launch com o pé embaixo, ou pisar agora, é a largada; quem já estava com o pé no fundo sai sozinho logo depois do verde
      if (R.hold && ((gas && !this.pg) || (!btn && this.pb && gas))) R.hold = false;
      if (moved && !this.foul) { this.foul = true; this.moved = this.t; g.audio.ui('error'); g.hud.toast('Queimou a largada', 'err', 2600); }
      const n = clamp(Math.floor((this.t - this.delay) / AMBER) + 1, 0, 4); if (n > this.lit) { this.lit = n; g.audio.beep(n === 4); } this.lamps(n, 2);
      if (n >= 4) { this.phase = 'verde'; this.green = this.t; this.t = 0; this.pg = gas; this.pb = btn; if (this.foul) this.moved -= this.green; return 'go'; }
    }
    this.pg = gas; this.pb = btn; return null;
  }
  lamps(n, stage) { const L = (foul) => [stage > 0, stage > 1, n === 1, n === 2, n === 3, n >= 4 && !foul, foul]; this.on = L(this.foul); this.tree.set(0, this.on); this.tree.set(1, L(false)); }
  /** Depois do verde: solta quem estava com o pé no fundo e marca as parciais. */
  update(dt) {
    const R = this.R, g = R.g, gas = g.gas > 0.4, btn = g.input.isDown('launch'); if (R.hold && ((gas && !this.pg) || (!btn && this.pb && gas) || R.time > AUTO)) R.hold = false; this.pg = gas; this.pb = btn; this.lamps(R.time < 3 ? 4 : 0, R.prog < 1 ? 2 : 0); if (this.foul) this.tree.set(0, [0, 0, 0, 0, 0, 0, 1]);
    const s = R.prog; if (this.moved === null && s > 0.25) { this.moved = Math.max(0, R.time - Math.max(0, (s - 0.25) / Math.max(1, R.v.speed))); this.tree.board(0, 'REAÇÃO', this.moved.toFixed(3)); }
    for (const m of [18.3, 201.2, 402.3, 804.7]) if (!this.marks[m] && s >= m && m <= this.dist + 0.1) { const t = R.time - (s - m) / Math.max(1, R.v.speed) - (this.moved || 0); this.marks[m] = { t, v: R.v.speed }; if (m > 18.4) this.tree.board(0, `${Math.round(m)} m`, t.toFixed(3), `${Math.round(R.v.kmh)} km/h`, m === this.dist); }
    return null;
  }
  /** Comando do adversário: persegue a passada calculada. */
  rival(r, dt) {
    const c = r.controls, a = r.racer, R = this.R; c.handbrake = false; if (R.state !== 'grid') this.clock = (this.clock || 0) + dt; if (R.state === 'grid' || this.clock < this.rrt) { c.throttle = 0; c.brake = 0; c.handbrake = true; return; } if (a.prog >= this.dist || a.over) { if (!a.over) this.tree.board(1, `${Math.round(this.dist)} m`, (this.end - this.roll).toFixed(3), `${Math.round(r.kmh)} km/h`, !this.finished || this.foul); a.over = true; r.spec.mu = 1.1; c.throttle = 0; c.brake = r.forwardSpeed > 14 ? (this.dist > 500 ? 0.8 : 0.55) : r.forwardSpeed > 1 ? 0.3 : 0; return; }
    const t = this.clock - this.rrt, L = this.run; let i = this.ri || 0; while (i < L.length - 2 && L[i + 1][0] < t) i++; this.ri = i; const [t0, s0, v0] = L[i], [t1, s1, v1] = L[i + 1], k = clamp((t - t0) / (t1 - t0 || 1), 0, 1), s = s0 + (s1 - s0) * k, v = v0 + (v1 - v0) * k, e = v + (s - a.prog) * 2.2 - r.forwardSpeed; c.throttle = clamp(0.25 + e * 0.9, 0, 1); c.brake = e < -2 ? 0.2 : 0;
  }
  /** Acrescenta reação, parciais e queima ao resultado. */
  finish(o) {
    this.finished = true; const M = this.marks, last = M[this.dist] || { t: this.R.time - (this.moved || 0), v: this.R.v.speed }, sec = (x) => `${dec(x, 3)} s`, km = (m) => `${sec(m.t)}, ${Math.round(m.v * 3.6)} km/h`; o.time = last.t; o.foul = this.foul; o.rows = [['Reação', this.foul ? `${sec(this.moved)}` : sec(this.moved || 0)], ...(M[18.3] ? [['18 m', km(M[18.3])]] : []), ...(M[201.2] ? [['201 m', km(M[201.2])]] : []), ...(this.dist > 300 && M[402.3] ? [['402 m', km(M[402.3])]] : []), ...(this.dist > 500 || (this.dist > 300 && !M[402.3]) ? [[`${Math.floor(this.dist)} m`, km(last)]] : [])];
    for (const q of o.table) { const rt = q.me ? this.moved || 0 : this.rrt + this.roll, et = q.me ? last.t : this.end - this.roll; q.time = rt + et; q.txt = q.me && this.foul ? '—' : `${dec(rt, 3)} + ${dec(et, 3)} s`; } return o;
  }
  info() { return { tree: this.R.state === 'done' ? null : this.on, phase: this.phase, foul: this.foul, rt: this.moved, marks: this.marks, hot: this.R.v.phys?.hot || 0, dist: this.dist }; }
  cleanup() { this.tree.idle(); }
}
