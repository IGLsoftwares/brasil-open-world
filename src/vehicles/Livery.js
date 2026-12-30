/**
 * Livery — tela 2D projetada sobre a carroceria: linhas das portas/capô, envelopamentos,
 * adesivos, números e textos. Layout (1024×1152): lateral esquerda, lateral direita, topo, frente | traseira.
 */
import * as THREE from 'three';
export const LW = 1024, LH = 1152;
const hex = (n) => `#${(n >>> 0).toString(16).padStart(6, '0').slice(-6)}`;
const FONT = '"Arial Black", "Segoe UI", Roboto, Arial, sans-serif';

/** d: { zMid, zHalf, W2, H, f?(frame da carroceria) } */
export function drawLivery(ctx, d, mods, quality = 1) {
  ctx.clearRect(0, 0, LW, LH);
  const zx = (z) => 512 - ((z - d.zMid) / (2 * d.zHalf)) * 1024, yy = (y) => (1 - y / d.H) * 256, tx = (z) => 512 + ((z - d.zMid) / (2 * d.zHalf)) * 1024, ty = (x) => 512 + (0.5 - x / (2 * d.W2)) * 384;
  const both = (fn) => { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 1024, 256); ctx.clip(); fn(1); ctx.restore(); ctx.save(); ctx.beginPath(); ctx.rect(0, 256, 1024, 256); ctx.clip(); ctx.translate(0, 256); fn(-1); ctx.restore(); };
  const region = (x, y, w, h, fn) => { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y); fn(w, h); ctx.restore(); };
  if (mods?.wrap) wrap(ctx, mods.wrap, hex(mods.wrapC1), hex(mods.wrapC2), both, region);
  if (d.f) lines(ctx, d, both, zx, yy, tx, ty);
  for (const s of mods?.stickers || []) sticker(ctx, s, both, region, d);
  void quality;
}

