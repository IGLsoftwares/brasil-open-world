/**
 * TextureFactory — texturas procedurais geradas em <canvas>.
 * Complementam as texturas reais de public/textures: o calçadão
 * em ondas da orla, a quadra, as placas em português e o mapa normal da água são desenhados
 * aqui.
 */
import * as THREE from 'three';
import { mulberry32 } from '../core/MathUtils.js';
import { SIGNS } from './CityLayout.js';
import { textureScale } from '../render/assets.js';
import { ART, ART_LIT } from './signArt.js';

const FONT = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(c, { repeat = true, srgb = true, anisotropy = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

/** Calçadão em ondas (pedra portuguesa) — identidade visual da orla brasileira. */
function calcadao(aniso) {
  const c = canvas(256, 256);
  const g = c.getContext('2d');
  g.fillStyle = '#f2efe8';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#222';
  for (let band = -1; band < 3; band++) {
    g.beginPath();
    for (let x = 0; x <= 256; x += 4) {
      const y = band * 128 + 64 + Math.sin((x / 256) * Math.PI * 2) * 34;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    for (let x = 256; x >= 0; x -= 4) {
      const y = band * 128 + 64 + 40 + Math.sin((x / 256) * Math.PI * 2) * 34;
      g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
  }
  const rng = mulberry32(3);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(128,128,128,${rng() * 0.25})`;
    g.fillRect(rng() * 256, rng() * 256, 3, 3);
  }
  return toTexture(c, { anisotropy: aniso });
}

function court(aniso) {
  const c = canvas(512, 256);
  const g = c.getContext('2d');
  g.fillStyle = '#e0e6ea';
  g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  g.strokeRect(20, 20, 472, 216);
  g.beginPath(); g.moveTo(256, 20); g.lineTo(256, 236); g.stroke();
  g.beginPath(); g.arc(256, 128, 40, 0, Math.PI * 2); g.stroke();
  g.strokeRect(20, 78, 60, 100);
  g.strokeRect(432, 78, 60, 100);
  const t = toTexture(c, { repeat: false, anisotropy: aniso });
  return t;
}

/** Mapa normal procedural para a superfície da água. */
function waterNormal() {
  const S = 256;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  const h = (x, y) =>
    Math.sin((x / S) * Math.PI * 2 * 3 + Math.sin((y / S) * Math.PI * 2 * 2) * 1.5) * 0.5 +
    Math.sin((y / S) * Math.PI * 2 * 5 + (x / S) * Math.PI * 2) * 0.3 +
    Math.sin(((x + y) / S) * Math.PI * 2 * 7) * 0.2;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = h(x + 1, y) - h(x - 1, y);
      const dy = h(x, y + 1) - h(x, y - 1);
      const nx = -dx * 2, ny = -dy * 2, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      const i = (y * S + x) * 4;
      img.data[i] = ((nx / l) * 0.5 + 0.5) * 255;
      img.data[i + 1] = ((ny / l) * 0.5 + 0.5) * 255;
      img.data[i + 2] = ((nz / l) * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return toTexture(c, { srgb: false });
}

/**
 * Atlas de placas: 2 colunas x 32 linhas de 512x64 px (proporção 8:1).
 * Retorna as texturas e uma função que dá o retângulo UV de uma chave.
 */
/** Lugar de cada placa comum: 64 na parte de cima; as seguintes, embaixo do outdoor e dos pôsteres (ver signArt). */
const EXTRA = [[0, 36], [0, 37], [0, 38], [0, 39], [1, 38], [1, 39]], slot = (i) => (i < 64 ? [i % 2, Math.floor(i / 2)] : EXTRA[i - 64]);
function signAtlas(aniso) {
  const W = 1024, H = 3648, CW = 512, RH = 64, k = textureScale(); // aparelho simples: metade do lado, um quarto da memória
  const c = canvas(W * k, H * k), e = canvas(W * k, H * k);
  const g = c.getContext('2d'), ge = e.getContext('2d', { willReadFrequently: true });
  g.scale(k, k); ge.scale(k, k);
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, W, H);
  const palette = ['#c0392b', '#1e6091', '#2a9d8f', '#e76f51', '#6a4c93', '#264653', '#d62828', '#f77f00', '#118ab2', '#073b4c'];
  SIGNS.list.forEach((s, i) => {
    const [col, row] = slot(i);
    const x = col * CW, y = row * RH;
    let bg = palette[i % palette.length], fg = '#ffffff', glow = true;
    if (s.style === 'street') { bg = '#1b6b3a'; glow = false; }
    if (s.style === 'road') { bg = '#1f5f2f'; }
    if (s.style === 'police') { bg = '#14377d'; }
    if (s.style === 'stone') { bg = '#e6dcc4'; fg = '#4a3f2c'; }
    if (s.style === 'health') { bg = '#0b6a8a'; }
    if (s.style === 'plaque') { bg = '#1b1f22'; fg = '#ffc51f'; }
    if (s.style === 'special') bg = ['#b5179e', '#0077b6', '#e85d04', '#2b9348', '#003566', '#14213d', '#386641', '#6d597a', '#9d0208', '#005f73', '#3a0ca3'][i % 11];
    g.fillStyle = bg;
    g.fillRect(x, y, CW, RH);
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 3;
    g.strokeRect(x + 4, y + 4, CW - 8, RH - 8);
    let size = 40;
    g.font = `800 ${size}px ${FONT}`;
    while (g.measureText(s.text).width > CW - 30 && size > 14) {
      size -= 2;
      g.font = `800 ${size}px ${FONT}`;
    }
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(s.text, x + CW / 2, y + RH / 2 + 2);
    if (glow) {
      ge.font = g.font;
      ge.textAlign = 'center';
      ge.textBaseline = 'middle';
      ge.fillStyle = '#ffffff';
      ge.fillText(s.text, x + CW / 2, y + RH / 2 + 2);
      ge.fillStyle = 'rgba(255,255,255,0.12)';
      ge.fillRect(x, y, CW, RH);
    }
  });
  for (const a of Object.values(ART)) if (a.y >= ART_LIT) { g.save(); g.beginPath(); g.rect(a.x, a.y, a.w, a.h); g.clip(); g.translate(a.x, a.y); a.draw(g); g.restore(); ge.fillStyle = `rgb(${a.glow * 255},${a.glow * 255},${a.glow * 255})`; ge.fillRect(a.x, a.y, a.w, a.h); }
    else { for (const q of [g, ge]) { q.save(); q.beginPath(); q.rect(a.x, a.y, a.w, a.h); q.clip(); q.translate(a.x, a.y); a.draw(q); q.restore(); } ge.fillStyle = `rgba(0,0,0,${1 - a.glow})`; ge.fillRect(a.x, a.y, a.w, a.h); }
  const map = toTexture(c, { repeat: false, anisotropy: aniso });
  map.flipY = true;
  // o que acende é só claro ou escuro: um canal basta (um quarto da memória). Linha 0 da textura = base da imagem
  const w = e.width, h = e.height, px = ge.getImageData(0, 0, w, h).data, one = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) one[(h - 1 - y) * w + x] = px[(y * w + x) * 4];
  const emissive = new THREE.DataTexture(one, w, h, THREE.RedFormat); emissive.minFilter = THREE.LinearMipmapLinearFilter; emissive.magFilter = THREE.LinearFilter; emissive.generateMipmaps = true; emissive.anisotropy = aniso; emissive.unpackAlignment = 1; emissive.needsUpdate = true;
  const uvOf = (key) => {
    const a = ART[key]; if (a) return [(a.x + 1) / W, 1 - (a.y + a.h - 1) / H, (a.x + a.w - 1) / W, 1 - (a.y + 1) / H];
    const [col, row] = slot(SIGNS.index[key] ?? 0);
    const u0 = (col * CW + 2) / W, u1 = ((col + 1) * CW - 2) / W;
    // flipY = true: v=1 é o topo da imagem
    const v1 = 1 - (row * RH + 2) / H, v0 = 1 - ((row + 1) * RH - 2) / H;
    return [u0, v0, u1, v1];
  };
  return { map, emissive, uvOf, litV: 1 - ART_LIT / H }; // litV: dali para baixo o desenho acende na própria cor
}

/** Texturas desenhadas por código que continuam em uso (o resto vem de public/textures). */
export function createTextures(renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return { calcadao: calcadao(aniso), court: court(aniso), waterNormal: waterNormal(), signs: signAtlas(aniso) };
}
