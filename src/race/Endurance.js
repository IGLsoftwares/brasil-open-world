/**
 * Endurance — prova de resistência no autódromo: vence quem andar mais até o tempo acabar.
 * Combustível e pneus acabam no ritmo da prova (não no do jogo livre), o relógio corre 1 hora por minuto
 * e todo mundo, inclusive os adversários, precisa entrar nos boxes.
 */
import * as THREE from 'three';
import { Track } from './Track.js';
import { PIT, roadById } from '../world/Regions.js';
import { clamp } from '../core/MathUtils.js';
import { dec } from '../core/I18n.js';

const STINT = 270, MINE = 3, LIMIT = 80 / 3.6, inPit = (p) => p.x > PIT.x0 && p.x < PIT.x1 && p.z > PIT.z0 && p.z < PIT.z1;

export class Endurance {
  constructor(R) {
    this.R = R; const g = R.g, P = R.v.phys; this.tank = 1; this.fuel0 = R.v.fuel; P.wear = 0; this.serv = 0; this.stops = 0; this.dry = 0; this.last = false; g.env.rate = 1; this.path = R.pitPath || (R.pitPath = new Track(PIT.path, { width: 28 })); this.entry = roadById('circuito').length - 46; this.need = clamp(this.entry / 30 / STINT, 0.2, 0.46); // parte do tanque gasta em uma volta: quem passar da entrada dos boxes com menos que isso não chega à próxima
    R.rivals.forEach((r, i) => Object.assign(r.racer, { tank: 0.93 + R.rng() * 0.07, use: 0.94 + R.rng() * 0.14, wear: 0, box: PIT.box(i < MINE ? i : i + 1), pit: null, stops: 0 }));
    if (!R.pitBox) { const m = new THREE.MeshBasicMaterial({ color: 0xffc51f, transparent: true, opacity: 0.5, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), G = (R.pitBox = new THREE.Group()); for (const [w, d, x, z] of [[6, 0.25, 0, 6], [6, 0.25, 0, -6], [0.25, 12, 3, 0], [0.25, 12, -3, 0]]) { const q = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), m); q.position.set(x, 0.17, z); G.add(q); } const a = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 4), m); a.rotation.x = Math.PI; a.position.y = 4.4; G.add(a); g.scene.add(G); const b = PIT.box(MINE); G.position.set(b.x, 0.02, b.z); }
    this.box = PIT.box(MINE); R.pitBox.visible = false;
  }
  /** Limitador de 80 km/h na pista de serviço. */
  control(v, c) { if (this.R.state !== 'run') return; this.lane = inPit(v.pos); if (this.lane && !this.R.hold) { if (v.speed > LIMIT) { c.throttle = 0; c.nitro = false; c.brake = Math.max(c.brake, clamp((v.speed - LIMIT) * 0.12, 0, 0.9)); } } }
  update(dt) {
    const R = this.R, v = R.v, P = v.phys, g = R.g; let ev = null; const thr = v.controls.throttle, sat = Math.min(1.5, Math.max(...P.wheels.map((w) => w.sat || 0)));
    if (!R.hold) { this.tank = Math.max(0, this.tank - (dt / STINT) * (0.3 + 0.95 * thr)); P.wear = Math.min(1, P.wear + (dt / 330) * (0.3 + 1.1 * sat * sat) * Math.min(1, v.speed / 12)); } v.fuel = this.tank * v.spec.fuelCap; R.pitBox.visible = this.tank < this.need || P.wear > 0.65 || this.lane; R.pitBox.children[4].position.y = 4.4 + Math.sin(R.time * 4) * 0.35;
    if (this.tank < this.need * 0.9 && !this.warned) { this.warned = true; g.hud.toast(v.spec.electric ? 'Bateria só até o fim da volta: entre nos boxes' : 'Combustível só até o fim da volta: entre nos boxes', 'err', 3600); g.audio.ui('error'); }
    // serviço: parar ao lado da vaga amarela
    const atBox = this.lane && Math.abs(v.pos.z - this.box.z) < 7.5; if (this.serv > 0) { this.serv -= dt; if ((this.snd = (this.snd || 0) - dt) <= 0) { this.snd = 0.45 + R.rng() * 0.4; g.audio.play(`ferro${1 + Math.floor(R.rng() * 6)}`, { vol: 0.3, rate: 0.9 + R.rng() * 0.4 }); } if (this.serv <= 0) { this.serv = 0; this.tank = 1; P.wear = 0; P.hot = 0; this.warned = false; R.hold = false; this.done = true; this.stops++; g.audio.ui('ok'); g.hud.toast('Tanque cheio e pneus novos. Pode sair.', 'ok', 2400); } }
    else if (atBox && !this.done && v.speed < 1.2 && (this.tank < 0.97 || P.wear > 0.05)) { this.total = this.serv = 3.5 + 5.5 * (1 - this.tank) + (this.tow ? 15 : 0); this.tow = false; R.hold = true; } if (!this.lane) this.done = false;
    // sem combustível na pista: o guincho leva aos boxes, com 15 s a mais de serviço
    this.dry = this.tank <= 0 && v.speed < 1.5 ? this.dry + dt : 0; if (this.dry > 2) { this.dry = 0; this.towToBox(); }
    if (!this.last && R.time >= R.ev.dur) { this.last = true; R.finishS = R.lap * R.T.length; R._nextGate(R.prog); ev = { type: 'final' }; } if (R.time > R.ev.dur + 260) R.finishS = R.prog; return ev;
  }
  towToBox() { const R = this.R, b = this.box; this.tow = true; this.done = false; R._put(R.v, { x: b.x, z: b.z, h: Math.PI }); R.g.cam.snap(true); R.g.hud.toast('O guincho levou o carro até os boxes', '', 2600); }
  /** Rota do adversário: devolve { q, want, lane } quando ele está indo aos boxes; senão null. */
  route(r, a, N, vF, dt) {
    const R = this.R; if (R.state !== 'run') return null; if (!a.pit) { a.tank = Math.max(0, a.tank - (dt / STINT) * a.use * 0.92); a.wear = Math.min(1, a.wear + dt / 380); if (a.tank < this.need && !this.last && N.s > this.entry && !a.done) a.pit = { i: -1, t: 0 }; else return null; }
    const p = a.pit, T = this.path, n = T.nearest(r.pos.x, r.pos.z, p.i); p.i = n.i; const q = T.p(n.i + Math.round(clamp(5 + Math.abs(vF) * 0.42, 6, 14) / 4)), bs = this._boxS(a.box.z); let want = n.s < 40 ? 24 : LIMIT, lane = 0;
    if (!p.ok) { if (n.s > bs - 34) lane = -12; want = Math.min(want, Math.sqrt(2 * 4.2 * Math.max(0, bs - n.s))); if (n.s > bs - 2.2 && vF < 1.4) { want = 0; p.t += dt; if (p.t > 8.5 + a.use * 2) { p.ok = true; a.tank = 1; a.wear = 0; a.stops++; } } } else if (n.s < bs + 5) lane = -8;
    if (n.s > T.length - 26) { a.pit = null; return null; } return { q, want, lane };
  }
  _boxS(z) { const P = this.path.pts; let i = 0; while (i < P.length - 1 && P[i].z > z) i++; return P[i].s; }
  /** Pneu gasto deixa o adversário um pouco mais lento, como acontece com o jogador. */
  pace(a) { return 1 - 0.05 * (a.wear || 0) ** 2; }
  finish(o) { const L = this.R.T.length, laps = (p) => Math.max(0, Math.floor((p + 1) / L)); o.dist = this.R.prog; o.rows = [['Voltas', String(laps(this.R.prog))], ['Distância', `${dec(this.R.prog / 1000, 1)} km`], ['Paradas nos boxes', String(this.stops)]]; for (const q of o.table) { q.km = q.me ? this.R.prog : q.prog || 0; q.txt = `${dec(q.km / 1000, 1)} km`; } o.table.sort((a, b) => b.km - a.km); return o; }
  info() { const P = this.R.v.phys, R = this.R; return { left: Math.max(0, R.ev.dur - R.time), last: this.last, tank: this.tank, wear: P?.wear || 0, pit: !!this.lane, serv: this.serv > 0 ? 1 - this.serv / this.total : null, box: this.box, stops: this.stops }; }
  cleanup() { const R = this.R; R.g.env.rate = null; if (R.pitBox) R.pitBox.visible = false; if (R.v.phys) R.v.phys.wear = 0; R.v.fuel = Math.max(this.fuel0, R.v.spec.fuelCap * 0.15); /* o combustível da prova é da prova: volta o que havia no tanque */ }
}