function wrap(g, id, a, b, both, region) {
  const poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); };
  const mir = (dir, x) => (dir > 0 ? x : 1024 - x); // desenho espelhado: a frente fica à esquerda no lado esquerdo
  let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const top = (fn) => region(0, 512, 1024, 384, fn), ends = (fn) => { region(0, 896, 512, 256, fn); region(512, 896, 512, 256, fn); };
  if (id === 1) { top((w, h) => { for (const o of [-46, 46]) { g.fillStyle = a; g.fillRect(0, h / 2 + o - 28, w, 56); } }); ends((w) => { g.fillStyle = a; for (const o of [-34, 34]) g.fillRect(w / 2 + o - 21, 0, 42, 256); }); }
  else if (id === 2) { top((w, h) => { g.fillStyle = a; g.fillRect(0, h / 2 - 52, w, 104); g.fillStyle = b; g.fillRect(0, h / 2 - 62, w, 6); g.fillRect(0, h / 2 + 56, w, 6); }); ends((w) => { g.fillStyle = a; g.fillRect(w / 2 - 70, 0, 140, 256); }); }
  else if (id === 3) { both((dir) => poly([[mir(dir, 0), 190], [mir(dir, 1024), 118], [mir(dir, 1024), 256], [mir(dir, 0), 256]], a)); ends((w, h) => { g.fillStyle = a; g.fillRect(0, h * 0.62, w, h); }); }
  else if (id === 4) { both((dir) => { poly([[mir(dir, 160), 150], [mir(dir, 520), 88], [mir(dir, 480), 130], [mir(dir, 1000), 76], [mir(dir, 600), 176], [mir(dir, 640), 136]], a); poly([[mir(dir, 220), 168], [mir(dir, 540), 118], [mir(dir, 505), 152], [mir(dir, 900), 116], [mir(dir, 620), 192], [mir(dir, 640), 158]], b); }); }
  else if (id === 5) { const blob = (w, h, n) => { for (let k = 0; k < n; k++) { g.fillStyle = k % 3 === 0 ? b : k % 3 === 1 ? a : 'rgba(60,62,50,1)'; const x = rnd() * w, y = rnd() * h, r = 26 + rnd() * 54; g.beginPath(); for (let i = 0; i < 9; i++) { const t = (i / 9) * 6.28, q = r * (0.55 + rnd() * 0.6); g.lineTo(x + Math.cos(t) * q * 1.6, y + Math.sin(t) * q * 0.8); } g.fill(); } }; both(() => blob(1024, 256, 60)); top((w, h) => blob(w, h, 70)); ends((w, h) => blob(w, h, 30)); }
  else if (id === 6) { const tri = (w, h, n) => { for (let k = 0; k < n; k++) { const x = rnd() * w, y = rnd() * h, r = 30 + rnd() * 90, t = rnd() * 6; g.globalAlpha = 0.35 + rnd() * 0.65; poly([0, 2.1, 4.2].map((o) => [x + Math.cos(t + o) * r, y + Math.sin(t + o) * r]), k % 2 ? a : b); } g.globalAlpha = 1; }; both(() => tri(1024, 256, 46)); top((w, h) => tri(w, h, 54)); ends((w, h) => tri(w, h, 24)); }
  else if (id === 7) { both((dir) => { for (const [c, o] of [[b, 0], [a, 14]]) { const p = [[mir(dir, 0), 250]]; p.push([mir(dir, 0), 90 + o]); for (let k = 0; k < 6; k++) { p.push([mir(dir, 250 + k * 70 - o * 2), 84 + k * 14 + o]); p.push([mir(dir, 130 + k * 46), 108 + k * 18 + o]); } p.push([mir(dir, 420), 250]); poly(p, c); } }); top((w, h) => { for (const [c, o] of [[b, 0], [a, 12]]) for (let k = 0; k < 7; k++) poly([[w, h * (k / 7) + o * 0.4], [w - 150 - (k % 2) * 90 + o * 3, h * ((k + 0.5) / 7)], [w, h * ((k + 1) / 7) - o * 0.4]], c); }); region(0, 896, 512, 256, (w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); }); }
  else if (id === 8) { both((dir) => { const q = g.createLinearGradient(mir(dir, 0), 0, mir(dir, 1024), 0); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, 1024, 256); }); top((w, h) => { const q = g.createLinearGradient(w, 0, 0, 0); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h); }); region(0, 896, 512, 256, () => { g.fillStyle = a; g.fillRect(0, 0, 512, 256); }); region(512, 896, 512, 256, () => { g.fillStyle = b; g.fillRect(0, 0, 512, 256); }); }
  else if (id === 9) { const scrib = (w, h, n) => { g.lineCap = 'round'; for (let k = 0; k < n; k++) { g.strokeStyle = k % 2 ? a : b; g.lineWidth = 3 + rnd() * 9; let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 4; i++) { g.quadraticCurveTo(x + (rnd() - 0.5) * 200, y + (rnd() - 0.5) * 120, (x += (rnd() - 0.5) * 170), (y += (rnd() - 0.5) * 90)); } g.stroke(); } }; both(() => scrib(1024, 256, 44)); top((w, h) => scrib(w, h, 44)); }
  else if (id === 10) { const cs = ['#d62828', '#f77f00', '#fcbf49']; both((dir) => cs.forEach((c, i) => poly([[mir(dir, 0), 178 + i * 14], [mir(dir, 430), 150 + i * 14], [mir(dir, 760), 60 + i * 14], [mir(dir, 1024), 40 + i * 14], [mir(dir, 1024), 54 + i * 14], [mir(dir, 768), 74 + i * 14], [mir(dir, 436), 164 + i * 14], [mir(dir, 0), 192 + i * 14]], c))); top((w, h) => cs.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, h / 2 - 30 + i * 20, w, 18); })); }
  else if (id === 11) { const wave = (w, h) => { for (let k = -1; k < h / 52 + 1; k++) { g.fillStyle = k % 2 ? a : b; g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, k * 52 + Math.sin(x / 42) * 22); for (let x = w; x >= 0; x -= 8) g.lineTo(x, k * 52 + 52 + Math.sin(x / 42) * 22); g.fill(); } }; both(() => wave(1024, 256)); top((w, h) => wave(w, h)); ends((w, h) => wave(w, h)); }
  else if (id === 90) patrol(g, a, b, { poly, mir, top, ends, both });
  else if (id >= 12) race(g, id, a, b, { poly, mir, rnd, top, ends, both, region });
}

