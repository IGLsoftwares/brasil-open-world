/**
 * RaceManager — corridas, contra o relógio, arrancada, endurance e desafio de drift.
 * Regras próprias do dragódromo e do endurance ficam em DragRace e Endurance (this.rules).
 * Adversários usam carros e física do mundo, seguem o traçado com velocidade ideal por curva,
 * desviam uns dos outros (escolhem um lado e seguram), demoram para reagir ao verde e às vezes freiam tarde,
 * conforme a dificuldade. O vácuo vale para todos (sim/Slipstream). Prêmios vão para a carteira.
 */
import { locale, dec } from '../core/I18n.js';
import * as THREE from 'three';
import { VEHICLE_SPECS } from '../vehicles/VehicleSpecs.js';
import { clamp, damp, mulberry32 } from '../core/MathUtils.js';
import { groundHeight } from '../world/CityLayout.js';
import { buildEvents } from './events.js';
import { DragRace } from './DragRace.js';
import { DragTree } from './DragTree.js';
import { Endurance } from './Endurance.js';

const SKILL = { facil: 0.74, medio: 0.86, dificil: 0.95, lendario: 1.03 }, NAMES = ['Bia', 'Tião', 'Nando', 'Luana', 'Caju', 'Rafa', 'Duda', 'Zeca'];
export const fmtTime = (t) => (t == null || !isFinite(t) ? '--:--' : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`);

export class RaceManager {
  constructor(game) { this.g = game; this.events = buildEvents(); this.records = {}; this.state = 'off'; this.rivals = []; this._markers(); this.tree = new DragTree(game.scene); }
  get active() { return this.state !== 'off'; }
  serialize() { return this.records; }
  restore(r) {
    this.records = r || {}; const G = this.records.gp; if (G && G.len !== Math.round(this.events.find((e) => e.id === 'gp').track().length)) { this.records.gpAntigo = G; delete this.records.gp; } // o traçado do autódromo mudou: o tempo da pista antiga não vale para a nova
  }
  fmtRecord(e, r) { return e.kind === 'drift' ? `${Math.round(r.score).toLocaleString(locale())} pontos` : e.kind === 'endurance' ? `${dec(r.dist / 1000, 1)} km` : e.tree ? `${dec(r.time, 3)} s` : fmtTime(r.time); }

  _markers() { // portal luminoso no próximo ponto de passagem
    const m = new THREE.MeshBasicMaterial({ color: 0xffc51f, transparent: true, opacity: 0.45, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); this.gate = new THREE.Group();
    for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 7, 12), m); p.position.set(s, 3.5, 0); this.gate.add(p); } const t = new THREE.Mesh(new THREE.BoxGeometry(2, 0.5, 0.1), m); t.position.y = 7; this.gate.add(t); this.gate.visible = false; this.g.scene.add(this.gate);
  }
  _placeGate(q, last) { const g = this.gate, h = Math.atan2(q.dx, q.dz); g.visible = true; g.position.set(q.x, groundHeight(q.x, q.z), q.z); g.rotation.y = h; const w = q.w / 2; g.children[0].position.x = w; g.children[1].position.x = -w; g.children[2].scale.x = w; g.children[0].material.color.setHex(last ? 0xffffff : 0xffc51f); }

  /** Prepara o grid. O jogador já deve estar no carro. */
  start(id, vehicle) {
    this.cleanup(); const e = this.events.find((x) => x.id === id), g = this.g, T = e.track(); this.ev = e; this.T = T; this.v = vehicle; this.rng = mulberry32((Date.now() & 0xffff) + 7); this.laps = e.laps || 1;
    const N = e.kind === 'drift' || e.kind === 'tempo' ? 0 : e.rivals ?? 5, start = e.startS || 0; this.noTraffic = e.kind !== 'tempo'; if (this.noTraffic) g.traffic.clear();
    const wide = e.kind === 'arrancada' && N > 1 ? [1.8, 5.4, -5.4, -1.8] : null; // arrancada de rua: todos lado a lado
    const slot = (k) => { if (wide) { const q = T.at(start), o = wide[k]; return { x: q.x - q.dz * o, z: q.z + q.dx * o, h: Math.atan2(q.dx, q.dz) }; } const row = Math.floor(k / 2), side = k % 2 ? -1 : 1, q = T.closed ? T.at(start - 9 - row * 9) : e.tree ? T.at(start) : T.at(start + 4 + (Math.ceil(N / 2) - row) * 9), off = e.lane ?? (e.kind === 'arrancada' ? 3.2 : Math.min(3.1, q.w * 0.22)); return { x: q.x - q.dz * -off * side * -1, z: q.z + q.dx * -off * side * -1, h: Math.atan2(q.dx, q.dz) }; };
    const mine = slot(N); this._put(vehicle, mine); vehicle.fuel = Math.max(vehicle.fuel, vehicle.spec.fuelCap * 0.5);
    const mine_kw = vehicle.spec.kw / vehicle.spec.mass, pool = this._pool(vehicle, e); for (let i = 0; i < N; i++) {
      const p = slot(i), type = pool[i % pool.length], col = [0xc3161c, 0x1b6fd1, 0xffc51f, 0x0f6b3a, 0xf5f5f5, 0x5b2a91, 0xf26a1b, 0x111214][i % 8]; const r = g.vehicles.spawn(type, { x: p.x, z: p.z, heading: p.h, color: col, mods: { pattern: [1, 8, 3, 4, 9, 2, 14, 13][i % 8], patC: [0xf5f5f5, 0x111214, 0x111214, 0xf5f5f5, 0xc3161c, 0xf5f5f5, 0x111214, 0xf5f5f5][i % 8], patL: [0xf5f5f5, 0xf5f5f5, 0xc3161c, 0xffc51f, 0x111214, 0x9aa0a6, 0x111214, 0xffc51f][i % 8] }, fuel: 60, dirt: 0 });
      const S = { ...r.spec }; const need = mine_kw * S.mass * (0.92 + this.rng() * 0.2); S.kw = need; S.maxSpeed = Math.max(S.maxSpeed, Math.min(vehicle.spec.maxSpeed * 1.02, 95)); S.mu = Math.max(S.mu, vehicle.spec.mu); S.grip = Math.max(S.grip, 9); r.spec = S; r._cda = undefined;
      r.racer = { name: NAMES[i], lane: wide ? wide[i] : e.kind === 'arrancada' ? 3.2 : (this.rng() - 0.5) * 1.6, skill: (SKILL[g.settings.data.difficulty] || 0.86) * (0.97 + this.rng() * 0.06), hint: -1, prog: 0, done: false, err: 0, errT: 6 + this.rng() * 20, react: 0, side: 0, sideT: 0, off: 0, V: null }; r.racer.react = clamp(0.62 - r.racer.skill * 0.42 + this.rng() * 0.16, 0.15, 0.5); r.racer.V = T.speeds(Math.min(1.25, r.spec.mu) * (e.offroad ? 0.62 : 0.92) * r.racer.skill ** 1.2, r.spec.maxSpeed); r.driver = r.racer; r.sleeping = false; this.rivals.push(r);
    }
    this.state = 'grid'; this.t = 0; this.count = 4.2; this.time = 0; this.lap = 1; this.lapStart = 0; this.bestLap = null; this.lastLap = null; this.hint = -1; this.prog = null; this.score = 0; this.combo = 0; this.comboT = 0; this.mult = 1; this.wrong = 0; this.gapT = 0; this.near = null; this.shifts = { ok: 0, n: 0 }; this.shiftMsg = null; this.pos = N + 1; this.lastCount = 99; this.offT = 0;
    this.finishS = T.closed ? T.length * this.laps : (e.finishS ?? T.length - 12) - start; this.startS = start; g.cam.snap(true); g.map.setRoute(T.pts, T.closed); this.rules = e.tree ? new DragRace(this) : e.dur ? new Endurance(this) : null; if (e.dur) this.finishS = Infinity; this._nextGate(0); return e;
  }
  _pool(v, e) { const c = Object.values(VEHICLE_SPECS).filter((s) => !['truck', 'bus'].includes(s.style) && (s.style === 'moto') === (v.baseSpec.style === 'moto') && (!e.offroad || ['suv', 'jeep', 'pickup', 'ram', 'raptor', 'hatch', 'golg4', 'uno', 'fusca', 'kombi', 'celta'].includes(s.style))), r = v.spec.kw / v.spec.mass; c.sort((a, b) => Math.abs(Math.log(a.kw / a.mass / r)) - Math.abs(Math.log(b.kw / b.mass / r))); return c.slice(0, Math.min(6, c.length)).map((s) => s.id); }
  _put(v, p) { v.pos.set(p.x, 0, p.z); v.heading = p.h; v.vel.set(0, 0); v.groundY = groundHeight(p.x, p.z); if (v.phys) { v.phys.place(p.x, p.z, p.h, v.groundY); } v.sleeping = false; v._sync(); }
  _nextGate(prog) { const T = this.T, gap = this.ev.tree ? 1e6 : 110, n = Math.min(this.finishS, (Math.floor(prog / gap) + 1) * gap); this.gateS = n; this._placeGate(T.at(this.startS + n), n >= this.finishS - 0.1); }

  /** Avança a corrida. Devolve um evento para a interface: { type, … } ou null. */
  update(dt) {
    if (!this.active) return null; const g = this.g, v = this.v, T = this.T, N = T.nearest(v.pos.x, v.pos.z, this.hint); this.hint = N.i; let ev = null;
    if (this.state === 'grid' && this.rules?.grid) { // dragódromo: alinhamento e árvore de Natal no lugar da contagem
      this._drive(dt); if (this.rules.grid(dt) !== 'go') return null; this.state = 'run'; this.prog = null; ev = { type: 'go' };
    } else if (this.state === 'grid') {
      this.count -= dt; const n = Math.ceil(this.count); if (n !== this.lastCount && n <= 3 && n >= 0) { this.lastCount = n; g.audio.beep(n === 0); } for (const r of this.rivals) { r.controls.throttle = 0; r.controls.handbrake = true; }
      this.hold = true; if (this.count <= 0) { this.state = 'run'; this.hold = false; ev = { type: 'go' }; this.prog = null; } else return null;
    }
    if (this.state === 'done') { this._drive(dt); return null; }
    // progresso do jogador, com voltas
    let s = N.s - this.startS; if (T.closed) { const L = T.length; if (this.prog === null) { this.prog = s > L / 2 ? s - L : s; this._ls = s; } else { let d = s - this._ls; if (d > L / 2) d -= L; if (d < -L / 2) d += L; if (Math.abs(d) < 60) this.prog += d; this._ls = s; } } else this.prog = s;
    this.time += dt; const fwd = v.vel.x * T.p(N.i).dx + v.vel.y * T.p(N.i).dz; this.wrong = fwd < -4 ? this.wrong + dt : 0; this.off = N.dist > T.p(N.i).w * 0.5 + (this.ev.margin ?? 9); this.offT = this.off ? this.offT + dt : 0;
    if (this.prog > this.gateS) this._nextGate(this.prog);
    if (T.closed && this.prog >= this.lap * T.length) { this.lastLap = this.time - this.lapStart; this.bestLap = Math.min(this.bestLap ?? 1e9, this.lastLap); this.lapStart = this.time; this.lap++; if (this.lap <= this.laps) ev = { type: 'lap', time: this.lastLap, lap: this.lap }; }
    if (this.rules) ev = this.rules.update(dt) || ev;
    this._drive(dt); if (this.ev.kind === 'drift') this._drift(dt);
    this.pos = 1 + this.rivals.filter((r) => (r.racer.done ? r.racer.time < this.time : r.racer.prog > this.prog)).length;
    if ((this.gapT -= dt) <= 0) { this.gapT = 0.25; this.near = this._near(); } if (this.shiftMsg && (this.shiftMsg.t -= dt) <= 0) this.shiftMsg = null;
    if (this.prog >= this.finishS || (this.ev.limit && this.time >= this.ev.limit)) return this._finish(); return ev;
  }
  /** Quem está logo à frente e logo atrás, em segundos. */
  _near() {
    if (!this.rivals.length || this.rules || this.ev.kind === 'arrancada') return null; let a = null, b = null; for (const r of this.rivals) { const q = r.racer, d = q.prog - this.prog; if (q.done) continue; if (d >= 0) { if (!a || d < a.d) a = { n: q.name, d, v: this.v.speed }; } else if (!b || d > b.d) b = { n: q.name, d, v: r.speed }; }
    const f = (x) => x && { name: x.n, t: Math.abs(x.d) / Math.max(8, x.v) }; return { ahead: f(a), behind: f(b) };
  }
  /** Troca de marcha feita pelo jogador: perto do giro ideal é perfeita. */
  shifted(s) {
    if (this.state !== 'run' || !s) return; const ok = !s.cut && s.x > 0.955 && s.x < 1.045; this.shifts.n++; if (ok) this.shifts.ok++; if (this.ev.kind === 'arrancada' || ok) this.shiftMsg = { t: 0.8, k: ok ? 'Troca perfeita' : s.x <= 0.955 ? 'Trocou cedo' : 'Trocou tarde', ok }; return ok;
  }
  _drive(dt) {
    const T = this.T, me = this.v;
    if (this.state === 'grid' && this.rules?.rival) { for (const r of this.rivals) this.rules.rival(r, dt); return; }
    for (const r of this.rivals) {
      const a = r.racer, N = T.nearest(r.pos.x, r.pos.z, a.hint); a.hint = N.i; const L = T.length; let s = N.s - this.startS; if (T.closed) { if (a.ls === undefined) { a.prog = s > L / 2 ? s - L : s; } else { let d = s - a.ls; if (d > L / 2) d -= L; if (d < -L / 2) d += L; if (Math.abs(d) < 60) a.prog += d; } a.ls = s; } else a.prog = s;
      if (a.prog >= this.finishS && !a.done) { a.done = true; a.time = this.time; }
      const vF = r.forwardSpeed, look = Math.round(clamp(5 + Math.abs(vF) * 0.42, 6, 30) / 4), pit = this.rules?.route?.(r, a, N, vF, dt), q = pit ? pit.q : T.p(N.i + look), h = r.heading, c = r.controls;
      // faixa preferida: fecha para dentro na curva e desvia de quem está à frente
      const turn = clamp(T.p(N.i + look + 2).k * 90, -1, 1); let lane = a.lane + turn * Math.max(0, q.w * 0.5 - 2.2) * 0.7, slow = 1, hit = 0, near = 99; for (let j = 0; j <= this.rivals.length; j++) { const o = this.rivals[j] || me; if (o === r) continue; const dx = o.pos.x - r.pos.x, dz = o.pos.z - r.pos.z, al = dx * Math.sin(h) + dz * Math.cos(h), la = -dx * Math.cos(h) + dz * Math.sin(h); if (al > 0 && al < 7 + vF * 0.6 && Math.abs(la) < 2.3) { if (al < near && o.forwardSpeed < vF + 2.5) { near = al; hit = la >= 0 ? -1 : 1; } if (al < 6 && o.forwardSpeed < vF) slow = 0.6; } }
      if (hit) { if (a.sideT <= 0) { a.side = Math.abs(lane + hit * 2.6) > q.w / 2 - 1.2 ? -hit : hit; } a.sideT = 0.9; } else if ((a.sideT -= dt) <= 0) a.side = 0; // escolheu um lado, segura: não fica ziguezagueando
      a.off = damp(a.off, a.side * 2.6, hit ? 5 : 2, dt); lane += a.off;
      // erro humano: de vez em quando freia tarde e abre a curva
      if (this.state === 'run' && !pit && (a.errT -= dt) <= 0) { a.err = 0.7 + this.rng() * 0.6; a.errT = (9 + this.rng() * 22) * a.skill ** 3 * 1.6; } if (a.err > 0) { a.err -= dt; lane -= turn * 1.5; }
      if (pit) lane = pit.lane;
      lane = clamp(lane, -(q.w / 2 - 1.5), q.w / 2 - 1.5); const tx = q.x - q.dz * lane - r.pos.x, tz = q.z + q.dx * lane - r.pos.z, fx = Math.sin(h), fz = Math.cos(h), ld = Math.hypot(tx, tz) || 1, al = Math.atan2(tx * Math.cos(h) - tz * Math.sin(h), tx * fx + tz * fz), st = Math.atan((2 * r.spec.wheelBase * Math.sin(al)) / ld);
      c.steer = clamp((st * (1 + Math.abs(vF) * 0.035)) / r.spec.steerMax, -1, 1); c.handbrake = false;
      // elástico leve: quem dispara na frente alivia um pouco; quem ficou para trás aperta
      const gap = a.prog - (this.prog || 0), rub = this.state === 'done' ? 0.6 : 1 - clamp(gap / 900, -0.06, 0.09); const out = N.dist - q.w / 2; if (out > 0.8) a.err = 0; let want = a.V[(N.i + Math.round(Math.abs(vF) * 0.12)) % T.n] * (a.err > 0 ? Math.max(rub, 1.05) : rub) * slow; if (out > 0.8 && !pit) want *= 0.75; // saiu da pista: alivia até voltar
      if (this.rules?.pace) want *= this.rules.pace(a); if (pit) want = pit.want * (slow < 1 ? 0.6 : 1); if (a.done) want *= 0.5; if (!T.closed && N.i >= T.n - 6) want = 0;
      const e = want - vF; c.throttle = e > 0.3 ? clamp(e * 0.5, 0.2, 1) : 0; c.brake = e < -0.8 && vF > 1 ? clamp(-e * 0.35, 0.15, 1) : 0; if (this.state === 'run' && this.time < a.react) { c.throttle = 0; c.handbrake = true; } // ninguém reage no mesmo instante
      if (this.rules?.rival) this.rules.rival(r, dt);
      // preso: parado, raspando devagar na mureta ou perdido atrás de um muro. Volta ao traçado, no primeiro ponto sem outro carro em cima
      a.stuck = this.state === 'run' && want > 3 && (Math.abs(vF) < Math.min(2.5, want * 0.4) || (out > 7 && !pit)) ? (a.stuck || 0) + dt : 0; if (a.stuck > 2.5) { let k = 1, p = T.p(N.i + 1); while (k < 8 && this.g.vehicles.vehicles.some((o) => o !== r && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < 5)) p = T.p(N.i + ++k); this._put(r, { x: p.x, z: p.z, h: Math.atan2(p.dx, p.dz) }); a.stuck = 0; }
    }
  }
  /** Pontuação de drift: ângulo × velocidade, com multiplicador por tempo de sequência. */
  _drift(dt) { this.driftStep(dt, this.v, this); }
  driftStep(dt, v, S) {
    const sp = v.speed, vx = v.vel.x / (sp || 1), vz = v.vel.y / (sp || 1), ang = Math.abs(Math.atan2(vx * Math.cos(v.heading) - vz * Math.sin(v.heading), vx * Math.sin(v.heading) + vz * Math.cos(v.heading))), lat = vx * Math.cos(v.heading) - vz * Math.sin(v.heading), tight = v.phys && ang < 0.45 && lat * v.phys.r > 0, ok = sp > 7 && ang > 0.2 && ang < 1.75 && !tight && !v.phys?.airborne; // curva fechada e lenta também põe o carro de lado, mas sem escorregar: não vale ponto
    if (ok) { S.comboT = 1.6; S.hold = (S.holdT = (S.holdT || 0) + dt); S.mult = 1 + Math.min(4, Math.floor(S.holdT / 2.5)); S.combo += dt * ang * sp * 9 * S.mult; S.angle = ang; } else if (S.comboT > 0) { S.comboT -= dt; if (v.lastImpact > 4) { S.combo = 0; S.comboT = 0; S.lost = true; } if (S.comboT <= 0) { S.banked = Math.round(S.combo); S.score = (S.score || 0) + S.combo; S.combo = 0; S.holdT = 0; S.mult = 1; return S.banked; } } if (S !== this) S.hold = undefined; else S.hold = false; return 0;
  }
  _finish() {
    const e = this.ev, g = this.g; this.state = 'done'; this.gate.visible = false; if (this.combo) { this.score += this.combo; this.combo = 0; } let prize = 0, record = false, text = ''; const old = this.records[e.id];
    if (e.kind === 'drift') { const med = e.goals.findIndex((x) => this.score >= x); prize = med < 0 ? 0 : Math.round(e.prize * [1, 0.6, 0.3][med]); text = med < 0 ? 'Faltaram pontos para o pódio' : ['Ouro', 'Prata', 'Bronze'][med]; record = this.score > 0 && (!old || this.score > old.score); if (record) this.records[e.id] = { score: this.score }; }
    else if (e.kind === 'endurance') { this._place(); prize = this._prize(e); text = `${this.pos}º lugar`; record = !old || this.prog > old.dist; if (record) this.records[e.id] = { dist: this.prog }; }
    else if (e.kind === 'tempo') { const med = e.goals.findIndex((x) => this.time <= x); prize = med < 0 ? 0 : Math.round(e.prize * [1, 0.6, 0.3][med]); text = med < 0 ? 'Acima do tempo do bronze' : ['Ouro', 'Prata', 'Bronze'][med]; record = !old || this.time < old.time; if (record) this.records[e.id] = { time: this.time }; }
    else { const X = this.rules?.finish ? this.rules.finish({ table: [] }) : null, t = X ? X.time : this.time; if (X?.foul) this.pos = this.rivals.length + 1; prize = X?.foul ? 0 : this._prize(e); text = X?.foul ? 'Queimou a largada' : `${this.pos}º lugar`; record = !X?.foul && (!old || t < old.time); if (record) this.records[e.id] = e.id === 'gp' ? { time: t, len: Math.round(this.T.length) } : { time: t }; }
    if (prize) g.wallet.receive(prize, `Prêmio: ${e.name}`); const table = [{ name: 'Você', time: this.time, me: true, car: this.v.spec.name }, ...this.rivals.map((r) => ({ name: r.racer.name, car: r.spec.name, time: r.racer.done ? r.racer.time : null, prog: r.racer.prog }))].sort((a, b) => (a.time ?? 1e9) - (b.time ?? 1e9) || (b.prog || 0) - (a.prog || 0));
    const out = { type: 'finish', event: e, prize, record, text, time: this.time, best: this.bestLap, score: this.score, table }; if (this.rules) this.rules.finish(out); if (this.shifts.n) (out.rows ||= []).push(['Trocas perfeitas', `${this.shifts.ok}/${this.shifts.n}`]); if (out.foul) table.sort((a, b) => (a.me ? 1 : 0) - (b.me ? 1 : 0)); return out;
  }
  _prize(e) { const k = { facil: 0.7, medio: 1, dificil: 1.4, lendario: 2 }[this.g.settings.data.difficulty] || 1; return Math.round((e.prize * k * ([1, 0.6, 0.35][this.pos - 1] ?? 0.08)) / 10) * 10; }
  _place() { this.pos = 1 + this.rivals.filter((r) => r.racer.prog > this.prog).length; }
  /** Recoloca o jogador na pista (tecla de reposicionar). */
  resetPlayer() { const q = this.T.p(this.hint); this._put(this.v, { x: q.x, z: q.z, h: Math.atan2(q.dx, q.dz) }); }
  abandon() { this.cleanup(); this.g.hud.toast('Corrida abandonada'); }
  cleanup() { this.rules?.cleanup(); this.rules = null; for (const r of this.rivals) if (this.g.vehicles.vehicles.includes(r)) this.g.vehicles.remove(r); this.rivals = []; this.state = 'off'; this.hold = false; this.gate.visible = false; this.noTraffic = false; this.g.map?.setRoute(null); }
  info() { return { ev: this.ev, state: this.state, count: this.count, pos: this.pos, total: this.rivals.length + 1, lap: Math.min(this.lap, this.laps), laps: this.laps, time: this.time, lapTime: this.time - this.lapStart, best: this.bestLap, last: this.lastLap, wrong: this.wrong > 1.2, offT: this.offT, score: this.score, combo: this.combo, mult: this.mult, limit: this.ev.limit, near: this.near, draft: this.v.draft || 0, shift: this.shiftMsg, pct: clamp((this.prog || 0) / this.finishS, 0, 1), ...(this.rules?.info() || {}) }; }
}
