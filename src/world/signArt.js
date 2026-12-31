/**
 * signArt — desenhos do atlas de placas que não são letreiro comum: outdoor e pôsteres com a assinatura do jogo
 * (Luan Felipe, em parceria com a WiseTech), sobre os carros do jogo e a homenagem a Ayrton Senna no autódromo.
 * Só texto e formas simples; ficam na mesma textura das placas, sem material novo. Da homenagem, só nome, títulos,
 * números e cores: sem fotografia e sem logotipo. A marca da WiseTech vem de wisetechLogo.js.
 */
import { wisetech, wisetechBack } from './wisetechLogo.js';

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
/** Perfil do Fusca, com a frente para a direita; w: comprimento. */
function beetle(g, x, y, w, color, glass) {
  const k = w / 200; g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = color; g.beginPath();
  g.moveTo(8, 62); g.quadraticCurveTo(2, 34, 34, 22); g.quadraticCurveTo(58, 0, 92, 0); g.quadraticCurveTo(122, 1, 134, 26); g.quadraticCurveTo(172, 24, 186, 42); g.quadraticCurveTo(196, 50, 194, 62); g.closePath(); g.fill();
  g.fillStyle = glass; g.beginPath(); g.moveTo(52, 24); g.quadraticCurveTo(66, 7, 86, 6); g.lineTo(86, 24); g.closePath(); g.fill(); g.beginPath(); g.moveTo(91, 6); g.quadraticCurveTo(114, 7, 125, 24); g.lineTo(91, 24); g.closePath(); g.fill();
  wheels(g, [44, 156], 60, 17, color, glass); g.restore();
}
/** Perfil da Kombi, com a frente para a direita; w: comprimento. */
function van(g, x, y, w, color, glass, top = color) {
  const k = w / 200; g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = color; g.beginPath();
  g.moveTo(4, 84); g.lineTo(4, 22); g.quadraticCurveTo(6, 2, 30, 1); g.lineTo(164, 1); g.quadraticCurveTo(184, 2, 190, 34); g.quadraticCurveTo(198, 50, 196, 84); g.closePath(); g.fill();
  g.fillStyle = top; g.beginPath(); g.moveTo(4, 40); g.lineTo(4, 22); g.quadraticCurveTo(6, 2, 30, 1); g.lineTo(164, 1); g.quadraticCurveTo(184, 2, 190, 34); g.lineTo(191, 40); g.closePath(); g.fill();
  g.fillStyle = glass; for (let i = 0; i < 4; i++) g.fillRect(16 + i * 34, 11, 29, 21); g.beginPath(); g.moveTo(154, 11); g.lineTo(169, 11); g.lineTo(183, 32); g.lineTo(154, 32); g.closePath(); g.fill();
  wheels(g, [42, 154], 82, 17, color, glass); g.restore();
}
function wheels(g, xs, y, r, color, dark) { for (const cx of xs) for (const [q, c] of [[r, dark], [r - 3, color], [r - 9, dark]]) { g.fillStyle = c; g.beginPath(); g.arc(cx, y, q, 0, 7); g.fill(); } }
const BR = ['#0c8a43', '#ffcf1a', '#1b3f94'];
/** Faixas nas três cores da homenagem. */
function bands(g, x, y, w, h) { BR.forEach((c, i) => { g.fillStyle = c; g.fillRect(x, y + (i * h) / 3, w, h / 3 + 0.5); }); }
/** Capacete amarelo com faixa verde e azul, de perfil para a direita; w: largura. */
function helmet(g, x, y, w) {
  const k = w / 200; g.save(); g.translate(x, y); g.scale(k, k); g.beginPath();
  g.moveTo(22, 150); g.quadraticCurveTo(-8, 92, 22, 46); g.quadraticCurveTo(56, 0, 112, 4); g.quadraticCurveTo(168, 10, 184, 62); g.lineTo(197, 118); g.quadraticCurveTo(200, 140, 180, 146); g.quadraticCurveTo(150, 152, 132, 172); g.quadraticCurveTo(76, 184, 34, 170); g.closePath();
  g.fillStyle = BR[1]; g.fill(); g.save(); g.clip(); g.fillStyle = BR[0]; g.fillRect(0, 46, 200, 17); g.fillStyle = BR[2]; g.fillRect(0, 122, 200, 17); g.restore();
  g.fillStyle = INK; g.beginPath(); g.moveTo(190, 66); g.lineTo(112, 64); g.quadraticCurveTo(98, 66, 100, 86); g.lineTo(104, 112); g.lineTo(196, 116); g.closePath(); g.fill(); g.fillStyle = '#3d4a57'; g.beginPath(); g.moveTo(186, 72); g.lineTo(118, 70); g.lineTo(119, 80); g.lineTo(189, 84); g.closePath(); g.fill();
  g.restore();
}
/** Texto de baixo para cima, para as flâmulas dos postes. */
function rise(g, t, cx, cy, size, color, max) { g.save(); g.translate(cx, cy); g.rotate(-Math.PI / 2); g.textBaseline = 'middle'; line(g, t, 0, size * 0.34, size, color, { max }); g.restore(); }
function checker(g, x, y, s, cols, rows, color) { g.fillStyle = color; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if ((i + j) % 2) g.fillRect(x + i * s, y + j * s, s, s); }

