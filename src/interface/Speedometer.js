/**
 * Speedometer — mostrador do carro no canto superior direito da tela.
 * Dois desenhos, um para cada tamanho de aparelho: 'g' (PC, notebook e tablet), com conta-giros
 * numerado, combustível, temperatura e luzes de assistência; e 'p' (celular), só com o que se lê de relance.
 * O fundo e a escala ficam guardados em um canvas à parte; por quadro só se pinta o que muda.
 */
import { clamp } from '../core/MathUtils.js';
import { T, dec } from '../core/I18n.js';
import { paint } from './icons.js';

const F = '"Barlow Condensed", "Arial Narrow", sans-serif', D = Math.PI / 180, A0 = 135 * D, SWEEP = 270 * D;
const WHITE = '#f6f4ee', AMBER = '#ffc51f', RED = '#ff4a35', GREY = '#aab0b2', BLUE = '#5cc0ff', GREEN = '#3fdc7c';
/** Medidas de cada desenho: tamanho, centro e raio do anel, segmentos e letras. */
export const DASH = {
  g: { w: 340, h: 208, cx: 234, cy: 102, r: 83, disc: 92, arc: 97, ring: 11, n: 54, speed: 66, unit: 13, gear: [40, 38, 38], num: 14 },
  p: { w: 178, h: 134, cx: 114, cy: 65, r: 51, disc: 57, arc: 60, ring: 7.5, n: 36, speed: 42, unit: 11.5, gear: [28, 27, 27], num: 0 },
};
const toUnit = (ms, u) => (u === 'mph' ? ms * 2.23694 : ms * 3.6);
const scaleOf = (v) => { const red = v.spec.redline || 7000; return { red, max: Math.ceil((red * 1.06) / 1000) * 1000 }; };

