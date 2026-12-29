/**
 * Track — traçado de corrida: linha central suavizada a cada 4 m, com largura, comprimento
 * acumulado e velocidade ideal por ponto (curvatura + frenagem). Usado por corridas, IA e mapa.
 */
const G = 9.81, STEP = 4;
export class Track {
  /** pts: [[x, z, largura?], …]; opts: { closed, width } */
  constructor(pts, { closed = false, width = 12, smooth = true } = {}) {
    this.closed = closed; const P = pts.map((p) => ({ x: p[0], z: p[1], w: p[2] || width })), n = P.length, raw = [];
    const at = (i) => (closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]), segs = closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), L = Math.hypot(c.x - b.x, c.z - b.z), k = Math.max(1, Math.ceil(L / 1.5));
      for (let j = 0; j < k; j++) { const t = j / k; raw.push(smooth ? catmull(a, b, c, d, t) : { x: b.x + (c.x - b.x) * t, z: b.z + (c.z - b.z) * t, w: b.w + (c.w - b.w) * t }); }
    }
    if (!closed) raw.push({ ...P[n - 1] }); else raw.push({ ...raw[0] });
    // reamostra em passos iguais
    const out = [{ ...raw[0], s: 0 }]; let acc = 0, need = STEP; for (let i = 1; i < raw.length; i++) { let a = raw[i - 1]; const b = raw[i]; let L = Math.hypot(b.x - a.x, b.z - a.z); while (acc + L >= need) { const t = (need - acc) / L; out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, w: a.w + (b.w - a.w) * t, s: need }); need += STEP; } acc += L; }
    this.length = acc; if (closed && this.length - out[out.length - 1].s < STEP * 0.5) out.pop(); this.pts = out; this.n = out.length;
    for (let i = 0; i < this.n; i++) { const a = this.p(i - 1), b = this.p(i + 1), q = out[i], L = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.dx = (b.x - a.x) / L; q.dz = (b.z - a.z) / L; }
    for (let i = 0; i < this.n; i++) { const a = this.p(i - 2), b = this.p(i + 2), cr = a.dx * b.dz - a.dz * b.dx; out[i].k = Math.asin(Math.max(-1, Math.min(1, cr))) / (STEP * 4); } // curvatura (+ = direita)
  }
  p(i) { return this.closed ? this.pts[((i % this.n) + this.n) % this.n] : this.pts[Math.max(0, Math.min(this.n - 1, i))]; }
  /** Velocidade ideal para uma aderência e potência de frenagem. */
  speeds(mu = 1, top = 60) {
    const v = this.pts.map((q) => Math.min(top, Math.sqrt((mu * G) / Math.max(1e-4, Math.abs(q.k))))), loops = this.closed ? 2 : 1, br = mu * G * 0.72;
    for (let r = 0; r < loops; r++) for (let i = this.n - 1; i >= 0; i--) { const j = this.closed ? (i + 1) % this.n : Math.min(this.n - 1, i + 1); v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * br * STEP)); } return v;
  }
  /** Ponto mais próximo a partir de um palpite. Devolve { i, s, d (distância ao eixo) }. */
  nearest(x, z, hint = -1, win = 14) {
    let best = -1, bd = 1e18; const go = (i) => { const q = this.p(i), d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; best = i; } };
    if (hint >= 0) { for (let i = hint - win; i <= hint + win; i++) go(i); if (bd > 60 * 60) { bd = 1e18; for (let i = 0; i < this.n; i++) go(i); } } else for (let i = 0; i < this.n; i++) go(i);
    const i = this.closed ? ((best % this.n) + this.n) % this.n : Math.max(0, Math.min(this.n - 1, best)), q = this.pts[i]; return { i, s: q.s + (x - q.x) * q.dx + (z - q.z) * q.dz, d: -(x - q.x) * q.dz + (z - q.z) * q.dx, dist: Math.sqrt(bd) };
  }
  at(s) { if (this.closed) s = ((s % this.length) + this.length) % this.length; return this.p(Math.round(s / STEP)); }
}
function catmull(a, b, c, d, t) { const t2 = t * t, t3 = t2 * t, f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3); return { x: f('x'), z: f('z'), w: b.w + (c.w - b.w) * t }; }
