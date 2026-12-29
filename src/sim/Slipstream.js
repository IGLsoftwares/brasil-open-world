/**
 * Slipstream — vácuo. Quem anda colado atrás de outro carro encontra o ar já aberto e gasta menos força
 * para vencer o vento: `draft` vai de 0 a 1 e a física corta até um terço do arrasto (menos cola, mais
 * velocidade na reta). Vale para o jogador, para os adversários e para o trânsito, com a mesma regra.
 */
import { clamp, damp } from '../core/MathUtils.js';

const REACH = 30, FAST = 14; // alcance em metros; abaixo de 50 km/h o ar não pesa
export const DRAG_CUT = 0.34;

export class Slipstream {
  constructor() { this.run = []; }
  update(dt, cars) {
    const L = this.run; L.length = 0; for (const v of cars) { if (v.driver && v.forwardSpeed > FAST) L.push(v); else if (v.draft) { v.draft = 0; if (v.phys) v.phys.draft = 0; } }
    for (const a of L) {
      const fx = Math.sin(a.heading), fz = Math.cos(a.heading); let k = 0;
      for (const b of L) {
        if (b === a) continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, al = dx * fx + dz * fz - (a.spec.L + b.spec.L) / 2; if (al < -1 || al > REACH) continue;
        const la = Math.abs(dz * fx - dx * fz), W = 0.9 + b.spec.W / 2 + al * 0.03; if (la > W || Math.sin(b.heading) * fx + Math.cos(b.heading) * fz < 0.9) continue; // o rastro abre com a distância
        k = Math.max(k, (1 - clamp(al, 0, REACH) / REACH) * (1 - (la / W) ** 2) * clamp((b.spec.W * b.spec.H) / 2.4, 0.4, 1.5));
      }
      a.draft = damp(a.draft || 0, Math.min(1, k * 1.25), 3.2, dt); if (a.draft < 0.01) a.draft = 0; if (a.phys) a.phys.draft = a.draft;
    }
  }
}
