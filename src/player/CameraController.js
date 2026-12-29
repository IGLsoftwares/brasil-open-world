/**
 * CameraController — todas as câmeras do jogo:
 *  - no veículo: longe, perto, capô, para-choque e cockpit (com inclinação e olhar para a curva);
 *  - vitrine: órbita 360° em volta de um alvo, usada na oficina, concessionária e garagem.
 * FOV, distância, altura, tremor, movimento e retorno automático são configuráveis.
 *
 * Sensação de velocidade: a câmera abaixa e se aproxima enquanto a lente abre, vibra com o asfalto, recua na
 * arrancada, mergulha na freada, dá um tranco a cada marcha e olha para dentro da curva. Batidas somam "trauma"
 * (0 a 1): a tremida é o quadrado dele, então toque leve quase não mexe, batida forte sacode, e sempre para sozinha.
 */
import * as THREE from 'three';
import { clamp, damp, dampAngle } from '../core/MathUtils.js';

export const CAR_CAMS = [{ id: 'longe', label: 'Câmera longe' }, { id: 'perto', label: 'Câmera perto' }, { id: 'cockpit', label: 'Interior (primeira pessoa)' }, { id: 'capo', label: 'Capô' }, { id: 'parachoque', label: 'Para-choque' }];
const eye = new THREE.Vector3(), tmp = new THREE.Vector3(), want = new THREE.Vector3(), dirV = new THREE.Vector3(), up = new THREE.Vector3();

export class CameraController {
  constructor(camera, world, settings) {
    this.camera = camera; this.world = world; this.settings = settings;
    this.carCam = 'longe';
    this.yaw = 0; this.pitch = -0.18; this.zoom = 1; this.idleLook = 0; this.trauma = 0; this.relYaw = 0; this.relPitch = 0; this.kick = 0;
    this.target = new THREE.Vector3(); this.orbit = null; this.gLat = this.gLong = 0; this.punchY = this.punchV = this.nos = this.lookX = this.bank = this._sh = 0;
  }
  get opt() { return this.settings.data.camera; }
  /** Quanto a câmera pode se mexer: opção do jogador, quase zero para quem pede menos movimento. */
  get motion() { const o = this.opt; return this.settings.calm ? 0.15 : o.motion ?? 1; }

  /** Próxima câmera. Devolve o nome para exibir. */
  toggleMode() { this.relYaw = this.relPitch = 0; const i = CAR_CAMS.findIndex((c) => c.id === this.carCam), n = CAR_CAMS[(i + 1) % CAR_CAMS.length]; this.carCam = n.id; this.snap(); return n.label; }
  /** Altura dos olhos: a partir do banco e do encosto de cada carroceria; na moto, o corpo vai à frente do banco. */
  _seatEye(m) { const s = m.seat, l = m.seatLean || 0; if (m.spec.style === 'moto') { const k = Math.max(0, -l - 0.12); return tmp.set(s.x, s.y + 0.62 - k * 0.11, s.z + 0.32 + k * 0.118); } return tmp.set(s.x, s.y + (m.headroom ? Math.min(0.7, m.headroom - 0.06) : 0.7), s.z + (l > 0.5 ? 0.175 : 0.058 - l * 0.062)); }
  addShake(a) { this.trauma = Math.min(1, this.trauma + a); }
  /** Tranco curto (troca de marcha, nitro): empurra uma mola que volta sozinha ao lugar. */
  punch(a) { this.punchV = clamp(this.punchV + a * 14, -30, 30); }
  snap(behind = false) { this._snap = true; if (behind) this._behind = true; }

