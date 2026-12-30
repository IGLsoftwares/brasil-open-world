/**
 * SpeedTrap — radares de velocidade: percebe quando o carro do jogador cruza a linha de um deles, compara com o
 * limite (com tolerância) e diz qual radar está logo à frente, para o aviso ao lado do minimapa.
 *
 * Não vale durante corridas. A multa só existe no modo Carreira; no Livre, na corrida rápida e no test-drive o
 * radar apenas avisa.
 */
import { CameraFlash } from '../world/SpeedCameraMeshes.js';
import { Settings } from '../core/Settings.js';
import { T } from '../core/I18n.js';
import { money } from '../interface/ui.js';

const TOLERANCE = 7, PAUSE = 45; // km/h acima do limite que o radar perdoa; segundos até o mesmo radar valer de novo

export class SpeedTrap {
  constructor(game) { this.g = game; this.list = game.layout.radars; this.flash = new CameraFlash(game.scene); this.last = new Map(); this.ahead = null; }
  get on() { return Settings.data.radars !== 'desligado' && !this.g.race.active; }
  /** Radares para desenhar no mapa. */
  get shown() { return Settings.data.radars === 'desligado' ? [] : this.list; }
  reset() { this.last.clear(); this.ahead = null; }

  /** (bx, bz): onde o carro estava antes deste passo. */
  update(dt, v, bx, bz) {
    this.flash.update(dt); this.ahead = null; if (!this.on || !v) return; const x = v.pos.x, z = v.pos.z, s = v.speed, see = Math.max(75, Math.min(260, s * 5)); let best = see;
    for (const R of this.list) {
      const ax = x - R.x, az = z - R.z; if (Math.abs(ax) > 270 || Math.abs(az) > 270) continue;
      const a1 = ax * R.dx + az * R.dz, lat = Math.abs(ax * R.dz - az * R.dx); if (lat > R.half + 1) continue;
      const a0 = (bx - R.x) * R.dx + (bz - R.z) * R.dz; if (a0 * a1 <= 0 && a0 !== a1 && Math.abs(a0 - a1) < 25) { this._cross(R, v); continue; }
      const go = (v.vel.x * R.dx + v.vel.y * R.dz) * -Math.sign(a1), d = Math.abs(a1); if (d < best && go > Math.max(1.5, s * 0.7)) { best = d; this.ahead = R; }
    }
  }
  _cross(R, v) {
    const g = this.g, kmh = v.speed * 3.6, t = this.last.get(R.id); if (kmh <= R.limit + TOLERANCE || (t !== undefined && g.time - t < PAUSE)) return; this.last.set(R.id, g.time);
    this.flash.fire(R.eye); g.audio.shutter(); g.hud.caption(`[${T('radar de velocidade')}]`);
    const S = Settings.data, mph = S.units === 'mph', u = (k) => `${Math.round(mph ? k * 0.62137 : k)} ${mph ? 'mph' : 'km/h'}`, text = `${T('Radar')}: ${u(kmh)}, ${T('limite')} ${u(R.limit)}`;
    if (g.wallet.free || g.quick || v.testDrive || S.radars !== 'multa') { g.hud.toast(text, 'err', 3200); return; }
    const { fine, charged } = g.fines.add({ name: R.name, kmh, limit: R.limit, day: g.env.day, time: g.env.clockText }, g.wallet); g.hud.toast(`${text}. ${T('Multa')}: ${money(fine.price)}`, 'err', 4200); if (charged) g.hud.toast(`${T('Multa antiga cobrada pelo valor cheio')}: ${money(charged.price)}`, 'err', 4200); else if (g.fines.list.length === 1 && S.hud.tips) g.hud.toast('Pague na Base da Polícia e ganhe 40% de desconto.', '', 4200);
  }
}