/** Viatura da polícia da Cidade WiseTech: faixa azul na lateral com filete amarelo e o nome no capô. Não é vendida na oficina. */
function patrol(g, a, b, { poly, mir, top, ends, both }) {
  const txt = (t, x, y, h, w) => { g.font = `900 ${h}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.fillText(t, x, y, w); };
  both((dir) => { poly([[mir(dir, 0), 122], [mir(dir, 1024), 122], [mir(dir, 1024), 182], [mir(dir, 0), 182]], a); poly([[mir(dir, 0), 184], [mir(dir, 1024), 184], [mir(dir, 1024), 192], [mir(dir, 0), 192]], b); txt('POLÍCIA', mir(dir, 545), 154, 50, 300); });
  top((w, h) => { g.save(); g.translate(w * 0.84, h / 2); g.rotate(Math.PI / 2); g.fillStyle = a; g.fillRect(-150, -26, 300, 52); txt('POLÍCIA', 0, 2, 40, 220); g.restore(); }); ends((w, h) => { g.fillStyle = a; g.fillRect(0, h * 0.44, w, 34); });
}

/** Pinturas de corrida, com número, placa branca e patrocinadores inventados da cidade. a = cor principal, b = segunda cor. */
const SPONSOR = ['WISETECH MOTORS', 'POSTO WISETECH', 'OFICINA DO JORGE', 'SERRA PNEUS', 'NÉVOA ÓLEOS', 'TURBO FAÍSCA', 'RÁDIO ORLA', 'KAZE'];
function race(g, id, a, b, { poly, mir, rnd, top, ends, both, region }) {
  const dark = (c) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 120; }, on = (c) => (dark(c) ? '#ffffff' : '#101214');
  const txt = (t, x, y, h, c, al = 'center', st = 'italic 900', mw = 999) => { g.font = `${st} ${h}px ${FONT}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, x, y, mw); };
  const plate = (x, y, r, n = '23') => { g.fillStyle = '#f6f6f3'; g.beginPath(); g.roundRect(x - r * 1.15, y - r, r * 2.3, r * 2, r * 0.22); g.fill(); g.strokeStyle = '#101214'; g.lineWidth = r * 0.07; g.stroke(); txt(n, x, y + r * 0.06, r * 1.5, '#101214', 'center', '900', r * 2); };
  const small = (dir, c) => { for (let k = 0; k < 4; k++) txt(SPONSOR[k + 3], mir(dir, 342), 172 + k * 15, 11, c, 'center', '800', 120); };
  if (id === 12) { // endurance: faixas inclinadas saindo da roda da frente
    both((dir) => { g.fillStyle = a; g.fillRect(0, 0, 1024, 256); poly([[mir(dir, 0), 256], [mir(dir, 0), 170], [mir(dir, 420), 128], [mir(dir, 560), 256]], b); for (let k = 0; k < 3; k++) poly([[mir(dir, 590 + k * 46), 256], [mir(dir, 616 + k * 46), 256], [mir(dir, 476 + k * 46), 122], [mir(dir, 450 + k * 46), 122]], b); plate(mir(dir, 560), 158, 36); txt('WISETECH MOTORS', mir(dir, 838), 101, 24, on(a), 'center', 'italic 900', 200); small(dir, on(b)); });
    top((w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); poly([[w, h * 0.3], [w, h * 0.7], [w * 0.62, h * 0.62], [w * 0.62, h * 0.38]], b); for (const o of [0.12, 0.84]) { g.fillStyle = b; g.fillRect(0, h * o, w, h * 0.04); } g.save(); g.translate(w * 0.45, h / 2); g.rotate(Math.PI / 2); plate(0, 0, 46); g.restore(); }); ends((w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, h * 0.6, w, h); });
  } else if (id === 13) { // time attack: estilhaços que se soltam da frente
    both((dir) => { for (let k = 0; k < 34; k++) { const t = k / 34, x = 40 + t * 820 + rnd() * 50, y = 60 + rnd() * 190, s = (1 - t) * 86 + 16; g.globalAlpha = 1 - t * 0.35; poly([[mir(dir, x - s), y + s * 0.5], [mir(dir, x + s * 1.5), y - s * 0.42], [mir(dir, x + s * 0.7), y + s * 0.3]], k % 3 ? a : b); } g.globalAlpha = 1; poly([[mir(dir, 0), 60], [mir(dir, 250), 92], [mir(dir, 150), 256], [mir(dir, 0), 256]], a); txt('TIME ATTACK', mir(dir, 520), 190, 40, b, 'center', 'italic 900', 300); plate(mir(dir, 620), 138, 28); });
    top((w, h) => { for (let k = 0; k < 26; k++) { const t = k / 26, x = w - t * w * 0.7, y = rnd() * h, s = (1 - t) * 100 + 20; poly([[x + s, y], [x - s, y + s * 0.4], [x + s * 0.2, y - s * 0.4]], k % 3 ? a : b); } }); region(0, 896, 512, 256, (w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); }); region(512, 896, 512, 256, (w, h) => { g.fillStyle = b; g.fillRect(0, h * 0.55, w, h); });
  } else if (id === 14) { // GP: nariz em uma cor, onda até a traseira e filetes
    both((dir) => { g.fillStyle = b; g.fillRect(0, 0, 1024, 256); g.fillStyle = a; g.beginPath(); g.moveTo(mir(dir, 0), 0); g.lineTo(mir(dir, 0), 256); g.lineTo(mir(dir, 300), 256); g.bezierCurveTo(mir(dir, 420), 128, mir(dir, 700), 214, mir(dir, 1024), 128); g.lineTo(mir(dir, 1024), 104); g.bezierCurveTo(mir(dir, 700), 180, mir(dir, 400), 84, mir(dir, 210), 0); g.fill(); g.strokeStyle = on(b); g.lineWidth = 4; g.beginPath(); g.moveTo(mir(dir, 316), 256); g.bezierCurveTo(mir(dir, 432), 140, mir(dir, 704), 226, mir(dir, 1024), 140); g.stroke(); plate(mir(dir, 640), 128, 26); txt('GP WISETECH', mir(dir, 575), 208, 18, on(b), 'center', 'italic 900', 180); txt('NÉVOA', mir(dir, 850), 104, 22, on(b), 'center', 'italic 900', 130); });
    top((w, h) => { g.fillStyle = b; g.fillRect(0, 0, w, h); poly([[w, 0], [w, h], [w * 0.7, h * 0.72], [w * 0.7, h * 0.28]], a); g.fillStyle = a; g.fillRect(0, h / 2 - 16, w, 32); }); region(0, 896, 512, 256, (w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); }); region(512, 896, 512, 256, (w, h) => { g.fillStyle = b; g.fillRect(0, 0, w, h); g.fillStyle = a; g.fillRect(0, h * 0.42, w, 26); });
  } else if (id === 15) { // rali de fábrica: três faixas que sobem e placa na porta
    const cs = [a, b, on(a)]; both((dir) => { cs.forEach((c, i) => poly([[mir(dir, 0), 214 + i * 20 - 20], [mir(dir, 380), 190 + i * 20 - 20], [mir(dir, 1024), 30 + i * 24], [mir(dir, 1024), 54 + i * 24], [mir(dir, 384), 210 + i * 20 - 20], [mir(dir, 0), 234 + i * 20 - 20]], c)); g.fillStyle = '#f6f6f3'; g.fillRect(mir(dir, 520) - 66, 112, 132, 74); g.fillStyle = '#d3202a'; g.fillRect(mir(dir, 520) - 66, 112, 132, 17); txt('RALI DA SERRA', mir(dir, 520), 121, 12, '#fff', 'center', '800', 124); txt('7', mir(dir, 520), 160, 56, '#101214', 'center', '900'); txt('SERRA PNEUS', mir(dir, 640), 232, 22, on(a) === '#ffffff' ? '#f6f6f3' : '#101214', 'center', 'italic 900', 220); });
    top((w, h) => { cs.forEach((c, i) => { g.fillStyle = c; for (const s of [-1, 1]) g.fillRect(0, h / 2 + s * (70 + i * 22) - 9, w, 18); }); g.save(); g.translate(w * 0.82, h / 2); g.rotate(Math.PI / 2); txt('KAZE', 0, 0, 44, a, 'center', 'italic 900', 150); g.restore(); }); ends((w, h) => { g.fillStyle = a; g.fillRect(0, h * 0.7, w, 40); });
  } else if (id === 16) { // quadriculado que some para trás
    const chk = (w, h, n, f) => { const s = h / n; for (let y = 0; y < n; y++) for (let x = 0; x < w / s; x++) { const t = f((x * s) / w), q = s * Math.max(0, 1 - t); if (q < 1) continue; g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * s + (s - q) / 2, y * s + (s - q) / 2, q + 0.6, q + 0.6); } };
    both((dir) => chk(1024, 256, 8, (x) => { const t = dir > 0 ? 1 - x : x; return Math.max(0, 1 - t * 1.7); })); top((w, h) => chk(w, h, 12, (x) => Math.max(0, x * 1.7 - 0.05))); region(512, 896, 512, 256, (w, h) => chk(w, h, 8, () => 0));
  } else { // hexágonos soltos
    const hexs = (w, h, r, f) => { for (let j = -1; j < h / (r * 1.5) + 1; j++) for (let i = -1; i < w / (r * 1.73) + 1; i++) { const x = (i + (j % 2 ? 0.5 : 0)) * r * 1.73, y = j * r * 1.5, t = f(x / w); if (rnd() > t) continue; const k = rnd(), q = r * 0.92; g.fillStyle = k < 0.62 ? a : b; g.globalAlpha = 0.55 + 0.45 * rnd(); g.beginPath(); for (let c = 0; c < 6; c++) { const an = Math.PI / 6 + (c * Math.PI) / 3; g.lineTo(x + Math.cos(an) * q, y + Math.sin(an) * q); } g.fill(); } g.globalAlpha = 1; };
    both((dir) => hexs(1024, 256, 17, (x) => { const t = dir > 0 ? x : 1 - x; return 0.12 + t * 1.05; })); top((w, h) => hexs(w, h, 21, (x) => 0.12 + (1 - x) * 1.05)); region(512, 896, 512, 256, (w, h) => hexs(w, h, 17, () => 0.95)); region(0, 896, 512, 256, (w, h) => hexs(w, h, 17, () => 0.2));
  }
}

