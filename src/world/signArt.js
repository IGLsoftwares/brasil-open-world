/**
 * signArt — desenhos do atlas de placas que não são letreiro comum: outdoor e pôsteres com a assinatura do jogo
 * (Luan, em parceria com a WiseTech). Só texto e formas simples; ficam na mesma textura das placas, sem material novo.
 */
const F = '"Barlow Condensed", "Arial Narrow", "Roboto Condensed", Arial, sans-serif', YEL = '#ffc51f', INK = '#14181b', WHITE = '#f4f2ec';

/** Texto de uma linha, encolhido até caber em `max`. */
function line(g, t, x, y, size, color, { max = 1e9, align = 'center', weight = 800 } = {}) {
  g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillStyle = color;
  do { g.font = `${weight} ${size}px ${F}`; size -= 1; } while (g.measureText(t).width > max && size > 8);
  g.fillText(t, x, y);
}
/** Perfil de um cupê, com a frente para a direita; w: comprimento. */
function coupe(g, x, y, w, color, glass) {
  const k = w / 200; g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = color; g.beginPath();
  g.moveTo(2, 40); g.lineTo(4, 24); g.quadraticCurveTo(22, 18, 40, 17); g.quadraticCurveTo(68, 0, 96, 0); g.quadraticCurveTo(122, 1, 142, 18); g.quadraticCurveTo(178, 21, 194, 30); g.lineTo(198, 42); g.lineTo(196, 48); g.lineTo(4, 48); g.closePath(); g.fill();
  g.fillRect(0, 10, 26, 4); g.fillRect(12, 12, 4, 10); // aerofólio
  g.fillStyle = glass; g.beginPath(); g.moveTo(54, 17); g.quadraticCurveTo(74, 5, 94, 5); g.lineTo(94, 17); g.closePath(); g.fill(); g.beginPath(); g.moveTo(98, 5); g.quadraticCurveTo(116, 6, 130, 17); g.lineTo(98, 17); g.closePath(); g.fill();
  for (const cx of [40, 158]) { g.fillStyle = glass; g.beginPath(); g.arc(cx, 47, 17.5, 0, 7); g.fill(); g.fillStyle = color; g.beginPath(); g.arc(cx, 47, 14.5, 0, 7); g.fill(); g.fillStyle = glass; g.beginPath(); g.arc(cx, 47, 8, 0, 7); g.fill(); }
  g.restore();
}
function checker(g, x, y, s, cols, rows, color) { g.fillStyle = color; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if ((i + j) % 2) g.fillRect(x + i * s, y + j * s, s, s); }

/** Área de cada desenho no atlas (pontos) e quanto ele acende à noite (0 a 1). */
export const ART = {
  DEV_OUTDOOR: { x: 0, y: 2048, w: 512, h: 256, glow: 0.3, draw(g) {
    g.fillStyle = INK; g.fillRect(0, 0, 512, 256); checker(g, 0, 0, 16, 32, 1, YEL); coupe(g, 292, 52, 200, YEL, INK);
    line(g, 'LUAN', 24, 118, 124, WHITE, { align: 'left' }); line(g, 'DESENVOLVEDOR DO JOGO', 256, 170, 48, YEL, { weight: 700, max: 464 });
    g.fillStyle = YEL; g.fillRect(0, 184, 512, 72); line(g, 'EM PARCERIA COM A WISETECH', 256, 236, 50, INK, { max: 470 });
  } },
  DEV_POSTER: { x: 512, y: 2048, w: 256, h: 384, glow: 0.22, draw(g) {
    g.fillStyle = YEL; g.fillRect(0, 0, 256, 384); g.fillStyle = INK; g.fillRect(0, 306, 256, 78);
    line(g, 'BRASIL RACING WORLD', 128, 44, 36, INK, { max: 226 }); g.fillRect(15, 56, 226, 3); coupe(g, 20, 88, 216, INK, YEL);
    line(g, 'LUAN', 128, 252, 124, INK, { max: 226 }); line(g, 'CRIADOR DO JOGO', 128, 288, 32, INK, { weight: 700, max: 226 });
    line(g, 'EM PARCERIA COM A', 128, 332, 22, WHITE, { weight: 700 }); line(g, 'WISETECH', 128, 370, 42, YEL, { max: 226 });
  } },
  DRAG_POSTER: { x: 768, y: 2048, w: 256, h: 384, glow: 0.22, draw(g) {
    g.fillStyle = INK; g.fillRect(0, 0, 256, 384); line(g, 'DRAGÓDROMO', 128, 52, 48, WHITE, { max: 226 }); line(g, 'NOVA AURORA', 128, 82, 28, YEL, { weight: 700 });
    ['#ffb52b', '#ffb52b', '#ffb52b', '#3ddc6a'].forEach((c, i) => { for (const s of [-1, 1]) { g.fillStyle = c; g.beginPath(); g.arc(128 + s * 26, 112 + i * 34, 13, 0, 7); g.fill(); } }); g.fillStyle = '#5a6165'; g.fillRect(126, 96, 4, 136);
    line(g, '402 m', 128, 286, 58, WHITE); g.fillStyle = YEL; g.fillRect(0, 306, 256, 78); line(g, 'UMA CRIAÇÃO DE', 128, 330, 22, INK, { weight: 700 }); line(g, 'LUAN + WISETECH', 128, 366, 38, INK, { max: 230 });
  } },
};
