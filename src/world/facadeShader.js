/**
 * facadeShader — a fachada dos prédios em poucas contas: parede de cor lisa e uma grade de janelas, algumas acesas.
 * Não há textura, sala nem relevo. O tamanho da grade é decidido por prédio no vértice; cada ponto da tela só pergunta
 * "estou dentro de uma janela?". De longe a janela vira a média da parede, para a cidade não cintilar.
 *
 * Estilos: 0 torre de vidro, 1 concreto, 2 faixas de vidro, 3 reboco, 4 tijolo, 5 casa, 6 galpão, 7 igreja.
 */
export const FACADE_VERT = /* glsl */ `
attribute vec3 aSize, aInfo; // medidas; estilo, semente e altura do térreo
uniform vec4 uLit;
varying vec4 vCell; flat out vec4 vWin; flat out vec4 vFac;`;
export const FACADE_VERT_MAIN = /* glsl */ `
{ float st = floor(aInfo.x + 0.5), W = abs(normal.z) > 0.5 ? aSize.x : aSize.z, H = aSize.y, gH = aInfo.z, u = (abs(normal.z) > 0.5 ? position.x * normal.z : -position.z * normal.x) + 0.5, y = position.y * H, side = normal.z > 0.5 ? 0.0 : normal.z < -0.5 ? 1.0 : normal.x > 0.5 ? 2.0 : 3.0;
  float TW = st < 2.5 ? 3.2 : st < 4.5 ? 3.5 : st < 5.5 ? 3.1 : st < 6.5 ? 5.5 : 3.4, FH = st < 2.5 ? 3.6 : st < 5.5 ? 3.0 : 99.0;
  vCell = vec4(u * max(1.0, floor(W / TW + 0.5)), (y - gH) / max(H - gH, 0.01) * max(1.0, floor((H - gH) / FH + 0.5)), u * max(1.0, floor(W / 4.4 + 0.5)), y);
  vWin = st < 0.5 ? vec4(0.03, 0.97, 0.16, 0.98) : st < 1.5 ? vec4(0.14, 0.86, 0.24, 0.86) : st < 2.5 ? vec4(-1.0, 2.0, 0.3, 0.82) : st < 5.5 ? vec4(0.28, 0.72, 0.33, 0.76) : st < 6.5 ? vec4(0.14, 0.86, 0.74, 0.88) : vec4(0.36, 0.64, 0.35, 0.7);
  vFac = vec4(normal.y > 0.5 ? 9.0 : st, aInfo.y * 43.0 + side * 7.3, gH, st < 2.5 ? uLit.x : st > 5.5 && st < 6.5 ? uLit.w : uLit.y); }`;

export const FACADE_FRAG = /* glsl */ `
uniform vec4 uLit; uniform vec3 uSkyT, uSkyH; varying vec4 vCell; flat in vec4 vWin; flat in vec4 vFac;
/** base: cor do prédio. Devolve a parede (com o vidro escuro nas janelas) e, em emi, a luz de dentro ou o céu no vidro. */
vec3 facade(vec3 base, out vec3 emi){
  emi = vec3(0.0); if (vFac.x > 8.5) return base * 0.5; // laje
  bool g = vCell.w < vFac.z; vec2 w = max(fwidth(vCell.xy), 1e-4), c = vCell.xy; vec4 r = vWin; float litP = vFac.w * 0.6;
  if (g) { c = vec2(vCell.z, vCell.w / vFac.z); w = max(vec2(fwidth(vCell.z), fwidth(vCell.w) / vFac.z), 1e-4); r = vec4(0.07, 0.93, 0.08, 0.74); litP = uLit.z * 0.45; }
  vec2 id = floor(c), f = c - id, a = smoothstep(r.xz - w, r.xz + w, f) * (1.0 - smoothstep(r.yw - w, r.yw + w, f)); float far = smoothstep(0.35, 0.95, max(w.x, w.y)), win = mix(a.x * a.y, (min(r.y, 1.0) - max(r.x, 0.0)) * (r.w - r.z), far);
  float h = fract(sin(dot(id, vec2(12.9898, 78.233)) + vFac.y) * 43758.5453), lit = mix(step(h, litP), litP, far); vec3 lamp = fract(h * 17.0) < 0.75 ? vec3(1.0, 0.74, 0.44) : vec3(0.82, 0.9, 1.0);
  vec3 wall = base * (vFac.x < 0.5 ? 0.3 : g ? 0.62 : 1.0) * mix(0.72, 1.0, smoothstep(0.0, 1.4, vCell.w));
  emi = win * (lamp * lit * (g ? 0.32 : 0.24) * (0.6 + 0.6 * fract(h * 7.0)) + mix(uSkyH, uSkyT, 0.3) * (vFac.x < 0.5 ? base * 0.12 + 0.1 : vec3(g ? 0.05 : 0.13))); return wall * (1.0 - win * (g ? 0.62 : 0.86)); // vitrine apagada é porta de aço: menos escura que a janela
}`;