/** Fundo: disco escuro, trilho do conta-giros, números e trilhos laterais. */
function base(L, k, v, has) {
  const c = document.createElement('canvas'); c.width = Math.round(L.w * k); c.height = Math.round(L.h * k); const g = c.getContext('2d'); g.scale(k, k); const { cx, cy, r } = L, el = v.engine.electric, { red, max } = scaleOf(v);
  const wing = g.createLinearGradient(0, 0, cx - L.disc * 0.6, 0); wing.addColorStop(0, 'rgba(9,11,13,0)'); wing.addColorStop(0.35, 'rgba(9,11,13,.5)'); wing.addColorStop(1, 'rgba(9,11,13,.66)'); g.fillStyle = wing; g.beginPath(); if (L.num) g.roundRect(0, has.y0, cx, has.h, 6); else g.roundRect(0, 12, cx, 106, 6); g.fill();
  g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(cx, cy, L.disc, 0, 7); g.fill(); g.restore();
  const bg = g.createRadialGradient(cx, cy, r * 0.2, cx, cy, L.disc); bg.addColorStop(0, 'rgba(9,11,13,.82)'); bg.addColorStop(1, 'rgba(9,11,13,.7)'); g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, L.disc, 0, 7); g.fill();
  const st = SWEEP / L.n; g.lineWidth = L.ring; for (let i = 0; i < L.n; i++) { const hot = !el && ((i + 0.5) / L.n) * max >= red; g.strokeStyle = hot ? 'rgba(255,74,53,.42)' : 'rgba(255,255,255,.17)'; g.beginPath(); g.arc(cx, cy, r, A0 + st * i + st * 0.12, A0 + st * (i + 1) - st * 0.12); g.stroke(); }
  if (!el && L.num) { g.font = `700 ${L.num}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const s = max > 9000 ? 2 : 1; for (let i = 0; i <= max / 1000; i += s) { const a = A0 + SWEEP * ((i * 1000) / max); g.fillStyle = i * 1000 >= red ? RED : GREY; g.fillText(i, cx + Math.cos(a) * (r - 16), cy + Math.sin(a) * (r - 16)); } }
  g.lineWidth = L.num ? 3.5 : 3; g.strokeStyle = 'rgba(255,255,255,.2)'; if (has.boost) { g.beginPath(); g.arc(cx, cy, L.arc, 137 * D, 223 * D); g.stroke(); } if (has.nitro) { g.beginPath(); g.arc(cx, cy, L.arc, -43 * D, 43 * D); g.stroke(); }
  return c;
}

let cache = null;
/**
 * Desenha o mostrador. o: { units, blink, modeName, size: 'g'|'p', k: pixels por unidade }.
 * O contexto chega com a escala já aplicada.
 */
export function drawSpeedometer(g, v, o) {
  const L = DASH[o.size], P = v.phys, e = v.engine, el = e.electric, { cx, cy, r } = L, { red, max } = scaleOf(v), boost = !el && e.boost > 0, nitro = P?.nitroMax > 0, big = o.size === 'g';
  // linhas da aba lateral
  const fu = v.fuel / v.spec.fuelCap, low = fu < 0.15, dm = 1 - v.health, rows = [[el ? T('Bateria') : T('Combustível'), fu, low ? RED : WHITE, el ? `${Math.round(fu * 100)}%` : `${Math.round(v.fuel)} L`]];
  if (!el) rows.push([T('Temp.'), (v.temp - 40) / 90, v.temp > 112 ? RED : WHITE, `${Math.round(v.temp)} °C`]); if (dm > 0.02) rows.push([T('Danos'), dm, dm > 0.5 ? RED : AMBER, `${Math.round(dm * 100)}%`]);
  const hh = 26 + rows.length * 27 + 26, y0 = cy - hh / 2, key = [o.size, o.k, red, el, boost, nitro, rows.length].join(); if (cache?.key !== key) cache = { key, c: base(L, o.k, v, { boost, nitro, y0, h: hh }) };
  g.clearRect(0, 0, L.w, L.h); g.drawImage(cache.c, 0, 0, L.w, L.h);

  // conta-giros em segmentos: branco, âmbar perto da troca e vermelho no corte (no elétrico, potência usada)
  const p = el ? clamp(P ? Math.abs(v.lastAccel) / 11 : 0, 0, 1) : clamp(v.rpm / max, 0, 1), best = P && !el && v.controls.throttle > 0.5 && P.gear > 0 && P.gear < v.spec.gears && P.box !== 'auto' && !P.forceAuto && v.rpm > P.idealShift(P.gear) * 0.965, hot = !el && (best || v.rpm > red * 0.93), st = SWEEP / L.n, lit = p * L.n; g.lineWidth = L.ring;
  for (let i = 0; i < lit; i++) { const q = ((i + 0.5) / L.n) * max; g.globalAlpha = Math.min(1, lit - i); g.strokeStyle = el ? GREEN : hot || q >= red * 0.965 ? RED : q >= red * 0.8 ? AMBER : WHITE; g.beginPath(); g.arc(cx, cy, r, A0 + st * i + st * 0.12, A0 + st * (i + 1) - st * 0.12); g.stroke(); } g.globalAlpha = 1;
  // turbo à esquerda, nitro à direita
  g.lineWidth = big ? 3.5 : 3; g.lineCap = 'round'; if (boost) { const b = clamp((v.boost || 0) / Math.max(0.3, e.boost), 0, 1); if (b > 0.02) { g.strokeStyle = AMBER; g.beginPath(); g.arc(cx, cy, L.arc, 137 * D, (137 + 86 * b) * D); g.stroke(); } } if (nitro) { const n = clamp(P.nitro / P.nitroMax, 0, 1); if (n > 0.02) { g.strokeStyle = P.nos ? '#dff3ff' : BLUE; g.beginPath(); g.arc(cx, cy, L.arc, 43 * D, (43 - 86 * n) * D, true); g.stroke(); } } g.lineCap = 'butt';

  // velocidade e marcha
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = WHITE; g.font = `800 ${L.speed}px ${F}`; const sy = cy + L.speed * 0.2; g.fillText(Math.round(toUnit(Math.abs(v.forwardSpeed), o.units)), cx, sy); g.font = `600 ${L.unit}px ${F}`; g.fillStyle = GREY; g.fillText(o.units === 'mph' ? 'mph' : 'km/h', cx, sy + L.unit * 1.15);
  const [gf, gw, gh] = L.gear, gy = cy + L.disc - gh + (big ? 2 : 4); g.fillStyle = hot ? RED : AMBER; g.beginPath(); g.roundRect(cx - gw / 2, gy, gw, gh, 5); g.fill(); g.fillStyle = hot ? '#fff' : '#17140a'; g.font = `800 ${gf}px ${F}`; g.textBaseline = 'middle'; g.fillText(v.gear, cx, gy + gh / 2 + gf * 0.05);
  // setas e farol
  const iy = cy - L.speed * 0.62, is = big ? 18 : 13, ix = big ? 30 : 20; if ((v.signal === 1 || v.signal === 2) && o.blink) paint(g, 'esq', cx - ix, iy, is, GREEN); if ((v.signal === -1 || v.signal === 2) && o.blink) paint(g, 'dir', cx + ix, iy, is, GREEN); if (v.headlightsOn) paint(g, 'farol', cx, iy - 1, is - 1, v.lightsMode === 'high' ? '#4aa8ff' : GREEN);

  const lamps = [['ABS', P?.wheels.some((w) => w.abs < 0.97), P?.assists.abs], ['TCS', P?.tcs > 0.05, P?.assists.tcs], ['ESC', P?.escActive, P?.assists.esc]], armed = P?.launch === 'armed'; g.textBaseline = 'alphabetic';
  if (big) {
    const x = 18, w = cx - L.disc - 14 - x; let y = y0 + 20; g.textAlign = 'left'; g.font = `800 15px ${F}`; g.fillStyle = armed ? AMBER : WHITE; g.fillText(armed ? 'LAUNCH CONTROL' : o.modeName, x, y); y += 21;
    for (const q of rows) { g.font = `600 13px ${F}`; g.textAlign = 'left'; g.fillStyle = GREY; g.fillText(q[0], x, y); g.textAlign = 'right'; g.fillStyle = q[2]; g.font = `700 14px ${F}`; g.fillText(q[3], x + w, y); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x, y + 5, w, 3); g.fillStyle = q[2]; g.fillRect(x, y + 5, w * clamp(q[1], 0, 1), 3); y += 27; }
    g.font = `700 13px ${F}`; g.textAlign = 'left'; let lx = x; for (const [n, act, av] of lamps) { g.fillStyle = act ? AMBER : av ? 'rgba(246,244,238,.62)' : 'rgba(246,244,238,.24)'; g.fillText(n, lx, y - 1); if (!av) { g.fillRect(lx - 1, y - 6, g.measureText(n).width + 2, 1.5); } lx += 30; } if (v.controls.handbrake) { g.fillStyle = RED; g.fillText('(P)', lx, y - 1); }
    const tag = (t, x2, al, c) => { g.textAlign = al; g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = 'rgba(9,11,13,.75)'; g.strokeText(t, x2, cy + 101); g.fillStyle = c; g.fillText(t, x2, cy + 101); }; g.font = `700 14px ${F}`; if (boost) tag(`${dec(Math.max(0, v.boost || 0), 1)} bar`, cx - 34, 'right', AMBER); if (nitro) tag(`${dec(P.nitro, 1)} s`, cx + 34, 'left', BLUE);
  } else {
    // celular: combustível sempre; temperatura e danos só quando importam
    const x = 47, put = (t, y, c) => { g.textAlign = 'right'; g.font = `700 13px ${F}`; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); }; let y = 30; put(armed ? 'LAUNCH' : o.modeName, y, armed ? AMBER : WHITE); y += 18;
    put(el ? `${Math.round(fu * 100)}%` : `${Math.round(v.fuel)} L`, y, low ? RED : GREY); if (!el) paint(g, 'posto', 12, y - 4.5, 13, low ? RED : GREY); y += 18; if (boost) { put(`${dec(Math.max(0, v.boost || 0), 1)} bar`, y, AMBER); y += 18; } if (v.temp > 105 && !el) { put(`${Math.round(v.temp)} °C`, y, RED); y += 18; } if (dm > 0.05 && y < 110) { put(`${Math.round(dm * 100)}%`, y, dm > 0.5 ? RED : AMBER); paint(g, 'oficina', 12, y - 4.5, 13, dm > 0.5 ? RED : AMBER); y += 18; }
    const act = v.controls.handbrake ? '(P)' : lamps.find((q) => q[1])?.[0]; if (act && y < 122) put(act, y, act === '(P)' ? RED : AMBER);
  }
}
