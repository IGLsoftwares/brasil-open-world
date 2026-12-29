/**
 * facadeShader — desenha a fachada inteira no shader, a partir das medidas do prédio:
 * parede com textura real, janelas recuadas com caixilho, vidro que reflete a rua e, atrás do vidro,
 * uma sala em perspectiva (teto, piso, móveis, cortina) com luz própria. Nenhuma sala é geometria:
 * o raio de visão é traçado dentro de uma caixa ("interior mapping").
 *
 * Estilos: 0 torre de vidro, 1 concreto, 2 faixas de vidro, 3 reboco, 4 tijolo, 5 casa, 6 galpão, 7 igreja.
 */
export const FACADE_VERT = /* glsl */ `
attribute vec3 aSize; attribute vec4 aInfo;
varying vec2 vM; varying vec3 vWp; flat out vec4 vInf; flat out vec3 vDim; flat out vec3 vTn; flat out vec3 vNn;`;
export const FACADE_VERT_MAIN = /* glsl */ `
{ vec3 lp = vec3(position.x, position.y, position.z) * aSize; vNn = normal; vTn = vec3(normal.z, 0.0, -normal.x);
  float wid = abs(normal.z) > 0.5 ? aSize.x : aSize.z; vM = normal.y > 0.5 ? lp.xz : vec2(dot(lp, vTn) + wid * 0.5, lp.y);
  float fid = normal.y > 0.5 ? 9.0 : normal.z > 0.5 ? 0.0 : normal.z < -0.5 ? 1.0 : normal.x > 0.5 ? 2.0 : 3.0; vInf = aInfo; vDim = vec3(wid, aSize.y, fid); vWp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; }`;

export const FACADE_FRAG = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray tFacC; uniform sampler2DArray tFacN; uniform vec4 uLit; uniform float uDay; uniform float uNight; uniform float uHour;
varying vec2 vM; varying vec3 vWp; flat in vec4 vInf; flat in vec3 vDim; flat in vec3 vTn; flat in vec3 vNn;
float fh1(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fh1(vec3(i, 1.0)), fh1(vec3(i + vec2(1, 0), 1.0)), f.x), mix(fh1(vec3(i + vec2(0, 1), 1.0)), fh1(vec3(i + vec2(1, 1), 1.0)), f.x), f.y); }
float rectD(vec2 p, vec4 r){ return min(min(p.x - r.x, r.y - p.x), min(p.y - r.z, r.w - p.y)); }
vec3 product(vec2 g, float id){ float h = fh1(vec3(floor(g.x / 3.0), g.y, id)), v = fh1(vec3(g, id + 4.0)); vec3 c = h < 0.3 ? vec3(0.75) : 0.42 + 0.34 * cos(6.2832 * (h * 1.7 + vec3(0.0, 0.36, 0.62))); return c * c * (0.55 + 0.5 * v); }
vec3 roomWall(float h){ return h < 0.2 ? vec3(0.78, 0.74, 0.66) : h < 0.4 ? vec3(0.62, 0.68, 0.70) : h < 0.55 ? vec3(0.70, 0.52, 0.40) : h < 0.7 ? vec3(0.50, 0.60, 0.48) : h < 0.85 ? vec3(0.80, 0.80, 0.78) : vec3(0.40, 0.42, 0.52); }
vec3 roomLamp(float h){ return h < 0.55 ? vec3(1.0, 0.72, 0.42) : h < 0.85 ? vec3(1.0, 0.88, 0.70) : vec3(0.78, 0.90, 1.0); }

