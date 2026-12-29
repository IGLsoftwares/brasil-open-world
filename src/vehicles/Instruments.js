/**
 * Instruments — desenha o quadro e a tela central dentro do carro (texturas reais no painel,
 * vistas em primeira pessoa). O mostrador do HUD fica em interface/Speedometer.js.
 */
import * as THREE from 'three';
import { clamp } from '../core/MathUtils.js';
import { T } from '../core/I18n.js';
import { ICON, paint } from '../interface/icons.js';

const F = '"Barlow Condensed", "Arial Narrow", sans-serif', A0 = Math.PI * 0.76, SW = Math.PI * 1.48, W = '#f4f2ec', Y = '#ffc51f', R = '#ff5a45', G2 = '#a9adab';
export const toUnit = (ms, u) => (u === 'mph' ? ms * 2.23694 : ms * 3.6);

function tach(g, x, y, r, v, k = 1) {
  const red = v.spec.redline || 7000, max = Math.ceil((red * 1.06) / 1000) * 1000, e = v.engine.electric; g.lineCap = 'butt';
  g.lineWidth = 9 * k; g.strokeStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(x, y, r, A0, A0 + SW * (e ? 1 : red / max)); g.stroke(); if (!e) { g.strokeStyle = 'rgba(255,90,69,.75)'; g.beginPath(); g.arc(x, y, r, A0 + SW * (red / max), A0 + SW); g.stroke(); }
  const p = e ? clamp(v.phys ? Math.abs(v.lastAccel) / 11 : 0, 0, 1) : clamp(v.rpm / max, 0, 1), hot = !e && v.rpm > red * 0.93; g.strokeStyle = hot ? R : W; g.beginPath(); g.arc(x, y, r, A0, A0 + SW * p); g.stroke();
  if (!e) { g.font = `700 ${14 * k}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const st = max > 9000 ? 2 : 1; for (let i = 0; i <= max / 1000; i += st) { const a = A0 + SW * ((i * 1000) / max); g.fillStyle = i * 1000 >= red ? R : G2; g.fillText(i, x + Math.cos(a) * (r - 17 * k), y + Math.sin(a) * (r - 17 * k)); } } return hot;
}
const bar = (g, x, y, w, label, val, color, txt) => { g.font = `600 12px ${F}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = G2; g.fillText(label, x, y); if (txt) { g.textAlign = 'right'; g.fillStyle = W; g.fillText(txt, x + w, y); } g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x, y + 4, w, 5); g.fillStyle = color; g.fillRect(x, y + 4, w * clamp(val, 0, 1), 5); };

/** Quadro de instrumentos e central multimídia do carro em que o jogador está. */
export class Instruments {
  constructor() { const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, g: c.getContext('2d'), t, m: new THREE.MeshBasicMaterial({ map: t, color: 0xb8b8b8 }) }; }; this.a = mk(576, 192); this.s = mk(320, 192); this.t = 0; this.v = null; }
  attach(v) { if (this.v === v) return; this.v?.model.setInstruments(null, null); this.v = v; this.lvl = null; }
  update(dt, o) {
    const v = this.v; if (!v) return; if (this.lvl !== v.model.levels[0]) { this.lvl = v.model.levels[0]; v.model.setInstruments(this.a.m, this.s.m); } this.t -= dt; if (this.t > 0 || !o.near) return; this.t = 0.06; const g = this.a.g, n = o.night > 0.4; this.a.m.color.setScalar(n ? 0.62 : 1); this.s.m.color.setScalar(n ? 0.55 : 1); g.fillStyle = '#07090a'; g.fillRect(0, 0, 576, 192);
    g.save(); g.translate(8, 2); tach(g, 98, 104, 82, v, 1); g.fillStyle = Y; g.font = `800 62px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v.gear, 98, 108); g.restore(); g.fillStyle = W; g.font = `800 104px ${F}`; g.textAlign = 'center'; g.fillText(Math.round(toUnit(Math.abs(v.forwardSpeed), o.units)), 300, 88); g.font = `600 24px ${F}`; g.fillStyle = G2; g.fillText(o.units === 'mph' ? 'mph' : 'km/h', 300, 150); g.textBaseline = 'alphabetic';
    if (v.signal > 0 && o.blink) paint(g, 'esq', 216, 24, 30, '#3fdc7c'); if ((v.signal < 0 || v.signal === 2) && o.blink) paint(g, 'dir', 384, 24, 30, '#3fdc7c'); if (v.headlightsOn) paint(g, 'farol', 300, 22, 24, v.lightsMode === 'high' ? '#4aa8ff' : '#3fdc7c'); g.save(); g.translate(424, 14); g.scale(1.5, 1.5); const fu = v.fuel / v.spec.fuelCap; bar(g, 0, 16, 88, v.engine.electric ? T('Bateria') : T('Combustível'), fu, fu < 0.15 ? R : W, `${Math.round(fu * 100)}%`); bar(g, 0, 46, 88, T('Temp.'), (v.temp - 40) / 90, v.temp > 112 ? R : W, `${Math.round(v.temp)} °C`); g.fillStyle = G2; g.font = `600 12px ${F}`; g.textAlign = 'left'; g.fillText(`${Math.floor(v.odo).toLocaleString('pt-BR')} km`, 0, 82); g.textAlign = 'right'; g.fillText(o.modeName, 88, 82); g.restore(); this.a.t.needsUpdate = true;
    const q = this.s.g; q.fillStyle = '#0c1a18'; q.fillRect(0, 0, 320, 192); q.fillStyle = W; q.font = `700 52px ${F}`; q.textAlign = 'left'; q.fillText(o.clock, 18, 56); paint(q, 'radio', 36, 104, 30, Y); q.fillStyle = W; q.font = `700 27px ${F}`; q.fillText(o.station || T('Rádio desligado'), 62, 112); q.fillStyle = G2; q.font = `600 22px ${F}`; q.fillText(o.street || '', 18, 160, 285); if (o.gps) { q.fillStyle = Y; q.textAlign = 'right'; q.font = `700 26px ${F}`; q.fillText(o.gps, 304, 50); } this.s.t.needsUpdate = true;
  }
}