/** Desenhos a partir desta linha do atlas acendem por igual, na própria cor (como um outdoor com refletor); os de cima, só nas letras. */
export const ART_LIT = 2560;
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
    g.fillStyle = INK; g.fillRect(0, 0, 256, 384); line(g, 'DRAGÓDROMO', 128, 52, 48, WHITE, { max: 226 }); line(g, 'WISETECH', 128, 82, 28, YEL, { weight: 700 });
    ['#ffb52b', '#ffb52b', '#ffb52b', '#3ddc6a'].forEach((c, i) => { for (const s of [-1, 1]) { g.fillStyle = c; g.beginPath(); g.arc(128 + s * 26, 112 + i * 34, 13, 0, 7); g.fill(); } }); g.fillStyle = '#5a6165'; g.fillRect(126, 96, 4, 136);
    line(g, '402 m', 128, 286, 58, WHITE); g.fillStyle = YEL; g.fillRect(0, 306, 256, 78); line(g, 'UMA CRIAÇÃO DE', 128, 330, 22, INK, { weight: 700 }); line(g, 'LUAN + WISETECH', 128, 366, 38, INK, { max: 230 });
  } },
  // --- homenagem, autoria, parceria e carros: outdoors (2:1), pôsteres (2:3) e flâmulas dos postes (4:9)
  SENNA_OUTDOOR: { x: 0, y: 2560, w: 512, h: 256, glow: 0.5, draw(g) {
    g.fillStyle = INK; g.fillRect(0, 0, 512, 256); bands(g, 0, 0, 512, 21); helmet(g, 18, 42, 162);
    line(g, 'AYRTON', 346, 76, 50, YEL, { weight: 700 }); line(g, 'SENNA', 346, 174, 122, WHITE, { max: 300 }); bands(g, 0, 199, 512, 4);
    g.fillStyle = BR[1]; g.fillRect(0, 202, 512, 54); line(g, 'TRICAMPEÃO MUNDIAL  1988 • 1990 • 1991', 256, 241, 38, INK, { max: 488 });
  } },
  LUAN_OUTDOOR: { x: 512, y: 2560, w: 512, h: 256, glow: 0.5, draw(g) {
    g.fillStyle = YEL; g.fillRect(0, 0, 512, 256); checker(g, 0, 0, 16, 32, 1, INK); line(g, 'LUAN FELIPE', 256, 112, 104, INK, { max: 476 }); line(g, 'CRIADOR DO BRASIL RACING WORLD', 256, 152, 38, INK, { weight: 700, max: 476 });
    g.fillStyle = INK; g.fillRect(0, 176, 512, 80); coupe(g, 22, 190, 150, YEL, INK); line(g, 'EM PARCERIA COM A', 276, 225, 27, WHITE, { weight: 700 }); wisetech(g, 384, 184, 100);
  } },
  WT_OUTDOOR: { x: 0, y: 2816, w: 512, h: 256, glow: 0.5, draw(g) { wisetechBack(g, 512, 256); wisetech(g, 92, 22, 328); } },
  CARROS_OUTDOOR: { x: 512, y: 2816, w: 512, h: 256, glow: 0.5, draw(g) {
    g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#b6281f'; g.fillRect(0, 194, 512, 62); line(g, 'DO FUSCA AO JESKO', 256, 78, 82, INK, { max: 480 }); g.fillStyle = INK; g.fillRect(0, 176, 512, 4);
    beetle(g, 20, 122, 140, INK, '#e9e4d6'); van(g, 180, 104, 146, '#b6281f', '#e9e4d6', INK); coupe(g, 344, 132, 150, INK, '#e9e4d6'); line(g, 'ESCOLHA O SEU NA CONCESSIONÁRIA', 256, 238, 40, WHITE, { weight: 700, max: 480 });
  } },
  SENNA_POSTER: { x: 0, y: 3072, w: 172, h: 256, glow: 0.42, draw(g) {
    g.fillStyle = INK; g.fillRect(0, 0, 172, 256); bands(g, 0, 0, 172, 15); helmet(g, 26, 28, 120); line(g, 'SENNA', 86, 192, 64, WHITE, { max: 156 });
    g.fillStyle = BR[1]; g.fillRect(0, 204, 172, 52); line(g, 'TRICAMPEÃO MUNDIAL', 86, 226, 20, INK, { weight: 700, max: 158 }); line(g, '1988 • 1990 • 1991', 86, 248, 22, INK, { max: 158 });
  } },
  LUAN_POSTER: { x: 172, y: 3072, w: 172, h: 256, glow: 0.42, draw(g) {
    g.fillStyle = YEL; g.fillRect(0, 0, 172, 256); checker(g, 0, 0, 10.75, 16, 1, INK); coupe(g, 14, 32, 144, INK, YEL); line(g, 'LUAN', 86, 134, 72, INK, { max: 152 }); line(g, 'FELIPE', 86, 184, 56, INK, { max: 152 });
    g.fillStyle = INK; g.fillRect(0, 204, 172, 52); line(g, 'CRIADOR DO JOGO', 86, 226, 21, WHITE, { weight: 700, max: 156 }); wisetech(g, 47, 234, 78, YEL, 'nome');
  } },
  CLASSICOS_POSTER: { x: 344, y: 3072, w: 172, h: 256, glow: 0.42, draw(g) {
    g.fillStyle = '#1f5f5b'; g.fillRect(0, 0, 172, 256); line(g, 'CLÁSSICOS', 86, 40, 40, '#efe6cf', { max: 154 }); van(g, 22, 58, 128, '#c8452f', '#1f5f5b', '#efe6cf'); beetle(g, 22, 142, 128, '#efe6cf', '#1f5f5b');
    g.fillStyle = '#efe6cf'; g.fillRect(0, 208, 172, 48); line(g, 'FUSCA E KOMBI', 86, 241, 32, '#1f5f5b', { max: 154 });
  } },
  VELOZES_POSTER: { x: 516, y: 3072, w: 172, h: 256, glow: 0.42, draw(g) {
    g.fillStyle = '#8f1d18'; g.fillRect(0, 0, 172, 256); for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,255,255,0.09)'; g.fillRect(0, 70 + i * 21, 60 + ((i * 53) % 90), 5); } line(g, 'VELOZES', 86, 44, 50, WHITE, { max: 154 }); coupe(g, 18, 66, 140, YEL, '#8f1d18'); coupe(g, 18, 132, 140, WHITE, '#8f1d18');
    g.fillStyle = INK; g.fillRect(0, 196, 172, 60); line(g, 'GARAGEM', 86, 221, 25, WHITE, { weight: 700, max: 154 }); line(g, 'BRASIL RACING WORLD', 86, 246, 24, YEL, { max: 154 });
  } },
  SENNA_FLAG: { x: 688, y: 3072, w: 112, h: 256, glow: 0.42, draw(g) { g.fillStyle = BR[1]; g.fillRect(0, 0, 112, 256); g.fillStyle = INK; g.fillRect(0, 0, 112, 90); bands(g, 0, 244, 112, 12); helmet(g, 20, 12, 72); rise(g, 'SENNA', 56, 166, 74, INK, 146); } },
  WT_FLAG: { x: 800, y: 3072, w: 112, h: 256, glow: 0.42, draw(g) { wisetechBack(g, 112, 256); wisetech(g, 10, 14, 92, '#f3f4f5', 'simbolo'); g.save(); g.translate(39, 247); g.rotate(-Math.PI / 2); wisetech(g, 0, 0, 180, '#f3f4f5', 'nome'); g.restore(); } },
  LUAN_FLAG: { x: 912, y: 3072, w: 112, h: 256, glow: 0.42, draw(g) { g.fillStyle = INK; g.fillRect(0, 0, 112, 256); checker(g, 0, 0, 14, 8, 1, YEL); checker(g, 0, 242, 14, 8, 1, YEL); rise(g, 'LUAN FELIPE', 56, 128, 66, YEL, 212); } },
  WT_POSTER: { x: 0, y: 3392, w: 172, h: 256, glow: 0.42, draw(g) { wisetechBack(g, 172, 256); wisetech(g, 17, 62, 138); g.fillStyle = YEL; g.fillRect(17, 184, 138, 2); line(g, 'PARCEIRA DO', 86, 210, 20, YEL, { weight: 700, max: 138 }); line(g, 'BRASIL RACING WORLD', 86, 232, 22, YEL, { weight: 700, max: 138 }); } },
  // concessionária: letreiro do pórtico (16:3) e totem da calçada (7:16)
  MOTORS_SIGN: { x: 512, y: 3392, w: 512, h: 96, glow: 0.62, draw(g) { g.fillStyle = '#101214'; g.fillRect(0, 0, 512, 96); wisetech(g, 14, 20, 130, WHITE, 'simbolo'); line(g, 'WISETECH MOTORS', 326, 64, 58, WHITE, { weight: 700, max: 338 }); g.fillStyle = '#c9a45c'; g.fillRect(158, 78, 336, 2); } },
  MOTORS_TOTEM: { x: 172, y: 3392, w: 112, h: 256, glow: 0.62, draw(g) { g.fillStyle = '#101214'; g.fillRect(0, 0, 112, 256); wisetech(g, 12, 16, 88, WHITE, 'simbolo'); g.fillStyle = '#c9a45c'; g.fillRect(12, 64, 88, 2); rise(g, 'WISETECH MOTORS', 56, 160, 44, WHITE, 172); } },
  // letreiros compridos (8:1): placa do S do Senna e a do pedestal
  SENNA_S: { x: 0, y: 3328, w: 512, h: 64, glow: 0.5, draw(g) { g.fillStyle = BR[1]; g.fillRect(0, 0, 512, 64); bands(g, 0, 0, 74, 64); bands(g, 438, 0, 74, 64); line(g, 'S DO SENNA', 256, 51, 56, INK, { max: 350 }); } },
  SENNA_PLACA: { x: 512, y: 3328, w: 512, h: 64, glow: 0.5, draw(g) { g.fillStyle = INK; g.fillRect(0, 0, 512, 64); bands(g, 0, 56, 512, 8); line(g, 'AYRTON SENNA  •  1960 – 1994', 256, 43, 44, WHITE, { max: 484 }); } },
};