/** Sala: o = ponto no vidro, d = direção (z entra no prédio), S = largura, altura e profundidade. kind 0 escritório, 1 moradia, 2 loja. */
vec3 room(vec3 o, vec3 d, vec3 S, float id, float kind, float lit){
  vec3 dd = vec3(abs(d.x) < 1e-3 ? 1e-3 : d.x, abs(d.y) < 1e-3 ? 1e-3 : d.y, max(d.z, 1e-3)); vec3 t3 = (step(vec3(0.0), dd) * S - o) / dd; float t = min(t3.x, min(t3.y, t3.z)); vec3 p = o + dd * t;
  float r1 = fh1(vec3(id, 1.7, 3.1)), r2 = fh1(vec3(id, 5.3, 9.2)), r3 = fh1(vec3(id, 7.9, 2.4)); vec3 lampC = kind > 1.5 ? vec3(1.0, 0.9, 0.76) : roomLamp(r3); vec3 c, emi = vec3(0.0);
  if (t == t3.y) {
    if (dd.y > 0.0) { c = vec3(0.82); vec2 q = abs(fract(p.xz / vec2(2.4, 2.2)) - 0.5); float lp = step(q.x, kind == 1.0 ? 0.09 : 0.3) * step(q.y, 0.09); emi = lampC * lp * lit * 5.0; }
    else { c = r2 < 0.5 ? mix(vec3(0.34, 0.21, 0.12), vec3(0.42, 0.27, 0.16), step(0.5, fract(p.x * 3.3 + floor(p.z * 0.9) * 0.37))) : vec3(0.46, 0.45, 0.43) * (0.92 + 0.08 * step(0.03, min(fract(p.x * 1.6), fract(p.z * 1.6)))); if (kind == 1.0 && abs(p.x - S.x * 0.5) < S.x * 0.28 && abs(p.z - S.z * 0.5) < S.z * 0.22) c = mix(vec3(0.45, 0.14, 0.12), vec3(0.16, 0.24, 0.36), r1); }
  } else if (t == t3.z) {
    c = roomWall(r1); if (kind > 1.5) { float sh = step(fract(p.y / 0.62), 0.1); vec2 g = floor(vec2(p.x / 0.24, p.y / 0.62)); vec3 pr = product(g, id); c = p.y < 2.5 ? mix(pr, vec3(0.5, 0.36, 0.22), sh) : c; }
    else { vec4 fr = vec4(S.x * (0.15 + 0.4 * r2), 0.0, 1.35, 2.05); fr.y = fr.x + 0.9 + r3 * 0.5; float e = rectD(p.xy, fr); if (e > 0.0) c = e < 0.05 ? vec3(0.12) : mix(vec3(0.2, 0.4, 0.55), vec3(0.75, 0.5, 0.2), fnoise(p.xy * 3.0 + id)); if (p.x > S.x - 1.05 && p.x < S.x - 0.2 && p.y < 2.1) c = vec3(0.38, 0.25, 0.15); }
  } else { c = roomWall(r1) * 0.92; if (kind < 0.5 && p.y < 1.9 && p.z > S.z * 0.45) c = mix(vec3(0.3, 0.32, 0.35), vec3(0.62), step(0.06, fract(p.y / 0.46))); }
  // móveis num plano no meio da sala
  float fz = S.z * (0.32 + 0.2 * r2), tf = fz / dd.z; if (tf < t) { vec2 q = (o + dd * tf).xy; float cx = S.x * (0.3 + 0.4 * r1); vec3 fc = vec3(-1.0), fe = vec3(0.0);
    if (kind < 0.5) { float x = mod(q.x, 1.9); if (abs(q.y - 0.73) < 0.03 && x > 0.12 && x < 1.75) fc = vec3(0.55, 0.42, 0.28); else if (q.y < 0.72 && (abs(x - 0.18) < 0.03 || abs(x - 1.7) < 0.03)) fc = vec3(0.2); else if (abs(x - 0.75) < 0.3 && q.y > 0.84 && q.y < 1.2) { fc = vec3(0.04); fe = vec3(0.25, 0.42, 0.6) * lit * step(abs(x - 0.75), 0.27); } else if (abs(x - 1.3) < 0.24 && q.y > 0.45 && q.y < 1.12 && fh1(vec3(floor(q.x / 1.9), id, 4.0)) > 0.35) fc = vec3(0.1, 0.12, 0.16); }
    else if (kind < 1.5) { float x = q.x - cx; if (abs(x) < 0.95 && q.y < (abs(x) > 0.78 ? 0.62 : 0.8)) fc = mix(vec3(0.5, 0.42, 0.34), vec3(0.2, 0.28, 0.32), r3) * (0.75 + 0.25 * step(0.42, q.y)); else if (abs(x - 1.35) < 0.02 && q.y < 1.5) fc = vec3(0.12); else if (abs(x - 1.35) < 0.2 - (q.y - 1.4) * 0.25 && q.y > 1.4 && q.y < 1.75) { fc = vec3(0.8, 0.7, 0.5); fe = lampC * lit * 1.6; } else if (length((q - vec2(cx - 1.4, 0.85)) * vec2(1.0, 0.7)) < 0.32 && fnoise(q * 14.0) > 0.35) fc = vec3(0.10, 0.28, 0.09); }
    else { float x = mod(q.x, 1.5); if (x < 1.1 && q.y < 1.25) { vec2 g = floor(vec2(q.x / 0.18, q.y / 0.31)); fc = fract(q.y / 0.31) < 0.12 ? vec3(0.5) : product(g, id + 2.0) * (0.6 + 0.4 * step(0.14, fract(q.x / 0.18))); } }
    if (fc.x >= 0.0) { c = fc; emi = fe; p = o + dd * tf; } }
  vec3 lc = p - vec3(S.x * 0.5, S.y - 0.25, S.z * 0.5); float sh = 1.0 / (1.0 + dot(lc, lc) * 0.09); float cor = 0.7 + 0.3 * smoothstep(0.0, 0.5, min(min(p.x, S.x - p.x), min(p.y, S.y - p.y)));
  return c * cor * (lampC * lit * sh * 1.35 + vec3(0.9, 0.95, 1.0) * uDay * 0.55 * exp(-p.z * 0.42) + 0.006) + emi;
}

