/**
 * StreetLamps — postes que completam a iluminação: ligações entre a cidade e o Anel, cruzamentos, lado de fora das
 * ruas da borda, Alameda dos Boxes, Estrada do Deserto e o posto do dragódromo.
 *
 * Só dados (sem Three.js). Entra depois de tudo, no fim de L.lamps: os postes antigos ficam onde estavam. Cada poste
 * novo procura um lugar livre (fora de pista, de placa, de radar e de outro poste) e desiste se não achar.
 */
import { CITY, ROAD_RECTS, roadCenter, inBlock } from './CityLayout.js';
import { roadAt, roadById, padAt } from './Regions.js';

const EDGE = 0.9; // metros entre a beira da pista e o poste

export function addStreetLamps(L) {
  const M = CITY.MAX + CITY.HALF_ROAD, city = (x, z) => Math.abs(x) <= M && Math.abs(z) <= M;
  const onRoad = (x, z) => {
    if (city(x, z) && !inBlock(x, z)) return true; if (ROAD_RECTS.some((r) => x > r.x0 - 0.5 && x < r.x1 + 0.5 && z > r.z0 - 0.5 && z < r.z1 + 0.5)) return true;
    const r = roadAt(x, z, 12); return (!!r && r.d < r.road.w / 2 + 0.4) || !!padAt(x, z);
  };
  const hit = (x, z, m) => L.colliders.some((c) => (c.type === 'circle' ? Math.hypot(c.x - x, c.z - z) < c.r + m : c.type === 'box' && x > c.minX - m && x < c.maxX + m && z > c.minZ - m && z < c.maxZ + m));
  const free = (x, z) => !onRoad(x, z) && !hit(x, z, 0.8) && !L.lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 7) && !L.signs.some((s) => Math.hypot(s.x - x, s.z - z) < 1.1);
  /** Tenta os lugares na ordem dada: [x, z, direção do braço]. */
  const put = (spots, o = {}) => { for (const [x, z, dir] of spots) if (free(x, z)) { L.lamps.push({ x, z, dir, ...o }); return true; } return false; };

  // ligações da cidade com o Anel: não tinham nenhum poste (a do calçadão, a oeste, já tinha)
  for (const r of ROAD_RECTS) {
    if (r.type !== 'street' || (r.x0 < -CITY.MAX - 100 && r.z1 > CITY.MAX)) continue; const v = r.dir === 'v', len = v ? r.z1 - r.z0 : r.x1 - r.x0;
    for (let k = 0; k < 4; k++) {
      const s = k % 2 ? 1 : -1, t = 13 + k * ((len - 26) / 3), at = (d, side) => (v ? [side > 0 ? r.x1 + EDGE : r.x0 - EDGE, r.z0 + t + d, [-side, 0]] : [r.x0 + t + d, side > 0 ? r.z1 + EDGE : r.z0 - EDGE, [0, -side]]);
      put([at(0, s), at(5, s), at(-5, s), at(0, -s)], { tall: true });
    }
  }
  // cruzamentos: um poste de esquina, com o braço na diagonal, apontado para o meio; recuado na calçada, atrás do semáforo
  for (let i = 0; i <= CITY.N; i++) for (let j = 0; j <= CITY.N; j++) {
    const x = roadCenter(i), z = roadCenter(j), o = CITY.HALF_ROAD + 2.9, first = (i + j) % 2 ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : [[1, -1], [-1, -1], [1, 1], [-1, 1]];
    put(first.map(([a, b]) => [x + a * o, z + b * o, [-a, -b]]));
  }
  // ruas da borda: do lado de fora não havia calçada nem luz
  const out = CITY.MAX + CITY.HALF_ROAD + EDGE; for (let k = 0; k < CITY.N; k++) for (const u of [35, 61]) {
    const t = CITY.MIN + CITY.PITCH * k + u; put([[-out, t, [1, 0]], [-out, t + 4, [1, 0]]]); put([[out, t, [-1, 0]], [out, t + 4, [-1, 0]]]); put([[t, -out, [0, 1]], [t + 4, -out, [0, 1]]]);
  }
  // estradas curtas que saem do Anel
  for (const id of ['acessoAutodromo', 'acessoDeserto']) {
    const R = roadById(id); for (let i = 4, n = 0; i < R.pts.length; i += 6, n++) {
      const at = (j, s) => { const p = R.pts[Math.min(R.pts.length - 1, j)], o = s * (R.w / 2 + EDGE); return [p.x + p.dz * o, p.z - p.dx * o, [-p.dz * s, p.dx * s]]; }, s = n % 2 ? -1 : 1;
      put([at(i, s), at(i + 1, s), at(i, -s), at(i + 1, -s)], { tall: true });
    }
  }
  // fundo do posto do dragódromo
  const P = padAt(80, -790); if (P) for (const x of [P.x0 + 3, P.x1 - 3]) put([[x, P.z0 - 0.8, [0, 1]]], { tall: true });
}