  // ------------------------------------------------------------- vitrine 360°
  /** Entra na órbita. o: { target:[x,y,z], yaw, pitch, dist, min, max, auto } */
  startOrbit(o) { this.orbit = { t: new THREE.Vector3(...o.target), tg: new THREE.Vector3(...o.target), yaw: o.yaw ?? 0.7, pitch: o.pitch ?? 0.22, dist: o.dist ?? 6, y: o.yaw ?? 0.7, p: o.pitch ?? 0.22, d: o.dist ?? 6, min: o.min ?? 1.2, max: o.max ?? 11, auto: o.auto ?? true, idle: 0, fov: o.fov ?? 38, floor: o.floor ?? 0.12, room: o.room || null, size: null, zoom: 1 }; }
  /** Aproxima a câmera de uma peça: { target, yaw, pitch, dist } */
  focus(f) { const o = this.orbit; if (!o || !f) return; o.tg.set(...f.target); o.size = f.size || null; o.zoom = 1; if (f.yaw !== undefined) { let d = f.yaw - o.yaw; d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; o.y = o.yaw + d; } if (f.pitch !== undefined) o.p = f.pitch; if (f.dist) o.d = clamp(f.dist, o.min, o.max); o.idle = -6; }
  drag(dx, dy) { const o = this.orbit; if (!o) return; o.y -= dx * 0.008; o.p = clamp(o.p + dy * 0.006, o.low ?? -0.12, 1.45); o.idle = 0; }
  pinch(k) { const o = this.orbit; if (!o) return; if (o.size) o.zoom = clamp(o.zoom * k, 0.45, 1.5); else o.d = clamp(o.d * k, o.min, o.max); o.idle = 0; }
  endOrbit() { this.orbit = null; this.camera.clearViewOffset(); this.snap(); }
  /** Desloca o centro da imagem para a área livre ao lado (ou acima) do painel. frações da tela. */
  setInset(right, bottom) { this.inset = { right, bottom }; const w = innerWidth, h = innerHeight; if (!right && !bottom) this.camera.clearViewOffset(); else this.camera.setViewOffset(w, h, (w * right) / 2, (h * bottom) / 2, w, h); }
  updateOrbit(dt) {
    const o = this.orbit, c = this.camera; o.idle += dt; if (o.auto && o.idle > 5) o.y += dt * 0.12;
    o.yaw = damp(o.yaw, o.y, 7, dt); o.pitch = damp(o.pitch, o.p, 7, dt); o.dist = damp(o.dist, o.d, 6, dt); o.t.lerp(o.tg, 1 - Math.exp(-6 * dt));
    if (o.size) { this._frame(o, dt); return; }
    const portrait = c.aspect < 1 ? Math.min(2, 0.95 / Math.max(0.42, c.aspect)) : 1, d = o.dist * portrait, cp = Math.cos(o.pitch);
    c.position.set(o.t.x + Math.sin(o.yaw) * cp * d, Math.max(o.floor, o.t.y + Math.sin(o.pitch) * d), o.t.z + Math.cos(o.yaw) * cp * d); c.up.set(0, 1, 0); c.lookAt(o.t);
    if (Math.abs(c.fov - o.fov) > 0.05) { c.fov = damp(c.fov, o.fov, 5, dt); c.updateProjectionMatrix(); }
  }