struct Fac { vec3 col; float rough; float metal; float glass; float f0; vec3 tint; vec3 n; vec3 emi; };
Fac facade(vec3 V, vec3 base){
  Fac R; R.metal = 0.0; R.glass = 0.0; R.f0 = 0.05; R.tint = vec3(1.0); R.emi = vec3(0.0); R.n = vec3(0.0, 0.0, 1.0);
  vec2 m = vM; float px = max(length(dFdx(m)), length(dFdy(m))) + 1e-4; float st = floor(vInf.x + 0.5), seed = vInf.y, gH = vInf.z; float W = vDim.x, H = vDim.y;
  if (vDim.z > 8.0) { vec3 tc = texture(tFacC, vec3(m * 0.25, 1.0)).rgb; float dn = fnoise(m * 0.35 + seed); R.col = tc * mix(0.55, 0.95, dn) * (st == 0.0 || st == 2.0 ? 0.7 : 0.9); R.rough = 0.92; return R; }
  bool front = abs(vInf.w - vDim.z) < 0.5; bool ground = m.y < gH;
  // malha da fachada
  float TW = st == 0.0 ? 3.0 : st == 1.0 ? 3.4 : st == 2.0 ? 3.2 : st == 6.0 ? 5.5 : st == 7.0 ? 3.4 : st == 5.0 ? 3.1 : 3.5; float FH = st == 0.0 || st == 1.0 || st == 2.0 ? 3.6 : st == 6.0 || st == 7.0 ? 99.0 : 3.0; float kind = st < 2.5 ? 0.0 : 1.0;
  float y0 = 0.0, fh = H, type = kind; if (ground) { TW = 4.4; fh = gH; type = 2.0; } else { y0 = gH; fh = (H - gH) / max(1.0, floor((H - gH) / FH + 0.5)); }
  float n = max(1.0, floor(W / TW + 0.5)), tw = W / n, c = clamp(floor(m.x / tw), 0.0, n - 1.0), fl = floor((m.y - y0) / fh); vec2 f = vec2(m.x - c * tw, m.y - y0 - fl * fh); float cid = c + fl * 37.0 + vDim.z * 911.0 + seed * 53.0 + (ground ? 5000.0 : 0.0); float rc = fh1(vec3(cid, 2.0, 8.0));
  // abertura: x0, x1, y0, y1
  vec4 r; float rec = 0.2, mul = 0.5, frame = 0.055; vec3 frameC = vec3(0.86); float frameM = 0.0; bool shutter = false, door = false;
  if (ground) { r = vec4(0.28, tw - 0.28, 0.28, gH > 5.5 ? gH - 1.1 : min(3.15, gH - 0.85)); rec = 0.35; frameC = vec3(0.16); frameM = 0.6; float open = step(rc, uHour > 7.5 && uHour < 21.0 ? 0.92 : 0.7); shutter = open < 0.5; if (rc > 0.35 && rc < 0.5) { r.z = 0.02; } mul = 0.333; }
  else if (st == 0.0) { r = vec4(0.035, tw - 0.035, 0.62, fh - 0.035); rec = 0.05; frame = 0.03; mul = 0.5; frameC = vec3(0.5, 0.52, 0.55); frameM = 0.8; }
  else if (st == 1.0) { r = vec4(0.42, tw - 0.42, 0.85, fh - 0.42); rec = 0.42; frameC = vec3(0.2); frameM = 0.5; }
  else if (st == 2.0) { r = vec4(-1.0, tw + 1.0, 1.0, fh - 0.55); rec = 0.12; frameC = vec3(0.25, 0.27, 0.3); frameM = 0.7; }
  else if (st == 6.0) { r = vec4(0.8, tw - 0.8, H - 2.5, H - 1.0); rec = 0.12; frameC = vec3(0.3); if (front && mod(c, 3.0) == 1.0) { r = vec4(0.5, tw - 0.5, 0.0, H < 8.5 ? 2.9 : min(4.4, H - 1.4)); shutter = true; } }
  else if (st == 7.0) { r = vec4(tw * 0.5 - 0.55, tw * 0.5 + 0.55, 3.0, min(6.6, H - 1.6)); rec = 0.3; frameC = vec3(0.35, 0.22, 0.12); if (front && abs(c - floor(n * 0.5)) < 0.5) { r = vec4(tw * 0.5 - 0.95, tw * 0.5 + 0.95, 0.0, 3.3); door = true; } }
  else { bool sac = st < 4.5 && n > 2.5 && mod(c + floor(seed * 3.0), 3.0) < 0.5; r = sac ? vec4(tw * 0.5 - 1.15, tw * 0.5 + 1.15, 0.12, 2.4) : vec4(tw * 0.5 - 0.78, tw * 0.5 + 0.78, 1.02, 2.28); rec = 0.16; if (st == 5.0 && fl < 0.5 && front && abs(c - floor(n * 0.5)) < 0.5) { r = vec4(tw * 0.5 - 0.46, tw * 0.5 + 0.46, 0.0, 2.12); door = true; } if (st == 5.0) frameC = seed < 0.4 ? vec3(0.85) : seed < 0.7 ? vec3(0.30, 0.17, 0.09) : vec3(0.12, 0.3, 0.42); }
  // parede
  float layer = st == 4.0 ? 2.0 : st == 1.0 ? 1.0 : st == 2.0 ? 4.0 : st == 6.0 ? 3.0 : st == 0.0 ? 4.0 : 0.0, sc = st == 4.0 ? 0.42 : st == 6.0 ? 0.5 : 0.33; vec2 wu = m * sc + seed * 7.0; vec3 tc = texture(tFacC, vec3(wu, layer)).rgb, av = textureLod(tFacC, vec3(wu, layer), 9.0).rgb; vec3 tn = texture(tFacN, vec3(wu, layer)).rgb * 2.0 - 1.0;
  vec3 wall = st == 4.0 ? tc * mix(vec3(1.0), base * 1.25, 0.35) : base * clamp(pow(tc / max(av, vec3(0.05)), vec3(1.35)), 0.35, 1.8); float dirt = fnoise(vec2(m.x * 0.9, m.y * 0.12) + seed * 9.0) * 0.6 + fnoise(m * 0.23 + seed) * 0.4; wall *= mix(1.0, 0.72, smoothstep(0.45, 0.9, dirt)) * mix(0.62, 1.0, smoothstep(0.0, 1.1, m.y)); if (st == 5.0 && m.y < 0.75) wall *= vec3(0.55, 0.52, 0.5);
  float drip = ( 1.0 - smoothstep( 0.0, 0.35, abs(f.x - r.x - 0.05) ) ) + ( 1.0 - smoothstep( 0.0, 0.35, abs(f.x - r.y + 0.05) ) ); if (f.y < r.z && st > 2.5 && st < 5.5) wall *= 1.0 - 0.22 * drip * smoothstep(r.z - 1.0, r.z, f.y); if (!ground && st > 0.5 && st < 4.5 && f.y < 0.2) wall *= 1.12 - 0.35 * step(f.y, 0.03);
  { float kn = 1.0 - smoothstep(0.03, 0.11, px), rn = fnoise(vec2(m.x * 2.3 + seed * 31.0, m.y * 0.05)) * 0.65 + fnoise(vec2(m.x * 7.0, m.y * 0.11 + seed)) * 0.35; wall *= 1.0 - 0.36 * smoothstep(0.42, 0.8, rn) * exp((m.y - H) * 0.2); /* escorrido de chuva que desce da platibanda */
    if (!ground && (st == 1.0 || st == 2.0)) { float jd = min(min(f.x, tw - f.x), min(f.y, fh - f.y)), jw = 0.014; wall *= (0.9 + 0.2 * fh1(vec3(c, fl, seed * 9.0))) * (1.0 - 0.55 * ( 1.0 - smoothstep( jw, jw + px, jd ) ) * clamp(0.03 / px, 0.0, 1.0)); } /* placas de concreto: junta escura e tom próprio */
    if (st > 2.5 && st < 5.5 && !ground && !door && kn > 0.0 && f.x > r.x - 0.09 && f.x < r.y + 0.09) { float dy = r.z - f.y; if (dy > 0.0 && dy < 0.08) wall = mix(wall, vec3(0.56, 0.54, 0.50) * (0.7 + 0.6 * tc.g), kn); else if (dy >= 0.08 && dy < 0.3) wall *= 1.0 - 0.42 * kn * (0.3 - dy) / 0.22; float uy = f.y - r.w; if (uy > 0.0 && uy < 0.13 && st < 4.5) wall *= 1.0 + 0.16 * kn; } /* peitoril de pedra com a sombra dele, e verga */
    #ifdef FAC_ROOMS
    if (st == 3.0 || st == 5.0) { wall *= mix(1.0, 1.1, smoothstep(0.6, 0.64, fnoise(m * 0.55 + seed * 17.0))); if (px < 0.03) { float ck = abs(fnoise(m * 0.9 + fnoise(m * 4.0) * 0.5 + seed * 5.0) - 0.5); wall *= 1.0 - 0.4 * ( 1.0 - smoothstep( 0.0, 0.012, ck ) ) * smoothstep(0.5, 0.65, fnoise(m * 0.3 + seed)) * (1.0 - px / 0.03); } } /* remendos de pintura e trincas do reboco */
    #endif
  }
  if (st == 0.0) { wall = base * 0.16; } if (ground) wall = mix(wall, vec3(0.32, 0.31, 0.30) * (0.7 + 0.6 * tc.g), st < 2.5 ? 0.8 : 0.45);
  R.col = wall; R.rough = st == 6.0 ? 0.5 : st == 2.0 ? 0.42 : 0.86; R.metal = st == 6.0 ? 0.35 : st == 2.0 ? 0.35 : 0.0; R.n = normalize(vec3(tn.xy * (st == 2.0 ? 0.3 : 0.9), tn.z)); if (st == 0.0) { R.rough = 0.12; R.glass = 0.75; R.f0 = 0.22; R.tint = base; R.n = vec3(0.0, 0.0, 1.0); }
  // abertura recuada
  float e0 = rectD(f, r); if (st == 7.0) { float ar = (r.y - r.x) * 0.5; vec2 q = f - vec2((r.x + r.y) * 0.5, r.w - ar); if (q.y > 0.0) e0 = ar - length(q); }
  float area = clamp((min(r.y, tw) - max(r.x, 0.0)) * (r.w - r.z) / (tw * fh), 0.0, 1.0); float litP = type > 1.5 ? uLit.z : st == 6.0 ? uLit.w : type < 0.5 ? uLit.x : uLit.y;
  float far = smoothstep(0.35, 1.0, px / min(tw, fh)); vec3 gtint = st == 0.0 ? mix(vec3(0.75), base, 0.55) : vec3(0.92, 0.96, 0.95);
  if (e0 > -px * 0.5 && far < 1.0) {
    vec2 q = f + V.xy * (min(rec / max(V.z, 0.08), 2.0)); float e = rectD(q, r); if (st == 7.0) { float ar = (r.y - r.x) * 0.5; vec2 k = q - vec2((r.x + r.y) * 0.5, r.w - ar); if (k.y > 0.0) e = ar - length(k); }
    if (e < 0.0 && px < 0.2) { R.col = wall * 0.5; R.glass = 0.0; R.rough = 0.9; R.metal = 0.0; }
    else if (shutter) { float s = fract(q.y / 0.11); R.col = vec3(0.46, 0.48, 0.49) * mix(0.75, 1.0, s) * mix(0.75, 1.0, fnoise(q * 1.7 + cid)); if (rc > 0.75 || (st != 6.0 && rc > 0.55)) R.col = mix(R.col, 0.25 + 0.6 * vec3(fh1(vec3(cid, 1.0, 1.0)), fh1(vec3(cid, 2.0, 2.0)), fh1(vec3(cid, 3.0, 3.0))), 0.55 * smoothstep(0.42, 0.6, fnoise(q * vec2(1.4, 2.2) + cid * 3.0))); R.rough = 0.45; R.metal = 0.6; R.glass = 0.0; R.n = normalize(vec3(0.0, (s - 0.5) * 0.9 * (1.0 - smoothstep(0.02, 0.08, px)), 1.0)); }
    else if (door) { float pn = min(abs(fract(q.x / 0.46) - 0.5), abs(fract(q.y / 0.7) - 0.5)); R.col = mix(vec3(0.20, 0.10, 0.05), vec3(0.34, 0.19, 0.10), smoothstep(0.06, 0.1, pn)); R.rough = 0.55; R.glass = 0.0; }
    else {
      float mw = (min(r.y, tw) - max(r.x, 0.0)), gx = st == 2.0 ? fract(q.x / (tw * 0.5)) * tw * 0.5 : mod(q.x - r.x, mw * mul); float md = min(gx, (st == 2.0 ? tw * 0.5 : mw * mul) - gx); float fr = max(1.0 - smoothstep(frame - px, frame + px, st == 2.0 ? min(q.y - r.z, r.w - q.y) : e), 1.0 - smoothstep(frame * 0.6 - px, frame * 0.6 + px, md));
      float span = type == 0.0 ? 2.0 : 1.0, rid = floor(c / span) + fl * 71.0 + vDim.z * 311.0 + seed * 977.0 + (ground ? 3000.0 : 0.0); float lit = step(fh1(vec3(rid, 4.4, 1.2)), litP) * (0.65 + 0.7 * fh1(vec3(rid, 8.1, 6.6))); vec3 lampC = type > 1.5 ? vec3(1.0, 0.9, 0.76) : roomLamp(fh1(vec3(rid, 7.9, 2.4)));
      vec3 flat_ = lampC * lit * 0.55 + vec3(0.12, 0.13, 0.14) * uDay, inn = flat_;
      #ifdef FAC_ROOMS
      float near = 1.0 - smoothstep(0.07, 0.2, px); if (near > 0.0) { vec3 S = vec3(tw * span, fh - 0.12, type > 1.5 ? 6.5 : type > 0.5 ? 4.2 : 5.4); vec3 o = vec3(clamp(q.x, 0.0, tw) + mod(c, span) * tw, clamp(q.y, 0.02, S.y - 0.02), 0.0); vec3 rm = room(o, V, S, rid, type, lit);
        float cur = type > 0.5 && type < 1.5 ? fh1(vec3(rid, c, 6.2)) : type < 0.5 ? fh1(vec3(rid, 3.3, 5.5)) : 0.0; if (type > 0.5 && type < 1.5 && cur > 0.3) { float u = (q.x - r.x) / mw, op = 0.16 + 0.34 * fract(cur * 7.0), a = step(u, op) + step(1.0 - op, u); vec3 cc = mix(vec3(0.86, 0.82, 0.74), vec3(0.62, 0.7, 0.74), fract(cur * 13.0)) * (0.72 + 0.28 * sin(q.x * 46.0)); if (a > 0.0) rm = cc * (lampC * lit * 0.6 + uDay * 0.5 + 0.01); } else if (type < 0.5 && cur > 0.72) { float dy = r.w - q.y, dn = (r.w - r.z) * (0.25 + 0.7 * fract(cur * 11.0)); if (dy < dn) rm = mix(vec3(0.7, 0.7, 0.68), vec3(0.35), step(0.6, fract(q.y / 0.07))) * (lampC * lit * 0.5 + uDay * 0.45 + 0.01); }
        inn = mix(flat_, rm, near); }
      #endif
      R.col = mix(vec3(0.015), frameC, fr); R.rough = mix(0.04, 0.45, fr); R.metal = mix(0.0, frameM, fr); R.glass = 1.0 - fr; R.f0 = st == 0.0 ? 0.3 : st == 2.0 ? 0.2 : type > 1.5 ? 0.05 : 0.08; R.tint = gtint; R.emi = inn * gtint * (1.0 - fr); R.n = vec3((fh1(vec3(cid, 1.1, 2.2)) - 0.5) * 0.02 + (fnoise(q * 0.8 + cid) - 0.5) * 0.02, (fh1(vec3(cid, 3.1, 4.2)) - 0.5) * 0.02, 1.0);
      if (st == 7.0) R.emi *= 0.4 + vec3(fh1(vec3(floor(q * 5.0), 1.0)), fh1(vec3(floor(q * 5.0), 2.0)), fh1(vec3(floor(q * 5.0), 3.0)));
    }
  }
  if (far > 0.0) { R.col = mix(R.col, wall * (1.0 - area), far); R.glass = mix(R.glass, st == 0.0 ? 0.95 : area * 0.9, far); R.rough = mix(R.rough, mix(0.8, 0.1, area), far); R.f0 = mix(R.f0, st == 0.0 ? 0.28 : 0.1, far); R.emi = mix(R.emi, (shutter || door ? 0.0 : 1.0) * area * (roomLamp(rc) * litP * 0.5 + vec3(0.1) * uDay), far); R.tint = mix(R.tint, gtint, far); R.n = normalize(mix(R.n, vec3(0.0, 0.0, 1.0), far)); }
  return R;
}`;
