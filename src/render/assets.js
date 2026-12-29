/**
 * assets — texturas reais (Poly Haven, CC0) carregadas conforme a necessidade.
 *
 * pbrSet('piso_posto', [4, 4]) → { map, normalMap, roughnessMap, metalnessMap } para MeshStandardMaterial.
 *
 * Cada arquivo é baixado uma vez e fica guardado comprimido (uns 50 a 200 KB). Na memória de vídeo entra só o tamanho
 * que dá para ver: `MINI` enquanto o lugar está longe, `MID` a média distância e o tamanho cheio de perto. Quem decide
 * é `streamTextures`, chamado pelo WorldCull com a distância de cada textura. A troca é feita uma por vez e a imagem é
 * decodificada fora da linha principal, para não dar engasgo.
 */
import * as THREE from 'three';

export const TEX_BASE = new URL('../../public/textures/', import.meta.url).href;
const cache = new Map(), files = new Map(), layers = [];
let pending = [], scale = 1, waiting = [];
/** Texturas de lugares longe do início (autódromo, oficina, estofado): só começam a baixar depois que o menu abriu. */
const LATER = /^(pista|piso_oficina|couro|chapa|porta_aco)_/;
export function loadLater() { const L = waiting; waiting = null; for (const go of L || []) go(); }

/** Lado original de cada arquivo, para pedir a redução certa já na primeira decodificação. */
const sideOf = (f) => (/^(asfalto|calcada|pista|piso_oficina)_[cn]/.test(f) ? 1024 : /^(couro|chapa|porta_aco|telha|telha_metal)_r/.test(f) ? 256 : 512);
const MINI = 64, MID = 256, NEAR = 90, FAR = 280, COLD = 12; // tamanhos em pixels; distâncias em metros; segundos sem uso até encolher
/** Aparelho simples usa no máximo metade do lado: um quarto da memória de vídeo. */
export function setTextureScale(k) { scale = k; }
export const textureScale = () => scale;
/** O jogador subiu a qualidade: as camadas voltam ao tamanho cheio (as demais texturas se ajustam sozinhas). */
export function refineTextures() {
  if (scale === 1) return; scale = 1;
  for (const l of layers.splice(0)) fillLayers(l.kind, l.names, 512).then((data) => { l.t.dispose(); l.t.image = { data, width: 512, height: 512, depth: l.names.length }; l.t.needsUpdate = true; });
}

// ------------------------------------------------------------------ baixar e decodificar
const fetchFile = (file) => { let p = files.get(file); if (!p) files.set(file, (p = fetch(TEX_BASE + file).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.blob(); }))); return p; };
const byImage = (src) => new Promise((ok, no) => { const u = typeof src === 'string' ? src : URL.createObjectURL(src), end = (f, v) => { if (u !== src) URL.revokeObjectURL(u); f(v); }, i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => end(ok, i); i.onerror = () => end(no, new Error('imagem inválida')); i.src = u; });
/** O navegador sabe decodificar, virar e reduzir fora da linha principal? (conferido com uma imagem de 1×2 pixels) */
let bitmaps = null;
const canBitmap = () => (bitmaps ||= (async () => {
  try {
    const c = document.createElement('canvas'); c.width = 1; c.height = 2; const g = c.getContext('2d'); g.fillStyle = '#f00'; g.fillRect(0, 0, 1, 1); g.fillStyle = '#00f'; g.fillRect(0, 1, 1, 1);
    const b = await createImageBitmap(await new Promise((r) => c.toBlob(r)), { imageOrientation: 'flipY', resizeWidth: 1, resizeHeight: 2, premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); g.drawImage(b, 0, 0); return g.getImageData(0, 0, 1, 1).data[2] > 200;
  } catch { return false; }
})());
/** Imagem do arquivo com no máximo `size` pixels de lado, pronta para enviar. */
async function decode(file, size) {
  const blob = await fetchFile(file).catch(() => TEX_BASE + file); // página que não permite `fetch`: a imagem vem pelo endereço
  if (typeof blob !== 'string' && (await canBitmap())) {
    return { image: await createImageBitmap(blob, { imageOrientation: 'flipY', resizeWidth: size, resizeHeight: size, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), flip: false };
  }
  const im = await byImage(blob); if (im.width <= size) return { image: im, flip: true };
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); return { image: c, flip: true };
}
/** Põe a textura no tamanho pedido. Mudar de tamanho exige soltar a antiga da memória de vídeo. */
async function resize(t, size) {
  const s = t.userData.stream; s.busy = true;
  try { const { image, flip } = await decode(s.file, size); t.dispose(); t.image?.close?.(); t.image = image; t.flipY = flip; t.needsUpdate = true; s.size = size; } catch (e) { console.error(`[Texturas] não carregou: ${s.file}`); s.failed = true; }
  s.busy = false; s.cold = 0; if (s.held && !s.failed && s.size < full(s)) await resize(t, full(s));
}

export function tex(file, { srgb = false, repeat = null, aniso = 8 } = {}) {
  const key = `${file}|${repeat}`; if (cache.has(key)) return cache.get(key);
  const t = new THREE.Texture(), s = (t.userData.stream = { file, side: sideOf(file), size: 0, busy: true, failed: false, near: null, held: 0, cold: 0 }), later = waiting && LATER.test(file), start = () => resize(t, Math.min(full(s), later ? MINI : MID));
  t.onUpdate = () => { if (t.image.close) t.image.close(); }; // já está na placa de vídeo: a cópia sai da memória do aparelho
  if (later) waiting.push(start); else pending.push(start());
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.repeat.set(repeat[0], repeat[1]); cache.set(key, t); return t;
}
export function pbrSet(name, repeat = [1, 1], normal = 1) {
  const r = tex(`${name}_r.webp`, { repeat });
  return { map: tex(`${name}_c.webp`, { srgb: true, repeat }), normalMap: tex(`${name}_n.webp`, { repeat }), normalScale: new THREE.Vector2(normal, normal), roughnessMap: r, metalnessMap: r, roughness: 1, metalness: 1 };
}
/** Texturas com tamanho variável de um material (as dos mapas comuns e as que o material declara em `userData.tex`). */
export function streamed(mat, out = []) { for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, ...(mat.userData.tex || [])]) if (t?.userData.stream && !out.includes(t)) out.push(t); return out; }
/** Segura (ou solta) no tamanho cheio as texturas de um grupo de objetos: a vitrine, por exemplo, que não tem distância. */
export function holdTextures(root, on) { const L = []; root.traverse((o) => { if (o.material && !Array.isArray(o.material)) streamed(o.material, L); }); for (const t of L) { const s = t.userData.stream; s.held = Math.max(0, s.held + (on ? 1 : -1)); s.near ??= Infinity; if (on && !s.busy && s.size && s.size < full(s)) resize(t, full(s)); } }

