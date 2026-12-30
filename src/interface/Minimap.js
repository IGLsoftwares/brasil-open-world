/**
 * Minimap — o mapa é desenhado uma vez (a partir dos mesmos dados que constroem o mundo) e serve ao
 * minimapa giratório do HUD e ao mapa completo. Também guarda destino, rota do GPS e traçado de corrida.
 */
import { CITY, ROAD_RECTS, PIERS, DISTRICTS, districtOfCell, cellRect, roadCenter, STREETS_V, STREETS_H } from '../world/CityLayout.js';
import { paint } from './icons.js';
import { T } from '../core/I18n.js';

export const EXT = 1300, EXT_E = 1700, F = '"Barlow Condensed", "Arial Narrow", sans-serif';
export const POI_STYLE = { posto: '#d98200', oficina: '#1f6fb5', concessionaria: '#b32f22', garagem: '#2f4fb0', policia: '#14377d', corrida: '#1a1c1e', aero: '#2d6f73', montanha: '#6a5236', sol: '#b0761c', prefeitura: '#7a5c1e', hospital: '#0b6a8a', praca: '#3f7a35' };

export class MapRenderer {
  constructor(layout, scale = 0.75) { this.layout = layout; this.S = scale; this.size = Math.round(EXT * 2 * scale); this.wide = Math.round((EXT + EXT_E) * scale); /* a leste o mapa vai até a ponta do dragódromo */ this.base = document.createElement('canvas'); this.base.width = this.wide; this.base.height = this.size; this.waypoint = null; this.gps = null; this.track = null; this._draw(); }
  w2c(x, z) { return [(x + EXT) * this.S, (z + EXT) * this.S]; }
  setRoute(pts, closed) { this.track = pts ? { pts, closed } : null; }

