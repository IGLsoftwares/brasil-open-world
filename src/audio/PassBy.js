/**
 * PassBy — o sopro do que fica para trás. Em alta velocidade, cada poste, árvore ou carro que cruza a câmera
 * dá um "vup" do lado certo: junto com o motor, é o som que mais conta a velocidade.
 * Olha se a coisa trocou de "à frente" para "atrás" desde o quadro anterior, então não perde nenhuma,
 * nem com poucos quadros por segundo.
 */
import { clamp } from '../core/MathUtils.js';

export class PassBy {
  constructor(audio, collision) { this.audio = audio; this.col = collision; this.list = []; this.x = null; this.z = 0; this.n = 0; }

  update(v, cam, cars, inside) {
    const sp = v.speed, mx = this.x === null ? 0 : cam.x - this.x, mz = this.x === null ? 0 : cam.z - this.z, first = this.x === null; this.x = cam.x; this.z = cam.z; this.n++;
    if (sp < 13 || !this.audio.ready) { this.x = null; return; } if (first || Math.hypot(mx, mz) > 14) return;
    const fx = v.vel.x / sp, fz = v.vel.y / sp, step = mx * fx + mz * fz, muf = inside ? 0.45 : 1; // quanto a câmera andou neste quadro
    if (step > 0) for (const c of this.col.query(cam.x, cam.z, 9, this.list)) {
      if (c.type !== 'circle' || c.r > 0.7 || (c.h ?? 9) < 1.6) continue; const dx = c.x - cam.x, dz = c.z - cam.z, a = dx * fx + dz * fz; if (a > 0 || a + step <= 0) continue;
      const lat = dz * fx - dx * fz, L = Math.abs(lat); if (L < 9) this.audio.whoosh(muf * clamp((sp - 10) / 60, 0, 1) ** 0.7 * (1 - L / 10), lat / 5);
    }
    for (const o of cars) {
      if (o === v) continue; const dx = o.pos.x - cam.x, dz = o.pos.z - cam.z; if (dx * dx + dz * dz > 1600) { o._pb = 0; continue; } const a = dx * fx + dz * fz, was = o._pbn === this.n - 1 ? o._pb : 0; o._pb = a; o._pbn = this.n; if (!was || was * a > 0) continue;
      const lat = dz * fx - dx * fz, L = Math.abs(lat), rel = Math.abs(sp - (o.vel.x * fx + o.vel.y * fz)); if (L < 7 && rel > 9) this.audio.whoosh(muf * clamp(rel / 60, 0, 1) ** 0.7 * (1 - L / 9) * (o.spec.L > 6 ? 1.3 : 1), lat / 4, o.spec.L > 6 ? 1.6 : 1);
    }
  }
}
