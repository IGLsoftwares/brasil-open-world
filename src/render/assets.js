/**
 * assets — carregamento das texturas reais (Poly Haven, CC0) com cache.
 * pbrSet('piso_posto', [4, 4]) → { map, normalMap, roughnessMap, metalnessMap } para MeshStandardMaterial.
 */
import * as THREE from 'three';

export const TEX_BASE = new URL('../../public/textures/', import.meta.url).href;
const loader = new THREE.TextureLoader(), cache = new Map();
let pending = [], scale = 1, waiting = []; const layers = [];
/** Texturas de lugares longe do início (autódromo, oficina, estofado): só começam a baixar depois que o menu abriu. */
const LATER = /^(pista|piso_oficina|couro|chapa|porta_aco)_/;
export function loadLater() { const L = waiting; waiting = null; for (const go of L || []) go(); }
/** Aparelho simples guarda as texturas na metade do lado: um quarto da memória de vídeo. Vale para o que for carregado depois. */
export function setTextureScale(k) { scale = k; }
const shrink = (im) => { const c = document.createElement('canvas'); c.width = Math.max(4, im.width >> 1); c.height = Math.max(4, im.height >> 1); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); return c; };
/** O jogador subiu a qualidade: recarrega em tamanho cheio o que estava pela metade. */
export function refineTextures() { if (scale === 1) return; scale = 1; for (const t of cache.values()) if (t.userData.half) loader.load(t.userData.half, (n) => { t.dispose(); t.image = n.image; t.userData.half = null; t.needsUpdate = true; }); for (const l of layers.splice(0)) fillLayers(l.kind, l.names, 512).then((data) => { l.t.dispose(); l.t.image = { data, width: 512, height: 512, depth: l.names.length }; l.t.needsUpdate = true; }); }
export function tex(file, { srgb = false, repeat = null, aniso = 8 } = {}) {
  const key = `${file}|${repeat}`; if (cache.has(key)) return cache.get(key);
  let done; const later = waiting && LATER.test(file); if (!later) pending.push(new Promise((r) => (done = r))); else done = () => {};
  const half = scale < 1, t = new THREE.Texture(), start = () => loader.load(TEX_BASE + file, (n) => { t.image = n.image; t.needsUpdate = true; if (half) { t.image = shrink(t.image); t.userData.half = TEX_BASE + file; if (scale === 1) { scale = 0.5; refineTextures(); } } done(true); }, undefined, () => { console.error(`[Texturas] não carregou: ${file}`); done(false); }); if (later) waiting.push(start); else start();
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.repeat.set(repeat[0], repeat[1]); cache.set(key, t); return t;
}
export function pbrSet(name, repeat = [1, 1], normal = 1) {
  const r = tex(`${name}_r.webp`, { repeat });
  return { map: tex(`${name}_c.webp`, { srgb: true, repeat }), normalMap: tex(`${name}_n.webp`, { repeat }), normalScale: new THREE.Vector2(normal, normal), roughnessMap: r, metalnessMap: r, roughness: 1, metalness: 1 };
}
/** Espera o que já foi pedido (com limite de tempo para não travar o jogo). */
export const texturesReady = (ms = 15000) => { const p = pending; pending = []; return Promise.race([Promise.all(p), new Promise((r) => setTimeout(r, ms))]); };

/** Pilha de texturas 512² em DataArrayTexture (fachadas e terreno): layers('c' | 'n', nomes). */
async function fillLayers(kind, names, size) {
  const data = new Uint8Array(size * size * 4 * names.length), c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true });
  const imgs = await Promise.all(names.map((n) => new Promise((ok) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => { console.error(`[Texturas] não carregou: l_${n}_${kind}`); ok(null); }; i.src = `${TEX_BASE}l_${n}_${kind}.webp`; })));
  imgs.forEach((im, k) => { if (im) { g.drawImage(im, 0, 0, size, size); data.set(g.getImageData(0, 0, size, size).data, k * size * size * 4); } else data.fill(128, k * size * size * 4, (k + 1) * size * size * 4); });
  return data;
}
export async function layerArray(kind, names) {
  const half = scale < 1, size = half ? 256 : 512, data = await fillLayers(kind, names, size);
  const t = new THREE.DataArrayTexture(data, size, size, names.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (kind === 'c') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; if (half) layers.push({ t, kind, names }); return t;
}
