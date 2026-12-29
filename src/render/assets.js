/**
 * assets — carregamento das texturas reais (Poly Haven, CC0) com cache.
 * pbrSet('piso_posto', [4, 4]) → { map, normalMap, roughnessMap, metalnessMap } para MeshStandardMaterial.
 */
import * as THREE from 'three';

export const TEX_BASE = new URL('../../public/textures/', import.meta.url).href;
const loader = new THREE.TextureLoader(), cache = new Map();
let pending = [];
export function tex(file, { srgb = false, repeat = null, aniso = 8 } = {}) {
  const key = `${file}|${repeat}`; if (cache.has(key)) return cache.get(key);
  let done; const p = new Promise((r) => (done = r)); pending.push(p);
  const t = loader.load(TEX_BASE + file, () => done(true), undefined, () => { console.error(`[Texturas] não carregou: ${file}`); done(false); });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.repeat.set(repeat[0], repeat[1]); cache.set(key, t); return t;
}
export function pbrSet(name, repeat = [1, 1], normal = 1) {
  const r = tex(`${name}_r.webp`, { repeat });
  return { map: tex(`${name}_c.webp`, { srgb: true, repeat }), normalMap: tex(`${name}_n.webp`, { repeat }), normalScale: new THREE.Vector2(normal, normal), roughnessMap: r, metalnessMap: r, roughness: 1, metalness: 1 };
}
/** Espera o que já foi pedido (com limite de tempo para não travar o jogo). */
export const texturesReady = (ms = 15000) => { const p = pending; pending = []; return Promise.race([Promise.all(p), new Promise((r) => setTimeout(r, ms))]); };

/** Pilha de texturas 512² em DataArrayTexture (fachadas e terreno): layers('c' | 'n', nomes). */
export async function layerArray(kind, names, size = 512) {
  const data = new Uint8Array(size * size * 4 * names.length), c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true });
  const imgs = await Promise.all(names.map((n) => new Promise((ok) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => { console.error(`[Texturas] não carregou: l_${n}_${kind}`); ok(null); }; i.src = `${TEX_BASE}l_${n}_${kind}.webp`; })));
  imgs.forEach((im, k) => { if (im) { g.drawImage(im, 0, 0, size, size); data.set(g.getImageData(0, 0, size, size).data, k * size * size * 4); } else data.fill(128, k * size * size * 4, (k + 1) * size * size * 4); });
  const t = new THREE.DataArrayTexture(data, size, size, names.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (kind === 'c') t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
