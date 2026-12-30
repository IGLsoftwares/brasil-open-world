/** Lista de provas. O traçado só é construído quando a prova é aberta. */
import { roadCenter as c } from '../world/CityLayout.js';
import { Track } from './Track.js';
import { roadById, DRAG } from '../world/Regions.js';

/** Reta do dragódromo: o carro alinha em DRAG.x e o fim da área de frenagem é o fim do traçado. */
const strip = (end = 1160) => new Track([[DRAG.x - 24, DRAG.z], [end, DRAG.z]], { width: 16, smooth: false });

/** Traçado que acompanha uma estrada das regiões. */
const road = (id, step = 2) => { const r = roadById(id); return new Track(r.pts.filter((p, i) => i % step === 0 || (!r.closed && i === r.pts.length - 1)).map((p) => [p.x, p.z]), { closed: !!r.closed, width: r.w }); };

/** Caminho pelas ruas da cidade com as esquinas arredondadas: [[coluna, linha], …]. */
export function streets(nodes, { closed = false, r = 11 } = {}) {
  const P = nodes.map(([a, b]) => [typeof a === 'number' && Math.abs(a) <= 10 ? c(a) : a, typeof b === 'number' && Math.abs(b) <= 10 ? c(b) : b]), n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = P[i], a = closed ? P[(i - 1 + n) % n] : P[i - 1], b = closed ? P[(i + 1) % n] : P[i + 1]; if (!a || !b) { out.push(p); continue; }
    const u = [p[0] - a[0], p[1] - a[1]], w = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lw = Math.hypot(...w); u[0] /= lu; u[1] /= lu; w[0] /= lw; w[1] /= lw; if (Math.abs(u[0] * w[1] - u[1] * w[0]) < 0.05) { out.push(p); continue; }
    for (const t of [0, 0.25, 0.5, 0.75, 1]) { const q = 1 - t, A = [p[0] - u[0] * r, p[1] - u[1] * r], B = [p[0] + w[0] * r, p[1] + w[1] * r]; out.push([q * q * A[0] + 2 * q * t * p[0] + t * t * B[0], q * q * A[1] + 2 * q * t * p[1] + t * t * B[1]]); }
  }
  return out;
}
export function buildEvents() {
  const E = [
    { id: 'centro', name: 'Circuito do Centro', kind: 'circuito', desc: 'Três voltas entre os prédios, com esquinas de 90 graus.', laps: 3, rivals: 5, prize: 4200, make: () => new Track(streets([[3, 3], [7, 3], [7, 5], [6, 5], [6, 7], [3, 7]], { closed: true }), { closed: true, width: 13, smooth: false }), startS: 40 },
    { id: 'orla', name: 'Sprint da Orla', kind: 'sprint', desc: 'Da rodovia até o porto, acelerando na beira do mar.', rivals: 5, prize: 3000, make: () => new Track(streets([[-620, 0], [-620, 10], [10, 10], [620, 10], [620, 5]], { r: 16 }), { width: 14, smooth: false }) },
    { id: 'anel', name: 'Volta do Anel', kind: 'sprint', desc: 'Pé embaixo no anel rodoviário inteiro.', rivals: 6, prize: 5200, make: () => new Track(streets([[-620, 9], [-620, -620], [620, -620], [620, 9]], { r: 9 }), { width: 18, smooth: false }) },
    { id: 'avenida', name: 'Arrancada da Avenida', kind: 'arrancada', desc: 'Quatrocentos e dois metros de avenida fechada, de farol a farol, com três rivais ao lado.', rivals: 3, prize: 2200, startS: 20, finishS: 422, make: () => new Track([[c(6), -470], [c(6), 470]], { width: 15, smooth: false }) },
    { id: 'avenidas', name: 'Circuito das Avenidas', kind: 'circuito', desc: 'Duas voltas pelas retas mais longas da cidade. Cole no vácuo e ultrapasse na freada.', laps: 2, rivals: 6, prize: 5400, startS: 60, make: () => new Track(streets([[1, 1], [9, 1], [9, 6], [5, 6], [5, 9], [1, 9]], { closed: true, r: 13 }), { closed: true, width: 14, smooth: false }) },
    { id: 'relogio', name: 'Entrega Relâmpago', kind: 'tempo', desc: 'Cruze a cidade contra o relógio, com trânsito liberado.', goals: [62, 72, 88], prize: 2400, make: () => new Track(streets([[1, 1], [5, 1], [5, 4], [8, 4], [8, 9], [4, 9]]), { width: 13, smooth: false }) },
    { id: 'driftporto', name: 'Drift das Docas', kind: 'drift', desc: 'Um minuto e meio de derrapagem. Quanto maior o ângulo, mais pontos.', limit: 90, goals: [9000, 5000, 2200], prize: 3600, margin: 60, make: () => new Track(streets([[8, 8], [10, 8], [10, 10], [8, 10]], { closed: true }), { closed: true, width: 14, smooth: false }), laps: 99 },
    { id: 'gp', name: 'GP de Nova Aurora', kind: 'circuito', desc: 'Três voltas no autódromo contra sete adversários.', laps: 3, rivals: 7, prize: 7800, startS: 130, make: () => road('circuito') },
    { id: 'arrancada', name: 'Arrancada do Aeroporto', kind: 'arrancada', desc: 'Quatrocentos e dois metros na pista de pouso. Use o controle de largada.', rivals: 1, prize: 1800, startS: 20, finishS: 435, make: () => new Track([[-540, -1100], [400, -1100]], { width: 24, smooth: false }) },
    { id: 'drag402', name: 'Dragódromo 402 m', kind: 'arrancada', tree: true, dist: DRAG.full, lane: DRAG.lane, desc: 'Quarto de milha com semáforo, tempo de reação e parciais. Saiu antes do verde, perdeu.', rivals: 1, prize: 2600, startS: 24, finishS: 24 + DRAG.full, make: () => strip() },
    { id: 'drag201', name: 'Dragódromo 201 m', kind: 'arrancada', tree: true, dist: DRAG.half, lane: DRAG.lane, desc: 'Oitavo de milha: quem erra a largada não tem tempo de recuperar.', rivals: 1, prize: 1900, startS: 24, finishS: 24 + DRAG.half, make: () => strip(), mark: { x: 178, z: DRAG.z } },
    { id: 'drag804', name: 'Dragódromo 804 m', kind: 'arrancada', tree: true, dist: DRAG.long, lane: DRAG.lane, desc: 'Meia milha na pista alongada: aqui vence quem tem velocidade final.', rivals: 1, prize: 3400, startS: 24, finishS: 24 + DRAG.long, make: () => strip(1560), mark: { x: 152, z: DRAG.z } },
    { id: 'endu6', name: 'Endurance 6 Horas', kind: 'endurance', dur: 360, margin: 32, desc: 'Seis minutos valendo seis horas de prova: combustível, pneus e uma parada nos boxes.', rivals: 7, prize: 9500, startS: 130, laps: 999, make: () => road('circuito'), mark: { x: 731, z: -262 } },
    { id: 'endu12', name: 'Endurance 12 Horas', kind: 'endurance', dur: 720, margin: 32, desc: 'Doze minutos, com o céu mudando durante a prova. Ganha quem andar mais longe e parar na hora certa.', rivals: 7, prize: 21000, startS: 130, laps: 999, make: () => road('circuito'), mark: { x: 731, z: -288 } },
    { id: 'serra', name: 'Subida da Serra', kind: 'sprint', desc: 'Da rodovia até o mirante, com curvas fechadas e abismo do lado.', rivals: 4, prize: 5600, startS: 28, finishS: 1440, make: () => road('serra') },
    { id: 'descida', name: 'Descida do Mirante', kind: 'tempo', desc: 'Do mirante até a rodovia, passando pelo túnel. Freio é tudo.', goals: [37, 43, 54], prize: 3800, make: () => { const r = roadById('serra'); return new Track(r.pts.filter((p, i) => p.s > 1440 && i % 2 === 0).map((p) => [p.x, p.z]), { width: r.w }); } },
    { id: 'rali', name: 'Rali das Dunas', kind: 'circuito', desc: 'Duas voltas de terra no deserto, subindo e descendo dunas.', laps: 2, rivals: 4, prize: 4600, offroad: true, startS: 60, make: () => road('deserto') },
    { id: 'driftarena', name: 'Arena de Drift', kind: 'drift', desc: 'Um minuto e meio no pátio do autódromo, com espaço de sobra para abrir o ângulo.', limit: 90, goals: [14000, 8000, 3500], prize: 4200, margin: 46, laps: 99, make: () => new Track(streets([[834, -376], [868, -376], [868, -244], [834, -244]], { closed: true, r: 14 }), { closed: true, width: 16, smooth: false }) },
  ];
  for (const e of E) { let t = null; e.track = () => t || (t = e.make()); Object.defineProperty(e, 'start', { get: () => e.mark || e.track().at(e.startS || 0) }); }
  return E;
}
