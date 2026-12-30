/**
 * PartList — lista de peças da oficina: cada peça é uma linha com o que está no carro, e as opções abrem ao tocar.
 * Uma aberta por vez: dá para ver o grupo inteiro numa tela e chegar em qualquer peça sem rolar pelas opções das outras.
 */
/** Grupos da aba Desempenho. A loja do celular continua com os três grupos dela (PARTS[k].group). */
export const PART_GROUPS = [['motor', 'Motor'], ['turbo', 'Turbo e nitro'], ['transmissao', 'Transmissão'], ['freios', 'Freios e pneus'], ['chassi', 'Suspensão e peso']];
const MOVED = { induction: 'turbo', turboSize: 'turbo', turboCore: 'turbo', bov: 'turbo', antilag: 'turbo', intercooler: 'turbo', nitro: 'turbo', brakes: 'freios', tires: 'freios', tireW: 'freios', hbrake: 'freios' };
export const partGroup = (key, D) => MOVED[key] || D.group;
/** Grupos da aba Pintura e onde fica cada item. */
export const PAINT_GROUPS = [['cor', 'Cor'], ['desenho', 'Desenho'], ['rodas', 'Rodas e freios'], ['interior', 'Interior e neon'], ['placa', 'Placa e nome']];
export const PAINT_GROUP = { paint: 'cor', finish: 'cor', color2: 'cor', pattern: 'desenho', wrap: 'desenho', rimColor: 'rodas', caliper: 'rodas', interior: 'interior', neon: 'interior' };

/** Ponto amarelo no botão do grupo (ou da aba) que tem algo em prévia. */
export const marked = (list, has) => list.map(([k, l]) => [k, has(k) ? `${l}<i class="dot"></i>` : l]);

/**
 * rows: [{ key, label, desc, now, pv, body }]. now = nome do que está escolhido; pv = é prévia, ainda não comprado.
 * open: chave aberta; undefined = a primeira (mostra como a lista funciona), null = todas fechadas.
 */
export function partList(group, rows, open) {
  const cur = open === undefined ? rows[0]?.key : open;
  return rows.map((r) => { const on = r.key === cur; return `<div class="acc ${on ? 'on' : ''}"><button class="ah" data-act="acc:${group}:${r.key}" aria-expanded="${on}"><b>${r.label}</b><small class="${r.pv ? 'pv' : ''}">${r.pv ? '<em>Em prévia</em> ' : ''}<span>${r.now}</span></small><i></i></button>${on ? `<div class="ab">${r.desc ? `<p>${r.desc}</p>` : ''}${r.body}</div>` : ''}</div>`; }).join('');
}

/** Depois de abrir uma linha: rola o mínimo para ela caber entre as abas e a barra de compra. */
export function reveal(box) {
  const a = box.querySelector('.acc.on'); if (!a) return; const r = a.getBoundingClientRect(), top = (box.querySelector('.tabs')?.getBoundingClientRect().bottom ?? box.getBoundingClientRect().top) + 6, end = (box.querySelector('.buybar')?.getBoundingClientRect().top ?? box.getBoundingClientRect().bottom) - 8;
  if (r.top < top) box.scrollTop += r.top - top; else if (r.bottom > end) box.scrollTop += Math.min(r.bottom - end, r.top - top);
}
