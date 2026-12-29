/**
 * headlightBeam — desenho do facho do farol do carro dirigido, feito dentro da própria luz (SpotLight):
 *  - dois faróis, cada um com seu ponto quente, que se juntam alguns metros à frente;
 *  - farol baixo com linha de corte, que sobe do lado do acostamento, e luz espalhada perto do carro;
 *  - farol alto, que abre por cima do corte e alcança o dobro.
 * A SpotLight comum continua igual. Só a que chega com `decay` negativo usa o desenho do carro:
 *   decay = -(1 + meia distância entre os faróis) · distance = 80 (baixo) a 160 (alto).
 * Parede ou traseira de carro de frente para o farol recebe só parte da luz: sem isso vira uma mancha branca.
 * Quem está fora do facho não paga a conta da luz: antes, a tela inteira pagava.
 */
import * as THREE from 'three';

export const BEAM = { low: 80, high: 160 };

const C = THREE.ShaderChunk, edit = (name, from, to) => { if (!C[name].includes(from)) { console.warn(`[Farol] trecho de ${name} mudou; facho simples`); return false; } C[name] = C[name].replace(from, to); return true; };

const CAR = /* glsl */ `
	/** Intensidade de um farol para um ponto na direção (a.x para a direita, a.y para cima), em tangente do ângulo. */
	float carLamp( vec2 a, float high ) {
		float cut = -0.012 + clamp( a.x * 0.26, 0.0, 0.04 ), under = ( 1.0 - smoothstep( cut - 0.012, cut + 0.006, a.y ) ), q = a.x * a.x, d = a.y - cut;
		float low = under * ( 0.95 * exp( -q * 34.0 - d * d * 130.0 ) + 0.44 * exp( -q * 2.4 ) * smoothstep( -0.95, -0.04, a.y ) ) + 0.008 * exp( -q * 5.0 - a.y * a.y * 9.0 );
		float up = a.y - 0.012; return low + high * ( 0.62 * exp( -q * 46.0 - up * up * 160.0 ) + 0.07 * exp( -q * 7.0 - up * up * 30.0 ) );
	}
`;
const ok = edit('lights_pars_begin', 'void getSpotLightInfo(', `${CAR}\tvoid getSpotLightInfo(`)
  && edit('lights_pars_begin', 'float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );', `if ( spotLight.decay < 0.0 ) {
			vec3 v = - lVector; float f = - dot( v, spotLight.direction ), k = 0.0, high = clamp( spotLight.distance / 80.0 - 1.0, 0.0, 1.0 );
			// quase tudo na tela está fora do facho: sai antes das contas caras
			if ( spotLight.color.g > 0.0 && f > 0.05 && f < spotLight.distance && dot( v + spotLight.direction * f, viewMatrix[ 1 ].xyz ) < f * ( 0.1 + 0.22 * high ) + 0.2 && dot( v, v ) < f * f * 3.4 + 4.0 ) {
				vec3 F = - spotLight.direction, R = normalize( cross( F, viewMatrix[ 1 ].xyz ) ), U = cross( R, F );
				float x = dot( v, R ), y = dot( v, U ) / f, hw = - spotLight.decay - 1.0, e = f / spotLight.distance;
				k = ( carLamp( vec2( ( x - hw ) / f, y ), high ) + carLamp( vec2( ( x + hw ) / f, y ), high ) ) * ( 1.0 - e * e ) * smoothstep( 0.05, 0.9, f ) * ( 0.35 + 0.65 * smoothstep( 2.0, 16.0, f ) );
			}
			light.visible = k > 0.002; light.color = light.visible ? spotLight.color * k : vec3( 0.0 );
			// o asfalto é áspero e devolve a luz rasante para quem dirige; com o ângulo exato ele ficaria preto
			light.direction = normalize( light.direction + 0.3 * viewMatrix[ 1 ].xyz ); return;
		}
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );`);
// só calcula o material para quem a luz alcança
if (ok) { const a = C.lights_fragment_begin, i = a.indexOf('getSpotLightInfo('), j = a.indexOf('RE_Direct( directLight', i); if (i > 0 && j > 0) C.lights_fragment_begin = `${a.slice(0, j)}if ( spotLight.decay < 0.0 ) directLight.color *= 1.0 - 0.86 * smoothstep( 0.3, 0.95, dot( geometryNormal, directLight.direction ) );\n\t\tif ( directLight.visible ) ${a.slice(j)}`; }
export const beamReady = ok;