  /**
   * Enquadramento por tamanho: o alvo (caixa de `size` metros) cabe na área livre da tela, seja qual for o
   * aparelho. A câmera nunca atravessa parede, teto ou piso: quando a sala acaba, quem abre é a lente.
   */
  _frame(o, dt) {
    const c = this.camera, I = this.inset || { right: 0, bottom: 0 }, fw = c.aspect * (1 - Math.abs(I.right)), fh = 1 - I.bottom, base = Math.tan((o.fov * Math.PI) / 360), cy = Math.cos(o.yaw), sy = Math.sin(o.yaw), cp = Math.cos(o.pitch), sp = Math.sin(o.pitch), [sx, sh, sz] = o.size;
    const hw = (Math.abs(cy) * sx + Math.abs(sy) * sz) / 2, dp = (Math.abs(sy) * sx + Math.abs(cy) * sz) / 2, hh = (sh * cp + dp * 2 * Math.abs(sp)) / 2, front = (dp * cp + (sh / 2) * Math.abs(sp)) * 0.8; // meia largura, profundidade e altura vistas deste ângulo
    const need = Math.max(hw / fw, hh / fh) * 1.1 * o.zoom, want = Math.max(o.min, need / base + front), dx = sy * cp, dz = cy * cp;
    let lim = want; const R = o.room; if (R) { const hit = (p, d, a, b) => (d > 1e-4 ? (b - p) / d : d < -1e-4 ? (a - p) / d : 1e9); lim = Math.min(want, hit(o.t.x, dx, -R.w, R.w), hit(o.t.z, dz, -R.d, R.d), hit(o.t.y, sp, R.floor ?? 0.16, R.h)); }
    lim = Math.max(0.5, lim); o.fd = o.fd === undefined ? lim : damp(o.fd, lim, 9, dt); const d = Math.min(o.fd, lim), fov = clamp((Math.atan(Math.max(base, need / Math.max(0.35, d - front))) * 360) / Math.PI, o.fov, 72);
    c.position.set(o.t.x + dx * d, Math.max(o.floor, o.t.y + sp * d), o.t.z + dz * d); c.up.set(0, 1, 0); c.lookAt(o.t);
    if (Math.abs(c.fov - fov) > 0.05) { c.fov = damp(c.fov, fov, 9, dt); c.updateProjectionMatrix(); }
  }

  /**
   * Alvo com atraso suave. Resolve a equação para o alvo em movimento, então o atraso é o mesmo em
   * qualquer taxa de quadros: a 250 km/h num celular com quadros irregulares o carro não pula na tela.
   */
  _follow(w, dt) {
    const T = this.target, P = this._want || (this._want = new THREE.Vector3().copy(w)), jump = Math.abs(w.x - P.x) + Math.abs(w.z - P.z) > 12;
    if (this._snap || jump || dt <= 0) T.copy(w); else { const K = 25, e = Math.exp(-K * dt), q = (1 - e) / (K * dt); for (const a of ['x', 'y', 'z']) T[a] = w[a] + (T[a] - P[a]) * e - (w[a] - P[a]) * q; }
    P.copy(w); this._snap = false;
  }