  _draw() {
    const g = this.base.getContext('2d'), S = this.S, R = (x0, z0, x1, z1) => g.fillRect(...this.w2c(x0, z0), (x1 - x0) * S, (z1 - z0) * S); g.fillStyle = '#4a5a42'; g.fillRect(0, 0, this.wide, this.size); g.fillStyle = '#cdb98a'; R(-EXT, CITY.COAST_Z, EXT_E, CITY.COAST_Z + 24); g.fillStyle = '#2b5d74'; R(-EXT, CITY.COAST_Z + 24, EXT_E, EXT);
    this.layout.regions?.drawMap(g, (x, z) => this.w2c(x, z), S); const ext = CITY.MAX + CITY.HALF_ROAD; g.fillStyle = '#7b7f7c'; R(-ext, -ext, ext, ext);
    for (let i = 0; i < CITY.N; i++) for (let j = 0; j < CITY.N; j++) { const r = cellRect(i, j); g.fillStyle = '#6b716c'; R(r.x0, r.z0, r.x0 + 80, r.z0 + 80); g.globalAlpha = 0.28; g.fillStyle = DISTRICTS[districtOfCell(i, j)].color; R(r.x0 + 4, r.z0 + 4, r.x0 + 76, r.z0 + 76); g.globalAlpha = 1; } g.fillStyle = 'rgba(24,26,28,.42)'; for (const b of this.layout.buildings) R(b.x - b.w / 2, b.z - b.d / 2, b.x + b.w / 2, b.z + b.d / 2);
    g.fillStyle = '#2a2e31'; for (let k = 0; k <= CITY.N; k++) { const c = roadCenter(k); R(c - 7, -ext, c + 7, ext); R(-ext, c - 7, ext, c + 7); } for (const r of ROAD_RECTS) { g.fillStyle = r.type === 'highway' ? '#c79a1e' : '#2a2e31'; R(r.x0, r.z0, r.x1, r.z1); } g.fillStyle = '#86837b'; for (const p of PIERS) R(p.x0, p.z0, p.x1, p.z1);
  }
  /** Rota/traçado e destino. toC converte mundo → canvas; px = largura da linha. */
  drawLines(g, toC, px) {
    const line = (pts, col, w, closed) => { g.beginPath(); pts.forEach((p, i) => { const [x, y] = toC(p.x, p.z); i ? g.lineTo(x, y) : g.moveTo(x, y); }); if (closed) g.closePath(); g.strokeStyle = col; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(); };
    if (this.track) { line(this.track.pts, 'rgba(0,0,0,.55)', px * 1.7, this.track.closed); line(this.track.pts, '#ff6a4d', px, this.track.closed); } else if (this.gps) { line(this.gps, 'rgba(0,0,0,.5)', px * 1.6); line(this.gps, '#ffc51f', px); }
  }
  /** Placa de um local. */
  drawPoi(g, x, y, type, size) { const s = size * 0.62; g.fillStyle = POI_STYLE[type] || '#1a1c1e'; g.beginPath(); g.roundRect(x - s, y - s, s * 2, s * 2, s * 0.36); g.fill(); g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = Math.max(1, size * 0.07); g.stroke(); paint(g, type, x, y, size * 0.92, '#fff'); }
  /** Radar de velocidade: a placa redonda do limite. */
  drawRadar(g, x, y, R, s) { g.fillStyle = '#c4161c'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, s * 0.72, 0, 7); g.fill(); g.fillStyle = '#141617'; g.font = `800 ${s * (R.limit > 99 ? 0.82 : 1.02)}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(R.limit, x, y + s * 0.06); }
  drawPin(g, x, y, size) { g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 6; paint(g, 'pino', x, y - size * 0.46, size, '#ffc51f'); g.restore(); }
  drawArrow(g, x, y, ang, s) { g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = '#ffc51f'; g.strokeStyle = '#111'; g.lineWidth = s * 0.18; g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.75); g.lineTo(0, s * 0.35); g.lineTo(-s * 0.72, s * 0.75); g.closePath(); g.stroke(); g.fill(); g.restore(); }

  /** Nomes de bairros, regiões e ruas (mapa completo). */
  drawLabels(g, toC, scale) {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const put = (t, x, y, size, col, w = 700) => { g.font = `${w} ${size}px ${F}`; g.lineWidth = Math.max(3, size * 0.24); g.strokeStyle = 'rgba(12,14,15,.78)'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }, k = Math.max(0.75, Math.min(1.5, scale * 0.9)), cells = {};
    for (let i = 0; i < CITY.N; i++) for (let j = 0; j < CITY.N; j++) { const q = districtOfCell(i, j), r = cellRect(i, j), c = cells[q] || (cells[q] = [0, 0, 0]); c[0] += r.cx; c[1] += r.cz; c[2]++; } for (const q in cells) { const [x, y] = toC(cells[q][0] / cells[q][2], cells[q][1] / cells[q][2]); put(DISTRICTS[q].name, x, y, 19 * k, '#fff'); }
    for (const [t, x, z] of [['Anel Rodoviário AU-101', 0, -CITY.RING - 26], ['Praia WiseTech', -250, CITY.COAST_Z + 42], ['Oceano Atlântico', -40, CITY.COAST_Z + 260], ...(this.layout.regions?.labels || [])]) { const [a, b] = toC(x, z); put(T(t), a, b, 16 * k, '#ffe08a', 600); }
    if (scale > 1.05) for (let i = 0; i <= CITY.N; i++) { const [x, y] = toC(roadCenter(i), -CITY.MAX - 34); g.save(); g.translate(x, y); g.rotate(-Math.PI / 2); put(STREETS_V[i], 0, 0, 12.5, '#dfe2df', 600); g.restore(); const [u, w] = toC(-CITY.MAX - 66, roadCenter(i)); put(STREETS_H[i], u, w, 12.5, '#dfe2df', 600); }
  }
}

/** Aumento dos símbolos: o círculo diminuiu na 0.14 e eles seguem do mesmo tamanho na tela. */
const U = 1.24;

/** Minimapa circular que gira com a câmera e se afasta com a velocidade. */
export class Minimap {
  constructor(container, renderer) { this.r = renderer; this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = 380; container.appendChild(this.canvas); this.g = this.canvas.getContext('2d'); this.zoom = 1.9; }
  draw(o) {
    const g = this.g, W = 380, c = W / 2, r = this.r, target = 2 - Math.min(1, (o.speed || 0) / 55) * 1.05; this.zoom += (target - this.zoom) * 0.06; const z = this.zoom, rot = -Math.PI / 2 - Math.atan2(Math.cos(o.camYaw), Math.sin(o.camYaw)), cs = Math.cos(rot), sn = Math.sin(rot), at = (x, q) => { const a = (x - o.x) * z, b = (q - o.z) * z; return [a * cs - b * sn, a * sn + b * cs]; };
    g.save(); g.clearRect(0, 0, W, W); g.beginPath(); g.arc(c, c, c, 0, 7); g.clip(); g.fillStyle = '#2b5d74'; g.fillRect(0, 0, W, W); g.translate(c, c); g.save(); g.rotate(rot); g.scale(z / r.S, z / r.S); const [bx, by] = r.w2c(o.x, o.z), h = (c * 1.45 * r.S) / z, sx = Math.max(0, bx - h), sy = Math.max(0, by - h), ex = Math.min(r.wide, bx + h), ey = Math.min(r.size, by + h); if (ex > sx && ey > sy) g.drawImage(r.base, sx, sy, ex - sx, ey - sy, sx - bx, sy - by, ex - sx, ey - sy); g.restore();
    r.drawLines(g, at, 11); for (const v of o.vehicles) { if (v === o.self) continue; const [x, y] = at(v.pos.x, v.pos.z); if (Math.abs(x) > c || Math.abs(y) > c) continue; if (v.racer) { g.fillStyle = '#ff6a4d'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); } else if (!v.traffic) { g.fillStyle = v.owned ? '#9fc4ff' : 'rgba(255,255,255,.55)'; g.fillRect(x - 5, y - 5, 10, 10); } }
    const edge = (x, y, m) => { const d = Math.hypot(x, y); return d > c - m ? [(x * (c - m)) / d, (y * (c - m)) / d, true] : [x, y, false]; }; for (const R of o.radars || []) { const [x, y] = at(R.x, R.z); if (Math.hypot(x, y) < c - 10) r.drawRadar(g, x, y, R, 14 * U); } for (const p of o.pois) { const [x, y, far] = edge(...at(p.x, p.z), 26 * U); if (far && Math.hypot(p.x - o.x, p.z - o.z) > 520) continue; r.drawPoi(g, x, y, p.type, (far ? 25 : 31) * U); } if (r.waypoint) { const [x, y] = edge(...at(r.waypoint.x, r.waypoint.z), 30 * U); r.drawPin(g, x, y, 40 * U); }
    const na = rot - Math.PI / 2; g.font = `800 ${28 * U}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.75)'; const nx = Math.cos(na) * (c - 22 * U), ny = Math.sin(na) * (c - 22 * U); g.strokeText('N', nx, ny); g.fillStyle = '#fff'; g.fillText('N', nx, ny);
    r.drawArrow(g, 0, 0, Math.atan2(Math.cos(o.heading), Math.sin(o.heading)) + rot + Math.PI / 2, 17 * U); g.restore();
  }
}
