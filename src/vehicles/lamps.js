/**
 * lamps — que luz cada carro usa e onde ela fica.
 *  - tipo de fábrica: halógena (amarelada, demora a acender e a apagar), xenônio ou LED (branca, instantânea).
 *    A cor escolhida na oficina vale mais que a de fábrica;
 *  - posição: lida da própria malha (faróis, lanternas e setas), então vale para qualquer carroceria.
 */
import { K } from './CarGeo.js';

const HALOGEN = ['fusca', 'kombi', 'celta', 'civic', 'popi', 'popit', 'gol', 'supra', 'rotor', 'charger', 'aurora', 'trilha', 'tropeiro', 'bisao69', 'carreta', 'circular'], XENON = ['faisca', 'bisao', 'challenger', 'f599'];
/** glass: cor do farol aceso; beam: cor do facho no chão; rate: rapidez com que acende (1/s). */
const KIND = {
  halogena: { glass: [1, 0.87, 0.62], beam: [1, 0.85, 0.6], rate: 13 },
  xenon: { glass: [0.86, 0.93, 1], beam: [0.93, 0.97, 1], rate: 30 },
  led: { glass: [0.95, 0.97, 1], beam: [1, 0.97, 0.9], rate: 90 },
};
/** Cores da oficina: 0 de fábrica, 1 amarelo, 2 azulado. */
const TINT = [null, { glass: [1, 0.72, 0.16], beam: [1, 0.68, 0.2] }, { glass: [0.55, 0.75, 1], beam: [0.68, 0.82, 1] }];

export const lampKind = (spec) => KIND[HALOGEN.includes(spec.id) ? 'halogena' : XENON.includes(spec.id) ? 'xenon' : 'led'];
export const lampColor = (spec, tint) => TINT[tint] || lampKind(spec);

/** Centro de cada conjunto de luz do lado esquerdo do carro (x positivo); o direito é o espelho. */
export function lampPoints(geo, spec) {
  const moto = spec.style === 'moto', L = spec.L / 2, out = { head: [moto ? 0 : spec.W * 0.36, spec.H * 0.5, L - 0.06], tail: [moto ? 0 : spec.W * 0.36, spec.H * 0.55, -L + 0.06], sigF: null, sigR: null }, C = geo?.attributes.aC, P = geo?.attributes.position; if (!C) return out;
  const S = { head: [0, 0, 0, 0], tail: [0, 0, 0, 0], sigF: [0, 0, 0, 0], sigR: [0, 0, 0, 0] }, c = C.array, p = P.array, st = C.itemSize; // média dos vértices de cada luz
  for (let i = 0, n = P.count; i < n; i++) { const k = c[i * st + 3]; if (k !== K.head && k !== K.brake && k !== K.signal) continue; if (k === K.head && c[i * st] === 255 && c[i * st + 2] < 230) continue; /* farol auxiliar (BodyKit) */ const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; if (!moto && x < 0.12) continue; const s = k === K.head ? (z > 0 ? S.head : null) : k === K.brake ? (z < 0 ? S.tail : null) : z > 0 ? S.sigF : S.sigR; if (!s) continue; s[0] += x; s[1] += y; s[2] += z; s[3]++; }
  for (const k in S) if (S[k][3]) out[k] = [moto ? 0 : S[k][0] / S[k][3], S[k][1] / S[k][3], S[k][2] / S[k][3]];
  return out;
}