  // ------------------------------------------------------------- jogo
  update(dt, input, v) {
    const S = this.settings.data, sens = 0.0024 * (S.mouseSensitivity || 1), look = input.lookDelta(), inv = S.invertY ? -1 : 1, cam = this.camera, O = this.opt, mv = this.motion;
    if (this._snap) { this.punchY = this.punchV = this.lookX = this.bank = 0; if (this._behind) this.trauma = 0; }
    if (Math.abs(look.dx) + Math.abs(look.dy) > 0.5) this.idleLook = 0; else this.idleLook += dt;
    if (input.wheel) this.zoom = clamp(this.zoom + input.wheel * 0.12, 0.55, 2.4);
    if (!v) return;
    // mola do tranco (amortecimento crítico, resolvida de forma exata: igual a 30 ou a 144 quadros por segundo)
    { const w = 17, e = Math.exp(-w * dt), j = this.punchV + w * this.punchY; this.punchY = (this.punchY + j * dt) * e; this.punchV = (this.punchV - w * j * dt) * e; }
    this.nos = damp(this.nos, v.phys?.nos ? 1 : 0, 5, dt); const sp = 1 - Math.exp(-v.speed / 40), punch = this.punchY * mv; // sp: 0 parado, 0,5 a 100 km/h, 0,8 a 230 km/h
    const back = input.isDown('lookBack'); cam.up.set(0, 1, 0); let first = false;

    if (this.carCam !== 'longe' && this.carCam !== 'perto') {
      // ---- câmeras presas ao carro
      const B = v.model.body, cock = this.carCam === 'cockpit', s = v.spec; first = cock;
      this.relYaw = clamp(this.relYaw - look.dx * sens, -2.6, 2.6); this.relPitch = clamp(this.relPitch - look.dy * sens * inv, -0.9, 0.7);
      if (this.idleLook > 1.2) { this.relYaw = damp(this.relYaw, 0, 4, dt); this.relPitch = damp(this.relPitch, 0, 4, dt); }
      this.gLat = damp(this.gLat, clamp(v.phys ? v.phys.ayF : 0, -14, 14), 6, dt); this.gLong = damp(this.gLong, clamp(v.lastAccel, -14, 14), 6, dt);
      if (cock) {
        const E = (this._eye ||= new THREE.Vector3()); this._seatEye(v.model); if (this._eyeOf !== v) { this._eyeOf = v; E.copy(tmp); } else E.lerp(tmp, 1 - Math.exp(-6 * dt)); eye.copy(E); eye.x += this.gLat * -0.0022 * O.shake; eye.z -= this.gLong * 0.0035 * O.shake; eye.y -= Math.abs(this.gLong) * 0.0006 * O.shake;
      }
      else if (this.carCam === 'capo') { const p = v.model.points, y = p.belt ? p.belt + 0.2 : s.H * 0.82; eye.set(0, s.style === 'moto' ? v.model.eye.y : y, p.hoodZ ? p.hoodZ[0] + 0.15 : s.L * 0.16); }
      else eye.set(0, s.clearance + 0.42, s.L / 2 + 0.05);
      eye.z -= punch * (cock ? 0.05 : 0.02); B.updateWorldMatrix(true, false); B.localToWorld(eye); cam.position.copy(eye);
      const turn = cock ? clamp(v.steer * 0.5 + (v.phys ? Math.atan2(v.phys.v, Math.max(6, Math.abs(v.phys.u))) * 0.45 : 0), -0.45, 0.45) : 0; this._turn = damp(this._turn || 0, turn, 4, dt);
      const yaw = this.relYaw + this._turn + (back ? Math.PI : 0), pi = this.relPitch - 0.05; dirV.set(Math.sin(yaw) * Math.cos(pi), Math.sin(pi), Math.cos(yaw) * Math.cos(pi)).transformDirection(B.matrixWorld);
      up.set(0, 1, 0).transformDirection(B.matrixWorld); if (s.style !== 'moto') up.lerp(tmp.set(0, 1, 0), 0.45).normalize(); else up.lerp(tmp.set(0, 1, 0), 0.25).normalize();
      cam.up.copy(up); cam.lookAt(tmp.copy(eye).add(dirV)); this.yaw = v.heading + this.relYaw;
    } else {
      // ---- terceira pessoa
      this.yaw -= look.dx * sens; this.pitch = clamp(this.pitch - look.dy * sens * inv, -1.25, 0.75); const s = v.spec, close = this.carCam === 'perto'; this.kick = damp(this.kick, clamp(v.lastAccel || 0, -10, 9) * (close ? 0.045 : 0.066) * mv, 4, dt);
      want.set(v.pos.x, v.groundY + s.H * 0.78 + 0.35 * O.height - 0.16 * sp * mv, v.pos.z); let dist = (s.L * (close ? 0.68 : 0.92) + (close ? 1.7 : 3)) * this.zoom * O.distance * (1 - 0.2 * sp * mv) + this.kick + this.nos * 0.7 * mv + punch * 0.6 + (v.phys?.launch === 'armed' ? -0.5 : 0);
      if (this._behind) { this._behind = false; this.yaw = v.heading; this.pitch = -0.15 * O.height; }
      this._rev = v.forwardSpeed < -2 ? (this._rev || 0) + dt : v.forwardSpeed > -0.6 ? 0 : this._rev || 0;
      if (this.idleLook > 1.1 && v.speed > 2 && O.follow > 0) {
        const vd = Math.atan2(v.vel.x, v.vel.y); let h = this._rev > 1.3 ? v.heading + Math.PI : v.heading; // ré de manobra não vira a câmera; só depois de 1,3 s andando para trás
        if (v.forwardSpeed > 4) { let d = vd - v.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); h = v.heading + clamp(d, -0.7, 0.7) * 0.55; } // no drift, olha para onde o carro vai
        this.yaw = dampAngle(this.yaw, h, (2.4 + v.speed * 0.05) * O.follow, dt); this.pitch = damp(this.pitch, -(0.15 - 0.035 * sp * mv) * O.height, 2, dt);
      }
      if (cam.aspect < 1) dist *= Math.min(1.7, 1 / Math.max(0.58, cam.aspect));
      this._follow(want, dt);
      const yaw = this.yaw + (back ? Math.PI : 0), cp = Math.cos(this.pitch), dx = -Math.sin(yaw) * cp, dy = -Math.sin(this.pitch), dz = -Math.cos(yaw) * cp, T = this.target;
      const free = this.world.collision.segmentFree(T.x, T.y, T.z, T.x + dx * dist, T.y + dy * dist, T.z + dz * dist, 0.6), d = free < 1 ? Math.max(0.8, dist * free - 0.3) : dist;
      cam.position.set(T.x + dx * d, T.y + dy * d, T.z + dz * d); const g = this.world.groundHeight(cam.position.x, cam.position.z) + 0.3; if (cam.position.y < g) cam.position.y = g;
      // olha para dentro da curva e inclina de leve; na freada o olhar desce junto com a frente do carro
      const yr = v.phys ? v.phys.r || 0 : 0, side = back ? 0 : clamp(yr * Math.min(1, v.speed / 14), -1.1, 1.1); this.lookX = damp(this.lookX, side * (close ? 0.75 : 1.05) * mv, 3.2, dt); this.bank = damp(this.bank, clamp(v.phys ? v.phys.ayF : 0, -12, 12) * 0.0021 * mv * (back ? 0 : 1), 3.5, dt);
      T.x += Math.cos(yaw) * this.lookX; T.z -= Math.sin(yaw) * this.lookX; T.y += clamp(v.lastAccel || 0, -9, 5) * 0.012 * mv; cam.lookAt(T); T.x -= Math.cos(yaw) * this.lookX; T.z += Math.sin(yaw) * this.lookX; T.y -= clamp(v.lastAccel || 0, -9, 5) * 0.012 * mv; if (Math.abs(this.bank) > 1e-4) cam.rotateZ(this.bank);
    }
    v.model.setCockpit?.(first);

