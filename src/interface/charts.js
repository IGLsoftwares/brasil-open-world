/** Gráficos em canvas: curva de dinamômetro (potência, torque, pressão) e barras de comparação. */
export function dyno(canvas, cur, base, upto = 1) {
  const W = (canvas.width = Math.max(320, canvas.clientWidth * 2)), H = (canvas.height = Math.max(240, canvas.clientHeight * 2)), g = canvas.getContext('2d'), k = 2, L = 34 * k, R = 34 * k, B = 20 * k, T = 14 * k;
  const all = [...cur.curve, ...(base?.curve || [])], rm = Math.max(...all.map((p) => p.rpm)), pm = Math.ceil((Math.max(...all.map((p) => p.cv)) * 1.12) / 50) * 50, tm = Math.ceil((Math.max(...all.map((p) => p.nm)) * 1.12) / 50) * 50;
  const X = (r) => L + (r / rm) * (W - L - R), Yp = (v) => H - B - (v / pm) * (H - B - T), Yt = (v) => H - B - (v / tm) * (H - B - T); g.clearRect(0, 0, W, H); g.font = `600 ${11 * k}px "Barlow Condensed", Arial`; g.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) { const y = H - B - (i / 4) * (H - B - T); g.strokeStyle = 'rgba(255,255,255,.09)'; g.lineWidth = k; g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillStyle = '#ffc51f'; g.textAlign = 'right'; g.fillText(Math.round((pm * i) / 4), L - 5 * k, y); g.fillStyle = '#6db7ff'; g.textAlign = 'left'; g.fillText(Math.round((tm * i) / 4), W - R + 5 * k, y); }
  g.fillStyle = '#a3a9ac'; g.textAlign = 'center'; for (let r = 1000; r <= rm; r += rm > 7000 ? 2000 : 1000) g.fillText(`${r / 1000}k`, X(r), H - B / 2);
  const line = (c, f, col, w, dash = []) => { g.strokeStyle = col; g.lineWidth = w * k; g.setLineDash(dash.map((d) => d * k)); g.beginPath(); let n = 0; for (const p of c) { if (p.rpm > rm * upto) break; const y = f(p); if (n++) g.lineTo(X(p.rpm), y); else g.moveTo(X(p.rpm), y); } g.stroke(); g.setLineDash([]); };
  if (base) { line(base.curve, (p) => Yp(p.cv), 'rgba(255,197,31,.42)', 1.5, [5, 4]); line(base.curve, (p) => Yt(p.nm), 'rgba(109,183,255,.42)', 1.5, [5, 4]); }
  if (cur.boost > 0) line(cur.curve, (p) => H - B - (p.bar / Math.max(1, cur.boost * 1.6)) * (H - B - T), 'rgba(255,255,255,.5)', 1.2);
  line(cur.curve, (p) => Yt(p.nm), '#6db7ff', 2.4); line(cur.curve, (p) => Yp(p.cv), '#ffc51f', 2.8);
}
export const dynoLegend = (e) => `<div class="legend"><span><i style="background:#ffc51f"></i>Potência (cv)</span><span><i style="background:#6db7ff"></i>Torque (Nm)</span>${e.boost > 0 ? '<span><i style="background:#ddd"></i>Pressão do turbo</span>' : ''}<span>Tracejado: de fábrica</span></div>`;