const full = (s) => (scale < 1 ? s.side >> 1 : s.side), want = (s) => Math.min(full(s), s.held || s.near === null || s.near < NEAR ? 4096 : s.near < FAR ? MID : MINI);
let working = 0;
/** Ajusta o tamanho das texturas à distância em `stream.near` (metros; `null` = ninguém controla, fica no tamanho cheio). dt: tempo desde a última chamada. Sobe uma por vez; desce depois de um tempo sem uso. */
export function streamTextures(dt) {
  let best = null, gain = 0, shrink = null;
  for (const t of cache.values()) {
    const s = t.userData.stream; if (s.busy || s.failed || !s.size) continue; const w = want(s);
    if (w > s.size) { const g = 2000 - Math.min(1000, s.near) - s.size; if (g > gain) { gain = g; best = t; } s.cold = 0; } else if (w < s.size) { s.cold += dt; if (s.cold > COLD) shrink = t; } else s.cold = 0;
  }
  const go = best || shrink; if (!go || working > 1) return; working++; resize(go, want(go.userData.stream)).finally(() => working--);
}
/** A placa de vídeo perdeu as texturas: um ponto cinza segura o lugar até elas serem lidas de novo dos arquivos. */
export function dropTextures() { const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 1, 1); for (const t of cache.values()) if (t.userData.stream.size) { t.image = c; t.needsUpdate = true; } }
export function reloadTextures() { for (const t of cache.values()) { const s = t.userData.stream; if (s.size && !s.busy) resize(t, s.size); } }
export const textureStats = () => { let mb = 0, cheias = 0, n = 0; for (const t of cache.values()) { const s = t.userData.stream; if (!s.size) continue; n++; mb += (s.size * s.size * 4 * 1.33) / 1048576; if (s.size > MID) cheias++; } return { n, cheias, mb }; };

/** Espera o que já foi pedido (com limite de tempo para não travar o jogo). */
export const texturesReady = (ms = 15000) => { const p = pending; pending = []; return Promise.race([Promise.all(p), new Promise((r) => setTimeout(r, ms))]); };

/** Pilha de texturas 512² em DataArrayTexture (fachadas e terreno): layers('c' | 'n', nomes). */
async function fillLayers(kind, names, size) {
  const data = new Uint8Array(size * size * 4 * names.length), c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true });
  const imgs = await Promise.all(names.map((n) => fetchFile(`l_${n}_${kind}.webp`).catch(() => `${TEX_BASE}l_${n}_${kind}.webp`).then(byImage).catch(() => { console.error(`[Texturas] não carregou: l_${n}_${kind}`); return null; })));
  imgs.forEach((im, k) => { if (im) { g.drawImage(im, 0, 0, size, size); data.set(g.getImageData(0, 0, size, size).data, k * size * size * 4); } else data.fill(128, k * size * size * 4, (k + 1) * size * size * 4); });
  return data;
}
export async function layerArray(kind, names) {
  const half = scale < 1, size = half ? 256 : 512, data = await fillLayers(kind, names, size);
  const t = new THREE.DataArrayTexture(data, size, size, names.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (kind === 'c') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; if (half) layers.push({ t, kind, names }); return t;
}
