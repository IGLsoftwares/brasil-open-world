/**
 * Device — descobre o que o aparelho aguenta e escolhe a qualidade inicial.
 *
 * O navegador informa pouco de propósito (privacidade): nome da placa de vídeo (nem sempre), núcleos e memória
 * aproximada. Por isso a escolha aqui é só o ponto de partida; quem acerta o resto é o ajuste automático, que mede
 * o jogo rodando (ver Performance.js).
 */
export const DEVICE = { mobile: false, gpu: '', cores: 0, memory: 0, maxTexture: 0, software: false, webgpu: false, compressed: [], quality: 'media', why: '' };

const num = (re, s) => { const m = re.exec(s); return m ? Number(m[1]) : 0; };

/** Placa dedicada ou integrada de computador → qualidade. */
function desktop(g) {
  if (/apple m\d/.test(g)) return ['alta', 'Apple M'];
  const rtx = num(/rtx\s*(?:a)?(\d{4})/, g), gtx = num(/gtx\s*(\d{3,4})/, g), rx = num(/rx\s*(\d{3,4})/, g), arc = /arc/.test(g) && num(/\b[ab](\d{3})/, g);
  if (rtx) return [rtx % 100 >= 70 && rtx >= 3000 ? 'ultra' : 'alta', 'placa dedicada']; if (gtx) return [gtx >= 1050 ? 'alta' : 'media', 'placa dedicada'];
  if (rx) return [rx >= 6700 ? 'ultra' : rx >= 560 ? 'alta' : 'media', 'placa dedicada']; if (arc) return [arc >= 500 ? 'alta' : 'media', 'placa dedicada'];
  if (/geforce (mx|9\d\dm|8\d\dm)/.test(g)) return ['media', 'placa de entrada']; if (/iris|radeon.*(graphics|vega)|7\d0m|6\d0m/.test(g)) return ['media', 'vídeo integrado']; if (/intel|uhd|hd graphics/.test(g)) return ['baixa', 'vídeo integrado'];
  return null;
}
/** Celular e tablet: nunca começa acima de Média, por causa do calor e da bateria. */
function phone(g, cores) {
  const ad = num(/adreno[^\d]*(\d{3})/, g), mali = num(/mali-g(\d{2,3})/, g), xc = num(/xclipse\s*(\d{3})/, g);
  if (/apple/.test(g)) return cores >= 6 ? ['media', 'Apple recente'] : ['baixa', 'Apple']; if (/immortalis/.test(g) || xc >= 920 || ad >= 730 || (mali >= 710 && mali < 1000)) return ['media', 'celular avançado'];
  return ['baixa', ad || mali || xc ? 'celular básico ou intermediário' : 'celular'];
}

/** gl: contexto do jogo. Preenche DEVICE e devolve a qualidade sugerida. */
export function detectDevice(gl, mobile) {
  const D = DEVICE, ext = gl.getExtension('WEBGL_debug_renderer_info'); D.mobile = mobile; D.gpu = String((ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '').replace(/^ANGLE \((.*)\)$/, '$1'); D.cores = navigator.hardwareConcurrency || 0; D.memory = navigator.deviceMemory || 0; D.maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  D.compressed = [['s3tc', 'WEBGL_compressed_texture_s3tc'], ['etc', 'WEBGL_compressed_texture_etc'], ['astc', 'WEBGL_compressed_texture_astc'], ['bptc', 'EXT_texture_compression_bptc']].filter(([, n]) => gl.getExtension(n)).map((x) => x[0]);
  const g = D.gpu.toLowerCase(); D.software = /swiftshader|llvmpipe|software|basic render/.test(g); D.webgpu = !!navigator.gpu;
  let [q, why] = D.software ? ['baixa', 'sem placa de vídeo'] : mobile ? phone(g, D.cores) : desktop(g) || (D.cores && D.cores <= 4 ? ['media', 'poucos núcleos'] : ['alta', 'placa não informada']);
  if (D.memory && D.memory <= 2) [q, why] = ['baixa', 'pouca memória']; else if (D.memory && D.memory <= 4 && (q === 'alta' || q === 'ultra')) [q, why] = ['media', 'memória limitada'];
  D.quality = q; D.why = why; D.light = q === 'baixa' && (mobile || D.software || (D.memory && D.memory <= 4)); // aparelho simples: texturas pela metade
  return q;
}
