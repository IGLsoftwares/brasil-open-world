/**
 * I18n — idiomas da interface. O texto em português é a própria chave: o que não tiver tradução
 * aparece em português. `T()` traduz uma frase; `translate(el)` percorre os textos já montados.
 */
import TEXTOS from './lang/textos.js';

/** Monta os dois dicionários a partir da tabela: T = frases exatas, R = modelos com {0}, {1}… */
const DICT = { en: { T: Object.create(null), R: [] }, es: { T: Object.create(null), R: [] } };
for (const l of TEXTOS.split('\n')) {
  if (!l) continue; const [pt, en, es] = l.split('|');
  if (pt[0] !== '~') { DICT.en.T[pt] = en; DICT.es.T[pt] = es; continue; }
  const re = new RegExp(`^${pt.slice(1).replace(/[.*+?^$()[\]\\]/g, '\\$&').replace(/\{\d\}/g, '(.+?)')}$`); DICT.en.R.push([re, en]); DICT.es.R.push([re, es]);
}
const lit = (re) => re.source.replace(/\(\.\+\?\)/g, '').length; for (const d of Object.values(DICT)) d.R.sort((a, b) => lit(b[0]) - lit(a[0])); // o modelo mais específico vem primeiro
export const dictionaries = DICT;
let lang = 'pt';
export const LANGUAGES = { pt: 'Português', en: 'English', es: 'Español' };
export function setLanguage(l) { lang = DICT[l] ? l : 'pt'; document.documentElement.lang = { pt: 'pt-BR', en: 'en', es: 'es' }[lang]; }
export const language = () => lang;
/** Formato de número do idioma: inglês usa 1,234.5; português e espanhol, 1.234,5. */
/** Número com casas fixas e a vírgula (ou o ponto) do idioma. */
export const dec = (v, n) => (lang === 'en' ? v.toFixed(n) : v.toFixed(n).replace('.', ','));
export const locale = () => (lang === 'en' ? 'en-US' : 'pt-BR');

/** Traduz mantendo números e nomes: "Faltam R$ 1.200" casa com o modelo "Faltam {0}", e cada trecho também é traduzido. */
export function T(s, depth = 0) {
  if (lang === 'pt' || !s) return s; const d = DICT[lang], t = String(s), k = t.trim(); if (!k) return s; const put = (v) => t.replace(k, () => v);
  if (d.T[k] !== undefined) return put(d.T[k]); if (depth > 3) return s;
  const up = k[0].toUpperCase() + k.slice(1), low = up !== k && d.T[up]; if (low) return put(low[0].toLowerCase() + low.slice(1));
  const lead = k.match(/^([.,;:]\s+)(.+)$/); if (lead) return put(lead[1] + T(lead[2], depth + 1));
  for (const [re, out] of d.R) { const m = k.match(re); if (m) return put(out.replace(/\{(\d)\}/g, (_, i) => T(m[+i + 1], depth + 1))); }
  return s;
}
export function translate(root) {
  if (lang === 'pt') return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { if (n.parentElement?.closest('[data-raw],output')) continue; const v = n.nodeValue; if (!v.trim() || !/[a-zà-ú]/i.test(v)) continue; const t = T(v); if (t !== v) n.nodeValue = t; }
  for (const e of root.querySelectorAll('[title],[placeholder],[aria-label]')) for (const a of ['title', 'placeholder', 'aria-label']) { const v = e.getAttribute(a); if (v) { const t = T(v); if (t !== v) e.setAttribute(a, t); } }
}
