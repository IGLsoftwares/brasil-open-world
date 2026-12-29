/**
 * shadowLite — sombra do sol mais barata, igual para todos os materiais:
 *  - quem está na luz da lua não paga por ela: com a sombra apagada (noite), nenhuma leitura é feita;
 *  - a borda macia usa 4 leituras do mapa em vez de 16, com a mesma transição suave entre elas.
 * Troca o trecho de sombra do Three.js; se uma versão nova mudar esse trecho, o original continua valendo.
 */
import * as THREE from 'three';

const C = THREE.ShaderChunk, K = 'shadowmap_pars_fragment', edit = (from, to) => { if (!C[K].includes(from)) { console.warn('[Sombra] trecho do Three.js mudou; sombra original'); return; } C[K] = C[K].replace(from, to); };
edit('bool frustumTest = inFrustum && shadowCoord.z <= 1.0;', 'bool frustumTest = inFrustum && shadowCoord.z <= 1.0 && shadowIntensity > 0.01;');
edit('#if defined( SHADOWMAP_TYPE_PCF )\n\t\t\tvec2 texelSize', `#if defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 px = vec2( 1.0 ) / shadowMapSize, uv = shadowCoord.xy, f = fract( uv * shadowMapSize + 0.5 ); uv -= f * px;
			shadow = mix( mix( texture2DCompare( shadowMap, uv, shadowCoord.z ), texture2DCompare( shadowMap, uv + vec2( px.x, 0.0 ), shadowCoord.z ), f.x ), mix( texture2DCompare( shadowMap, uv + vec2( 0.0, px.y ), shadowCoord.z ), texture2DCompare( shadowMap, uv + px, shadowCoord.z ), f.x ), f.y );
		#elif defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize`);