    // tremor = trauma² (batidas) + vibração do asfalto e do terreno; senos de frequências que não se repetem, nunca sorteio
    this.trauma = Math.max(0, this.trauma - dt * 1.5); const k0 = O.shake * (this.settings.calm ? 0.25 : 1), hit = this.trauma * this.trauma * k0, t = (this._sh = (this._sh + dt) % 1000);
    const road = v.phys && v.phys.surf ? (sp ** 3 * 0.17 + (v.phys.surf[0]?.rough || 0) * Math.min(20, v.speed) * 0.3) * k0 * (v.phys.airborne ? 0 : 1) : 0;
    if (hit > 0.0005 || road > 0.002) {
      const n = (a, b, c) => 0.62 * Math.sin(t * a + c) + 0.38 * Math.sin(t * b + c * 2.3), q = first ? 0.4 : 1;
      cam.position.y += (n(61, 97, 0.6) * 0.055 * road + n(37, 59, 2.1) * 0.13 * hit) * q; cam.position.x += n(47, 73, 1.7) * 0.11 * hit * q; cam.position.z += n(43, 67, 3.1) * 0.11 * hit * q;
      cam.rotateX(n(53, 89, 4.2) * (0.0042 * road + 0.018 * hit)); cam.rotateY(n(41, 71, 5.3) * 0.014 * hit); cam.rotateZ(n(29, 47, 0.9) * (0.003 * road + 0.024 * hit));
    }
    // a lente abre com a velocidade (rápido no começo, depois devagar) e no nitro
    const fov = O.fov + (sp * 24 + this.nos * 7) * mv - punch * 4 + (first ? 4 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = damp(cam.fov, fov, 5, dt); cam.updateProjectionMatrix(); }
    const nr = first ? 0.045 : 0.1; if (cam.near !== nr) { cam.near = nr; cam.updateProjectionMatrix(); }
  }

  serialize() { return { carCam: this.carCam, yaw: this.yaw, pitch: this.pitch, zoom: this.zoom }; }
}