function lines(g, d, both, zx, yy, tx, ty) {
  const f = d.f, sh = d.shape; g.strokeStyle = 'rgba(6,6,8,.88)'; g.lineWidth = 2.6; g.lineJoin = 'round';
  both((dir) => {
    const X = (z) => (dir > 0 ? zx(z) : 1024 - zx(z)), door = (a, b, rear) => { const yb = f.yb + 0.09, yt = f.top((a + b) / 2) + 0.02, r = rear ? Math.max(0, f.Ra * 0.9) : 0; g.beginPath(); g.moveTo(X(a), yy(yt)); g.lineTo(X(a), yy(yb)); g.lineTo(X(b + r), yy(yb)); if (r) g.quadraticCurveTo(X(b + r * 0.5), yy(f.yc + f.Ra * 0.85), X(b), yy(f.yc + f.Ra * 1.1)); else g.lineTo(X(b), yy(yb)); g.lineTo(X(b), yy(yt)); g.stroke(); };
    door(f.zDF, f.zDR, sh.doors === 2 && f.zDR < f.aR + f.Ra + 0.1); if (sh.doors === 4) door(f.zDR, Math.max(f.zRG + 0.2, f.aR + 0.05), true);
    g.lineWidth = 2; g.beginPath(); g.moveTo(X(f.aF + f.Ra * 0.55), yy(f.yc + f.Ra * 0.84)); g.lineTo(X(f.zF - 0.1), yy(f.low(f.zF) + (f.top(f.zF) - f.low(f.zF)) * 0.52)); g.moveTo(X(f.aR - f.Ra * 0.6), yy(f.yc + f.Ra * 0.8)); g.lineTo(X(f.zR + 0.05), yy(f.low(f.zR) + 0.3)); g.stroke();
    if (dir < 0) { g.strokeRect(X(f.aR + 0.05) - 13, yy(f.shoulder(f.aR) - 0.08) - 12, 26, 24); }
  });
  g.lineWidth = 2.4; const hw = (z) => f.halfW(z) * 0.8; g.beginPath(); for (const s of [1, -1]) { g.moveTo(tx(f.zWS + 0.02), ty(s * hw(f.zWS))); for (let k = 1; k <= 6; k++) { const z = f.zWS + (f.zF - 0.09 - f.zWS) * (k / 6); g.lineTo(tx(z), ty(s * hw(z) * (1 - 0.05 * k / 6))); } } const zf = f.zF - 0.14 - sh.swF * 0.25; g.moveTo(tx(zf), ty(hw(zf) * 0.95)); g.quadraticCurveTo(tx(zf + 0.12), ty(0), tx(zf), ty(-hw(zf) * 0.95)); g.stroke();
  if (!sh.bed && f.zRG - f.zR > 0.25) { g.beginPath(); for (const s of [1, -1]) { g.moveTo(tx(f.zRG - 0.02), ty(s * hw(f.zRG))); g.lineTo(tx(f.zR), ty(s * hw(f.zR) * 0.96)); } g.stroke(); }
}

const ICON = {
  raio: [[.55, 0], [.15, .56], [.45, .56], [.3, 1], [.85, .4], [.52, .4], [.8, 0]], estrela: Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.2 : 0.5; return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]; }),
};
function drawIcon(g, s, w, h) {
  const c = hex(s.c ?? 0xffffff), c2 = hex(s.c2 ?? 0x111111); g.fillStyle = c; g.strokeStyle = c2;
  const P = (pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo((p[0] - .5) * w, (p[1] - .5) * h) : g.moveTo((p[0] - .5) * w, (p[1] - .5) * h))); g.closePath(); g.fill(); };
  const text = (t, st = 'italic 900', k = 1) => { let z = h * k; g.font = `${st} ${z}px ${FONT}`; const m = g.measureText(t).width; if (m > w) { z *= w / m; g.font = `${st} ${z}px ${FONT}`; } g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = z * 0.12; g.lineJoin = 'round'; g.strokeText(t, 0, 0); g.fillText(t, 0, 0); };
  const E = (x, y, rx, ry, col) => { g.fillStyle = col || c; g.beginPath(); g.ellipse(x * w, y * h, rx * w, ry * h, 0, 0, 7); g.fill(); };
  switch (s.id) {
    case 'num': E(0, 0, .5, .5, c); g.fillStyle = c2; g.font = `900 ${h * .62}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(s.t || '7').slice(0, 3), 0, h * .03, w * .84); break;
    case 'txt': text(String(s.t || 'WISETECH').slice(0, 18), '900', .8); break;
    case 'raio': case 'estrela': P(ICON[s.id]); break;
    case 'caveira': E(0, -.1, .4, .36); g.fillRect(-.22 * w, .12 * h, .44 * w, .26 * h); E(-.16, -.06, .11, .12, c2); E(.16, -.06, .11, .12, c2); E(0, .1, .04, .07, c2); g.fillStyle = c2; for (const x of [-.12, 0, .12]) g.fillRect((x - .012) * w, .2 * h, .024 * w, .18 * h); break;
    case 'onca': E(0, 0, .42, .4, '#e8a33d'); E(-.3, -.32, .13, .13, '#e8a33d'); E(.3, -.32, .13, .13, '#e8a33d'); E(0, .16, .2, .16, '#fff3dc'); for (let k = 0; k < 14; k++) { const a = k * 2.4, r = .14 + (k % 5) * .055; E(Math.cos(a) * r, Math.sin(a) * r - .06, .035, .03, '#2b1a08'); } E(-.15, -.04, .06, .05, '#d6ff5a'); E(.15, -.04, .06, .05, '#d6ff5a'); E(-.15, -.04, .02, .045, '#111'); E(.15, -.04, .02, .045, '#111'); E(0, .1, .06, .035, '#1a1a1a'); break;
    case 'arara': E(-.05, 0, .28, .4, '#1d6fd6'); E(.08, .1, .18, .32, '#ffc72c'); E(.06, -.28, .17, .15, '#1d6fd6'); E(.14, -.26, .08, .08, '#fff'); E(.15, -.27, .03, .03, '#111'); g.fillStyle = '#1a1a1a'; g.beginPath(); g.moveTo(.2 * w, -.32 * h); g.quadraticCurveTo(.42 * w, -.28 * h, .28 * w, -.1 * h); g.lineTo(.18 * w, -.2 * h); g.fill(); break;
    case 'chama': for (const [k, col] of [[1, '#e63946'], [.68, '#ff9f1c'], [.38, '#ffe66d']]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, -.5 * h * k + .12 * h * (1 - k)); g.bezierCurveTo(.5 * w * k, -.05 * h, .42 * w * k, .48 * h, 0, .48 * h); g.bezierCurveTo(-.42 * w * k, .48 * h, -.46 * w * k, .05 * h, -.14 * w * k, -.12 * h); g.quadraticCurveTo(-.05 * w, 0, 0, -.5 * h * k + .12 * h * (1 - k)); g.fill(); } break;
    case 'xadrez': for (let i = 0; i < 10; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? c : c2; g.fillRect((-.5 + i / 10) * w, (-.5 + j / 4) * h, w / 10 + 1, h / 4 + 1); } break;
    case 'turbo': text('TURBO'); break; case 'drift': text('DRIFT BR'); break; case 'oficina': text('OFICINA DO JORGE', '800', .7); break; case 'motors': text('WISETECH MOTORS', '800', .7); break; case 'posto': text('POSTO WISETECH', '800', .7); break;
    case 'sol': g.fillStyle = c; for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * w * .6, Math.sin(a) * h * .6); g.lineTo(Math.cos(a + .2) * w * .6, Math.sin(a + .2) * h * .6); g.fill(); } E(0, 0, .22, .22, c2); E(0, 0, .19, .19, c); break;
    case 'coracao': g.beginPath(); g.moveTo(0, .42 * h); g.bezierCurveTo(-.75 * w, -.1 * h, -.32 * w, -.62 * h, 0, -.2 * h); g.bezierCurveTo(.32 * w, -.62 * h, .75 * w, -.1 * h, 0, .42 * h); g.fill(); break;
    default: P(ICON.raio);
  }
}
const RATIO = { num: 1, txt: 5, turbo: 4, drift: 4.6, oficina: 6, motors: 5.6, posto: 5.4, xadrez: 2.5 };
/** s: { id, zone:'sides'|'hood'|'roof'|'rear', x:-1..1, y:-1..1, s: tamanho, r: graus, c, c2, t } */
function sticker(g, s, both, region, d) {
  const size = (s.s || 1) * 70, w = size * Math.min(3.4, RATIO[s.id] || 1), h = (w / (RATIO[s.id] || 1)), rot = ((s.r || 0) * Math.PI) / 180, put = (x, y, a, fx = 1) => { g.save(); g.translate(x, y); g.rotate(a * fx); drawIcon(g, s, w, h); g.restore(); };
  if (s.zone === 'sides' || !s.zone) both((dir) => put(512 - dir * (s.x || 0) * 380, 150 - (s.y || 0) * 70, rot, dir));
  else if (s.zone === 'rear') region(512, 896, 512, 256, (W, H) => { g.translate(0, 0); put(W / 2 + (s.x || 0) * 170, H * 0.42 - (s.y || 0) * 60, rot); });
  else region(0, 512, 1024, 384, (W, H) => { const cx = s.zone === 'hood' ? 0.8 : 0.45; put(W * cx + (s.y || 0) * 90, H / 2 + (s.x || 0) * 110, rot + Math.PI / 2); });
  void d;
}

export function liveryTexture(canvas) { const t = new THREE.CanvasTexture(canvas); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
/** k: escala do desenho (0,5 = metade do lado, desenhada direto nesse tamanho). */
export const newLiveryCanvas = (k = 1) => { const c = document.createElement('canvas'); c.width = LW * k; c.height = LH * k; if (k !== 1) c.getContext('2d').scale(k, k); return c; };
